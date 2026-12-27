// Admin > Profile (/admin/profile): your name, bio, photo, contact email and social links.
// The profile is ONE row (id = 1). Empty optional fields are saved as empty and the public pages hide them.
// The photo and the social links apply immediately; the text fields apply when you click Save Profile.

import { el, errorNotice } from "../ui.js";
import { supabase, mediaUrl } from "../supabase-client.js";
import { requireAdmin, adminHeader } from "./shell.js";

const app = document.getElementById("app");
const BUCKET = "portfolio-media";
const EXTENSIONS = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PAIR = "display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:12px;";
const URL_OK = /^https?:\/\/\S+$/i;

let profile = null;   // saved row, or null if none yet
let links = [];       // saved social_links rows, in order
let dirty = false;
window.addEventListener("beforeunload", (event) => {
  if (dirty) { event.preventDefault(); event.returnValue = ""; }
});

const orNull = (value) => (value.trim() === "" ? null : value.trim());
const say = (host, kind, text) =>
  host.replaceChildren(text ? (kind === "error" ? errorNotice(text) : el("div", { class: "notice", role: "status", text })) : "");

function explain(error) {
  if (error.code === "23514") return "The database rejected a value: a field is too long or the email or link is not valid.";
  if (error.code === "42501") return "You are not authorised to do that. Sign in again.";
  return `Could not save: ${error.message || "unknown error."}`;
}

function field(label, control, hint, optional = true) {
  return el("div", { class: "field" },
    el("label", { for: control.id, text: optional ? `${label} (optional)` : label }),
    control,
    hint ? el("span", { class: "hint", text: hint }) : null);
}

// ---------- Profile text fields ----------

