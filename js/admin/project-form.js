// Admin > Add or edit one project (/admin/project, or /admin/project?id=<id> to edit).
//
// Save as Draft / Save Changes keep the current visibility; Publish / Unpublish change it.
// Optional fields can be left empty: the public page simply hides them.

import { el, errorNotice } from "../ui.js";
import { supabase } from "../supabase-client.js";
import { requireAdmin, adminHeader } from "./shell.js";
import { createImageSection } from "./project-images.js";

const app = document.getElementById("app");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

let project = null; // the saved row, or null while creating
let dirty = false;
let saving = false;

const images = createImageSection({ onPendingChange: () => { dirty = true; } });
window.addEventListener("beforeunload", (event) => {
  if (dirty) { event.preventDefault(); event.returnValue = ""; }
});

// ---------- small helpers ----------

function slugify(text) {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
}
const orNull = (value) => (value.trim() === "" ? null : value.trim());
const lines = (value) => value.split("\n").map((l) => l.trim()).filter(Boolean);
const tags = (value) => [...new Set(value.split(",").map((t) => t.trim()).filter(Boolean))];

function field(label, control, hint, optional = false) {
  return el("div", { class: "field" },
    el("label", { for: control.id, text: optional ? `${label} (optional)` : label }),
    control,
    hint ? el("span", { class: "hint", text: hint }) : null);
}
const card = (title, ...children) =>
  el("section", { class: "card" }, el("div", { class: "card__body", style: "display:flex;flex-direction:column;gap:16px;" }, el("h2", { style: "font-size: 20px; line-height: 28px;", text: title }), ...children));

// ---------- the form ----------

