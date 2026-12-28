# Franklin Okafor Portfolio

A personal portfolio with a private admin dashboard. Plain HTML, CSS and JavaScript, with Supabase for the database, sign-in and file storage, and Netlify for hosting. There is no framework and no build step.

## How it works

- Visitors see public pages that load **published** content from Supabase.
- Franklin signs in at `/admin` to add, edit, publish, pin and delete content. No code changes.
- **Row Level Security in Supabase** decides who can write. Hiding `/admin` is not the protection.
- The contact page shows an email link (`mailto:`) and the public email address as plain text, so messages arrive in Franklin's normal inbox. There is no contact form, no messages table and no inbox. No phone number is shown.

## Status

| Phase | Goal | State |
| --- | --- | --- |
| 0 | Setup: GitHub, Supabase, Netlify | Done. Site is live on Netlify and deploys from `main`. |
| 1 | Design foundation: colours, fonts, light/dark mode, header, footer, home and contact pages | Done. Checked in light and dark, desktop and phone. |
| 2 | Database and security rules | Done. Run on the real Supabase project. Security test: 10 of 10 PASS (after the `is_admin()` hardening below). |
| 3 | Starter content | Done. Run on the real project. |
| 4 | Public pages, read-only | Done. Home, Projects (search and filter), Project detail, About, Skills, Experience and Education, Certifications and Achievements, Journal (Markdown, sanitised). |
| 5 | Admin sign-in | Done. Live-tested: sign-in, overview, sign-out. |
| 6 | Projects admin (publish, pin, reorder with up/down buttons, images) | Done. Live-tested: `/admin/projects` (list) and `/admin/project` (add or edit, with screenshots). |
| 7 | Other content admin (journal uses basic Markdown, sanitised before display) | 7a Journal manager: done (`/admin/journal`, `/admin/journal-post`). 7c Profile page: done. 7b Skills, Experience, Education, Certifications and Achievements managers built (one page each under `/admin/`), awaiting live test. Site settings editor not built (no public page reads them yet). |
| 8 | Contact page | Done in Phase 1 (email link only) |
| 9 | Polish and testing | Done. Accessibility fixes, favicon and share-preview tags, live-tested. |
| 9b | Security hardening | Done and live-tested (10 of 10 PASS, headers present): `_headers` (security headers), `_redirects` hides `supabase/`, `README.md` and `.gitignore` from the live site, `is_admin()` no longer callable by visitors, admin signs out after 30 minutes of inactivity. |
| 10 | Launch and upkeep | See the checklist and recovery guide below. |

## Folder layout

```text
portfolio/
  *.html (home, about, projects, skills ...)  the public pages, one file each
  admin/                                 private dashboard pages (sign-in now, managers later)
  css/                                   tokens.css (colours, fonts, spacing), base.css, components.css
  js/
    config.js                            Supabase URL and publishable key
    supabase-client.js                   shared Supabase connection
    theme-init.js, theme.js              light/dark mode
    ui.js                                shared header, footer, safe DOM helpers
    public/                              one script per public page
    admin/                               one script per admin page (content.js runs the five simple lists)
  supabase/                              the five SQL files (see step 4)
  assets/images/                         static images (logo, favicon)
  _redirects                             Netlify clean-address rules
```

## Setup, step by step

### 1. GitHub

The repository is `https://github.com/okafor-franklin/franklin-okafor-portfolio` (public). Every `git push` to `main` will redeploy the site once Netlify is connected.

### 2. Supabase connection (Phase 0)

1. In the Supabase dashboard, open **Project Settings > API** and copy the **Project URL** and the **Publishable key**.
2. Put them in `js/config.js`. **Done** for this project (the `supabase-js` library is pinned to version 2.120.0 in `js/supabase-client.js`, which supports publishable keys).
3. **Never** put the **secret key**, the old `service_role` key or the database password in any file in this repository.

This is a plain static site with no build step, so environment variables such as `NEXT_PUBLIC_SUPABASE_URL` do not apply: the browser cannot read them. The two values live in `js/config.js` instead. They are safe to publish because Row Level Security limits what the publishable key can do.

### 3. Lock down sign-ups, then create the admin account

1. **Authentication > Providers > Email**: turn **off** "Allow new users to sign up".
2. **Authentication > Users > Add user > Create new user**: enter your private admin email and a long, unique password, and tick **Auto Confirm User**. (The admin email is deliberately not written anywhere in this public repository.)

### 4. Run the SQL files

Open **SQL Editor > New query**, paste one file at a time, and click **Run**. The order matters.

