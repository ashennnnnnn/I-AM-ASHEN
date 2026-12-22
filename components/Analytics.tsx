import { useId, useRef, useState, type ReactNode } from "react";
import {
  ChartNoAxesCombined,
  ChevronLeft,
  RefreshCw,
  Eye,
  Heart,
  Film,
  ChevronDown,
} from "lucide-react";
import { SiInstagram, SiYoutube } from "react-icons/si";
import {
  day,
  measure,
  platforms,
  metrics,
  type Data,
  type Post,
  type Metric,
  type Platform,
  type Point,
} from "@/lib/analytics";
import type { InsightsState } from "./useInsights";

const names = { instagram: "Instagram", youtube: "YouTube" };
const ranges = [
  [1, "24h"],
  [7, "7d"],
  [28, "28d"],
  [90, "90d"],
  [0, "All"],
] as const;
const titles = {
  instagram: {
    followers: "Followers",
    views: "Views · 30 days",
    posts: "Posts",
  },
  youtube: {
    followers: "Subscribers",
    views: "Lifetime views",
    posts: "Videos",
  },
};
const num = (v?: number | null) =>
  v == null ? "—" : v.toLocaleString("en-IN");
function date(ms: number, clock = false) {
  return new Date(ms).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    ...(clock ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
function Brand({ p }: { p: Platform }) {
  return (
    <i aria-hidden="true" className={"ins-icon ins-" + p}>
      {p === "instagram" ? <SiInstagram /> : <SiYoutube />}
    </i>
  );
}

type Trend = ReturnType<typeof measure>;
function Delta({ trend }: { trend: Trend }) {
  const { change, percent, base } = trend;
  if (change == null) return null;
  const delta =
    (change > 0 ? "+" : change < 0 ? "−" : "") + num(Math.abs(change));
  const rate =
    percent == null
      ? ""
      : Math.abs(percent) > 0 && Math.abs(percent) < 0.05
        ? "<0.1%"
        : Math.abs(percent).toFixed(1) + "%";
  return (
    <span
      title={"Compared with " + date(base.time, true)}
      className={
        "ins-delta " + (change > 0 ? "gain" : change < 0 ? "loss" : "flat")
      }
    >
      {delta}
      {rate && <span> ({rate})</span>}
    </span>
  );
}

function Trace({
  points,
  mini = false,
  label,
}: {
  points: Point[];
  mini?: boolean;
  label: string;
}) {
  const id = "curve" + useId().replace(/[^a-z0-9]/gi, "");
  const [cursor, focus] = useState<number | null>(null);
  const last = points.length - 1;
  if (last < 1)
    return mini ? null : (
      <div className="ins-empty">
        {last < 0
          ? "No recorded values yet."
          : "The trend will appear after the next update."}
      </div>
    );
  const lo = Math.min(...points.map((d) => d.v)),
    hi = Math.max(...points.map((d) => d.v));
  const duration = points[last].time - points[0].time;
  const pos = points.map(({ time, v }, i) => ({
    x: duration ? (time - points[0].time) / duration : i / last,
    y: lo === hi ? 0.5 : 0.1 + 0.8 * (1 - (v - lo) / (hi - lo)),
  }));
  const active = cursor == null ? last : Math.min(cursor, last),
    pt = points[active];
  const path = pos
    .map(
      ({ x, y }, i) =>
        (i ? "L" : "M") + (x * 700).toFixed(2) + " " + (y * 118).toFixed(2),
    )
    .join(" ");
  const graph = (
    <svg aria-hidden="true" viewBox="0 0 700 118" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity=".005" />
        </linearGradient>
      </defs>
      {!mini &&
        [12, 59, 106].map((y) => (
          <line
            x1="0"
            x2="700"
            y1={y}
            y2={y}
            key={y}
            stroke="#ffffff20"
            strokeDasharray="3 5"
          />
        ))}
      <path d={path + "L700 118H0Z"} fill={"url(#" + id + ")"} />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={mini ? 1.9 : 2.5}
        vectorEffect="non-scaling-stroke"
        className="ins-stroke"
        pathLength={1}
      />
    </svg>
  );
  if (mini)
    return (
      <div className="ins-spark" aria-hidden="true">
        {graph}
      </div>
    );
  const select = (x: number, el: HTMLElement) => {
    const bounds = el.getBoundingClientRect(),
      ratio = (x - bounds.left) / bounds.width;
    let i = 0;
    for (let j = 1; j < pos.length; j++)
      if (Math.abs(pos[j].x - ratio) < Math.abs(pos[i].x - ratio)) i = j;
    focus(i);
  };
  return (
    <>
      <div className="ins-readout">
        <span>{date(pt.time, true)}</span>
        <b>{num(pt.v)}</b>
      </div>
      <div
        role="slider"
        aria-label={label + " history"}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={active}
        aria-valuetext={date(pt.time, true) + ", " + num(pt.v)}
        tabIndex={0}
        className="ins-plot"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          select(e.clientX, e.currentTarget);
        }}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" || e.buttons)
            select(e.clientX, e.currentTarget);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") focus(null);
        }}
        onBlur={() => focus(null)}
        onKeyDown={(e) => {
          const next = (
            {
              ArrowRight: active + 1,
              ArrowUp: active + 1,
              ArrowLeft: active - 1,
              ArrowDown: active - 1,
              Home: 0,
              End: last,
            } as Record<string, number>
          )[e.key];
          if (next == null) return;
          e.preventDefault();
          e.stopPropagation();
          focus(Math.max(0, Math.min(last, next)));
        }}
      >
        {graph}
        <i className="ins-cross" style={{ left: pos[active].x * 100 + "%" }}>
          <i style={{ top: pos[active].y * 100 + "%" }} />
        </i>
      </div>
      <div className="ins-axis">
        <span>{date(points[0].time, duration <= day * 1.5)}</span>
        <span>{date(points[last].time, duration <= day * 1.5)}</span>
      </div>
    </>
  );
}

