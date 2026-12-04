"use client";

import { createBrowserClient } from "@supabase/ssr";

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL!;

// Limited Pitlane logins (set by the Pitlane layout) send database and upload requests through
// /api/db, which only allows the sections ticked for them. Sign-in requests still go to Supabase.
const viaGate: typeof fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith(`${URL_BASE}/rest/`) || url.startsWith(`${URL_BASE}/storage/`)) {
    const u = new URL(url);
    const q = new URLSearchParams(u.search);
    q.set("__path", u.pathname.replace(/^\//, ""));
    return fetch(`/api/db?${q.toString()}`, init);
  }
  return fetch(input, init);
};

export function createClient() {
  const staff = typeof window !== "undefined" && (window as unknown as { __pitlaneStaff?: boolean }).__pitlaneStaff;
  return createBrowserClient(
    URL_BASE,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    staff ? { global: { fetch: viaGate }, isSingleton: false } : undefined
  );
}
