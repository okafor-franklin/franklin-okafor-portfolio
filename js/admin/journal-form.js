// Admin > Write or edit one journal post (/admin/journal-post, or ?id=<id> to edit).
// The body is Markdown. Preview uses the SAME sanitising renderer as the public site,
// so what you preview is exactly what visitors get.

import { el, errorNotice } from "../ui.js";
import { supabase } from "../supabase-client.js";
import { requireAdmin, adminHeader } from "./shell.js";

const app = document.getElementById("app");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

let post = null;
let dirty = false;
let saving = false;
window.addEventListener("beforeunload", (event) => {
  if (dirty) { event.preventDefault(); event.returnValue = ""; }
});

function slugify(text) {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}
const orNull = (value) => (value.trim() === "" ? null : value.trim());

function field(label, control, hint, optional = false) {
  return el("div", { class: "field" },
    el("label", { for: control.id, text: optional ? `${label} (optional)` : label }),
    control,
    hint ? el("span", { class: "hint", text: hint }) : null);
}

function buildForm(flash, topics) {
  const p = post;
  const text = (id, max, value) => el("input", { class: "input", id, type: "text", maxlength: max, value: value ?? "" });
  const f = {
    title: text("f-title", 150, p?.title),
    slug: text("f-slug", 80, p?.slug),
    topic: text("f-topic", 60, p?.topic),
    summary: el("textarea", { class: "textarea", id: "f-summary", maxlength: 400, rows: 3 }),
    body: el("textarea", { class: "textarea textarea--code", id: "f-body", maxlength: 50000, rows: 20 }),
  };
  f.summary.value = p?.summary ?? "";
  f.body.value = p?.body ?? "";
  f.topic.setAttribute("list", "topic-options");

  let slugTouched = !!p;
  f.title.addEventListener("input", () => { if (!slugTouched) f.slug.value = slugify(f.title.value); });
  f.slug.addEventListener("input", () => { slugTouched = true; });

  const notices = el("div", { "aria-live": "polite" });
  if (flash) notices.append(flash);

  // Write / Preview
  const preview = el("div", { class: "markdown card card__body", hidden: true });
  const writeBtn = el("button", { class: "btn btn--primary", type: "button", text: "Write" });
  const previewBtn = el("button", { class: "btn", type: "button", text: "Preview" });
  writeBtn.addEventListener("click", () => {
    f.body.hidden = false; preview.hidden = true;
    writeBtn.className = "btn btn--primary"; previewBtn.className = "btn";
  });
  previewBtn.addEventListener("click", async () => {
    previewBtn.disabled = true;
    try {
      const { renderMarkdown } = await import("../public/markdown.js");
      preview.replaceChildren(f.body.value.trim() ? renderMarkdown(f.body.value) : el("p", { class: "muted", text: "Nothing to preview yet." }));
      f.body.hidden = true; preview.hidden = false;
      previewBtn.className = "btn btn--primary"; writeBtn.className = "btn";
    } catch {
      notices.replaceChildren(errorNotice("The preview could not load (the Markdown library did not download). Check your connection and try again."));
    }
    previewBtn.disabled = false;
  });

  function collect(forPublish) {
    const problems = [];
    const need = (control, message) => problems.push({ control, message });
    const title = f.title.value.trim();
    const slug = f.slug.value.trim();
    if (!title) need(f.title, "Enter a title.");
    if (!slug) need(f.slug, "Enter a web address (slug).");
    else if (!SLUG.test(slug)) need(f.slug, "The web address can only use lowercase letters, numbers and single hyphens, for example my-first-post.");
    if (forPublish && !f.body.value.trim()) need(f.body, "Write something in the post before publishing it.");
    return { problems, values: { title, slug, topic: orNull(f.topic.value), summary: orNull(f.summary.value), body: f.body.value.trim() === "" ? null : f.body.value } };
  }

  const buttons = [];
  const button = (label, cls, onClick) => {
    const b = el("button", { class: cls, type: "button", text: label });
    b.addEventListener("click", onClick);
    buttons.push(b);
    return b;
  };

  async function save(nextStatus, doneText) {
    if (saving) return;
    const { problems, values } = collect(nextStatus === "published");
    if (problems.length) {
      notices.replaceChildren(errorNotice(problems.map((x) => x.message).join(" ")));
      if (problems[0].control === f.body) { writeBtn.click(); }
      problems[0].control.focus();
      return;
    }
    saving = true;
    buttons.forEach((b) => { b.disabled = true; });
    notices.replaceChildren(el("div", { class: "notice", role: "status", text: "Saving..." }));

    const row = { ...values, status: nextStatus };
    if (nextStatus === "published" && !(post && post.published_at)) row.published_at = new Date().toISOString();
    const result = post
      ? await supabase.from("journal_posts").update(row).eq("id", post.id).select().single()
      : await supabase.from("journal_posts").insert(row).select().single();

    saving = false;
    if (result.error) {
      buttons.forEach((b) => { b.disabled = false; });
      return notices.replaceChildren(errorNotice(explain(result.error)));
    }
    post = result.data;
    dirty = false;
    window.history.replaceState(null, "", `/admin/journal-post?id=${post.id}`);
    show(el("div", { class: "notice", role: "status", text: doneText }));
  }

  const isPublished = post && post.status === "published";
  const actions = el("div", { class: "btn-row" },
    isPublished
      ? [button("Save Changes", "btn btn--primary", () => save("published", "Changes saved.")),
         button("Unpublish", "btn", () => save("draft", "Unpublished. This post is now a draft and hidden from visitors."))]
      : [button("Publish", "btn btn--primary", () => save("published", "Published. It is now on your site.")),
         button(post ? "Save Draft" : "Save as Draft", "btn", () => save("draft", "Saved as a draft."))],
    el("a", { class: "btn", href: "/admin/journal", text: "Back to Journal" }));

  const form = el("form", { class: "form", novalidate: true },
    el("section", { class: "card" }, el("div", { class: "card__body", style: "display:flex;flex-direction:column;gap:16px;" },
      field("Title", f.title),
      field("Web address (slug)", f.slug, `Visitors will see /journal/${f.slug.value || "your-slug"}. Changing it later breaks old links to this post.`),
      field("Topic", f.topic, "A short label such as Security or Web Development.", true),
      field("Summary", f.summary, "One or two sentences shown in the journal list.", true))),
    el("section", { class: "card" }, el("div", { class: "card__body", style: "display:flex;flex-direction:column;gap:16px;" },
      el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;" },
        el("label", { for: "f-body", style: "font-weight:600;", text: "Post" }),
        el("div", { class: "btn-row" }, writeBtn, previewBtn)),
      f.body, preview,
      el("span", { class: "hint", text: "Basic Markdown: ## Heading, - list item, 1. numbered item, **bold**, `code`, a line of three backticks to start and end a code block, > quote, [link text](https://address). Start headings at ## (the title is already the main heading)." }))),
    notices,
    actions,
    el("datalist", { id: "topic-options" }, topics.map((t) => el("option", { value: t }))));

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => { dirty = true; });
  return form;
}

