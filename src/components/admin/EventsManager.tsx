"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DragList } from "@/components/admin/DragList";
import ImageUpload from "@/components/admin/ImageUpload";
import DevicePreview from "@/components/admin/DevicePreview";
import EventRowPreview from "@/components/EventRow";
import type { EventRow } from "@/lib/types";

type Draft = Omit<EventRow, "id" | "created_at" | "sort_order"> & {
  id?: string;
};

const emptyDraft: Draft = {
  title: "",
  description: "",
  event_date: new Date().toISOString().slice(0, 10),
  event_time: "",
  location: "",
  image_url: null,
  event_status: "upcoming",
  is_published: true,
};

export default function EventsManager({
  initialEvents,
}: {
  initialEvents: EventRow[];
}) {
  const [events, setEvents] = useState<EventRow[]>(
    [...initialEvents].sort((a, b) => a.sort_order - b.sort_order)
  );
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  function startNew() {
    setDraft(emptyDraft);
    setEditingId("new");
    setError(null);
  }

  function startEdit(event: EventRow) {
    setDraft({ ...event });
    setEditingId(event.id);
    setError(null);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    if (editingId === "new") {
      const { data, error: saveError } = await supabase
        .from("events")
        .insert({
          ...draft,
          sort_order: events.length,
        })
        .select()
        .single();
      setSaving(false);
      if (saveError || !data) {
        setError(saveError?.message || "Save failed. Please try again.");
        return;
      }
      setEvents([...events, data as EventRow]);
    } else if (editingId) {
      const { data, error: saveError } = await supabase
        .from("events")
        .update({ ...draft })
        .eq("id", editingId)
        .select()
        .single();
      setSaving(false);
      if (saveError || !data) {
        setError(saveError?.message || "Save failed. Please try again.");
        return;
      }
      setEvents(events.map((e) => (e.id === editingId ? (data as EventRow) : e)));
    }

    setEditingId(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this event?")) return;
    const { error: deleteError } = await supabase
      .from("events")
      .delete()
      .eq("id", id);
    if (deleteError) {
      alert(`Couldn't delete this event: ${deleteError.message}`);
      return;
    }
    setEvents(events.filter((e) => e.id !== id));
  }

  async function handleReorder(newOrder: EventRow[]) {
    setEvents(newOrder);
    const results = await Promise.all(
      newOrder.map((event, index) =>
        supabase.from("events").update({ sort_order: index }).eq("id", event.id)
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
        <h1 className="font-display text-3xl tracking-tightest">Events</h1>
        {editingId === null && (
          <button
            onClick={startNew}
            className="border hairline px-4 py-2 font-mono text-xs hover:bg-bone hover:text-ink transition-colors"
          >
            + Add event
          </button>
        )}
      </div>

      {editingId !== null && (
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_460px] gap-8 items-start">
          <EventForm
            draft={draft}
            setDraft={setDraft}
            onCancel={() => setEditingId(null)}
            onSave={handleSave}
            saving={saving}
            error={error}
          />
          <div className="xl:sticky xl:top-6">
            <DevicePreview>
              <div className="p-4">
                <EventRowPreview
                  index={
                    editingId === "new"
                      ? events.length
                      : events.findIndex((e) => e.id === editingId)
                  }
                  event={{
                    id: "preview",
                    created_at: new Date().toISOString(),
                    sort_order: 0,
                    ...draft,
                  }}
                />
              </div>
            </DevicePreview>
          </div>
        </div>
      )}

      <p className="font-mono text-xs text-dim">
        Drag rows to reorder how events appear on the site.
      </p>

      <DragList
        items={events}
        onReorder={handleReorder}
        renderItem={(event, handle) => (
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
              <p className="truncate">{event.title}</p>
              <p className="font-mono text-xs text-dim">
                {event.event_date} · {event.event_status}
                {event.is_published ? "" : " · hidden"}
              </p>
            </div>
            <button
              onClick={() => startEdit(event)}
              className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline"
            >
              Edit
            </button>
            <button
              onClick={() => handleDelete(event.id)}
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

function EventForm({
  draft,
  setDraft,
  onCancel,
  onSave,
  saving,
  error,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
  error?: string | null;
}) {
  return (
    <div className="border hairline p-6 flex flex-col gap-5">
      {error && <p className="text-sm text-bone">{error}</p>}
      <label className="flex flex-col gap-2">
        <span className="font-mono text-xs text-dim">Title</span>
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="font-mono text-xs text-dim">Description</span>
        <textarea
          rows={3}
          value={draft.description ?? ""}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
        />
      </label>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Date</span>
          <input
            type="date"
            value={draft.event_date}
            onChange={(e) => setDraft({ ...draft, event_date: e.target.value })}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Time</span>
          <input
            value={draft.event_time ?? ""}
            placeholder="e.g. 10:00 AM"
            onChange={(e) => setDraft({ ...draft, event_time: e.target.value })}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Location</span>
          <input
            value={draft.location ?? ""}
            onChange={(e) => setDraft({ ...draft, location: e.target.value })}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-mono text-xs text-dim">Status</span>
          <select
            value={draft.event_status}
            onChange={(e) =>
              setDraft({
                ...draft,
                event_status: e.target.value as "upcoming" | "past",
              })
            }
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
          >
            <option value="upcoming" className="bg-ink">Upcoming</option>
            <option value="past" className="bg-ink">Past</option>
          </select>
        </label>
      </div>

      <div>
        <span className="font-mono text-xs text-dim block mb-2">Image</span>
        <ImageUpload
          currentUrl={draft.image_url}
          folder="events"
          onUploaded={(url) => setDraft({ ...draft, image_url: url })}
        />
      </div>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={draft.is_published}
          onChange={(e) => setDraft({ ...draft, is_published: e.target.checked })}
        />
        <span className="font-mono text-xs text-dim">Published (visible on site)</span>
      </label>

      <div className="flex gap-3">
        <button
          onClick={onSave}
          disabled={saving || !draft.title}
          className="border hairline px-6 py-3 font-mono text-xs hover:bg-bone hover:text-ink transition-colors disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save"}
        </button>
        <button
          onClick={onCancel}
          className="border hairline px-6 py-3 font-mono text-xs text-dim hover:text-bone transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
