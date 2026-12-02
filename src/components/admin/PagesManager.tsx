"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DragList } from "@/components/admin/DragList";
import DevicePreview from "@/components/admin/DevicePreview";
import type { Page } from "@/lib/types";

type Draft = Omit<Page, "id" | "created_at" | "sort_order"> & {
  id?: string;
};

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const emptyDraft: Draft = {
  slug: "",
  title: "",
  content: "",
  seo_title: "",
  seo_description: "",
  show_in_header: false,
  show_in_footer: false,
  is_published: true,
};

export default function PagesManager({
  initialPages,
}: {
  initialPages: Page[];
}) {
  const [pages, setPages] = useState<Page[]>(
    [...initialPages].sort((a, b) => a.sort_order - b.sort_order)
  );
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  function startNew() {
    setDraft(emptyDraft);
    setSlugTouched(false);
    setEditingId("new");
    setError(null);
  }

  function startEdit(page: Page) {
    setDraft({ ...page });
    setSlugTouched(true);
    setEditingId(page.id);
    setError(null);
  }

  function setTitle(title: string) {
    setDraft((d) => ({
      ...d,
      title,
      slug: slugTouched ? d.slug : slugify(title),
    }));
  }

  async function handleSave() {
    if (!draft.title || !draft.slug) {
      setError("Title and URL slug are required.");
      return;
    }
    setSaving(true);
    setError(null);

    if (editingId === "new") {
      const { data, error: insertError } = await supabase
        .from("pages")
        .insert({ ...draft, sort_order: pages.length })
        .select()
        .single();
      if (insertError) {
        setError(
          insertError.message.includes("duplicate")
            ? "That URL slug is already taken by another page."
            : insertError.message
        );
        setSaving(false);
        return;
      }
      setPages([...pages, data as Page]);
    } else if (editingId) {
      const { data, error: updateError } = await supabase
        .from("pages")
        .update({ ...draft })
        .eq("id", editingId)
        .select()
        .single();
      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }
      setPages(pages.map((p) => (p.id === editingId ? (data as Page) : p)));
    }

    setSaving(false);
    setEditingId(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this page? This can't be undone.")) return;
    const { error: deleteError } = await supabase
      .from("pages")
      .delete()
      .eq("id", id);
    if (deleteError) {
      alert(`Couldn't delete this page: ${deleteError.message}`);
      return;
    }
    setPages(pages.filter((p) => p.id !== id));
  }

  async function handleReorder(newOrder: Page[]) {
    setPages(newOrder);
    const results = await Promise.all(
      newOrder.map((page, index) =>
        supabase.from("pages").update({ sort_order: index }).eq("id", page.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      alert(`Reorder didn't fully save: ${failed.error.message}`);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl tracking-tightest">Pages</h1>
          <p className="text-dim mt-1 max-w-lg">
            Create pages beyond the built-in ones, and choose where each shows
            up — header nav, footer, both, or neither (unlisted, reachable
            only by direct link).
          </p>
        </div>
        {editingId === null && (
          <button
            onClick={startNew}
            className="border hairline px-4 py-2 font-mono text-xs hover:bg-bone hover:text-ink transition-colors shrink-0"
          >
            + Add page
          </button>
        )}
      </div>

      {editingId !== null && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_460px] gap-8 items-start">
          <div className="border hairline p-6 flex flex-col gap-5">
            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs text-dim">Page title</span>
              <input
                value={draft.title}
                onChange={(e) => setTitle(e.target.value)}
                className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs text-dim">
                URL — yoursite.com/{draft.slug || "..."}
              </span>
              <input
                value={draft.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setDraft({ ...draft, slug: slugify(e.target.value) });
                }}
                className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone font-mono text-sm"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs text-dim">
                Content (separate paragraphs with a blank line)
              </span>
              <textarea
                rows={8}
                value={draft.content}
                onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="flex flex-col gap-2">
                <span className="font-mono text-xs text-dim">
                  Search title (optional)
                </span>
                <input
                  value={draft.seo_title ?? ""}
                  onChange={(e) => setDraft({ ...draft, seo_title: e.target.value })}
                  className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
                />
              </label>
              <label className="flex flex-col gap-2">
                <span className="font-mono text-xs text-dim">
                  Search description (optional)
                </span>
                <input
                  value={draft.seo_description ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, seo_description: e.target.value })
                  }
                  className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.show_in_header}
                  onChange={(e) =>
                    setDraft({ ...draft, show_in_header: e.target.checked })
                  }
                />
                <span className="font-mono text-xs text-dim">Show in header nav</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.show_in_footer}
                  onChange={(e) =>
                    setDraft({ ...draft, show_in_footer: e.target.checked })
                  }
                />
                <span className="font-mono text-xs text-dim">Show in footer</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.is_published}
                  onChange={(e) =>
                    setDraft({ ...draft, is_published: e.target.checked })
                  }
                />
                <span className="font-mono text-xs text-dim">Published</span>
              </label>
            </div>

            {error && <p className="text-sm text-bone">{error}</p>}

            <div className="flex gap-3">
              <button
                onClick={handleSave}
                disabled={saving}
                className="border hairline px-6 py-3 font-mono text-xs hover:bg-bone hover:text-ink transition-colors disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              <button
                onClick={() => setEditingId(null)}
                className="border hairline px-6 py-3 font-mono text-xs text-dim hover:text-bone transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="xl:sticky xl:top-6">
            <DevicePreview>
              <div className="p-6">
                <p className="font-mono text-[10px] text-dim mb-3">
                  {draft.title || "Untitled page"}
                </p>
                <h1 className="font-display text-2xl tracking-tightest mb-4 pb-4 border-b hairline">
                  {draft.title || "Page title"}
                </h1>
                <div className="flex flex-col gap-3">
                  {draft.content
                    .split(/\n\n+/)
                    .filter(Boolean)
                    .map((p, i) => (
                      <p key={i} className="text-sm text-bone leading-relaxed whitespace-pre-line">
                        {p}
                      </p>
                    ))}
                  {!draft.content && (
                    <p className="text-sm text-dim">Start typing to see a preview...</p>
                  )}
                </div>
              </div>
            </DevicePreview>
          </div>
        </div>
      )}

      <DragList
        items={pages}
        onReorder={handleReorder}
        renderItem={(page, handle) => (
          <div className="flex items-center gap-4 border hairline p-4">
            <button
              {...handle.attributes}
              {...handle.listeners}
              className="font-mono text-dim cursor-grab active:cursor-grabbing shrink-0"
              aria-label="Drag to reorder"
            >
              ⠿
            </button>
            <div className="flex-1 min-w-0">
              <p className="truncate">{page.title}</p>
              <p className="font-mono text-xs text-dim">
                /{page.slug}
                {page.show_in_header && " · header"}
                {page.show_in_footer && " · footer"}
                {!page.is_published && " · hidden"}
              </p>
            </div>
            <button
              onClick={() => startEdit(page)}
              className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline"
            >
              Edit
            </button>
            <button
              onClick={() => handleDelete(page.id)}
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
