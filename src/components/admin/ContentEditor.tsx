"use client";

import { useState } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import ImageUpload from "@/components/admin/ImageUpload";
import HeroImagesManager from "@/components/admin/HeroImagesManager";
import HeroVideoManager from "@/components/admin/HeroVideoManager";
import DevicePreview from "@/components/admin/DevicePreview";
import type { HeroImage } from "@/lib/types";

export default function ContentEditor({
  initialSettings,
  initialHeroImages,
}: {
  initialSettings: Record<string, string>;
  initialHeroImages: HeroImage[];
}) {
  const [settings, setSettings] = useState({
    hero_title: initialSettings.hero_title ?? "",
    hero_subtitle: initialSettings.hero_subtitle ?? "",
    about_text: initialSettings.about_text ?? "",
    sponsorship_intro: initialSettings.sponsorship_intro ?? "",
    story_title: initialSettings.story_title ?? "",
    story_text: initialSettings.story_text ?? "",
    favicon_url: initialSettings.favicon_url ?? "",
    footer_text: initialSettings.footer_text ?? "© {year} INVTL. All rights reserved.",
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

  function set(key: keyof typeof settings, value: string) {
    setSettings((s) => ({ ...s, [key]: value }));
    setSaved(false);
    setError(null);
  }

  async function handleSaveAll() {
    setSaving(true);
    setError(null);
    setSaved(false);

    const results = await Promise.all(
      Object.entries(settings).map(([key, value]) =>
        supabase.from("site_settings").upsert({ key, value: value ?? "" })
      )
    );

    const failed = results.find((r) => r.error);
    setSaving(false);

    if (failed?.error) {
      setError(
        `Save failed: ${failed.error.message}. This usually means the database permissions aren't set up yet, or you're not signed in as an admin.`
      );
      return;
    }

    setSaved(true);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_460px] gap-10 items-start">
      <div className="flex flex-col gap-8 max-w-2xl">
        <h1 className="font-display text-3xl tracking-tightest">Site content</h1>

        <section className="flex flex-col gap-4">
          <p className="font-mono text-xs text-dim">HERO</p>
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">Headline</span>
            <input
              value={settings.hero_title}
              onChange={(e) => set("hero_title", e.target.value)}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">Subtitle</span>
            <textarea
              rows={2}
              value={settings.hero_subtitle}
              onChange={(e) => set("hero_subtitle", e.target.value)}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
            />
          </label>
          <HeroVideoManager initialSettings={initialSettings} />
          <div>
            <span className="font-mono text-xs text-dim block mb-2">
              Hero images
            </span>
            <HeroImagesManager initialImages={initialHeroImages} />
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <p className="font-mono text-xs text-dim">ABOUT</p>
          <textarea
            rows={4}
            value={settings.about_text}
            onChange={(e) => set("about_text", e.target.value)}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
          />
        </section>

        <section className="flex flex-col gap-4">
          <p className="font-mono text-xs text-dim">ABOUT PAGE — OUR STORY</p>
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">Heading</span>
            <input
              value={settings.story_title}
              onChange={(e) => set("story_title", e.target.value)}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">Story text</span>
            <textarea
              rows={5}
              value={settings.story_text}
              onChange={(e) => set("story_text", e.target.value)}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
            />
          </label>
          <p className="font-mono text-[11px] text-dim">
            Leadership team photos and bios are managed on the Team page.
          </p>
        </section>

        <section className="flex flex-col gap-4">
          <p className="font-mono text-xs text-dim">SPONSORSHIP PAGE INTRO</p>
          <textarea
            rows={3}
            value={settings.sponsorship_intro}
            onChange={(e) => set("sponsorship_intro", e.target.value)}
            className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone resize-none"
          />
        </section>

        <section className="flex flex-col gap-4">
          <p className="font-mono text-xs text-dim">FAVICON</p>
          <p className="text-dim text-sm">
            The small icon shown in browser tabs. Square images work best
            (e.g. 512×512px).
          </p>
          <ImageUpload
            currentUrl={settings.favicon_url || null}
            folder="favicon"
            onUploaded={(url) => set("favicon_url", url)}
          />
        </section>

        <section className="flex flex-col gap-4">
          <p className="font-mono text-xs text-dim">FOOTER</p>
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs text-dim">
              Copyright line — use {"{year}"} to insert the current year automatically
            </span>
            <input
              value={settings.footer_text}
              onChange={(e) => set("footer_text", e.target.value)}
              className="bg-transparent border-b hairline py-2 focus:outline-none focus:border-bone font-mono text-sm"
            />
          </label>
          <p className="font-mono text-[11px] text-dim">
            Footer links and pages are managed on the Footer links and Pages tabs.
          </p>
        </section>

        <div className="flex items-center gap-4">
          <button
            onClick={handleSaveAll}
            disabled={saving}
            className="self-start border hairline px-6 py-3 font-mono text-xs hover:bg-bone hover:text-ink transition-colors disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
          {saved && <span className="font-mono text-xs text-dim">Saved.</span>}
        </div>
        {error && <p className="text-sm text-bone max-w-lg">{error}</p>}
      </div>

      <div className="xl:sticky xl:top-6">
        <DevicePreview>
          <div className="relative h-64 overflow-hidden bg-panel">
            {initialHeroImages[0] ? (
              <Image
                src={initialHeroImages[0].image_url}
                alt=""
                fill
                unoptimized
                className="object-cover"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-ink/10" />
            <div className="relative z-10 h-full flex flex-col justify-end p-5">
              <h1 className="font-display text-4xl leading-[0.92] tracking-tightest font-medium">
                {settings.hero_title || "INVTL"}
              </h1>
              <p className="mt-3 max-w-xs text-dim text-sm leading-relaxed">
                {settings.hero_subtitle}
              </p>
            </div>
          </div>
          <div className="p-5 border-t hairline">
            <p className="text-bone leading-relaxed">
              {settings.about_text}
            </p>
          </div>
        </DevicePreview>
      </div>
    </div>
  );
}
