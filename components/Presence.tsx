import { useEffect, useState } from "react";
import { SiYoutube, SiKick, SiValorant } from "react-icons/si";
import type {
  Stream,
  LiveCheck,
  Rank,
} from "@/supabase/functions/ashen-presence/service";
import { projectUrl, projectPublishableKey } from "@/lib/project-config";
import snapshot from "@/lib/last-rank.json";

const preview = process.env.NEXT_PUBLIC_GLASS_PREVIEW === "true";
const edge =
  (process.env.NEXT_PUBLIC_SUPABASE_URL || projectUrl) +
  "/functions/v1/ashen-presence";
const apiKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || projectPublishableKey;
async function read<T>(view: "rank" | "live", signal: AbortSignal): Promise<T> {
  const endpoint = preview ? edge : "/api/presence";
  const result = await fetch(endpoint + "?view=" + view, {
    signal,
    headers: preview ? { apikey: apiKey } : {},
    credentials: "omit",
  });
  if (!result.ok) throw Error("No status");
  return result.json();
}

function poll(
  refresh: (signal: AbortSignal) => Promise<void>,
  delay: number,
  timeout: number,
) {
  let stopped = false,
    active: AbortController | null = null,
    last = -Infinity,
    timer: ReturnType<typeof setTimeout>;
  async function update() {
    if (stopped || document.hidden || active) return;
    clearTimeout(timer);
    const remaining = last + delay - Date.now();
    if (remaining > 0) {
      timer = setTimeout(update, remaining);
      return;
    }
    last = Date.now();
    active = new AbortController();
    const stop = setTimeout(() => active?.abort(), timeout);
    try {
      await refresh(active.signal);
    } finally {
      active = null;
      clearTimeout(stop);
      if (!stopped)
        timer = setTimeout(update, Math.max(0, delay - (Date.now() - last)));
    }
  }
  void update();
  document.addEventListener("visibilitychange", update);
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", update);
    clearTimeout(timer);
    active?.abort();
  };
}

