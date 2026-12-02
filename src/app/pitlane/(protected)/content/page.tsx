import { createClient } from "@/lib/supabase/server";
import ContentEditor from "@/components/admin/ContentEditor";
import type { HeroImage } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const supabase = createClient();
  const [{ data: settingsRows }, { data: heroImageRows }] = await Promise.all([
    supabase.from("site_settings").select("key, value"),
    supabase.from("hero_images").select("*").order("sort_order", { ascending: true }),
  ]);

  const settings: Record<string, string> = {};
  (settingsRows ?? []).forEach((row) => {
    settings[row.key] = row.value;
  });

  return (
    <ContentEditor
      initialSettings={settings}
      initialHeroImages={(heroImageRows ?? []) as HeroImage[]}
    />
  );
}
