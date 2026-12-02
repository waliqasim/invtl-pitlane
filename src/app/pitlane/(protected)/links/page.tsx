import { createClient } from "@/lib/supabase/server";
import LinksManager from "@/components/admin/LinksManager";
import type { SiteLink } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminLinksPage() {
  const supabase = createClient();
  const { data } = await supabase
    .from("links")
    .select("*")
    .order("sort_order", { ascending: true });

  return <LinksManager initialLinks={(data ?? []) as SiteLink[]} />;
}
