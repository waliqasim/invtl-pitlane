// Pitlane → Media. Lists photographer/videographer applications and saves approve/decline.
// The tickets site's scheduled media-decisions job emails passes for approved/declined apps.
import { NextResponse } from "next/server";
import { canUse, currentPitlaneUser } from "@/lib/staff";
import { adminDb } from "@/lib/registrations/server";

export const dynamic = "force-dynamic";

// Shows that stopped taking media applications (theinvtl.com/media hides them). Stored in site_settings.
const CLOSED_KEY = "media_closed_events";

async function closedIds() {
  const { data } = await adminDb().from("site_settings").select("value").eq("key", CLOSED_KEY).maybeSingle();
  return String(data?.value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

// Admins, plus limited logins that have Media ticked on the Admins page
async function isAdmin() {
  return canUse(await currentPitlaneUser(), "media");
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
  return NextResponse.json({ applications: apps.data ?? [], events: events.data ?? [], closed: await closedIds() });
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

// End or reopen media applications for one show
export async function PUT(req: Request) {
  if (!(await isAdmin())) return deny();
  const { eventId, closed } = (await req.json().catch(() => ({}))) as { eventId?: string; closed?: boolean };
  if (!eventId || typeof closed !== "boolean") return NextResponse.json({ error: "Missing show." }, { status: 400 });
  const ids = new Set(await closedIds());
  if (closed) ids.add(eventId);
  else ids.delete(eventId);
  const { error } = await adminDb().from("site_settings").upsert({ key: CLOSED_KEY, value: [...ids].join(",") }, { onConflict: "key" });
  if (error) return NextResponse.json({ error: `Couldn't save: ${error.message}` }, { status: 500 });
  return NextResponse.json({ closed: [...ids] });
}
