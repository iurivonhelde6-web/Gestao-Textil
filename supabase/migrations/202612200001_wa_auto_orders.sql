begin;

alter table public.whatsapp_inbox
  add column phone text,
  add column kind text check (kind in ('ficha','pedido','revisar')),
  add column parsed jsonb;
create index whatsapp_inbox_pending_phone on public.whatsapp_inbox(phone) where processed_revision is null;

-- Confirmações a enviar ao cliente. Uma por pedido; criada na mesma transação do pedido.
create table public.whatsapp_outbox (
  order_id text primary key,
  contact text not null,
  body text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.whatsapp_outbox enable row level security;
revoke all on public.whatsapp_outbox from public, anon, authenticated;
grant select on public.whatsapp_outbox to service_role;
grant update (sent_at) on public.whatsapp_outbox to service_role;

create function public.mover_wa_match(p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  f public.whatsapp_inbox;
  t public.whatsapp_inbox;
  nf integer; nt integer; nr integer;
  rev bigint; snap jsonb; actor uuid;
  matches integer; cust jsonb;
  cust_id text; order_id text; total integer; descr text; day date; skey text;
  new_cust jsonb; new_order jsonb; msg text; money text; half text;
begin
  if p_phone is null or p_phone !~ '^\d{10,11}$' then return jsonb_build_object('status','none'); end if;
  perform pg_advisory_xact_lock(8347227);

  select count(*) filter (where kind = 'ficha'), count(*) filter (where kind = 'pedido'),
         count(*) filter (where kind = 'revisar')
    into nf, nt, nr
    from public.whatsapp_inbox
    where phone = p_phone and processed_revision is null and kind is not null
      and received_at > now() - interval '7 days';
  if nf = 0 and nt = 0 and nr = 0 then return jsonb_build_object('status','none'); end if;
  if nr > 0 or nf > 1 or nt > 1 then return jsonb_build_object('status','ambiguous'); end if;
  if nf = 0 or nt = 0 then return jsonb_build_object('status','waiting'); end if;

  select * into f from public.whatsapp_inbox
    where phone = p_phone and processed_revision is null and kind = 'ficha' and received_at > now() - interval '7 days';
  select * into t from public.whatsapp_inbox
    where phone = p_phone and processed_revision is null and kind = 'pedido' and received_at > now() - interval '7 days';

  if coalesce(f.parsed->>'name','') = '' or coalesce(f.parsed->>'address','') = ''
     or coalesce(t.parsed->>'model','') = '' or coalesce((t.parsed->>'total')::integer,0) <= 0
     or (coalesce(t.parsed->>'name','') <> ''
         and lower(btrim(t.parsed->>'name')) <> lower(btrim(f.parsed->>'name'))) then
    return jsonb_build_object('status','ambiguous');
  end if;

  select revision, payload into rev, snap from public.mover_versions order by revision desc limit 1;
  select device_id into actor from public.mover_device;
  if snap is null or actor is null then return jsonb_build_object('status','no_base'); end if;

  select count(*), (array_agg(c))[1] into matches, cust
    from jsonb_array_elements(snap->'customers') c
    where regexp_replace(regexp_replace(c->>'contact','\D','','g'),'^55(?=\d{10,11}$)','') = p_phone;
  if matches > 1 or (matches = 1 and lower(btrim(cust->>'name')) <> lower(btrim(f.parsed->>'name'))) then
    return jsonb_build_object('status','conflict');
  end if;

  total := (t.parsed->>'total')::integer;
  descr := t.parsed->>'description';
  day := (t.received_at at time zone 'America/Sao_Paulo')::date;
  skey := p_phone || '|' || day || '|' || regexp_replace(lower(descr),'\s','','g') || '|' || total;
  if exists (select from jsonb_array_elements(snap->'orders') o where o->>'sheetKey' = skey) then
    return jsonb_build_object('status','duplicate');
  end if;

  if matches = 1 then
    cust_id := cust->>'id';
  else
    cust_id := gen_random_uuid()::text;
    new_cust := jsonb_build_object('id',cust_id,'name',f.parsed->>'name','address',f.parsed->>'address','contact',p_phone);
    snap := jsonb_set(snap,'{customers}',(snap->'customers') || new_cust);
  end if;
  order_id := gen_random_uuid()::text;
  new_order := jsonb_build_object('id',order_id,'customerId',cust_id,'destination',f.parsed->>'address',
    'sheetKey',skey,'description',descr,'date',to_char(day,'YYYY-MM-DD'),'delivery','','receipts','[]'::jsonb,
    'totalAmount',total / 100.0,'paidAmount',0,'status','corte','freightCost',0,'freightModality','nao_definida');
  snap := jsonb_set(snap,'{orders}',(snap->'orders') || new_order);

  insert into public.mover_versions values (rev + 1, snap, actor, now());
  update public.whatsapp_inbox set processed_revision = rev + 1 where message_id in (f.message_id, t.message_id);

  money := replace(to_char(total / 100.0,'FM999999990.00'),'.',',');
  half := replace(to_char(((total + 1) / 2) / 100.0,'FM999999990.00'),'.',',');
  msg := 'Olá, ' || split_part(btrim(f.parsed->>'name'),' ',1) || '! Recebemos seu pedido: ' || descr
    || '. Total: R$ ' || money || '. Para iniciar a produção, é necessário o sinal de 50% (R$ ' || half
    || ') via Pix. Assim que conferirmos o pagamento, avisamos por aqui.';
  insert into public.whatsapp_outbox(order_id, contact, body) values (order_id, f.contact, msg);
  return jsonb_build_object('status','created','order_id',order_id,'revision',rev + 1);
end;
$$;
revoke execute on function public.mover_wa_match(text) from public, anon, authenticated;
grant execute on function public.mover_wa_match(text) to service_role;

commit;