function explain(error) {
  if (error.code === "23505") return "That web address is already used by another post. Change the slug and try again.";
  if (error.code === "23514") return "The database rejected a value: a field is too long. Shorten the longest fields and try again.";
  if (error.code === "42501") return "You are not authorised to do that. Sign in again.";
  return `Could not save: ${error.message || "unknown error."}`;
}

const content = el("div", { class: "container", style: "display:flex;flex-direction:column;gap:24px;max-width:860px;" });

async function show(flash) {
  const { data } = await supabase.from("journal_posts").select("topic");
  const topics = [...new Set((data || []).map((r) => r.topic).filter(Boolean))].sort();
  const published = post && post.status === "published";
  content.replaceChildren(
    el("div", {},
      el("a", { href: "/admin/journal", text: "\u2190 All posts" }),
      el("h1", { style: "margin-top: 12px;", text: post ? "Edit post" : "New Post" }),
      post ? el("p", { class: "mono muted", style: "margin-top: 8px;", text: published ? "Published" : "Draft" }) : null,
      published ? el("p", { style: "margin-top: 8px;" }, el("a", { href: `/journal/${encodeURIComponent(post.slug)}`, target: "_blank", rel: "noopener noreferrer", text: "View on the site" })) : null),
    buildForm(flash, topics));
}

function notFound(message) {
  content.replaceChildren(el("div", { class: "card card--dashed" },
    el("div", { class: "empty-state", style: "padding: 64px 24px;" },
      el("p", { text: message }),
      el("p", { style: "margin-top: 16px;" }, el("a", { href: "/admin/journal", text: "Back to Journal" })))));
}

async function start() {
  const admin = await requireAdmin();
  if (!admin) return;
  app.replaceChildren(adminHeader(admin, "journal"), el("main", { id: "main" },
    el("section", { class: "section section--alt", style: "border-top: 0;" }, content)));
  const id = new URLSearchParams(window.location.search).get("id");
  if (id) {
    if (!UUID.test(id)) return notFound("That post address is not valid.");
    const { data, error } = await supabase.from("journal_posts").select("*").eq("id", id).maybeSingle();
    if (error) return notFound("This post could not be loaded. Check your connection and reload.");
    if (!data) return notFound("This post does not exist.");
    post = data;
  }
  await show();
}

start();
