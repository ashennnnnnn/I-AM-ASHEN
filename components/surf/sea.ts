import { layout, type Layout, type Round, birdHeight } from "./runner";
import type { Art } from "./sprites";
type C = CanvasRenderingContext2D;
type RGB = number[];
export type Palette = RGB[];
const tones = {
  // sky, dusk, horizon, foam, iridescence, swell, blue shadow, deep water, sunset, sun
  eclipse: [
    "090720",
    "261550",
    "985acd",
    "ffe1ff",
    "df8dff",
    "8651ed",
    "4231bb",
    "160e51",
    "ff73af",
    "ffdda0",
  ],
  phantom: [
    "020e27",
    "052e58",
    "1486bc",
    "d4ffff",
    "6af3ff",
    "068ee3",
    "1a46a4",
    "031b54",
    "ff8586",
    "ffedaa",
  ],
  crimson: [
    "190717",
    "481026",
    "d84954",
    "ffe5cb",
    "ff996b",
    "f83756",
    "9d114b",
    "350a2b",
    "ff5063",
    "fff0b2",
  ],
};
export const colors = (theme: string): Palette =>
  (tones[theme] || tones.eclipse).map((v: string) =>
    [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)),
  );
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const blend = (a: Palette, b: Palette, t: number) =>
  a.map((c, i) => c.map((v, j) => mix(v, b[i][j], t)));
function rgb(c: RGB, a = 1) {
  return (
    "rgba(" +
    Math.round(c[0]) +
    "," +
    Math.round(c[1]) +
    "," +
    Math.round(c[2]) +
    "," +
    a +
    ")"
  );
}
function ramp(g: CanvasGradient, stops: [number, RGB, number?][]) {
  for (const [offset, color, alpha] of stops)
    g.addColorStop(offset, rgb(color, alpha));
  return g;
}
const { sin, cos, PI } = Math;
const seed = (n: number) =>
  Math.abs(Math.sin(n * 40.173 + 11.6) * 7635.445) % 1;
function glow(
  c: C,
  x: number,
  y: number,
  rx: number,
  ry: number,
  light: RGB,
  alpha: number,
) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  c.fillStyle = ramp(c.createRadialGradient(0, 0, 0, 0, 0, 1), [
    [0, light, alpha],
    [0.52, light, alpha * 0.36],
    [1, light, 0],
  ]);
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function stars(
  c: C,
  w: number,
  h: number,
  t: number,
  p: Palette,
  game: number,
) {
  const n = Math.min(135, Math.round((w * h) / 8000) + 15);
  for (let j = 0; j < n; j++) {
    const x = w * seed(j + 16),
      y = h * (seed(j + 157) * 0.6);
    const d = j % 9 === 0 ? 2 : 1.2,
      b = 0.5 + 0.46 * sin(t * (0.9 + seed(101 + j)) + 4 * j);
    c.fillStyle = rgb(p[3], 0.1 + b * 0.55 + game * 0.15);
    c.fillRect(Math.floor(x), Math.floor(y), d, d);
    if (d === 2 && b > 0.62) {
      c.fillStyle = rgb(p[4], (b - 0.62) * 0.94);
      c.fillRect(x - 2, y, 6, 1);
      c.fillRect(x, y - 2, 1, 6);
    }
  }
}

