import { createClient } from "@/lib/supabase/server";
import EventsManager from "@/components/admin/EventsManager";
import type { EventRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminEventsPage() {
  const supabase = createClient();
  const { data } = await supabase
    .from("events")
    .select("*")
    .order("sort_order", { ascending: true });

  return <EventsManager initialEvents={(data ?? []) as EventRow[]} />;
}
