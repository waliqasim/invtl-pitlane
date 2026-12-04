// Where a signed-in user should land in Pitlane. Used by the login page.
import { NextResponse } from "next/server";
import { STAFF_SECTIONS, currentPitlaneUser } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await currentPitlaneUser();
  if (!u) return NextResponse.json({ access: false });
  return NextResponse.json({
    access: true,
    role: u.role,
    home: u.role === "admin" ? "/pitlane/dashboard" : STAFF_SECTIONS[u.sections[0]].href,
  });
}
