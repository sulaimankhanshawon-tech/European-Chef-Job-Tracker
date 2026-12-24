-- Automatic Application Engine foundation.
-- Never store portal passwords, session cookies, access tokens, or CAPTCHA answers here.
create table if not exists public.application_portal_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_key text not null,
  display_name text not null,
  portal_url text not null,
  connection_method text not null default 'browser_profile'
    check (connection_method in ('browser_profile','official_oauth','manual_assist')),
  connection_status text not null default 'not_connected'
    check (connection_status in ('not_connected','connected','needs_reauth','paused','unsupported')),
  external_profile_label text,
  last_verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider_key),
  unique(id,user_id)
);
create table if not exists public.application_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null,
  portal_connection_id uuid references public.application_portal_connections(id) on delete set null,
  channel text not null check (channel in ('A','B')),
  status text not null default 'queued' check (status in (
    'queued','eligibility_review','documents_ready','awaiting_login','awaiting_captcha',
    'awaiting_personal_info','awaiting_approval','in_progress','submitted','blocked','failed','cancelled'
  )),
  eligibility_status text not null default 'not_checked'
    check (eligibility_status in ('not_checked','eligible','ineligible','needs_review')),
  document_status text not null default 'not_ready'
    check (document_status in ('not_ready','ready','needs_review')),
  pause_reason text,
  next_action text,
  approved_to_submit_at timestamptz,
  submission_confirmed_at timestamptz,
  confirmation_reference text,
  external_application_id text,
  result_evidence_url text,
  audit_log jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id,user_id),
  unique(id,user_id),
  foreign key (job_id,user_id) references public.jobs(id,user_id)
);
create index if not exists application_tasks_user_status_idx on public.application_tasks(user_id,status,created_at desc);
create index if not exists application_portal_connections_user_idx on public.application_portal_connections(user_id,connection_status);
alter table public.application_portal_connections enable row level security;
alter table public.application_tasks enable row level security;
drop policy if exists "Users manage their own portal connections" on public.application_portal_connections;
create policy "Users manage their own portal connections" on public.application_portal_connections for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage their own application tasks" on public.application_tasks;
create policy "Users manage their own application tasks" on public.application_tasks for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.application_portal_connections from anon;
revoke all on public.application_tasks from anon;
grant select,insert,update,delete on public.application_portal_connections to authenticated;
grant select,insert,update,delete on public.application_tasks to authenticated;
