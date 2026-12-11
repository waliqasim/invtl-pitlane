"use client";

// Pitlane → Media. Review photographer/videographer applications, approve or decline,
// and copy a ready-to-send approval email. Every action shows a visible result.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const RESEND_API = "https://tickets.theinvtl.com/api/media-resend";

type Status = "pending" | "approved" | "declined";
type App = {
  id: string;
  event_id: string;
  role: "photographer" | "videographer" | "both";
  full_name: string;
  email: string;
  phone: string | null;
  instagram: string;
  portfolio_url: string | null;
  outlet: string | null;
  team_size: number;
  license_plate: string | null;
  equipment: string | null;
  notes: string | null;
  status: Status;
  created_at: string;
};
type Ev = { id: string; title: string; event_date: string };

const ROLE_LABEL = { photographer: "PHOTO", videographer: "VIDEO", both: "PHOTO + VIDEO" };

function longDate(iso?: string) {
  if (!iso) return "[date]";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function approvalEmail(a: App, ev?: Ev) {
  const subject = "You're In! INVTL Media Pass Approved";
  const body = `Hello,

Thank you for applying for a media pass for ${ev?.title ?? "our upcoming INVTL show"}. We're excited to let you know that ${a.team_size > 1 ? "your team has" : "you have"} been accepted!

We'd love to have you with us on ${longDate(ev?.event_date)}. Please arrive at the location at exactly [time] so we can get you checked in, go over media guidelines, and get you set up before things get busy.

Location: [Venue Name & Address]
Check-in: [where to check in]
Point of contact on-site: [Name & Phone Number]

Please bring your camera gear and be ready to capture the cars, the crowd, and the energy. Tag @theinvtl when you post.

If anything changes or you have questions, just reply to this email. We're looking forward to seeing your work and having you as part of the day.

Best regards,
Wali Qasim
INVTL
theinvtl.com`;
  return { subject, body };
}

export default function MediaApplicationsManager() {
  const [apps, setApps] = useState<App[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [eventFilter, setEventFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | Status>("pending");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [emailFor, setEmailFor] = useState<string | null>(null);
  const [resending, setResending] = useState<string | null>(null);

  // Sends the approved applicant their pass email again from the tickets site
  async function resendPass(a: App) {
    setResending(a.id);
    try {
      const token = (await createClient().auth.getSession()).data.session?.access_token;
      const res = await fetch(RESEND_API, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token ?? ""}` },
        body: JSON.stringify({ id: a.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? `Resend failed (${res.status})`);
      setToast({ ok: true, text: `Pass email sent again to ${json.to}. Tell them to check spam too.` });
    } catch (e) {
      setToast({ ok: false, text: (e as Error).message });
    } finally {
      setResending(null);
    }
  }
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [closing, setClosing] = useState<string | null>(null);
  const pickedShow = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/media-applications", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Load failed (${res.status})`);
      setApps(json.applications);
      setEvents(json.events);
      setClosed(new Set(json.closed ?? []));
      // On first load, open on the next upcoming show that has applications instead of All shows
      if (!pickedShow.current) {
        pickedShow.current = true;
        const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
        const list: App[] = json.applications ?? [];
        const next = ((json.events ?? []) as Ev[])
          .filter((e) => e.event_date >= today && list.some((a) => a.event_id === e.id))
          .sort((a, b) => a.event_date.localeCompare(b.event_date))[0];
        if (next) setEventFilter(next.id);
      }
    } catch (e) {
      setToast({ ok: false, text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(a: App, status: Status) {
    try {
      const res = await fetch("/api/media-applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: a.id, status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Save failed (${res.status})`);
      setApps((list) => list.map((x) => (x.id === a.id ? json.application : x)));
      setToast({ ok: true, text: `${a.full_name} marked ${status}.` });
      if (status === "approved") setEmailFor(a.id);
    } catch (e) {
      setToast({ ok: false, text: (e as Error).message });
    }
  }

  // End (or reopen) media applications for a show, like Close submissions on the Submissions tab
  async function toggleClosed(e: Ev) {
    const isClosed = closed.has(e.id);
    const msg = isClosed
      ? `Open media applications again for ${e.title}?`
      : `End media applications for ${e.title}? The media form will stop taking new applications for this show. Applications already in stay here.`;
    if (!confirm(msg)) return;
    setClosing(e.id);
    try {
      const res = await fetch("/api/media-applications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: e.id, closed: !isClosed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `Save failed (${res.status})`);
      setClosed(new Set(json.closed));
      setToast({ ok: true, text: `Media applications ${isClosed ? "reopened" : "ended"} for ${e.title}.` });
    } catch (err) {
      setToast({ ok: false, text: (err as Error).message });
    } finally {
      setClosing(null);
    }
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setToast({ ok: true, text: `${what} copied.` });
    } catch {
      setToast({ ok: false, text: "Couldn't copy automatically. Select the text and copy it." });
    }
  }

  const evById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const counts = useMemo(() => {
    const inEvent = apps.filter((a) => eventFilter === "all" || a.event_id === eventFilter);
    return {
      all: inEvent.length,
      pending: inEvent.filter((a) => a.status === "pending").length,
      approved: inEvent.filter((a) => a.status === "approved").length,
      declined: inEvent.filter((a) => a.status === "declined").length,
    };
  }, [apps, eventFilter]);
  // Searching looks at every status in the picked show, so approved and declined people turn up too
  const sq = search.trim().toLowerCase();
  const matches = (a: App) =>
    [a.full_name, a.email, a.phone, a.instagram, a.outlet, a.license_plate, a.portfolio_url]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(sq.replace(/^@/, ""));
  const shown = apps.filter(
    (a) =>
      (eventFilter === "all" || a.event_id === eventFilter) &&
      (sq ? matches(a) : statusFilter === "all" || a.status === statusFilter)
  );
  const eventsWithApps = events.filter((e) => apps.some((a) => a.event_id === e.id));
  const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const upcoming = events.filter((e) => e.event_date >= todayIso).sort((a, b) => a.event_date.localeCompare(b.event_date));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="font-mono text-xs text-dim">MEDIA</p>
        <h2 className="font-display text-2xl">Photographer &amp; videographer applications</h2>
        <p className="mt-1 text-dim text-sm">Public form: theinvtl.com/media</p>
      </div>

      {toast && (
        <div role="status" className={`flex justify-between gap-3 border px-4 py-3 font-mono text-xs ${toast.ok ? "hairline" : "border-bone bg-bone text-ink"}`}>
          <span>{toast.ok ? "DONE — " : "ERROR — "}{toast.text}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="flex flex-col gap-2">
          {upcoming.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 border hairline px-4 py-3">
              <p className="font-mono text-xs text-dim">
                {e.title} · media applications:{" "}
                <span className="text-bone">{closed.has(e.id) ? "ENDED" : "OPEN"}</span>
                {closed.has(e.id) ? " · the media form isn't taking new ones" : " · people can apply"}
              </p>
              <button
                onClick={() => toggleClosed(e)}
                disabled={closing === e.id}
                className={`font-mono text-xs px-3 py-2 border disabled:opacity-50 ${closed.has(e.id) ? "bg-bone text-ink border-bone" : "hairline text-dim hover:text-bone"}`}
              >
                {closing === e.id ? "Saving…" : closed.has(e.id) ? "Reopen submissions" : "End submissions"}
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Show</span>
          <select value={eventFilter} onChange={(e) => setEventFilter(e.target.value)} className="bg-ink border hairline px-3 py-2 font-mono text-xs text-bone">
            <option value="all">All shows</option>
            {eventsWithApps.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        </label>
        <div className="flex border hairline">
          {(["pending", "approved", "declined", "all"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              aria-pressed={statusFilter === s}
              className={`px-3 py-2 font-mono text-xs tracking-wide ${statusFilter === s ? "bg-bone text-ink" : "text-dim hover:text-bone"}`}
            >
              {s.toUpperCase()} {counts[s]}
            </button>
          ))}
        </div>
        <button onClick={load} className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone">REFRESH</button>
      </div>

      <div className="flex flex-col gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search media: name, email, Instagram, phone, outlet, plate"
          aria-label="Search media applications"
          className="w-full bg-transparent border hairline px-4 py-3 font-mono text-sm text-bone placeholder:text-dim focus:outline-none focus:border-bone"
        />
        {sq && (
          <p className="font-mono text-xs text-dim">
            {shown.length} found in {eventFilter === "all" ? "all shows" : evById.get(eventFilter)?.title ?? "this show"} (every status) ·{" "}
            <button onClick={() => setSearch("")} className="underline hover:text-bone">Clear search</button>
          </p>
        )}
      </div>

      {loading && <p className="font-mono text-xs text-dim">Loading…</p>}
      {!loading && shown.length === 0 && (
        <div className="border hairline p-8 text-dim">
          {apps.length === 0 ? "No media applications yet. Share theinvtl.com/media to start getting them." : "No applications match these filters."}
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {shown.map((a) => {
          const ev = evById.get(a.event_id);
          const open = openId === a.id;
          const mail = approvalEmail(a, ev);
          return (
            <li key={a.id} className="border hairline bg-panel">
              <button onClick={() => setOpenId(open ? null : a.id)} className="w-full text-left p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg text-bone">
                    {a.full_name}
                    {a.outlet && <span className="text-dim"> · {a.outlet}</span>}
                  </p>
                  <p className="font-mono text-xs text-dim mt-1">
                    {ROLE_LABEL[a.role]} · @{a.instagram} · TEAM OF {a.team_size} · {ev?.title ?? "Deleted event"}
                  </p>
                </div>
                <span className={`font-mono text-[11px] tracking-wide px-2 py-1 border ${a.status === "approved" ? "bg-bone text-ink border-bone" : a.status === "declined" ? "hairline text-dim line-through" : "hairline text-bone"}`}>
                  {a.status.toUpperCase()}
                </span>
              </button>

              {open && (
                <div className="border-t hairline p-5 flex flex-col gap-5">
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 font-mono text-xs">
                    <Info k="Email" v={a.email} />
                    <Info k="Phone" v={a.phone} />
                    <Info k="Instagram" v={<a className="underline" href={`https://instagram.com/${a.instagram}`} target="_blank" rel="noreferrer">@{a.instagram}</a>} />
                    <Info k="Portfolio" v={a.portfolio_url ? <a className="underline break-all" href={a.portfolio_url} target="_blank" rel="noreferrer">{a.portfolio_url}</a> : null} />
                    <Info k="License plate" v={a.license_plate} />
                    <Info k="Applied" v={new Date(a.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} />
                    <Info k="Gear" v={a.equipment} />
                    <Info k="Notes" v={a.notes} />
                  </dl>

                  <div className="flex flex-wrap gap-2">
                    {a.status !== "approved" && (
                      <button onClick={() => setStatus(a, "approved")} className="bg-bone text-ink px-4 py-2 font-mono text-xs tracking-wide">APPROVE</button>
                    )}
                    {a.status !== "declined" && (
                      <button onClick={() => setStatus(a, "declined")} className="border hairline px-4 py-2 font-mono text-xs tracking-wide text-dim hover:text-bone">DECLINE</button>
                    )}
                    {a.status !== "pending" && (
                      <button onClick={() => setStatus(a, "pending")} className="border hairline px-4 py-2 font-mono text-xs tracking-wide text-dim hover:text-bone">MOVE TO PENDING</button>
                    )}
                    {a.status === "approved" && (
                      <button
                        onClick={() => resendPass(a)}
                        disabled={resending === a.id}
                        className="border hairline px-4 py-2 font-mono text-xs tracking-wide text-bone disabled:opacity-50"
                      >
                        {resending === a.id ? "SENDING..." : "RESEND PASS EMAIL"}
                      </button>
                    )}
                    {a.status === "approved" && (
                      <button onClick={() => setEmailFor(emailFor === a.id ? null : a.id)} className="border hairline px-4 py-2 font-mono text-xs tracking-wide text-bone">
                        {emailFor === a.id ? "HIDE APPROVAL EMAIL" : "APPROVAL EMAIL"}
                      </button>
                    )}
                  </div>

                  {emailFor === a.id && a.status === "approved" && (
                    <div className="border hairline p-4 flex flex-col gap-3">
                      <p className="font-mono text-xs text-dim">Fill in the [brackets], then send from your email to {a.email}.</p>
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => copy(a.email, "Email address")} className="border hairline px-3 py-1.5 font-mono text-[11px] text-bone">COPY ADDRESS</button>
                        <button onClick={() => copy(mail.subject, "Subject")} className="border hairline px-3 py-1.5 font-mono text-[11px] text-bone">COPY SUBJECT</button>
                        <button onClick={() => copy(mail.body, "Email body")} className="border hairline px-3 py-1.5 font-mono text-[11px] text-bone">COPY BODY</button>
                      </div>
                      <p className="font-mono text-xs text-bone">{mail.subject}</p>
                      <pre className="whitespace-pre-wrap text-sm text-dim font-sans">{mail.body}</pre>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-dim">{k.toUpperCase()}</dt>
      <dd className="text-bone mt-0.5 break-words">{v || "—"}</dd>
    </div>
  );
}
