// Journal list: published posts, newest first.

import { renderChrome, el, emptyCard, errorNotice, formatDay } from "../ui.js";
import { supabase, isConfigured } from "../supabase-client.js";

renderChrome("journal");

const content = document.getElementById("content");
const state = document.getElementById("state");

async function load() {
  const failed = () => state.replaceChildren(errorNotice("The journal could not be loaded right now. Please try again later."));
  if (!isConfigured) return failed();

  const { data, error } = await supabase
    .from("journal_posts")
    .select("slug, title, topic, summary, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error) return failed();
  if (!data || data.length === 0) {
    return state.replaceChildren(emptyCard("No posts published yet", "Notes on what I am building and learning will appear here."));
  }

  content.replaceChildren(
    ...data.map((post) =>
      el("article", { class: "card card--interactive" },
        el("div", { class: "card__body stack" },
          el("div", { class: "project-card__meta" },
            el("span", { class: "mono muted", text: formatDay(post.published_at) }),
            post.topic ? el("span", { class: "badge", text: post.topic }) : null),
          el("h2", { class: "h3-look", text: post.title }),
          post.summary ? el("p", { class: "muted", text: post.summary }) : null,
          el("p", {}, el("a", { href: `/journal/${encodeURIComponent(post.slug)}`, text: "Read Post" })))))
  );
}

load();
