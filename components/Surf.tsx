"use client";
import {
  useEffect,
  useRef,
  useState,
  useLayoutEffect,
  type PointerEvent,
} from "react";
import { ArrowUp, ArrowDown, Pause, Play, X, RotateCcw } from "lucide-react";
import { Round, layout, type Cue, type Phase } from "./surf/runner";
import { sea, actors, colors, blend, lighterBackdrop } from "./surf/sea";
import { artwork } from "./surf/sprites";

const recordKey = "ashen-surf-best";
const digits = (n: number) => String(n).padStart(5, "0");
const schemes = ["eclipse", "phantom", "crimson"];
function save(n: number) {
  try {
    sessionStorage.setItem(recordKey, String(n));
  } catch {}
}
function snapshot(round: Round) {
  return {
    phase: round.phase,
    score: round.score,
    best: round.best,
    record: round.record,
    cleared: round.cleared,
    low: round.low,
    jumping: round.jumpTime > 0,
  };
}
type Props = {
  theme: string;
  pick: (s: string) => void;
  onMode: (b: boolean) => void;
  play: (cue: Cue) => void;
};
export default function Surf({ theme, pick, onMode, play }: Props) {
  const [round] = useState(() => new Round(play, save));
  const [ui, show] = useState(() => snapshot(round));
  const [hint, setHint] = useState(false);
  const currentTheme = useRef(theme);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sprites = useRef<HTMLCanvasElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const game = useRef<HTMLDivElement>(null);
  const hover = useRef(false);
  const prevMode = useRef(false);
  const duckSources = useRef(new Set<number | string>());
  const { phase, score, best, record } = ui;
  const open = phase !== "home";
  const moving = phase === "running" || phase === "ready";
  const nextTheme = schemes[(schemes.indexOf(theme) + 1) % schemes.length];
  useLayoutEffect(() => {
    currentTheme.current = theme;
  }, [theme]);

  function sync() {
    const next = snapshot(round);
    show(next);
    if (prevMode.current !== (next.phase !== "home")) {
      prevMode.current = next.phase !== "home";
      onMode(prevMode.current);
    }
  }
  function release() {
    duckSources.current.clear();
    round.duck(false);
  }
  function toggleDuck(pressed: boolean, id: number | string) {
    if (pressed) duckSources.current.add(id);
    else duckSources.current.delete(id);
    round.duck(duckSources.current.size > 0);
    sync();
  }
  function jump() {
    release();
    round.jump();
    sync();
  }
  function start() {
    hover.current = false;
    setHint(false);
    round.enter();
    sync();
  }
  function exit() {
    release();
    round.leave();
    sync();
  }
  function pause() {
    release();
    round.pause();
    sync();
  }
  function replay() {
    release();
    round.run();
    sync();
  }
  const lastPhase = useRef<Phase>("home");
  useLayoutEffect(() => {
    if (lastPhase.current === phase) return;
    if (phase === "home") launcher.current?.focus({ preventScroll: true });
    else game.current?.focus({ preventScroll: true });
    lastPhase.current = phase;
  }, [phase]);

  useEffect(() => {
    const screen = canvas.current;
    const ctx = screen.getContext("2d", { alpha: false });
    const foreground = sprites.current;
    const pixels = foreground.getContext("2d");
    if (!ctx || !pixels) return;
    const art = artwork();
    const lightScene = lighterBackdrop();
    const gentle = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0,
      last = 0,
      ambient = 1.69,
      transition = 0,
      focus = 0;
    let size = layout(1, 1, 0);
    let themeId = currentTheme.current,
      from = colors(themeId),
      chosen = from,
      palette = from,
      fade = 1;
    try {
      const saved = Number(sessionStorage.getItem(recordKey));
      if (Number.isSafeInteger(saved) && saved > 0) round.best = saved;
    } catch {}
    // Keep the sprites sharp even on devices that need a lighter backdrop.
    let quality = 1,
      lateFrames = 0,
      paintedAt = -1;
    function scaleWater() {
      const { w, h } = size;
      const ratio =
        Math.min(devicePixelRatio || 1, 1.65, Math.sqrt(1500000 / (w * h))) *
        quality;
      screen.width = Math.max(1, Math.round(w * ratio));
      screen.height = Math.max(1, Math.round(h * ratio));
      ctx.setTransform(screen.width / w, 0, 0, screen.height / h, 0, 0);
      paintedAt = -1;
    }
    function resize() {
      const { width: w, height: h } = screen.getBoundingClientRect();
      if (!w || !h) return;
      const next = layout(
        w,
        h,
        parseFloat(getComputedStyle(screen.parentElement).paddingBottom) || 0,
      );
      round.resize(size, next);
      size = next;
      // Cap the texture, especially on high-density phones.
      const ratio = Math.min(
        devicePixelRatio || 1,
        2,
        Math.sqrt(2450000 / (w * h)),
      );
      scaleWater();
      foreground.width = Math.round(w * ratio);
      foreground.height = Math.round(h * ratio);
      pixels.setTransform(
        foreground.width / w,
        0,
        0,
        foreground.height / h,
        0,
        0,
      );
      last = 0;
    }
    let prior = snapshot(round);
    let priorPaint: string | undefined;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const home = round.phase === "home";
      const interval =
        home && transition === 0 && fade === 1 && !hover.current
          ? 1000 / 36
          : 1000 / 65;
      if (last && now - last < interval - 0.5) return;
      const elapsed = last ? Math.max(0, (now - last) / 1000) : 0;
      const dt = Math.min(elapsed, 0.1);
      // Respond only to sustained load, not a single slow frame while an app opens.
      if (elapsed > 0.049 && elapsed < 1) lateFrames++;
      else lateFrames = Math.max(0, lateFrames - 1);
      if (lateFrames >= 8 && quality > 0.6) {
        quality *= 0.77;
        scaleWater();
        lateFrames = 0;
      }
      last = now;
      if (round.phase !== "paused") {
        ambient += Math.min(elapsed, 0.2) * (home && gentle.matches ? 0.38 : 1);
        // Small steps keep a fast bird from tunnelling through the player.
        for (let left = dt; left > 0; left -= 1 / 120)
          round.tick(Math.min(1 / 120, left), size);
      }
      transition = Math.max(
        0,
        Math.min(
          1,
          transition +
            (Math.min(elapsed, 0.18) * (home ? -1 : 1)) /
              (gentle.matches ? 0.18 : 0.72),
        ),
      );
      const amount = transition * transition * (3 - 2 * transition);
      if (themeId !== currentTheme.current) {
        themeId = currentTheme.current;
        from = palette;
        chosen = colors(themeId);
        fade = 0;
      }
      if (fade < 1) {
        fade = Math.min(1, fade + dt / 0.57);
        palette = blend(from, chosen, fade * fade * (3 - 2 * fade));
      }
      focus += ((hover.current ? 1 : 0) - focus) * Math.min(1, dt * 12);
      // The slow-moving scenery can share frames between fast gameplay updates.
      if (
        paintedAt < 0 ||
        (now - paintedAt >= (quality < 1 ? 32 : 27) &&
          round.phase !== "paused") ||
        themeId !== priorPaint ||
        fade < 1 ||
        (transition > 0 && transition < 1)
      ) {
        const render = quality < 1 && fade === 1 ? lightScene : sea;
        render(ctx, size, ambient, palette, amount);
        paintedAt = now;
        priorPaint =
          fade === 1 && (amount === 0 || amount === 1) ? themeId : undefined;
      }
      pixels.clearRect(0, 0, size.w, size.h);
      const { x, y, unit } = actors(
        pixels,
        size,
        ambient,
        amount,
        round,
        art,
        focus,
      );
      const button = launcher.current;
      if (button && home) {
        const w = Math.max(46, Math.round(unit * 36)),
          h = Math.max(46, Math.round(unit * 36));
        button.style.width = w + "px";
        button.style.height = h + "px";
        button.style.transform =
          "translate3d(" +
          Math.round(x - w / 2) +
          "px," +
          Math.round(y - h + unit * 5) +
          "px,0)";
      }
      if (
        round.phase !== prior.phase ||
        round.score !== prior.score ||
        round.low !== prior.low ||
        prior.jumping !== round.jumpTime > 0 ||
        round.best !== prior.best
      ) {
        prior = snapshot(round);
        show(prior);
      }
    };
    const freeze = () => {
      if (round.phase === "running") pause();
      release();
      save(round.best);
      last = 0;
    };
    const visibility = () => {
      if (document.hidden) freeze();
      last = 0;
    };
    const keys = (e: KeyboardEvent) => {
      if (round.phase === "home" || e.altKey || e.ctrlKey || e.metaKey) return;
      // Leave normal keyboard activation available on focused menu buttons.
      if (
        (e.code === "Space" || e.code === "Enter") &&
        e.target instanceof HTMLButtonElement
      )
        return;
      if (
        ![
          "Space",
          "ArrowUp",
          "ArrowDown",
          "KeyW",
          "KeyS",
          "Escape",
          "Enter",
          "KeyP",
        ].includes(e.code)
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (e.code === "Escape") {
        exit();
        return;
      }
      if (e.code === "KeyP") {
        pause();
        return;
      }
      if (
        round.phase === "over" &&
        (e.code === "Space" || e.code === "Enter")
      ) {
        replay();
        return;
      }
      if (
        round.phase === "paused" &&
        (e.code === "Space" || e.code === "Enter")
      ) {
        pause();
        return;
      }
      if (e.code === "ArrowDown" || e.code === "KeyS") toggleDuck(true, e.code);
      else if (e.code !== "Enter" || round.phase === "ready") jump();
    };
    const keyUp = (e: KeyboardEvent) => {
      if (
        round.phase !== "home" &&
        (e.code === "ArrowDown" || e.code === "KeyS")
      )
        toggleDuck(false, e.code);
    };
    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(screen);
    raf = requestAnimationFrame(frame);
    window.addEventListener("keydown", keys, true);
    window.addEventListener("keyup", keyUp, true);
    window.addEventListener("blur", freeze);
    window.addEventListener("pagehide", freeze);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      save(round.best);
      window.removeEventListener("keydown", keys, true);
      window.removeEventListener("keyup", keyUp, true);
      window.removeEventListener("blur", freeze);
      window.removeEventListener("pagehide", freeze);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [round]);

  const stopDuck = (e: PointerEvent<HTMLButtonElement>) =>
    toggleDuck(false, e.pointerId);
  return (
    <>
      <div className="surf-water" aria-hidden="true">
        <canvas ref={canvas} />
        <canvas ref={sprites} />
      </div>
      <button
        ref={launcher}
        className="surf-launch"
        aria-label="Play Surf Run"
        hidden={open}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") {
            hover.current = true;
            setHint(true);
          }
        }}
        onPointerLeave={() => {
          hover.current = false;
          setHint(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          start();
        }}
      >
        <span aria-hidden className={hint ? "show" : ""}>
          Play
        </span>
      </button>
      {open && (
        <div
          ref={game}
          tabIndex={-1}
          className={"surf-game surf-" + phase}
          role="region"
          aria-label="Surf Run"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            if (e.button !== 0 || (e.target as Element).closest("button"))
              return;
            if (moving) {
              e.preventDefault();
              jump();
            }
          }}
        >
          <div className="surf-bar">
            <div className="surf-counts">
              <span>
                Score<strong>{digits(score)}</strong>
              </span>
              <span>
                Best<strong>{digits(best)}</strong>
              </span>
            </div>
            <div className="surf-tools">
              <button
                aria-label={"Switch waves to " + nextTheme}
                title={"Switch waves to " + nextTheme}
                onClick={() => {
                  pick(nextTheme);
                  game.current?.focus({ preventScroll: true });
                }}
              >
                <i />
              </button>
              {(phase === "running" || phase === "paused") && (
                <button
                  aria-label={phase === "paused" ? "Resume game" : "Pause game"}
                  title="Pause / resume (P)"
                  onClick={pause}
                >
                  {phase === "paused" ? <Play /> : <Pause />}
                </button>
              )}
              <button
                aria-label="Exit game"
                title="Return to website (Esc)"
                onClick={exit}
              >
                <X />
              </button>
            </div>
          </div>
          {phase === "ready" && (
            <div className="surf-intro">
              <h1>Surf Run</h1>
              <p>Jump over low gulls. Duck under high ones.</p>
              <button className="surf-press" onClick={jump}>
                <Play fill="currentColor" /> <span>Jump to start</span>
              </button>
            </div>
          )}
          {phase === "running" && (
            <>
              {ui.cleared < 2 && (
                <div className="surf-help" key={ui.cleared}>
                  {ui.cleared === 0 ? "↑ Jump" : "↓ Duck"}
                </div>
              )}
              {!!ui.cleared && (
                <span className="surf-bonus" key={"bonus" + ui.cleared}>
                  +25
                </span>
              )}
            </>
          )}
          {moving && (
            <div className="surf-controls">
              <button
                aria-label="Duck"
                aria-pressed={ui.low}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  toggleDuck(true, e.pointerId);
                }}
                onPointerUp={stopDuck}
                onPointerCancel={stopDuck}
                onLostPointerCapture={stopDuck}
                onClick={(e) => {
                  if (e.detail === 0) {
                    round.duck(true);
                    round.duck(false);
                    sync();
                  }
                }}
              >
                <ArrowDown aria-hidden="true" />
                Duck
              </button>
              <button
                aria-label="Jump"
                aria-pressed={ui.jumping}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.preventDefault();
                  jump();
                }}
                onClick={(e) => {
                  if (e.detail === 0) jump();
                }}
              >
                <ArrowUp aria-hidden="true" />
                Jump<kbd>Space</kbd>
              </button>
            </div>
          )}
          {(phase === "over" || phase === "paused") && (
            <div className="surf-result">
              <div className="surf-message" role="status">
                <h1>{phase === "over" ? "Game Over" : "Paused"}</h1>
                <p>
                  {phase === "over" && record ? "New best! · " : ""}Score{" "}
                  {digits(score)} <span>Best {digits(best)}</span>
                </p>
                <div>
                  <button
                    className="surf-primary"
                    onClick={phase === "over" ? replay : pause}
                  >
                    {phase === "over" ? (
                      <>
                        <RotateCcw />
                        Play again
                      </>
                    ) : (
                      <>
                        <Play />
                        Resume
                      </>
                    )}
                  </button>
                  <button onClick={exit}>Return to website</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
