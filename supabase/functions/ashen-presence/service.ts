// Shared by the Next.js route and the private preview's Supabase function.
// Only known providers are contacted. No caller-supplied URLs are fetched.
export const channel = "UCpJkgjEAxWsG3ANzVtd-efw";
const defaultRiot = "imissher#Ashen";
const defaultKick = "ashencrm";
const tiers = [
  "Iron",
  "Bronze",
  "Silver",
  "Gold",
  "Platinum",
  "Diamond",
  "Ascendant",
  "Immortal",
];
export type MatchSummary = {
  games: number;
  kills: number;
  deaths: number;
  assists: number;
};
export type Rank = {
  riot: string;
  tier: number;
  name: string;
  rr: number | null;
  peakTier: number | null;
  peak: string | null;
  kda: MatchSummary | null;
  checkedAt: string;
  stale: boolean;
  source: "RadianiteDB" | "Vaccie";
};
export type Stream = {
  platform: "YouTube" | "Kick";
  title: string;
  url: string;
  thumbnail: string;
};
export type LiveCheck = {
  youtube: Stream | false | null;
  kick: Stream | false | null;
  checkedAt: string;
};
export type Config = {
  url: string;
  key: string;
  youtubeKey?: string;
  kickId?: string;
  kickSecret?: string;
};
type Profile = { riot: string; slug: string };

