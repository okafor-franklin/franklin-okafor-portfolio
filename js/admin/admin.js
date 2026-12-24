// Admin entry page (/admin): sign-in form, or the overview when already signed in.

import { el, errorNotice } from "../ui.js";
import { initThemeToggle } from "../theme.js";
import { supabase, isConfigured } from "../supabase-client.js";
import { signIn, signOut, currentAdmin } from "./auth.js";

const app = document.getElementById("app");

// ---------- Sign-in view ----------

function showSignIn(message = "") {
  const email = el("input", { class: "input", id: "email", type: "email", autocomplete: "username", required: true });
  const password = el("input", { class: "input", id: "password", type: "password", autocomplete: "current-password", required: true });
  const submit = el("button", { class: "btn btn--primary", type: "submit", text: "Sign In" });
  const status = el("div", { "aria-live": "polite" }, message ? errorNotice(message) : null);

  const form = el("form", { class: "stack", style: "display:flex;flex-direction:column;gap:16px;", novalidate: true },
    el("div", { class: "field" }, el("label", { for: "email", text: "Email" }), email),
    el("div", { class: "field" }, el("label", { for: "password", text: "Password" }), password),
    status,
    submit);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!email.value.trim() || !password.value) {
      return status.replaceChildren(errorNotice("Enter your email and password."));
    }
    submit.disabled = true;
    submit.textContent = "Signing in...";
    status.replaceChildren();
    const result = await signIn(email.value.trim(), password.value);
    if (result.ok) return showOverview(await currentAdmin());
    password.value = "";
    submit.disabled = false;
    submit.textContent = "Sign In";
    status.replaceChildren(errorNotice(result.message));
    password.focus();
  });

  const themeBtn = el("button", { class: "btn btn--icon", type: "button" });
  initThemeToggle(themeBtn);

  app.replaceChildren(
    el("div", { class: "auth-wrap" },
      el("div", { class: "auth-card card" },
        el("div", { class: "card__body stack", style: "display:flex;flex-direction:column;gap:24px;" },
          el("div", { style: "display:flex;justify-content:space-between;align-items:center;" },
            el("span", { class: "eyebrow", text: "Admin" }), themeBtn),
          el("div", {}, el("h1", { style: "font-size: 28px; line-height: 36px;", text: "Sign in" }),
            el("p", { class: "muted", style: "margin-top: 8px;", text: "Private area. Only the site owner can sign in." })),
          form,
          el("a", { href: "/", text: "\u2190 Back to the site" })))));
  email.focus();
}

// ---------- Overview view ----------

async function count(table, column, value) {
  let query = supabase.from(table).select("id", { count: "exact", head: true });
  if (column) query = query.eq(column, value);
  const { count: total, error } = await query;
  return error ? null : total;
}
const show = (n) => (n === null ? "?" : String(n));
const drafts = (n) => `${show(n)} ${n === 1 ? "draft" : "drafts"}`;

function tile(title, big, small) {
  return el("article", { class: "card" },
    el("div", { class: "card__body stack" },
      el("p", { class: "mono muted", text: title }),
      el("p", { class: "stat", text: big }),
      small ? el("p", { class: "muted", text: small }) : null));
}

async function showOverview(admin) {
  if (!admin) return showSignIn();

  const themeBtn = el("button", { class: "btn btn--icon", type: "button" });
  initThemeToggle(themeBtn);
  const signOutBtn = el("button", { class: "btn", type: "button", text: "Sign Out" });
  signOutBtn.addEventListener("click", async () => {
    signOutBtn.disabled = true;
    await signOut();
    showSignIn();
  });

  const tiles = el("div", { class: "card-grid" });
  app.replaceChildren(
    el("header", { class: "site-header" },
      el("div", { class: "container site-header__inner" },
        el("span", { class: "brand" }, el("span", { class: "brand__mark", text: "FO" }), "Admin"),
        el("div", { style: "display:flex;align-items:center;gap:12px;" },
          el("span", { class: "mono muted admin-email", text: admin.email }),
          el("a", { class: "btn", href: "/", text: "View Site" }),
          signOutBtn, themeBtn))),
    el("main", { id: "main" },
      el("div", { class: "page-head" }, el("div", { class: "container" },
        el("span", { class: "eyebrow", text: "Dashboard" }),
        el("h1", { style: "margin-top: 8px;", text: "Overview" }),
        el("p", { class: "lead", text: "You are signed in. Content managers arrive in the next phases." }))),
      el("section", { class: "section section--alt", style: "border-top: 0;" },
        el("div", { class: "container" }, tiles))));

  const [pubProjects, draftProjects, pubPosts, draftPosts, skills, certs, wins, exp, edu] = await Promise.all([
    count("projects", "status", "published"), count("projects", "status", "draft"),
    count("journal_posts", "status", "published"), count("journal_posts", "status", "draft"),
    count("skills"), count("certifications"), count("achievements"), count("experience"), count("education"),
  ]);
  const sum = (...n) => (n.includes(null) ? null : n.reduce((a, b) => a + b, 0));
  tiles.replaceChildren(
    tile("Projects", show(sum(pubProjects, draftProjects)), `${show(pubProjects)} published, ${drafts(draftProjects)}`),
    tile("Journal posts", show(sum(pubPosts, draftPosts)), `${show(pubPosts)} published, ${drafts(draftPosts)}`),
    tile("Skills", show(skills)),
    tile("Certifications and achievements", show(sum(certs, wins))),
    tile("Experience and education", show(sum(exp, edu))));
}

// ---------- Start ----------

async function start() {
  if (!isConfigured) {
    return app.replaceChildren(el("div", { class: "auth-wrap" }, errorNotice("The site is not connected to Supabase yet.")));
  }
  try {
    const admin = await currentAdmin();
    if (admin) await showOverview(admin);
    else showSignIn();
  } catch {
    showSignIn("Could not reach the server. Check your connection and try again.");
  }
}

start();
