"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import ImageUpload from "@/components/admin/ImageUpload";
import type { PageSeo } from "@/lib/types";

const PAGE_LABELS: Record<string, string> = {
  home: "Homepage",
  about: "About",
  events: "Events",
  gallery: "Gallery",
  sponsorship: "Sponsorship",
};

export default function SeoManager({
  initialPages,
}: {
  initialPages: PageSeo[];
}) {
  const [pages, setPages] = useState<Record<string, PageSeo>>(
    Object.fromEntries(initialPages.map((p) => [p.page_key, p]))
  );
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const supabase = createClient();

  function update(pageKey: string, patch: Partial<PageSeo>) {
    setPages((p) => ({ ...p, [pageKey]: { ...p[pageKey], ...patch } }));
    setSavedKey(null);
    setErrorKey(null);
  }

  async function handleSave(pageKey: string) {
    setSavingKey(pageKey);
    setErrorKey(null);
    const page = pages[pageKey];
    const { error } = await supabase.from("page_seo").upsert({
      page_key: pageKey,
      title: page.title,
      description: page.description,
      og_image_url: page.og_image_url,
    });
    setSavingKey(null);
    if (error) {
      setErrorKey(pageKey);
      setErrorMessage(error.message);
      return;
    }
    setSavedKey(pageKey);
  }

  const order = ["home", "about", "events", "gallery", "sponsorship"];

  return (
    <div className="flex flex-col gap-8 max-w-2xl">
      <div>
        <h1 className="font-display text-3xl tracking-tightest">SEO</h1>
        <p className="text-dim mt-2">
          Controls what shows up in Google search results and when the page
          is shared on social media. Doesn&apos;t affect anything visible on
          the page itself.
        </p>
      </div>

      {order.map((key) => {
        const page = pages[key];
        if (!page) return null;
        return (
          <div key={key} className="border hairline p-6 flex flex-col gap-4">
            <p className="font-mono text-xs text-dim">
              {PAGE_LABELS[key]?.toUpperCase() ?? key.toUpperCase()}
            </p>

            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs text-dim">
                Search title ({page.title.length}/60)
              </span>
              <input
                value={page.title}
                onChange={(e) => update(key, { title: e.target.value })}
                maxLength={70}
                className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs text-dim">
                Search description ({page.description.length}/160)
              </span>
              <textarea
                rows={2}
                value={page.description}
                onChange={(e) => update(key, { description: e.target.value })}
                maxLength={200}
                className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
              />
            </label>

            <div>
              <span className="font-mono text-xs text-dim block mb-2">
                Social share image (optional)
              </span>
              <ImageUpload
                currentUrl={page.og_image_url}
                folder="seo"
                onUploaded={(url) => update(key, { og_image_url: url })}
              />
            </div>

            <div className="border hairline p-3 bg-panel">
              <p className="font-mono text-[10px] text-dim mb-1">
                GOOGLE PREVIEW
              </p>
              <p className="text-[#8ab4f8] text-lg leading-tight truncate">
                {page.title || "Untitled page"}
              </p>
              <p className="text-dim text-xs mt-1 line-clamp-2">
                {page.description || "No description set."}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={() => handleSave(key)}
                disabled={savingKey === key}
                className="self-start border hairline px-5 py-2.5 font-mono text-xs hover:bg-bone hover:text-ink transition-colors disabled:opacity-50"
              >
                {savingKey === key ? "Saving..." : "Save"}
              </button>
              {savedKey === key && (
                <span className="font-mono text-xs text-dim">Saved.</span>
              )}
            </div>
            {errorKey === key && (
              <p className="text-sm text-bone">{errorMessage}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
