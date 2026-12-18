-- One company per Supabase project. Only invited operators in this table can use the RPCs.
create table public.mover_operators (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.mover_versions (
  revision bigint primary key,
  payload jsonb not null,
  author uuid not null,
  created_at timestamptz not null default now(),
  constraint valid_collections check (
    payload ?& array['customers','orders','expenses']
    and jsonb_typeof(payload->'customers') = 'array'
    and jsonb_typeof(payload->'orders') = 'array'
    and jsonb_typeof(payload->'expenses') = 'array'
  )
);
alter table public.mover_operators enable row level security;
alter table public.mover_versions enable row level security;
revoke all on public.mover_operators, public.mover_versions from public, anon, authenticated;
alter table public.whatsapp_inbox add column processed_revision bigint references public.mover_versions(revision);

create function public.mover_read() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select from public.mover_operators where user_id = auth.uid()) then
    raise insufficient_privilege;
  end if;
  return jsonb_build_object(
    'state', (select jsonb_build_object('revision',revision,'data',payload)
      from public.mover_versions order by revision desc limit 1),
    'messages', coalesce((select jsonb_agg(m) from (
      select message_id, contact, outgoing, body, received_at
      from public.whatsapp_inbox where processed_revision is null and body is not null
      order by received_at, message_id limit 50
    ) m), '[]'::jsonb)
  );
end;
$$;

create function public.mover_save(expected bigint, snapshot jsonb, processed text[])
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  current_rev bigint;
  updated_count integer;
begin
  if not exists (select from public.mover_operators where user_id = auth.uid()) then
    raise insufficient_privilege;
  end if;
  perform pg_advisory_xact_lock(8347227);
  select coalesce(max(revision),0) into current_rev from public.mover_versions;
  if expected is distinct from current_rev then raise exception 'revision_conflict'; end if;
  insert into public.mover_versions values(current_rev+1, snapshot, auth.uid(), now());
  update public.whatsapp_inbox set processed_revision = current_rev+1
    where message_id = any(processed) and processed_revision is null and body is not null;
  get diagnostics updated_count = row_count;
  if updated_count <> cardinality(processed) then raise exception 'message_conflict'; end if;
  return current_rev+1;
end;
$$;
revoke execute on function public.mover_read(), public.mover_save(bigint,jsonb,text[]) from public, anon;
grant execute on function public.mover_read(), public.mover_save(bigint,jsonb,text[]) to authenticated;
