import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = createClient();

  const [
    { count: eventCount },
    { count: galleryCount },
    { count: sponsorCount },
    { count: pendingSubCount },
  ] = await Promise.all([
    supabase.from("events").select("*", { count: "exact", head: true }),
    supabase.from("gallery_items").select("*", { count: "exact", head: true }),
    supabase
      .from("sponsorship_applications")
      .select("*", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("vehicle_submissions")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  const stats = [
    { label: "Events", value: eventCount ?? 0, href: "/pitlane/events" },
    { label: "Gallery images", value: galleryCount ?? 0, href: "/pitlane/gallery" },
    {
      label: "New sponsorship applications",
      value: sponsorCount ?? 0,
      href: "/pitlane/sponsorships",
    },
    {
      label: "Pending vehicle submissions",
      value: pendingSubCount ?? 0,
      href: "/pitlane/submissions",
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-3xl tracking-tightest">Overview</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="border hairline p-6 hover:bg-panel transition-colors"
          >
            <p className="font-mono text-4xl">{stat.value}</p>
            <p className="font-mono text-xs text-dim mt-2">{stat.label}</p>
          </Link>
        ))}
      </div>
      <p className="text-dim max-w-lg">
        Use the menu on the left to edit events, gallery images, sponsorship
        applications, footer links, and the text on the homepage — no code
        required.
      </p>
    </div>
  );
}
