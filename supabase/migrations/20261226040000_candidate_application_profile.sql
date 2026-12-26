create table if not exists public.candidate_application_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  nationality text,
  current_country text not null,
  whatsapp_number text,
  work_authorization_status text not null default 'Requires employer work-permit sponsorship',
  salary_expectation text,
  availability text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.candidate_application_profiles enable row level security;

drop policy if exists "Users can view their own application profile" on public.candidate_application_profiles;
create policy "Users can view their own application profile"
  on public.candidate_application_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own application profile" on public.candidate_application_profiles;
create policy "Users can insert their own application profile"
  on public.candidate_application_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own application profile" on public.candidate_application_profiles;
create policy "Users can update their own application profile"
  on public.candidate_application_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
