"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default function PitlaneLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data, error: signInError } = await supabase.auth.signInWithPassword(
      { email, password }
    );

    if (signInError || !data.user) {
      setError("Invalid credentials.");
      setLoading(false);
      return;
    }

    // Confirm this user is a registered admin, not just any authenticated user
    const { data: adminRow } = await supabase
      .from("admins")
      .select("id")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!adminRow) {
      await supabase.auth.signOut();
      setError("This account does not have admin access.");
      setLoading(false);
      return;
    }

    router.push("/pitlane/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm border hairline p-8 flex flex-col gap-6"
      >
        <div>
          <p className="font-mono text-xs text-dim mb-2">PITLANE</p>
          <h1 className="font-display text-2xl tracking-tightest">
            Admin sign in
          </h1>
        </div>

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
          <span className="font-mono text-xs text-dim">Password</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>

        {error && <p className="text-sm text-bone">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="border hairline px-6 py-3 font-mono text-xs tracking-wide hover:bg-bone hover:text-ink transition-colors disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
