// Pitlane → Gallery. Reads the photos from an @theinvtl Instagram post (its own posts and
// collab posts) through Instagram's official API, so a gallery tile can use the cover or
// any photo from the carousel.
//   POST { url }   → { photos: [{ src, preview, video }] }  (first one is the cover)
//   PUT  { src }   → copies that photo into site-media/gallery and returns { url }
//   GET  ?img=...  → shows an Instagram photo inside Pitlane (Instagram blocks showing them on other sites)
// Needs INSTAGRAM_ACCESS_TOKEN (the INVTL Facebook Page's key) and INSTAGRAM_USER_ID in Netlify.
import { NextResponse } from "next/server";
import { canUse, currentPitlaneUser } from "@/lib/staff";
import { adminDb } from "@/lib/registrations/server";

export const dynamic = "force-dynamic";

const GRAPH = "https://graph.facebook.com/v27.0";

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

type Media = {
  id: string;
  permalink?: string;
  media_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  username?: string;
  children?: { data: Media[] };
};
type Page<T> = { data?: T[]; paging?: { next?: string }; error?: { message: string } };

const FIELDS = "permalink,media_type,media_url,thumbnail_url,children{media_type,media_url,thumbnail_url}";
const matches = (m: Media, code: string) => !!m.permalink && m.permalink.includes(`/${code}`);

async function graph<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const json = await res.json();
  if (json?.error) throw new Error(json.error.message ?? "Instagram error");
  return json as T;
}

// Walk a list of posts, newest first, until the post is found. Asks only for links so each page is quick.
async function findIn(first: string, code: string, pages = 15, stop: () => boolean = () => false): Promise<Media | null> {
  let url: string | undefined = first;
  for (let i = 0; url && i < pages && !stop(); i++) {
    const page: Page<Media> = await graph<Page<Media>>(url);
    const hit = page.data?.find((m) => matches(m, code));
    if (hit) return hit;
    url = page.paging?.next;
  }
  return null;
}

// A photographer's own copy of a collab post, which includes the whole carousel.
// Pages through their posts by link only, then loads the full photos for the one page that has it.
async function fromOwner(igId: string, token: string, username: string, code: string): Promise<Media | null> {
  const ask = async (fields: string, after: string, limit = 100) => {
    const media = `media.limit(${limit})${after ? `.after(${after})` : ""}{${fields}}`;
    const url = `${GRAPH}/${igId}?fields=${encodeURIComponent(`business_discovery.username(${username}){${media}}`)}&access_token=${token}`;
    const json = await graph<{ business_discovery?: { media?: Page<Media> & { paging?: { cursors?: { after?: string } } } } }>(url).catch(
      () => null
    );
    return json?.business_discovery?.media;
  };
  // Quick try first: collab posts are usually among the photographer's newest, so one call gets everything
  const recent = await ask(FIELDS, "", 12);
  const quick = recent?.data?.find((m) => matches(m, code));
  if (quick) return quick;

  let after = "";
  for (let i = 0; i < 5; i++) {
    const list = await ask("permalink", after);
    if (list?.data?.some((m) => matches(m, code))) {
      const full = await ask(FIELDS, after);
      return full?.data?.find((m) => matches(m, code)) ?? null;
    }
    after = list?.paging?.cursors?.after ?? "";
    if (!after || !list?.paging?.next) return null;
  }
  return null;
}

// Posts already looked up are remembered for 12 hours, so opening one again is instant
const CACHE_HOURS = 12;
type Cached = { at: number; photos: { src: string; preview: string; video: boolean }[] };
async function cacheGet(code: string): Promise<Cached["photos"] | null> {
  try {
    const { data } = await adminDb().storage.from("site-media").download(`ig-cache/${code}.json`);
    if (!data) return null;
    const c = JSON.parse(await data.text()) as Cached;
    return Date.now() - c.at < CACHE_HOURS * 3600_000 && c.photos?.length ? c.photos : null;
  } catch {
    return null;
  }
}
async function cacheSet(code: string, photos: Cached["photos"]) {
  try {
    const body = new Blob([JSON.stringify({ at: Date.now(), photos })], { type: "application/json" });
    await adminDb().storage.from("site-media").upload(`ig-cache/${code}.json`, body, { upsert: true, contentType: "application/json" });
  } catch {
    // a missed save only means the next lookup takes the normal time
  }
}

const imageOf = (m: Media) => (m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url) ?? m.media_url ?? m.thumbnail_url ?? "";