function Strip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ins-strip" role="group" aria-label={label}>
      {children}
    </div>
  );
}
function Item({ item }: { item: Post }) {
  const [broken, setBroken] = useState(false),
    p = item.platform;
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer"
      className={"ins-post ins-" + p}
    >
      <div className="ins-thumb">
        {p === "instagram" ? <Film /> : <SiYoutube />}
        {item.thumb && !broken && (
          <img
            src={item.thumb}
            referrerPolicy="no-referrer"
            loading="lazy"
            alt=""
            onError={() => setBroken(true)}
          />
        )}
        <Brand p={p} />
      </div>
      <div className="ins-caption">
        <b>{item.title?.trim() || names[p] + " post"}</b>
        <span>
          {names[p]}
          {item.published_at && " · " + date(Date.parse(item.published_at))}
        </span>
      </div>
      <div className="ins-totals">
        {item.views != null && (
          <span>
            <Eye aria-label="Views" />
            {num(item.views)}
          </span>
        )}
        {item.likes != null && (
          <span>
            <Heart aria-label="Likes" />
            {num(item.likes)}
          </span>
        )}
      </div>
    </a>
  );
}
function Content({ data }: { data: Data }) {
  const [filter, choose] = useState<Platform | "all">("all"),
    [limit, more] = useState(5);
  const items = data.content.filter(
    (d) => filter === "all" || filter === d.platform,
  );
  return (
    <section className="ins-content">
      <div className="ins-section">
        <h3>Recent content</h3>
        <Strip label="Filter content">
          {(["all", ...platforms] as const).map((p) => (
            <button
              key={p}
              aria-pressed={p === filter}
              onClick={() => {
                choose(p);
                more(5);
              }}
            >
              {p === "all" ? "All" : names[p]}
            </button>
          ))}
        </Strip>
      </div>
      {!items.length && (
        <div className="ins-empty">No recent posts available.</div>
      )}
      {items.slice(0, limit).map((item) => (
        <Item
          item={item}
          key={item.platform + item.ext_id + (item.thumb || "")}
        />
      ))}
      {limit < items.length && (
        <button className="ins-more" onClick={() => more((n) => n + 10)}>
          Show more <ChevronDown />
        </button>
      )}
    </section>
  );
}

