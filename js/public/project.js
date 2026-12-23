// Project detail page. The address is /projects/<slug>. Netlify serves project.html for it
// (see _redirects) but the browser address stays /projects/<slug>, so the slug is read from
// the path. "?slug=" is accepted too, which is handy for testing. Optional sections hide when empty.

import { renderChrome, el, safeUrl, paragraphs } from "../ui.js";
import { supabase, isConfigured, mediaUrl } from "../supabase-client.js";
import { DEV_STATUS } from "./project-card.js";

renderChrome("projects");

const detail = document.getElementById("detail");
const state = document.getElementById("state");
const title = document.getElementById("title");
const eyebrow = document.getElementById("eyebrow");

function notFound(message) {
  title.textContent = "Project not found";
  detail.replaceChildren();
  state.replaceChildren(
    el("div", { class: "card card--dashed" },
      el("div", { class: "empty-state", style: "padding: 64px 24px;" },
        el("p", { text: message }),
        el("p", { style: "margin-top: 16px;" }, el("a", { href: "/projects", text: "Back to all projects" }))))
  );
}

function section(heading, ...content) {
  return el("section", {}, el("h2", { text: heading }), ...content);
}
const list = (items) => el("ul", { class: "list" }, items.map((t) => el("li", { text: t })));
const hasText = (v) => typeof v === "string" && v.trim() !== "";

function render(p) {
  document.title = `${p.title} | Franklin Okafor`;
  eyebrow.textContent = p.category;
  title.textContent = p.title;

  // Header extras: short description, status badge, link buttons.
  const head = document.querySelector("#head .container");
  const github = safeUrl(p.github_url);
  const live = safeUrl(p.live_url);
  head.append(
    ...[
    hasText(p.short_description) ? el("p", { class: "lead", text: p.short_description }) : null,
    el("div", { class: "btn-row", style: "margin-top: 24px; align-items: center;" },
      el("span", { class: "badge", text: DEV_STATUS[p.dev_status] || "" }),
      github ? el("a", { class: "btn", href: github, target: "_blank", rel: "noopener noreferrer", text: "View Code" }) : null,
      live ? el("a", { class: "btn btn--primary", href: live, target: "_blank", rel: "noopener noreferrer", text: "Live Demo" }) : null
    )
    ].filter(Boolean)
  );

  const images = [...(p.project_images || [])].sort((a, b) => a.sort_order - b.sort_order);
  const parts = [];

  if (images.length) {
    parts.push(
      el("section", {},
        el("div", { class: "gallery" },
          images.map((img) => {
            const url = mediaUrl(img.path);
            return el("figure", {},
              el("a", { href: url, target: "_blank", rel: "noopener noreferrer" },
                el("img", { src: url, alt: img.caption || `${p.title} screenshot`, loading: "lazy" })),
              hasText(img.caption) ? el("figcaption", { text: img.caption }) : null);
          })))
    );
  }

  if (hasText(p.overview)) parts.push(section("Overview", el("div", { class: "prose" }, paragraphs(p.overview))));
  if (hasText(p.problem)) parts.push(section("Problem", el("div", { class: "prose" }, paragraphs(p.problem))));
  if ((p.objectives || []).length) parts.push(section("Objectives", list(p.objectives)));
  if (hasText(p.role)) parts.push(section("My Role", el("div", { class: "prose" }, paragraphs(p.role))));
  if ((p.features || []).length) {
    parts.push(section(p.dev_status === "completed" ? "Features" : "Planned Features", list(p.features)));
  }
  if ((p.technologies || []).length) {
    parts.push(section("Technologies", el("div", { class: "tag-list" }, p.technologies.map((t) => el("span", { class: "tag", text: t })))));
  }
  parts.push(el("section", {}, el("a", { href: "/projects", text: "\u2190 Back to all projects" })));

  state.replaceChildren();
  detail.replaceChildren(...parts);
}

async function load() {
  const fromPath = window.location.pathname.match(/^\/projects\/([^/]+)\/?$/);
  let slug = fromPath ? fromPath[1] : new URLSearchParams(window.location.search).get("slug") || "";
  try { slug = decodeURIComponent(slug); } catch { slug = ""; }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return notFound("That project address is not valid.");
  if (!isConfigured) return notFound("This project could not be loaded right now. Please try again later.");

  const { data, error } = await supabase
    .from("projects")
    .select(
      "slug, title, category, short_description, overview, problem, objectives, role, features, " +
        "technologies, github_url, live_url, dev_status, project_images(path, caption, is_thumbnail, sort_order)"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) return notFound("This project could not be loaded right now. Please try again later.");
  if (!data) return notFound("This project does not exist or has not been published.");
  render(data);
}

load();
