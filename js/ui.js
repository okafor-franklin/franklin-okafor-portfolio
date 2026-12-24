// Shared page chrome (header + footer) and small DOM helpers.
// Content from the database is always inserted as text, never as raw HTML.

import { FALLBACK, NAV } from "./config.js";
import { initThemeToggle } from "./theme.js";
import { supabase, isConfigured } from "./supabase-client.js";

const ICON_MENU =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';

/** Create an element with attributes and children (strings become text nodes). */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** Only allow http(s) and mailto links so a bad value can never become a javascript: link. */
export function safeUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, window.location.origin);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Turn plain text into paragraphs (blank line = new paragraph). Always inserted as text. */
export function paragraphs(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => el("p", { text: part }));
}

/** "2024-01-01" -> "Jan 2024". Dates are plain calendar dates, so no time zone shifting. */
export function formatMonthYear(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** "2026-12-24T10:00:00Z" -> "24 Dec 2026". */
export function formatDay(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "Jan 2024 - Present", "Jan 2023 - Jun 2024", "Jan 2024", or "" when nothing is known. */
export function formatDateRange(start, end, ongoing) {
  const from = formatMonthYear(start);
  const to = ongoing ? "Present" : formatMonthYear(end);
  if (from && to) return `${from} \u2013 ${to}`;
  return from || to;
}

/** A dashed "nothing here yet" card. */
export function emptyCard(title, text) {
  return el("div", { class: "card card--dashed" },
    el("div", { class: "empty-state", style: "padding: 64px 24px;" },
      title ? el("h4", { style: "color: var(--on-surface);", text: title }) : null,
      el("p", { style: title ? "margin-top: 8px;" : "", text })));
}

/** A red-edged notice for load failures. */
export function errorNotice(text) {
  return el("div", { class: "notice notice--error", role: "alert", text });
}

async function loadProfile() {
  if (!isConfigured) return { ...FALLBACK };
  const { data, error } = await supabase
    .from("profile")
    .select("name, email, tagline")
    .limit(1)
    .maybeSingle();
  if (error || !data) return { ...FALLBACK };
  return { ...FALLBACK, ...Object.fromEntries(Object.entries(data).filter(([, v]) => v)) };
}

async function loadSocials() {
  if (!isConfigured) return [];
  const { data } = await supabase
    .from("social_links")
    .select("label, url")
    .order("sort_order", { ascending: true });
  return data || [];
}

function initials(name) {
  return name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

/**
 * Renders header and footer into #site-header and #site-footer.
 * @param {string} activeKey  one of the NAV keys, e.g. "projects"
 */
export async function renderChrome(activeKey) {
  const headerHost = document.getElementById("site-header");
  const footerHost = document.getElementById("site-footer");

  // Header first, with fallback values, so the page never waits on the network to look right.
  if (headerHost) {
    const links = NAV.map((item) =>
      el("a", { href: item.href, "aria-current": item.key === activeKey ? "page" : null, text: item.label })
    );
    const mobileLinks = NAV.map((item) =>
      el("a", { href: item.href, "aria-current": item.key === activeKey ? "page" : null, text: item.label })
    );
    const themeBtn = el("button", { class: "btn btn--icon", type: "button" });
    const menuBtn = el("button", {
      class: "btn btn--icon menu-toggle",
      type: "button",
      "aria-label": "Open menu",
      "aria-expanded": "false",
    });
    menuBtn.innerHTML = ICON_MENU;
    const mobileNav = el("nav", { class: "mobile-nav", "aria-label": "Mobile" }, mobileLinks);
    menuBtn.addEventListener("click", () => {
      const open = mobileNav.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });

    headerHost.replaceChildren(
      el("a", { class: "skip-link", href: "#main", text: "Skip to content" }),
      el(
        "header",
        { class: "site-header" },
        el(
          "div",
          { class: "container site-header__inner" },
          el(
            "a",
            { class: "brand", href: "/" },
            el("span", { class: "brand__mark", text: FALLBACK.initials }),
            el("span", { text: FALLBACK.name })
          ),
          el("nav", { class: "nav", "aria-label": "Primary" }, links),
          el("div", { class: "header-actions" }, themeBtn, menuBtn)
        ),
        mobileNav
      )
    );
    initThemeToggle(themeBtn);
  }

  if (footerHost) {
    const [profile, socials] = await Promise.all([loadProfile(), loadSocials()]);

    // Keep the header brand in sync with the real profile name.
    const brandText = headerHost?.querySelector(".brand span:last-child");
    const brandMark = headerHost?.querySelector(".brand__mark");
    if (brandText) brandText.textContent = profile.name;
    if (brandMark) brandMark.textContent = initials(profile.name);

    const footerLinks = socials
      .map((s) => ({ label: s.label, href: safeUrl(s.url) }))
      .filter((s) => s.href)
      .map((s) => el("a", { href: s.href, target: "_blank", rel: "noopener noreferrer", text: s.label }));
    footerLinks.push(el("a", { href: `mailto:${profile.email}`, text: "Email" }));

    footerHost.replaceChildren(
      el(
        "footer",
        { class: "site-footer" },
        el(
          "div",
          { class: "container site-footer__inner" },
          el(
            "div",
            {},
            el("div", { class: "site-footer__name", text: profile.name }),
            el("div", { class: "muted", text: profile.tagline })
          ),
          el("div", { class: "site-footer__links" }, footerLinks)
        )
      )
    );
  }
}
