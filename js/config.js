// Project settings. Safe to commit: the anon key is public by design.
// Row Level Security in Supabase (see supabase/policies.sql) is what protects the data.
// NEVER put the service_role key in this file or anywhere in this repository.

export const SUPABASE_URL = "https://YOUR-PROJECT-REF.supabase.co";
export const SUPABASE_ANON_KEY = "YOUR-ANON-PUBLIC-KEY";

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
