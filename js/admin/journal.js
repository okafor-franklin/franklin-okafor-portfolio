// Admin > Journal: every post (drafts too) with publish, unpublish and delete.

import { el, errorNotice, formatDay } from "../ui.js";
import { supabase } from "../supabase-client.js";
import { requireAdmin, adminHeader } from "./shell.js";

const app = document.getElementById("app");
let posts = [];
let busy = false;
const status = el("div", { "aria-live": "polite" });
const list = el("div", { style: "display:flex;flex-direction:column;gap:12px;" });

function say(kind, text) {
  status.replaceChildren(kind === "error" ? errorNotice(text) : el("div", { class: "notice", role: "status", text }));
}

async function load() {
  const { data, error } = await supabase
    .from("journal_posts")
    .select("id, title, slug, topic, status, published_at, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    list.replaceChildren();
    return say("error", "Posts could not be loaded. Check your connection, then reload the page.");
  }
  posts = data || [];
  render();
}

async function run(okText, action) {
  if (busy) return;
  busy = true; render(); status.replaceChildren();
  const error = await action();
  busy = false;
  if (error) say("error", error.code === "42501" ? "That did not work: you are not authorised. Sign in again." : `That did not work: ${error.message || "unknown error."}`);
  else say("ok", okText);
  await load();
}

const publish = (p) => run(`Published "${p.title}".`, async () =>
  (await supabase.from("journal_posts").update({ status: "published", published_at: p.published_at || new Date().toISOString() }).eq("id", p.id)).error);
const unpublish = (p) => run(`Unpublished "${p.title}". It is now a draft.`, async () =>
  (await supabase.from("journal_posts").update({ status: "draft" }).eq("id", p.id)).error);
const remove = (p) => {
  if (!window.confirm(`Delete "${p.title}" permanently?\n\nThis cannot be undone.`)) return;
  return run(`Deleted "${p.title}".`, async () => (await supabase.from("journal_posts").delete().eq("id", p.id)).error);
};

function row(p) {
  const published = p.status === "published";
  const btn = (text, onClick, cls = "btn") => {
    const b = el("button", { class: cls, type: "button", text, disabled: busy });
    b.addEventListener("click", onClick);
    return b;
  };
  const editHref = `/admin/journal-post?id=${encodeURIComponent(p.id)}`;
  return el("article", { class: "card" },
    el("div", { class: "card__body admin-row" },
      el("div", { class: "admin-row__main" },
        el("a", { class: "admin-row__title", href: editHref, text: p.title }),
        el("p", { class: "mono muted", text: [p.topic, published ? formatDay(p.published_at) : "Not published"].filter(Boolean).join(" \u00b7 ") }),
        el("div", { class: "tag-list" }, el("span", { class: published ? "badge badge--dot" : "badge", text: published ? "Published" : "Draft" }))),
      el("div", { class: "btn-row admin-row__actions" },
        el("a", { class: "btn", href: editHref, text: "Edit" }),
        published ? btn("Unpublish", () => unpublish(p)) : btn("Publish", () => publish(p)),
        btn("Delete", () => remove(p), "btn btn--danger"))));
}

function render() {
  if (posts.length === 0) {
    list.replaceChildren(el("div", { class: "card card--dashed" },
      el("div", { class: "empty-state", style: "padding: 64px 24px;" },
        el("h4", { style: "color: var(--on-surface);", text: "No posts yet" }),
        el("p", { style: "margin-top: 8px;", text: "Click New Post to write your first one." }))));
    return;
  }
  list.replaceChildren(...posts.map(row));
}

async function start() {
  const admin = await requireAdmin();
  if (!admin) return;
  app.replaceChildren(
    adminHeader(admin, "journal"),
    el("main", { id: "main" },
      el("div", { class: "page-head" }, el("div", { class: "container" },
        el("div", { style: "display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;" },
          el("div", {}, el("span", { class: "eyebrow", text: "Manage" }), el("h1", { style: "margin-top: 8px;", text: "Journal" })),
          el("a", { class: "btn btn--primary", href: "/admin/journal-post", text: "New Post" })),
        el("p", { class: "lead", style: "margin-top: 16px;", text: "Notes and write-ups. Only published posts appear on the site." }))),
      el("section", { class: "section section--alt", style: "border-top: 0;" },
        el("div", { class: "container", style: "display:flex;flex-direction:column;gap:16px;" }, status, list))));
  await load();
}

start();
