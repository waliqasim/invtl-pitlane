import { createClient } from "@/lib/supabase/server";
import MerchManager, { type Item, type Ev } from "@/components/admin/MerchManager";

export const dynamic = "force-dynamic";

export default async function AdminMerchPage() {
  const supabase = createClient();
  const [{ data: items }, { data: events }] = await Promise.all([
    supabase.from("merch_items").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
    supabase.from("events").select("id, title, event_date").order("event_date", { ascending: true }),
  ]);

  return <MerchManager initialItems={(items ?? []) as Item[]} events={(events ?? []) as Ev[]} />;
}