// Pixel skyline appears only once the foreground has started sliding away.
function sunset(
  c: C,
  w: number,
  h: number,
  t: number,
  p: Palette,
  amount: number,
) {
  c.save();
  c.globalAlpha = amount;
  const r = Math.min(h * 0.17, w * 0.235),
    x = w * (w > h ? 0.765 : 0.695),
    y = h * 0.49;
  const cell = Math.max(1, r / 42);
  glow(c, x, y, r * 2.5, r * 2.2, p[8], 0.68);
  c.fillStyle = ramp(c.createLinearGradient(0, y - r, 0, y + r), [
    [0, p[9]],
    [0.48, p[8]],
    [1, p[4]],
  ]);
  for (let j = -42; j <= 42; j++) {
    if (
      j > -6 &&
      ((j + 6) % 6 === 0 || (j > 6 && j % 6 === 1) || (j > 18 && j % 6 === 2))
    )
      continue;
    const half = Math.round(Math.sqrt(42 * 42 - j * j)) * cell;
    c.fillRect(
      Math.round(x) - half,
      Math.round(y) + j * cell,
      2 * half,
      Math.ceil(cell) + 0.5,
    );
  }
  c.restore();
}
function skyMotion(
  c: C,
  w: number,
  h: number,
  t: number,
  p: Palette,
  amount: number,
) {
  c.save();
  c.globalAlpha = amount;
  for (let j = 0; j < 8; j++) {
    let dx =
      ((((seed(j + 7) * 1.6 * w - t * (6 + j * 1.65)) % (1.6 * w)) + 1.6 * w) %
        (1.6 * w)) -
      w * 0.3;
    const q =
      Math.max(2, Math.floor(Math.min(w, h) / 206)) * (j % 2 === 0 ? 1 : 1.4);
    dx = Math.round(dx / q) * q;
    const dy = Math.floor(((0.23 + seed(j + 12) * 0.29) * h) / q) * q;
    c.fillStyle = rgb(j % 3 === 0 ? p[8] : p[3], 0.11);
    for (const [off, row, len] of [
      [0, 0, 36],
      [7, 1, 24],
      [12, 2, 12],
      [15, 3, 7],
      [-6, -2, 12],
      [26, -2, 22],
    ])
      c.fillRect(dx + off * q, dy - row * q, len * q, q);
  }
  // A separate, distant flock is above the playable lanes.
  for (let j = 0; j < 4; j++) {
    const q = Math.max(1.4, Math.min(2.8, w / 440)) * (j % 2 === 0 ? 1 : 0.7);
    const dx =
      ((((w * 1.3 + seed(j + 31) * w - t * 17 - j * 37) % (w * 1.3)) +
        w * 1.3) %
        (w * 1.3)) -
      w * 0.13;
    const dy = h * (0.363 + sin(j * 15) * 0.056) + sin(t * 1.8 + j) * 7;
    c.fillStyle = rgb(p[0], 0.73);
    for (let i = -4; i <= 4; i++)
      c.fillRect(
        Math.round(dx + i * q),
        Math.round(
          dy - Math.min(Math.abs(i), 3) * q * Math.round(cos(t * 3 + j * 4)),
        ),
        q + 0.2,
        q + 0.1,
      );
  }
  c.restore();
}

