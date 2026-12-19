// Coordinates are in sprite pixels above the moving surface, regardless of resolution.
export type Phase =
  "home" | "ready" | "running" | "paused" | "falling" | "over";
export type Bird = { x: number; high: boolean; passed: boolean; flap: number };
export type Cue =
  "surfIn" | "hop" | "duck" | "pass" | "wipeout" | "splash" | "finish";
export const flight = 0.93;
export const jumpHeight = 27;
export const birdHeight = (high: boolean) => (high ? 25 : 6);
export const leap = (t: number) =>
  t <= 0 || t >= flight
    ? 0
    : (4 * jumpHeight * t * (flight - t)) / (flight * flight);
const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));

export function layout(w: number, h: number, bottom: number) {
  const compact = w <= 640;
  const idleUnit = compact
    ? Math.min(2, w / 202)
    : Math.min(3, w / 244, h / 205);
  const idleX = compact ? w * 0.099 : Math.max(70, w * 0.082);
  const idleY =
    h -
    (compact
      ? Math.max(h <= 710 ? 10 : 18, bottom) + idleUnit * 7
      : Math.max(bottom + 26, Math.min(h * 0.115, 111)));
  const unit = Math.min(3.55, w / 163, h / 136);
  const x = clamp(w * 0.187, unit * 26, w * 0.255);
  const y = Math.min(h * 0.722, h - bottom - clamp(h * 0.19, 73, 130));
  return { w, h, unit, x, y, idleUnit, idleX, idleY };
}
export type Layout = ReturnType<typeof layout>;

export class Round {
  phase: Phase = "home";
  birds: Bird[] = [];
  time = 0;
  cleared = 0;
  jumpTime = 0;
  holding = false;
  duckTime = 0;
  fallTime = 0;
  crashHeight = 0;
  lastPass = -10;
  next = 0;
  count = 0;
  lastHigh = false;
  streak = 0;
  score = 0;
  best = 0;
  record = false;
  private previousBest = 0;
  constructor(
    public sound: (name: Cue) => void,
    public save: (score: number) => void,
    private random = Math.random,
  ) {}
  get height() {
    return leap(this.jumpTime);
  }
  get low() {
    return !this.jumpTime && (this.holding || this.duckTime > 0);
  }
  get speed() {
    return 1 + Math.min(0.42, this.time * 0.006);
  }
  clear() {
    this.birds = [];
    this.time =
      this.cleared =
      this.score =
      this.count =
      this.streak =
      this.fallTime =
      this.crashHeight =
      this.jumpTime =
      this.duckTime =
        0;
    this.lastPass = -10;
    this.record = this.holding = false;
    this.next = 0;
    this.previousBest = this.best;
  }
  enter() {
    this.clear();
    this.phase = "ready";
    this.sound("surfIn");
  }
  run() {
    this.clear();
    this.phase = "running";
    this.next = 0.12;
  }
  leave() {
    this.save(this.best);
    this.phase = "home";
    this.clear();
  }
  pause() {
    if (this.phase === "running") {
      this.phase = "paused";
      this.holding = false;
      this.save(this.best);
    } else if (this.phase === "paused") this.phase = "running";
  }
  jump() {
    if (this.phase === "ready") this.run();
    if (this.phase !== "running" || this.jumpTime > 0) return;
    this.duckTime = 0;
    this.holding = false;
    this.jumpTime = 0.001;
    this.sound("hop");
  }
  duck(pressed: boolean) {
    if (!pressed) {
      this.holding = false;
      return;
    }
    if (this.phase !== "running" || this.holding) return;
    this.holding = true;
    this.duckTime = 0.8;
    this.sound("duck");
  }
  private spawn(worldWidth: number) {
    // Teach each lane once, then vary both lane and spacing. No impossible pairs.
    let high =
      this.count === 0 ? false : this.count === 1 ? true : this.random() < 0.46;
    if (this.streak >= 3) high = !this.lastHigh;
    this.streak = high === this.lastHigh ? this.streak + 1 : 1;
    this.lastHigh = high;
    this.birds.push({
      x: worldWidth + 13,
      high,
      passed: false,
      flap: this.random() * 6.28,
    });
    this.count++;
    this.next = 1.52 + this.random() * 0.59 - (this.speed - 1) * 0.69;
  }
  resize(old: Layout, size: Layout) {
    const ratio = (size.w - size.x) / size.unit / ((old.w - old.x) / old.unit);
    for (const b of this.birds) b.x *= ratio;
  }
  tick(dt: number, size: Layout) {
    if (this.phase === "falling") {
      const prior = this.fallTime;
      this.fallTime += dt;
      if (prior < 0.46 && this.fallTime >= 0.46) this.sound("splash");
      if (this.fallTime >= 1.18) {
        this.phase = "over";
        this.sound("finish");
      }
      return;
    }
    if (this.phase !== "running") return;
    this.time += dt;
    if (this.jumpTime > 0) {
      this.jumpTime += dt;
      if (this.jumpTime >= flight) this.jumpTime = 0;
    }
    this.duckTime = Math.max(0, this.duckTime - dt);
    const runway = (size.w - size.x) / size.unit;
    // Leave a similar reaction window on short portrait screens and widescreen displays.
    const velocity = Math.max(77, (runway + 13) / 2.16) * this.speed;
    this.next -= dt;
    if (this.next <= 0) this.spawn(runway);
    for (const b of this.birds) {
      b.x -= velocity * dt;
      const y = birdHeight(b.high);
      const horizontal = b.x < 14 && b.x > -13;
      if (
        horizontal &&
        y + 4 > this.height + 1 &&
        y - 4 < this.height + (this.low ? 16 : 28)
      ) {
        this.crashHeight = this.height;
        this.phase = "falling";
        this.holding = false;
        this.record = this.score > this.previousBest;
        this.save(this.best);
        this.sound("wipeout");
        return;
      }
      if (!b.passed && b.x <= -14) {
        this.cleared++;
        b.passed = true;
        this.lastPass = this.time;
        this.sound("pass");
      }
    }
    if (this.birds.length && this.birds[0].x < -(size.x / size.unit + 18))
      this.birds.shift();
    this.score = Math.floor(this.time * 10) + this.cleared * 25;
    if (this.score > this.best) {
      this.best = this.score;
      if (this.score % 10 === 0) this.save(this.best);
    }
  }
}
