// Imported exclusively by the server routes. Public JSON goes through the field allowlist.
import { createClient } from "@supabase/supabase-js";
import {
  clean,
  initialData,
  latest,
  merge,
  platforms,
  readHistory,
  value,
  type Data,
  type Platform,
} from "./analytics";
import { projectUrl } from "./project-config";

type Args = Record<string, string>;
async function request(
  url: string,
  args: Args,
  headers: Record<string, string> = {},
) {
  const target = new URL(url);
  target.search = new URLSearchParams(args).toString();
  const r = await fetch(target, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(4900),
    redirect: "error",
  });
  if (!r.ok) throw Error("Source unavailable");
  return r.json();
}
async function instagram(): Promise<Data> {
  const token = process.env.IG_ACCESS_TOKEN?.trim(),
    id = process.env.IG_USER_ID?.trim();
  if (!token || !id || !/^\d+$/.test(id)) throw Error("Instagram unavailable");
  const graph = "https://graph.facebook.com/v25.0/" + id;
  const get = (path: string, args: Args) =>
    request(graph + path, args, { Authorization: "Bearer " + token });
  const until = Math.floor(Date.now() / 1000);
  const [profile, insights, media] = await Promise.all([
    get("", { fields: "followers_count,media_count" }),
    get("/insights", {
      metric: "views",
      period: "day",
      metric_type: "total_value",
      since: String(until - 30 * 86400),
      until: String(until),
    }).catch(() => null),
    get("/media", {
      fields:
        "id,caption,media_type,media_url,thumbnail_url,permalink,like_count,timestamp",
      limit: "12",
    }).catch(() => null),
  ]);
  if (value(profile?.followers_count) == null) throw Error("No follower count");
  const views = value(
    insights?.data?.find((i: any) => i.name === "views" || !i.name)?.total_value
      ?.value,
  );
  const content = (Array.isArray(media?.data) ? media.data : []).map(
    (x: any) => ({
      platform: "instagram",
      ext_id: x.id,
      title: x.caption || "",
      thumb: x.thumbnail_url || (x.media_type !== "VIDEO" ? x.media_url : null),
      url: x.permalink,
      likes: x.like_count,
      published_at: x.timestamp,
    }),
  );
  return clean({
    snapshots: [
      {
        platform: "instagram",
        followers: profile.followers_count,
        views,
        posts: profile.media_count,
        taken_at: new Date().toISOString(),
      },
    ],
    content,
    failed: views == null || !media?.data ? ["instagram"] : [],
  });
}
async function youtube(): Promise<Data> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) throw Error("YouTube unavailable");
  const get = (path: string, args: Args) =>
    request("https://www.googleapis.com/youtube/v3/" + path, args, {
      "X-Goog-Api-Key": key,
    });
  const c = (
    await get("channels", {
      part: "statistics,contentDetails",
      forHandle: process.env.YOUTUBE_CHANNEL_HANDLE?.trim() || "ashencrm",
    })
  ).items?.[0];
  if (!c?.statistics || value(c.statistics.viewCount) == null)
    throw Error("No channel totals");
  const stats = c.statistics,
    rows: any[] = [];
  let partial = false;
  try {
    const list = await get("playlistItems", {
      part: "contentDetails",
      playlistId: c.contentDetails.relatedPlaylists.uploads,
      maxResults: "12",
    });
    const ids = list.items
      .map((item: any) => item.contentDetails.videoId)
      .join(",");
    if (ids) {
      const videos = await get("videos", {
        part: "snippet,statistics",
        id: ids,
      });
      for (const v of videos.items) {
        if (v.snippet?.liveBroadcastContent === "upcoming") continue;
        rows.push({
          platform: "youtube",
          ext_id: v.id,
          title: v.snippet.title,
          views: v.statistics?.viewCount,
          likes: v.statistics?.likeCount,
          published_at: v.snippet.publishedAt,
        });
      }
    }
  } catch {
    partial = true;
  }
  return clean({
    snapshots: [
      {
        platform: "youtube",
        followers: stats.hiddenSubscriberCount ? null : stats.subscriberCount,
        views: stats.viewCount,
        posts: stats.videoCount,
        taken_at: new Date().toISOString(),
      },
    ],
    content: rows,
    failed: partial ? ["youtube"] : [],
  });
}
const readers = { instagram, youtube };
function configured(p: Platform) {
  return p === "instagram"
    ? !!(process.env.IG_ACCESS_TOKEN?.trim() && process.env.IG_USER_ID?.trim())
    : !!process.env.YOUTUBE_API_KEY?.trim();
}
// Both the daily job and the Vercel read path talk to the original database.
function storage() {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    projectUrl;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) return null;
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (url, options) =>
        fetch(url, {
          ...options,
          cache: "no-store",
          signal: AbortSignal.timeout(6000),
        }),
    },
  });
}
async function fromDatabase(db: ReturnType<typeof storage>) {
  const history = async () => {
    const rows = [];
    for (;;) {
      const { data, error } = await db
        .from("snapshots")
        .select("platform,followers,views,posts,taken_at")
        .in("platform", platforms)
        .order("taken_at", { ascending: false })
        .order("id", { ascending: false })
        .range(rows.length, rows.length + 999);
      if (error || !data) throw Error("Could not load history");
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  };
  const posts = async (p: Platform) => {
    const { data, error } = await db
      .from("content")
      .select("platform,ext_id,title,thumb,url,views,likes,published_at")
      .eq("platform", p)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(40);
    if (error) throw Error("No content");
    return data || [];
  };
  const [snapshots, ig, yt] = await Promise.all([
    history(),
    posts("instagram"),
    posts("youtube"),
  ]);
  const data = clean({ snapshots, content: [...ig, ...yt] });
  if (!data.snapshots.length) throw Error("No data");
  return data;
}
async function history() {
  try {
    const db = storage();
    if (db) return await fromDatabase(db);
  } catch {}
  try {
    return await readHistory(AbortSignal.timeout(4500));
  } catch {
    return initialData;
  }
}
const last = new Map<Platform, { at: number; data?: Data; failed: boolean }>();
const pending = new Map<Platform, Promise<Data | undefined>>();
async function current(p: Platform, manual: boolean) {
  if (!configured(p)) return;
  const previous = last.get(p);
  if (
    previous &&
    Date.now() - previous.at < (manual || previous.failed ? 120000 : 900000)
  )
    return previous.data;
  if (pending.has(p)) return pending.get(p);
  const task = readers[p]()
    .then((data) => {
      last.set(p, { at: Date.now(), data, failed: false });
      return data;
    })
    .catch(() => {
      last.set(p, { at: Date.now(), data: previous?.data, failed: true });
      return previous?.data;
    })
    .finally(() => pending.delete(p));
  pending.set(p, task);
  return task;
}
export async function statistics(manual = false): Promise<Data> {
  const [saved, live] = await Promise.all([
    history(),
    Promise.all(platforms.map((p) => current(p, manual))),
  ]);
  let data = saved;
  const failed: Platform[] = [];
  for (const [i, p] of platforms.entries()) {
    const update = live[i];
    if (
      configured(p) &&
      (last.get(p)?.failed || !update || update.failed?.includes(p))
    )
      failed.push(p);
    if (!update) continue;
    const stored = latest(data, p, "followers"),
      incoming = update.snapshots.at(-1);
    if (incoming && (!stored || incoming.taken_at >= stored.taken_at))
      data = merge(data, update);
  }
  return { ...data, offline: !!saved.offline, failed };
}

type Outcome = "saved" | "recent" | "missing" | "failed" | "partial";
let batch: Promise<Record<Platform, Outcome>> | undefined;
async function writeSnapshots(manual: boolean) {
  const db = storage();
  if (!db) throw Error("Missing database credentials");
  const update = async (p: Platform): Promise<Outcome> => {
    if (!configured(p)) return "missing";
    try {
      const { data: prior, error } = await db
        .from("snapshots")
        .select("taken_at")
        .eq("platform", p)
        .order("taken_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      const stamp = Date.parse(prior?.[0]?.taken_at || "");
      // A retry of the scheduled job skips a platform that already completed this run.
      const now = new Date();
      const cutoff = manual
        ? Date.now() - 120000
        : Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate(),
            3,
          );
      if (stamp >= cutoff) return "recent";
      const report = await readers[p]();
      if (!report.snapshots.length) throw Error("No totals");
      // Optional media errors must never prevent a valid account measurement being saved.
      const { error: saveError } = await db
        .from("snapshots")
        .insert(report.snapshots);
      if (saveError) throw saveError;
      last.set(p, { data: report, at: Date.now(), failed: false });
      if (report.content.length) {
        try {
          const { error } = await db
            .from("content")
            .upsert(report.content, { onConflict: "platform,ext_id" });
          if (error) return "partial";
        } catch {
          return "partial";
        }
      }
      return report.failed?.length ? "partial" : "saved";
    } catch {
      return "failed";
    }
  };
  const [instagram, youtube] = await Promise.all(platforms.map(update));
  return { instagram, youtube };
}
export async function recordDay(manual = false) {
  const headers = { "Cache-Control": "no-store" };
  try {
    batch ??= writeSnapshots(manual).finally(() => {
      batch = undefined;
    });
    const result = await batch;
    const ok = Object.values(result).every(
      (x) => x === "saved" || x === "recent",
    );
    return Response.json(result, { status: ok ? 200 : 503, headers });
  } catch {
    return Response.json(
      { error: "Storage unavailable" },
      { status: 503, headers },
    );
  }
}

export async function ownerStatus() {
  const keys = [
    "IG_ACCESS_TOKEN",
    "IG_USER_ID",
    "YOUTUBE_API_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "CRON_SECRET",
  ];
  const missing = keys.filter((k) => !process.env[k]?.trim());
  const db = storage();
  const latest = async (p: Platform) => {
    if (!db) return null;
    const { data, error } = await db
      .from("snapshots")
      .select("taken_at,followers,views,posts")
      .eq("platform", p)
      .order("taken_at", { ascending: false })
      .limit(1);
    if (error) throw Error("No history");
    return data?.[0] ?? null;
  };
  const [instagram, youtube] = await Promise.all(platforms.map(latest));
  return { missing, instagram, youtube };
}
