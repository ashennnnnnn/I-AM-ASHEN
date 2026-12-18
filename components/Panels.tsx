import { kdaText, rankNote, LiveLinks } from "./Presence";
import type { Stream, Rank } from "@/supabase/functions/ashen-presence/service";
import ThemePicker from "./ThemePicker";
import { useRef, useState } from "react";
import type { AppName } from "./Icons";
import { Icon } from "./Icons";
import {
  safeUrl,
  type Feed,
  type Project,
  type Settings,
  type Video,
} from "@/lib/data";
import { Copy, Check, Play, Mail } from "lucide-react";
import { SiYoutube, SiInstagram, SiKick, SiX } from "react-icons/si";
export const youtube = "https://www.youtube.com/@ashencrm";
export const insta = "https://www.instagram.com/ashencrm/";
const count = (n: number | null) =>
  n == null ? "Unavailable" : n.toLocaleString("en-US");
function Link({ url, children }: { url: string; children: React.ReactNode }) {
  return safeUrl(url) ? (
    <a className="action" href={safeUrl(url)} target="_blank" rel="noreferrer">
      {children}
    </a>
  ) : null;
}
function CopyText({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState("");
  return (
    <button
      className="action copy-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("Copied");
        } catch {
          setState("Select and copy " + value);
        }
        setTimeout(() => setState(""), 2600);
      }}
    >
      {state === "Copied" ? <Check /> : <Copy />}
      {state || label}
    </button>
  );
}
function Projects({ list, collabs }: { list: Project[]; collabs: boolean }) {
  const cards = list.filter(
    (p) => (p.category.toLowerCase() !== "project") === collabs,
  );
  return (
    <>
      <h2>{collabs ? "Collaborations" : "Projects"}</h2>
      {!cards.length && (
        <p>No {collabs ? "collaborations" : "projects"} published yet.</p>
      )}
      <div className="project-grid">
        {cards.map((p) => (
          <article key={p.id}>
            {safeUrl(p.image) ? (
              <img src={safeUrl(p.image)} alt="" />
            ) : (
              <div className="placeholder">
                <span className="partner-mark">
                  {p.name
                    .split(/\s+/)
                    .filter((w) => w.toLowerCase() !== "the")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
              </div>
            )}
            <div>
              <small>{p.category}</small>
              <h3>{p.name}</h3>
              <p>{p.description}</p>
              {p.code && <CopyText label={"Copy " + p.code} value={p.code} />}
              {safeUrl(p.url) ? (
                <Link url={p.url}>
                  {p.id === "armory"
                    ? "Shop jerseys"
                    : p.id === "athena"
                      ? "Visit store"
                      : collabs
                        ? "Visit partner"
                        : "Open project"}
                </Link>
              ) : (
                <small>Link coming soon</small>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
function FeedPanel({
  feed,
  setVideo,
  video,
  streams,
  current,
}: {
  feed: Feed;
  setVideo: (v: Video | null) => void;
  video: Video | null;
  streams: Stream[];
  current: Video | null;
}) {
  const top = useRef<HTMLDivElement>(null);
  const videos = current
    ? [current, ...feed.videos.filter((v) => v.id !== current.id)]
    : feed.videos;
  return (
    <div ref={top}>
      <div className="headrow">
        <h2>ASHEN</h2>
        <Link url={youtube}>
          <SiYoutube />
          Channel
        </Link>
      </div>
      {!!streams.length && <LiveLinks streams={streams} />}
      {video && (
        <div className="player">
          <iframe
            title={video.title}
            src={
              "https://www.youtube-nocookie.com/embed/" +
              encodeURIComponent(video.id) +
              "?autoplay=1"
            }
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
          <h3>{video.title}</h3>
          <Link url={video.url}>Watch on YouTube</Link>
        </div>
      )}
      <div className="videos">
        {videos.map((v) => (
          <button
            className="vid"
            key={v.id}
            onClick={() => {
              setVideo(v);
              top.current?.scrollIntoView({ block: "start" });
            }}
          >
            <div className="still">
              <Play />
              {(v.thumbnail === "/RepUNLq9PE8.jpg" || safeUrl(v.thumbnail)) && (
                <img
                  src={v.thumbnail}
                  loading="lazy"
                  alt=""
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
            </div>
            <strong>{v.title}</strong>
            <small>
              {v.id === current?.id
                ? "Featured video"
                : new Date(v.published).toLocaleDateString("en-GB", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
              {v.views != null ? " · " + count(v.views) + " views" : ""}
            </small>
          </button>
        ))}
      </div>
    </div>
  );
}
type Props = {
  name: AppName;
  settings: Settings;
  feed: Feed;
  projects: Project[];
  rank: Rank | null;
  streams: Stream[];
  current: Video | null;
  video: Video | null;
  setVideo: (v: Video | null) => void;
  theme: string;
  pick: (t: string) => void;
  clock24: boolean;
  toggleClock: () => void;
};
export default function Panels({
  name,
  settings: s,
  feed,
  projects,
  rank,
  streams,
  current,
  video,
  setVideo,
  theme,
  pick,
  clock24,
  toggleClock,
}: Props) {
  const rows = [
    ["Riot ID", s.riot],
    [
      "Current rank",
      rank ? rank.name + (rank.rr == null ? "" : " · " + rank.rr + " RR") : "",
    ],
    ["Peak rank", rank?.peak],
    [
      rank?.kda ? "KDA · Last " + rank.kda.games + " ranked" : "KDA",
      rank?.kda
        ? kdaText(rank) +
          " · " +
          rank.kda.kills +
          " / " +
          rank.kda.deaths +
          " / " +
          rank.kda.assists
        : "",
    ],
    ["Mouse DPI", s.dpi],
    ["Sensitivity", s.sensitivity],
    [
      "eDPI",
      Number(s.sensitivity) * Number(s.dpi) > 0
        ? String(Math.round(Number(s.sensitivity) * Number(s.dpi) * 100) / 100)
        : "",
    ],
    ["Crosshair", s.crosshair],
  ].filter((x) => x[1]);
  const stamp = (feed as any).cachedAt;
  switch (name) {
    case "YouTube":
      return <FeedPanel {...{ feed, setVideo, video, streams, current }} />;
    case "Instagram":
      return (
        <div className="centered">
          <Icon name="Instagram" />
          <h2>@ashencrm</h2>
          {feed.instagramFollowers !== null && (
            <p>
              {count(feed.instagramFollowers)} followers
              {stamp ? " · " + new Date(stamp).toLocaleDateString("en-GB") : ""}
            </p>
          )}
          <Link url={insta}>Open Instagram</Link>
        </div>
      );
    case "Discord":
      return (
        <div className="centered">
          <Icon name="Discord" />
          <h2>Ash Squad</h2>
          {safeUrl(s.discord) ? (
            <Link url={s.discord}>Join Discord</Link>
          ) : (
            <>
              <p>DM me for a Discord invite.</p>
              <Link url={insta}>
                <SiInstagram />
                Message ASHEN
              </Link>
            </>
          )}
        </div>
      );
    case "About":
      return (
        <div className="about">
          <img src="/ashen-fist.png" alt="Bhavya in his KRYON Esports jersey" />
          <div>
            <h2>Bhavya Bhardwaj</h2>
            <p>{s.bio}</p>
            <div className="links">
              <Link url={youtube}>
                <SiYoutube />
                YouTube
              </Link>
              <Link url={insta}>
                <SiInstagram />
                Instagram
              </Link>
              <Link url={s.kick}>
                <SiKick />
                Kick
              </Link>
              <Link url={s.twitter}>
                <SiX />X
              </Link>
            </div>
          </div>
        </div>
      );
    case "Collabs":
    case "Projects":
      return <Projects list={projects} collabs={name === "Collabs"} />;
    case "Analytics":
      return (
        <>
          <h2>Creator analytics</h2>
          <div className="metrics">
            <div>
              <SiYoutube />
              <strong>{count(feed.subscriberCount)}</strong>
              <span>Subscribers</span>
            </div>
            <div>
              <SiInstagram />
              <strong>{count(feed.instagramFollowers)}</strong>
              <span>Followers</span>
            </div>
          </div>
          {stamp && (
            <p>
              Snapshot from{" "}
              {new Date(stamp).toLocaleDateString("en-GB", {
                dateStyle: "medium",
              })}
            </p>
          )}
          <Link url="https://ashenanalytics.vercel.app">Full analytics</Link>
        </>
      );
    case "Gear":
      return (
        <>
          <h2>Gaming setup</h2>
          <dl className="list">
            {s.gear
              .split("\n")
              .filter(Boolean)
              .map((line, i) => {
                const [k, ...v] = line.split(":");
                return (
                  <div key={i}>
                    <dt>{k}</dt>
                    <dd>{v.join(":")}</dd>
                  </div>
                );
              })}
          </dl>
        </>
      );
    case "Valorant":
      return (
        <>
          <div className="headrow">
            <h2>Valorant</h2>
            <Icon name="Valorant" />
          </div>
          {rows.length ? (
            <dl className="list">
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>Watch my Valorant highlights, clutches and ranked streams.</p>
          )}
          {rank && (
            <small className="rank-credit">
              {rankNote(rank) || "AP · PC"} · {rank.source}
            </small>
          )}
          {s.riot && (
            <Link
              url={
                "https://tracker.gg/valorant/profile/riot/" +
                encodeURIComponent(s.riot) +
                "/overview"
              }
            >
              Tracker.gg
            </Link>
          )}{" "}
          {s.crosshair && (
            <CopyText label="Copy crosshair" value={s.crosshair} />
          )}
          <Link url={youtube + "/search?query=valorant"}>
            <SiYoutube />
            Valorant videos
          </Link>
        </>
      );
    case "Settings":
      return (
        <>
          <h2>Appearance</h2>
          <ThemePicker theme={theme} pick={pick} />
          <div className="toggles">
            <button role="switch" aria-checked={clock24} onClick={toggleClock}>
              24-hour clock
              <i />
            </button>
          </div>
        </>
      );
    case "Contact":
      return (
        <div className="centered">
          <Icon name="Contact" />
          <h2>Work with ASHEN</h2>
          <p>Partnerships, creative work and other enquiries</p>
          {s.email && (
            <div className="email-group">
              <a className="action" href={"mailto:" + s.email}>
                <Mail />
                {s.email}
              </a>
              <CopyText value={s.email} label="Copy email" />
            </div>
          )}
          <Link url={insta}>
            <SiInstagram />
            Message @ashencrm
          </Link>
        </div>
      );
  }
}
