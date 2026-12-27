// Admin > one simple content list (skills, experience, education, certifications, achievements).
// Which one is decided by <body data-type="..."> and described in content-types.js.
// Shows every item (hidden ones too) with Edit, Publish/Unpublish, Up/Down and Delete,
// plus one Add/Edit form at the top. The order here is the order on the public site.

import { el, errorNotice } from "../ui.js";
import { supabase, mediaUrl } from "../supabase-client.js";
import { requireAdmin, adminHeader } from "./shell.js";
import { TYPES } from "./content-types.js";

const BUCKET = "portfolio-media";
const FILE_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" };
const MAX_BYTES = 5 * 1024 * 1024;
const URL_OK = /^https?:\/\/\S+$/i;

const type = TYPES[document.body.dataset.type];
const app = document.getElementById("app");
let rows = [];
let editing = null;      // the row being edited, or null when adding
let busy = false;
let dirty = false;

window.addEventListener("beforeunload", (event) => {
  if (dirty) { event.preventDefault(); event.returnValue = ""; }
});

const status = el("div", { "aria-live": "polite" });
const formHost = el("div");
const list = el("div", { style: "display:flex;flex-direction:column;gap:12px;" });
const say = (kind, text) => status.replaceChildren(kind === "error" ? errorNotice(text) : el("div", { class: "notice", role: "status", text }));

function explain(error) {
  if (error.code === "23514") return "The database rejected a value: a field is too long, or a link is not a valid web address.";
  if (error.code === "42501") return "You are not authorised to do that. Sign in again.";
  return `That did not work: ${error.message || "unknown error."}`;
}

async function load() {
  const { data, error } = await supabase.from(type.table).select("*").order("sort_order", { ascending: true });
  if (error) {
    list.replaceChildren();
    return say("error", "The list could not be loaded. Check your connection, then reload the page.");
  }
  rows = data || [];
  renderList();
}

// ---------- Form ----------

