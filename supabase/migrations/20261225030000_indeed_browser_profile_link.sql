alter table public.application_portal_connections
  add column if not exists external_profile_id text,
  add column if not exists connection_checked_at timestamptz,
  add column if not exists connection_details jsonb not null default '{}'::jsonb;

comment on column public.application_portal_connections.external_profile_id is
  'External browser profile identifier; never store cookies, passwords, or access tokens here.';
comment on column public.application_portal_connections.connection_details is
  'Non-sensitive connection check metadata only. Do not store account secrets or full page contents.';
