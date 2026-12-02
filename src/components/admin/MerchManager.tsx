"use client";

// Pitlane → Merch. Add, edit, hide/show, reorder and delete merch shown on the homepage.
import { useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";

export type Item = {
  id: string;
  name: string;
  price: number | null;
  description: string | null;
  image_url: string | null;
  event_id: string | null;
  is_published: boolean;
  sort_order: number;
};
export type Ev = { id: string; title: string; event_date: string };
type Draft = { name: string; price: string; description: string; event_id: string; image_url: string | null };

const empty: Draft = { name: "", price: "", description: "", event_id: "", image_url: null };
const input = "bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone text-bone w-full";

export default function MerchManager({ initialItems, events }: { initialItems: Item[]; events: Ev[] }) {
  const supabase = createClient();
  const [items, setItems] = useState(initialItems);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(empty);
  const [busy, setBusy] = useState(false);

  const evTitle = (id: string | null) => events.find((e) => e.id === id)?.title ?? "Any show";

  function startNew() {
    const next = events.find((e) => e.event_date >= new Date().toISOString().slice(0, 10));
    setDraft({ ...empty, event_id: next?.id ?? "" });
    setEditing("new");
    setMsg(null);
  }

  function startEdit(it: Item) {
    setDraft({
      name: it.name,
      price: it.price === null ? "" : String(it.price),
      description: it.description ?? "",
      event_id: it.event_id ?? "",
      image_url: it.image_url,
    });
    setEditing(it.id);
    setMsg(null);
  }

  async function upload(file: File) {
    setBusy(true);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `merch/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("site-media").upload(path, file);
    setBusy(false);
    if (error) return setMsg({ ok: false, text: `Photo didn't upload: ${error.message}` });
    const { data } = supabase.storage.from("site-media").getPublicUrl(path);
    setDraft((d) => ({ ...d, image_url: data.publicUrl }));
  }

  async function save() {
    if (!draft.name.trim()) return setMsg({ ok: false, text: "Give the item a name." });
    const price = draft.price.trim() === "" ? null : Number(draft.price.replace(/[$,]/g, ""));
    if (price !== null && (Number.isNaN(price) || price < 0)) return setMsg({ ok: false, text: "Price should be a number, like 35 or 35.00." });

    const row = {
      name: draft.name.trim(),
      price,
      description: draft.description.trim() || null,
      event_id: draft.event_id || null,
      image_url: draft.image_url,
    };
    setBusy(true);
    if (editing === "new") {
      const sort_order = items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 0;
      const { data, error } = await supabase.from("merch_items").insert({ ...row, sort_order }).select().single();
      setBusy(false);
      if (error || !data) return setMsg({ ok: false, text: `Couldn't add item: ${error?.message ?? "try again."}` });
      setItems([...items, data as Item]);
      setMsg({ ok: true, text: `${row.name} added.` });
    } else if (editing) {
      const { data, error } = await supabase.from("merch_items").update(row).eq("id", editing).select().single();
      setBusy(false);
      if (error || !data) return setMsg({ ok: false, text: `Couldn't save: ${error?.message ?? "try again."}` });
      setItems(items.map((i) => (i.id === editing ? (data as Item) : i)));
      setMsg({ ok: true, text: `${row.name} saved.` });
    }
    setEditing(null);
  }

  async function togglePublished(it: Item) {
    const { data, error } = await supabase
      .from("merch_items")
      .update({ is_published: !it.is_published })
      .eq("id", it.id)
      .select()
      .single();
    if (error || !data) return setMsg({ ok: false, text: `Couldn't update: ${error?.message ?? "try again."}` });
    setItems(items.map((i) => (i.id === it.id ? (data as Item) : i)));
    setMsg({ ok: true, text: `${it.name} is now ${!it.is_published ? "showing" : "hidden"} on the homepage.` });
  }

  async function remove(it: Item) {
    if (!confirm(`Delete ${it.name}?`)) return;
    const { error } = await supabase.from("merch_items").delete().eq("id", it.id);
    if (error) return setMsg({ ok: false, text: `Couldn't delete: ${error.message}` });
    setItems(items.filter((i) => i.id !== it.id));
    setMsg({ ok: true, text: `${it.name} deleted.` });
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[index], next[j]] = [next[j], next[index]];
    const ordered = next.map((it, k) => ({ ...it, sort_order: k }));
    setItems(ordered);
    const results = await Promise.all(
      [ordered[index], ordered[j]].map((it) =>
        supabase.from("merch_items").update({ sort_order: it.sort_order }).eq("id", it.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) setMsg({ ok: false, text: `Couldn't save the new order: ${failed.error.message}` });
  }

  const form = (
    <div className="border hairline p-5 flex flex-col gap-5">
      <p className="font-mono text-xs text-dim">{editing === "new" ? "NEW ITEM" : "EDIT ITEM"}</p>
      <div className="flex flex-col md:flex-row gap-5">
        <div className="flex flex-col gap-2 md:w-40 shrink-0">
          <div className="relative aspect-square bg-panel border hairline overflow-hidden">
            {draft.image_url ? (
              <Image src={draft.image_url} alt="" fill className="object-cover" unoptimized />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center font-mono text-[11px] text-dim">No photo</div>
            )}
          </div>
          <label className="cursor-pointer border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone text-center">
            {busy ? "Uploading..." : draft.image_url ? "Replace photo" : "Upload photo"}
            <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
        </div>
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-dim">Name</span>
            <input className={input} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="INVTL Heavyweight Tee" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-mono text-xs text-dim">Price (optional)</span>
              <input className={input} inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="35" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-xs text-dim">Sold at</span>
              <select className={`${input} bg-ink`} value={draft.event_id} onChange={(e) => setDraft({ ...draft, event_id: e.target.value })}>
                <option value="">Any show</option>
                {events.map((e) => (
                  <option key={e.id} value={e.id}>{e.title} — {e.event_date}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-xs text-dim">Short description (optional)</span>
            <input className={input} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Black, oversized fit. S–XXL." />
          </label>
        </div>
      </div>
      <div className="flex gap-2">
        <button onClick={save} disabled={busy} className="bg-bone text-ink px-4 py-2 font-mono text-xs disabled:opacity-50">Save</button>
        <button onClick={() => setEditing(null)} className="border hairline px-4 py-2 font-mono text-xs text-dim hover:text-bone">Cancel</button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl tracking-tightest">Merch</h1>
          <p className="text-dim mt-1 max-w-lg">
            Items here show in the Merch drop section on the homepage. Hidden items stay saved but don&apos;t show.
          </p>
        </div>
        {editing === null && (
          <button onClick={startNew} className="bg-bone text-ink px-4 py-2 font-mono text-xs">+ Add item</button>
        )}
      </div>

      {msg && (
        <div role="status" className={`flex justify-between gap-3 border px-4 py-3 font-mono text-xs ${msg.ok ? "hairline" : "border-bone bg-bone text-ink"}`}>
          <span>{msg.ok ? "DONE — " : "ERROR — "}{msg.text}</span>
          <button onClick={() => setMsg(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      {editing === "new" && form}

      {items.length === 0 && editing === null && (
        <p className="border hairline p-8 text-dim">No merch yet. Click “Add item” to add the first one. The homepage section stays hidden until there&apos;s at least one item showing.</p>
      )}

      <ul className="flex flex-col gap-3">
        {items.map((it, i) =>
          editing === it.id ? (
            <li key={it.id}>{form}</li>
          ) : (
            <li key={it.id} className={`border hairline p-4 flex flex-col sm:flex-row gap-4 ${it.is_published ? "" : "opacity-60"}`}>
              <div className="relative w-20 h-20 shrink-0 bg-panel">
                {it.image_url && <Image src={it.image_url} alt="" fill className="object-cover" unoptimized />}
              </div>
              <div className="flex-1 min-w-0">
                <p>
                  {it.name}
                  {it.price !== null && <span className="font-mono text-sm text-dim"> · ${Number(it.price)}</span>}
                </p>
                <p className="font-mono text-xs text-dim mt-1">
                  {evTitle(it.event_id)} · {it.is_published ? "Showing" : "Hidden"}
                </p>
                {it.description && <p className="text-sm text-dim mt-1">{it.description}</p>}
              </div>
              <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                <div className="flex gap-2">
                  <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone disabled:opacity-30">↑</button>
                  <button onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move down" className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone disabled:opacity-30">↓</button>
                </div>
                <button onClick={() => startEdit(it)} className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone">Edit</button>
                <button onClick={() => togglePublished(it)} className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone">{it.is_published ? "Hide" : "Show"}</button>
                <button onClick={() => remove(it)} className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone">Delete</button>
              </div>
            </li>
          )
        )}
      </ul>
    </div>
  );
}
