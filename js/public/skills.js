// Skills page: published skills grouped by category.

import { renderChrome, el, emptyCard, errorNotice } from "../ui.js";
import { supabase, isConfigured } from "../supabase-client.js";

renderChrome("skills");

const content = document.getElementById("content");
const state = document.getElementById("state");

const LEVELS = {
  core_coursework: "Core coursework",
  actively_practicing: "Actively practicing",
  exploring: "Exploring",
};

async function load() {
  if (!isConfigured) return state.replaceChildren(errorNotice("Skills could not be loaded right now. Please try again later."));

  const { data, error } = await supabase
    .from("skills")
    .select("name, category, description, level_label, sort_order")
    .eq("published", true)
    .order("sort_order", { ascending: true });

  if (error) return state.replaceChildren(errorNotice("Skills could not be loaded right now. Please try again later."));
  if (!data || data.length === 0) {
    return state.replaceChildren(emptyCard("No skills published yet", "Skills appear here as soon as they are published."));
  }

  // Group by category, keeping the order of first appearance.
  const groups = new Map();
  for (const skill of data) {
    if (!groups.has(skill.category)) groups.set(skill.category, []);
    groups.get(skill.category).push(skill);
  }

  content.replaceChildren(
    ...[...groups].map(([category, skills]) =>
      el("section", {},
        el("h2", { style: "font-size: 24px; line-height: 32px; margin-bottom: 16px;", text: category }),
        el("div", { class: "card-grid" },
          skills.map((skill) =>
            el("article", { class: "card" },
              el("div", { class: "card__body stack" },
                el("div", { class: "project-card__meta" },
                  el("h3", { text: skill.name }),
                  LEVELS[skill.level_label] ? el("span", { class: "badge", text: LEVELS[skill.level_label] }) : null),
                skill.description ? el("p", { class: "muted", text: skill.description }) : null)))))
    )
  );
}

load();
