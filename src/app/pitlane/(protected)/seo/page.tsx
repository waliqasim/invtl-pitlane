import { pageDb } from "@/lib/staff";
import SeoManager from "@/components/admin/SeoManager";
import type { PageSeo } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminSeoPage() {
  const supabase = await pageDb();
  const { data } = await supabase.from("page_seo").select("*");

  return <SeoManager initialPages={(data ?? []) as PageSeo[]} />;
}
