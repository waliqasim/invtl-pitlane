// Pitlane → Gallery. Reads the photos from a public Instagram post so a gallery tile can use
// the post's cover or any photo from its carousel.
//   POST { url }   → { photos: [{ src, preview, width, height }] }  (first one is the cover)
//   PUT  { src }   → copies that photo into site-media/gallery and returns { url }
//   GET  ?img=...  → shows an Instagram photo inside Pitlane (Instagram blocks showing them on other sites)
import { NextResponse } from "next/server";
import { canUse, currentPitlaneUser } from "@/lib/staff";
import { adminDb } from "@/lib/registrations/server";

export const dynamic = "force-dynamic";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const deny = () => NextResponse.json({ error: "Your Pitlane session has expired. Sign in again." }, { status: 401 });
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function allowed() {
  return canUse(await currentPitlaneUser(), "gallery");
}

// Only Instagram's own photo servers
function isInstagramImage(src: string) {
  try {
    const u = new URL(src);
    return u.protocol === "https:" && (/\.cdninstagram\.com$/.test(u.hostname) || /\.fbcdn\.net$/.test(u.hostname));
  } catch {
    return false;
  }
}

function shortcode(url: string) {
  const m = url.match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/i);
  return m?.[1] ?? null;
}

type Node = {
  display_url?: string;
  is_video?: boolean;
  dimensions?: { width: number; height: number };
  display_resources?: { src: string; config_width: number; config_height: number }[];
  edge_sidecar_to_children?: { edges: { node: Node }[] };
};

function toPhoto(n: Node) {
  const src = n.display_url ?? "";
  // A smaller copy for the picker when Instagram gives one
  const small = [...(n.display_resources ?? [])].sort((a, b) => a.config_width - b.config_width).find((r) => r.config_width >= 600);
  return {
    src,
    preview: `/api/instagram-photos?img=${encodeURIComponent(small?.src ?? src)}`,
    width: n.dimensions?.width ?? null,
    height: n.dimensions?.height ?? null,
    video: !!n.is_video,
  };
}

export async function POST(req: Request) {
  if (!(await allowed())) return deny();
  const { url } = (await req.json().catch(() => ({}))) as { url?: string };
  const code = shortcode(String(url ?? ""));
  if (!code) return bad("That doesn't look like an Instagram post link. It should look like instagram.com/p/…");

  let html = "";
  try {
    const res = await fetch(`https://www.instagram.com/p/${code}/embed/captioned/`, {
      headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9", Accept: "text/html" },
      cache: "no-store",
    });
    html = await res.text();
  } catch {
    return bad("Couldn't reach Instagram. Try again in a minute, or upload the photo instead.", 502);
  }

  const m = html.match(/"contextJSON":"((?:[^"\\]|\\.)*)"/);
  let media: Node | undefined;
  try {
    if (m) media = JSON.parse(JSON.parse(`"${m[1]}"`))?.gql_data?.shortcode_media;
  } catch {
    media = undefined;
  }

  let photos: ReturnType<typeof toPhoto>[] = [];
  if (media?.display_url) {
    const kids = media.edge_sidecar_to_children?.edges?.map((e) => e.node) ?? [];
    photos = [toPhoto(media), ...kids.map(toPhoto)];
    // The cover is usually the first carousel photo too, so drop exact repeats
    photos = photos.filter((p, i) => photos.findIndex((q) => q.src === p.src) === i);
  } else {
    // Fallback: the single image Instagram shows in the embed
    const img = html.match(/class="EmbeddedMediaImage"[^>]*src="([^"]+)"/) ?? html.match(/src="([^"]+)"[^>]*class="EmbeddedMediaImage"/);
    const src = img?.[1]?.replace(/&amp;/g, "&");
    if (src) photos = [{ src, preview: `/api/instagram-photos?img=${encodeURIComponent(src)}`, width: null, height: null, video: false }];
  }

  photos = photos.filter((p) => isInstagramImage(p.src));
  if (!photos.length) {
    return bad("Instagram didn't share the photos for this post. Make sure the account is public, or upload the photo instead.", 404);
  }
  return NextResponse.json({ photos });
}

export async function PUT(req: Request) {
  if (!(await allowed())) return deny();
  const { src } = (await req.json().catch(() => ({}))) as { src?: string };
  if (!src || !isInstagramImage(src)) return bad("Pick one of the photos from the post.");

  const res = await fetch(src, { headers: { "User-Agent": UA }, cache: "no-store" }).catch(() => null);
  if (!res?.ok) return bad("That photo link expired. Click Get photos again and pick it once more.", 502);
  const type = res.headers.get("content-type") ?? "image/jpeg";
  if (!type.startsWith("image/")) return bad("That wasn't a photo. Pick another one.");
  const bytes = new Uint8Array(await res.arrayBuffer());

  const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
  const path = `gallery/${crypto.randomUUID()}.${ext}`;
  const db = adminDb();
  const { error } = await db.storage.from("site-media").upload(path, bytes, { contentType: type, upsert: false });
  if (error) return bad(`Couldn't save the photo: ${error.message}`, 500);
  const { data } = db.storage.from("site-media").getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}

export async function GET(req: Request) {
  if (!(await allowed())) return new NextResponse(null, { status: 401 });
  const src = new URL(req.url).searchParams.get("img") ?? "";
  if (!isInstagramImage(src)) return new NextResponse(null, { status: 400 });
  const res = await fetch(src, { headers: { "User-Agent": UA }, cache: "no-store" }).catch(() => null);
  if (!res?.ok) return new NextResponse(null, { status: 502 });
  return new NextResponse(res.body, {
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
