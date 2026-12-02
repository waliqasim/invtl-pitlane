"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { SponsorshipApplication } from "@/lib/types";

const STATUSES = ["new", "reviewing", "accepted", "declined"];

export default function SponsorshipsManager({
  initialApplications,
}: {
  initialApplications: SponsorshipApplication[];
}) {
  const [applications, setApplications] = useState(initialApplications);
  const supabase = createClient();

  async function updateStatus(id: string, status: string) {
    const { data, error } = await supabase
      .from("sponsorship_applications")
      .update({ status })
      .eq("id", id)
      .select()
      .single();
    if (error || !data) {
      alert(`Couldn't update status: ${error?.message || "please try again."}`);
      return;
    }
    setApplications(
      applications.map((a) =>
        a.id === id ? (data as SponsorshipApplication) : a
      )
    );
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this application?")) return;
    const { error } = await supabase
      .from("sponsorship_applications")
      .delete()
      .eq("id", id);
    if (error) {
      alert(`Couldn't delete: ${error.message}`);
      return;
    }
    setApplications(applications.filter((a) => a.id !== id));
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl tracking-tightest">
        Sponsorship applications
      </h1>

      {applications.length === 0 ? (
        <p className="font-mono text-sm text-dim">No applications yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {applications.map((app) => (
            <div key={app.id} className="border hairline p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg">{app.company_name}</p>
                  <p className="font-mono text-xs text-dim">
                    {app.contact_name} · {app.email}
                    {app.phone ? ` · ${app.phone}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={app.status}
                    onChange={(e) => updateStatus(app.id, e.target.value)}
                    className="bg-transparent border hairline px-2 py-1 font-mono text-xs"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-ink">
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleDelete(app.id)}
                    className="font-mono text-xs text-dim hover:text-bone px-3 py-1 border hairline"
                  >
                    Delete
                  </button>
                </div>
              </div>
              {app.package_interest && (
                <p className="font-mono text-xs text-dim">
                  Interested in: <span className="text-bone">{app.package_interest}</span>
                </p>
              )}
              {app.message && <p className="text-dim leading-relaxed">{app.message}</p>}
              <p className="font-mono text-[11px] text-dim">
                Submitted {new Date(app.created_at).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
