import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { allowedHrefs, currentPitlaneUser } from "@/lib/staff";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentPitlaneUser();
  if (!user) redirect("/pitlane/login");

  // Limited logins only reach the sections ticked for them on the Admins page
  const allowed = allowedHrefs(user!);
  if (allowed) {
    const path = headers().get("x-pitlane-path") ?? "";
    if (!allowed.some((href) => path === href || path.startsWith(href + "/"))) redirect(allowed[0]);
  }

  return (
    <div className="mx-auto max-w-6xl px-6 md:px-10 py-10 flex flex-col md:flex-row gap-10">
      {/* Limited logins send their database requests through the permission gate (see lib/supabase/client) */}
      {allowed && <script dangerouslySetInnerHTML={{ __html: "window.__pitlaneStaff=true" }} />}
      <AdminNav allowed={allowed} />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
