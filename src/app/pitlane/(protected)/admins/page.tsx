import { createClient } from "@/lib/supabase/server";
import AdminsManager from "@/components/admin/AdminsManager";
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

  return (
    <AdminsManager
      initialAdmins={(data ?? []) as AdminUser[]}
      currentUserId={user!.id}
    />
  );
}
