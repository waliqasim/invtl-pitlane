import { createClient } from "@/lib/supabase/server";
import AdminsManager from "@/components/admin/AdminsManager";
import StaffManager from "@/components/admin/StaffManager";
import { STAFF_SECTIONS } from "@/lib/staff";
import type { AdminUser } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminsPage() {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data } = await supabase
    .from("admins")
    .select("*")
    .order("created_at", { ascending: true });

  const sections = Object.entries(STAFF_SECTIONS).map(([key, s]) => ({ key, label: s.label, description: s.description }));

  return (
    <div className="flex flex-col gap-14">
      <AdminsManager initialAdmins={(data ?? []) as AdminUser[]} currentUserId={user!.id} />
      <StaffManager sections={sections} />
    </div>
  );
}
