import type { CSSProperties } from "react";

// Keep each reflection on the actual ridgeline in the 1672 x 941 wallpaper.
const crest =
  "M-14 796 C135 668 368 610 587 626 C807 636 1047 726 1209 705 C1438 684 1496 488 1518 290 C1536 155 1583 64 1681 -12";
const fold =
  "M264 982 C405 893 593 777 785 756 C976 730 1067 807 1311 695 C1450 633 1504 474 1523 257";

export function Reflections() {
  return (
    <svg
      className="reflections"
      viewBox="0 0 1672 941"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="sheen">
          <stop stopColor="#fff" />
          <stop offset=".12" stopColor="#fae9ff" stopOpacity=".9" />
          <stop offset=".45" stopColor="#d6a6ff" stopOpacity=".45" />
          <stop offset="1" stopColor="#b789ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[crest, fold, crest].map((path, i) => (
        <g key={i} opacity={[0.96, 0.49, 0.59][i]}>
          <animateMotion
            path={path}
            rotate="auto"
            begin={["-2s", "-5s", "-9s"][i]}
            dur={["12s", "15s", "12s"][i]}
            calcMode="paced"
            repeatCount="indefinite"
          />
          <ellipse fill="url(#sheen)" rx="76" ry="4" />
          <ellipse fill="url(#sheen)" rx="64" ry="21" opacity=".57" />
          <ellipse fill="url(#sheen)" rx="9" ry="9" />
        </g>
      ))}
    </svg>
  );
}

// Stable placement through hydration and theme changes. Motion stays in CSS.
const motes = Array.from({ length: 58 }, (_, i) => {
  const phase = (n: number) =>
    Number((Math.abs(Math.sin(n * 79.243) * 1723.75) % 1).toFixed(5));
  const size = i % 7 === 0 ? 3.4 : 1.2 + phase(i + 15) * 1.55;
  return {
    left: phase(i + 8) * 100 + "%",
    top: phase(i + 37) * 105 + "%",
    width: size + "px",
    height: size + "px",
    "--rise": -(76 + phase(i + 76) * 132) + "px",
    "--drift": phase(i + 50) * 105 - 35 + "px",
    "--speed": 9 + phase(i + 37) * 13 + "s",
    "--delay": -phase(i + 4) * 24 + "s",
    "--light": 0.35 + phase(i + 42) * 0.6,
  } as CSSProperties;
});
export function Motes() {
  return (
    <span aria-hidden="true" className="motes">
      {motes.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </span>
  );
}
