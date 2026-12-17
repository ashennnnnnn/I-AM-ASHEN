import { useState, useRef, useEffect } from "react";
import { Play, Handshake, Radio, UserRound } from "lucide-react";
import { SiYoutube } from "react-icons/si";
import type { Project, Video } from "@/lib/data";
import { safeUrl } from "@/lib/data";
import type { AppName } from "./Icons";

export default function Spotlight({
  open,
  current,
  live,
  featured,
  watch,
  archived,
  onTurn,
}: {
  archived: boolean;
  onTurn: () => void;
  open: (app: AppName, el: HTMLElement) => void;
  current: Video | null;
  live: boolean;
  featured: Project[];
  watch: (el: HTMLElement) => void;
}) {
  const [page, setPage] = useState(0);
  const [offset, setOffset] = useState(0);
  const [touch, setTouch] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null),
    skip = useRef(false);
  const count = featured.length ? 3 : 2;
  useEffect(() => {
    if (live) setPage(1);
  }, [live]);
  useEffect(() => {
    if (page >= count) setPage(0);
  }, [count, page]);
  const turn = (n: number) => {
    if (n) {
      onTurn();
      setPage((i) => (i + n + count) % count);
    }
  };
  const p = featured[0];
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
          <button
            className="slide profile"
            aria-hidden={page !== 0}
            tabIndex={page === 0 ? 0 : -1}
            onClick={(e) => open("About", e.currentTarget)}
          >
            <img
              draggable="false"
              alt=""
              className="star"
              src="/ashen-portrait.png"
              fetchPriority="high"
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
          <button
            className="slide latest"
            aria-hidden={page !== 1}
            tabIndex={page === 1 ? 0 : -1}
            onClick={(e) => watch(e.currentTarget)}
          >
            {safeUrl(current?.thumbnail || "") && (
              <img
                className="cover"
                draggable="false"
                src={current.thumbnail}
                alt=""
                onError={(e) => (e.currentTarget.hidden = true)}
              />
            )}
            <span className="slide-tag">
              {live ? <Radio /> : <SiYoutube />}
              {live ? "Live now" : archived ? "Featured video" : "Latest video"}
            </span>
            <div className="slide-bottom">
              <strong>
                {current?.title.replace(/^🔴\s*/u, "") ||
                  (live ? "Watch ASHEN live" : "Watch ASHEN on YouTube")}
              </strong>
              <span className="play">
                <Play fill="currentColor" />
              </span>
            </div>
          </button>
          {p && (
            <button
              className="slide partner"
              aria-hidden={page !== 2}
              tabIndex={page === 2 ? 0 : -1}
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
        </div>
      </div>
      <div className="pages" role="group" aria-label="Choose featured card">
        {[
          "Profile",
          live ? "Live stream" : archived ? "Featured video" : "Latest video",
          "Featured collab",
        ]
          .slice(0, count)
          .map((label, i) => (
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
