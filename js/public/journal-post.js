// One journal post. The address is /journal/<slug>; Netlify serves this page for it and the
// browser address stays /journal/<slug>, so the slug is read from the path ("?slug=" also works).

import { renderChrome, el, formatDay } from "../ui.js";
import { supabase, isConfigured } from "../supabase-client.js";
import { renderMarkdown } from "./markdown.js";

renderChrome("journal");

const title = document.getElementById("title");
const eyebrow = document.getElementById("eyebrow");
const detail = document.getElementById("detail");
const state = document.getElementById("state");

function notFound(message) {
  title.textContent = "Post not found";
  eyebrow.textContent = "Journal";
  detail.replaceChildren();
  state.replaceChildren(
    el("div", { class: "card card--dashed" },
      el("div", { class: "empty-state", style: "padding: 64px 24px;" },
        el("p", { text: message }),
        el("p", { style: "margin-top: 16px;" }, el("a", { href: "/journal", text: "Back to the journal" }))))
  );
}

async function load() {
  const fromPath = window.location.pathname.match(/^\/journal\/([^/]+)\/?$/);
  let slug = fromPath ? fromPath[1] : new URLSearchParams(window.location.search).get("slug") || "";
  try { slug = decodeURIComponent(slug); } catch { slug = ""; }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return notFound("That post address is not valid.");
  if (!isConfigured) return notFound("This post could not be loaded right now. Please try again later.");

  const { data, error } = await supabase
    .from("journal_posts")
    .select("title, topic, summary, body, published_at")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) return notFound("This post could not be loaded right now. Please try again later.");
  if (!data) return notFound("This post does not exist or has not been published.");

  document.title = `${data.title} | Franklin Okafor`;
  eyebrow.textContent = [data.topic, formatDay(data.published_at)].filter(Boolean).join(" \u00b7 ") || "Journal";
  title.textContent = data.title;
  if (data.summary && data.summary.trim()) {
    document.querySelector("#head .container").append(el("p", { class: "lead", text: data.summary }));
  }

  state.replaceChildren();
  detail.replaceChildren(
    el("div", { class: "markdown" }, renderMarkdown(data.body)),
    el("section", {}, el("a", { href: "/journal", text: "\u2190 Back to the journal" }))
  );
}

load();
