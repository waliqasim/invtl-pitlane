import { createClient } from "@/lib/supabase/server";
import GalleryManager from "@/components/admin/GalleryManager";
import type { GalleryItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminGalleryPage() {
  const supabase = createClient();
  const { data } = await supabase
    .from("gallery_items")
    .select("*")
    .order("sort_order", { ascending: true });

  return <GalleryManager initialItems={(data ?? []) as GalleryItem[]} />;
}
