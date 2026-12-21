-- =====================================================================
-- Starter content  (run LAST, after make_admin.sql)
--
-- Safe to re-run: it will not overwrite rows you have already edited.
-- Anything that is a placeholder or a claim you have not confirmed is
-- seeded as UNPUBLISHED, so visitors never see it until you review it in
-- the admin and publish it.
-- =====================================================================

insert into public.profile
  (id, name, headline, tagline, short_bio, full_bio, background, interests, availability, email)
values (
  1,
  'Franklin Okafor',
  'Building reliable software and secure systems.',
  'Computer Science Student & Developing Technology Professional',
  'I am Franklin Okafor, a Computer Science student focused on full-stack web engineering, network security fundamentals, and clean backend architecture.',
  null,                                  -- full biography: left empty until you write it (pages hide empty fields)
  'Currently pursuing a Bachelor of Science in Computer Science. Coursework focuses on data structures, algorithms, operating systems, databases, and computer networks.',
  'Backend API design and relational data modelling. Defensive web and network security fundamentals. Accessible, maintainable frontend interfaces.',
  'Open to Internships & Collaboration',
  'okaforfranklin0089@gmail.com'         -- public contact email (shown on the Contact page)
)
on conflict (id) do nothing;

-- Social links. No photo and no phone number are seeded: add a photo from the admin
-- when you have one. A phone number is not part of the site.
insert into public.social_links (label, url, sort_order)
select * from (values
  ('GitHub',   'https://github.com/okafor-franklin', 1),
  ('LinkedIn', 'https://www.linkedin.com/in/okafor-franklin-257b44454/', 2)
) as v(label, url, sort_order)
where not exists (select 1 from public.social_links);

insert into public.site_settings (id, site_title, meta_description, footer_text)
values (
  1,
  'Franklin Okafor | Software and Security Portfolio',
  'Franklin Okafor is a Computer Science student focused on full-stack web engineering, network security fundamentals and clean backend architecture.',
  'Computer Science Student & Developing Technology Professional'
)
on conflict (id) do nothing;

-- Projects: OfficeHour is real and published. Velocity stays a draft, as in the design.
insert into public.projects
  (title, slug, category, short_description, overview, objectives, role, technologies,
   dev_status, status, featured, sort_order)
values
  ('OfficeHour', 'officehour', 'Web Application',
   'A student appointment scheduling system currently in development.',
   'OfficeHour is an ongoing student project focused on streamlining academic office hour bookings.',
   array['Provide a clear slot booking flow for students.',
         'Allow instructors to publish and manage availability.',
         'Keep the interface lightweight and accessible on mobile.'],
   'Sole developer responsible for planning the data model, designing the scheduling interface, and implementing core functionality iteratively.',
   array['HTML', 'CSS', 'JavaScript', 'Supabase'],
   'in_development', 'published', true, 1),
  ('Velocity', 'velocity', 'Frontend',
   'A car landing page project currently in development.',
   null,
   '{}', null,
   array['HTML', 'CSS', 'JavaScript'],
   'in_development', 'draft', false, 2)
on conflict (slug) do nothing;

-- Skills (from the design). UNPUBLISHED until you confirm each one is accurate.
insert into public.skills (name, category, description, level_label, published, sort_order)
select * from (values
  ('Python',                  'Languages',            'Scripting, algorithms, and backend coursework',          'core_coursework',     false, 1),
  ('JavaScript',              'Languages',            'Interactive DOM logic and web application fundamentals', 'actively_practicing', false, 2),
  ('Java',                    'Languages',            'Object-oriented design and data structures',             'core_coursework',     false, 3),
  ('SQL',                     'Languages',            'Relational schema design and structured queries',        'actively_practicing', false, 4),
  ('HTML5 & Semantic Markup', 'Web & Application',    'Accessible document structure and form semantics',       'actively_practicing', false, 5),
  ('CSS',                     'Web & Application',    'Responsive layouts, design tokens, and dark mode',       'actively_practicing', false, 6),
  ('REST API Fundamentals',   'Web & Application',    'CRUD endpoints, validation, and JSON contracts',         'exploring',           false, 7),
  ('TCP/IP & HTTP Fundamentals', 'Security & Networking', 'Packet flow, DNS, TLS basics, and request inspection', 'core_coursework',  false, 8),
  ('Web Security Basics',     'Security & Networking','Authentication hygiene, input sanitization, and OWASP concepts', 'exploring',   false, 9),
  ('Git & GitHub',            'Developer Tools',      'Branching, commits, and collaborative version control',  'actively_practicing', false, 10),
  ('Linux Command Line',      'Developer Tools',      'Shell navigation, permissions, and process inspection',  'actively_practicing', false, 11)
) as v(name, category, description, level_label, published, sort_order)
where not exists (select 1 from public.skills);

-- Education and training: placeholders, UNPUBLISHED.
insert into public.education (degree, institution, start_date, ongoing, description, highlights, published, sort_order)
select 'B.Sc. in Computer Science', '[University Name]', date '2023-09-01', true,
       'Focused on core software engineering principles, algorithms, database management systems, and computer networking.',
       array['Relevant coursework: Data Structures & Algorithms, Operating Systems, Computer Networks'],
       false, 1
where not exists (select 1 from public.education);

insert into public.experience (kind, role, organisation, start_date, ongoing, description, published, sort_order)
select * from (values
  ('training', 'Full-Stack Web Development Practice', 'Self-Directed Projects', date '2024-01-01', true,
   'Building real-world student tools such as OfficeHour and responsive UI studies like Velocity to strengthen practical engineering habits.', false, 1),
  ('training', 'Cybersecurity & Networking Labs', 'Coursework & Independent Study', date '2024-01-01', true,
   'Practicing Linux administration, network traffic analysis, and secure coding fundamentals alongside core degree modules.', false, 2)
) as v(kind, role, organisation, start_date, ongoing, description, published, sort_order)
where not exists (select 1 from public.experience);

-- To preview everything on the public site while testing, you can run:
--   update public.skills set published = true;
--   update public.education set published = true;
--   update public.experience set published = true;
-- Only do this once the content is accurate.
