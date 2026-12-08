"use client";

import { useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { DragList } from "@/components/admin/DragList";
import ImageUpload from "@/components/admin/ImageUpload";
import InstagramPicker from "@/components/admin/InstagramPicker";
import type { GalleryItem } from "@/lib/types";

export default function GalleryManager({
  initialItems,
}: {
  initialItems: GalleryItem[];
}) {
  const [items, setItems] = useState<GalleryItem[]>(
    [...initialItems].sort((a, b) => a.sort_order - b.sort_order)
  );
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  async function handleAdd() {
    if (!pendingUrl) return;
    setAdding(true);
    setError(null);
    const { data, error: saveError } = await supabase
      .from("gallery_items")
      .insert({
        image_url: pendingUrl,
        caption: caption || null,
        source_url: sourceUrl || null,
        sort_order: items.length,
      })
      .select()
      .single();
    setAdding(false);
    if (saveError || !data) {
      setError(saveError?.message || "Save failed. Please try again.");
      return;
    }
    setItems([...items, data as GalleryItem]);
    setPendingUrl(null);
    setCaption("");
    setSourceUrl("");
  }

  // Add or change the Instagram post link on a photo that's already up
  const [linkDraft, setLinkDraft] = useState<Record<string, string>>({});
  const [linkNote, setLinkNote] = useState<Record<string, string>>({});
  async function saveLink(item: GalleryItem) {
    const raw = (linkDraft[item.id] ?? item.source_url ?? "").trim();
    if (raw && !/^https?:\/\//i.test(raw)) {
      setLinkNote((n) => ({ ...n, [item.id]: "Paste the full link, starting with https://" }));
      return;
    }
    setLinkNote((n) => ({ ...n, [item.id]: "Saving…" }));
    const { error: saveError } = await supabase
      .from("gallery_items")
      .update({ source_url: raw || null })
      .eq("id", item.id);
    if (saveError) {
      setLinkNote((n) => ({ ...n, [item.id]: `Couldn't save: ${saveError.message}` }));
      return;
    }
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, source_url: raw || null } : i)));
    setLinkNote((n) => ({ ...n, [item.id]: raw ? "Link saved" : "Link removed" }));
  }

  // Swap a tile's photo for one from its Instagram post
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  async function applyPostPhoto(item: GalleryItem, imageUrl: string) {
    const { error: saveError } = await supabase.from("gallery_items").update({ image_url: imageUrl }).eq("id", item.id);
    if (saveError) {
      setLinkNote((n) => ({ ...n, [item.id]: `Couldn't change the photo: ${saveError.message}` }));
      return;
    }
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, image_url: imageUrl } : i)));
    setLinkNote((n) => ({ ...n, [item.id]: "Photo changed" }));
    setPickerFor(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this image?")) return;
    const { error: deleteError } = await supabase
      .from("gallery_items")
      .delete()
      .eq("id", id);
    if (deleteError) {
      alert(`Couldn't remove this image: ${deleteError.message}`);
      return;
    }
    setItems(items.filter((i) => i.id !== id));
  }

  async function handleReorder(newOrder: GalleryItem[]) {
    setItems(newOrder);
    const results = await Promise.all(
      newOrder.map((item, index) =>
        supabase.from("gallery_items").update({ sort_order: index }).eq("id", item.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      alert(`Reorder didn't fully save: ${failed.error.message}`);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl tracking-tightest">Gallery</h1>

      <div className="border hairline p-6 flex flex-col gap-4">
        <p className="font-mono text-xs text-dim">Add image</p>
        <input
          placeholder="Instagram post link (optional)"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
        />
        {/* With a post link, pick the cover or any carousel photo. Or upload your own below. */}
        {/instagram\.com\//i.test(sourceUrl) && (
          <InstagramPicker url={sourceUrl} onPicked={setPendingUrl} />
        )}
        <ImageUpload folder="gallery" currentUrl={pendingUrl} onUploaded={setPendingUrl} />
        <input
          placeholder="Caption (optional)"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
        />
        <button
          onClick={handleAdd}
          disabled={!pendingUrl || adding}
          className="self-start border hairline px-6 py-3 font-mono text-xs hover:bg-bone hover:text-ink transition-colors disabled:opacity-50"
        >
          {adding ? "Adding..." : "Add to gallery"}
        </button>
        {error && <p className="text-sm text-bone">{error}</p>}
      </div>

      <p className="font-mono text-xs text-dim">Drag to reorder.</p>

      <DragList
        items={items}
        onReorder={handleReorder}
        renderItem={(item, handle) => (
          <div className="flex items-center gap-4 border hairline p-4">
            <button
              {...handle.attributes}
              {...handle.listeners}
              className="font-mono text-dim cursor-grab active:cursor-grabbing shrink-0"
              aria-label="Drag to reorder"
            >
              ⠿
            </button>
            <div className="relative w-16 h-16 shrink-0 bg-panel">
              <Image src={item.image_url} alt="" fill className="object-cover" unoptimized />
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <p className="truncate">{item.caption || "Untitled"}</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={linkDraft[item.id] ?? item.source_url ?? ""}
                  onChange={(e) => setLinkDraft((d) => ({ ...d, [item.id]: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && saveLink(item)}
                  placeholder="Instagram post link"
                  className="flex-1 min-w-[200px] bg-transparent border hairline px-2 py-1.5 font-mono text-xs"
                />
                <button
                  onClick={() => saveLink(item)}
                  className="font-mono text-xs text-dim hover:text-bone px-3 py-1.5 border hairline"
                >
                  Save link
                </button>
                {item.source_url && /instagram\.com\//i.test(item.source_url) && (
                  <button
                    onClick={() => setPickerFor(pickerFor === item.id ? null : item.id)}
                    className="font-mono text-xs text-dim hover:text-bone px-3 py-1.5 border hairline"
                  >
                    {pickerFor === item.id ? "Cancel" : "Pick photo from post"}
                  </button>
                )}
                {item.source_url && (
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-dim hover:text-bone"
                  >
                    Open ↗
                  </a>
                )}
              </div>
              {linkNote[item.id] && <p className="font-mono text-[11px] text-dim">{linkNote[item.id]}</p>}
              {pickerFor === item.id && item.source_url && (
                <InstagramPicker url={item.source_url} autoLoad label="Load photos again" onPicked={(u) => applyPostPhoto(item, u)} />
              )}
            </div>
            <button
              onClick={() => handleDelete(item.id)}
              className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline"
            >
              Delete
            </button>
          </div>
        )}
      />
    </div>
  );
}
