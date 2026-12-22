import { useEffect, useState } from "react";
import { SiDiscord, SiInstagram, SiYoutube } from "react-icons/si";
import type { AppName } from "./Icons";
import { insta, youtube } from "./Panels";
import { type Feed } from "@/lib/data";
import { feedFrom, initialData } from "@/lib/analytics";
import { discordCode, readDiscord, type ServerCounts } from "@/lib/discord";

const snapshot = feedFrom(initialData);
const interval = 5 * 60 * 1000;
function useServerCounts(code: string | null) {
  const [result, set] = useState<{
    code: string;
    value: ServerCounts;
    stale: boolean;
  } | null>(null);
  useEffect(() => {
    if (!code) return;
    let closed = false,
      active: AbortController | undefined,
      lastRequest = -Infinity;
    let timer: ReturnType<typeof setTimeout>;
    async function update() {
      if (closed || document.hidden || active) return;
      clearTimeout(timer);
      const remaining = lastRequest + interval - Date.now();
      if (remaining > 0) {
        timer = setTimeout(update, remaining);
        return;
      }
      lastRequest = Date.now();
      const controller = new AbortController();
      active = controller;
      const timeout = setTimeout(() => controller.abort(), 9000);
      try {
        const value = await readDiscord(code, controller.signal);
        if (!closed) set({ code, value, stale: false });
      } catch {
        if (!closed)
          set((old) => (old?.code === code ? { ...old, stale: true } : null));
      } finally {
        clearTimeout(timeout);
        active = undefined;
        if (!closed)
          timer = setTimeout(
            update,
            Math.max(0, interval - (Date.now() - lastRequest)),
          );
      }
    }
    void update();
    document.addEventListener("visibilitychange", update);
    return () => {
      closed = true;
      active?.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [code]);
  return result?.code === code ? result : null;
}
const number = (n: number) => n.toLocaleString("en-US");

export function DiscordCard({
  invite,
  active,
  open,
}: {
  invite: string;
  active: boolean;
  open: (app: AppName, el: HTMLElement) => void;
}) {
  const code = discordCode(invite);
  const stats = useServerCounts(code);
  const current = stats && !stats.stale ? stats.value : null;
  const inner = (
    <>
      <svg aria-hidden="true" width="0" height="0" className="mascot-mask">
        <defs>
          <clipPath id="hood-shape" clipPathUnits="objectBoundingBox">
            <path
              transform="scale(.0009765625)"
              d="M125 666 Q200 503 267 360 Q308 282 345 232 Q408 166 490 136 L585 98 Q619 85 635 79 L644 85 Q662 129 686 162 L751 240 L766 230 L756 251 L823 376 L911 527 L963 709 L924 784 L895 821 L860 855 L780 907 L694 948 Q531 1020 321 948 L254 918 L214 890 L232 870 L214 836 L263 792 L150 705 Z"
            />
          </clipPath>
        </defs>
      </svg>
      <span className="hood-wrap">
        <img alt="" draggable={false} src="/mascot.webp" />
      </span>
      <strong className="cove-title">
        Join my Discord
        <br />
        to chat with me! :D
      </strong>
      <span className="cove-stats">
        {current ? (
          <>
            <span className="cove-online">
              <i />
              <b>{number(current.online)}</b> online
            </span>
            <span className="cove-members">
              out of {number(current.members)}{" "}
              {current.members === 1 ? "member" : "members"}
            </span>
          </>
        ) : (
          <>
            <span className="cove-fallback">
              <SiDiscord />
              Join server
            </span>
            {stats && (
              <span className="cove-members">
                Last count · {number(stats.value.members)} members
              </span>
            )}
          </>
        )}
      </span>
    </>
  );
  const common = {
    className: "slide cove-card",
    tabIndex: active ? 0 : -1,
    "aria-hidden": !active,
  };
  return code ? (
    <a
      {...common}
      draggable={false}
      target="_blank"
      rel="noopener noreferrer"
      href={"https://discord.gg/" + code}
    >
      {inner}
    </a>
  ) : (
    <button {...common} onClick={(e) => open("Discord", e.currentTarget)}>
      {inner}
    </button>
  );
}

export function GoalsCard({ feed, active }: { feed: Feed; active: boolean }) {
  const rows = [
    {
      name: "YouTube",
      unit: "subscribers",
      url: youtube,
      value: feed.subscriberCount ?? snapshot.subscriberCount,
      target: 10000,
      icon: SiYoutube,
      style: "yt",
    },
    {
      name: "Instagram",
      unit: "followers",
      url: insta,
      value: feed.instagramFollowers ?? snapshot.instagramFollowers,
      target: 20000,
      icon: SiInstagram,
      style: "ig",
    },
  ];
  return (
    <section
      className="slide goals-card"
      aria-label="Follower goals"
      aria-hidden={!active}
    >
      <img
        className="goal-portrait"
        src="/ashen-fist.png"
        alt=""
        draggable={false}
      />
      <div className="goal-rows">
        {rows.map((row) => {
          const value = Number.isFinite(row.value) ? Math.max(row.value, 0) : 0;
          const pct = Math.min(100, (100 * value) / row.target);
          return (
            <a
              key={row.name}
              tabIndex={active ? 0 : -1}
              className={"goal-row goal-" + row.style}
              aria-label={
                row.name +
                ", " +
                number(value) +
                " " +
                row.unit +
                ", goal " +
                number(row.target)
              }
              href={row.url}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
            >
              <span className="goal-meta">
                <span className="goal-mark">
                  <row.icon />
                </span>
                {row.name}
              </span>
              <span className="goal-caption">
                <span>
                  Road to <strong>{row.target / 1000}K</strong>
                </span>
                <b>{number(value)}</b>
              </span>
              <span
                className="goal-rail"
                role="progressbar"
                aria-label={row.name + " " + row.unit}
                aria-valuemin={0}
                aria-valuemax={row.target}
                aria-valuenow={Math.min(value, row.target)}
                aria-valuetext={number(value) + " of " + number(row.target)}
              >
                <span style={{ width: pct + "%" }} />
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