const pending = new Map<string, { until: number; value: Promise<unknown> }>();
function cached<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const prior = pending.get(key);
  if (prior && prior.until > Date.now()) return prior.value as Promise<T>;
  const entry = { until: Date.now() + ttl, value: fn() };
  pending.set(key, entry);
  entry.value.catch(() => {
    if (pending.get(key) === entry) pending.delete(key);
  });
  return entry.value;
}
async function http(url: string, timeout = 6000, opts: RequestInit = {}) {
  const res = await fetch(url, {
    cache: "no-store",
    ...opts,
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) {
    await res.body?.cancel();
    throw Error("Provider unavailable");
  }
  return res;
}
async function profile(config: Config): Promise<Profile> {
  return cached("profile", 60_000, async () => {
    try {
      const [row] = await (
        await http(
          config.url +
            "/rest/v1/os_settings?id=eq.1&select=data->riot,data->kick",
          3000,
          { headers: { apikey: config.key } },
        )
      ).json();
      const riot = String(row?.riot ?? defaultRiot).trim();
      const slug =
        String(row?.kick ?? "https://kick.com/" + defaultKick)
          .trim()
          .match(
            /^https:\/\/(?:www\.)?kick\.com\/([a-z0-9_-]{1,40})\/?(?:[?#].*)?$/i,
          )?.[1]
          ?.toLowerCase() || "";
      return { riot, slug };
    } catch {
      return { riot: defaultRiot, slug: defaultKick };
    }
  });
}
function label(n: number): string | null {
  if (n === 0) return "Unranked";
  if (n === 27) return "Radiant";
  return Number.isInteger(n) && n >= 3 && n <= 26
    ? tiers[Math.floor(n / 3) - 1] + " " + ((n % 3) + 1)
    : null;
}
export function readMatches(matches: unknown): MatchSummary | null {
  if (!Array.isArray(matches)) return null;
  const result = { games: 0, kills: 0, deaths: 0, assists: 0 },
    seen = new Set<string>();
  const ranked = matches
    .filter((m) => m?.modeKey === "competitive")
    .sort((a, b) => b.timestamp - a.timestamp);
  for (const m of ranked) {
    if (
      !m.matchId ||
      seen.has(m.matchId) ||
      !/^\d{1,3}\/\d{1,3}\/\d{1,3}$/.test(m.kda)
    )
      continue;
    seen.add(m.matchId);
    const [k, d, a] = m.kda.split("/").map(Number);
    result.kills += k;
    result.deaths += d;
    result.assists += a;
    if (++result.games === 10) break;
  }
  return result.games ? result : null;
}
export function parseRank(d: any, riot: string): Rank | null {
  if (
    d?.playerInfo?.name?.toLowerCase() !== riot.toLowerCase() ||
    d?.playerInfo?.region?.toLowerCase() !== "ap"
  )
    return null;
  const tier = d.rankInfo?.currentTier ?? d.rankInfo?.tier,
    name = label(tier);
  if (!name) return null;
  const rr = d.rankInfo?.currentRR ?? d.rankInfo?.rr,
    peakTier = d.peakRankInfo?.tier;
  const peak = peakTier >= tier ? label(peakTier) : null;
  return {
    riot,
    name,
    tier,
    rr: tier > 0 && Number.isSafeInteger(rr) && rr >= 0 ? rr : null,
    peak,
    peakTier: peak ? peakTier : null,
    kda: readMatches(
      d.allMatches ??
        d.statsByMode?.competitive?.matchHistory ??
        d.matchHistory,
    ),
    checkedAt: new Date().toISOString(),
    stale: d.dataStale === true,
    source: "RadianiteDB",
  };
}
export function parseText(text: string, riot: string): Rank | null {
  const m = text
    .trim()
    .match(/^([a-z]+(?: [123])?)(?: #\d+)?,\s*RR:\s*(\d+)\b/i);
  if (!m) return null;
  const tier = Array.from({ length: 28 }, (_, i) => i).find(
    (n) => label(n)?.toLowerCase() === m[1].toLowerCase(),
  );
  if (!tier) return null;
  return {
    riot,
    name: label(tier)!,
    tier,
    rr: Number(m[2]),
    peak: null,
    peakTier: null,
    kda: null,
    checkedAt: new Date().toISOString(),
    stale: false,
    source: "Vaccie",
  };
}
async function getRank(riot: string): Promise<Rank | null> {
  const parts = riot.match(/^([^/#?]{1,32})#([a-zA-Z0-9]{1,8})$/);
  if (!parts || [".", ".."].includes(parts[1])) return null;
  const path =
    encodeURIComponent(parts[1]) + "/" + encodeURIComponent(parts[2]);
  try {
    const r = await http(
      "https://www.radianitedb.lol/api/stats/" + path,
      12000,
    );
    const stats = parseRank(await r.json(), riot);
    if (stats) return stats;
  } catch {}
  try {
    const r = await http(
      "https://vaccie.pythonanywhere.com/mmr/" + path + "/AP",
      5000,
    );
    return parseText(await r.text(), riot);
  } catch {
    return null;
  }
}
const clean = (str: unknown) =>
  typeof str === "string" ? str.trim().slice(0, 160) : "";
function youtubeVideo(id: string, title: string): Stream | null {
  if (!/^[\w-]{11}$/.test(id)) return null;
  return {
    platform: "YouTube",
    title: clean(title) || "Watch ASHEN live",
    url: "https://www.youtube.com/watch?v=" + id,
    thumbnail: "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg",
  };
}
// A replay, premiere waiting room or unrelated recommended stream must never light the badge.
export function readYouTube(
  html: string,
  expected = channel,
): Stream | false | null {
  const canonical = html.match(
    /<link\s+rel="canonical"\s+href="([^"]+)"/i,
  )?.[1];
  const marker = html.match(
    /ytInitialPlayerResponse\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/,
  );
  if (!marker)
    return canonical === "https://www.youtube.com/channel/" + expected
      ? false
      : null;
  try {
    const player = JSON.parse(marker[1]),
      v = player?.videoDetails,
      broadcast =
        player?.microformat?.playerMicroformatRenderer?.liveBroadcastDetails;
    if (!v || v.channelId !== expected || !v.videoId) return null;
    if (
      broadcast?.endTimestamp ||
      v.isUpcoming ||
      broadcast?.isLiveNow === false ||
      v.isLive === false
    )
      return false;
    if (v.isLive !== true && broadcast?.isLiveNow !== true) return false;
    return youtubeVideo(v.videoId, v.title);
  } catch {
    return null;
  }
}
async function checkYoutube(apiKey?: string) {
  try {
    const page = await http("https://www.youtube.com/@ashencrm/live", 6500, {
      headers: { "Accept-Language": "en-US" },
    });
    const live = readYouTube(await page.text());
    if (live !== null) return live;
  } catch {}
  if (!apiKey) return null;
  // The optional Data API search has its own quota, so cache search results independently.
  return cached("youtube-api", 900_000, async () => {
    const params = new URLSearchParams({
      part: "snippet",
      channelId: channel,
      eventType: "live",
      type: "video",
      maxResults: "1",
      key: apiKey,
    });
    const items = (
      await (
        await http(
          "https://www.googleapis.com/youtube/v3/search?" + params,
          4000,
        )
      ).json()
    ).items;
    if (!Array.isArray(items)) return null;
    if (!items.length) return false as const;
    const v = items[0];
    if (
      v.snippet?.channelId !== channel ||
      v.snippet.liveBroadcastContent !== "live"
    )
      return null;
    return youtubeVideo(v.id?.videoId, v.snippet.title);
  });
}
export function readKick(d: any, slug: string): Stream | false | null {
  const data = Array.isArray(d?.data)
    ? d.data.find((v: any) => v?.slug === slug)
    : d;
  if (!data || data.slug !== slug) return null;
  const stream = data.stream ?? data.livestream;
  if (data.livestream === null || stream?.is_live === false) return false;
  if (stream?.is_live !== true) return null;
  const thumb = stream.thumbnail?.url ?? stream.thumbnail;
  return {
    platform: "Kick",
    title:
      clean(data.stream_title || stream.session_title) || "Watch ASHEN live",
    url: "https://kick.com/" + slug,
    thumbnail:
      typeof thumb === "string" &&
      /^https:\/\/(?:[\w-]+\.)*kick\.com\//i.test(thumb)
        ? thumb
        : "",
  };
}
async function checkKick(slug: string, c: Config) {
  if (!slug) return null;
  if (c.kickId && c.kickSecret)
    try {
      const token = await cached("kick-token", 1800000, async () => {
        const body = new URLSearchParams({
          grant_type: "client_credentials",
          client_id: c.kickId!,
          client_secret: c.kickSecret!,
        });
        return (
          await (
            await http("https://id.kick.com/oauth/token", 3000, {
              method: "POST",
              body,
            })
          ).json()
        ).access_token;
      });
      const r = await http(
        "https://api.kick.com/public/v1/channels?slug=" + slug,
        3500,
        { headers: { Authorization: "Bearer " + token } },
      );
      const state = readKick(await r.json(), slug);
      if (state !== null) return state;
    } catch {
      pending.delete("kick-token");
    }
  const r = await http("https://kick.com/api/v2/channels/" + slug);
  return readKick(await r.json(), slug);
}
export function status(view: string, c: Config) {
  const rank = view === "rank";
  return cached<Rank | LiveCheck | null>(
    rank ? "rank" : "live",
    rank ? 300_000 : 60_000,
    async () => {
      if (rank) return getRank((await profile(c)).riot);
      const [youtube, kick] = await Promise.all([
        checkYoutube(c.youtubeKey).catch(() => null),
        profile(c)
          .then((p) => checkKick(p.slug, c))
          .catch(() => null),
      ]);
      return { youtube, kick, checkedAt: new Date().toISOString() };
    },
  );
}
