-- =====================================================================
-- Security rules  (run SECOND, after schema.sql)
--
-- Model:
--   * The public can READ published content only. It can never write.
--   * Only the signed-in owner (listed in site_admin) can read drafts
--     and create, edit or delete anything.
--   * Row Level Security (RLS) is on for every table, so a table without
--     a matching rule returns nothing and accepts nothing.
--   * Hiding /admin is NOT the protection. These rules are.
-- =====================================================================

-- ---------- Turn RLS on everywhere ----------
alter table public.site_admin     enable row level security;
alter table public.profile        enable row level security;
alter table public.social_links   enable row level security;
alter table public.site_settings  enable row level security;
alter table public.projects       enable row level security;
alter table public.project_images enable row level security;
alter table public.skills         enable row level security;
alter table public.education      enable row level security;
alter table public.experience     enable row level security;
alter table public.achievements   enable row level security;
alter table public.certifications enable row level security;
alter table public.journal_posts  enable row level security;

-- ---------- Defence in depth: remove write privileges from the public role ----------
-- Even without RLS, the anonymous role could not write after this.
revoke insert, update, delete, truncate on all tables in schema public from anon;
-- Nobody can touch site_admin through the API, including signed-in users.
revoke all on public.site_admin from anon, authenticated;

-- ---------- Table privileges (needed BEFORE the row rules below can apply) ----------
-- Postgres checks two layers: privileges first, then RLS rules. Newer Supabase
-- projects do not hand out table privileges automatically, so we grant them
-- explicitly. RLS still decides which ROWS are allowed.
--   anon          = signed-out visitor: may only try to READ (RLS limits it to published rows)
--   authenticated = signed-in user: full access attempted, RLS lets only the admin through
-- site_admin is deliberately left out of both lines.
grant select on
  public.profile, public.social_links, public.site_settings, public.projects,
  public.project_images, public.skills, public.education, public.experience,
  public.achievements, public.certifications, public.journal_posts
to anon;

grant select, insert, update, delete on
  public.profile, public.social_links, public.site_settings, public.projects,
  public.project_images, public.skills, public.education, public.experience,
  public.achievements, public.certifications, public.journal_posts
to authenticated;

-- ---------- Who may call is_admin() ----------
-- Only signed-in users need it (the admin sign-in check and the owner rules below).
-- A signed-out visitor has no reason to call it, so remove that. Safe to re-run.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Public read rules ----------
-- Always-visible content (single rows and links).
drop policy if exists "public read profile" on public.profile;
create policy "public read profile" on public.profile
  for select to anon, authenticated using (true);

drop policy if exists "public read social links" on public.social_links;
create policy "public read social links" on public.social_links
  for select to anon, authenticated using (true);

drop policy if exists "public read site settings" on public.site_settings;
create policy "public read site settings" on public.site_settings
  for select to anon, authenticated using (true);

-- Published-only content.
drop policy if exists "public read published projects" on public.projects;
create policy "public read published projects" on public.projects
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public read images of published projects" on public.project_images;
create policy "public read images of published projects" on public.project_images
  for select to anon, authenticated
  using (exists (
    select 1 from public.projects p
    where p.id = project_images.project_id and p.status = 'published'
  ));

drop policy if exists "public read published skills" on public.skills;
create policy "public read published skills" on public.skills
  for select to anon, authenticated using (published);

drop policy if exists "public read published education" on public.education;
create policy "public read published education" on public.education
  for select to anon, authenticated using (published);

drop policy if exists "public read published experience" on public.experience;
create policy "public read published experience" on public.experience
  for select to anon, authenticated using (published);

drop policy if exists "public read published achievements" on public.achievements;
create policy "public read published achievements" on public.achievements
  for select to anon, authenticated using (published);

drop policy if exists "public read published certifications" on public.certifications;
create policy "public read published certifications" on public.certifications
  for select to anon, authenticated using (published);

drop policy if exists "public read published journal posts" on public.journal_posts;
create policy "public read published journal posts" on public.journal_posts
  for select to anon, authenticated using (status = 'published');

-- ---------- Owner rules: full access, only if is_admin() ----------
-- One policy per table covering select (incl. drafts), insert, update, delete.
do $$
declare t text;
begin
  foreach t in array array[
    'profile', 'social_links', 'site_settings', 'projects', 'project_images',
    'skills', 'education', 'experience', 'achievements', 'certifications',
    'journal_posts'
  ] loop
    execute format('drop policy if exists "owner full access" on public.%I', t);
    execute format(
      'create policy "owner full access" on public.%I
         for all to authenticated
         using (public.is_admin())
         with check (public.is_admin())', t);
  end loop;
end $$;

-- ---------- Storage bucket for images and certificate files ----------
-- Public bucket: files can be viewed by anyone who has the exact file address
-- (addresses are random, so unpublished drafts are unlisted but not secret).
-- Listing the bucket and all writes are restricted to the owner below.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portfolio-media',
  'portfolio-media',
  true,
  5242880,                                             -- 5 MB per file
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- No policy for anon on storage.objects: visitors load files by public URL but
-- cannot list, upload, replace or delete anything.
drop policy if exists "owner manages portfolio media" on storage.objects;
create policy "owner manages portfolio media" on storage.objects
  for all to authenticated
  using (bucket_id = 'portfolio-media' and public.is_admin())
  with check (bucket_id = 'portfolio-media' and public.is_admin());
