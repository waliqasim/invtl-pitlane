"use client";

import { useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import { DragList } from "@/components/admin/DragList";
import ImageUpload from "@/components/admin/ImageUpload";
import type { HeroImage } from "@/lib/types";

export default function HeroImagesManager({
  initialImages,
}: {
  initialImages: HeroImage[];
}) {
  const [images, setImages] = useState<HeroImage[]>(
    [...initialImages].sort((a, b) => a.sort_order - b.sort_order)
  );
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  async function handleAdd(url: string) {
    setAdding(true);
    setError(null);
    const { data, error: saveError } = await supabase
      .from("hero_images")
      .insert({ image_url: url, sort_order: images.length })
      .select()
      .single();
    setAdding(false);
    if (saveError || !data) {
      setError(saveError?.message || "Save failed. Please try again.");
      return;
    }
    setImages([...images, data as HeroImage]);
  }

  async function handleDelete(id: string) {
    const { error: deleteError } = await supabase
      .from("hero_images")
      .delete()
      .eq("id", id);
    if (deleteError) {
      alert(`Couldn't delete this image: ${deleteError.message}`);
      return;
    }
    setImages(images.filter((i) => i.id !== id));
  }

  async function handleReorder(newOrder: HeroImage[]) {
    setImages(newOrder);
    const results = await Promise.all(
      newOrder.map((img, index) =>
        supabase.from("hero_images").update({ sort_order: index }).eq("id", img.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      alert(`Reorder didn't fully save: ${failed.error.message}`);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="font-mono text-xs text-dim">
        Hero slideshow images — add as many as you like, they cycle
        automatically on the live site. Drag to reorder.
      </span>

      {images.length > 0 && (
        <DragList
          items={images}
          onReorder={handleReorder}
          renderItem={(img, handle) => (
            <div className="flex items-center gap-3 border hairline p-2.5">
              <button
                {...handle.attributes}
                {...handle.listeners}
                className="font-mono text-dim cursor-grab active:cursor-grabbing shrink-0"
                aria-label="Drag to reorder"
              >
                ⠿
              </button>
              <div className="relative w-16 h-10 shrink-0 bg-panel">
                <Image src={img.image_url} alt="" fill className="object-cover" unoptimized />
              </div>
              <span className="flex-1 font-mono text-xs text-dim truncate">
                {img.image_url.split("/").pop()}
              </span>
              <button
                onClick={() => handleDelete(img.id)}
                className="font-mono text-xs text-dim hover:text-bone px-3 py-1.5 border hairline"
              >
                Remove
              </button>
            </div>
          )}
        />
      )}

      <ImageUpload
        folder="hero"
        onUploaded={handleAdd}
      />
      {adding && <span className="font-mono text-xs text-dim">Adding...</span>}
      {error && <p className="text-sm text-bone">{error}</p>}
    </div>
  );
}
