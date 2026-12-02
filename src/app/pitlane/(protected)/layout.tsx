import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminNav from "@/components/admin/AdminNav";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/pitlane/login");
  }

  const { data: adminRow } = await supabase
    .from("admins")
    .select("id")
    .eq("id", user!.id)
    .maybeSingle();

  if (!adminRow) {
    redirect("/pitlane/login");
  }

  return (
    <div className="mx-auto max-w-6xl px-6 md:px-10 py-10 flex flex-col md:flex-row gap-10">
      <AdminNav />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