function profileCard() {
  const p = profile || {};
  const text = (id, max, value) => el("input", { class: "input", id, type: "text", maxlength: max, value: value ?? "" });
  const area = (id, max, rows, value) => {
    const a = el("textarea", { class: "textarea", id, maxlength: max, rows });
    a.value = value ?? "";
    return a;
  };
  const f = {
    name: text("p-name", 100, p.name),
    headline: text("p-headline", 200, p.headline),
    tagline: text("p-tagline", 200, p.tagline),
    short_bio: area("p-short", 1000, 4, p.short_bio),
    full_bio: area("p-full", 5000, 10, p.full_bio),
    background: area("p-background", 3000, 5, p.background),
    interests: area("p-interests", 3000, 5, p.interests),
    availability: text("p-availability", 100, p.availability),
    email: el("input", { class: "input", id: "p-email", type: "email", maxlength: 200, value: p.email ?? "" }),
  };
  const notices = el("div", { "aria-live": "polite" });
  const save = el("button", { class: "btn btn--primary", type: "button", text: "Save Profile" });

  save.addEventListener("click", async () => {
    const name = f.name.value.trim();
    const email = f.email.value.trim();
    if (!name) { say(notices, "error", "Enter your name."); return f.name.focus(); }
    if (email && !EMAIL.test(email)) { say(notices, "error", "That email address does not look right."); return f.email.focus(); }
    save.disabled = true;
    say(notices, "ok", "Saving...");
    const row = {
      id: 1, name,
      headline: orNull(f.headline.value), tagline: orNull(f.tagline.value),
      short_bio: orNull(f.short_bio.value), full_bio: orNull(f.full_bio.value),
      background: orNull(f.background.value), interests: orNull(f.interests.value),
      availability: orNull(f.availability.value), email: email || null,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase.from("profile").upsert(row).select().single();
    save.disabled = false;
    if (error) return say(notices, "error", explain(error));
    profile = data;
    dirty = false;
    say(notices, "ok", "Profile saved. It is now on your site.");
  });

  const box = (children) => el("div", { class: "card__body", style: "display:flex;flex-direction:column;gap:16px;" }, children);
  const form = el("form", { class: "form", novalidate: true },
    el("section", { class: "card" }, box([
      el("h2", { style: "font-size:20px;", text: "About you" }),
      field("Name", f.name, null, false),
      field("Headline", f.headline, "The big line on the home page."),
      field("Tagline", f.tagline, "Shown in the site header and footer and on the About page."),
      field("Availability", f.availability, "For example: Open to Internships and Collaboration. Shown on the About page."),
      field("Public contact email", f.email, "Visitors use this to email you. Leave empty to hide it."),
    ])),
    el("section", { class: "card" }, box([
      el("h2", { style: "font-size:20px;", text: "Biography" }),
      field("Short bio", f.short_bio, "Shown on the home page. If the full biography is empty it is also used on the About page."),
      field("Full biography", f.full_bio, "Shown on the About page. Leave a blank line between paragraphs."),
      field("Background", f.background, "Education and experience in a few sentences."),
      field("Interests", f.interests),
    ])),
    notices,
    el("div", { class: "btn-row" }, save));
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", () => { dirty = true; });
  return form;
}

// ---------- Photo ----------

function photoCard() {
  const notices = el("div", { "aria-live": "polite" });
  const host = el("div", { style: "display:flex;flex-direction:column;gap:16px;" });
  const input = el("input", { class: "input", id: "photo-input", type: "file", accept: "image/png,image/jpeg,image/webp" });
  let busy = false;

  async function setPhoto(path) {
    const { data, error } = await supabase.from("profile")
      .upsert({ id: 1, name: profile?.name || "Franklin Okafor", photo_path: path, updated_at: new Date().toISOString() })
      .select().single();
    if (error) throw error;
    profile = { ...(profile || {}), ...data };
  }

  input.addEventListener("change", async () => {
    const file = input.files[0];
    input.value = "";
    if (!file || busy) return;
    if (!EXTENSIONS[file.type]) return say(notices, "error", "Only PNG, JPG or WebP images are allowed.");
    if (file.size > MAX_BYTES) return say(notices, "error", "That image is larger than 5 MB.");
    busy = true;
    say(notices, "ok", "Uploading...");
    const old = profile?.photo_path || null;
    const path = `profile/${crypto.randomUUID()}.${EXTENSIONS[file.type]}`;
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) { busy = false; return say(notices, "error", `Upload failed: ${up.error.message}`); }
    try {
      await setPhoto(path);
    } catch (error) {
      await supabase.storage.from(BUCKET).remove([path]);   // do not leave an unused file behind
      busy = false;
      return say(notices, "error", explain(error));
    }
    if (old) await supabase.storage.from(BUCKET).remove([old]);
    busy = false;
    say(notices, "ok", "Photo saved. It now shows on your About page.");
    render();
  });

  function render() {
    const path = profile?.photo_path;
    const remove = el("button", { class: "btn btn--danger", type: "button", text: "Remove photo" });
    remove.addEventListener("click", async () => {
      if (busy || !window.confirm("Remove your photo from the site?")) return;
      busy = true;
      try {
        await setPhoto(null);
        await supabase.storage.from(BUCKET).remove([path]);
        say(notices, "ok", "Photo removed.");
      } catch (error) {
        say(notices, "error", explain(error));
      }
      busy = false;
      render();
    });
    host.replaceChildren(path
      ? el("div", { style: "display:flex;gap:16px;align-items:center;flex-wrap:wrap;" },
          el("img", { class: "admin-thumb", src: mediaUrl(path), alt: "Your current photo", style: "width:96px;height:96px;object-fit:cover;border-radius:12px;" }), remove)
      : el("p", { class: "muted", text: "No photo yet. The About page shows no picture until you add one." }));
  }
  render();

  return el("section", { class: "card" }, el("div", { class: "card__body", style: "display:flex;flex-direction:column;gap:16px;" },
    el("h2", { style: "font-size:20px;", text: "Photo" }),
    host,
    field("Choose a photo", input, "PNG, JPG or WebP, up to 5 MB. A square picture works best. It is public once uploaded."),
    notices));
}

// ---------- Social links ----------

