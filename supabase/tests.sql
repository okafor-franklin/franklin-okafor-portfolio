-- =====================================================================
-- Security checks  (run LAST, after seed.sql)
--
-- Pretends to be a signed-out visitor and tries things a visitor must NOT
-- be able to do. The Results panel shows a table with 10 rows. Every row
-- must start with PASS. Any FAIL, or any error, means a rule is wrong:
-- do not launch.
--
-- Safe to run: every attempted change is undone straight away, even if a
-- rule were broken, so your data is never modified.
-- =====================================================================

create temp table test_results (n int, result text);
grant all on test_results to anon;

set role anon;   -- from here on, the database treats us as a signed-out visitor

do $$
declare
  n int;
  r int;
  outcome text;
begin
  -- 1. Draft projects are invisible.
  select count(*) into n from public.projects where status <> 'published';
  insert into test_results values (1, case when n = 0
    then 'PASS 1: visitor cannot see draft projects'
    else format('FAIL 1: visitor can see %s draft project(s)', n) end);

  -- 2. Unpublished skills are invisible.
  select count(*) into n from public.skills where not published;
  insert into test_results values (2, case when n = 0
    then 'PASS 2: visitor cannot see unpublished skills'
    else format('FAIL 2: visitor can see %s unpublished skill(s)', n) end);

  -- 3. Visitor cannot insert a project.
  outcome := 'FAIL 3: visitor inserted a project';
  begin
    insert into public.projects (title, slug, category) values ('x', 'x-test', 'x');
    raise exception 'undo';
  exception
    when insufficient_privilege then outcome := 'PASS 3: visitor cannot insert projects';
    when others then null;
  end;
  insert into test_results values (3, outcome);

  -- 4. Visitor cannot update projects.
  outcome := 'FAIL 4: visitor updated projects';
  begin
    update public.projects set title = 'hacked';
    get diagnostics r = row_count;
    if r = 0 then outcome := 'PASS 4: visitor cannot update projects'; end if;
    raise exception 'undo';
  exception
    when insufficient_privilege then outcome := 'PASS 4: visitor cannot update projects';
    when others then null;
  end;
  insert into test_results values (4, outcome);

  -- 5. Visitor cannot delete projects.
  outcome := 'FAIL 5: visitor deleted projects';
  begin
    delete from public.projects;
    get diagnostics r = row_count;
    if r = 0 then outcome := 'PASS 5: visitor cannot delete projects'; end if;
    raise exception 'undo';
  exception
    when insufficient_privilege then outcome := 'PASS 5: visitor cannot delete projects';
    when others then null;
  end;
  insert into test_results values (5, outcome);

  -- 6. Visitor cannot edit the profile.
  outcome := 'FAIL 6: visitor edited the profile';
  begin
    update public.profile set name = 'hacked';
    get diagnostics r = row_count;
    if r = 0 then outcome := 'PASS 6: visitor cannot edit the profile'; end if;
    raise exception 'undo';
  exception
    when insufficient_privilege then outcome := 'PASS 6: visitor cannot edit the profile';
    when others then null;
  end;
  insert into test_results values (6, outcome);

  -- 7. Visitor cannot read the admin list.
  outcome := 'FAIL 7: visitor can read site_admin';
  begin
    select count(*) into n from public.site_admin;
    if n = 0 then outcome := 'PASS 7: visitor cannot read site_admin'; end if;
  exception
    when insufficient_privilege then outcome := 'PASS 7: visitor cannot read site_admin';
  end;
  insert into test_results values (7, outcome);

  -- 8. Visitor cannot upload to Storage.
  outcome := 'FAIL 8: visitor uploaded a file';
  begin
    insert into storage.objects (bucket_id, name) values ('portfolio-media', 'test/evil.png');
    raise exception 'undo';
  exception
    when insufficient_privilege then outcome := 'PASS 8: visitor cannot upload files';
    when others then null;
  end;
  insert into test_results values (8, outcome);

  -- 9. Visitor cannot list files in Storage.
  select count(*) into n from storage.objects where bucket_id = 'portfolio-media';
  insert into test_results values (9, case when n = 0
    then 'PASS 9: visitor cannot list stored files'
    else format('FAIL 9: visitor can list %s file(s)', n) end);

  -- 10. Visitor cannot call is_admin().
  insert into test_results values (10, case when not has_function_privilege('anon', 'public.is_admin()', 'execute')
    then 'PASS 10: visitor cannot call is_admin()'
    else 'FAIL 10: visitor can call is_admin()' end);
end $$;

reset role;   -- back to normal

select result from test_results order by n;

-- Two checks the SQL cannot do. Do them by hand:
--   11. Authentication > Providers > Email: "Allow new users to sign up" is OFF.
--   12. Sign in as yourself in the admin (Phase 5) and confirm you CAN add and edit a project.