export function usePresence(riot: string, kick: string) {
  const [live, setLive] = useState<LiveCheck | null>(null);
  const [rank, setRank] = useState<Rank | null>(
    riot === snapshot.riot ? (snapshot as Rank) : null,
  );
  useEffect(() => {
    let closed = false;
    const clear = poll(
      async (signal) => {
        const next = await read<LiveCheck>("live", signal).catch(() => null);
        if (!closed) setLive(next);
      },
      90000,
      20500,
    );
    return () => {
      closed = true;
      clear();
    };
  }, [kick]);
  useEffect(() => {
    let closed = false;
    const clear = poll(
      async (signal) => {
        const next = await read<Rank>("rank", signal).catch(() => null);
        if (closed) return;
        setRank((old) => {
          const known =
            old?.riot === riot
              ? old
              : riot === snapshot.riot
                ? (snapshot as Rank)
                : null;
          if (!next || next.riot !== riot)
            return known ? { ...known, stale: true } : null;
          if (next.source === "Vaccie" && known)
            return {
              ...next,
              peak: known.peak,
              peakTier: known.peakTier,
              kda: known.kda,
            };
          return next;
        });
      },
      300000,
      26000,
    );
    return () => {
      closed = true;
      clear();
    };
  }, [riot]);
  const streams = [live?.youtube, live?.kick].filter(
    (v): v is Stream =>
      !!v &&
      ((v.platform === "YouTube" &&
        /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(v.url)) ||
        (v.platform === "Kick" &&
          /^https:\/\/kick\.com\/[a-z0-9_-]+$/.test(v.url) &&
          kick
            .toLowerCase()
            .replace(/\/$/, "")
            .replace("www.", "")
            .split(/[?#]/)[0] === v.url)),
  );
  return { streams, rank: rank?.riot === riot ? rank : null };
}

export function LiveLinks({
  streams,
  active = true,
}: {
  streams: Stream[];
  active?: boolean;
}) {
  return (
    <div className="live-links">
      {streams.map((s) => (
        <a
          key={s.platform}
          draggable={false}
          tabIndex={active ? 0 : -1}
          className={"on-air " + s.platform.toLowerCase()}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={"Watch live on " + s.platform}
        >
          {s.platform === "Kick" ? <SiKick /> : <SiYoutube />}Live on{" "}
          {s.platform}
        </a>
      ))}
    </div>
  );
}
export function BroadcastCard({
  streams,
  active,
}: {
  streams: Stream[];
  active: boolean;
}) {
  const s = streams[0],
    both = streams.length > 1;
  const content = (
    <>
      {s.thumbnail && (
        <img
          className="cover"
          key={s.thumbnail}
          src={s.thumbnail}
          alt=""
          draggable={false}
          onError={(e) => (e.currentTarget.hidden = true)}
        />
      )}
      <span className="broadcast-mark">
        {s.platform === "Kick" ? <SiKick /> : <SiYoutube />}
        {both ? "Live on both channels" : "Live on " + s.platform}
      </span>
      <strong>
        {both ? "Watch ASHEN live" : s.title.replace(/^🔴\s*/u, "")}
      </strong>
    </>
  );
  if (both)
    return (
      <section className="slide broadcast simulcast" aria-hidden={!active}>
        {content}
        <LiveLinks streams={streams} active={active} />
      </section>
    );
  return (
    <a
      href={s.url}
      aria-label={"Watch live on " + s.platform + " · " + s.title}
      target="_blank"
      rel="noopener noreferrer"
      className={"slide broadcast " + s.platform.toLowerCase()}
      tabIndex={active ? 0 : -1}
      aria-hidden={!active}
      draggable={false}
    >
      {content}
      <span className="broadcast-cta">Watch live</span>
    </a>
  );
}

export function kdaText(rank: Rank) {
  const s = rank?.kda;
  return s
    ? s.deaths === 0
      ? "Perfect"
      : ((s.kills + s.assists) / s.deaths).toFixed(2)
    : "—";
}
export function rankNote(rank: Rank) {
  if (!rank) return "";
  if (rank.stale)
    return (
      "Saved " +
      new Date(rank.checkedAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      })
    );
  if (rank.source === "Vaccie") return "Saved match stats";
  return "";
}
export function RankCard({
  riot,
  rank,
  active,
  open,
}: {
  riot: string;
  rank: Rank | null;
  active: boolean;
  open: (el: HTMLElement) => void;
}) {
  const stats = rank?.kda;
  const note = rankNote(rank);
  return (
    <button
      className="slide valor-profile"
      aria-hidden={!active}
      tabIndex={active ? 0 : -1}
      onClick={(e) => open(e.currentTarget)}
    >
      <span className="val-head">
        <span className="val-id">
          <SiValorant />
          {riot || "ASHEN"}
        </span>
        {note && <span className="val-note">{note}</span>}
      </span>
      {rank ? (
        <>
          <span className="val-pair">
            <span>
              <img src={"/ranks/" + rank.tier + ".png"} alt="" />
              <span>
                <small>
                  Current{rank.rr != null ? " · " + rank.rr + " RR" : ""}
                </small>
                <b>{rank.name}</b>
              </span>
            </span>
            <span>
              {rank.peakTier != null && (
                <img src={"/ranks/" + rank.peakTier + ".png"} alt="" />
              )}
              <span>
                <small>Peak rank</small>
                <b>{rank.peak || "—"}</b>
              </span>
            </span>
          </span>
          <span className="val-numbers">
            <span>
              <b>{kdaText(rank)}</b> KDA
            </span>
            {stats && (
              <span className="val-matchline">
                <b>
                  {stats.kills} / {stats.deaths} / {stats.assists}
                </b>
                <small>
                  Last {stats.games} ranked{" "}
                  {stats.games === 1 ? "game" : "games"}
                </small>
              </span>
            )}
          </span>
        </>
      ) : (
        <span className="val-empty">
          <b>Valorant</b>
          <span>View player settings</span>
        </span>
      )}
    </button>
  );
}