function openForm(row) {
  editing = row;
  dirty = false;
  const controls = {};
  let removeFile = false;
  let newFile = null;
  const notices = el("div", { "aria-live": "polite" });

  const fieldEls = type.fields.map((f) => {
    const id = `f-${f.key}`;
    const value = row ? row[f.key] : (f.defaultValue ?? null);
    let control;
    if (f.type === "textarea" || f.type === "lines") {
      control = el("textarea", { class: "textarea", id, maxlength: f.max || null, rows: f.rows || 4 });
      control.value = f.type === "lines" ? (value || []).join("\n") : (value ?? "");
    } else if (f.type === "select") {
      control = el("select", { class: "input", id },
        !f.required ? el("option", { value: "", text: "None" }) : null,
        f.options.map(([v, label]) => el("option", { value: v, text: label })));
      control.value = value ?? "";
    } else if (f.type === "check") {
      control = el("input", { id, type: "checkbox" });
      control.checked = !!value;
    } else if (f.type === "file") {
      control = el("input", { class: "input", id, type: "file", accept: "image/png,image/jpeg,image/webp,application/pdf" });
    } else {
      control = el("input", { class: "input", id, type: f.type === "date" ? "date" : f.type === "url" ? "url" : "text", maxlength: f.max || null, value: value ?? "" });
    }
    controls[f.key] = control;
    if (f.suggest) {
      control.setAttribute("list", `${id}-options`);
    }

    if (f.type === "check") {
      return el("div", { class: "field" }, el("label", { class: "check" }, control, ` ${f.label}`));
    }
    const extra = [];
    if (f.type === "file") {
      const fileInfo = el("div", { style: "display:flex;gap:12px;align-items:center;flex-wrap:wrap;" });
      const showFile = () => {
        const current = row && row.file_path && !removeFile ? row.file_path : null;
        fileInfo.replaceChildren(...(current
          ? [el("a", { href: mediaUrl(current), target: "_blank", rel: "noopener noreferrer", text: "View current file" }), (() => {
              const b = el("button", { class: "btn btn--danger", type: "button", text: "Remove file" });
              b.addEventListener("click", () => { removeFile = true; dirty = true; showFile(); });
              return b;
            })()]
          : [el("span", { class: "muted", text: removeFile ? "The file will be removed when you save." : "No file yet." })]));
      };
      showFile();
      control.addEventListener("change", () => {
        newFile = control.files[0] || null;
        if (newFile && !FILE_TYPES[newFile.type]) { notices.replaceChildren(errorNotice("Only PNG, JPG, WebP or PDF files are allowed.")); newFile = null; control.value = ""; }
        else if (newFile && newFile.size > MAX_BYTES) { notices.replaceChildren(errorNotice("That file is larger than 5 MB.")); newFile = null; control.value = ""; }
        else notices.replaceChildren();
      });
      extra.push(fileInfo);
    }
    return el("div", { class: "field" },
      el("label", { for: id, text: f.required ? f.label : `${f.label} (optional)` }),
      ...extra, control,
      f.hint ? el("span", { class: "hint", text: f.hint }) : null);
  });

  const published = el("input", { id: "f-published", type: "checkbox" });
  published.checked = row ? row.published : false;
  const save = el("button", { class: "btn btn--primary", type: "button", text: row ? "Save Changes" : `Add ${type.noun}` });
  const cancel = el("button", { class: "btn", type: "button", text: "Cancel" });
  cancel.addEventListener("click", () => { if (!dirty || window.confirm("Discard your changes?")) closeForm(); });

  const suggestions = type.fields.filter((f) => f.suggest).map((f) =>
    el("datalist", { id: `f-${f.key}-options` }, [...new Set(rows.map((r) => r[f.key]).filter(Boolean))].sort().map((v) => el("option", { value: v }))));

  save.addEventListener("click", async () => {
    if (busy) return;
    const values = {};
    for (const f of type.fields) {
      const c = controls[f.key];
      if (f.type === "file") continue;
      if (f.type === "check") { values[f.key] = c.checked; continue; }
      const raw = c.value.trim();
      if (f.type === "lines") { values[f.key] = c.value.split("\n").map((s) => s.trim()).filter(Boolean); continue; }
      if (f.required && !raw) { notices.replaceChildren(errorNotice(`Enter the ${f.label.toLowerCase()}.`)); return c.focus(); }
      if (f.type === "url" && raw && !URL_OK.test(raw)) { notices.replaceChildren(errorNotice(`${f.label} must start with http:// or https://.`)); return c.focus(); }
      values[f.key] = raw === "" ? null : raw;
    }
    if (type.dates) {
      const [from, to] = type.dates;
      if (values.ongoing) values[to] = null;
      else if (values[from] && values[to] && values[to] < values[from]) { notices.replaceChildren(errorNotice("The end date is before the start date.")); return controls[to].focus(); }
    }
    values.published = published.checked;
    values.updated_at = new Date().toISOString();

    busy = true; save.disabled = true; cancel.disabled = true;
    notices.replaceChildren(el("div", { class: "notice", role: "status", text: "Saving..." }));

    // Certificate file: upload first; remove the old one only after the row is saved.
    const oldFile = row ? row.file_path : null;
    let uploaded = null;
    if (type.fields.some((f) => f.type === "file")) {
      if (newFile) {
        uploaded = `certifications/${crypto.randomUUID()}.${FILE_TYPES[newFile.type]}`;
        const up = await supabase.storage.from(BUCKET).upload(uploaded, newFile, { contentType: newFile.type, upsert: false });
        if (up.error) { busy = false; save.disabled = false; cancel.disabled = false; return notices.replaceChildren(errorNotice(`Upload failed: ${up.error.message}`)); }
        values.file_path = uploaded;
      } else if (removeFile) values.file_path = null;
    }

    let result;
    if (row) result = await supabase.from(type.table).update(values).eq("id", row.id);
    else {
      values.sort_order = rows.reduce((m, r) => Math.max(m, r.sort_order), 0) + 1;
      result = await supabase.from(type.table).insert(values);
    }
    busy = false;
    if (result.error) {
      if (uploaded) await supabase.storage.from(BUCKET).remove([uploaded]);   // no orphan file
      save.disabled = false; cancel.disabled = false;
      return notices.replaceChildren(errorNotice(explain(result.error)));
    }
    if (oldFile && (uploaded || removeFile)) await supabase.storage.from(BUCKET).remove([oldFile]);
    const name = values[type.titleKey];
    closeForm();
    say("ok", row ? `Saved "${name}".` : `Added "${name}".${values.published ? "" : " It is hidden until you publish it."}`);
    await load();
  });

  const form = el("form", { class: "form", novalidate: true },
    el("section", { class: "card" }, el("div", { class: "card__body", style: "display:flex;flex-direction:column;gap:16px;" },
      el("h2", { style: "font-size:20px;", text: row ? `Edit ${type.noun}` : `New ${type.noun}` }),
      ...fieldEls,
      el("div", { class: "field" }, el("label", { class: "check" }, published, " Show on the site (published)")),
      notices,
      el("div", { class: "btn-row" }, save, cancel))),
    ...suggestions);
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => { dirty = true; });
  formHost.replaceChildren(form);
  renderList();
  const first = form.querySelector("input:not([type=checkbox]),textarea,select");
  if (first) first.focus();
  form.scrollIntoView({ block: "start" });
}

