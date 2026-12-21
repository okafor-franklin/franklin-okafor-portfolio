// Project settings. Safe to commit: the Supabase URL and the PUBLISHABLE key are public by design.
// Row Level Security in Supabase (see supabase/policies.sql) is what protects the data.
// NEVER put a Supabase SECRET key, the old service_role key or the database password in this
// file or anywhere in this repository.
//
// This is a static site with no build step, so environment variables (such as the
// NEXT_PUBLIC_ ones used by Next.js) do not apply. The two values live here instead.

export const SUPABASE_URL = "https://ehypixamvftlpywfosos.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_-WDl8WN0M4wY-JGNh2Z_lQ_dMTMDQUn";

// Used until the profile row loads from Supabase, or if it fails to load.
export const FALLBACK = {
  name: "Franklin Okafor",
  initials: "FO",
  tagline: "Computer Science Student & Developing Technology Professional",
  email: "okaforfranklin0089@gmail.com",
};

export const NAV = [
  { label: "Home", href: "/", key: "home" },
  { label: "About", href: "/about", key: "about" },
  { label: "Projects", href: "/projects", key: "projects" },
  { label: "Skills", href: "/skills", key: "skills" },
  { label: "Experience", href: "/experience", key: "experience" },
  { label: "Certifications", href: "/certifications", key: "certifications" },
  { label: "Journal", href: "/journal", key: "journal" },
  { label: "Contact", href: "/contact", key: "contact" },
];
