import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

// MIDI note, offset in milliseconds, duration in ms, peak level, end note.
type Tone = [number, number, number, number, number?];
const arcade = {
  surfIn: [
    [60, 0, 120, 0.022],
    [67, 75, 135, 0.024],
    [72, 150, 185, 0.024],
  ],
  hop: [
    [65, 0, 100, 0.028, 81],
    [82, 74, 84, 0.018, 86],
  ],
  duck: [
    [62, 0, 104, 0.026, 46],
    [49, 74, 76, 0.021, 44],
  ],
  pass: [
    [79, 0, 90, 0.019],
    [84, 60, 127, 0.018],
  ],
  wipeout: [
    [63, 0, 182, 0.035, 41],
    [55, 104, 234, 0.024, 36],
  ],
  splash: [
    [46, 0, 80, 0.02, 72],
    [49, 68, 100, 0.018, 75],
    [54, 136, 113, 0.014, 68],
  ],
  finish: [
    [67, 0, 167, 0.021],
    [64, 123, 164, 0.021],
    [60, 250, 303, 0.024, 58],
  ],
} satisfies Record<string, Tone[]>;
const sounds = {
  ...arcade,
  on: [
    [69, 0, 135, 0.068],
    [76, 62, 245, 0.053],
    [81, 125, 260, 0.036],
  ],
  open: [
    [57, 0, 120, 0.085, 64],
    [69, 36, 175, 0.06],
    [76, 85, 220, 0.04],
  ],
  close: [
    [71, 0, 125, 0.065, 68],
    [64, 53, 155, 0.052, 57],
  ],
  tuck: [
    [67, 0, 145, 0.068, 55],
    [52, 55, 115, 0.04],
  ],
  tick: [
    [74, 0, 70, 0.064, 72],
    [62, 11, 80, 0.034],
  ],
  slide: [
    [62, 0, 117, 0.052, 67],
    [74, 52, 166, 0.04],
  ],
  theme: [
    [59, 0, 220, 0.055],
    [66, 44, 245, 0.048],
    [74, 99, 250, 0.036],
  ],
  copy: [
    [74, 0, 100, 0.056],
    [81, 70, 182, 0.047],
  ],
  off: [
    [71, 0, 110, 0.043],
    [64, 48, 145, 0.047],
  ],
  link: [
    [64, 0, 91, 0.061],
    [71, 38, 145, 0.04],
  ],
  hover: [[76, 0, 82, 0.024]],
} satisfies Record<string, Tone[]>;
type Cue = keyof typeof sounds;
export function useChimes() {
  const engine = useRef<AudioContext | null>(null);
  const last = useRef(-Infinity);
  const hoverKey = useRef(0);
  useEffect(
    () => () => {
      const c = engine.current;
      engine.current = null;
      if (c && c.state !== "closed") void c.close().catch(() => {});
    },
    [],
  );
  function unlock() {
    try {
      let c = engine.current;
      if (!c || c.state === "closed") c = engine.current = new AudioContext();
      if (c.state !== "running") void c.resume().catch(() => {});
      return c;
    } catch {
      return null;
    }
  }
  function play(kind: Cue, pitch = 0) {
    const c = kind === "hover" ? engine.current : unlock();
    if (!c || (kind === "hover" && c.state !== "running")) return;
    const hz = (note: number) => 440 * Math.pow(2, (note + pitch - 69) / 12);
    for (const [key, delay, ms, level, end] of sounds[kind] as Tone[]) {
      const time = c.currentTime + delay / 1000;
      const bell = c.createOscillator(),
        amp = c.createGain();
      bell.type = kind in arcade ? "square" : "sine";
      bell.frequency.setValueAtTime(hz(key), time);
      if (end !== undefined)
        bell.frequency.exponentialRampToValueAtTime(
          hz(end),
          time + ms * 0.00078,
        );
      amp.gain.setValueAtTime(0.00001, time);
      amp.gain.exponentialRampToValueAtTime(level, time + 0.006);
      amp.gain.exponentialRampToValueAtTime(0.00001, time + ms / 1000);
      bell.connect(amp).connect(c.destination);
      bell.onended = () => {
        bell.disconnect();
        amp.disconnect();
      };
      bell.start(time);
      bell.stop(time + ms / 1000 + 0.012);
    }
  }
  const control = (node: EventTarget | null) =>
    node instanceof Element
      ? node.closest<HTMLElement>("button:not(:disabled),a[href]")
      : null;
  function enter(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const b = control(e.target);
    if (
      !b ||
      b === control(e.relatedTarget) ||
      b.closest(".music-player,.surf-game,.surf-launch") ||
      performance.now() - last.current < 105
    )
      return;
    last.current = performance.now();
    const i = Array.from(b.parentElement.children).indexOf(b);
    hoverKey.current = (i < 0 ? hoverKey.current + 1 : i) % 6;
    play("hover", [-7, -5, -2, 0, 3, 5][hoverKey.current]);
  }
  function click(e: MouseEvent) {
    const b = control(e.target);
    if (
      !b ||
      b.closest(".window-controls,.music-player") ||
      b.matches(".pages button")
    )
      return;
    if (b.matches(".theme-button, .themes button")) play("theme");
    else if (b.matches(".shortcut,.dock-button")) {
      const index = Array.from(b.parentElement.children).indexOf(b);
      const offsets = b.matches(".dock-button")
        ? [-5, -2, 0, 2, 5]
        : [-2, 0, 3, 5, -5, 7];
      play("open", offsets[index] ?? 0);
    } else if (b.matches(".mark,.slide,.vid,.live")) play("open");
    else if (b.matches(".copy-btn")) play("copy");
    else if (b.matches("a")) play("link");
    else if (b.matches("[role=switch]"))
      play(b.getAttribute("aria-checked") === "true" ? "off" : "on");
    else play("tick");
  }
  return {
    play,
    enter,
    click,
    prime: () => {
      unlock();
    },
  };
}
