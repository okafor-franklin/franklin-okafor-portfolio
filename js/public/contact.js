// Contact page: no form and no stored messages.
// Visitors use a mailto link, so messages land straight in Franklin's email inbox.
// The email address and social links come from Supabase (profile, social_links).

import { renderChrome, el, safeUrl } from "../ui.js";
import { FALLBACK } from "../config.js";
import { supabase, isConfigured } from "../supabase-client.js";

renderChrome("contact");

let email = FALLBACK.email;

async function load() {
  if (!isConfigured) return;

  const [{ data: profile }, { data: socials }] = await Promise.all([
    supabase.from("profile").select("email").limit(1).maybeSingle(),
    supabase.from("social_links").select("label, url").order("sort_order", { ascending: true }),
  ]);

  if (profile?.email) email = profile.email;

  const host = document.getElementById("social-links");
  const links = (socials || [])
    .map((s) => ({ label: s.label, href: safeUrl(s.url) }))
    .filter((s) => s.href);
  if (host && links.length) {
    host.replaceChildren(
      el("h2", { class: "h3-look", text: "Elsewhere" }),
      ...links.map((s) =>
        el(
          "a",
          { class: "card card--interactive", href: s.href, target: "_blank", rel: "noopener noreferrer" },
          el("div", { class: "card__body", text: s.label })
        )
      )
    );
  }
}

function paintEmail() {
  document.getElementById("email-link").setAttribute("href", `mailto:${email}`);
  document.getElementById("email-text").textContent = email;
}

await load();
paintEmail();