| Order | File | What it does |
| --- | --- | --- |
| 1 | `supabase/schema.sql` | Creates the tables, limits on field lengths, and the `is_admin()` check. Changes no security settings. |
| 2 | `supabase/policies.sql` | Turns on Row Level Security for every table, grants the table privileges (newer Supabase projects do not grant them automatically), adds the rules (public reads published items only, only the owner writes), and creates the `portfolio-media` image bucket with its rules. |
| 3 | `supabase/make_admin.sql` | Marks your admin account as the owner. **Run it only after creating that user in step 3**, and edit the one line marked `EDIT THIS` to your admin email in the SQL Editor (do not save the change into the repository). If the placeholder is still there, or the user does not exist, it stops with an error. |
| 4 | `supabase/seed.sql` | Adds starter content: your profile and email, GitHub and LinkedIn links, OfficeHour (published and pinned) and Velocity (draft). Skills, education and training are added **unpublished**. Safe to run twice. |
| 5 | `supabase/tests.sql` | Security test. Pretends to be a signed-out visitor. Changes no data. |

`tests.sql` returns a table of **10 rows, each starting with PASS**. Any FAIL or error means: stop and do not launch. What the ten checks show:

| # | A visitor who is not signed in... | Proves |
| --- | --- | --- |
| 1 | cannot see draft projects | drafts are private |
| 2 | cannot see unpublished skills | unpublished content is private |
| 3 | cannot insert a project | the public cannot create content |
| 4 | cannot update projects | the public cannot edit content |
| 5 | cannot delete projects | the public cannot delete content |
| 6 | cannot edit the profile | the profile is owner-only |
| 7 | cannot read the admin list | nobody can see who the owner is |
| 8 | cannot upload files | the public cannot upload to Storage |
| 9 | cannot list stored files | the public cannot browse your storage |
| 10 | cannot call `is_admin()` | visitors cannot even ask who the owner is |

Two checks are done by hand: sign-ups are off (step 3), and later, when the admin exists in Phase 5, you can sign in and confirm you **can** add and edit a project.

### 5. Deploy on Netlify

1. Sign in at netlify.com, choose **Add new site > Import an existing project**, and pick this GitHub repository.
2. Leave the build command empty and set the publish directory to `.` (the project root).
3. Deploy. Netlify gives you a free `*.netlify.app` address. You can rename it under **Site configuration > Change site name**.

## Launch checklist

Tick each one yourself before sharing the link widely.

- [ ] `tests.sql` shows 10 rows, all PASS (re-run it after any change to `policies.sql`).
- [ ] The browser self-test shows no FAIL rows on the live site.
- [ ] Public sign-ups are off: Supabase > Authentication > Sign In / Providers > "Allow new users to sign up" is **off**.
- [ ] 2-step verification is on for GitHub, Supabase and Netlify.
- [ ] The admin password is long and unique (a password manager is best).
- [ ] Every page you want visible is **Published** in the admin area (drafts stay private).
- [ ] You opened the live site on a phone and in a private window, and each page loads.
- [ ] The share link shows your name and picture when pasted into WhatsApp or LinkedIn.
- [ ] The contact email on the Contact page is the one you want the public to use.

## Recovery guide

**Supabase paused the project (free plan, about 7 days with no activity).** The site shows no content. Sign in at supabase.com, open the project and press **Restore project**. A paused free project can be restored for 90 days; after that you can only download its data. Visiting the site or the admin area at least once a week keeps it awake.

**You forgot the admin password.** In Supabase open Authentication > Users, find your admin user and send a password recovery email, or set a new password there. Your data is not affected.

**You think someone has your admin password.** Change the password in Supabase (Authentication > Users) straight away, then sign out of other devices. Check the content in the admin area. Anything unexpected can be edited or deleted there.

**You think the publishable key leaked.** It is public by design and cannot write anything on its own, because Row Level Security blocks that. If you still want a new one, create it in Supabase under Project Settings > API Keys, put the new value in `js/config.js`, commit, then disable the old one.

**A secret key or the database password was ever committed or pasted somewhere.** Treat it as leaked: rotate or reset it in Supabase immediately, then tell the person helping you.

**A change broke the live site.** In Netlify open Deploys, choose the last good deploy and press **Publish deploy**. Then fix the problem in GitHub and let the next deploy replace it. Deleting `_headers` turns the security headers off if you suspect they cause the problem.

**The Supabase project URL changes.** Update `js/config.js` and the `connect-src` line in `_headers`, then commit both.

## Things to know

