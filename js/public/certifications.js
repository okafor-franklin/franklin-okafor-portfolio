// Certifications page: published certifications, then published achievements.

import { renderChrome, el, safeUrl, emptyCard, errorNotice, formatMonthYear } from "../ui.js";
import { supabase, isConfigured, mediaUrl } from "../supabase-client.js";

renderChrome("certifications");

const content = document.getElementById("content");
const state = document.getElementById("state");

const newestFirst = (a, b, key) => (b[key] || "").localeCompare(a[key] || "");
const link = (href, text) =>
  href ? el("a", { class: "btn", href, target: "_blank", rel: "noopener noreferrer", text }) : null;

function card(title, issuer, date, description, buttons) {
  const actions = buttons.filter(Boolean);
  return el("article", { class: "card" },
    el("div", { class: "card__body stack" },
      el("h3", { text: title }),
      issuer ? el("p", { text: issuer }) : null,
      date ? el("p", { class: "mono muted", text: date }) : null,
      description ? el("p", { class: "muted", text: description }) : null,
      actions.length ? el("div", { class: "btn-row" }, actions) : null));
}

async function load() {
  const failed = () => state.replaceChildren(errorNotice("This page could not be loaded right now. Please try again later."));
  if (!isConfigured) return failed();

  const [certs, wins] = await Promise.all([
    supabase.from("certifications")
      .select("title, issuer, issued_on, credential_url, file_path, description, sort_order")
      .eq("published", true).order("sort_order", { ascending: true }),
    supabase.from("achievements")
      .select("title, issuer, achieved_on, description, link_url, sort_order")
      .eq("published", true).order("sort_order", { ascending: true }),
  ]);
  if (certs.error || wins.error) return failed();

  const certifications = [...(certs.data || [])].sort((a, b) => a.sort_order - b.sort_order || newestFirst(a, b, "issued_on"));
  const achievements = [...(wins.data || [])].sort((a, b) => a.sort_order - b.sort_order || newestFirst(a, b, "achieved_on"));

  if (certifications.length === 0 && achievements.length === 0) {
    return state.replaceChildren(emptyCard("Nothing published yet", "Certifications and achievements appear here as soon as they are published."));
  }

  const sections = [];
  if (certifications.length) {
    sections.push(el("section", {},
      el("h2", { style: "font-size: 24px; line-height: 32px; margin-bottom: 16px;", text: "Certifications" }),
      el("div", { class: "card-grid" }, certifications.map((c) =>
        card(c.title, c.issuer, formatMonthYear(c.issued_on), c.description, [
          link(safeUrl(c.credential_url), "View Credential"),
          link(c.file_path ? mediaUrl(c.file_path) : null, "View Certificate"),
        ])))));
  }
  if (achievements.length) {
    sections.push(el("section", {},
      el("h2", { style: "font-size: 24px; line-height: 32px; margin-bottom: 16px;", text: "Achievements" }),
      el("div", { class: "card-grid" }, achievements.map((a) =>
        card(a.title, a.issuer, formatMonthYear(a.achieved_on), a.description, [link(safeUrl(a.link_url), "Learn More")])))));
  }
  content.replaceChildren(...sections);
}

load();
