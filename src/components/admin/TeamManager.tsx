"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { DragList } from "@/components/admin/DragList";
import ImageUpload from "@/components/admin/ImageUpload";
import type { TeamMember } from "@/lib/types";

type Draft = Omit<TeamMember, "id" | "created_at" | "sort_order"> & {
  id?: string;
};

const emptyDraft: Draft = {
  name: "",
  role: "",
  bio: "",
  photo_url: null,
};

export default function TeamManager({
  initialMembers,
}: {
  initialMembers: TeamMember[];
}) {
  const [members, setMembers] = useState<TeamMember[]>(
    [...initialMembers].sort((a, b) => a.sort_order - b.sort_order)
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

  function startEdit(member: TeamMember) {
    setDraft({ ...member });
    setEditingId(member.id);
    setError(null);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    if (editingId === "new") {
      const { data, error: saveError } = await supabase
        .from("team_members")
        .insert({ ...draft, sort_order: members.length })
        .select()
        .single();
      setSaving(false);
      if (saveError || !data) {
        setError(saveError?.message || "Save failed. Please try again.");
        return;
      }
      setMembers([...members, data as TeamMember]);
    } else if (editingId) {
      const { data, error: saveError } = await supabase
        .from("team_members")
        .update({ ...draft })
        .eq("id", editingId)
        .select()
        .single();
      setSaving(false);
      if (saveError || !data) {
        setError(saveError?.message || "Save failed. Please try again.");
        return;
      }
      setMembers(
        members.map((m) => (m.id === editingId ? (data as TeamMember) : m))
      );
    }

    setEditingId(null);
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this team member?")) return;
    const { error: deleteError } = await supabase
      .from("team_members")
      .delete()
      .eq("id", id);
    if (deleteError) {
      alert(`Couldn't delete this team member: ${deleteError.message}`);
      return;
    }
    setMembers(members.filter((m) => m.id !== id));
  }

  async function handleReorder(newOrder: TeamMember[]) {
    setMembers(newOrder);
    const results = await Promise.all(
      newOrder.map((member, index) =>
        supabase.from("team_members").update({ sort_order: index }).eq("id", member.id)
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
        <h1 className="font-display text-3xl tracking-tightest">Team</h1>
        {editingId === null && (
          <button
            onClick={startNew}
            className="border hairline px-4 py-2 font-mono text-xs hover:bg-bone hover:text-ink transition-colors"
          >
            + Add member
          </button>
        )}
      </div>

      {editingId !== null && (
        <div className="border hairline p-6 flex flex-col gap-5">
          {error && <p className="text-sm text-bone">{error}</p>}
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">Name</span>
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">Role</span>
            <input
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">Bio (optional)</span>
            <textarea
              rows={3}
              value={draft.bio ?? ""}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
            />
          </label>
          <div>
            <span className="font-mono text-xs text-dim block mb-2">Photo</span>
            <ImageUpload
              currentUrl={draft.photo_url}
              folder="team"
              onUploaded={(url) => setDraft({ ...draft, photo_url: url })}
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving || !draft.name || !draft.role}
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
      )}

      <DragList
        items={members}
        onReorder={handleReorder}
        renderItem={(member, handle) => (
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
              <p className="truncate">{member.name}</p>
              <p className="font-mono text-xs text-dim">{member.role}</p>
            </div>
            <button
              onClick={() => startEdit(member)}
              className="font-mono text-xs text-dim hover:text-bone px-3 py-2 border hairline"
            >
              Edit
            </button>
            <button
              onClick={() => handleDelete(member.id)}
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
