import { pageDb } from "@/lib/staff";
import EventsManager from "@/components/admin/EventsManager";
import type { EventRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  const supabase = await pageDb();
  const { data } = await supabase
    .from("events")
    .select("*")
    .order("sort_order", { ascending: true });

  return <EventsManager initialEvents={(data ?? []) as EventRow[]} />;
}
