-- Reference copy of the initial schema deployed to Supabase project wmevydlnxosbjmndalsw.
-- This is documentation, not a replayable migration. The live database is the source of truth.

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  current_location text not null default 'Jeddah, Saudi Arabia',
  target_countries text[] not null default array['Ireland','Croatia','Poland','Slovenia','Austria','Switzerland','Liechtenstein','Hungary','Germany'],
  target_roles text[] not null default array['Junior Sous Chef','Chef de Partie','Appetizer Chef','Sous Chef (small restaurant)'],
  international_candidate boolean not null default true,
  requires_work_permit_sponsorship boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_key text not null,
  employer text not null,
  job_title text not null,
  country text not null check (country in ('Ireland','Croatia','Poland','Slovenia','Austria','Switzerland','Liechtenstein','Hungary','Germany')),
  city text,
  salary_text text,
  contract_type text,
  job_status text not null default 'Open' check (job_status in ('Open','Closed','Expired','On hold','Rejected','Not suitable')),
  international_candidates_accepted boolean,
  sponsorship_status text not null default 'Unverified' check (sponsorship_status in ('Verified','Partial','Unverified','Not offered','Existing permit required')),
  sponsorship_evidence text,
  work_permit_cost_coverage text check (work_permit_cost_coverage in ('Fully covered','Partially covered','Not stated','Not covered')),
  evidence_url text,
  job_url text not null,
  application_url text,
  requirements text,
  fit_notes text,
  date_found date not null default current_date,
  last_checked date not null default current_date,
  source_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, job_key),
  unique (id, user_id)
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null,
  status text not null default 'Saved' check (status in ('Saved','Preparing','Ready to apply','Submitted','Acknowledged','Interview','Offer','Rejected','Withdrawn','Blocked')),
  date_prepared date,
  date_submitted date,
  cv_version text,
  cover_letter_path text,
  confirmation_reference text,
  next_follow_up date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, user_id),
  unique (id, user_id),
  foreign key (job_id, user_id) references public.jobs(id, user_id) on delete cascade
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid,
  job_id uuid,
  document_type text not null check (document_type in ('Master CV','Tailored CV','Cover Letter','Certificate','Reference','Work Permit','Passport','Other')),
  title text not null,
  version_label text,
  storage_path text,
  notes text,
  created_at timestamptz not null default now(),
  foreign key (application_id, user_id) references public.applications(id, user_id) on delete cascade,
  foreign key (job_id, user_id) references public.jobs(id, user_id) on delete cascade
);

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid not null,
  interview_at timestamptz,
  timezone text not null default 'Asia/Riyadh',
  interview_type text,
  interviewer text,
  meeting_url text,
  outcome text,
  preparation_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (application_id, user_id) references public.applications(id, user_id) on delete cascade
);

create table public.search_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  run_type text not null default 'scheduled' check (run_type in ('scheduled','manual')),
  countries_searched text[] not null default '{}',
  jobs_checked integer not null default 0,
  new_matches integer not null default 0,
  verified_sponsorship_matches integer not null default 0,
  report_text text,
  created_at timestamptz not null default now()
);

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid not null,
  event_type text not null check (event_type in ('created','cv_prepared','cover_letter_prepared','submitted','confirmation_received','interview_scheduled','offer_received','rejected','follow_up','note')),
  event_at timestamptz not null default now(),
  details text,
  foreign key (application_id, user_id) references public.applications(id, user_id) on delete cascade
);

-- RLS is enabled on all seven tables. Authenticated policies constrain every
-- operation to auth.uid() = user_id. Anonymous access is revoked.
