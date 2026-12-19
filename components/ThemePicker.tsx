import { swatch } from "./surf/sea";
import { useLayoutEffect, useRef } from "react";

const themes = ["eclipse", "phantom", "crimson"];
export default function ThemePicker({
  theme,
  pick,
}: {
  theme: string;
  pick: (name: string) => void;
}) {
  const index = themes.indexOf(theme);
  const track = useRef<HTMLDivElement>(null);
  const previous = useRef(index);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const suppress = useRef(false);
  const at = (by: number) => themes[(index + by + 3) % 3];
  useLayoutEffect(() => {
    const el = track.current;
    const step = (index - previous.current + 3) % 3;
    previous.current = index;
    if (
      !step ||
      !el ||
      !el.animate ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    // The previous and next swatches beyond the clip keep the wrap continuous.
    const width = el.offsetWidth / 3;
    const from = step === 1 ? width : -width;
    const animation = el.animate(
      [
        { transform: "translate3d(" + from + "px,0,0)" },
        { transform: "translate3d(0,0,0)" },
      ],
      { duration: 480, easing: "cubic-bezier(.21,.8,.18,1)" },
    );
    return () => animation.cancel();
  }, [index]);
  return (
    <div
      className="theme-viewport"
      role="group"
      aria-label="Wallpaper"
      onKeyDown={(e) => {
        suppress.current = false;
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const next = at(e.key === "ArrowRight" ? 1 : -1);
          track.current
            ?.querySelector<HTMLButtonElement>("button." + next)
            ?.focus({ preventScroll: true });
          pick(next);
        }
      }}
      onPointerDown={(e) => {
        suppress.current = false;
        gesture.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const start = gesture.current;
        if (
          start &&
          Math.abs(e.clientX - start.x) > 10 &&
          Math.abs(e.clientX - start.x) > Math.abs(e.clientY - start.y)
        ) {
          suppress.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerCancel={() => {
        gesture.current = null;
      }}
      onPointerUp={(e) => {
        const start = gesture.current;
        gesture.current = null;
        if (!start) return;
        const dx = e.clientX - start.x;
        if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(e.clientY - start.y)) {
          suppress.current = true;
          pick(at(dx > 0 ? -1 : 1));
        }
      }}
      onClickCapture={(e) => {
        if (suppress.current) {
          suppress.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <div ref={track} className="themes">
        {[-2, -1, 0, 1, 2].map((offset) => {
          const t = at(offset);
          if (Math.abs(offset) > 1)
            return (
              <span aria-hidden key={offset} className={"ghost-swatch " + t}>
                <div>
                  <canvas
                    width={336}
                    height={192}
                    aria-hidden="true"
                    ref={(el) => {
                      if (el) swatch(el, t);
                    }}
                  />
                </div>
                {t}
              </span>
            );
          return (
            <button
              type="button"
              key={t}
              className={t}
              aria-pressed={offset === 0}
              onClick={() => pick(t)}
            >
              <div>
                <canvas
                  width={336}
                  height={192}
                  aria-hidden="true"
                  ref={(el) => {
                    if (el) swatch(el, t);
                  }}
                />
              </div>
              {t}
            </button>
          );
        })}
      </div>
    </div>
  );
}
