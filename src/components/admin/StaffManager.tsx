"use client";

// Admins page → Limited logins. Tick what each person can open; they see nothing else.
import { useEffect, useState } from "react";

type Section = { key: string; label: string; description: string };
type Member = { email: string; sections: string[] };

export default function StaffManager({ sections }: { sections: Section[] }) {
  const [staff, setStaff] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [picked, setPicked] = useState<string[]>(sections.map((s) => s.key));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function call(method: string, body?: object) {
    const res = await fetch("/api/admin/staff", {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Error ${res.status}`);
    if (json.staff) setStaff(json.staff);
    return json;
  }

  useEffect(() => {
    call("GET").catch((e) => setMsg({ ok: false, text: e.message }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const label = (key: string) => sections.find((s) => s.key === key)?.label ?? key;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const j = await call("POST", { email, password, sections: picked });
      setMsg({
        ok: true,
        text: j.existed
          ? `${email} already had an account, so they keep their current password. They can now sign in at /pitlane/login.`
          : `${email} can now sign in at /pitlane/login with the temporary password. They'll only see: ${picked.map(label).join(", ")}.`,
      });
      setEmail("");
      setPassword("");
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  }

  async function toggle(m: Member, key: string) {
    const next = m.sections.includes(key) ? m.sections.filter((s) => s !== key) : [...m.sections, key];
    try {
      await call("PATCH", { email: m.email, sections: next });
      setMsg({ ok: true, text: `Updated ${m.email}.` });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  async function remove(m: Member) {
    if (!confirm(`Remove Pitlane access for ${m.email}?`)) return;
    try {
      await call("DELETE", { email: m.email });
      setMsg({ ok: true, text: `Removed ${m.email}.` });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    }
  }

  const box = (checked: boolean, onChange: () => void, s: Section, id: string) => (
    <label key={id} className="flex items-start gap-3 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={onChange} className="mt-1 accent-[#f2f1ec]" />
      <span>
        <span className="block text-sm">{s.label}</span>
        <span className="block font-mono text-[11px] text-dim">{s.description}</span>
      </span>
    </label>
  );

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <div>
        <h2 className="font-display text-2xl tracking-tightest">Limited logins</h2>
        <p className="text-dim mt-1">
          For people like media coordinators. They sign in at <code className="text-bone">/pitlane</code> but only see what you tick.
        </p>
      </div>

      {msg && (
        <div role="status" className={`border px-4 py-3 font-mono text-xs ${msg.ok ? "hairline" : "border-bone bg-bone text-ink"}`}>
          {msg.text}
        </div>
      )}

      <form onSubmit={create} className="border hairline p-6 flex flex-col gap-5">
        <p className="font-mono text-xs text-dim">ADD A LIMITED LOGIN</p>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Email</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone" />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Temporary password (8+ characters)</span>
          <input type="text" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone" />
        </label>
        <div className="flex flex-col gap-3">
          <span className="font-mono text-xs text-dim">They can access</span>
          {sections.map((s) =>
            box(picked.includes(s.key), () => setPicked((p) => (p.includes(s.key) ? p.filter((k) => k !== s.key) : [...p, s.key])), s, s.key)
          )}
        </div>
        <button type="submit" disabled={busy || !picked.length} className="self-start border hairline px-6 py-3 font-mono text-xs hover:bg-bone hover:text-ink transition-colors disabled:opacity-50">
          {busy ? "Creating..." : "Create limited login"}
        </button>
      </form>

      <div className="flex flex-col gap-3">
        {staff.length === 0 && <p className="font-mono text-xs text-dim">No limited logins yet.</p>}
        {staff.map((m) => (
          <div key={m.email} className="border hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <p className="truncate">{m.email}</p>
              <button onClick={() => remove(m)} className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline">
                Remove
              </button>
            </div>
            <div className="flex flex-col gap-2">{sections.map((s) => box(m.sections.includes(s.key), () => toggle(m, s.key), s, m.email + s.key))}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
