"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { AdminUser } from "@/lib/types";

export default function AdminsManager({
  initialAdmins,
  currentUserId,
}: {
  initialAdmins: AdminUser[];
  currentUserId: string;
}) {
  const [admins, setAdmins] = useState<AdminUser[]>(initialAdmins);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const supabase = createClient();

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess(null);

    const res = await fetch("/api/admin/create-admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json();

    if (!res.ok) {
      setError(body.error || "Something went wrong.");
      setCreating(false);
      return;
    }

    setSuccess(`${email} can now sign in at /pitlane/login.`);
    setEmail("");
    setPassword("");
    setCreating(false);

    const { data } = await supabase
      .from("admins")
      .select("*")
      .order("created_at", { ascending: true });
    setAdmins((data ?? []) as AdminUser[]);
  }

  async function handleRemove(admin: AdminUser) {
    if (admin.protected) return;
    if (!confirm(`Remove admin access for ${admin.email}? They'll no longer be able to sign into /pitlane.`)) return;
    const { error: deleteError } = await supabase.from("admins").delete().eq("id", admin.id);
    if (deleteError) {
      alert(`Couldn't remove this admin: ${deleteError.message}`);
      return;
    }
    setAdmins(admins.filter((a) => a.id !== admin.id));
  }

  return (
    <div className="flex flex-col gap-8 max-w-2xl">
      <h1 className="font-display text-3xl tracking-tightest">Admins</h1>
      <p className="text-dim">
        Anyone added here can sign into <code className="text-bone">/pitlane</code>{" "}
        and manage the whole site. Only add people you trust.
      </p>

      <form onSubmit={handleCreate} className="border hairline p-6 flex flex-col gap-5">
        <p className="font-mono text-xs text-dim">ADD A NEW ADMIN</p>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">
            Temporary password (they can change it later)
          </span>
          <input
            type="text"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>

        {error && <p className="text-sm text-bone">{error}</p>}
        {success && <p className="font-mono text-xs text-dim">{success}</p>}

        <button
          type="submit"
          disabled={creating}
          className="self-start border hairline px-6 py-3 font-mono text-xs hover:bg-bone hover:text-ink transition-colors disabled:opacity-50"
        >
          {creating ? "Creating..." : "Create admin"}
        </button>
      </form>

      <div className="flex flex-col gap-3">
        {admins.map((admin) => (
          <div key={admin.id} className="flex items-center gap-4 border hairline p-4">
            <div className="flex-1 min-w-0">
              <p className="truncate">
                {admin.email}
                {admin.id === currentUserId && (
                  <span className="font-mono text-xs text-dim"> (you)</span>
                )}
              </p>
              <p className="font-mono text-[11px] text-dim">
                {admin.protected ? "Protected — cannot be removed" : "Standard admin"}
              </p>
            </div>
            {!admin.protected && (
              <button
                onClick={() => handleRemove(admin)}
                className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline"
              >
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
