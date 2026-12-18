begin;
revoke execute on function public.mover_read(), public.mover_save(bigint,jsonb,text[])
  from public, anon, authenticated, service_role;

create table public.mover_device (
  singleton boolean primary key default true check (singleton),
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  device_id uuid not null default gen_random_uuid()
);
create table public.mover_requests (
  nonce uuid primary key, received_at timestamptz not null default now()
);
alter table public.mover_device enable row level security;
alter table public.mover_requests enable row level security;
revoke all on public.mover_device, public.mover_requests from public, anon, authenticated, service_role;

create function public.mover_device_call(key_hash text, request_id uuid, issued bigint, operation jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid;
  rev bigint;
  n integer;
  ids text[];
begin
  select device_id into actor from public.mover_device where fingerprint = key_hash for share;
  if actor is null or issued is null or abs(extract(epoch from clock_timestamp()) - issued) > 90 then
    raise insufficient_privilege;
  end if;
  delete from public.mover_requests where received_at < now() - interval '5 minutes';
  insert into public.mover_requests(nonce) values(request_id);
  if operation->>'action' = 'read' then
    return jsonb_build_object(
      'state', (select jsonb_build_object('revision',revision,'data',payload)
        from public.mover_versions order by revision desc limit 1),
      'messages', coalesce((select jsonb_agg(m) from (
        select message_id, contact, outgoing, body, received_at from public.whatsapp_inbox
        where processed_revision is null and body is not null
        order by received_at, message_id limit 50
      ) m), '[]'::jsonb)
    );
  end if;
  if operation->>'action' is distinct from 'save' then raise exception 'invalid_operation'; end if;
  perform pg_advisory_xact_lock(8347227);
  select coalesce(max(revision),0) into rev from public.mover_versions;
  if (operation->>'expected')::bigint is distinct from rev then raise exception 'revision_conflict'; end if;
  ids := array(select jsonb_array_elements_text(operation->'processed'));
  insert into public.mover_versions values(rev+1,operation->'snapshot',actor,now());
  update public.whatsapp_inbox set processed_revision = rev+1
    where message_id = any(ids) and processed_revision is null and body is not null;
  get diagnostics n = row_count;
  if n <> cardinality(ids) then raise exception 'message_conflict'; end if;
  return to_jsonb(rev+1);
end;
$$;
revoke execute on function public.mover_device_call(text,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.mover_device_call(text,uuid,bigint,jsonb) to service_role;
commit;