const base = [0.565, 0.628, 0.695, 0.76, 0.82];
function swell(x: number, i: number, t: number, size: Layout, game: number) {
  const { w, h } = size;
  const a = (x / Math.max(530, w)) * PI * 2;
  const phase = t * (0.48 + i * 0.077) + i * 2.37;
  const amp =
    Math.min(w * 0.45, h * 0.45) *
    (0.063 + 0.009 * (i % 2)) *
    mix(1, 0.36, game);
  return (
    mix(base[i], 0.531 + i * 0.042, game) * h +
    amp *
      (sin(a * (1.03 + i * 0.155) + phase) +
        0.41 * sin(a * 2.2 - t * 0.54 + i * 1.81) +
        0.24 * cos(a * 3.5 + phase * 0.8))
  );
}
export function track(x: number, t: number, size: Layout, game: number) {
  const { w, h, y, idleY } = size;
  const a = (2 * PI * x) / Math.max(435, w);
  const amplitude = mix(
    Math.min(h * 0.032, w * 0.028, 35),
    Math.min(h * 0.013, w * 0.011, 11),
    game,
  );
  return (
    mix(idleY, y, game) +
    amplitude *
      (0.78 * sin(a * 1.43 + t * 1.23) +
        0.35 * cos(a * 2.86 + t * 1.9) +
        0.18 * sin(a * 5 + t * 0.95))
  );
}
function water(
  c: C,
  size: Layout,
  t: number,
  p: Palette,
  game: number,
  economy = false,
) {
  const { w, h } = size;
  const count = Math.ceil(w / (economy ? 16 : 10)) + 1,
    dx = w / count;
  const [top, dusk, horizon, foam, light, bright, shadow, deep] = p;
  for (let i = 0; i < 6; i++) {
    const front = i === 5;
    const ridge = front
      ? mix(size.idleY, size.y, game)
      : mix(base[i], 0.531 + i * 0.042, game) * h;
    const a = front
      ? Math.min(h * 0.042, 35)
      : Math.min(w * 0.45, h * 0.45) * 0.074 * mix(1, 0.42, game);
    const pth = new Path2D();
    const pts: number[] = [];
    for (let j = 0; j <= count; j++) {
      const x = j * dx;
      const y = front ? track(x, t, size, game) : swell(x, i, t, size, game);
      pts.push(y);
      if (!j) pth.moveTo(x, y);
      else pth.lineTo(x, y);
    }
    const fill = new Path2D(pth);
    fill.lineTo(w, h + 2);
    fill.lineTo(0, h + 2);
    fill.closePath();
    const tone = [light, horizon, bright, shadow, bright, shadow][i];
    const lower = [bright, shadow, shadow, deep, deep, top][i];
    c.fillStyle = ramp(
      c.createLinearGradient(
        0,
        ridge - a * 1.28,
        0,
        Math.max(ridge + a * 1.65, h),
      ),
      [
        [0, tone, 0.95],
        [0.43, lower, 0.97],
        [1, front ? top : deep, 1],
      ],
    );
    c.fill(fill);
    // The inner rim moves at a different speed, so the layer folds and unfolds.
    const shift = 0.5 + 0.37 * sin(t * 0.69 + i * 1.94);
    if (!economy || i >= 3) {
      const band = new Path2D(pth);
      const edge = new Path2D(pth);
      for (let j = count; j >= 0; j--) {
        const x = j * dx,
          angle = (2 * PI * x) / w;
        const k = 0.5 + 0.5 * sin(angle * 1.17 + t * 0.73 + i * 3.1);
        band.lineTo(x, pts[j] + a * (0.13 + 1.76 * k * k));
        edge.lineTo(x, pts[j] + 0.8 + a * 0.216 * (1 - k));
      }
      band.closePath();
      edge.closePath();
      c.fillStyle = ramp(c.createLinearGradient(0, 0, w, 0), [
        [0, foam, 0.13],
        [shift * 0.62, bright, 0.19],
        [shift, light, 0.32],
        [0.6 + shift * 0.4, foam, 0.03],
        [1, light, 0.24],
      ]);
      c.fill(band);
      c.fillStyle = ramp(c.createLinearGradient(0, 0, w, 0), [
        [0, light, 0.22],
        [shift * 0.7, foam, 0.02],
        [shift, foam, 0.4],
        [1, light, 0.07],
      ]);
      if (!economy) c.fill(edge);
    }
    c.lineWidth = front ? 1.9 : 1.15;
    c.strokeStyle = ramp(c.createLinearGradient(0, 0, w, 0), [
      [0, foam, 0.53],
      [shift * 0.73, light, 0.24],
      [shift, foam, 0.94],
      [shift + (1 - shift) * 0.42, light, 0.37],
      [1, foam, 0.65],
    ]);
    c.stroke(pth);
    if (!economy && i > 1) {
      c.save();
      c.clip(fill);
      glow(c, w * shift, ridge, a * 3.9, a * 1.24, light, front ? 0.42 : 0.28);
      for (let k = 1; k <= 3; k++) {
        const fine = new Path2D();
        for (let j = 0; j <= count; j++) {
          const height =
            pts[j] +
            a *
              (0.24 * k +
                0.29 *
                  k *
                  (1 + cos((j / count) * 7 + t * 0.66 + i + k * 0.34)));
          if (j === 0) fine.moveTo(0, height);
          else fine.lineTo(j * dx, height);
        }
        c.lineWidth = 0.72;
        c.strokeStyle = rgb(k === 2 ? foam : light, 0.16 / k + 0.03);
        c.stroke(fine);
      }
      c.restore();
    }
    if (i === 4 || front) {
      for (let k = 1; k <= 22; k++) {
        const x =
          ((((seed(k + 19 * i) - t * 0.043 + 101) % 1) + 1) % 1) * (w - 3);
        const u = Math.floor(x / dx);
        c.fillStyle = rgb(
          foam,
          (0.25 + 0.22 * cos(k * 12.8 + t * 2.3)) * (front ? 1 : 0.53),
        );
        c.fillRect(
          x,
          pts[u] + a * seed(k + 55) * 1.52,
          2 + seed(18 + k) * w * 0.015,
          front ? 1.5 : 1,
        );
      }
    }
  }
}

function sky(c: C, size: Layout, t: number, p: Palette, game: number) {
  const { w, h } = size;
  c.fillStyle = ramp(c.createLinearGradient(0, 0, 0, h), [
    [0, p[0]],
    [0.3, p[1]],
    [0.66, p[2]],
    [1, p[0]],
  ]);
  c.fillRect(0, 0, w, h);
  glow(
    c,
    w * (0.7 + 0.18 * sin(t * 0.28)),
    h * 0.49,
    w * 0.47,
    h * 0.42,
    p[4],
    0.48,
  );
  glow(
    c,
    w * (0.18 + 0.13 * sin(t * 0.47)),
    h * 0.58,
    w * 0.42,
    h * 0.43,
    p[5],
    0.47,
  );
  glow(c, w * 0.45, h * 0.39, w * 0.29, h * 0.27, p[0], 0.3);
  stars(c, w, h, t, p, game);
  if (game > 0) sunset(c, w, h, t, p, game);
}
export function sea(c: C, size: Layout, t: number, p: Palette, game: number) {
  sky(c, size, t, p, game);
  if (game > 0) skyMotion(c, size.w, size.h, t, p, game);
  water(c, size, t, p, game);
}

