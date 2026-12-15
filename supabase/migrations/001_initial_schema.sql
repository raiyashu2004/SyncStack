-- SyncStack: Supabase (PostgreSQL 17 + pgvector) Initial Schema & Row-Level Security
-- Covers the 9 core tables specified in the architecture:
--   1. users
--   2. skills
--   3. user_skills
--   4. projects
--   5. openings
--   6. opening_skills
--   7. applications
--   8. ratings
--   9. embeddings
-- Plus moderation & usability tables: reports, sus_responses.

create schema if not exists private;
revoke all on schema private from public;

create extension if not exists vector with schema extensions;

-- 1. USERS
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid unique references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  role text not null default 'student' check (role in ('student', 'owner', 'mentor', 'admin')),
  bio text not null default '',
  department text not null default '',
  graduation_year int,
  github_username text not null default '',
  github_repos jsonb not null default '{}'::jsonb,
  availability_hours_per_week int not null default 10 check (availability_hours_per_week >= 0 and availability_hours_per_week <= 80),
  is_available boolean not null default true,
  past_activity_score double precision not null default 0.5 check (past_activity_score >= 0 and past_activity_score <= 1),
  is_adult_confirmed boolean not null default false,
  consent_given boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. SKILLS (canonical skill list + aliases)
create table if not exists public.skills (
  id text primary key,
  name text unique not null,
  category text not null,
  aliases text[] not null default '{}'
);

-- 3. USER_SKILLS
create table if not exists public.user_skills (
  user_id uuid not null references public.users(id) on delete cascade,
  skill_id text not null references public.skills(id) on delete cascade,
  source text not null default 'self' check (source in ('self', 'github', 'both')),
  proficiency int not null default 3 check (proficiency between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);
create index if not exists idx_user_skills_skill_id on public.user_skills (skill_id);

-- 4. PROJECTS
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  summary text not null,
  description text not null,
  category text not null check (category in ('project', 'research_paper', 'internship')),
  repo_url text not null default '',
  demo_url text not null default '',
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  project_created_at timestamptz not null default now(),
  push_events_90d int,
  active_contributors_90d int,
  longest_gap_days_90d double precision,
  avg_issue_response_hours_90d double precision,
  health_score double precision,
  health_label text,
  health_reasons jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_projects_owner_id on public.projects (owner_id);

-- 5. OPENINGS
create table if not exists public.openings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  owner_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text not null,
  opening_type text not null check (opening_type in ('project', 'research_paper', 'internship')),
  team_size int not null default 3 check (team_size between 1 and 20),
  min_hours_per_week int not null default 6,
  status text not null default 'open' check (status in ('open', 'closed')),
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_openings_project_id on public.openings (project_id);
create index if not exists idx_openings_owner_id on public.openings (owner_id);

-- 6. OPENING_SKILLS
create table if not exists public.opening_skills (
  opening_id uuid not null references public.openings(id) on delete cascade,
  skill_id text not null references public.skills(id) on delete cascade,
  is_required boolean not null default true,
  primary key (opening_id, skill_id)
);
create index if not exists idx_opening_skills_skill_id on public.opening_skills (skill_id);

-- 7. APPLICATIONS
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  opening_id uuid not null references public.openings(id) on delete cascade,
  applicant_id uuid not null references public.users(id) on delete cascade,
  cover_note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opening_id, applicant_id)
);
create index if not exists idx_applications_applicant_id on public.applications (applicant_id);

-- 8. RATINGS (Blind 0/1/2 relevance ratings for recommender evaluation)
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  rater_user_id uuid not null references public.users(id) on delete cascade,
  target_opening_id uuid not null references public.openings(id) on delete cascade,
  method_name text not null check (method_name in ('tag_overlap', 'tfidf', 'embeddings', 'hybrid')),
  shown_rank int not null check (shown_rank >= 1),
  relevance_score int not null check (relevance_score in (0, 1, 2)),
  session_id text not null default '',
  created_at timestamptz not null default now(),
  unique (rater_user_id, target_opening_id, method_name)
);
create index if not exists idx_ratings_target_opening on public.ratings (target_opening_id);

-- 9. EMBEDDINGS (384-dim all-MiniLM-L6-v2 vectors stored in pgvector)
create table if not exists public.embeddings (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('user', 'opening')),
  entity_id uuid not null,
  model_name text not null default 'all-MiniLM-L6-v2',
  embedding extensions.vector(384) not null,
  updated_at timestamptz not null default now(),
  unique (entity_type, entity_id, model_name)
);

create index if not exists idx_embeddings_hnsw
  on public.embeddings using hnsw (embedding extensions.vector_cosine_ops);

-- Supporting moderation & usability evaluation tables
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  target_type text not null check (target_type in ('project', 'opening', 'user')),
  target_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  admin_note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_reports_reporter_id on public.reports (reporter_id);

create table if not exists public.sus_responses (
  id uuid primary key default gen_random_uuid(),
  participant_code text not null,
  answers int[] not null check (array_length(answers, 1) = 10),
  sus_score double precision not null,
  comments text not null default '',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.users enable row level security;
alter table public.skills enable row level security;
alter table public.user_skills enable row level security;
alter table public.projects enable row level security;
alter table public.openings enable row level security;
alter table public.opening_skills enable row level security;
alter table public.applications enable row level security;
alter table public.ratings enable row level security;
alter table public.embeddings enable row level security;
alter table public.reports enable row level security;
alter table public.sus_responses enable row level security;

-- Private admin helper (outside exposed public schema, pinned search_path)
create or replace function private.is_admin()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.users
    where auth_uid = (select auth.uid()) and role = 'admin'
  );
