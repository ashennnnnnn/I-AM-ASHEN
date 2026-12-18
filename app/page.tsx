"use client";
import { useEffect, useRef, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import {
  baseSettings,
  starterProjects,
  readSettings,
  type Feed,
  type Video,
  type Project,
} from "@/lib/data";
import { supabase } from "@/lib/supabase";
import initial from "@/lib/snapshot.json";
import Music from "@/components/Music";
import {Motes, Reflections} from "@/components/Atmosphere";
import { useChimes } from "@/components/useChimes";
import Spotlight from "@/components/Spotlight";
import { Icon, gridApps, labels, type AppName } from "@/components/Icons";
import { AppWindow, Dock } from "@/components/Stage";
import { pin } from "@/lib/featured";
import { usePresence, LiveLinks } from "@/components/Presence";
import Panels from "@/components/Panels";

const storage = {
  get: (key: string) => {
    try {
      return localStorage.getItem("ashen-" + key);
    } catch {
      return null;
    }
  },
  set: (key: string, val: string) => {
    try {
      localStorage.setItem("ashen-" + key, val);
    } catch {}
  },
};
function Clock({ clock24 }: { clock24: boolean }) {
  const [time, set] = useState<Date | null>(null);
  useEffect(() => {
    set(new Date());
    const timer = setInterval(
      () =>
        set((old) =>
          old && old.getMinutes() === new Date().getMinutes()
            ? old
            : new Date(),
        ),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  const hour = time
    ? clock24
      ? String(time.getHours()).padStart(2, "0")
      : String(time.getHours() % 12 || 12)
    : "00";
  return (
    <div className="clock" style={{ visibility: time ? "visible" : "hidden" }}>
      <div className="date">
        {time?.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        }) || "\u00a0"}
      </div>
      <time suppressHydrationWarning aria-label={time?.toLocaleTimeString()}>
        {hour}
        <span>:</span>
        {time ? String(time.getMinutes()).padStart(2, "0") : "00"}
      </time>
    </div>
  );
}
export default function Desktop() {
  const [settings, setSettings] = useState(baseSettings),
    [projects, setProjects] = useState<Project[]>(starterProjects),
    [feed, setFeed] = useState<Feed>(initial as Feed);
  const [theme, pickTheme] = useState("eclipse"),
    [clock24, setClock24] = useState(false);
  const [full, setFull] = useState(false),
    [canFull, enableFull] = useState(false);
  const [active, setActive] = useState<AppName | null>(null),
    [running, setRunning] = useState<AppName[]>([]),
    [video, setVideo] = useState<Video | null>(null);
  const opener = useRef<HTMLElement>(null),
    scene = useRef<HTMLDivElement>(null);
  const chimes = useChimes();
  const { rank, streams } = usePresence(settings.riot, settings.kick);
  const current = pin(
    settings.featuredUrl,
    settings.featuredTitle,
    feed.videos,
  );
  const live = streams.some((stream) => stream.platform === "YouTube");
  const featured = projects.filter(
    (p) => p.featured && p.category.toLowerCase() !== "project",
  );
  useEffect(() => {
    setClock24(storage.get("clock") === "true");
    const t = storage.get("theme");
    if (["eclipse", "phantom", "crimson"].includes(t)) pickTheme(t);
    const fullChange = () => setFull(!!document.fullscreenElement);
    enableFull(!!document.fullscreenEnabled);
    document.addEventListener("fullscreenchange", fullChange);
    return () => {
      document.removeEventListener("fullscreenchange", fullChange);
    };
  }, []);
  useEffect(() => {
    let livePage = true;
    async function refresh() {
      try {
        const s = supabase();
        if (!s) return;
        const [a, b] = await Promise.all([
          s
            .from("os_projects")
            .select("*")
            .eq("published", true)
            .order("sort_order"),
          s.from("os_settings").select("data").eq("id", 1).maybeSingle(),
        ]);
        if (!livePage) return;
        if (!a.error && a.data) setProjects(a.data as unknown as Project[]);
        if (!b.error && b.data) setSettings(readSettings((b.data as any).data));
      } catch {}
    }
    async function videos() {
      if (process.env.NEXT_PUBLIC_GLASS_PREVIEW === "true") return;
      try {
        const res = await fetch("/api/feed", {
          signal: AbortSignal.timeout(13000),
        });
        if (!res.ok) return;
        const f: Feed = await res.json();
        if (livePage && Array.isArray(f.videos))
          setFeed(
            f.videos.length
              ? f
              : ({
                  ...initial,
                  subscriberCount: f.subscriberCount ?? initial.subscriberCount,
                  instagramFollowers:
                    f.instagramFollowers ?? initial.instagramFollowers,
                } as Feed),
          );
      } catch {}
    }
    const check = () => {
      if (!document.hidden) {
        refresh();
        videos();
      }
    };
    check();
    const t = setInterval(check, 900000);
    document.addEventListener("visibilitychange", check);
    return () => {
      livePage = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  function toggleClock() {
    storage.set("clock", String(!clock24));
    setClock24(!clock24);
  }
  function pick(t: string) {
    pickTheme(t);
    storage.set("theme", t);
  }
  function open(app: AppName, anchor?: HTMLElement) {
    opener.current = anchor || null;
    setActive(app);
    setRunning((prev) => Array.from(new Set([...prev, app])));
  }
  function watch(anchor?: HTMLElement) {
    setVideo(current || null);
    if (active !== "YouTube") open("YouTube", anchor);
  }
  function leave(min: boolean) {
    if (!min) {
      setRunning((prev) => prev.filter((n) => n !== active));
      if (active === "YouTube") setVideo(null);
    }
    setActive(null);
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      enableFull(false);
    }
  }
  return (
    <div
      ref={scene}
      onPointerOver={chimes.enter}
      onPointerDownCapture={chimes.prime}
      onKeyDownCapture={chimes.prime}
      onClick={chimes.click}
      className={"desktop motion " + theme}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || active) return;
        const el = scene.current;
        el.style.setProperty(
          "--mx",
          (e.clientX / window.innerWidth - 0.5) * -16 + "px",
        );
        el.style.setProperty(
          "--my",
          (e.clientY / window.innerHeight - 0.5) * -12 + "px",
        );
      }}
    >
      <div className="wall">
        <div><Reflections /></div><Motes />
      </div>
      <header className="corners">
        <button
          aria-label="About ASHEN"
          className="mark"
          onClick={(e) => open("About", e.currentTarget)}
        >
          <span className="monogram" aria-hidden="true" />
          <span>ASHEN</span>
        </button>
        <Music watching={active === "YouTube" && video !== null} />
        <div className="quick">
          {canFull && (
            <button
              className="glass"
              aria-label={full ? "Exit fullscreen" : "Enter fullscreen"}
              title={full ? "Exit fullscreen" : "Fullscreen"}
              onClick={fullscreen}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
        </div>
      </header>
      <main>
        <div className="clock-group">
          {settings.notice && <span className="notice">{settings.notice}</span>}
          <Clock clock24={clock24} />
          {!!streams.length && <LiveLinks streams={streams} />}
        </div>
        <div className="stage">
          <Spotlight
            {...{ open, current, streams, rank, featured, watch, feed }}
            riot={settings.riot}
            discord={settings.discord}
            onTurn={() => chimes.play("slide")}
          />
          <nav className="launch" aria-label="Apps">
            {gridApps.map((name) => (
              <button
                className={
                  "shortcut" + (running.includes(name) ? " running" : "")
                }
                key={name}
                onPointerMove={(e) => {
                  if (e.pointerType !== "mouse") return;
                  const b = e.currentTarget,
                    r = b.getBoundingClientRect();
                  b.style.setProperty(
                    "--tilt-x",
                    ((e.clientX - r.left) / r.width - 0.5) * 17 + "deg",
                  );
                  b.style.setProperty(
                    "--tilt-y",
                    (0.5 - (e.clientY - r.top) / r.height) * 15 + "deg",
                  );
                }}
                onPointerLeave={(e) => {
                  e.currentTarget.style.removeProperty("--tilt-x");
                  e.currentTarget.style.removeProperty("--tilt-y");
                }}
                onClick={(e) => open(name, e.currentTarget)}
              >
                <Icon name={name} live={live} />
                <span className="appname">
                  {name === "YouTube" && live ? "YouTube Live" : labels[name]}
                </span>
              </button>
            ))}
          </nav>
        </div>
      </main>
      <footer>
        <Dock open={open} running={running} />
      </footer>
      {active && (
        <AppWindow
          name={active}
          origin={opener.current}
          onClosing={(min) => chimes.play(min ? "tuck" : "close")}
          leave={leave}
        >
          <Panels
            name={active}
            {...{
              settings,
              feed,
              projects,
              streams,
              rank,
              current,
              video,
              setVideo,
              theme,
              pick,
              toggleClock,
            }}

            clock24={clock24}
          />
        </AppWindow>
      )}
    </div>
  );
}
