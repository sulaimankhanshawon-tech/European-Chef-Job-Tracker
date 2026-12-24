-- Store the user's standing authorization policy for routine job applications.
-- This records scope and consent; it does not itself connect portals or submit applications.
create table if not exists public.application_submission_policies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  authorization_version text not null default '2026-12-25-v1',
  scope jsonb not null default '{
    "countries":["Ireland","Croatia","Poland","Slovenia","Austria","Switzerland","Liechtenstein","Hungary","Germany"],
    "roles":["Junior Sous Chef","Chef de Partie","Appetizer Chef","Sous Chef (small restaurants)"],
    "channel_a_requires_verified_employer_sponsorship":true,
    "channel_b_requires_verified_legitimate_agency":true,
    "channel_b_assesses_employer_sponsorship_separately":true,
    "tailor_cv_and_cover_letter":true,
    "routine_per_job_approval":false
  }'::jsonb,
  authorized_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.application_submission_policies enable row level security;
drop policy if exists "Users manage their own submission policy" on public.application_submission_policies;
create policy "Users manage their own submission policy"
  on public.application_submission_policies
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
revoke all on public.application_submission_policies from anon;
grant select,insert,update,delete on public.application_submission_policies to authenticated;
