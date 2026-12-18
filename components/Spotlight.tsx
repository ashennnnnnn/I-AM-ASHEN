import { useState, useRef, useEffect } from "react";
import { Handshake, UserRound } from "lucide-react";
import { SiYoutube } from "react-icons/si";
import { BroadcastCard, RankCard } from "./Presence";
import type { Stream, Rank } from "@/supabase/functions/ashen-presence/service";
import { DiscordCard, GoalsCard } from "./CommunityCards";
import type { Feed, Project, Video } from "@/lib/data";
import { safeUrl } from "@/lib/data";
import type { AppName } from "./Icons";

export default function Spotlight({
  open,
  current,
  streams,
  rank,
  riot,
  featured,
  feed,
  discord,
  watch,
  onTurn,
}: {
  feed: Feed;
  discord: string;
  rank: Rank | null;
  riot: string;
  onTurn: () => void;
  open: (app: AppName, el: HTMLElement) => void;
  current: Video | null;
  streams: Stream[];
  featured: Project[];
  watch: (el: HTMLElement) => void;
}) {
  const [page, setPage] = useState(0);
  const [offset, setOffset] = useState(0);
  const [touch, setTouch] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null),
    skip = useRef(false);
  const p = featured[0];
  const goalsIndex = current ? 1 : 0;
  const discordIndex = goalsIndex + 1;
  const profileIndex = goalsIndex + 3;
  const partnerIndex = profileIndex + 1;
  const cards = [
    ...(current ? ["Featured video"] : []),
    "Milestones",
    "Discord",
    "Valorant profile",
    "Profile",
    ...(p ? ["Featured collab"] : []),
    ...(streams.length ? ["Live stream"] : []),
  ];
  const count = cards.length;
  useEffect(() => {
    if (page >= count) setPage(0);
  }, [count, page]);
  const turn = (n: number) => {
    if (n) {
      onTurn();
      setPage((i) => (i + n + count) % count);
    }
  };
  return (
    <section
      aria-label="Featured"
      className="spotlight"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          turn(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div
        className="slide-frame glass"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          skip.current = false;
          start.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const dx = e.clientX - s.x,
            dy = e.clientY - s.y;
          if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) {
            e.currentTarget.setPointerCapture(e.pointerId);
            skip.current = true;
            setTouch(true);
            setOffset(dx);
          }
        }}
        onPointerCancel={() => {
          start.current = null;
          setTouch(false);
          setOffset(0);
        }}
        onPointerUp={(e) => {
          if (start.current && Math.abs(e.clientX - start.current.x) > 30)
            turn(e.clientX < start.current.x ? 1 : -1);
          start.current = null;
          setOffset(0);
          setTouch(false);
        }}
        onPointerLeave={() => {
          if (!touch) start.current = null;
        }}
        onKeyDown={() => {
          skip.current = false;
        }}
        onClickCapture={(e) => {
          if (skip.current) {
            skip.current = false;
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        <div
          className={"slide-track" + (touch ? " swiping" : "")}
          style={{
            transform:
              "translate3d(calc(" + -page * 100 + "% + " + offset + "px),0,0)",
          }}
        >
          {current && (
            <button
              className="slide latest pin-card"
              aria-label={"Play featured video · " + current.title}
              title={current.title}
              aria-hidden={page !== 0}
              tabIndex={page === 0 ? 0 : -1}
              onClick={(e) => watch(e.currentTarget)}
            >
              <img
                key={current.id}
                className="cover"
                draggable={false}
                src={current.thumbnail}
                alt=""
                fetchPriority="high"
                onError={(e) => {
                  e.currentTarget.hidden = true;
                }}
              />
              <span className="pin-play profile-link">
                <SiYoutube />
                Play video
              </span>
            </button>
          )}
          <GoalsCard feed={feed} active={page === goalsIndex} />
          <DiscordCard
            invite={discord}
            active={page === discordIndex}
            open={open}
          />
          <RankCard
            riot={riot}
            rank={rank}
            active={page === discordIndex + 1}
            open={(el) => open("Valorant", el)}
          />
          <button
            className="slide profile"
            aria-hidden={page !== profileIndex}
            tabIndex={page === profileIndex ? 0 : -1}
            onClick={(e) => open("About", e.currentTarget)}
          >
            <img
              draggable="false"
              alt=""
              className="star"
              src="/ashen-portrait.png"
            />
            <div className="copy">
              <h1>ASHEN</h1>
              <span>@ashencrm</span>
            </div>
            <span className="profile-link">
              <UserRound />
              View profile
            </span>
          </button>
          {p && (
            <button
              className="slide partner"
              aria-hidden={page !== partnerIndex}
              tabIndex={page === partnerIndex ? 0 : -1}
              onClick={(e) => open("Collabs", e.currentTarget)}
            >
              {safeUrl(p.image) ? (
                <img
                  className="cover"
                  draggable="false"
                  src={safeUrl(p.image)}
                  alt=""
                />
              ) : (
                <Handshake className="collab-art" />
              )}
              <span className="slide-tag">Featured collab</span>
              <div className="slide-bottom">
                <strong>{p.name}</strong>
              </div>
            </button>
          )}
          {!!streams.length && (
            <BroadcastCard streams={streams} active={page === count - 1} />
          )}
        </div>
      </div>
      <div className="pages" role="group" aria-label="Choose featured card">
        {cards.map((label, i) => (
          <button
            key={i}
            aria-label={label + " card"}
            aria-pressed={page === i}
            onClick={() => turn(i - page)}
          >
            <span />
          </button>
        ))}
      </div>
    </section>
  );
}
