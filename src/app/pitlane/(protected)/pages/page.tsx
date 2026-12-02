import { createClient } from "@/lib/supabase/server";
import PagesManager from "@/components/admin/PagesManager";
import type { Page } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage() {
  const supabase = createClient();
  const { data } = await supabase
    .from("pages")
    .select("*")
    .order("sort_order", { ascending: true });

  return <PagesManager initialPages={(data ?? []) as Page[]} />;
}
