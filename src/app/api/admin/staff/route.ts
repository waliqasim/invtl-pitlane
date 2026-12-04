// Admins page → Limited logins. Only full admins can create, change or remove them.
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/registrations/server";
import { cleanSections, currentPitlaneUser, getStaff, saveStaff } from "@/lib/staff";

export const dynamic = "force-dynamic";

const deny = () => NextResponse.json({ error: "Only full admins can manage logins." }, { status: 403 });
const isFullAdmin = async () => (await currentPitlaneUser())?.role === "admin";

export async function GET() {
  if (!(await isFullAdmin())) return deny();
  return NextResponse.json({ staff: await getStaff() });
}

// { email, password, sections } → creates the login (or reuses one that exists) with only those sections
export async function POST(req: Request) {
  if (!(await isFullAdmin())) return deny();
  const b = (await req.json().catch(() => ({}))) as { email?: string; password?: string; sections?: unknown };
  const email = String(b.email ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  const sections = cleanSections(b.sections);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Temporary password needs at least 8 characters." }, { status: 400 });
  if (!sections.length) return NextResponse.json({ error: "Tick at least one thing they can access." }, { status: 400 });

  const db = adminDb();
  const staff = await getStaff();
  if (staff.some((m) => m.email === email)) return NextResponse.json({ error: "That email already has a limited login. Change its boxes below." }, { status: 400 });

  // Don't downgrade a full admin by accident
  const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
  const existing = users?.users.find((u) => u.email?.toLowerCase() === email);
  if (existing) {
    const { data: adminRow } = await db.from("admins").select("id").eq("id", existing.id).maybeSingle();
    if (adminRow) return NextResponse.json({ error: "That email is already a full admin." }, { status: 400 });
  } else {
    const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return NextResponse.json({ error: `Couldn't create the login: ${error.message}` }, { status: 500 });
  }

  try {
    await saveStaff([...staff, { email, sections }]);
  } catch (e) {
    return NextResponse.json({ error: `Couldn't save: ${(e as Error).message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true, existed: !!existing, staff: await getStaff() });
}

// { email, sections } → change what they can access
export async function PATCH(req: Request) {
  if (!(await isFullAdmin())) return deny();
  const b = (await req.json().catch(() => ({}))) as { email?: string; sections?: unknown };
  const email = String(b.email ?? "").trim().toLowerCase();
  const sections = cleanSections(b.sections);
  if (!sections.length) return NextResponse.json({ error: "Tick at least one box, or remove the login instead." }, { status: 400 });
  const staff = await getStaff();
  if (!staff.some((m) => m.email === email)) return NextResponse.json({ error: "That login no longer exists." }, { status: 404 });
  try {
    await saveStaff(staff.map((m) => (m.email === email ? { email, sections } : m)));
  } catch (e) {
    return NextResponse.json({ error: `Couldn't save: ${(e as Error).message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true, staff: await getStaff() });
}

// { email } → removes their access (they can no longer open Pitlane)
export async function DELETE(req: Request) {
  if (!(await isFullAdmin())) return deny();
  const b = (await req.json().catch(() => ({}))) as { email?: string };
  const email = String(b.email ?? "").trim().toLowerCase();
  try {
    await saveStaff((await getStaff()).filter((m) => m.email !== email));
  } catch (e) {
    return NextResponse.json({ error: `Couldn't save: ${(e as Error).message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true, staff: await getStaff() });
}
