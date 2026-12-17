import { NextResponse } from "next/server";
import { emptyFeed, Feed, Video } from "@/lib/data";
export const dynamic = "force-dynamic";
let cache: Feed | null = null;
let refreshed = 0;
let pending: Promise<Feed> | null = null;
const key = process.env.YOUTUBE_API_KEY;
async function yt(endpoint: string, params: Record<string, string>) {
  const u = new URL("https://www.googleapis.com/youtube/v3/" + endpoint);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("key", key || "");
  const r = await fetch(u, { next: { revalidate: 900 } });
  if (!r.ok) throw Error("YouTube unavailable");
  return r.json();
}
function toVideo(x: any): Video {
  return {
    id: typeof x.id === "string" ? x.id : x.id.videoId,
    title: x.snippet.title,
    thumbnail:
      x.snippet.thumbnails?.high?.url ||
      x.snippet.thumbnails?.medium?.url ||
      "",
    url:
      "https://www.youtube.com/watch?v=" +
      (typeof x.id === "string" ? x.id : x.id.videoId),
    published: x.snippet.publishedAt,
    views:
      x.statistics?.viewCount == null ? null : Number(x.statistics.viewCount),
  };
}
async function load() {
  const out: Feed = { ...emptyFeed, videos: [] };
  try {
    const u = new URL(
      "/api/stats",
      process.env.ANALYTICS_URL || "https://ashenanalytics.vercel.app",
    );
    const r = await fetch(u, { next: { revalidate: 900 } });
    if (!r.ok) throw Error();
    const d = await r.json();
    if (Array.isArray(d.snapshots)) {
      const y = d.snapshots.filter((x: any) => x.platform === "youtube").at(-1),
        i = d.snapshots.filter((x: any) => x.platform === "instagram").at(-1);
      out.subscriberCount = y?.followers ?? null;
      out.instagramFollowers = i?.followers ?? null;
    }
    if (Array.isArray(d.content))
      out.videos = d.content
        .filter((x: any) => x.platform === "youtube")
        .slice(0, 12)
        .map((x: any) => ({
          id: x.ext_id,
          title: x.title,
          thumbnail: x.thumb,
          url: x.url,
          published: x.published_at,
          views: x.views,
        }));
  } catch {}
  if (key) {
    try {
      const c = (
        await yt("channels", {
          part: "statistics,contentDetails",
          forHandle: process.env.YOUTUBE_CHANNEL_HANDLE || "ashencrm",
        })
      ).items?.[0];
      if (!c) throw Error();
      out.subscriberCount = Number(c.statistics.subscriberCount);
      const list = await yt("playlistItems", {
        part: "contentDetails",
        playlistId: c.contentDetails.relatedPlaylists.uploads,
        maxResults: "12",
      });
      const ids = list.items
        .map((x: any) => x.contentDetails.videoId)
        .join(",");
      if (ids) {
        const v = await yt("videos", {
          part: "snippet,statistics,liveStreamingDetails",
          id: ids,
        });
        out.videos = v.items
          .filter((x: any) => x.snippet.liveBroadcastContent !== "upcoming")
          .map(toVideo);
      }
      try {
        const active = await yt("search", {
          part: "snippet",
          channelId: c.id,
          type: "video",
          eventType: "live",
          maxResults: "1",
        });
        out.live = active.items?.[0] ? toVideo(active.items[0]) : null;
        out.status = out.live ? "live" : "offline";
        out.checkedAt = new Date().toISOString();
      } catch {
        out.status = "unknown";
      }
    } catch {}
  }
  return out;
}
export async function GET() {
  if (!cache || Date.now() - refreshed > 900000) {
    if (!pending)
      pending = load()
        .then((v) => {
          cache = v;
          refreshed = Date.now();
          return v;
        })
        .finally(() => {
          pending = null;
        });
    await pending;
  }
  return NextResponse.json(cache || emptyFeed, {
    headers: {
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=60",
    },
  });
}
