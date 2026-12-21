-- =====================================================================
-- Make your account the site owner  (run THIRD, after policies.sql)
--
-- Before running:
--   1. Supabase dashboard > Authentication > Providers > Email:
--        turn OFF "Allow new users to sign up".
--   2. Authentication > Users > "Add user" > "Create new user":
--        enter your PRIVATE admin email and a long, unique password,
--        and tick "Auto Confirm User".
--   3. In the Supabase SQL Editor ONLY, change the email on the line marked
--        EDIT THIS to that same email, then run the file.
--
-- This repository is public, so do not commit your admin email: keep the
-- placeholder below in the saved file and edit it only in the SQL Editor.
--
-- If the placeholder is still there, or the user does not exist, this file
-- stops with a clear error instead of silently doing nothing.
-- =====================================================================

do $$
declare
  admin_email constant text := 'YOUR-ADMIN-EMAIL@example.com';   -- EDIT THIS
  admin_id uuid;
begin
  if admin_email = 'YOUR-ADMIN-EMAIL@example.com' then
    raise exception 'Edit the admin_email line first: replace the placeholder with your admin email.';
  end if;

  select id into admin_id from auth.users where email = admin_email;
  if admin_id is null then
    raise exception 'No Supabase user with that email. Create it in Authentication > Users first (step 2 above).';
  end if;

  insert into public.site_admin (user_id) values (admin_id) on conflict do nothing;
end $$;

-- Check: this should return exactly one row.
select user_id, created_at from public.site_admin;
