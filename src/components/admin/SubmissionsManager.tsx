"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import type { VehicleSubmission, EventRow } from "@/lib/types";

// Extra columns added after the original build
type Sub = VehicleSubmission & {
  featured?: boolean | null;
  license_plate?: string | null;
  requested_tier?: string | null;
  pass_registration_id?: string | null;
};

// Passes live on the tickets site, which also holds the VIP pass emails
const PASS_API = "https://tickets.theinvtl.com/api/car-passes";
// Featured / VIP payments taken on the tickets site (Square)
const PAY_API = "https://tickets.theinvtl.com/api/car-payments";
type Pay = { status: "unpaid" | "paid" | "refunded"; cents: number; featured: boolean; vip: boolean };
const money = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;

type View = "all" | "unpaid" | "wantShowcase" | "wantFeatured" | "wantVip" | "acceptedShowcase" | "acceptedFeatured" | "vip" | "guest";
type Tier = "vip" | "guest" | "none";

// Same colors as the passes on tickets.theinvtl.com
const RED = "#E10600"; // Featured
const YELLOW = "#FFE500"; // Main showcase
const BLUE = "#007AFF"; // VIP (free hoodie, best parking)
const GREEN = "#00C46A"; // Special guest

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
};

export default function SubmissionsManager({
  initialSubmissions,
  events,
}: {
  initialSubmissions: VehicleSubmission[];
  events: EventRow[];
}) {
  const [submissions, setSubmissions] = useState<Sub[]>(initialSubmissions as Sub[]);
  const [openEventId, setOpenEventId] = useState<string | null>(
    events[0]?.id ?? null
  );
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");
  // Search scope: the next upcoming show by default (or the newest past one), or "all"
  const [searchEvent, setSearchEvent] = useState<string>(() => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    const next = [...events].filter((e) => e.event_date >= today).sort((a, b) => a.event_date.localeCompare(b.event_date))[0];
    const latest = [...events].sort((a, b) => b.event_date.localeCompare(a.event_date))[0];
    return (next ?? latest)?.id ?? "all";
  });
  const [passNote, setPassNote] = useState<Record<string, string>>({});

  const supabase = createClient();

  // Cars whose pass is VIP (blue). VIP lives on the pass, so ask the tickets site which ones.
  const [vip, setVip] = useState<Set<string>>(new Set());
  const [vipBusy, setVipBusy] = useState<string | null>(null);
  // Cars whose pass is a green Special guest pass
  const [guest, setGuest] = useState<Set<string>>(new Set());
  // Cars whose owner ticked the $100 VIP package on the form (saved by the tickets site in site_settings)
  const [wantsVipIds, setWantsVipIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "wants_vip_submissions")
      .maybeSingle()
      .then(({ data }) =>
        setWantsVipIds(new Set(String(data?.value ?? "").split(",").map((x: string) => x.trim()).filter(Boolean)))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function passApi(body: object) {
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    const res = await fetch(PASS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token ?? ""}` },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Pass error (${res.status})`);
    return json;
  }
  // Payment per car (only cars that picked Featured or VIP after online payment started have one)
  const [pays, setPays] = useState<Record<string, Pay>>({});
  const [payBusy, setPayBusy] = useState<string | null>(null);
  async function payApi(body: object) {
    const token = (await supabase.auth.getSession()).data.session?.access_token;
    const res = await fetch(PAY_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token ?? ""}` },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Payment error (${res.status})`);
    return json;
  }
  useEffect(() => {
    payApi({ list: true })
      .then((j) => setPays(j.payments ?? {}))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function refund(sub: Sub, ask = true) {
    const p = pays[sub.id];
    if (!p || p.status !== "paid") return;
    if (ask && !confirm(`Refund ${money(p.cents)} to ${sub.owner_name || "this owner"}? Square sends it back to their card.`)) return;
    setPayBusy(sub.id);
    try {
      await payApi({ refund: sub.id });
      setPays((m) => ({ ...m, [sub.id]: { ...p, status: "refunded" } }));
      setPassNote((n) => ({ ...n, [sub.id]: `Refunded ${money(p.cents)}.` }));
    } catch (e) {
      setPassNote((n) => ({ ...n, [sub.id]: `Refund failed: ${(e as Error).message}` }));
    } finally {
      setPayBusy(null);
    }
  }

  useEffect(() => {
    passApi({ listVip: true })
      .then((j) => {
        setVip(new Set<string>(j.vip ?? []));
        setGuest(new Set<string>(j.guest ?? []));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shows that stopped taking cars (tickets.theinvtl.com/showcase hides them). Stored in site_settings.
  const CLOSED_KEY = "cars_closed_events";
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [closing, setClosing] = useState<string | null>(null);
  useEffect(() => {
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", CLOSED_KEY)
      .maybeSingle()
      .then(({ data }) => setClosed(new Set(String(data?.value ?? "").split(",").filter(Boolean))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleClosed(eventId: string, title: string) {
    const isClosed = closed.has(eventId);
    const msg = isClosed
      ? `Open car submissions again for ${title}?`
      : `Close car submissions for ${title}? The car form will say spots are full and won't take new cars. Cars already submitted stay here.`;
    if (!confirm(msg)) return;
    const next = new Set(closed);
    if (isClosed) next.delete(eventId);
    else next.add(eventId);
    setClosing(eventId);
    const { error } = await supabase.from("site_settings").upsert({ key: CLOSED_KEY, value: [...next].join(",") });
    setClosing(null);
    if (error) {
      alert(`Couldn't save: ${error.message}`);
      return;
    }
    setClosed(next);
  }

  async function update(id: string, changes: Record<string, unknown>, what: string) {
    const { data, error } = await supabase
      .from("vehicle_submissions")
      .update(changes)
      .eq("id", id)
      .select()
      .single();
    if (error || !data) {
      alert(`Couldn't update ${what}: ${error?.message || "please try again."}`);
      return;
    }
    setSubmissions((list) => list.map((s) => (s.id === id ? (data as Sub) : s)));
    syncPass(id);
  }

  // Makes, recolors or cancels the owner's gate pass (shown on tickets.theinvtl.com)
  async function syncPass(id: string, tier?: Tier) {
    setPassNote((n) => ({ ...n, [id]: "Updating pass…" }));
    try {
      const json = await passApi(tier ? { submissionId: id, tier } : { submissionId: id });
      const mark = (set: (fn: (v: Set<string>) => Set<string>) => void, on: boolean) =>
        set((v) => {
          const next = new Set(v);
          if (on) next.add(id);
          else next.delete(id);
          return next;
        });
      mark(setVip, json.pass?.type === "vip");
      mark(setGuest, json.pass?.type === "guest");
      let note = "No pass";
      if (json.pass) {
        const color =
          json.pass.type === "vip" ? "Blue VIP" : json.pass.type === "guest" ? "Green special guest" : json.pass.type === "featured" ? "Red" : "Yellow";
        note = `${color} pass Nº ${String(json.pass.number).padStart(3, "0")}${json.emailed ? " · emailed" : ""}`;
      } else if (json.cancelled) {
        note = "Pass cancelled";
      }
      setPassNote((n) => ({ ...n, [id]: note }));
      setSubmissions((list) =>
        list.map((s) => (s.id === id ? { ...s, pass_registration_id: json.pass ? json.pass.id : null } : s))
      );
    } catch (e) {
      setPassNote((n) => ({ ...n, [id]: `Pass not sent: ${(e as Error).message}` }));
    }
  }

  async function updateStatus(id: string, status: string) {
    // A declined car can't stay featured
    const changes: Record<string, unknown> = { status };
    if (status === "declined") changes.featured = false;
    await update(id, changes, "status");
    // Declined after paying: offer the refund right away
    const p = pays[id];
    const sub = submissions.find((s) => s.id === id);
    if (status === "declined" && p?.status === "paid" && sub && confirm(`${sub.owner_name || "They"} paid ${money(p.cents)}. Refund it now?`))
      await refund(sub, false);
  }

  function toggleFeatured(sub: Sub) {
    return update(sub.id, { featured: !sub.featured }, "featured");
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this submission?")) return;
    const { error } = await supabase
      .from("vehicle_submissions")
      .delete()
      .eq("id", id);
    if (error) {
      alert(`Couldn't delete: ${error.message}`);
      return;
    }
    setSubmissions(submissions.filter((s) => s.id !== id));
  }

  // VIP and Special guest are upgrades on an accepted car. A car can be one or the other, not both.
  async function setTier(sub: Sub, want: "vip" | "guest") {
    const name = sub.owner_name || "this car";
    const has = want === "vip" ? vip.has(sub.id) : guest.has(sub.id);
    const base = sub.featured ? "red Featured" : "yellow Main showcase";
    const msg = has
      ? `Remove ${want === "vip" ? "VIP" : "Special guest"} from ${name}? Their pass goes back to ${base} and they get emailed the new pass.`
      : want === "vip"
        ? `Make ${name} VIP? Their pass turns blue (free hoodie, best parking) and they get emailed the VIP pass.`
        : `Make ${name} a Special guest? Their pass turns green and they get emailed the special guest pass.`;
    if (!confirm(msg)) return;
    setVipBusy(sub.id);
    await syncPass(sub.id, has ? "none" : want);
    setVipBusy(null);
  }

  function setShowcase(sub: Sub) {
    if (!sub.featured) return;
    return update(sub.id, { featured: false }, "main showcase");
  }

  const wantsFeatured = (s: Sub) => s.requested_tier === "featured";
  const isAcceptedShowcase = (s: Sub) => s.status === "accepted" && !s.featured;
  const isAcceptedFeatured = (s: Sub) => s.status === "accepted" && !!s.featured;
  // Started checkout for Featured / VIP but never paid: kept out of the lists unless you open "Didn't pay"
  const unpaid = (s: Sub) => pays[s.id]?.status === "unpaid";
  const VIEWS_BASE: Record<View, (s: Sub) => boolean> = {
    all: () => true,
    unpaid,
    // Pending = not reviewed yet, split by what the owner asked for. Once accepted they move to the Accepted filters.
    wantShowcase: (s) => s.status === "pending" && !wantsFeatured(s),
    wantFeatured: (s) => s.status === "pending" && wantsFeatured(s),
    acceptedShowcase: isAcceptedShowcase,
    acceptedFeatured: isAcceptedFeatured,
    // Asked for VIP and not made VIP yet
    wantVip: (s) => s.status !== "declined" && wantsVipIds.has(s.id) && !vip.has(s.id),
    vip: (s) => s.status === "accepted" && vip.has(s.id),
    guest: (s) => s.status === "accepted" && guest.has(s.id),
  };
  const VIEWS = Object.fromEntries(
    // All cars shows every car (an unpaid one keeps its DIDN'T PAY tag). The other filters leave unpaid cars out.
    Object.entries(VIEWS_BASE).map(([k, f]) => [k, k === "unpaid" || k === "all" ? f : (s: Sub) => !unpaid(s) && f(s)])
  ) as Record<View, (s: Sub) => boolean>;
  const inView = (s: Sub) => VIEWS[view](s);
  // Filter counts follow the event that's open (or every event if none is)
  const countBase = openEventId ? submissions.filter((s) => s.event_id === openEventId) : submissions;

  function renderCar(sub: Sub, showEvent?: string) {
    return (
    <div
      key={sub.id}
      className={`flex flex-col md:flex-row gap-4 border p-4 ${sub.featured || isAcceptedShowcase(sub) || vip.has(sub.id) || guest.has(sub.id) ? "" : "hairline"}`}
      style={guest.has(sub.id) ? { borderColor: GREEN } : vip.has(sub.id) ? { borderColor: BLUE } : sub.featured ? { borderColor: RED } : isAcceptedShowcase(sub) ? { borderColor: YELLOW } : undefined}
    >
      {sub.photo_url && (
        <div className="relative w-full md:w-32 h-32 shrink-0 bg-panel">
          <Image
            src={sub.photo_url}
            alt=""
            fill
            className="object-cover"
            unoptimized
          />
        </div>
      )}
      <div className="flex-1 min-w-0">
        {showEvent && (
          <p className="font-mono text-[11px] text-dim mb-1">{showEvent.toUpperCase()}</p>
        )}
        <p className="flex flex-wrap items-center gap-2">
          {sub.vehicle_year} {sub.vehicle_make}{" "}
          {sub.vehicle_model}
          {sub.featured && sub.status !== "pending" && (
            <span className="font-mono text-[10px] tracking-wide px-1.5 py-0.5 text-white" style={{ background: RED }}>
              ★ FEATURED
            </span>
          )}
          {vip.has(sub.id) && (
            <span className="font-mono text-[10px] tracking-wide px-1.5 py-0.5 text-white" style={{ background: BLUE }}>
              VIP
            </span>
          )}
          {wantsVipIds.has(sub.id) && !vip.has(sub.id) && sub.status !== "declined" && (
            <span className="font-mono text-[10px] tracking-wide px-1.5 py-0.5 border" style={{ borderColor: BLUE, color: BLUE }}>
              WANTS VIP · $100
            </span>
          )}
          {guest.has(sub.id) && (
            <span className="font-mono text-[10px] tracking-wide px-1.5 py-0.5 text-black" style={{ background: GREEN }}>
              SPECIAL GUEST
            </span>
          )}
          {pays[sub.id] && (
            <span
              className={`font-mono text-[10px] tracking-wide px-1.5 py-0.5 ${pays[sub.id].status === "paid" ? "bg-bone text-ink" : "border hairline text-dim"}`}
              title="Paid on the tickets site through Square"
            >
              {pays[sub.id].status === "paid" ? `PAID ${money(pays[sub.id].cents)}` : pays[sub.id].status === "refunded" ? `REFUNDED ${money(pays[sub.id].cents)}` : "DIDN'T PAY"}
            </span>
          )}
          {isAcceptedShowcase(sub) && (
            <span className="font-mono text-[10px] tracking-wide px-1.5 py-0.5 text-black" style={{ background: YELLOW }}>
              MAIN SHOWCASE
            </span>
          )}
          {sub.status === "pending" && (
            <span
              className="font-mono text-[10px] tracking-wide border px-1.5 py-0.5"
              style={wantsFeatured(sub) ? { borderColor: RED, color: RED } : { borderColor: YELLOW, color: YELLOW }}
            >
              {wantsFeatured(sub) ? "PENDING FEATURED · $25" : "PENDING MAIN SHOWCASE"}
            </span>
          )}
        </p>
        <p className="font-mono text-xs text-dim">
          {sub.owner_name} · {sub.email}
          {sub.phone ? ` · ${sub.phone}` : ""}
          {sub.instagram ? ` · @${sub.instagram.replace("@", "")}` : ""}
        </p>
        {sub.license_plate && (
          <p className="font-mono text-xs text-dim mt-1">
            Plate: <span className="text-bone tracking-wider">{sub.license_plate}</span>
          </p>
        )}
        {sub.vehicle_notes && (
          <p className="mt-2 text-sm text-dim">
            {sub.vehicle_notes}
          </p>
        )}
        <p className="mt-2 font-mono text-[11px] text-dim">
          Status: <span className="text-bone">{STATUS_LABEL[sub.status]}</span>
          {sub.status === "accepted" && (
            <>
              {" · "}Pass:{" "}
              <span className="text-bone">
                {passNote[sub.id] ?? (sub.pass_registration_id ? (vip.has(sub.id) ? "Blue VIP pass sent" : guest.has(sub.id) ? "Green special guest pass sent" : sub.featured ? "Red pass sent" : "Yellow pass sent") : "Not sent")}
              </span>
              {!passNote[sub.id] && !sub.pass_registration_id && (
                <button onClick={() => syncPass(sub.id)} className="ml-2 underline hover:text-bone">
                  Send pass
                </button>
              )}
            </>
          )}
        </p>
      </div>
      <div className="flex md:flex-col gap-2 shrink-0 flex-wrap">
        <button
          onClick={() => updateStatus(sub.id, "accepted")}
          disabled={sub.status === "accepted"}
          className="font-mono text-xs px-3 py-2 border hairline hover:bg-bone hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-dim"
        >
          Accept
        </button>
        <button
          onClick={() => updateStatus(sub.id, "declined")}
          disabled={sub.status === "declined"}
          className="font-mono text-xs px-3 py-2 border hairline text-dim hover:text-bone disabled:opacity-40"
        >
          Decline
        </button>
        {pays[sub.id]?.status === "paid" && (
          <button
            onClick={() => refund(sub)}
            disabled={payBusy === sub.id}
            className="font-mono text-xs px-3 py-2 border hairline text-dim hover:text-bone disabled:opacity-40"
          >
            {payBusy === sub.id ? "Refunding…" : `Refund ${money(pays[sub.id].cents)}`}
          </button>
        )}
        <button
          onClick={() => setShowcase(sub)}
          disabled={sub.status === "declined"}
          aria-pressed={!sub.featured}
          title={sub.status === "declined" ? "Declined cars can't get a spot" : "Yellow pass. Accept to email it."}
          className={`font-mono text-xs px-3 py-2 border disabled:opacity-40 ${!sub.featured ? "" : "hairline text-dim hover:text-bone"}`}
          style={!sub.featured && sub.status !== "declined" ? { background: YELLOW, borderColor: YELLOW, color: "#000" } : undefined}
        >
          Main showcase
        </button>
        <button
          onClick={() => toggleFeatured(sub)}
          disabled={sub.status === "declined"}
          aria-pressed={!!sub.featured}
          title={sub.status === "declined" ? "Declined cars can't be featured" : "Red pass. Accept to email it."}
          className={`font-mono text-xs px-3 py-2 border disabled:opacity-40 ${sub.featured ? "" : "hairline text-dim hover:text-bone"}`}
          style={sub.featured ? { background: RED, borderColor: RED, color: "#fff" } : undefined}
        >
          {sub.featured ? "★ Featured" : "☆ Featured"}
        </button>
        <button
          onClick={() => setTier(sub, "vip")}
          disabled={sub.status !== "accepted" || vipBusy === sub.id}
          aria-pressed={vip.has(sub.id)}
          title={sub.status !== "accepted" ? "Accept the car first, then make it VIP" : "Blue VIP pass: free hoodie and best parking. Emails the owner."}
          className={`font-mono text-xs px-3 py-2 border disabled:opacity-40 ${vip.has(sub.id) ? "" : "hairline text-dim hover:text-bone"}`}
          style={vip.has(sub.id) ? { background: BLUE, borderColor: BLUE, color: "#fff" } : undefined}
        >
          {vipBusy === sub.id ? "Saving…" : vip.has(sub.id) ? "◆ VIP" : "◇ VIP"}
        </button>
        <button
          onClick={() => setTier(sub, "guest")}
          disabled={sub.status !== "accepted" || vipBusy === sub.id}
          aria-pressed={guest.has(sub.id)}
          title={sub.status !== "accepted" ? "Accept the car first, then make it a Special guest" : "Green special guest pass. Emails the owner."}
          className={`font-mono text-xs px-3 py-2 border disabled:opacity-40 ${guest.has(sub.id) ? "" : "hairline text-dim hover:text-bone"}`}
          style={guest.has(sub.id) ? { background: GREEN, borderColor: GREEN, color: "#000" } : undefined}
        >
          {vipBusy === sub.id ? "Saving…" : guest.has(sub.id) ? "● Special guest" : "○ Special guest"}
        </button>
        <button
          onClick={() => handleDelete(sub.id)}
          className="font-mono text-xs px-3 py-2 border hairline text-dim hover:text-bone"
        >
          Delete
        </button>
      </div>
    </div>
    );
  }

  const eventsWithCounts = events.map((event) => {
    const all = submissions.filter((s) => s.event_id === event.id);
    // Keep newest first; featured cars stay where they are
    const shown = all.filter(inView);
    return { event, all, shown };
  });

  const eventTitle = (id: string) => events.find((e) => e.id === id)?.title ?? "Unknown event";
  // Search every car. Spaces and dashes are ignored, so "ABC 123" finds ABC-123.
  const squash = (t: string) => t.toLowerCase().split(" ").join("").split("-").join("");
  const q = query.trim().toLowerCase();
  const results = q
    ? submissions.filter((s) => {
        if (!inView(s)) return false;
        if (searchEvent !== "all" && s.event_id !== searchEvent) return false;
        const hay = [
          s.owner_name,
          s.email,
          s.phone,
          s.instagram,
          s.vehicle_year,
          s.vehicle_make,
          s.vehicle_model,
          s.license_plate,
          eventTitle(s.event_id),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(q) || squash(hay).includes(squash(q));
      })
    : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl tracking-tightest">
            Vehicle submissions
          </h1>
          <p className="text-dim mt-1 max-w-lg">
            Submissions are grouped by event. Pick Main showcase (yellow pass) or
            Featured (red pass, $25), then hit Accept to email the owner their pass. After accepting, VIP
            turns the pass blue (free hoodie, best parking) and Special guest turns it green.
          </p>
        </div>
        <div className="flex border hairline flex-wrap">
          {([
            ["all", "All cars", null],
            ["wantShowcase", "Pending main showcase", YELLOW],
            ["wantFeatured", "Pending featured", RED],
            ["wantVip", "Wants VIP", BLUE],
            ["acceptedShowcase", "Accepted main showcase", YELLOW],
            ["acceptedFeatured", "Accepted featured", RED],
            ["vip", "VIP", BLUE],
            ["guest", "Special guests", GREEN],
            ["unpaid", "Didn't pay", null],
          ] as [View, string, string | null][]).map(([v, text, color]) => (
            <button
              key={v}
              onClick={() => setView(view === v ? "all" : v)}
              aria-pressed={view === v}
              className={`flex items-center gap-2 font-mono text-xs px-3 py-2 ${view === v ? (color ? "" : "bg-bone text-ink") : "text-dim hover:text-bone"}`}
              style={view === v && color ? { background: color, color: color === YELLOW ? "#000" : "#fff" } : undefined}
            >
              {color && view !== v && <span aria-hidden className="inline-block h-2 w-2" style={{ background: color }} />}
              {text}
              <span className="opacity-70">{countBase.filter(VIEWS[v]).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={searchEvent}
            onChange={(e) => setSearchEvent(e.target.value)}
            aria-label="Which event to search"
            className="bg-ink border hairline px-3 py-3 font-mono text-sm text-bone focus:outline-none focus:border-bone"
          >
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
            <option value="all">All events</option>
          </select>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search cars: plate, owner, make, model, email, Instagram"
            aria-label="Search cars"
            className="flex-1 bg-transparent border hairline px-4 py-3 font-mono text-sm text-bone placeholder:text-dim focus:outline-none focus:border-bone"
          />
        </div>
        {q && (
          <p className="font-mono text-xs text-dim">
            {results.length} car{results.length !== 1 ? "s" : ""} found {searchEvent === "all" ? "across all events" : `in ${eventTitle(searchEvent)}`} ·{" "}
            <button onClick={() => setQuery("")} className="underline hover:text-bone">Clear search</button>
          </p>
        )}
      </div>

      {q ? (
        <div className="flex flex-col gap-3">
          {results.length === 0 ? (
            <p className="border hairline p-6 font-mono text-xs text-dim">No cars match “{query}”.</p>
          ) : (
            results.map((sub) => renderCar(sub, searchEvent === "all" ? eventTitle(sub.event_id) : undefined))
          )}
        </div>
      ) : eventsWithCounts.length === 0 ? (
        <p className="font-mono text-sm text-dim">
          No events yet — add one on the Events tab first.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {eventsWithCounts.map(({ event, all, shown }) => {
            const isOpen = openEventId === event.id;
            // Counts match the filter buttons: unpaid cars are counted on their own
            const paidOk = all.filter((s) => !unpaid(s));
            const unpaidCount = all.length - paidOk.length;
            const pendingCount = paidOk.filter((s) => s.status === "pending").length;
            const featuredCount = paidOk.filter(isAcceptedFeatured).length;
            const showcaseCount = paidOk.filter(isAcceptedShowcase).length;
            const requestCount = paidOk.filter((s) => wantsFeatured(s) && s.status === "pending").length;
            return (
              <div key={event.id} className="border hairline">
                <button
                  onClick={() => setOpenEventId(isOpen ? null : event.id)}
                  className="w-full flex items-center justify-between p-4 text-left"
                >
                  <div>
                    <p>{event.title}</p>
                    <p className="font-mono text-xs text-dim">
                      {event.event_date} · {all.length} submission
                      {all.length !== 1 ? "s" : ""}
                      {pendingCount > 0 ? ` · ${pendingCount} pending` : ""}
                      {showcaseCount > 0 ? ` · ${showcaseCount} main showcase` : ""}
                      {featuredCount > 0 ? ` · ${featuredCount} featured` : ""}
                      {requestCount > 0 ? ` · ${requestCount} pending want featured` : ""}
                      {unpaidCount > 0 ? ` · ${unpaidCount} didn't pay` : ""}
                      {closed.has(event.id) ? " · CLOSED" : ""}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-dim">
                    {isOpen ? "Hide" : "View"}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t hairline p-4 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 border hairline px-4 py-3">
                      <p className="font-mono text-xs text-dim">
                        Car submissions:{" "}
                        <span className="text-bone">{closed.has(event.id) ? "CLOSED (full)" : "OPEN"}</span>
                        {closed.has(event.id) ? " · the car form says spots are full" : " · people can submit cars"}
                      </p>
                      <button
                        onClick={() => toggleClosed(event.id, event.title)}
                        disabled={closing === event.id}
                        className={`font-mono text-xs px-3 py-2 border disabled:opacity-50 ${closed.has(event.id) ? "bg-bone text-ink border-bone" : "hairline text-dim hover:text-bone"}`}
                      >
                        {closing === event.id ? "Saving…" : closed.has(event.id) ? "Reopen submissions" : "Close submissions"}
                      </button>
                    </div>
                    {shown.length === 0 ? (
                      <p className="font-mono text-xs text-dim">
                        {view === "all" ? "No submissions for this event yet." : "No cars match this filter for this event."}
                      </p>
                    ) : (
                      shown.map((sub) => renderCar(sub))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