function buildForm(flash) {
  const p = project;
  const text = (id, max, value) => el("input", { class: "input", id, type: "text", maxlength: max, value: value ?? "" });
  const area = (id, max, value, rows = 4) => { const t = el("textarea", { class: "textarea", id, maxlength: max, rows }); t.value = value ?? ""; return t; };

  const f = {
    title: text("f-title", 120, p?.title),
    slug: text("f-slug", 80, p?.slug),
    category: text("f-category", 60, p?.category),
    dev: el("select", { class: "select", id: "f-dev" },
      el("option", { value: "planned", text: "Planned" }),
      el("option", { value: "in_development", text: "In Development" }),
      el("option", { value: "completed", text: "Completed" })),
    featured: el("input", { id: "f-featured", type: "checkbox" }),
    short: area("f-short", 300, p?.short_description, 3),
    overview: area("f-overview", 5000, p?.overview, 6),
    problem: area("f-problem", 3000, p?.problem, 4),
    role: area("f-role", 3000, p?.role, 4),
    objectives: area("f-objectives", 3000, (p?.objectives || []).join("\n"), 4),
    features: area("f-features", 3000, (p?.features || []).join("\n"), 4),
    tech: text("f-tech", 400, (p?.technologies || []).join(", ")),
    github: text("f-github", 300, p?.github_url),
    live: text("f-live", 300, p?.live_url),
  };
  f.dev.value = p?.dev_status || "in_development";
  f.featured.checked = !!p?.featured;
  f.category.setAttribute("list", "category-options");
  f.github.setAttribute("placeholder", "https://github.com/...");
  f.live.setAttribute("placeholder", "https://...");

  // The web address follows the title until you edit it by hand (new projects only).
  let slugTouched = !!p;
  f.title.addEventListener("input", () => { if (!slugTouched) f.slug.value = slugify(f.title.value); });
  f.slug.addEventListener("input", () => { slugTouched = true; });

  const notices = el("div", { "aria-live": "polite" });
  if (flash) notices.append(flash);

  function collect() {
    const problems = [];
    const need = (control, message) => problems.push({ control, message });
    const title = f.title.value.trim();
    const slug = f.slug.value.trim();
    const category = f.category.value.trim();
    const github = orNull(f.github.value);
    const live = orNull(f.live.value);
    if (!title) need(f.title, "Enter a title.");
    if (!slug) need(f.slug, "Enter a web address (slug).");
    else if (!SLUG.test(slug)) need(f.slug, "The web address can only use lowercase letters, numbers and single hyphens, for example my-project.");
    if (!category) need(f.category, "Enter a category, for example Web Application.");
    if (github && !/^https?:\/\//i.test(github)) need(f.github, "The GitHub link must start with http:// or https://");
    if (live && !/^https?:\/\//i.test(live)) need(f.live, "The live link must start with http:// or https://");
    const technologies = tags(f.tech.value);
    if (technologies.length > 20) need(f.tech, "Use at most 20 technologies.");
    return {
      problems,
      values: {
        title, slug, category,
        short_description: orNull(f.short.value), overview: orNull(f.overview.value), problem: orNull(f.problem.value), role: orNull(f.role.value),
        objectives: lines(f.objectives.value), features: lines(f.features.value), technologies,
        github_url: github, live_url: live, dev_status: f.dev.value, featured: f.featured.checked,
      },
    };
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
    const { problems, values } = collect();
    if (problems.length) {
      notices.replaceChildren(errorNotice(problems.map((x) => x.message).join(" ")));
      problems[0].control.focus();
      return;
    }
    saving = true;
    buttons.forEach((b) => { b.disabled = true; });
    notices.replaceChildren(el("div", { class: "notice", role: "status", text: "Saving..." }));

    let result;
    if (project) {
      result = await supabase.from("projects").update({ ...values, status: nextStatus }).eq("id", project.id).select().single();
    } else {
      const top = await supabase.from("projects").select("sort_order").order("sort_order", { ascending: false }).limit(1);
      const nextOrder = top.data && top.data.length ? top.data[0].sort_order + 1 : 1;
      result = await supabase.from("projects").insert({ ...values, status: nextStatus, sort_order: nextOrder }).select().single();
    }

    if (result.error) {
      saving = false;
      buttons.forEach((b) => { b.disabled = false; });
      return notices.replaceChildren(errorNotice(explain(result.error)));
    }

    project = result.data;
    window.history.replaceState(null, "", `/admin/project?id=${project.id}`);
    await images.setProject(project.id);
    const failed = await images.uploadPending();
    await images.setProject(project.id);

    dirty = failed.length > 0 || images.hasPending();
    saving = false;
    const flashNode = failed.length
      ? errorNotice(`${doneText} But ${failed.length === 1 ? "this screenshot" : "these screenshots"} could not be uploaded: ${failed.join(", ")}. They are still queued below. Press Save again to retry.`)
      : el("div", { class: "notice", role: "status", text: doneText });
    show(flashNode);
  }

  const isPublished = project && project.status === "published";
  const actions = el("div", { class: "btn-row" },
    isPublished
      ? [button("Save Changes", "btn btn--primary", () => save("published", "Changes saved.")),
         button("Unpublish", "btn", () => save("draft", "Unpublished. This project is now a draft and hidden from visitors."))]
      : [button("Publish", "btn btn--primary", () => save("published", "Published. It is now on your site.")),
         button(project ? "Save Draft" : "Save as Draft", "btn", () => save("draft", "Saved as a draft."))],
    el("a", { class: "btn", href: "/admin/projects", text: "Back to Projects" }));

  const form = el("form", { class: "form", novalidate: true },
    card("Basics",
      field("Title", f.title),
      field("Web address (slug)", f.slug, `Visitors will see /projects/${f.slug.value || "your-slug"}. Changing it later breaks old links to this project.`),
      field("Category", f.category),
      field("Development status", f.dev),
      el("div", { class: "field" },
        el("label", { class: "check" }, f.featured, " Pin this project to the top of the site"))),
    card("Description",
      field("Short description", f.short, "One or two sentences shown on project cards.", true),
      field("Overview", f.overview, "Blank line = new paragraph.", true),
      field("Problem", f.problem, undefined, true),
      field("My role", f.role, undefined, true)),
    card("Details",
      field("Objectives", f.objectives, "One per line.", true),
      field("Planned features", f.features, "One per line. Shown as \"Features\" once the status is Completed.", true),
      field("Technologies", f.tech, "Separate with commas, for example HTML, CSS, JavaScript.", true)),
    card("Links",
      field("GitHub link", f.github, undefined, true),
      field("Live demo link", f.live, undefined, true)),
    card("Screenshots", images.element),
    notices,
    actions);

  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => { dirty = true; });
  form.addEventListener("change", () => { dirty = true; });
  return form;
}

function explain(error) {
  if (error.code === "23505") return "That web address is already used by another project. Change the slug and try again.";
  if (error.code === "23514") return "The database rejected a value: a field is too long or not allowed. Shorten the longest fields and try again.";
  if (error.code === "42501") return "You are not authorised to do that. Sign in again.";
  return `Could not save: ${error.message || "unknown error."}`;
}

// ---------- page ----------

const content = el("div", { class: "container", style: "display:flex;flex-direction:column;gap:24px;max-width:860px;" });
let header = null;

async function categories() {
  const { data } = await supabase.from("projects").select("category");
  return [...new Set((data || []).map((r) => r.category))].sort();
}

async function show(flash) {
  const names = await categories();
  const options = el("datalist", { id: "category-options" }, names.map((n) => el("option", { value: n })));
  const published = project && project.status === "published";
  content.replaceChildren(
    el("div", {},
      el("a", { href: "/admin/projects", text: "\u2190 All projects" }),
      el("h1", { style: "margin-top: 12px;", text: project ? "Edit project" : "Add New Project" }),
      project ? el("p", { class: "mono muted", style: "margin-top: 8px;", text: published ? "Published" : "Draft" }) : null,
      published ? el("p", { style: "margin-top: 8px;" }, el("a", { href: `/projects/${encodeURIComponent(project.slug)}`, target: "_blank", rel: "noopener noreferrer", text: "View on the site" })) : null),
    options,
    buildForm(flash));
}

function notFound(message) {
  content.replaceChildren(el("div", { class: "card card--dashed" },
    el("div", { class: "empty-state", style: "padding: 64px 24px;" },
      el("p", { text: message }),
      el("p", { style: "margin-top: 16px;" }, el("a", { href: "/admin/projects", text: "Back to Projects" })))));
}

async function start() {
  const admin = await requireAdmin();
  if (!admin) return;
  header = adminHeader(admin, "projects");
  app.replaceChildren(header, el("main", { id: "main" },
    el("section", { class: "section section--alt", style: "border-top: 0;" }, content)));

  const id = new URLSearchParams(window.location.search).get("id");
  if (id) {
    if (!UUID.test(id)) return notFound("That project address is not valid.");
    const { data, error } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
    if (error) return notFound("This project could not be loaded. Check your connection and reload.");
    if (!data) return notFound("This project does not exist.");
    project = data;
    await images.setProject(project.id);
  }
  await show();
}

start();
