"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const ITEMS = [
  { href: "/pitlane/dashboard", label: "Overview" },
  { href: "/pitlane/content", label: "Site content" },
  { href: "/pitlane/seo", label: "SEO" },
  { href: "/pitlane/team", label: "Team" },
  { href: "/pitlane/pages", label: "Pages" },
  { href: "/pitlane/events", label: "Events" },
  { href: "/pitlane/tickets", label: "Tickets" },
  { href: "/pitlane/submissions", label: "Submissions" },
  { href: "/pitlane/media", label: "Media" },
  { href: "/pitlane/careers", label: "Careers" },
  { href: "/pitlane/merch", label: "Merch" },
  { href: "/pitlane/gallery", label: "Gallery" },
  { href: "/pitlane/links", label: "Footer links" },
  { href: "/pitlane/sponsorships", label: "Sponsorships" },
  { href: "/pitlane/admins", label: "Admins" },
];

// allowed: menu links a limited login may open. Null shows everything (admins).
export default function AdminNav({ allowed = null }: { allowed?: string[] | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/pitlane/login");
    router.refresh();
  }

  return (
    <nav className="md:w-48 shrink-0 flex md:flex-col gap-1 border-b md:border-b-0 md:border-r hairline pb-4 md:pb-0 md:pr-6 overflow-x-auto">
      <p className="hidden md:block font-mono text-xs text-dim mb-4">
        PITLANE
      </p>
      {ITEMS.filter((item) => !allowed || allowed.includes(item.href)).map((item) => {
        const active = pathname === item.href;
        // Careers runs on careers.theinvtl.com, so it opens in a new tab
        const external = item.href.startsWith("http");
        return (
          <Link
            key={item.href}
            href={item.href}
            {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
            className={`font-mono text-xs whitespace-nowrap px-3 py-2 border hairline ${
              active ? "bg-bone text-ink" : "text-dim hover:text-bone"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
      <button
        onClick={handleSignOut}
        className="mt-0 md:mt-4 font-mono text-xs whitespace-nowrap px-3 py-2 border hairline text-dim hover:text-bone"
      >
        Sign out
      </button>
    </nav>
  );
}
