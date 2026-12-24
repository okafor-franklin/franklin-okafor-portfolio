// Markdown -> safe page content. This is the ONLY place journal text becomes HTML.
//
// Two steps, in this order:
//   1. marked turns the Markdown into HTML.
//   2. DOMPurify removes anything dangerous (scripts, event handlers, javascript: links, ...).
// The result is returned as a DocumentFragment, so no unsanitised string ever reaches innerHTML.
//
// Versions are pinned. Upgrade on purpose, not by accident (see README, "Libraries").

import { marked } from "https://cdn.jsdelivr.net/npm/marked@18.2.0/+esm";
import DOMPurify from "https://cdn.jsdelivr.net/npm/dompurify@3.5.1/+esm";

// Links in posts open in a new tab and cannot reach back into this page.
DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A" && node.getAttribute("href")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
  if (node.tagName === "IMG") node.setAttribute("loading", "lazy");
});

const SANITISE = {
  USE_PROFILES: { html: true }, // plain HTML only: no SVG or MathML
  FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"],
  FORBID_ATTR: ["style"],
  RETURN_DOM_FRAGMENT: true,
};

export function renderMarkdown(source) {
  const html = marked.parse(String(source || ""), { gfm: true });
  return DOMPurify.sanitize(html, SANITISE);
}
