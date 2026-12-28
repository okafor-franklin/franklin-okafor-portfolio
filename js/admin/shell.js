// Shared admin page frame: the sign-in guard and the top bar.
// Like auth.js, this only controls what the PAGE shows. The database rules are the real security.

import { el } from "../ui.js";
import { initThemeToggle } from "../theme.js";
import { isConfigured } from "../supabase-client.js";
import { currentAdmin, signOut } from "./auth.js";
import { startIdleGuard, resetIdleGuard } from "./idle.js";

const LINKS = [
  { key: "overview", href: "/admin", label: "Overview" },
  { key: "projects", href: "/admin/projects", label: "Projects" },
  { key: "journal", href: "/admin/journal", label: "Journal" },
  { key: "profile", href: "/admin/profile", label: "Profile" },
  { key: "skills", href: "/admin/skills", label: "Skills" },
  { key: "experience", href: "/admin/experience", label: "Experience" },
  { key: "education", href: "/admin/education", label: "Education" },
  { key: "certifications", href: "/admin/certifications", label: "Certifications" },
  { key: "achievements", href: "/admin/achievements", label: "Achievements" },
];

/** Returns the signed-in admin, or sends the browser to the sign-in page and returns null. */
export async function requireAdmin() {
  let admin = null;
  if (isConfigured) {
    try { admin = await currentAdmin(); } catch { admin = null; }
  }
  if (!admin) window.location.replace("/admin");
  return admin;
}

/** The top bar. `active` is the key of the current page; `onSignedOut` replaces the default redirect. */
export function adminHeader(admin, active, onSignedOut) {
  startIdleGuard();   // signs you out after 30 minutes without activity
  const themeBtn = el("button", { class: "btn btn--icon", type: "button" });
  initThemeToggle(themeBtn);
  const signOutBtn = el("button", { class: "btn", type: "button", text: "Sign Out" });
  signOutBtn.addEventListener("click", async () => {
    signOutBtn.disabled = true;
    resetIdleGuard();
    await signOut();
    if (onSignedOut) onSignedOut();
    else window.location.replace("/admin");
  });

  return el("header", { class: "site-header site-header--admin" },
    el("div", { class: "container site-header__inner" },
      el("div", { style: "display:flex;align-items:center;gap:24px;flex-wrap:wrap;" },
        el("span", { class: "brand" }, el("span", { class: "brand__mark", text: "FO" }), "Admin"),
        el("nav", { class: "admin-nav", "aria-label": "Admin" },
          LINKS.map((l) => el("a", { href: l.href, class: l.key === active ? "is-active" : null, "aria-current": l.key === active ? "page" : null, text: l.label })))),
      el("div", { style: "display:flex;align-items:center;gap:12px;" },
        el("span", { class: "mono muted admin-email", text: admin.email }),
        el("a", { class: "btn", href: "/", text: "View Site" }),
        signOutBtn, themeBtn)));
}
