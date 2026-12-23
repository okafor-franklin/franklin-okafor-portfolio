// About page. Every field is optional: empty ones are simply not shown.

import { renderChrome, el, paragraphs } from "../ui.js";
import { supabase, isConfigured, mediaUrl } from "../supabase-client.js";

renderChrome("about");

const about = document.getElementById("about");
const state = document.getElementById("state");
const hasText = (v) => typeof v === "string" && v.trim() !== "";

function block(heading, text) {
  return hasText(text)
    ? el("section", {}, el("h2", { text: heading }), el("div", { class: "prose" }, paragraphs(text)))
    : null;
}

async function load() {
  if (!isConfigured) return fail();
  const { data, error } = await supabase
    .from("profile")
    .select("name, headline, tagline, short_bio, full_bio, background, interests, availability, photo_path")
    .limit(1)
    .maybeSingle();
  if (error || !data) return fail();

  if (hasText(data.headline)) document.getElementById("headline").textContent = data.headline;
  document.getElementById("tagline").textContent = data.tagline || "";

  const photo = hasText(data.photo_path) ? mediaUrl(data.photo_path) : null;
  const sections = [
    // The full biography wins; otherwise the short one is used.
    block("Biography", hasText(data.full_bio) ? data.full_bio : data.short_bio),
    block("Background", data.background),
    block("Interests", data.interests),
    hasText(data.availability)
      ? el("section", {}, el("h2", { text: "Availability" }), el("span", { class: "badge badge--dot", text: data.availability }))
      : null,
  ].filter(Boolean);

  if (sections.length === 0 && !photo) {
    state.replaceChildren(
      el("div", { class: "card card--dashed" },
        el("div", { class: "empty-state", style: "padding: 64px 24px;" },
          el("p", { text: "This section is being written. Check back soon.", })))
    );
    return;
  }

  const text = el("div", { class: "detail stack", style: "display:flex;flex-direction:column;gap:32px;" }, sections);
  about.replaceChildren(
    el("div", { class: photo ? "about-grid about-grid--photo" : "about-grid" },
      photo ? el("img", { class: "about-photo", src: photo, alt: `Portrait of ${data.name}` }) : null,
      text)
  );
}

function fail() {
  state.replaceChildren(el("div", { class: "notice notice--error", role: "alert", text: "This page could not be loaded right now. Please try again later." }));
}

load();
