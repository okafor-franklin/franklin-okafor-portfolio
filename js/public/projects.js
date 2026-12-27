// Projects page: loads published projects, then filters them in the browser.

import { renderChrome, el } from "../ui.js";
import { supabase, isConfigured } from "../supabase-client.js";
import { renderProjectCard } from "./project-card.js";

renderChrome("projects");

const grid = document.getElementById("grid");
const state = document.getElementById("state");
const count = document.getElementById("count");
const toolbar = document.getElementById("toolbar");
const search = document.getElementById("search");
const category = document.getElementById("category");

let projects = [];

function showMessage(title, text, isError = false) {
  grid.replaceChildren();
  count.textContent = "";
  state.replaceChildren(
    isError
      ? el("div", { class: "notice notice--error", role: "alert", text })
      : el("div", { class: "card card--dashed" },
          el("div", { class: "empty-state", style: "padding: 64px 24px;" },
            el("h4", { style: "color: var(--on-surface);", text: title }),
            el("p", { style: "margin-top: 8px;", text })))
  );
}

function matches(project, query, chosenCategory) {
  if (chosenCategory && project.category !== chosenCategory) return false;
  if (!query) return true;
  const haystack = [project.title, project.short_description, project.category, ...(project.technologies || [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return query.toLowerCase().split(/\s+/).every((word) => haystack.includes(word));
}

function render() {
  const shown = projects.filter((p) => matches(p, search.value.trim(), category.value));
  if (shown.length === 0) {
    showMessage("No matching projects", "Try a different search or choose All categories.");
    return;
  }
  state.replaceChildren();
  count.textContent = `Showing ${shown.length} of ${projects.length} project${projects.length === 1 ? "" : "s"}`;
  grid.replaceChildren(...shown.map((p) => renderProjectCard(p, 2)));
}

function fillCategories() {
  const names = [...new Set(projects.map((p) => p.category))].sort();
  category.replaceChildren(
    el("option", { value: "", text: "All categories" }),
    ...names.map((name) => el("option", { value: name, text: name }))
  );
}

async function load() {
  if (!isConfigured) return showMessage("", "Projects could not be loaded right now. Please try again later.", true);

  // Placeholder blocks while loading.
  grid.replaceChildren(...[1, 2, 3].map(() => el("div", { class: "skeleton", style: "height: 320px;" })));

  const { data, error } = await supabase
    .from("projects")
    .select(
      "slug, title, category, short_description, technologies, dev_status, github_url, live_url, " +
        "project_images(path, is_thumbnail, sort_order)"
    )
    .eq("status", "published")
    .order("featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) return showMessage("", "Projects could not be loaded right now. Please try again later.", true);

  projects = data || [];
  if (projects.length === 0) {
    return showMessage("No projects published yet", "New builds appear here as soon as they are published.");
  }

  fillCategories();
  toolbar.hidden = false;
  search.addEventListener("input", render);
  category.addEventListener("change", render);
  render();
}

load();