function linksCard() {
  const notices = el("div", { "aria-live": "polite" });
  const list = el("div", { style: "display:flex;flex-direction:column;gap:12px;" });
  let busy = false;

  async function run(work, done) {
    if (busy) return;
    busy = true;
    say(notices, "ok", "Saving...");
    try {
      await work();
      say(notices, "ok", done);
    } catch (error) {
      say(notices, "error", explain(error));
    }
    busy = false;
    render();
  }

  async function reload() {
    const { data, error } = await supabase.from("social_links").select("*").order("sort_order", { ascending: true });
    if (error) throw error;
    links = data || [];
  }

  async function move(index, step) {
    const order = links.slice();
    const j = index + step;
    if (j < 0 || j >= order.length) return;
    [order[index], order[j]] = [order[j], order[index]];
    for (let i = 0; i < order.length; i++) {
      if (order[i].sort_order !== i + 1) {
        const { error } = await supabase.from("social_links").update({ sort_order: i + 1 }).eq("id", order[i].id);
        if (error) throw error;
      }
    }
    await reload();
  }

  function check(label, url) {
    if (!label.trim()) return "Enter a label, for example GitHub.";
    if (!URL_OK.test(url.trim())) return "The link must start with http:// or https://.";
    return null;
  }

  function row(link, index) {
    const label = el("input", { class: "input", type: "text", maxlength: 50, value: link.label, "aria-label": "Label" });
    const url = el("input", { class: "input", type: "url", value: link.url, "aria-label": "Link address" });
    const button = (text, cls, onClick, disabled) => {
      const b = el("button", { class: cls, type: "button", text, disabled: disabled ? true : null });
      b.addEventListener("click", onClick);
      return b;
    };
    return el("div", { class: "admin-row", style: "flex-direction:column;align-items:stretch;gap:12px;" },
      el("div", { style: PAIR }, label, url),
      el("div", { class: "btn-row" },
        button("Save", "btn btn--primary", () => {
          const problem = check(label.value, url.value);
          if (problem) return say(notices, "error", problem);
          run(async () => {
            const { error } = await supabase.from("social_links").update({ label: label.value.trim(), url: url.value.trim() }).eq("id", link.id);
            if (error) throw error;
            await reload();
          }, "Link saved.");
        }),
        button("Up", "btn", () => run(() => move(index, -1), "Moved up."), index === 0),
        button("Down", "btn", () => run(() => move(index, 1), "Moved down."), index === links.length - 1),
        button("Delete", "btn btn--danger", () => {
          if (!window.confirm(`Delete the ${link.label} link?`)) return;
          run(async () => {
            const { error } = await supabase.from("social_links").delete().eq("id", link.id);
            if (error) throw error;
            await reload();
          }, "Link deleted.");
        })));
  }

  const newLabel = el("input", { class: "input", id: "new-label", type: "text", maxlength: 50, placeholder: "Label, e.g. GitHub", "aria-label": "New link label" });
  const newUrl = el("input", { class: "input", id: "new-url", type: "url", placeholder: "https://...", "aria-label": "New link address" });
  const add = el("button", { class: "btn btn--primary", type: "button", text: "Add Link" });
  add.addEventListener("click", () => {
    const problem = check(newLabel.value, newUrl.value);
    if (problem) return say(notices, "error", problem);
    run(async () => {
      const next = links.reduce((m, l) => Math.max(m, l.sort_order), 0) + 1;
      const { error } = await supabase.from("social_links").insert({ label: newLabel.value.trim(), url: newUrl.value.trim(), sort_order: next });
      if (error) throw error;
      newLabel.value = ""; newUrl.value = "";
      await reload();
    }, "Link added.");
  });

  function render() {
    list.replaceChildren(...(links.length
      ? links.map(row)
      : [el("p", { class: "muted", text: "No links yet. Add one below." })]));
  }
  render();

  return el("section", { class: "card" }, el("div", { class: "card__body", style: "display:flex;flex-direction:column;gap:16px;" },
    el("h2", { style: "font-size:20px;", text: "Social links" }),
    el("p", { class: "muted", text: "These appear in the footer and on the Contact page, in this order. Each change here is saved straight away." }),
    list,
    el("div", { style: PAIR }, newLabel, newUrl),
    el("div", { class: "btn-row" }, add),
    notices));
}

// ---------- Start ----------

async function start() {
  const admin = await requireAdmin();
  if (!admin) return;
  const content = el("div", { class: "container", style: "display:flex;flex-direction:column;gap:24px;max-width:860px;" });
  app.replaceChildren(adminHeader(admin, "profile"), el("main", { id: "main" },
    el("section", { class: "section section--alt", style: "border-top: 0;" }, content)));

  const [p, l] = await Promise.all([
    supabase.from("profile").select("*").eq("id", 1).maybeSingle(),
    supabase.from("social_links").select("*").order("sort_order", { ascending: true }),
  ]);
  if (p.error || l.error) {
    return content.replaceChildren(errorNotice("Your profile could not be loaded. Check your connection and reload."));
  }
  profile = p.data;
  links = l.data || [];
  content.replaceChildren(
    el("div", {}, el("span", { class: "eyebrow", text: "Manage" }), el("h1", { style: "margin-top: 8px;", text: "Profile" }),
      el("p", { class: "lead", text: "Your name, biography, photo and links. Empty optional fields are simply not shown on the site." })),
    profileCard(), photoCard(), linksCard());
}

start();
