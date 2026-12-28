// Signs the admin out after 30 minutes without activity.
//
// Why: a session normally lasts until you click Sign Out. If you walk away from a shared
// or borrowed computer, this closes it for you. Two minutes before, a notice appears
// ("signed out in 1:59") so you can save your work; any movement or key press cancels it.
//
// Details:
//  * "Activity" is a mouse move, click, key press, scroll or touch, in ANY open admin tab.
//    The last-activity time is kept in this browser (localStorage) so tabs share it.
//  * A one-second check, not a long timer, so a laptop that slept past the limit is
//    signed out the moment it wakes.
//  * This is a convenience layer. The database rules remain the real protection.

import { el } from "../ui.js";
import { supabase } from "../supabase-client.js";
import { signOut } from "./auth.js";

export const IDLE_MINUTES = 30;
const IDLE_MS = IDLE_MINUTES * 60 * 1000;
const WARN_MS = 2 * 60 * 1000;
const KEY = "admin-last-activity";
const EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart"];

let active = false;
let memory = 0;        // last activity seen by this tab (used if localStorage is unavailable)
let timer = null;
let banner = null;
let banner_text = null;

const readStored = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const writeStored = (t) => { try { localStorage.setItem(KEY, String(t)); } catch { /* storage blocked: memory still works */ } };
const clearStored = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };
const lastActivity = () => Math.max(memory, readStored());

function touch() {
  const now = Date.now();
  if (now - memory < 1000) return;   // at most one write per second
  memory = now;
  writeStored(now);
}

/** Call right after a successful sign-in, so an old timestamp cannot sign you straight out again. */
export function markActive() {
  memory = Date.now();
  writeStored(memory);
}

function showBanner(secondsLeft) {
  if (!banner) {
    banner_text = el("span", {});
    banner = el("div", { class: "idle-banner", role: "alert" },
      el("strong", { text: "Still there? " }), banner_text);
    document.body.append(banner);
  }
  const m = Math.floor(secondsLeft / 60);
  const s = String(secondsLeft % 60).padStart(2, "0");
  banner_text.textContent = `You will be signed out in ${m}:${s} because of inactivity. Move the mouse or press any key to stay signed in.`;
}

function hideBanner() {
  if (banner) { banner.remove(); banner = null; banner_text = null; }
}

async function expire() {
  stopIdleGuard();
  clearStored();
  try { await signOut(); } catch { /* the redirect below still protects the page */ }
  window.location.replace("/admin?expired=1");
}

function check() {
  const idle = Date.now() - lastActivity();
  if (idle >= IDLE_MS) return expire();
  if (idle >= IDLE_MS - WARN_MS) showBanner(Math.ceil((IDLE_MS - idle) / 1000));
  else hideBanner();
}

/** Starts the guard once per page. Safe to call again. */
export function startIdleGuard() {
  if (active) return;
  active = true;
  // Back after a long absence (browser closed, session kept)? Check BEFORE counting this visit as activity.
  const stored = readStored();
  if (stored && Date.now() - stored >= IDLE_MS) { expire(); return; }
  if (!stored) markActive(); else memory = stored;
  EVENTS.forEach((name) => window.addEventListener(name, touch, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", check);
  timer = window.setInterval(check, 1000);
  // Signed out somewhere else (another tab, or Sign Out there)? Leave this page too.
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT" && active) { stopIdleGuard(); window.location.replace("/admin"); }
  });
  unsubscribe = data && data.subscription ? () => data.subscription.unsubscribe() : null;
  check();
}
let unsubscribe = null;

/** Stops the guard (used by the Sign Out button, which does its own redirect). */
export function stopIdleGuard() {
  active = false;
  if (timer) { window.clearInterval(timer); timer = null; }
  EVENTS.forEach((name) => window.removeEventListener(name, touch, { capture: true }));
  document.removeEventListener("visibilitychange", check);
  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  hideBanner();
}

/** Forget the stored time (after a manual sign-out). */
export function resetIdleGuard() { stopIdleGuard(); clearStored(); memory = 0; }
