// Admin > Projects: every project (drafts too) with publish, pin, reorder and delete.
//
// Public order is: pinned (featured) first, then sort_order (lower first), then newest.
// The list below is sorted the same way, so what you see is what visitors see.
// Up/Down swap a project with its neighbour inside the same group (pinned or not) and
// then renumber the whole list 1, 2, 3... so equal numbers can never cause confusion.

import { el, errorNotice } from "../ui.js";
import { supabase, mediaUrl } from "../supabase-client.js";
import { requireAdmin, adminHeader } from "./shell.js";
import { DEV_STATUS } from "../public/project-card.js";
import { thumbnailPath } from "../public/project-card.js";

const app = document.getElementById("app");
let projects = [];
let busy = false;
const status = el("div", { "aria-live": "polite" });
const list = el("div", { class: "stack", style: "display:flex;flex-direction:column;gap:12px;" });

function say(kind, text) {
  status.replaceChildren(kind === "error" ? errorNotice(text) : el("div", { class: "notice", role: "status", text }));
}

async function load() {
  const { data, error } = await supabase
    .from("projects")
    .select("id, title, slug, category, status, featured, dev_status, sort_order, project_images(path, is_thumbnail, sort_order)")
    .order("featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    list.replaceChildren();
    return say("error", "Projects could not be loaded. Check your connection, then reload the page.");
  }
  projects = data || [];
  render();
}

// Runs one action with every button locked, then refreshes the list.
async function run(label, action) {
  if (busy) return;
  busy = true;
  render();
  status.replaceChildren();
  const failure = await action();
  busy = false;
  if (failure) say("error", failure);
  else say("ok", label);
  await load();
}

const fail = (error) => (error ? `That did not work: ${friendly(error)}` : null);
function friendly(error) {
  if (error.code === "42501") return "you are not authorised. Sign in again.";
  return error.message || "unknown error.";
}

const setStatus = (p, next) => run(next === "published" ? `Published "${p.title}".` : `Unpublished "${p.title}". It is now a draft.`, async () => {
  const { error } = await supabase.from("projects").update({ status: next }).eq("id", p.id);
  return fail(error);
});

const setPinned = (p) => run(p.featured ? `Unpinned "${p.title}".` : `Pinned "${p.title}" to the top.`, async () => {
  const { error } = await supabase.from("projects").update({ featured: !p.featured }).eq("id", p.id);
  return fail(error);
});

function move(index, step) {
  const other = index + step;
  if (other < 0 || other >= projects.length || projects[other].featured !== projects[index].featured) return;
  const ordered = [...projects];
  [ordered[index], ordered[other]] = [ordered[other], ordered[index]];
  const title = projects[index].title;
  return run(`Moved "${title}" ${step < 0 ? "up" : "down"}.`, async () => {
    const changes = ordered
      .map((p, i) => ({ p, order: i + 1 }))
      .filter(({ p, order }) => p.sort_order !== order);
    const results = await Promise.all(changes.map(({ p, order }) => supabase.from("projects").update({ sort_order: order }).eq("id", p.id)));
    const bad = results.find((r) => r.error);
    return fail(bad && bad.error);
  });
}

function remove(p) {
  const ok = window.confirm(`Delete "${p.title}" permanently?\n\nIts screenshots are deleted too. This cannot be undone.`);
  if (!ok) return;
  return run(`Deleted "${p.title}".`, async () => {
    const paths = (p.project_images || []).map((i) => i.path);
    if (paths.length) {
      const { error: storageError } = await supabase.storage.from("portfolio-media").remove(paths);
      if (storageError) return fail(storageError);
    }
    const { error } = await supabase.from("projects").delete().eq("id", p.id);
    return fail(error);
  });
}

function row(p, index) {
  const thumb = mediaUrl(thumbnailPath(p.project_images));
  const groupAbove = index > 0 && projects[index - 1].featured === p.featured;
  const groupBelow = index < projects.length - 1 && projects[index + 1].featured === p.featured;
  const btn = (text, onClick, { disabled = false, cls = "btn", label } = {}) => {
    const b = el("button", { class: cls, type: "button", text, disabled: disabled || busy, "aria-label": label });
    b.addEventListener("click", onClick);
    return b;
  };
  const published = p.status === "published";

  return el("article", { class: "card" },
    el("div", { class: "card__body admin-row" },
      thumb
        ? el("img", { class: "admin-thumb", src: thumb, alt: "", loading: "lazy" })
        : el("div", { class: "admin-thumb mono muted", text: "No image" }),
      el("div", { class: "admin-row__main" },
        el("a", { class: "admin-row__title", href: `/admin/project?id=${encodeURIComponent(p.id)}`, text: p.title }),
        el("p", { class: "mono muted", text: [p.category, DEV_STATUS[p.dev_status]].filter(Boolean).join(" \u00b7 ") }),
        el("div", { class: "tag-list" },
          el("span", { class: published ? "badge badge--dot" : "badge", text: published ? "Published" : "Draft" }),
          p.featured ? el("span", { class: "badge", text: "Pinned" }) : null)),
      el("div", { class: "btn-row admin-row__actions" },
        el("a", { class: "btn", href: `/admin/project?id=${encodeURIComponent(p.id)}`, text: "Edit" }),
        btn(published ? "Unpublish" : "Publish", () => setStatus(p, published ? "draft" : "published")),
        btn(p.featured ? "Unpin" : "Pin", () => setPinned(p)),
        btn("\u2191", () => move(index, -1), { disabled: !groupAbove, cls: "btn btn--icon", label: `Move ${p.title} up` }),
        btn("\u2193", () => move(index, 1), { disabled: !groupBelow, cls: "btn btn--icon", label: `Move ${p.title} down` }),
        btn("Delete", () => remove(p), { cls: "btn btn--danger" }))));
}

function render() {
  if (projects.length === 0) {
    list.replaceChildren(el("div", { class: "card card--dashed" },
      el("div", { class: "empty-state", style: "padding: 64px 24px;" },
        el("h4", { style: "color: var(--on-surface);", text: "No projects yet" }),
        el("p", { style: "margin-top: 8px;", text: "Click Add New Project to create your first one." }))));
    return;
  }
  list.replaceChildren(...projects.map(row));
}

async function start() {
  const admin = await requireAdmin();
  if (!admin) return;
  app.replaceChildren(
    adminHeader(admin, "projects"),
    el("main", { id: "main" },
      el("div", { class: "page-head" }, el("div", { class: "container" },
        el("div", { style: "display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;" },
          el("div", {}, el("span", { class: "eyebrow", text: "Manage" }), el("h1", { style: "margin-top: 8px;", text: "Projects" })),
          el("a", { class: "btn btn--primary", href: "/admin/project", text: "Add New Project" })),
        el("p", { class: "lead", style: "margin-top: 16px;", text: "Pinned projects show first on the site. Use the arrows to set the order inside each group." }))),
      el("section", { class: "section section--alt", style: "border-top: 0;" },
        el("div", { class: "container", style: "display:flex;flex-direction:column;gap:16px;" }, status, list))));
  await load();
}

start();
