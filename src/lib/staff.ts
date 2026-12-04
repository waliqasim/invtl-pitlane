// Limited Pitlane logins. Admins (the admins table) see everything. Staff only see the
// sections ticked for them on the Admins page. Saved in site_settings as JSON under 'pitlane_staff'.
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb } from "@/lib/registrations/server";

// Sections a limited login can be given. Each one's data goes through a server check,
// so ticking a box is what grants access, not just what shows in the menu.
export const STAFF_SECTIONS = {
  content: { label: "Site content", description: "Edit homepage text and hero photos", href: "/pitlane/content" },
  seo: { label: "SEO", description: "Edit page titles and search previews", href: "/pitlane/seo" },
  team: { label: "Team", description: "Edit the team page", href: "/pitlane/team" },
  pages: { label: "Pages", description: "Edit site pages", href: "/pitlane/pages" },
  events: { label: "Events", description: "Add and edit shows", href: "/pitlane/events" },
  tickets: { label: "Tickets", description: "Guest lists, check-in, capacity, reminders and VIP", href: "/pitlane/tickets" },
  submissions: { label: "Submissions", description: "Accept, decline and feature cars, and send their passes", href: "/pitlane/submissions" },
  media: { label: "Media applications", description: "See media pass forms and approve or decline them", href: "/pitlane/media" },
  careers: { label: "Careers", description: "Job applications, status emails and the careers page", href: "/pitlane/careers" },
  merch: { label: "Merch", description: "Edit merch items", href: "/pitlane/merch" },
  gallery: { label: "Gallery", description: "Add, remove and link gallery photos", href: "/pitlane/gallery" },
  links: { label: "Footer links", description: "Edit the links in the site footer", href: "/pitlane/links" },
  sponsorships: { label: "Sponsorships", description: "See sponsorship applications", href: "/pitlane/sponsorships" },
} as const;

// Database tables each section reads (r) or edits (rw), and whether it uploads images.
// The /api/db gate only lets a limited login reach the tables for its ticked sections.
export const SECTION_TABLES: Record<StaffSectionKey, { tables: Record<string, "r" | "rw">; uploads?: boolean }> = {
  content: { tables: { site_settings: "rw", hero_images: "rw" }, uploads: true },
  seo: { tables: { page_seo: "rw" }, uploads: true },
  team: { tables: { team_members: "rw" }, uploads: true },
  pages: { tables: { pages: "rw" } },
  events: { tables: { events: "rw" }, uploads: true },
  tickets: { tables: {} },
  submissions: { tables: { vehicle_submissions: "rw", events: "r", site_settings: "rw" } },
  media: { tables: {} },
  careers: { tables: {} },
  merch: { tables: { merch_items: "rw", events: "r" }, uploads: true },
  gallery: { tables: { gallery_items: "rw" }, uploads: true },
  links: { tables: { links: "rw" } },
  sponsorships: { tables: { sponsorship_applications: "rw" } },
};

// Settings only full admins may touch (the login lists themselves)
export const PROTECTED_SETTINGS = ["pitlane_staff", "checkin_volunteers"];

export type StaffSection = keyof typeof STAFF_SECTIONS;
type StaffSectionKey = StaffSection;
export type StaffMember = { email: string; sections: StaffSection[] };

const KEY = "pitlane_staff";

const isSection = (s: unknown): s is StaffSection => typeof s === "string" && s in STAFF_SECTIONS;

export async function getStaff(): Promise<StaffMember[]> {
  const { data } = await adminDb().from("site_settings").select("value").eq("key", KEY).maybeSingle();
  try {
    const list = JSON.parse(String(data?.value ?? "[]")) as StaffMember[];
    return Array.isArray(list)
      ? list
          .filter((m) => m && typeof m.email === "string")
          .map((m) => ({ email: m.email.toLowerCase(), sections: (m.sections ?? []).filter(isSection) }))
      : [];
  } catch {
    return [];
  }
}

export async function saveStaff(list: StaffMember[]) {
  const clean = list.map((m) => ({ email: m.email.trim().toLowerCase(), sections: [...new Set(m.sections.filter(isSection))] }));
  const { error } = await adminDb()
    .from("site_settings")
    .upsert({ key: KEY, value: JSON.stringify(clean) }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

export function cleanSections(input: unknown): StaffSection[] {
  return Array.isArray(input) ? [...new Set(input.filter(isSection))] : [];
}

export type PitlaneUser =
  | { id: string; email: string; role: "admin" }
  | { id: string; email: string; role: "staff"; sections: StaffSection[] };

// Who is signed in to Pitlane, and what they can open. Null if they have no access.
export async function currentPitlaneUser(): Promise<PitlaneUser | null> {
  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user?.email) return null;
  const email = user.email.toLowerCase();
  const { data: adminRow } = await adminDb().from("admins").select("id").eq("id", user.id).maybeSingle();
  if (adminRow) return { id: user.id, email, role: "admin" };
  const member = (await getStaff()).find((m) => m.email === email);
  if (member && member.sections.length) return { id: user.id, email, role: "staff", sections: member.sections };
  return null;
}

export function canUse(u: PitlaneUser | null, section: StaffSection) {
  return !!u && (u.role === "admin" || u.sections.includes(section));
}

// Menu links a user may open. Null means everything (admins).
export function allowedHrefs(u: PitlaneUser): string[] | null {
  return u.role === "admin" ? null : u.sections.map((s) => STAFF_SECTIONS[s].href);
}

// Database client for a Pitlane page. Admins use their own session. Limited logins use the
// server key, which is safe here because the layout only lets them open pages they're allowed.
export async function pageDb(): Promise<SupabaseClient> {
  const u = await currentPitlaneUser();
  if (u?.role !== "staff") return createClient() as unknown as SupabaseClient;
  // Double check the page is one of theirs before using the server key
  const allowed = allowedHrefs(u) ?? [];
  const path = headers().get("x-pitlane-path") ?? "";
  if (!allowed.some((href) => path === href || path.startsWith(href + "/"))) redirect(allowed[0] ?? "/pitlane/login");
  return adminDb();
}
