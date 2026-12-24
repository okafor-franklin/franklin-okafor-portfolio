// Experience page: published experience/training, then published education.

import { renderChrome, el, emptyCard, errorNotice, formatDateRange } from "../ui.js";
import { supabase, isConfigured } from "../supabase-client.js";

renderChrome("experience");

const content = document.getElementById("content");
const state = document.getElementById("state");

const KINDS = { work: "Work", internship: "Internship", training: "Training" };
const newestFirst = (a, b) => (b.start_date || "").localeCompare(a.start_date || "");

function entry(title, subtitle, dates, badge, description, highlights = []) {
  return el("article", { class: "card" },
    el("div", { class: "card__body stack" },
      el("div", { class: "project-card__meta" },
        el("h3", { text: title }),
        badge ? el("span", { class: "badge", text: badge }) : null),
      subtitle ? el("p", { text: subtitle }) : null,
      dates ? el("p", { class: "mono muted", text: dates }) : null,
      description ? el("p", { class: "muted", text: description }) : null,
      highlights.length ? el("ul", { class: "list" }, highlights.map((h) => el("li", { text: h }))) : null));
}

async function load() {
  const failed = () => state.replaceChildren(errorNotice("This page could not be loaded right now. Please try again later."));
  if (!isConfigured) return failed();

  const [exp, edu] = await Promise.all([
    supabase.from("experience")
      .select("kind, role, organisation, start_date, end_date, ongoing, description, sort_order")
      .eq("published", true).order("sort_order", { ascending: true }),
    supabase.from("education")
      .select("degree, institution, start_date, end_date, ongoing, description, highlights, sort_order")
      .eq("published", true).order("sort_order", { ascending: true }),
  ]);
  if (exp.error || edu.error) return failed();

  const experience = [...(exp.data || [])].sort((a, b) => a.sort_order - b.sort_order || newestFirst(a, b));
  const education = [...(edu.data || [])].sort((a, b) => a.sort_order - b.sort_order || newestFirst(a, b));

  if (experience.length === 0 && education.length === 0) {
    return state.replaceChildren(emptyCard("Nothing published yet", "Experience and education appear here as soon as they are published."));
  }

  const sections = [];
  if (experience.length) {
    sections.push(el("section", {},
      el("h2", { style: "font-size: 24px; line-height: 32px; margin-bottom: 16px;", text: "Experience & Training" }),
      el("div", { class: "stack" }, experience.map((e) =>
        entry(e.role, e.organisation, formatDateRange(e.start_date, e.end_date, e.ongoing), KINDS[e.kind], e.description)))));
  }
  if (education.length) {
    sections.push(el("section", {},
      el("h2", { style: "font-size: 24px; line-height: 32px; margin-bottom: 16px;", text: "Education" }),
      el("div", { class: "stack" }, education.map((e) =>
        entry(e.degree, e.institution, formatDateRange(e.start_date, e.end_date, e.ongoing), null, e.description, e.highlights || [])))));
  }
  content.replaceChildren(...sections);
}

load();
