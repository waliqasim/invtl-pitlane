// Database gate for limited Pitlane logins. Their browser sends Supabase requests here instead of
// straight to Supabase. We only pass on requests for the tables their ticked sections use, then
// send them with the server key. Full admins don't use this; they talk to Supabase directly.
import { NextResponse } from "next/server";
import { PROTECTED_SETTINGS, SECTION_TABLES, currentPitlaneUser } from "@/lib/staff";

export const dynamic = "force-dynamic";

const FORWARD_HEADERS = ["content-type", "prefer", "range", "range-unit", "accept", "accept-profile", "content-profile", "x-upsert", "cache-control", "x-client-info"];
const RETURN_HEADERS = ["content-type", "content-range", "preference-applied"];

const no = (msg: string, status = 403) => NextResponse.json({ message: msg, error: msg }, { status });

async function handle(req: Request) {
  const user = await currentPitlaneUser();
  if (!user) return no("Sign in to Pitlane again.", 401);

  // The browser sends the Supabase path in __path (e.g. rest/v1/events) and keeps the rest of the query as is
  const url = new URL(req.url);
  const query = new URLSearchParams(url.search);
  let pathParts: string[];
  try {
    pathParts = (query.get("__path") ?? "").split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return no("Bad path.", 400);
  }
  query.delete("__path");
  if (pathParts.some((p) => p === ".." || p === ".")) return no("Bad path.", 400);
  const [area, version, ...rest] = pathParts;
  const method = req.method.toUpperCase();
  let body: ArrayBuffer | undefined = ["GET", "HEAD"].includes(method) ? undefined : await req.arrayBuffer();

  if (user.role === "staff") {
    const sections = user.sections.map((s) => SECTION_TABLES[s]);

    if (area === "rest" && version === "v1") {
      const table = rest[0];
      const modes = sections.map((s) => s.tables[table]).filter(Boolean);
      if (!table || !modes.length) return no("You don't have access to that.");
      const canWrite = modes.includes("rw");
      if (!["GET", "HEAD"].includes(method) && !canWrite) return no("You can view this but not change it.");

      // Site settings: never the login lists. Submissions-only logins can only change the closed-shows switch.
      if (table === "site_settings") {
        const contentAccess = user.sections.includes("content");
        const allowedKey = (k: string) => !PROTECTED_SETTINGS.includes(k) && (contentAccess || k === "cars_closed_events");
        if (method === "GET" || method === "HEAD") {
          query.append("key", `not.in.(${PROTECTED_SETTINGS.join(",")})`);
        } else if (method === "DELETE") {
          return no("Settings can't be deleted here.");
        } else {
          const keyFilter = query.get("key");
          const keys: string[] = [];
          if (keyFilter) keys.push(keyFilter.replace(/^eq\./, ""));
          if (body && body.byteLength) {
            try {
              const parsed = JSON.parse(new TextDecoder().decode(body));
              (Array.isArray(parsed) ? parsed : [parsed]).forEach((row) => row?.key && keys.push(String(row.key)));
            } catch {
              return no("Couldn't read that change.", 400);
            }
          }
          if (!keys.length || !keys.every(allowedKey)) return no("You can't change that setting.");
        }
      }
    } else if (area === "storage" && version === "v1") {
      // Image uploads to the site-media bucket, for sections that have uploads
      if (!sections.some((s) => s.uploads)) return no("You can't upload files.");
      const bucket = rest[0] === "object" ? (rest[1] === "public" || rest[1] === "sign" ? rest[2] : rest[1]) : undefined;
      if (bucket !== "site-media") return no("You can't use that storage.");
    } else {
      return no("You don't have access to that.");
    }
  }

  const target = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/${pathParts.map(encodeURIComponent).join("/")}${query.toString() ? `?${query}` : ""}`;
  const headers = new Headers();
  FORWARD_HEADERS.forEach((h) => {
    const v = req.headers.get(h);
    if (v) headers.set(h, v);
  });
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  headers.set("apikey", key);
  headers.set("authorization", `Bearer ${key}`);

  const res = await fetch(target, { method, headers, body, cache: "no-store" });
  const out = new Headers();
  RETURN_HEADERS.forEach((h) => {
    const v = res.headers.get(h);
    if (v) out.set(h, v);
  });
  body = undefined;
  return new Response(res.body, { status: res.status, headers: out });
}

export { handle as GET, handle as POST, handle as PATCH, handle as PUT, handle as DELETE, handle as HEAD };
