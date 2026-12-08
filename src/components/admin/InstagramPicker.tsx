"use client";

import { useEffect, useState } from "react";

type Photo = { src: string; preview: string; video: boolean };

// Pulls the photos from an Instagram post and lets you pick one (the cover is first).
// The picked photo is copied into Pitlane's storage, so it keeps working after Instagram's links expire.
export default function InstagramPicker({
  url,
  onPicked,
  label = "Get photos from post",
  autoLoad = false,
}: {
  url: string;
  onPicked: (imageUrl: string) => void;
  label?: string;
  autoLoad?: boolean;
}) {
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    setPhotos(null);
    try {
      const res = await fetch("/api/instagram-photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Couldn't get the photos.");
      setPhotos(json.photos);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // Opened from an existing tile: load straight away
  useEffect(() => {
    if (autoLoad) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pick(p: Photo) {
    setSaving(p.src);
    setError(null);
    try {
      const res = await fetch("/api/instagram-photos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ src: p.src }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Couldn't save that photo.");
      onPicked(json.url);
      setPhotos(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={load}
        disabled={!url.trim() || loading}
        className="self-start border hairline px-4 py-2 font-mono text-xs text-dim hover:text-bone disabled:opacity-50"
      >
        {loading ? "Getting photos..." : label}
      </button>
      {photos && (
        <div className="flex flex-col gap-2">
          <p className="font-mono text-[11px] text-dim">
            {photos.length > 1 ? "Click the photo to use. The first one is the cover." : "Click the photo to use it."}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {photos.map((p, i) => (
              <button
                key={p.src}
                type="button"
                onClick={() => pick(p)}
                disabled={!!saving}
                className="relative aspect-square bg-panel border hairline overflow-hidden hover:border-bone disabled:opacity-60"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
                <span className="absolute top-1 left-1 bg-ink/80 px-1.5 py-0.5 font-mono text-[9px] text-bone">
                  {i === 0 ? "COVER" : p.video ? `${i + 1} · VIDEO` : i + 1}
                </span>
                {saving === p.src && (
                  <span className="absolute inset-0 grid place-items-center bg-ink/70 font-mono text-[10px] text-bone">Saving…</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="font-mono text-[11px] text-bone">{error}</p>}
    </div>
  );
}
