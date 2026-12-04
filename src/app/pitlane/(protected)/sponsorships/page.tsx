import { pageDb } from "@/lib/staff";
import SponsorshipsManager from "@/components/admin/SponsorshipsManager";
import type { SponsorshipApplication } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminSponsorshipsPage() {
  const supabase = await pageDb();
  const { data } = await supabase
    .from("sponsorship_applications")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <SponsorshipsManager
      initialApplications={(data ?? []) as SponsorshipApplication[]}
    />
  );
}
