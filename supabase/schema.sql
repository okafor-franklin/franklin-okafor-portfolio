-- =====================================================================
-- Portfolio database schema  (run FIRST, in the Supabase SQL Editor)
-- Run order: schema.sql -> policies.sql -> make_admin.sql -> seed.sql
--
-- There is no "messages" table: the contact page uses a mailto link,
-- so visitor messages go to Franklin's email inbox, not the database.
-- =====================================================================

-- ---------- Helpers ----------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Admin identity ----------
-- One row = one person allowed to change content. The row is added by hand
-- in make_admin.sql after the owner's Auth account exists.
create table if not exists public.site_admin (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- True only when the signed-in user is listed in site_admin.
-- SECURITY DEFINER so it can read site_admin even though no one else can.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.site_admin where user_id = (select auth.uid())
  );
$$;

-- ---------- Profile, links, settings ----------

create table if not exists public.profile (
  id int primary key default 1 check (id = 1),          -- single row
  name text not null check (char_length(name) <= 100),
  headline text check (char_length(headline) <= 200),
  tagline text check (char_length(tagline) <= 200),
  short_bio text check (char_length(short_bio) <= 1000),
  full_bio text check (char_length(full_bio) <= 5000),
  background text check (char_length(background) <= 3000),
  interests text check (char_length(interests) <= 3000),
  availability text check (char_length(availability) <= 100),
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  photo_path text,
  updated_at timestamptz not null default now()
);

create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) <= 50),
  url text not null check (url ~* '^https?://'),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),          -- single row
  site_title text check (char_length(site_title) <= 100),
  meta_description text check (char_length(meta_description) <= 300),
  footer_text text check (char_length(footer_text) <= 200),
  updated_at timestamptz not null default now()
);

-- ---------- Projects ----------
-- dev_status (how far the project is) and status (is it visible) are independent.

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  category text not null check (char_length(category) <= 60),
  short_description text check (char_length(short_description) <= 300),
  overview text check (char_length(overview) <= 5000),
  problem text check (char_length(problem) <= 3000),
  objectives text[] not null default '{}',
  role text check (char_length(role) <= 3000),
  features text[] not null default '{}',
  technologies text[] not null default '{}',
  github_url text check (github_url is null or github_url ~* '^https?://'),
  live_url text check (live_url is null or live_url ~* '^https?://'),
  dev_status text not null default 'in_development'
    check (dev_status in ('planned', 'in_development', 'completed')),
  status text not null default 'draft' check (status in ('draft', 'published')),
  featured boolean not null default false,
  sort_order int not null default 0,                    -- lower number = shown first
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_public_order_idx
  on public.projects (featured desc, sort_order asc, created_at desc)
  where status = 'published';

create table if not exists public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  path text not null,                                   -- path inside the portfolio-media bucket
  caption text check (char_length(caption) <= 200),
  sort_order int not null default 0,
  is_thumbnail boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists project_images_project_idx on public.project_images (project_id, sort_order);
-- At most one thumbnail per project.
create unique index if not exists project_images_one_thumbnail_idx
  on public.project_images (project_id) where is_thumbnail;

-- ---------- Skills, education, experience ----------

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 80),
  category text not null check (char_length(category) <= 60),
  description text check (char_length(description) <= 300),
  level_label text check (level_label in ('core_coursework', 'actively_practicing', 'exploring')),
  published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  degree text not null check (char_length(degree) <= 150),
  institution text check (char_length(institution) <= 150),
  start_date date,
  end_date date,
  ongoing boolean not null default false,
  description text check (char_length(description) <= 2000),
  highlights text[] not null default '{}',
  published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.experience (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('work', 'internship', 'training')),
  role text not null check (char_length(role) <= 150),
  organisation text check (char_length(organisation) <= 150),
  start_date date,
  end_date date,
  ongoing boolean not null default false,
  description text check (char_length(description) <= 2000),
  published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Achievements, certifications ----------

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 150),
  issuer text check (char_length(issuer) <= 150),
  achieved_on date,
  description text check (char_length(description) <= 2000),
  link_url text check (link_url is null or link_url ~* '^https?://'),
  published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 150),
  issuer text check (char_length(issuer) <= 150),
  issued_on date,
  credential_url text check (credential_url is null or credential_url ~* '^https?://'),
  file_path text,                                       -- certificate image or PDF in Storage
  description text check (char_length(description) <= 1000),
  published boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Journal ----------

create table if not exists public.journal_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) <= 150),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  topic text check (char_length(topic) <= 60),
  summary text check (char_length(summary) <= 400),
  body text check (char_length(body) <= 50000),
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- updated_at triggers ----------

do $$
declare t text;
begin
  foreach t in array array[
    'profile', 'site_settings', 'projects', 'skills', 'education',
    'experience', 'achievements', 'certifications', 'journal_posts'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
