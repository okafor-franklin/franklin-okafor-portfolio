// One project card, shared by the Projects page (and later the Home page).
// Everything from the database is inserted as text; links go through safeUrl.

import { el, safeUrl } from "../ui.js";
import { mediaUrl } from "../supabase-client.js";

export const DEV_STATUS = {
  planned: "Planned",
  in_development: "In Development",
  completed: "Completed",
};

/** The thumbnail if one is set, otherwise the first image, otherwise nothing. */
export function thumbnailPath(images = []) {
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);
  const chosen = sorted.find((img) => img.is_thumbnail) || sorted[0];
  return chosen ? chosen.path : null;
}

const MAX_TAGS = 5;

export function renderProjectCard(project, headingLevel = 3) {
  const thumb = mediaUrl(thumbnailPath(project.project_images));
  const media = thumb
    ? el("div", { class: "project-card__media" },
        el("img", { src: thumb, alt: `${project.title} screenshot`, loading: "lazy" }))
    : el("div", { class: "project-card__media mono", text: "No screenshot uploaded yet" });

  const tech = project.technologies || [];
  const tags = tech.slice(0, MAX_TAGS).map((t) => el("span", { class: "tag", text: t }));
  if (tech.length > MAX_TAGS) tags.push(el("span", { class: "tag", text: `+${tech.length - MAX_TAGS}` }));

  const github = safeUrl(project.github_url);
  const live = safeUrl(project.live_url);
  const links = [];
  if (github) links.push(el("a", { href: github, target: "_blank", rel: "noopener noreferrer", text: "Code" }));
  if (live) links.push(el("a", { href: live, target: "_blank", rel: "noopener noreferrer", text: "Live" }));

  return el(
    "article",
    { class: "card card--interactive project-card" },
    media,
    el(
      "div",
      { class: "project-card__body" },
      el(
        "div",
        { class: "project-card__meta" },
        el("span", { class: "mono muted", text: project.category }),
        el("span", { class: "badge", text: DEV_STATUS[project.dev_status] || "" })
      ),
      el(`h${headingLevel}`, { class: "project-card__title", text: project.title }),
      project.short_description ? el("p", { class: "muted", text: project.short_description }) : null,
      tags.length ? el("div", { class: "tag-list" }, tags) : null,
      el(
        "div",
        { class: "project-card__footer" },
        el("a", { href: `/projects/${encodeURIComponent(project.slug)}`, text: "View Case Study" }),
        links.length
          ? el("span", { class: "mono", style: "display:flex;gap:12px;" }, links)
          : el("span", { class: "mono muted", text: "Links pending" })
      )
    )
  );
}
