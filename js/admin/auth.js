// Admin sign-in helpers, shared by every admin page.
//
// IMPORTANT: this file only decides what the PAGE shows. It is not the security.
// The real protection is Row Level Security in the database: even if someone edits
// this code in their browser, the database refuses every write unless is_admin() is true.

import { supabase } from "../supabase-client.js";

/** Asks the database whether the signed-in user is listed in site_admin. */
export async function isAdmin() {
  const { data, error } = await supabase.rpc("is_admin");
  return !error && data === true;
}

/**
 * Signs in. Returns { ok: true } or { ok: false, message }.
 * A correct password for a non-admin account is signed straight back out.
 */
export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Same wording for a wrong email and a wrong password, so neither is revealed.
    if (error.name === "AuthRetryableFetchError") {
      return { ok: false, message: "Could not reach the server. Check your connection and try again." };
    }
    return { ok: false, message: "Email or password is incorrect." };
  }
  if (!(await isAdmin())) {
    await supabase.auth.signOut();
    return { ok: false, message: "This account is not authorised to manage this site." };
  }
  return { ok: true };
}

/** The signed-in admin ({ email }) or null. A signed-in non-admin is signed out. */
export async function currentAdmin() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  if (!(await isAdmin())) {
    await supabase.auth.signOut();
    return null;
  }
  return { email: data.session.user.email };
}

export async function signOut() {
  await supabase.auth.signOut();
}