$$;

-- Skills are readable by everyone
create policy "skills_select_all" on public.skills
  for select to anon, authenticated using (true);

-- Users
create policy "users_select_consenting" on public.users
  for select to anon, authenticated
  using (consent_given = true or auth_uid = (select auth.uid()) or private.is_admin());

create policy "users_insert_self" on public.users
  for insert to authenticated
  with check (auth_uid = (select auth.uid()) and is_adult_confirmed = true and consent_given = true);

create policy "users_update_self" on public.users
  for update to authenticated
  using (auth_uid = (select auth.uid()) or private.is_admin())
  with check (auth_uid = (select auth.uid()) or private.is_admin());

-- User skills
create policy "user_skills_select" on public.user_skills
  for select to anon, authenticated using (true);

create policy "user_skills_insert_self" on public.user_skills
  for insert to authenticated
  with check (
    exists (select 1 from public.users u where u.id = user_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

create policy "user_skills_update_self" on public.user_skills
  for update to authenticated
  using (
    exists (select 1 from public.users u where u.id = user_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  )
  with check (
    exists (select 1 from public.users u where u.id = user_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

create policy "user_skills_delete_self" on public.user_skills
  for delete to authenticated
  using (
    exists (select 1 from public.users u where u.id = user_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

-- Projects
create policy "projects_select" on public.projects
  for select to anon, authenticated
  using (
    approval_status = 'approved'
    or exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

create policy "projects_insert_owner" on public.projects
  for insert to authenticated
  with check (
    exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
  );

create policy "projects_update_owner_or_admin" on public.projects
  for update to authenticated
  using (
    exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  )
  with check (
    exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

-- Openings
create policy "openings_select" on public.openings
  for select to anon, authenticated
  using (
    approval_status = 'approved'
    or exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

create policy "openings_insert_owner" on public.openings
  for insert to authenticated
  with check (
    exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
  );

create policy "openings_update_owner_or_admin" on public.openings
  for update to authenticated
  using (
    exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  )
  with check (
    exists (select 1 from public.users u where u.id = owner_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

-- Opening skills
create policy "opening_skills_select" on public.opening_skills
  for select to anon, authenticated using (true);

create policy "opening_skills_insert_owner" on public.opening_skills
  for insert to authenticated
  with check (
    exists (
      select 1 from public.openings o
      join public.users u on u.id = o.owner_id
      where o.id = opening_id and u.auth_uid = (select auth.uid())
    ) or private.is_admin()
  );

create policy "opening_skills_update_owner" on public.opening_skills
  for update to authenticated
  using (
    exists (
      select 1 from public.openings o
      join public.users u on u.id = o.owner_id
      where o.id = opening_id and u.auth_uid = (select auth.uid())
    ) or private.is_admin()
  )
  with check (
    exists (
      select 1 from public.openings o
      join public.users u on u.id = o.owner_id
      where o.id = opening_id and u.auth_uid = (select auth.uid())
    ) or private.is_admin()
  );

create policy "opening_skills_delete_owner" on public.opening_skills
  for delete to authenticated
  using (
    exists (
      select 1 from public.openings o
      join public.users u on u.id = o.owner_id
      where o.id = opening_id and u.auth_uid = (select auth.uid())
    ) or private.is_admin()
  );

-- Applications
create policy "applications_select" on public.applications
  for select to authenticated
  using (
    exists (select 1 from public.users u where u.id = applicant_id and u.auth_uid = (select auth.uid()))
    or exists (
      select 1 from public.openings o
      join public.users u on u.id = o.owner_id
      where o.id = opening_id and u.auth_uid = (select auth.uid())
    )
    or private.is_admin()
  );

create policy "applications_insert_applicant" on public.applications
  for insert to authenticated
  with check (
    exists (select 1 from public.users u where u.id = applicant_id and u.auth_uid = (select auth.uid()))
  );

create policy "applications_update_participant" on public.applications
  for update to authenticated
  using (
    exists (select 1 from public.users u where u.id = applicant_id and u.auth_uid = (select auth.uid()))
    or exists (
      select 1 from public.openings o
      join public.users u on u.id = o.owner_id
      where o.id = opening_id and u.auth_uid = (select auth.uid())
    )
    or private.is_admin()
  )
  with check (
    exists (select 1 from public.users u where u.id = applicant_id and u.auth_uid = (select auth.uid()))
    or exists (
      select 1 from public.openings o
      join public.users u on u.id = o.owner_id
      where o.id = opening_id and u.auth_uid = (select auth.uid())
    )
    or private.is_admin()
  );

-- Ratings
create policy "ratings_self" on public.ratings
  for all to authenticated
  using (
    exists (select 1 from public.users u where u.id = rater_user_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  )
  with check (
    exists (select 1 from public.users u where u.id = rater_user_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

-- Embeddings
create policy "embeddings_select" on public.embeddings
  for select to anon, authenticated using (true);

-- Reports
create policy "reports_select" on public.reports
  for select to authenticated
  using (
    exists (select 1 from public.users u where u.id = reporter_id and u.auth_uid = (select auth.uid()))
    or private.is_admin()
  );

create policy "reports_insert" on public.reports
  for insert to authenticated
  with check (
    exists (select 1 from public.users u where u.id = reporter_id and u.auth_uid = (select auth.uid()))
  );

create policy "reports_update_admin" on public.reports
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- SUS responses
create policy "sus_insert_authenticated" on public.sus_responses
  for insert to authenticated with check (true);

create policy "sus_select_admin" on public.sus_responses
  for select to authenticated using (private.is_admin());
