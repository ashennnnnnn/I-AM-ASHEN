"use client";
import { useEffect, useRef, useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { Icon, dockApps, labels, type AppName } from "./Icons";
import { Minus, X } from "lucide-react";

type Launch = (app: AppName, anchor?: HTMLElement) => void;
export function Dock({ open, running }: { open: Launch; running: AppName[] }) {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = bar.current;
    if (!root) return;
    const buttons = Array.from(
      root.querySelectorAll<HTMLElement>(".dock-button"),
    );
    let target: number | null = null,
      tick = 0;
    const springs = buttons.map(() => ({ p: 0, v: 0 }));
    function frame() {
      let rest = true;
      const rect = root.getBoundingClientRect();
      const values = buttons.map((b, i) => {
        const { p, v } = springs[i],
          unit = b.offsetWidth;
        const d =
          target === null
            ? Infinity
            : Math.abs(target - rect.left - b.offsetLeft - unit / 2);
        const goal = Math.exp(-Math.pow(d / (unit * 0.91), 2));
        const nextV = (v + (goal - p) * 0.18) * 0.68;
        const x = p + nextV;
        if (Math.abs(nextV) > 0.0004 || Math.abs(goal - x) > 0.001)
          rest = false;
        springs[i] = { p: x, v: nextV };
        return x;
      });
      buttons.forEach((b, i) => {
        const bias = values.reduce(
          (acc, v, j) => acc + Math.sign(i - j) * v,
          0,
        );
        const mag = values[i];
        b.style.setProperty("--lift", -mag * 18 + "px");
        b.style.setProperty("--push", bias * 13 + "px");
        b.style.setProperty("--zoom", String(1 + mag * 0.43));
      });
      tick = rest ? 0 : requestAnimationFrame(frame);
    }
    const run = () => {
      if (!tick) tick = requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      target = e.clientX;
      run();
    };
    const leave = () => {
      target = null;
      run();
    };
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(tick);
      buttons.forEach((b) => b.removeAttribute("style"));
    };
  }, []);
  return (
    <nav ref={bar} aria-label="Dock" className="dock glass">
      {dockApps.map((name) => (
        <button
          key={name}
          onClick={(e) => open(name, e.currentTarget)}
          className={"dock-button" + (running.includes(name) ? " running" : "")}
          aria-label={labels[name]}
        >
          <span className="drift">
            <Icon name={name} />
            <span className="tooltip">{labels[name]}</span>
          </span>
        </button>
      ))}
    </nav>
  );
}

export function AppWindow({
  name,
  origin,
  children,
  leave,
  onClosing,
}: {
  name: AppName;
  origin: HTMLElement | null;
  children: ReactNode;
  leave: (min: boolean) => void;
  onClosing: (min: boolean) => void;
}) {
  const el = useRef<HTMLDialogElement>(null),
    drag = useRef<{ x: number; y: number } | null>(null);
  const leaving = useRef(false);
  function transition(closing = false) {
    const a = el.current,
      b = origin?.getBoundingClientRect();
    if (!a || !a.animate) return null;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return a.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 130,
        direction: closing ? "reverse" : "normal",
        fill: "both",
      });
    }
    const w = a.getBoundingClientRect();
    const dx = b ? b.x + b.width / 2 - (w.x + w.width / 2) : 0;
    const dy = b ? b.y + b.height / 2 - (w.y + w.height / 2) : 35;
    return a.animate(
      [
        {
          opacity: 0,
          transform:
            "translate(" + dx * 0.62 + "px," + dy * 0.62 + "px) scale(.27)",
        },
        { opacity: 1, transform: "translate(0px,0px) scale(1)" },
      ],
      {
        duration: closing ? 230 : 440,
        easing: closing
          ? "cubic-bezier(.65,0,.9,.48)"
          : "cubic-bezier(.16,.86,.24,1.06)",
        direction: closing ? "reverse" : "normal",
        fill: "both",
      },
    );
  }
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    box.showModal();
    box.focus({ preventScroll: true });
    const anim = transition();
    const reset = () => {
      box.style.translate = "0px 0px";
    };
    window.addEventListener("resize", reset);
    return () => {
      window.removeEventListener("resize", reset);
      anim?.cancel();
      box.close();
    };
  }, []);
  function close(min = false) {
    if (leaving.current) return;
    leaving.current = true;
    onClosing(min);
    const end = () => {
      el.current?.close();
      leave(min);
      requestAnimationFrame(() => origin?.focus({ preventScroll: true }));
    };
    const anim = transition(true);
    if (anim) anim.onfinish = end;
    else end();
  }
  return (
    <dialog
      className={"sheet sheet-" + name + " glass"}
      aria-labelledby="title"
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === el.current) {
          const rect = el.current.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            close();
        }
      }}
    >
      <header
        className="titlebar"
        onPointerDown={(e) => {
          if (
            e.pointerType === "touch" ||
            e.button !== 0 ||
            (e.target as HTMLElement).closest("button") ||
            !el.current
          )
            return;
          const rect = el.current.getBoundingClientRect();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        }}
        onPointerMove={(e) => {
          if (!drag.current || !el.current) return;
          const box = el.current,
            w = box.offsetWidth,
            h = box.offsetHeight;
          const cl = (v: number, max: number) =>
            Math.max(8, Math.min(max - 8, v)) - max / 2;
          box.style.translate =
            cl(e.clientX - drag.current.x, innerWidth - w) +
            "px " +
            cl(e.clientY - drag.current.y, innerHeight - h) +
            "px";
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onPointerUp={() => (drag.current = null)}
      >
        <div id="title">
          <Icon name={name} />
          {labels[name]}
        </div>
        <div className="window-controls">
          <button aria-label="Minimize" onClick={() => close(true)}>
            <Minus />
          </button>
          <button aria-label="Close" onClick={() => close()}>
            <X />
          </button>
        </div>
      </header>
      <div className="sheet-body">{children}</div>
    </dialog>
  );
}
