// Home page. The hero text in index.html is the default; the profile from Supabase replaces it.
// Featured projects are published projects marked "featured".

import { renderChrome, el, errorNotice } from "../ui.js";
import { supabase, isConfigured } from "../supabase-client.js";
import { renderProjectCard } from "./project-card.js";

renderChrome("home");

const featured = document.getElementById("featured");
const state = document.getElementById("state");
const MAX_FEATURED = 3;

// The dashed card from the design, always shown at the end of the grid.
const archiveCard = () =>
  el("div", { class: "card card--dashed" },
    el("div", { class: "empty-state", style: "padding: 64px 24px;" },
      el("h3", { class: "h4-look", style: "color: var(--on-surface);", text: "Growing Project Archive" }),
      el("p", { style: "margin-top: 8px;", text: "New builds appear here once published." })));

async function loadHero() {
  const { data } = await supabase.from("profile").select("headline, short_bio").limit(1).maybeSingle();
  if (!data) return;
  if (data.headline && data.headline.trim()) document.getElementById("hero-headline").textContent = data.headline;
  if (data.short_bio && data.short_bio.trim()) document.getElementById("hero-bio").textContent = data.short_bio;
}

async function loadFeatured() {
  const { data, error } = await supabase
    .from("projects")
    .select(
      "slug, title, category, short_description, technologies, dev_status, github_url, live_url, " +
        "project_images(path, is_thumbnail, sort_order)"
    )
    .eq("status", "published")
    .eq("featured", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(MAX_FEATURED);

  if (error) {
    featured.replaceChildren();
    return state.replaceChildren(errorNotice("Featured projects could not be loaded right now."));
  }
  featured.replaceChildren(...(data || []).map((p) => renderProjectCard(p)), archiveCard());
}

if (isConfigured) {
  featured.replaceChildren(archiveCard());
  loadHero();
  loadFeatured();
} else {
  featured.replaceChildren(archiveCard());
}
