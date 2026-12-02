import { createClient } from "@/lib/supabase/server";
import SubmissionsManager from "@/components/admin/SubmissionsManager";
import type { VehicleSubmission, EventRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminSubmissionsPage() {
  const supabase = createClient();
  const [{ data: submissions }, { data: events }] = await Promise.all([
    supabase
      .from("vehicle_submissions")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("events")
      .select("*")
      .order("event_date", { ascending: false }),
  ]);

  return (
    <SubmissionsManager
      initialSubmissions={(submissions ?? []) as VehicleSubmission[]}
      events={(events ?? []) as EventRow[]}
    />
  );
}
