"use client";

import { useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";

export default function ImageUpload({
  currentUrl,
  onUploaded,
  folder,
}: {
  currentUrl?: string | null;
  onUploaded: (url: string) => void;
  folder: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);

    const supabase = createClient();
    const ext = file.name.split(".").pop();
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("site-media")
      .upload(path, file, { upsert: false });

    if (uploadError) {
      setError(`Upload failed: ${uploadError.message}`);
      setUploading(false);
      return;
    }

    const { data } = supabase.storage.from("site-media").getPublicUrl(path);
    onUploaded(data.publicUrl);
    setUploading(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {currentUrl && (
        <div className="relative w-full h-40 bg-panel border hairline">
          <Image
            src={currentUrl}
            alt=""
            fill
            className="object-cover"
            unoptimized
          />
        </div>
      )}
      <label className="inline-flex w-fit cursor-pointer border hairline px-4 py-2 font-mono text-xs text-dim hover:text-bone">
        {uploading ? "Uploading..." : currentUrl ? "Replace image" : "Upload image"}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
          disabled={uploading}
        />
      </label>
      {error && <p className="text-xs text-bone">{error}</p>}
    </div>
  );
}