// On a slow display, keep a copy of the sky and spend each frame on the surf,
// distant gulls and clouds. A colour change or resize invalidates the copy.
export function lighterBackdrop() {
  const cache = document.createElement("canvas");
  const brush = cache.getContext("2d", { alpha: false });
  let previous: Palette,
    level = -1;
  return (c: C, size: Layout, t: number, p: Palette, game: number) => {
    if (!brush || (game !== 1 && game !== 0)) return sea(c, size, t, p, game);
    const { w, h } = size;
    const width = c.canvas.width,
      height = c.canvas.height;
    if (
      previous !== p ||
      game !== level ||
      cache.width !== width ||
      cache.height !== height
    ) {
      cache.width = width;
      cache.height = height;
      brush.setTransform(width / w, 0, 0, height / h, 0, 0);
      sky(brush, size, t, p, game);
      previous = p;
      level = game;
    }
    c.drawImage(cache, 0, 0, w, h);
    if (game) skyMotion(c, w, h, t, p, game);
    water(c, size, t, p, game, true);
  };
}

export function swatch(canvas: HTMLCanvasElement, theme: string) {
  const c = canvas.getContext("2d");
  if (c) sea(c, layout(canvas.width, canvas.height, 0), 1.45, colors(theme), 0);
}

export function actors(
  c: C,
  size: Layout,
  t: number,
  game: number,
  round: Round,
  art: Art,
  hover: number,
) {
  const { w, h } = size;
  const x = mix(size.idleX, size.x, game),
    y = track(x, t, size, game);
  const unit = mix(size.idleUnit * (1 + hover * 0.1), size.unit, game);
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(Math.round(x), Math.round(y));
  c.scale(unit, unit);
  if (round.phase !== "over") {
    for (const bird of round.birds) {
      const phase = Math.sin(round.time * 14 + bird.flap);
      const sprite = art.birds[phase > 0.38 ? 0 : phase < -0.38 ? 2 : 1];
      const base = birdHeight(bird.high);
      const by = -base + Math.sin(round.time * 5 + bird.flap) * 0.85;
      c.drawImage(sprite, bird.x - 11, by - (phase > 0.38 ? 9 : 4));
    }
  }
  if (round.phase !== "over") {
    const falling = round.phase === "falling";
    const f = round.fallTime;
    const height = falling ? round.crashHeight : round.height;
    const angle = Math.atan2(
      track(x + 15, t, size, game) - track(x - 15, t, size, game),
      30,
    );
    if (!falling && height < 1) {
      for (let i = 0; i < 17; i++) {
        const u = (t * (0.95 + seed(i) * 0.83) + seed(i + 27)) % 1;
        c.fillStyle = rgb([224, 255, 255], (1 - u) * 0.93);
        c.fillRect(
          -9 - 21 * u,
          -(1 - u) * u * seed(i + 26) * 22,
          u * 0.9 + 0.5,
          1,
        );
      }
    }
    if (falling && f > 0.46) {
      const a = f - 0.46;
      for (let j = 0; j < 31; j++) {
        c.fillStyle = rgb([230, 242, 255], Math.max(0, 1 - 1.55 * a));
        c.fillRect(
          -7 + (seed(j + 6) - 0.5) * a * 119,
          -a * (46 + seed(j + 2) * 49) + a * a * 146,
          1 + seed(j) * 1.7,
          1.6,
        );
      }
    }
    c.save();
    if (falling) {
      c.translate(23 * f, -height - 47 * f + 155 * f * f);
      c.rotate(5 * f);
    } else {
      c.translate(0, -height);
      c.rotate(height > 0 ? -0.17 * cos(round.jumpTime * 3.5) : angle * 0.63);
    }
    c.drawImage(art.board, -17, -3);
    c.restore();
    const body = round.low ? art.crouch : art.rider;
    c.save();
    if (falling) {
      const drop = (h - y) / unit + 70;
      c.translate(
        -Math.min(19 * f, (x / unit) * 0.58),
        -height - 15 - 51 * f + drop * f * f,
      );
      c.rotate(-5.8 * f);
      c.drawImage(body, -body.width / 2, -body.height / 2);
    } else {
      c.translate(0, -height - 0.3);
      c.rotate(angle * 0.36 + Math.sin(t * 2) * 0.03);
      c.drawImage(body, -Math.floor(body.width / 2), -body.height);
    }
    c.restore();
  }
  c.restore();
  return { x, y, unit };
}
