// Limited Pitlane logins. Admins (the admins table) see everything. Staff only see the
// sections ticked for them on the Admins page. Saved in site_settings as JSON under 'pitlane_staff'.
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { adminDb } from "@/lib/registrations/server";

// Sections a limited login can be given. Each one's data goes through a server check,
// so ticking a box is what grants access, not just what shows in the menu.
export const STAFF_SECTIONS = {
  media: {
    label: "Media applications",
    description: "See media pass forms and approve or decline them",
    href: "/pitlane/media",
  },
} as const;

export type StaffSection = keyof typeof STAFF_SECTIONS;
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
