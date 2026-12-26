// The "Screenshots" section of the project form.
//
// - New files are queued ("Not uploaded yet") and uploaded when the project is saved.
// - Changes to screenshots that are already saved (caption, thumbnail, order, remove) apply immediately.
// - Files go to the public "portfolio-media" bucket under projects/<project id>/<random>.<ext>.
//   The bucket itself refuses anything except PNG, JPG, WebP and PDF over 5 MB; the checks here
//   just give a friendlier message first.

import { el, errorNotice } from "../ui.js";
import { supabase, mediaUrl } from "../supabase-client.js";

const BUCKET = "portfolio-media";
const EXTENSIONS = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 12;

export function createImageSection({ onPendingChange }) {
  let projectId = null;
  let images = [];   // saved rows from project_images, in display order
  let pending = [];  // { file, url } waiting for the next Save
  let busy = false;

  const input = el("input", { class: "input", id: "image-input", type: "file", accept: "image/png,image/jpeg,image/webp", multiple: true });
  const message = el("div", { "aria-live": "polite" });
  const listHost = el("div", { style: "display:flex;flex-direction:column;gap:12px;" });

  const element = el("div", { style: "display:flex;flex-direction:column;gap:16px;" },
    el("div", { class: "field" },
      el("label", { for: "image-input", text: "Add screenshots" }),
      input,
      el("span", { class: "hint", text: `PNG, JPG or WebP, up to 5 MB each, at most ${MAX_IMAGES} per project. The thumbnail is the picture shown on project cards.` })),
    message, listHost);

  function say(kind, text) {
    message.replaceChildren(text ? (kind === "error" ? errorNotice(text) : el("div", { class: "notice", role: "status", text })) : "");
  }

  input.addEventListener("change", () => {
    const problems = [];
    for (const file of [...input.files]) {
      if (!EXTENSIONS[file.type]) problems.push(`${file.name}: only PNG, JPG or WebP images are allowed.`);
      else if (file.size > MAX_BYTES) problems.push(`${file.name}: larger than 5 MB.`);
      else if (images.length + pending.length >= MAX_IMAGES) problems.push(`${file.name}: a project can have at most ${MAX_IMAGES} screenshots.`);
      else pending.push({ file, url: URL.createObjectURL(file) });
    }
    input.value = "";
    say(problems.length ? "error" : "ok", problems.join(" "));
    render();
    onPendingChange();
  });

  async function refresh() {
    if (!projectId) { images = []; return render(); }
    const { data, error } = await supabase.from("project_images").select("*").eq("project_id", projectId).order("sort_order", { ascending: true });
    if (error) say("error", "Screenshots could not be loaded.");
    else images = data || [];
    render();
  }

  // Runs one change to saved screenshots with the buttons locked, then reloads the list.
  async function run(okText, action) {
    if (busy) return;
    busy = true; render(); say("ok", "");
    const failure = await action();
    busy = false;
    say(failure ? "error" : "ok", failure || okText);
    await refresh();
  }
  const failText = (error) => (error ? `That did not work: ${error.message || "unknown error."}` : null);

  const setThumbnail = (img) => run("Thumbnail updated.", async () => {
    const first = await supabase.from("project_images").update({ is_thumbnail: false }).eq("project_id", projectId);
    if (first.error) return failText(first.error);
    const second = await supabase.from("project_images").update({ is_thumbnail: true }).eq("id", img.id);
    return failText(second.error);
  });

  const move = (index, step) => {
    const other = index + step;
    if (other < 0 || other >= images.length) return;
    const ordered = [...images];
    [ordered[index], ordered[other]] = [ordered[other], ordered[index]];
    return run("Order updated.", async () => {
      const changes = ordered.map((img, i) => ({ img, order: i + 1 })).filter(({ img, order }) => img.sort_order !== order);
      const results = await Promise.all(changes.map(({ img, order }) => supabase.from("project_images").update({ sort_order: order }).eq("id", img.id)));
      const bad = results.find((r) => r.error);
      return failText(bad && bad.error);
    });
  };

  const saveCaption = (img, value) => {
    const caption = value.trim() || null;
    if (caption === (img.caption || null)) return;
    return run("Caption saved.", async () => {
      const { error } = await supabase.from("project_images").update({ caption }).eq("id", img.id);
      return failText(error);
    });
  };

  const remove = (img) => {
    if (!window.confirm("Remove this screenshot permanently?")) return;
    return run("Screenshot removed.", async () => {
      const gone = await supabase.storage.from(BUCKET).remove([img.path]);
      if (gone.error) return failText(gone.error);
      const del = await supabase.from("project_images").delete().eq("id", img.id);
      if (del.error) return failText(del.error);
      // If the thumbnail was removed, promote the first remaining picture.
      const rest = images.filter((i) => i.id !== img.id);
      if (img.is_thumbnail && rest.length) {
        const promote = await supabase.from("project_images").update({ is_thumbnail: true }).eq("id", rest[0].id);
        return failText(promote.error);
      }
      return null;
    });
  };

  function savedRow(img, index) {
    const caption = el("input", { class: "input", type: "text", maxlength: 200, value: img.caption || "", placeholder: "Caption (optional)", "aria-label": "Caption" });
    caption.addEventListener("change", () => saveCaption(img, caption.value));
    const btn = (text, onClick, { disabled = false, cls = "btn", label } = {}) => {
      const b = el("button", { class: cls, type: "button", text, disabled: disabled || busy, "aria-label": label });
      b.addEventListener("click", onClick);
      return b;
    };
    return el("div", { class: "card" },
      el("div", { class: "card__body admin-row" },
        el("img", { class: "admin-thumb admin-thumb--large", src: mediaUrl(img.path), alt: "", loading: "lazy" }),
        el("div", { class: "admin-row__main" }, caption,
          el("div", { class: "tag-list" }, img.is_thumbnail ? el("span", { class: "badge badge--dot", text: "Thumbnail" }) : null)),
        el("div", { class: "btn-row admin-row__actions" },
          img.is_thumbnail ? null : btn("Make Thumbnail", () => setThumbnail(img)),
          btn("\u2191", () => move(index, -1), { disabled: index === 0, cls: "btn btn--icon", label: "Move up" }),
          btn("\u2193", () => move(index, 1), { disabled: index === images.length - 1, cls: "btn btn--icon", label: "Move down" }),
          btn("Remove", () => remove(img), { cls: "btn btn--danger" }))));
  }

  function pendingRow(item) {
    const b = el("button", { class: "btn btn--danger", type: "button", text: "Remove" });
    b.addEventListener("click", () => {
      pending = pending.filter((p) => p !== item);
      URL.revokeObjectURL(item.url);
      render();
      onPendingChange();
    });
    return el("div", { class: "card card--dashed" },
      el("div", { class: "card__body admin-row" },
        el("img", { class: "admin-thumb admin-thumb--large", src: item.url, alt: "" }),
        el("div", { class: "admin-row__main" },
          el("p", { text: item.file.name }),
          el("div", { class: "tag-list" }, el("span", { class: "badge", text: "Not uploaded yet" }))),
        el("div", { class: "btn-row admin-row__actions" }, b)));
  }

  function render() {
    const rows = [...images.map(savedRow), ...pending.map(pendingRow)];
    listHost.replaceChildren(...(rows.length ? rows : [el("p", { class: "muted", text: "No screenshots yet." })]));
  }

  /** Uploads every queued file for the saved project. Returns the names that failed. */
  async function uploadPending() {
    const failed = [];
    for (const item of [...pending]) {
      const path = `projects/${projectId}/${crypto.randomUUID()}.${EXTENSIONS[item.file.type]}`;
      const up = await supabase.storage.from(BUCKET).upload(path, item.file, { contentType: item.file.type, upsert: false });
      if (up.error) { failed.push(item.file.name); continue; }
      const nextOrder = images.reduce((max, i) => Math.max(max, i.sort_order), 0) + 1;
      const row = await supabase.from("project_images")
        .insert({ project_id: projectId, path, sort_order: nextOrder, is_thumbnail: !images.some((i) => i.is_thumbnail) })
        .select().single();
      if (row.error) {
        await supabase.storage.from(BUCKET).remove([path]); // do not leave a file with no record
        failed.push(item.file.name);
        continue;
      }
      images.push(row.data);
      pending = pending.filter((p) => p !== item);
      URL.revokeObjectURL(item.url);
    }
    render();
    onPendingChange();
    return failed;
  }

  return {
    element,
    hasPending: () => pending.length > 0,
    async setProject(id) { projectId = id; say("ok", ""); await refresh(); },
    uploadPending,
  };
}