- **Security headers.** `_headers` sets a Content Security Policy and other headers on every page. Its `connect-src` lists the Supabase project URL, so if the project URL ever changes, change it there too. Deleting `_headers` turns the headers off.
- **Hidden files.** `_redirects` makes `/supabase/*`, `/README.md` and `/.gitignore` return 404 on the live site (they stay on GitHub).
- **Idle sign-out.** The admin area signs you out after 30 minutes without activity, with a warning from minute 28.

- **Draft images are not secret.** There is one public storage bucket. A draft project's screenshots are not listed anywhere, but anyone who has the exact image address can open it. Do not upload anything private as a draft screenshot. A private bucket can be added later if needed.
- **Supabase Free plan pauses inactive projects.** Supabase pauses a Free project after about 7 days of low activity and emails the owner roughly a week before. A paused project's website stops loading content until you click **Resume project** in the dashboard. A paused project can be restored for up to one year, with its data. To avoid pausing: visit the site or the Supabase dashboard at least once a week (database requests from the site count as activity), or upgrade to the Pro plan, which is never paused. Check the current rules at [Supabase: Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing).
- **Placeholders stay hidden.** There is no photo and no final biography yet, so the photo and full biography are empty and pages hide them. The skills, education and training starter entries are unpublished. Publish them from the admin when they are accurate.
- **No phone number.** None is stored or shown.
- **Projects manager.** Publish and Unpublish move a project between Draft and Published. *Pin* puts it in the group shown first on the site; the arrows order projects inside each group (pinned or not). Screenshots upload to the `portfolio-media` bucket under `projects/<project id>/`. Deleting a project, or removing a screenshot, also deletes the stored file. The first screenshot uploaded becomes the thumbnail until you choose another.
- **Profile page.** `/admin/profile` edits your name, headline, biography, public contact email, photo and social links. Empty optional fields are hidden on the site. The photo uploads to `portfolio-media` under `profile/` (public once uploaded) and replacing or removing it deletes the old file. Social links are saved one at a time and shown in the footer and on the Contact page in the order you set.
- **Skills, Experience, Education, Certifications, Achievements.** Each has a page under `/admin/` with the same layout: a list (hidden items too) with Edit, Publish or Unpublish, Up and Down (this order is the public order) and Delete, plus an Add/Edit form at the top. New items start hidden until you tick "Show on the site". A certificate file uploads to `portfolio-media` under `certifications/` (public once uploaded) and is deleted when you replace it, remove it, or delete the certification. The pages are described by `js/admin/content-types.js` and run by `js/admin/content.js`.
- **Share previews and icon.** Every public page has Open Graph and Twitter tags in its `<head>`, so a pasted link shows a card (title, description, the image `assets/images/og-image.png`). Chat apps read these tags without running JavaScript, so the tags are written into the HTML. Project and journal pages share the general site card, because a static site cannot make a different card per project. The tags contain the full address `https://franklin-okafor-portfolio.netlify.app`. **If you change the site address, search and replace it in every `.html` file in the repository root and redo the image text.** WhatsApp, LinkedIn and others keep a copy of a card for a while. To refresh one, run the address through the LinkedIn Post Inspector, or the Facebook Sharing Debugger, and add `?v=2` to a link in WhatsApp.
- **Admin sign-in.** `/admin` has no sign-up option and public sign-ups are off. After a correct password the page asks the database `is_admin()`; any other account is signed straight out. That page check only decides what is shown. The real protection is Row Level Security, which refuses every write unless the signed-in user is in `site_admin`. If you forget your password, reset it in Supabase: **Authentication > Users**, open your user, and send a password recovery email or set a new password.
- **Libraries.** The only two third-party libraries besides `supabase-js` are used by the Journal, loaded from the jsDelivr CDN at exact pinned versions in `js/public/markdown.js`: `marked@18.2.0` (Markdown to HTML) and `dompurify@3.5.1` (removes anything dangerous from that HTML). Do not switch them to "latest". To upgrade, change the version number on purpose, then re-check a post that contains headings, lists, a code block and a link. Check the library's security page before choosing a version.

## Rules for working in this repository

- The repository is public. Never commit passwords, secret keys, the database password, `.env` files or anything private.
- Only the Supabase URL and **publishable** key are committed, in `js/config.js`.
- Content from the database is always inserted as text (`textContent`), never as raw HTML. Journal Markdown is converted by `marked` and then sanitised by DOMPurify before it is displayed (`js/public/markdown.js`). It is the only place text becomes HTML.
- Work on a branch per phase and merge to `main` when the phase check passes.
