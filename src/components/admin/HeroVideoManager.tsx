"use client";

// Pitlane → Site content → Hero. Upload a background montage video for the homepage and pick
// what the hero shows: the photos, the video, or both (both = the video plays, then the photos, then repeat).
// Saves straight away; the live site picks it up within a minute.
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const MAX_MB = 50; // Supabase's upload limit per file

export default function HeroVideoManager({ initialSettings }: { initialSettings: Record<string, string> }) {
  const supabase = createClient();
  const [videoUrl, setVideoUrl] = useState(initialSettings.hero_video_url ?? "");
  // Photos default to on; the video defaults to on once one is uploaded
  const [showPhotos, setShowPhotos] = useState((initialSettings.hero_show_photos ?? "1") !== "0");
  const [showVideo, setShowVideo] = useState((initialSettings.hero_show_video ?? "1") !== "0");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function save(pairs: Record<string, string>, okText: string) {
    const results = await Promise.all(Object.entries(pairs).map(([key, value]) => supabase.from("site_settings").upsert({ key, value })));
    const failed = results.find((r) => r.error);
    setNote(failed?.error ? { ok: false, text: `Didn't save: ${failed.error.message}` } : { ok: true, text: okText });
    return !failed?.error;
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (input.current) input.current.value = "";
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setNote({ ok: false, text: "That isn't a video file. Use an MP4." });
      return;
    }
    const mb = file.size / 1024 / 1024;
    if (mb > MAX_MB) {
      setNote({
        ok: false,
        text: `That video is ${mb.toFixed(0)} MB. The limit is ${MAX_MB} MB. Export it at 1080p (or 720p) as MP4, no sound, and try again.`,
      });
      return;
    }
    setBusy("upload");
    setNote({ ok: true, text: `Uploading ${mb.toFixed(1)} MB… keep this tab open.` });
    const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
    const path = `hero/montage-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("site-media").upload(path, file, { upsert: false, contentType: file.type });
    if (error) {
      setBusy(null);
      setNote({ ok: false, text: `Upload failed: ${error.message}` });
      return;
    }
    const url = supabase.storage.from("site-media").getPublicUrl(path).data.publicUrl;
    if (await save({ hero_video_url: url, hero_show_video: "1" }, "Video uploaded. It shows on the homepage within a minute.")) {
      setVideoUrl(url);
      setShowVideo(true);
    }
    setBusy(null);
  }

  async function toggle(which: "photos" | "video", on: boolean) {
    const photos = which === "photos" ? on : showPhotos;
    const video = which === "video" ? on : showVideo;
    if (!photos && !(video && videoUrl)) {
      setNote({ ok: false, text: "Keep at least one on, or the homepage would have no background." });
      return;
    }
    setBusy(which);
    const ok = await save(
      { hero_show_photos: photos ? "1" : "0", hero_show_video: video ? "1" : "0" },
      photos && video && videoUrl
        ? "Showing both: the video plays, then the photos, then repeats."
        : video && videoUrl
          ? "Showing the video only."
          : "Showing the photos only."
    );
    if (ok) {
      setShowPhotos(photos);
      setShowVideo(video);
    }
    setBusy(null);
  }

  async function remove() {
    setBusy("remove");
    if (await save({ hero_video_url: "", hero_show_photos: "1" }, "Video removed. The homepage shows the photos.")) {
      setVideoUrl("");
      setShowPhotos(true);
    }
    setBusy(null);
  }

  const box = (checked: boolean) =>
    `inline-flex h-4 w-4 items-center justify-center border ${checked ? "bg-bone border-bone text-ink" : "hairline"}`;

  return (
    <div className="flex flex-col gap-3 border hairline p-4">
      <span className="font-mono text-xs text-dim">Homepage background: show</span>
      <div className="flex flex-wrap gap-5">
        <label className="flex items-center gap-2 font-mono text-xs cursor-pointer">
          <input type="checkbox" className="sr-only" checked={showPhotos} disabled={!!busy} onChange={(e) => toggle("photos", e.target.checked)} />
          <span className={box(showPhotos)}>{showPhotos ? "✓" : ""}</span> Photos
        </label>
        <label className={`flex items-center gap-2 font-mono text-xs ${videoUrl ? "cursor-pointer" : "opacity-50"}`}>
          <input
            type="checkbox"
            className="sr-only"
            checked={showVideo && !!videoUrl}
            disabled={!!busy || !videoUrl}
            onChange={(e) => toggle("video", e.target.checked)}
          />
          <span className={box(showVideo && !!videoUrl)}>{showVideo && videoUrl ? "✓" : ""}</span> Video {videoUrl ? "" : "(upload one first)"}
        </label>
      </div>
      <p className="font-mono text-[11px] text-dim">Both checked: the video plays once, then the photos, then it repeats.</p>

      {videoUrl ? (
        <div className="flex flex-col gap-2">
          <video src={videoUrl} muted loop playsInline autoPlay className="w-full max-h-56 bg-black border hairline object-contain" />
          <div className="flex flex-wrap gap-2">
            <button onClick={() => input.current?.click()} disabled={!!busy} className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone disabled:opacity-50">
              {busy === "upload" ? "Uploading…" : "Replace video"}
            </button>
            <button onClick={remove} disabled={!!busy} className="border hairline px-3 py-2 font-mono text-xs text-dim hover:text-bone disabled:opacity-50">
              Remove video
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => input.current?.click()} disabled={!!busy} className="self-start border hairline px-4 py-2 font-mono text-xs text-bone disabled:opacity-50">
          {busy === "upload" ? "Uploading…" : "Upload montage video"}
        </button>
      )}
      <p className="font-mono text-[11px] text-dim">MP4, up to {MAX_MB} MB. It plays muted and loops. 1080p, 20–60 seconds works best.</p>
      <input ref={input} type="file" accept="video/mp4,video/quicktime,video/webm" className="hidden" onChange={upload} />
      {note && <p className={`font-mono text-[11px] ${note.ok ? "text-dim" : "text-bone"}`}>{note.text}</p>}
    </div>
  );
}
