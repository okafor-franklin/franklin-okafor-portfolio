// Single shared Supabase client for public and admin pages.
// supabase-js is loaded from a CDN as an ES module so no install or build step is needed.

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const isConfigured =
  !SUPABASE_URL.includes("YOUR-PROJECT-REF") && !SUPABASE_ANON_KEY.includes("YOUR-ANON");

export const supabase = isConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

// Public URL for a file in the "portfolio-media" Storage bucket.
export function mediaUrl(path) {
  if (!path || !supabase) return null;
  return supabase.storage.from("portfolio-media").getPublicUrl(path).data.publicUrl;
}
