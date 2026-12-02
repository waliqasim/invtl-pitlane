// Pitlane → Media. Lists photographer/videographer applications and saves approve/decline.
// The tickets site's scheduled media-decisions job emails passes for approved/declined apps.
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminDb } from "@/lib/registrations/server";

export const dynamic = "force-dynamic";

async function isAdmin() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.from("admins").select("id").eq("id", user.id).maybeSingle();
  return !!data;
}

const deny = () => NextResponse.json({ error: "Your Pitlane session has expired. Sign in again." }, { status: 401 });

export async function GET() {
  if (!(await isAdmin())) return deny();
  const db = adminDb();
  const [apps, events] = await Promise.all([
    db.from("media_applications").select("*").order("created_at", { ascending: false }),
    db.from("events").select("id, title, event_date").order("event_date", { ascending: false }),
  ]);
  if (apps.error) return NextResponse.json({ error: `Couldn't load applications: ${apps.error.message}` }, { status: 500 });
  if (events.error) return NextResponse.json({ error: `Couldn't load events: ${events.error.message}` }, { status: 500 });
  return NextResponse.json({ applications: apps.data ?? [], events: events.data ?? [] });
}

export async function PATCH(req: Request) {
  if (!(await isAdmin())) return deny();
  const { id, status } = (await req.json().catch(() => ({}))) as { id?: string; status?: string };
  if (!id) return NextResponse.json({ error: "Missing application." }, { status: 400 });
  if (!["pending", "approved", "declined"].includes(String(status))) {
    return NextResponse.json({ error: "Status must be pending, approved or declined." }, { status: 400 });
  }
  const { data, error } = await adminDb()
    .from("media_applications")
    .update({ status, reviewed_at: status === "pending" ? null : new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) return NextResponse.json({ error: `Couldn't save: ${error.message}` }, { status: 500 });
  if (!data) return NextResponse.json({ error: "That application no longer exists." }, { status: 404 });
  return NextResponse.json({ application: data });
}
