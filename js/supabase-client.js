// Single shared Supabase client for public and admin pages.
// supabase-js is loaded from a CDN as an ES module so no install or build step is needed.
// The version is pinned on purpose: a version that supports the newer "publishable" keys.

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

export const isConfigured =
  SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR-PROJECT-REF") &&
  SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_");

export const supabase = isConfigured ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;

// Public URL for a file in the "portfolio-media" Storage bucket.
export function mediaUrl(path) {
  if (!path || !supabase) return null;
  return supabase.storage.from("portfolio-media").getPublicUrl(path).data.publicUrl;
}
