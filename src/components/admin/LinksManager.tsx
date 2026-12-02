"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DragList } from "@/components/admin/DragList";
import type { SiteLink } from "@/lib/types";

export default function LinksManager({
  initialLinks,
}: {
  initialLinks: SiteLink[];
}) {
  const [links, setLinks] = useState<SiteLink[]>(
    [...initialLinks].sort((a, b) => a.sort_order - b.sort_order)
  );
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  async function handleAdd() {
    if (!label || !url) return;
    setError(null);
    const { data, error: saveError } = await supabase
      .from("links")
      .insert({ label, url, sort_order: links.length })
      .select()
      .single();
    if (saveError || !data) {
      setError(saveError?.message || "Save failed. Please try again.");
      return;
    }
    setLinks([...links, data as SiteLink]);
    setLabel("");
    setUrl("");
  }

  async function handleUpdate(id: string, patch: Partial<SiteLink>) {
    setError(null);
    const { data, error: saveError } = await supabase
      .from("links")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (saveError || !data) {
      setError(saveError?.message || "Save failed. Please try again.");
      return;
    }
    setLinks(links.map((l) => (l.id === id ? (data as SiteLink) : l)));
    setEditingId(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this link?")) return;
    const { error: deleteError } = await supabase
      .from("links")
      .delete()
      .eq("id", id);
    if (deleteError) {
      alert(`Couldn't delete this link: ${deleteError.message}`);
      return;
    }
    setLinks(links.filter((l) => l.id !== id));
  }

  async function handleReorder(newOrder: SiteLink[]) {
    setLinks(newOrder);
    const results = await Promise.all(
      newOrder.map((link, index) =>
        supabase.from("links").update({ sort_order: index }).eq("id", link.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      alert(`Reorder didn't fully save: ${failed.error.message}`);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl tracking-tightest">Footer links</h1>
      <p className="text-dim max-w-lg">
        These appear in the site footer, alongside any pages you've marked
        "Show in footer" on the Pages tab.
      </p>

      <div className="border hairline p-6 flex flex-col gap-4">
        {error && <p className="text-sm text-bone">{error}</p>}
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
        <label className="flex-1 flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Label</span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Instagram"
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>
        <label className="flex-1 flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">URL</span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://instagram.com/theinvtl"
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>
        <button
          onClick={handleAdd}
          className="border hairline px-6 py-3 font-mono text-xs hover:bg-bone hover:text-ink transition-colors"
        >
          Add link
        </button>
        </div>
      </div>

      <DragList
        items={links}
        onReorder={handleReorder}
        renderItem={(link, handle) => (
          <div className="flex items-center gap-4 border hairline p-4">
            <button
              {...handle.attributes}
              {...handle.listeners}
              className="font-mono text-dim cursor-grab active:cursor-grabbing shrink-0"
              aria-label="Drag to reorder"
            >
              ⠿
            </button>
            {editingId === link.id ? (
              <InlineEditRow
                link={link}
                onSave={(patch) => handleUpdate(link.id, patch)}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <>
                <div className="flex-1 min-w-0">
                  <p>{link.label}</p>
                  <p className="font-mono text-xs text-dim truncate">{link.url}</p>
                </div>
                <button
                  onClick={() => setEditingId(link.id)}
                  className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(link.id)}
                  className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline"
                >
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      />
    </div>
  );
}

function InlineEditRow({
  link,
  onSave,
  onCancel,
}: {
  link: SiteLink;
  onSave: (patch: Partial<SiteLink>) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState(link.label);
  const [url, setUrl] = useState(link.url);

  return (
    <div className="flex-1 flex flex-col md:flex-row gap-3">
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        className="flex-1 bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
      />
      <input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className="flex-1 bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
      />
      <div className="flex gap-2">
        <button
          onClick={() => onSave({ label, url })}
          className="font-mono text-xs px-3 py-2 border hairline hover:bg-bone hover:text-ink"
        >
          Save
        </button>
        <button
          onClick={onCancel}
          className="font-mono text-xs px-3 py-2 border hairline text-dim"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