function closeForm() {
  editing = null; dirty = false;
  formHost.replaceChildren();
  renderList();
}

// ---------- List ----------

async function run(okText, action) {
  if (busy) return;
  busy = true; renderList(); status.replaceChildren();
  let error = null;
  try { error = await action(); } catch (e) { error = e; }
  busy = false;
  if (error) say("error", explain(error)); else say("ok", okText);
  await load();
}

const setPublished = (r, value) => run(value ? `Published "${r[type.titleKey]}".` : `Unpublished "${r[type.titleKey]}". It is now hidden.`, async () =>
  (await supabase.from(type.table).update({ published: value }).eq("id", r.id)).error);

async function move(index, step) {
  const order = rows.slice();
  const j = index + step;
  if (j < 0 || j >= order.length) return null;
  [order[index], order[j]] = [order[j], order[index]];
  for (let i = 0; i < order.length; i++) {
    if (order[i].sort_order !== i + 1) {
      const { error } = await supabase.from(type.table).update({ sort_order: i + 1 }).eq("id", order[i].id);
      if (error) return error;
    }
  }
  return null;
}

function remove(r) {
  if (!window.confirm(`Delete "${r[type.titleKey]}" permanently?\n\nThis cannot be undone.`)) return;
  if (editing && editing.id === r.id) closeForm();
  return run(`Deleted "${r[type.titleKey]}".`, async () => {
    const { error } = await supabase.from(type.table).delete().eq("id", r.id);
    if (!error && r.file_path) await supabase.storage.from(BUCKET).remove([r.file_path]);
    return error;
  });
}

function renderRow(r, index) {
  const btn = (text, onClick, cls = "btn", disabled = false) => {
    const b = el("button", { class: cls, type: "button", text, disabled: busy || disabled });
    b.addEventListener("click", onClick);
    return b;
  };
  return el("article", { class: "card" },
    el("div", { class: "card__body admin-row" },
      el("div", { class: "admin-row__main" },
        el("span", { class: "admin-row__title", text: r[type.titleKey] }),
        type.subtitle(r).filter(Boolean).length ? el("p", { class: "mono muted", text: type.subtitle(r).filter(Boolean).join(" \u00b7 ") }) : null,
        el("div", { class: "tag-list" }, el("span", { class: r.published ? "badge badge--dot" : "badge", text: r.published ? "Published" : "Draft" }))),
      el("div", { class: "btn-row admin-row__actions" },
        btn("Edit", () => { if (!dirty || window.confirm("Discard your changes?")) openForm(r); }),
        r.published ? btn("Unpublish", () => setPublished(r, false)) : btn("Publish", () => setPublished(r, true)),
        btn("Up", () => run("Moved up.", () => move(index, -1)), "btn", index === 0),
        btn("Down", () => run("Moved down.", () => move(index, 1)), "btn", index === rows.length - 1),
        btn("Delete", () => remove(r), "btn btn--danger"))));
}

function renderList() {
  if (rows.length === 0) {
    list.replaceChildren(el("div", { class: "card card--dashed" },
      el("div", { class: "empty-state", style: "padding: 64px 24px;" },
        el("h4", { style: "color: var(--on-surface);", text: `No ${type.heading.toLowerCase()} yet` }),
        el("p", { style: "margin-top: 8px;", text: `Click Add ${type.noun} to create the first one.` }))));
    return;
  }
  list.replaceChildren(...rows.map(renderRow));
}

// ---------- Start ----------

async function start() {
  const admin = await requireAdmin();
  if (!admin) return;
  const addBtn = el("button", { class: "btn btn--primary", type: "button", text: `Add ${type.noun}` });
  addBtn.addEventListener("click", () => { if (!dirty || window.confirm("Discard your changes?")) openForm(null); });
  app.replaceChildren(
    adminHeader(admin, type.nav),
    el("main", { id: "main" },
      el("div", { class: "page-head" }, el("div", { class: "container" },
        el("div", { style: "display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;" },
          el("div", {}, el("span", { class: "eyebrow", text: "Manage" }), el("h1", { style: "margin-top: 8px;", text: type.heading })),
          addBtn),
        el("p", { class: "lead", style: "margin-top: 16px;", text: type.intro }))),
      el("section", { class: "section section--alt", style: "border-top: 0;" },
        el("div", { class: "container", style: "display:flex;flex-direction:column;gap:16px;max-width:860px;" }, status, formHost, list))));
  await load();
}

if (!type) document.body.textContent = "Unknown page.";
else start();
