import type { Feed } from "./data";
import { projectUrl, projectPublishableKey } from "./project-config";
import seed from "./analytics-snapshot.json";
export const platforms = ["instagram", "youtube"] as const;
export const metrics = ["followers", "views", "posts"] as const;
export type Platform = (typeof platforms)[number];
export type Metric = (typeof metrics)[number];
export type Snapshot = { platform: Platform; taken_at: string } & Record<
  Metric,
  number | null
>;
export type Post = {
  platform: Platform;
  ext_id: string;
  title: string;
  url: string;
  thumb: string | null;
  views: number | null;
  likes: number | null;
  published_at: string;
};
export type Data = {
  snapshots: Snapshot[];
  content: Post[];
  offline?: boolean;
  failed?: Platform[];
};
export const iso = (v: unknown) =>
  typeof v === "string" && Number.isFinite(Date.parse(v))
    ? new Date(v).toISOString()
    : "";
export function value(x: unknown) {
  const n = typeof x === "string" && /^\d+$/.test(x) ? Number(x) : x;
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : null;
}
function publicUrl(raw: unknown, allowed: string[]) {
  if (typeof raw !== "string" || raw.length > 4096) return "";
  try {
    const u = new URL(raw);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      allowed.some((d) => u.hostname === d || u.hostname.endsWith("." + d))
    )
      return u.href;
  } catch {}
  return "";
}
export function clean(raw: any): Data {
  const snapshots: Snapshot[] = [],
    content: Post[] = [];
  for (const row of Array.isArray(raw?.snapshots) ? raw.snapshots : []) {
    if (!platforms.includes(row?.platform)) continue;
    const taken_at = iso(row.taken_at);
    if (!taken_at) continue;
    const followers = value(row.followers),
      views = value(row.views),
      posts = value(row.posts);
    if (followers != null || views != null || posts != null)
      snapshots.push({
        platform: row.platform,
        taken_at,
        followers,
        views,
        posts,
      });
  }
  for (const row of Array.isArray(raw?.content) ? raw.content : []) {
    if (!platforms.includes(row?.platform)) continue;
    const yt = row.platform === "youtube",
      id = String(row.ext_id || "");
    if (!(yt ? /^[\w-]{11}$/ : /^\d{5,32}$/).test(id)) continue;
    const url = yt
      ? "https://www.youtube.com/watch?v=" + id
      : publicUrl(row.url, ["instagram.com"]).split(/[?#]/)[0];
    if (!url) continue;
    const thumb = yt
      ? "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"
      : publicUrl(row.thumb, [
          "cdninstagram.com",
          "fbcdn.net",
          "instagram.com",
        ]) || null;
    content.push({
      platform: row.platform,
      ext_id: id,
      title: String(row.title || "").slice(0, 180),
      url,
      thumb,
      views: value(row.views),
      likes: value(row.likes),
      published_at: iso(row.published_at),
    });
  }
  return {
    snapshots: snapshots.sort((a, b) => a.taken_at.localeCompare(b.taken_at)),
    content: content.sort((a, b) =>
      b.published_at.localeCompare(a.published_at),
    ),
    offline: raw?.offline === true,
    failed: platforms.filter((p) => raw?.failed?.includes?.(p)),
  };
}
export const initialData: Data = { ...clean(seed), offline: true };
export function merge(a: Data, b: Data): Data {
  const rows = new Map<string, Snapshot>(),
    items = new Map<string, Post>();
  for (const row of [...a.snapshots, ...b.snapshots])
    rows.set(row.platform + row.taken_at, row);
  for (const row of [...a.content, ...b.content]) {
    const key = row.platform + row.ext_id,
      old = items.get(key);
    items.set(key, {
      ...row,
      views: row.views ?? old?.views ?? null,
      likes: row.likes ?? old?.likes ?? null,
      thumb: row.thumb ?? old?.thumb ?? null,
    });
  }
  return clean({
    snapshots: [...rows.values()],
    content: [...items.values()],
    offline: b.offline,
    failed: b.failed,
  });
}
export function latest(data: Data, p: Platform, k: Metric) {
  for (let i = data.snapshots.length - 1; i >= 0; i--) {
    const r = data.snapshots[i];
    if (r.platform === p && r[k] != null) return r;
  }
}
export function feedFrom(data: Data): Feed {
  const ig = latest(data, "instagram", "followers"),
    yt = latest(data, "youtube", "followers");
  return {
    instagramFollowers: ig?.followers ?? null,
    subscriberCount: yt?.followers ?? null,
    cachedAt: ig?.taken_at,
    videos: data.content
      .filter((c) => c.platform === "youtube")
      .slice(0, 12)
      .map((v) => ({
        id: v.ext_id,
        title: v.title,
        url: v.url,
        views: v.views,
        published: v.published_at,
        thumbnail: v.thumb || "",
      })),
  };
}
export type Point = { time: number; v: number };
export const day = 86400000;
export function measure(data: Data, p: Platform, k: Metric, days: number) {
  const points: Point[] = data.snapshots
    .filter((r) => r.platform === p && r[k] != null)
    .map((r) => ({ time: Date.parse(r.taken_at), v: r[k]! }));
  const now = points.at(-1),
    target = now ? now.time - days * day : 0;
  // Daily runs may drift by minutes. Don't substitute a distant date for a missing baseline.
  const nearest = days
    ? points
        .slice(0, -1)
        .reduce<Point | undefined>(
          (best, r) =>
            !best || Math.abs(r.time - target) < Math.abs(best.time - target)
              ? r
              : best,
          undefined,
        )
    : points[0];
  const base =
    nearest &&
    nearest !== now &&
    (!days || Math.abs(nearest.time - target) <= day * 0.49)
      ? nearest
      : undefined;
  const change = base ? now!.v - base.v : null;
  const percent = base && base.v > 0 ? (100 * change!) / base.v : null;
  const visible = days
    ? points.filter((r) => r.time >= (base?.time ?? target))
    : points;
  return { now, base, change, percent, points: visible };
}
export async function readHistory(signal?: AbortSignal): Promise<Data> {
  const root = process.env.NEXT_PUBLIC_SUPABASE_URL || projectUrl;
  const apikey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || projectPublishableKey;
  const res = await fetch(root + "/functions/v1/ashen-insights", {
    headers: { apikey },
    signal,
    credentials: "omit",
    cache: "no-store",
  });
  if (!res.ok) throw Error("History unavailable");
  const d = clean(await res.json());
  if (!d.snapshots.length) throw Error("No saved statistics");
  return d;
}