function toPhotos(m: Media) {
  const kids = m.children?.data ?? [];
  const list = (kids.length ? kids : [m]).map((k) => ({ src: imageOf(k), video: k.media_type === "VIDEO" }));
  // The cover first (it's also the first carousel photo)
  const cover = { src: imageOf(m), video: m.media_type === "VIDEO" };
  const all = [cover, ...list].filter((p) => p.src && isInstagramImage(p.src));
  return all
    .filter((p, i) => all.findIndex((q) => q.src === p.src) === i)
    .map((p) => ({ ...p, preview: `/api/instagram-photos?img=${encodeURIComponent(p.src)}` }));
}

export async function POST(req: Request) {
  if (!(await allowed())) return deny();
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const igId = process.env.INSTAGRAM_USER_ID;
  if (!token || !igId) return bad("Instagram isn't connected yet. Add the Instagram key in Netlify.", 500);

  const { url } = (await req.json().catch(() => ({}))) as { url?: string };
  const code = shortcode(String(url ?? ""));
  if (!code) return bad("That doesn't look like an Instagram post link. It should look like instagram.com/p/…");

  const t0 = Date.now();
  const cached = await cacheGet(code);
  if (cached) return NextResponse.json({ photos: cached, cached: true, ms: Date.now() - t0 });

  try {
    // Look through @theinvtl's own posts and the collab posts it accepted at the same time
    const light = encodeURIComponent("permalink,username");
    // Both searches run at once; whichever finds the post first stops the other
    let found = false;
    const stop = () => found;
    const problems: string[] = [];
    const search = (edge: string) =>
      findIn(`${GRAPH}/${igId}/${edge}?fields=${light}&limit=100&access_token=${token}`, code, 15, stop)
        .catch((e: Error) => {
          problems.push(`${edge}: ${e.message}`);
          return null;
        })
        .then((hit) => {
          if (hit) found = true;
          return hit;
        });
    type Hit = { kind: "own" | "collab"; media: Media } | null;
    const tag = (kind: "own" | "collab") => (m: Media | null): Hit => (m ? { kind, media: m } : null);
    const ownSearch = search("media").then(tag("own"));
    const collabSearch = search("collaborative_media").then(tag("collab"));
    // First search to find it wins; if one comes back empty, wait for the other
    const first: Hit = await new Promise<Hit>((resolve) => {
      let left = 2;
      const done = (h: Hit) => {
        left--;
        if (h) resolve(h);
        else if (left === 0) resolve(null);
      };
      ownSearch.then(done);
      collabSearch.then(done);
    });
    const own = first?.kind === "own" ? first.media : null;
    const collab = first?.kind === "collab" ? first.media : null;

    let media: Media | null = null;
    if (own) {
      // An INVTL post: load its photos directly
      media = await graph<Media>(`${GRAPH}/${own.id}?fields=${encodeURIComponent(FIELDS)}&access_token=${token}`);
    } else if (collab) {
      // A collab post. Instagram only gives the cover here, so get the carousel from the
      // photographer's account when it allows it.
      const full = collab.username ? await fromOwner(igId, token, collab.username, code) : null;
      media =
        full ??
        (
          await findIn(
            `${GRAPH}/${igId}/collaborative_media?fields=${encodeURIComponent("permalink,media_type,media_url,thumbnail_url")}&limit=100&access_token=${token}`,
            code
          )
        );
    }

    if (!media && problems.length) {
      const msg = problems.join(" | ");
      if (/token|session|OAuth|expired|permission/i.test(msg)) {
        return bad(`The Instagram key needs a refresh: open Meta's Graph API Explorer and click Generate Access Token. (${msg})`, 500);
      }
      return bad(`Instagram said: ${msg}`, 502);
    }
    if (!media) {
      return bad("Couldn't find that post on @theinvtl. It has to be an INVTL post or a collab INVTL accepted.", 404);
    }
    const photos = toPhotos(media);
    if (!photos.length) return bad("Instagram didn't share photos for this post. Upload the photo instead.", 404);
    await cacheSet(code, photos);
    return NextResponse.json({ photos, ms: Date.now() - t0 });
  } catch (e) {
    const msg = (e as Error).message;
    if (/token|session|OAuth|expired/i.test(msg)) {
      return bad("The Instagram key stopped working. It needs to be made again in Meta and saved in Netlify.", 500);
    }
    return bad(`Instagram said: ${msg}`, 502);
  }
}

export async function PUT(req: Request) {
  if (!(await allowed())) return deny();
  const { src } = (await req.json().catch(() => ({}))) as { src?: string };
  if (!src || !isInstagramImage(src)) return bad("Pick one of the photos from the post.");

  const res = await fetch(src, { cache: "no-store" }).catch(() => null);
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
  const res = await fetch(src, { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return new NextResponse(null, { status: 502 });
  return new NextResponse(res.body, {
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
