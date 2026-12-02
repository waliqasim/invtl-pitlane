import { createClient } from "@/lib/supabase/server";
import SeoManager from "@/components/admin/SeoManager";
import type { PageSeo } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminSeoPage() {
  const supabase = createClient();
  const { data } = await supabase.from("page_seo").select("*");

  return <SeoManager initialPages={(data ?? []) as PageSeo[]} />;
}