export default function Analytics({
  insights,
  fromProject,
}: {
  insights: InsightsState;
  fromProject?: () => void;
}) {
  const { data, feed, busy, notice, reload } = insights;
  const [full, expand] = useState(
      () =>
        !!fromProject ||
        (typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("analytics") ===
            "full"),
    ),
    [days, period] = useState(7);
  const [chosen, choose] = useState<[Platform, Metric]>([
    "instagram",
    "followers",
  ]);
  const [p, k] = chosen;
  const selected = measure(data, p, k, days);
  const root = useRef<HTMLDivElement>(null);
  const toggle = (next: boolean) => {
    if (!next && fromProject) {
      fromProject();
      return;
    }
    root.current?.closest(".sheet-body")?.scrollTo({ top: 0 });
    expand(next);
    requestAnimationFrame(() =>
      root.current
        ?.querySelector<HTMLButtonElement>(next ? ".ins-back" : ".ins-open")
        ?.focus({ preventScroll: true }),
    );
  };
  const both =
    feed.instagramFollowers != null && feed.subscriberCount != null
      ? feed.instagramFollowers + feed.subscriberCount
      : null;
  const oldest = Math.min(
    ...platforms.map(
      (pl) => measure(data, pl, "followers", days).now?.time || Infinity,
    ),
  );
  const stamp = Number.isFinite(oldest) ? date(oldest, true) : null;
  const reloadButton = (
    <button
      type="button"
      className="ins-reload"
      title="Refresh now"
      aria-label="Refresh now"
      disabled={busy}
      onClick={() => reload(true)}
    >
      <RefreshCw />
    </button>
  );
  const title = names[p] + " " + titles[p][k].toLowerCase();
  return (
    <div ref={root} className={"insights " + (full ? "ins-full" : "ins-mini")}>
      {full && (
        <div className="ins-toolbar">
          <button
            className="ins-back"
            onClick={() => toggle(false)}
            aria-label={fromProject ? "Back to projects" : "Back to overview"}
          >
            <ChevronLeft />
            <span>{fromProject ? "Projects" : "Overview"}</span>
          </button>
          <Strip label="Growth period">
            {ranges.map(([n, label]) => (
              <button
                key={n}
                aria-pressed={n === days}
                onClick={() => period(n)}
              >
                {label}
              </button>
            ))}
          </Strip>
          {reloadButton}
        </div>
      )}
      <div className="ins-header">
        <div>
          <h2>Combined audience</h2>
          <strong>{num(both)}</strong>
        </div>
        <div className="ins-fresh">
          <span role="status" aria-live="polite">
            {busy
              ? "Checking for updates…"
              : notice === "Checked for updates"
                ? notice
                : stamp
                  ? Date.now() - oldest > 3 * day
                    ? "Last saved"
                    : "Updated"
                  : "Awaiting data"}
            {stamp && (
              <time dateTime={new Date(oldest).toISOString()}>{stamp}</time>
            )}
          </span>
          {!full && reloadButton}
        </div>
      </div>
      {notice && notice !== "Checked for updates" && (
        <div className="ins-notice" role="status">
          {notice}
        </div>
      )}
      <div className="ins-pair">
        {platforms.map((pl) => {
          const m = measure(data, pl, "followers", 7);
          return (
            <section className={"ins-channel ins-" + pl} key={pl}>
              <h3>
                <Brand p={pl} />
                {names[pl]}
              </h3>
              {!full ? (
                <button
                  type="button"
                  className="ins-summary"
                  aria-label={"Explore " + names[pl] + " analytics"}
                  onClick={() => {
                    choose([pl, "followers"]);
                    toggle(true);
                  }}
                >
                  <span>{titles[pl].followers}</span>
                  <b>{num(m.now?.v)}</b>
                  <Trace points={m.points} mini label={names[pl]} />
                  <span className="ins-week">
                    <Delta trend={m} />
                    <span>7 days</span>
                  </span>
                </button>
              ) : (
                metrics.map((metric) => {
                  const trend = measure(data, pl, metric, days),
                    label = titles[pl][metric];
                  return (
                    <button
                      className="ins-measure"
                      key={metric}
                      aria-label={
                        names[pl] + " " + label + ", " + num(trend.now?.v)
                      }
                      aria-pressed={pl === p && metric === k}
                      title={
                        trend.now
                          ? label + " · " + date(trend.now.time, true)
                          : "No saved value"
                      }
                      onClick={() => choose([pl, metric])}
                    >
                      <span>{label}</span>
                      <b>{num(trend.now?.v)}</b>
                      <Delta trend={trend} />
                    </button>
                  );
                })
              )}
            </section>
          );
        })}
      </div>
      {!full ? (
        <button className="ins-open" onClick={() => toggle(true)}>
          <ChartNoAxesCombined />
          Full analytics
        </button>
      ) : (
        <>
          <section className={"ins-trend ins-" + p} aria-label="Trend">
            <div className="ins-heading">
              <h3>
                {names[p]} <span>·</span> {titles[p][k]}
              </h3>
            </div>
            <Trace
              key={[p, k, days].join("-")}
              points={selected.points}
              label={title}
            />
            {!selected.base && selected.points.length > 1 && (
              <div className="ins-missing">
                History starts {date(selected.points[0].time)}. No full{" "}
                {days === 1 ? "24-hour" : days + "-day"} comparison yet.
              </div>
            )}
          </section>
          <div className="ins-footnote">
            Audience adds followers and subscribers. One person can count twice.
            Changes compare saved totals over the selected period.
          </div>
          <Content data={data} />
        </>
      )}
    </div>
  );
}
