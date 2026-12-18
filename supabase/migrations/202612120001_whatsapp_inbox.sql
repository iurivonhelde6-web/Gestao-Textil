create table public.whatsapp_inbox (
  message_id text primary key,
  contact text not null,
  outgoing boolean not null,
  body text,
  media_id text,
  received_at timestamptz not null default now(),
  check (body is not null or media_id is not null)
);
alter table public.whatsapp_inbox enable row level security;
revoke all on public.whatsapp_inbox from public, anon, authenticated;
grant insert, select on public.whatsapp_inbox to service_role;
