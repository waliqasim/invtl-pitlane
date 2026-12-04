import { pageDb } from "@/lib/staff";
import TeamManager from "@/components/admin/TeamManager";
import type { TeamMember } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminTeamPage() {
  const supabase = await pageDb();
  const { data } = await supabase
    .from("team_members")
    .select("*")
    .order("sort_order", { ascending: true });

  return <TeamManager initialMembers={(data ?? []) as TeamMember[]} />;
}
