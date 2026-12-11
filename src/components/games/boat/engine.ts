// Завиар уралдаан canvas engine, ported from references/zavi_uraldaan.html.
// Same lake, sky, gates, boat, rowing, splashes, confetti, fireworks and sounds; one
// rower instead of two teams. The server decides every gate: the engine reports the
// gates it reaches and waits for the server's answer (GAMES_SPEC §8.4).
import type { BoatPhysics, BoatQuestion } from "@/lib/games";
import { AVATARS, circ, drawArm, drawBackBody, drawBackHead, ell, star5 } from "./avatars";

export const LETTER = ["A", "B", "C", "D"];
export const LANE_COL = ["#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899"];
const GOOD = "#22c55e", BAD = "#ef4444", GOLD = "#f5c451", SHOW_GOLD = "#e8b54a";
export const NQ = 7;
const RE = 2.2, LAT = 3.0, BS = 1.25, ZMAX = 46;
const REST = 0.8, ROW_SPD = 2.3;
const ZL = 2.3, HG = 0.11, RW = 0.085;
/** The single rower is drawn a little larger than the original's two */
const ROWER_SCALE = 1.35;
/** "ТӨГС!" from this aim bonus up (40 of 50 in the original, scaled to our 40) */
const PERFECT_BONUS = 32;
const CONF_COLS = ["#f5c451", "#e0313f", "#ffffff", "#2f9e44", "#ffd43b", "#ff6b6b", "#c0eb75"];

type Pt = [number, number, number];
type Gate = {
  type: "q" | "a"; z: number; qi: number;
  passed?: boolean; pending?: boolean; ok?: boolean; chosen?: number; correctLane?: number;
};
type Particle = {
  x: number; y: number; vx: number; vy: number; g: number; life: number; t: number; c: string; s: number;
  kind: "c" | "r" | "ring"; rot: number; vr: number; drag?: number; sway?: number;
};
type Pop = { t: string; sub?: string; c: string; a: number };
type Status = "idle" | "count" | "run" | "crash" | "win" | "done";

export type EngineHooks = {
  /** The boat passed question gate i: ask the server for the question */
  onQuestionGate?: (i: number) => void;
  /** The boat reached answer gate i in `lane`, `offset` from its centre */
  onAnswerGate?: (i: number, lane: number, offset: number) => void;
  /** The crash or finish animation is over */
  onDone?: () => void;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mod = (a: number, n: number) => ((a % n) + n) % n;
const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const easeBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const hw = (u: number) => 0.31 * Math.sqrt(Math.max(0, 1 - u * u));
function oarPose(p: number) {
  if (p < 0.55) { const k = p / 0.55, e = k * k * (3 - 2 * k); return { th: -0.55 + e, inW: true, lift: 0 }; }
  const k = (p - 0.55) / 0.45, e = k * k * (3 - 2 * k); return { th: 0.45 - e, inW: false, lift: Math.sin(k * Math.PI) * 0.05 };
}

export class BoatEngine {
  private ctx: CanvasRenderingContext2D;
  private W = 0; private H = 0; private hor = 0; private cx = 0; private F = 1; private CH = 1; private zN = 1;
  private top = 0; private bottom = 0;
  private dpr = 1;
  private font = "system-ui, sans-serif";
  private bg: HTMLCanvasElement | null = null;
  private raf = 0; private last = 0; private running = false;
  private timers = new Set<number>();
  private AC: AudioContext | null = null;
  private reduced = false;

  private readonly MT = Array.from({ length: 20 }, () => 0.06 + Math.random() * 0.12);
  private readonly MT2 = Array.from({ length: 34 }, () => 0.02 + Math.random() * 0.05);
  private readonly STARS = Array.from({ length: 110 }, () => ({ x: Math.random() * 1.3 - 0.15, y: Math.random() * 0.8, r: Math.random() * 1.4 + 0.3, sp: 0.5 + Math.random() * 2, ph: Math.random() * 6 }));
  private readonly SNOW = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 2.4 + 0.8, v: 0.04 + Math.random() * 0.08, ph: Math.random() * 6 }));

  private parts: Particle[] = [];
  private floats: { t: number; x0: number; y0: number; txt: string }[] = [];
  private keys = { L: false, R: false };
  private row = [{ p: REST }, { p: REST }];
  private g = {
    x: 0, vx: 0, objs: [] as Gate[], travel: 0, status: "idle" as Status, st: 0, lc: 4,
    speed: 0, qi: 0, correct: 0, pop: null as Pop | null, flash: null as { c: string; t: number; m: number } | null,
    spin: 0, spinV: 0, crossTravel: 0, doneSent: false,
  };
  private bob = 0;
  private pendingGate: Gate | null = null;
  private questions: (BoatQuestion | undefined)[] = [];
  private devLanes: number[] | null = null;
  private demo = false;

  sound = false;
  avatar = 0;
  name = "";

  constructor(private canvas: HTMLCanvasElement, private physics: BoatPhysics, private hooks: EngineHooks = {}, opts: { demo?: boolean } = {}) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
    this.demo = !!opts.demo;
    this.reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const family = getComputedStyle(canvas).fontFamily;
    if (family) this.font = family;
    this.resize();
    if (this.demo) this.demoReset();
  }

  // ---------- Public controls ----------

  /** Canvas size changed, or the HUD/buttons above and below the lake did. */
  resize(top = this.top, bottom = this.bottom) {
    this.top = top; this.bottom = bottom;
    // Mid-range phones: at most 2 device pixels per CSS pixel (skill §6)
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, this.canvas.clientWidth), H = Math.max(1, this.canvas.clientHeight);
    this.W = W; this.H = H;
    this.canvas.width = Math.round(W * this.dpr); this.canvas.height = Math.round(H * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const y1 = Math.max(top + 120, H - bottom);
    const span = y1 - top;
    this.hor = top + span * 0.2;
    this.cx = W / 2;
    this.F = Math.min(W * 0.56, span * 1.1);
    const boatY = y1 - span * 0.11;
    this.CH = (boatY - this.hor) * this.physics.boatZ / this.F;
    this.zN = this.CH * this.F / (H - this.hor) * 0.85;
    this.bg = null; // rebuilt on the next frame
    if (!this.running) this.render();
  }

  setKeys(L: boolean, R: boolean) { this.keys.L = L; this.keys.R = R; }

  /** 3-2-1, then row from question gate `from` with the points already earned. */
  start(from: number) {
    const p = this.physics;
    this.parts = []; this.floats = [];
    Object.assign(this.g, {
      x: 0, vx: 0, travel: this.g.travel, status: "count", st: 0, lc: 4, qi: from, correct: from,
      speed: p.baseSpeed + p.speedStep * from, pop: null, flash: null, spin: 0, spinV: 0, doneSent: false,
      objs: [{ type: "q", z: from === 0 ? p.firstQuestionZ : p.nextQuestionZ, qi: from }],
    });
    this.play();
  }

  setQuestion(i: number, q: BoatQuestion) { this.questions[i] = q; }
  setDevLanes(lanes: number[] | null) { this.devLanes = lanes; }

  /** The server's answer for the gate the boat just passed. */
  resolveAnswer(i: number, r: { correct: boolean; points: number; correctLane?: number }) {
    const o = this.pendingGate;
    if (!o || o.qi !== i) return;
    this.pendingGate = null; o.pending = false; o.ok = r.correct;
    const g = this.g, [bx, by] = this.P(g.x, this.physics.boatZ);
    if (r.correct) {
      const perfect = r.points - 100 >= PERFECT_BONUS;
      g.correct++;
      g.flash = { c: "34,197,94", t: 0.4, m: 0.4 };
      g.pop = { t: perfect ? "ТӨГС!" : "ЗӨВ!", sub: perfect ? "Яг голоор гарлаа" : undefined, c: perfect ? GOLD : "#4ade80", a: 0 };
      this.burst(bx, by - this.H * 0.08, perfect ? 90 : 55, perfect ? CONF_COLS : ["#4ade80", "#bbf7d0", "#ffffff", GOLD]);
      this.ring(bx, by - this.H * 0.07, perfect ? GOLD : "#4ade80");
      this.fireworks(perfect ? 2 : 1);
      if (!this.demo) this.floats.push({ t: 0, x0: bx, y0: by - this.H * 0.14, txt: `+${r.points}` });
      this.sfx.ok(perfect);
      this.vibrate(30);
      if (this.demo) { this.later(() => this.demoReset(), 1600); return; }
      if (g.correct === NQ) {
        g.status = "win"; g.st = 0;
        this.later(() => { this.sfx.win(); this.confetti(220); this.fireworks(6); }, 400);
      } else {
        g.qi++;
        g.speed = this.physics.baseSpeed + this.physics.speedStep * g.qi;
        // Keep the server's distances: the next gate is measured from the answer gate
        g.objs.push({ type: "q", z: this.physics.nextQuestionZ - (g.travel - g.crossTravel), qi: g.qi });
      }
    } else {
      o.correctLane = r.correctLane;
      g.status = "crash"; g.st = 0;
      const lane = r.correctLane ?? 0;
      g.spinV = 15 * (g.x >= this.physics.laneCentres[lane] ? 1 : -1);
      this.keys.L = this.keys.R = false;
      g.flash = { c: "239,68,68", t: 0.8, m: 0.8 };
      const answer = this.questions[i]?.answers[lane];
      g.pop = { t: "БУРУУ", sub: answer !== undefined ? `Зөв хариулт: ${LETTER[lane]} · ${answer}` : undefined, c: "#f87171", a: 0 };
      this.burst(bx, by - this.H * 0.04, 50, ["#93c5fd", "#ffffff", "#60a5fa"], 320);
      this.sfx.bad();
      this.vibrate([60, 40, 120]);
    }
  }

  /** The race is over without an animation (a skipped gate after a reload). */
  stop() { this.g.status = "done"; }

  pause() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.keys.L = this.keys.R = false;
  }

  play() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.pause();
    this.timers.forEach((t) => window.clearTimeout(t));
    this.timers.clear();
    void this.AC?.close().catch(() => {});
    this.AC = null;
  }

  // ---------- Loop ----------

  private loop = (now: number) => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.update(dt); this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private later(fn: () => void, ms: number) {
    const t = window.setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
  }

  private P(x: number, z: number): Pt { const s = this.F / z; return [this.cx + x * s, this.hor + this.CH * s, s]; }
  private alphaZ(z: number) { return Math.min(clamp((ZMAX - z) / 8, 0, 1), clamp((z - 1.0) / 1.2, 0, 1)); }

  // ---------- Sound and haptics ----------

  private tone(f: number, d: number, type: OscillatorType = "sine", v = 0.12, delay = 0) {
    if (!this.sound) return;
    try {
      const W = window as unknown as { webkitAudioContext?: typeof AudioContext };
      this.AC = this.AC || new (window.AudioContext || W.webkitAudioContext!)();
      const AC = this.AC, t0 = AC.currentTime + delay;
      const o = AC.createOscillator(), gn = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t0);
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(v, t0 + 0.01);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(gn).connect(AC.destination); o.start(t0); o.stop(t0 + d + 0.02);
    } catch { /* no audio */ }
  }
  private sfx = {
    count: () => this.tone(523, 0.15, "triangle", 0.12),
    go: () => { this.tone(784, 0.12, "triangle", 0.14); this.tone(1046, 0.35, "triangle", 0.14, 0.1); },
    gate: () => { this.tone(392, 0.1, "sine", 0.08); this.tone(587, 0.16, "sine", 0.08, 0.06); },
    ok: (perfect: boolean) => { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.13, i * 0.07)); if (perfect) this.tone(1568, 0.4, "sine", 0.08, 0.3); },
    bad: () => { this.tone(220, 0.25, "sawtooth", 0.1); this.tone(155, 0.5, "sawtooth", 0.1, 0.18); },
    win: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.12, i * 0.11)),
  };
  /** Light haptics on Android; iOS has no vibrate and ignores it */
  private vibrate(pattern: number | number[]) {
    if (this.demo) return;
    try { navigator.vibrate?.(pattern); } catch { /* not allowed */ }
  }

  // ---------- Effects ----------

  private burst(x: number, y: number, n: number, cols: string[], spd = 420) {
    if (this.reduced) n = Math.min(n, 12);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = spd * (0.3 + Math.random() * 0.7);
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 600, life: 0.9 + Math.random() * 0.5, t: 0,
        c: cols[i % cols.length], s: 3 + Math.random() * 5, kind: Math.random() < 0.5 ? "c" : "r", rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12 });
    }
  }
  private confetti(n: number) {
    if (this.reduced) return;
    for (let i = 0; i < n; i++)
      this.parts.push({ x: Math.random() * this.W, y: -20 - Math.random() * this.H * 0.5, vx: (Math.random() - 0.5) * 80, vy: 120 + Math.random() * 180, g: 60,
        life: 3.5 + Math.random() * 2, t: 0, c: CONF_COLS[i % CONF_COLS.length], s: 6 + Math.random() * 6, kind: "r", rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, sway: Math.random() * 6 });
  }
  private firework(x: number, y: number) {
    const cols = [["#ff4d5e", "#ffd43b"], ["#4dabf7", "#ffffff"], ["#69db7c", "#ffd43b"], ["#b197fc", "#ff8fab"], ["#ffd43b", "#ffffff"]][rnd(0, 4)];
    for (let i = 0; i < 70; i++) {
      const a = i / 70 * Math.PI * 2, v = 180 + Math.random() * 120;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 110, drag: 1.6, life: 1.3 + Math.random() * 0.5, t: 0, c: cols[i % 2], s: 3.2, kind: "c", rot: 0, vr: 0 });
    }
    this.tone(90 + Math.random() * 40, 0.35, "sawtooth", 0.05); this.tone(1800 + Math.random() * 600, 0.25, "triangle", 0.015, 0.05);
  }
  private fireworks(n: number) {
    if (this.reduced) return;
    const skyTop = this.top, skyH = Math.max(40, this.hor - this.top);
    for (let i = 0; i < n; i++)
      this.later(() => this.firework(this.W * (0.5 + (Math.random() - 0.5) * 0.8), skyTop + skyH * (0.2 + Math.random() * 0.6)), i * 280);
  }
  private ring(x: number, y: number, c: string) { this.parts.push({ x, y, vx: 0, vy: 0, g: 0, kind: "ring", t: 0, life: 0.7, c, s: 0, rot: 0, vr: 0 }); }
  private splash(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 120 + Math.random() * 200;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 900, life: 0.5 + Math.random() * 0.3, t: 0, c: i % 3 ? "#e7f5ff" : "#a5d8ff", s: 2 + Math.random() * 3, kind: "c", rot: 0, vr: 0 });
    }
  }

  // ---------- Update ----------

  private updParts(dt: number) {
    if (this.g.status !== "crash" && !this.reduced)
      for (const f of this.SNOW) { f.y += f.v * dt; if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); } }
    for (const p of this.parts) {
      p.t += dt;
      if (p.kind === "ring") continue;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.vy += p.g * dt; p.x += (p.vx + (p.sway ? Math.sin(p.t * 3 + p.sway) * 60 : 0)) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.t < p.life && p.y < this.H + 40);
    for (const f of this.floats) f.t += dt;
    this.floats = this.floats.filter((f) => f.t < 1);
  }

  private updRow(dt: number) {
    const s = this.g.status;
    if (s !== "run" && s !== "count" && s !== "win") return;
    [this.keys.L, this.keys.R].forEach((on, i) => {
      const r = this.row[i], prev = r.p;
      if (on) {
        r.p = (r.p + dt * ROW_SPD) % 1;
        if (r.p < prev) { // the blade enters the water
          const side = i ? 1 : -1, pose = oarPose(0), dx = side * Math.cos(pose.th), dy = Math.sin(pose.th);
          const [sx, sy] = this.bp(side * hw(0.4) + dx * 0.55, -0.3 + dy * 0.55, 0);
          this.splash(sx, sy, 16); this.tone(300 + Math.random() * 80, 0.08, "sine", 0.03);
        }
      } else if (r.p < REST) r.p = Math.min(REST, r.p + dt * ROW_SPD);
      else if (r.p > REST) r.p = Math.max(REST, r.p - dt * ROW_SPD * 0.6);
    });
  }

  private update(dt: number) {
    const g = this.g, p = this.physics;
    this.updParts(dt);
    this.updRow(dt);
    if (g.flash) { g.flash.t -= dt; if (g.flash.t <= 0) g.flash = null; }
    // The crash word and the correct answer stay up until the result
    if (g.pop) { g.pop.a += dt; if (g.pop.a > 1.4 && g.status !== "crash") g.pop = null; }
    if (g.status === "idle" || g.status === "done") { g.travel += 3 * dt; return; }
    if (g.status === "count") {
      g.travel += 2 * dt; g.st += dt;
      const n = 3 - Math.floor(g.st);
      if (n !== g.lc) { g.lc = n; if (n > 0) this.sfx.count(); }
      if (g.st >= p.countdownMs / 1000) { g.status = "run"; g.pop = { t: "ЯВ!", c: GOLD, a: 0 }; this.sfx.go(); }
      return;
    }
    if (g.status === "crash" || g.status === "win") {
      g.st += dt;
      if (g.status === "crash") { g.vx *= 0.9; g.spin += g.spinV * dt; g.spinV *= Math.exp(-1.8 * dt); }
      else g.travel += g.speed * dt;
      if (g.st > (g.status === "crash" ? 3.4 : 3.2) && !g.doneSent) { g.doneSent = true; this.hooks.onDone?.(); }
      return;
    }

    if (this.demo) this.demoSteer();
    const dir = (this.keys.R ? 1 : 0) - (this.keys.L ? 1 : 0);
    g.vx += (dir * LAT - g.vx) * Math.min(1, dt * 9);
    g.x = clamp(g.x + g.vx * dt, -1.9, 1.9);
    // The boat's place across the lake, for the e2e tests to steer by (written only when it changes)
    const xs = g.x.toFixed(1);
    if (xs !== this.canvas.dataset.x) this.canvas.dataset.x = xs;
    const dz = g.speed * dt;
    g.travel += dz;
    const n = g.objs.length;
    for (let i = 0; i < n; i++) {
      const o = g.objs[i];
      o.z -= dz;
      if (o.type === "q" && !o.passed && o.z <= p.boatZ) {
        o.passed = true;
        g.objs.push({ type: "a", z: p.answerZ, qi: o.qi });
        this.sfx.gate();
        this.hooks.onQuestionGate?.(o.qi);
      }
      if (o.type === "a" && o.ok === undefined && !o.pending && o.z <= p.boatZ) {
        const lanes = p.laneCentres;
        const lane = clamp(Math.floor(g.x + 2), 0, lanes.length - 1);
        const offset = clamp(g.x - lanes[lane], -0.5, 0.5);
        o.pending = true; o.chosen = lane;
        this.pendingGate = o; g.crossTravel = g.travel;
        if (this.demo) this.resolveAnswer(o.qi, { correct: lane === 1, points: 100 + Math.round(40 * Math.max(0, 1 - Math.abs(offset) / 0.5)), correctLane: 1 });
        else this.hooks.onAnswerGate?.(o.qi, lane, Math.round(offset * 1000) / 1000);
      }
    }
    g.objs = g.objs.filter((o) => o.z > 0.9);
  }

  // ---------- How-to example: the boat steers itself into lane B ----------

  private demoReset() {
    this.questions[0] = { q: "3 × 5 = ?", answers: ["12", "15", "18", "21"] };
    Object.assign(this.g, {
      x: 1.4, vx: 0, status: "run", st: 0, qi: 0, correct: 0, speed: 5.6, pop: null, flash: null, spin: 0, spinV: 0,
      objs: [{ type: "a", z: 16, qi: 0 }],
    });
    this.pendingGate = null;
  }
  private demoSteer() {
    const target = this.physics.laneCentres[1], d = target - this.g.x;
    this.keys.L = d < -0.04 || Math.abs(d) <= 0.04;
    this.keys.R = d > 0.04 || Math.abs(d) <= 0.04;
  }

  // ---------- Drawing ----------

  private rr(x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, lw?: number) {
    const c = this.ctx;
    c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  }
  private fitText(t: string, x: number, y: number, maxW: number, size: number, color: string, weight = 800) {
    const c = this.ctx;
    c.font = `${weight} ${size}px ${this.font}`;
    const w = c.measureText(t).width;
    if (w > maxW) { size *= maxW / w; c.font = `${weight} ${size}px ${this.font}`; }
    c.fillStyle = color; c.fillText(t, x, y);
    return size;
  }
  private quad(c: CanvasRenderingContext2D, x1: number, x2: number, zA: number, zB: number) {
    const a = this.P(x1, zA), b = this.P(x2, zA), d = this.P(x2, zB), e = this.P(x1, zB);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
  }

  /** Moon, mountains, snowy ground and the lake: drawn once per size (skill §6) */
  private buildBackground() {
    const cv = document.createElement("canvas");
    cv.width = this.canvas.width; cv.height = this.canvas.height;
    const c = cv.getContext("2d")!;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const { W, H, hor, top } = this, span = H - this.bottom - top;
    // moon in the visible band of sky
    const mx = W * 0.72, my = top + (hor - top) * 0.42, mr = Math.max(10, span * 0.04);
    let gr = c.createRadialGradient(mx, my, 0, mx, my, mr * 5);
    gr.addColorStop(0, "rgba(220,230,255,.35)"); gr.addColorStop(1, "rgba(220,230,255,0)");
    c.fillStyle = gr; c.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    c.fillStyle = "#f4f1e1"; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
    c.fillStyle = "rgba(0,0,0,.06)"; c.beginPath(); c.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.25, 0, 7); c.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.18, 0, 7); c.fill();
    // snowy mountains
    const X0 = -0.45 * W, SPAN = 1.9 * W, MH = span * 1.15, MT = this.MT, MT2 = this.MT2;
    const mtx = (i: number) => X0 + i * SPAN / (MT.length - 1);
    c.fillStyle = "#26326a"; c.beginPath(); c.moveTo(mtx(0), hor);
    MT.forEach((h, i) => c.lineTo(mtx(i), hor - h * MH)); c.lineTo(mtx(MT.length - 1), hor); c.fill();
    c.fillStyle = "#e8efff";
    MT.forEach((h, i) => {
      if (i === 0 || i === MT.length - 1) return;
      const pk = hor - h * MH, dx = SPAN / (MT.length - 1);
      if (h > MT[i - 1] && h > MT[i + 1]) { c.beginPath(); c.moveTo(mtx(i), pk); c.lineTo(mtx(i) - dx * 0.22, pk + h * MH * 0.3); c.lineTo(mtx(i) + dx * 0.22, pk + h * MH * 0.3); c.fill(); }
    });
    const m2x = (i: number) => X0 + i * SPAN / (MT2.length - 1);
    c.fillStyle = "#1a2450"; c.beginPath(); c.moveTo(m2x(0), hor);
    MT2.forEach((h, i) => c.lineTo(m2x(i), hor - h * MH)); c.lineTo(m2x(MT2.length - 1), hor); c.fill();
    // snowy ground and the lake
    gr = c.createLinearGradient(0, hor, 0, H); gr.addColorStop(0, "#8fa3cf"); gr.addColorStop(1, "#dfe8f7");
    c.fillStyle = gr; c.fillRect(-300, hor, W + 600, H - hor + 300);
    c.fillStyle = "#f4f8ff"; this.quad(c, -RE - 0.25, RE + 0.25, 400, this.zN);
    gr = c.createLinearGradient(0, hor, 0, H);
    gr.addColorStop(0, "#5b6fb0"); gr.addColorStop(0.15, "#25408a"); gr.addColorStop(0.6, "#123170"); gr.addColorStop(1, "#0b2456");
    c.fillStyle = gr; this.quad(c, -RE, RE, 400, this.zN);
    c.fillStyle = "rgba(220,230,255,.10)"; this.quad(c, 0.9, 1.5, 400, 6);
    this.bg = cv;
  }

  private drawWorld() {
    const c = this.ctx, t = performance.now() / 1000, { W, hor, g } = { W: this.W, hor: this.hor, g: this.g };
    let gr = c.createLinearGradient(0, 0, 0, hor);
    gr.addColorStop(0, "#050822"); gr.addColorStop(0.6, "#13205a"); gr.addColorStop(1, "#3b4f93");
    c.fillStyle = gr; c.fillRect(-300, -300, W + 600, hor + 301);
    // aurora
    const aTop = this.top, aH = Math.max(60, hor - this.top) * 1.6;
    c.save(); c.globalCompositeOperation = "lighter";
    for (let k = 0; k < 2; k++) {
      c.beginPath(); c.moveTo(-300, aTop + aH * 0.15);
      for (let x = -300; x <= W + 300; x += W / 24) c.lineTo(x, aTop + aH * (0.12 + 0.1 * k) + Math.sin(x / W * 6 + t * 0.4 + k * 2) * aH * 0.08);
      c.lineTo(W + 300, aTop + aH * 0.6); c.lineTo(-300, aTop + aH * 0.6); c.closePath();
      gr = c.createLinearGradient(0, aTop, 0, aTop + aH * 0.6);
      gr.addColorStop(0, k ? "rgba(160,90,255,.14)" : "rgba(60,255,170,.16)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = gr; c.fill();
    }
    c.restore();
    // stars
    c.fillStyle = "#fff";
    for (const st of this.STARS) {
      c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * st.sp + st.ph));
      c.beginPath(); c.arc(st.x * W, st.y * hor, st.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    if (!this.bg) this.buildBackground();
    c.drawImage(this.bg!, 0, 0, this.W, this.H);
    // waves
    c.lineCap = "round";
    for (let i = 0; i < 70; i++) {
      const z = this.zN + mod(i * 1.15 - g.travel, 80);
      const xw = mod(i * 0.618, 1) * 4.0 - 2.0;
      const [px, py, s] = this.P(xw, z);
      c.strokeStyle = `rgba(255,255,255,${0.35 * clamp((60 - z) / 40, 0, 1)})`;
      c.lineWidth = Math.max(1, 0.025 * s);
      c.beginPath(); c.moveTo(px - 0.14 * s, py); c.quadraticCurveTo(px, py - 0.04 * s, px + 0.14 * s, py); c.stroke();
    }
    // lane buoys
    for (const lx of [-1, 0, 1]) {
      for (let i = 0; i < 26; i++) {
        const z = this.zN + mod(i * 2.4 - g.travel, 62);
        const [px, py, s] = this.P(lx, z);
        c.globalAlpha = clamp((62 - z) / 20, 0, 1) * 0.8;
        c.fillStyle = i % 2 ? "#ffffff" : "#ff8a5c";
        c.beginPath(); c.ellipse(px, py, 0.05 * s, 0.025 * s, 0, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1;
    // pines along the shore
    const trees: { x: number; z: number }[] = [];
    for (const side of [-1, 1]) for (let i = 0; i < 24; i++)
      trees.push({ x: side * (2.85 + (i % 3) * 0.8), z: this.zN + mod(i * 3.3 - g.travel + (side > 0 ? 1.6 : 0), 84) });
    trees.sort((a, b) => b.z - a.z).forEach((tr, ti) => {
      const [px, py, s] = this.P(tr.x, tr.z);
      if (px < -s || px > W + s) return;
      const fade = clamp((84 - tr.z) / 20, 0, 1);
      c.globalAlpha = fade;
      c.fillStyle = "#3a2a22"; c.fillRect(px - 0.05 * s, py - 0.3 * s, 0.1 * s, 0.3 * s);
      const tri = (w: number, yb: number, yt: number, col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(px - w * s, py - yb * s); c.lineTo(px + w * s, py - yb * s); c.lineTo(px, py - yt * s); c.fill(); };
      tri(0.38, 0.25, 1.05, "#0f3b2c"); tri(0.3, 0.62, 1.35, "#145039"); tri(0.22, 0.95, 1.62, "#18603f");
      tri(0.1, 1.4, 1.62, "#f4f8ff"); tri(0.14, 0.95, 1.2, "rgba(244,248,255,.85)"); tri(0.18, 0.62, 0.85, "rgba(244,248,255,.7)");
      if (tr.z < 40) {
        const cols = ["#ff4d5e", "#ffd43b", "#4dabf7", "#69db7c"];
        for (let k = 0; k < 5; k++) {
          const yy = 0.4 + k * 0.22, xx = (k % 2 ? 1 : -1) * (0.3 - k * 0.05);
          c.fillStyle = cols[(k + ti) % 4];
          c.globalAlpha = fade * (0.5 + 0.5 * Math.sin(t * 4 + k + ti));
          c.beginPath(); c.arc(px + xx * s, py - yy * s, Math.max(1.2, 0.035 * s), 0, 7); c.fill();
        }
      }
      if (tr.z < 30 && ti % 3 === 0) { c.globalAlpha = 1; c.fillStyle = "#ffd43b"; c.beginPath(); c.arc(px, py - 1.64 * s, Math.max(1.5, 0.05 * s), 0, 7); c.fill(); }
    });
    c.globalAlpha = 1;
  }

  private post(x: number, yTop: number, base: number, w: number) {
    const c = this.ctx, gr = c.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, "#e8ebf5"); gr.addColorStop(1, "#9aa2c0");
    c.fillStyle = gr; c.fillRect(x, yTop, w, base - yTop);
  }

  private drawQGate(o: Gate) {
    const c = this.ctx, s = this.F / o.z, a = this.alphaZ(o.z); if (a <= 0) return;
    c.globalAlpha = a;
    const base = this.hor + this.CH * s, x0 = this.cx - 2.15 * s, x1 = this.cx + 2.15 * s, pw = 0.07 * s;
    const yTop = this.hor + (this.CH - 2.35) * s, yPan = this.hor + (this.CH - 1.65) * s;
    this.post(x0, yTop, base, pw); this.post(x1 - pw, yTop, base, pw);
    this.rr(x0, yTop, x1 - x0, yPan - yTop, 0.08 * s, "rgba(14,18,44,.92)", GOLD, Math.max(1, 0.03 * s));
    // The question itself is only known once the server reveals it at this gate
    this.fitText(`АСУУЛТ ${o.qi + 1} / ${NQ}`, this.cx, (yTop + yPan) / 2, (x1 - x0) * 0.88, 0.32 * s, "#fff");
    c.globalAlpha = 1;
  }

  private drawAGate(o: Gate) {
    const c = this.ctx, s = this.F / o.z, a = this.alphaZ(o.z); if (a <= 0) return;
    const Q = this.questions[o.qi], base = this.hor + this.CH * s, lanes = this.physics.laneCentres;
    const yTop = this.hor + (this.CH - 1.95) * s, yPan = this.hor + (this.CH - 1.42) * s, ph = yPan - yTop;
    const dev = this.devLanes?.[o.qi];
    for (let i = 0; i < 4; i++) {
      const lx = lanes[i];
      let col = LANE_COL[i], glow = 0;
      if (o.ok !== undefined) {
        if (o.ok ? i === o.chosen : i === o.correctLane) { col = GOOD; glow = 1; }
        else col = i === o.chosen ? BAD : "#3a4060";
      }
      const x0 = this.cx + (lx - 0.44) * s, x1 = this.cx + (lx + 0.44) * s, pw = 0.05 * s;
      c.globalAlpha = a * (o.ok === false && i !== o.correctLane ? 0.4 : 1);
      this.post(x0, yTop, base, pw); this.post(x1 - pw, yTop, base, pw);
      if (glow) { c.shadowColor = GOOD; c.shadowBlur = 0.5 * s; }
      this.rr(x0, yTop, x1 - x0, ph, 0.06 * s, "rgba(14,18,44,.92)", col, Math.max(1.5, 0.035 * s));
      c.shadowBlur = 0;
      // DEV "show answer": a dashed gold frame on the correct lane
      if (dev === i && o.ok === undefined) {
        c.setLineDash([0.08 * s, 0.05 * s]);
        this.rr(x0 - 0.05 * s, yTop - 0.05 * s, x1 - x0 + 0.1 * s, base - yTop + 0.05 * s, 0.08 * s, undefined, GOLD, Math.max(2, 0.04 * s));
        c.setLineDash([]);
      }
      const bw = ph * 0.62;
      this.rr(x0 + ph * 0.16, yTop + ph * 0.19, bw, bw, bw * 0.25, col);
      this.fitText(LETTER[i], x0 + ph * 0.16 + bw / 2, yTop + ph * 0.19 + bw / 2 + 1, bw, bw * 0.7, "#fff", 900);
      const tx0 = x0 + ph * 0.16 + bw;
      this.fitText(Q ? Q.answers[i] : "…", (tx0 + x1) / 2, yTop + ph / 2 + 1, (x1 - tx0) * 0.82, ph * 0.6, "#fff");
    }
    c.globalAlpha = 1;
  }

  // The boat lies on the water in perspective (lx: -0.3..0.3, ly: 0 stern → -0.75 bow, h: height)
  private yaw() { return (this.g.vx || 0) * 0.05 + (this.g.spin || 0); }
  private bp(lx: number, ly: number, h = 0): Pt {
    const r = this.yaw(), X = lx * BS, Zr = -ly * ZL - 0.35 * ZL;
    const rx = X * Math.cos(r) + Zr * Math.sin(r), rz = -X * Math.sin(r) + Zr * Math.cos(r);
    const [x, y, s] = this.P(this.g.x + rx, this.physics.boatZ + 0.35 * ZL + rz);
    return [x, y - (h + this.bob) * s, s];
  }
  private hullPoly(k: number, u0: number, u1: number, h: number) {
    const pts: Pt[] = [], N = 18;
    for (let i = 0; i <= N; i++) { const u = u0 + (u1 - u0) * i / N; pts.push(this.bp(-hw(u) * k, -u * 0.75, h)); }
    for (let i = N; i >= 0; i--) { const u = u0 + (u1 - u0) * i / N; pts.push(this.bp(hw(u) * k, -u * 0.75, h)); }
    return pts;
  }
  private fillPts(pts: Pt[], col: string | CanvasGradient) {
    const c = this.ctx; c.fillStyle = col; c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill();
  }
  private line3(a: Pt, b: Pt, w: number, col: string) {
    const c = this.ctx; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  }

  private drawBoat() {
    const c = this.ctx, g = this.g, col = SHOW_GOLD, a = AVATARS[this.avatar] ?? AVATARS[0];
    const t = performance.now() / 1000, crash = g.status === "crash";
    this.bob = crash ? 0 : Math.sin(t * 2.6) * 0.008;
    c.save(); c.lineCap = "round"; c.lineJoin = "round";

    // wake, or rings when crashed
    if (!crash) {
      for (let k = 0; k < 3; k++) {
        const d = mod(t * 1.4 + k / 3, 1);
        c.globalAlpha = 0.75 * (1 - d);
        for (const side of [-1, 1]) {
          const p1 = this.bp(side * (0.29 + d * 0.25), 0.03 + d * 0.45, 0), p2 = this.bp(side * (0.2 + d * 0.12), 0.03 + d * 0.2, 0);
          this.line3(p1, p2, Math.max(1.5, 0.02 * p1[2]), "#fff");
        }
      }
      c.globalAlpha = 1;
    } else {
      const zc = this.physics.boatZ + 0.35 * ZL;
      for (let k = 0; k < 3; k++) {
        const d = Math.min(1, g.st * 0.55 + k * 0.22), Rr = 0.6 + d * 1.3;
        c.globalAlpha = 0.55 * (1 - d); c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath();
        for (let i = 0; i <= 40; i++) { const an = i / 40 * Math.PI * 2, [x, y] = this.P(g.x + Math.cos(an) * Rr, zc + Math.sin(an) * Rr * 0.9); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    // hull
    this.fillPts(this.hullPoly(1.18, -0.06, 1.06, 0), "rgba(0,18,48,.38)");
    this.fillPts(this.hullPoly(0.9, 0, 1, 0), "#aeb8cc");
    this.fillPts(this.hullPoly(1, 0, 1, HG), "#f3f5fa");
    const inner = this.hullPoly(0.84, 0.03, 0.93, HG * 0.3);
    const wg = c.createLinearGradient(0, inner[0][1], 0, inner[18][1]); wg.addColorStop(0, "#7a5434"); wg.addColorStop(1, "#5a3d24");
    this.fillPts(inner, wg);
    for (const u of [0.5, 0.68]) this.line3(this.bp(-hw(u) * 0.84, -u * 0.75, HG * 0.7), this.bp(hw(u) * 0.84, -u * 0.75, HG * 0.7), Math.max(1, 0.012 * this.bp(0, -u * 0.75)[2]), "rgba(0,0,0,.18)");
    { const u = 0.27, p1 = this.bp(-hw(u) * 0.86, -u * 0.75, HG * 0.65), p2 = this.bp(hw(u) * 0.86, -u * 0.75, HG * 0.65);
      this.line3(p1, p2, Math.max(3, 0.05 * p1[2]), "#9a6d45"); this.line3(p1, p2, Math.max(1, 0.015 * p1[2]), "#b88a5c"); }
    // stern plate in show gold
    this.fillPts([this.bp(-hw(0) * 0.9, 0, 0), this.bp(hw(0) * 0.9, 0, 0), this.bp(hw(0), 0, HG), this.bp(-hw(0), 0, HG)], col);
    this.line3(this.bp(-hw(0), 0, HG), this.bp(hw(0), 0, HG), Math.max(1.5, 0.012 * this.bp(0, 0)[2]), "#fff");

    // oars: left key rows the left oar, right key the right
    const poses = [0, 1].map((i) => oarPose(this.row[i].p));
    const hands: Pt[] = [];
    [-1, 1].forEach((side, i) => {
      const pose = poses[i], u = 0.4, px = side * hw(u), py = -u * 0.75;
      const dx = side * Math.cos(pose.th), dy = Math.sin(pose.th);
      const bl = [px + dx * 0.55, py + dy * 0.55], hd = [px - dx * 0.14, py - dy * 0.14];
      const bh = pose.inW ? 0 : 0.015 + pose.lift * 1.6;
      const Pb = this.bp(bl[0], bl[1], bh), Pw = this.bp(bl[0], bl[1], 0), Pp = this.bp(px, py, HG), Ph = this.bp(hd[0], hd[1], HG + 0.13);
      if (pose.inW) ell(c, Pw[0], Pw[1], 0.16 * Pw[2], 0.05 * Pw[2], "rgba(255,255,255,.4)");
      else ell(c, Pw[0], Pw[1], 0.1 * Pw[2], 0.03 * Pw[2], "rgba(0,20,50,.28)");
      const sw = Math.max(2, 0.022 * Pp[2]);
      c.strokeStyle = "#3b3f58"; c.lineWidth = sw * 1.6; c.beginPath(); c.moveTo(Ph[0], Ph[1]); c.lineTo(Pp[0], Pp[1]); c.lineTo(Pb[0], Pb[1]); c.stroke();
      c.strokeStyle = "#eadfca"; c.lineWidth = sw; c.beginPath(); c.moveTo(Ph[0], Ph[1]); c.lineTo(Pp[0], Pp[1]); c.lineTo(Pb[0], Pb[1]); c.stroke();
      c.save(); c.translate(Pb[0], Pb[1]); c.rotate(Math.atan2(Pb[1] - Pp[1], Pb[0] - Pp[0]));
      ell(c, 0, 0, 0.12 * Pb[2], (pose.inW ? 0.022 : 0.035) * Pb[2], col); c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.stroke();
      c.restore();
      circ(c, Pp[0], Pp[1], Math.max(2, 0.02 * Pp[2]), "#2b2f45");
      hands.push(Ph);
    });

    // the player, from behind, in the centre seat with both oars
    const [sx, sy, sz] = this.bp(0, -0.2, HG * 0.65);
    const rp = RW * sz * ROWER_SCALE, th = (poses[0].th + poses[1].th) / 2;
    const lean = crash ? 0 : (th + 0.05) * 0.12 * rp;
    const hx0 = sx, hy0 = sy - 3.0 * rp + lean;
    c.save(); c.translate(hx0, hy0);
    drawBackBody(c, a, rp);
    const shY = 1.15 * rp;
    drawArm(c, a, -1.3 * rp, shY, hands[0][0] - hx0, hands[0][1] - hy0, -1, rp, col);
    drawArm(c, a, 1.3 * rp, shY, hands[1][0] - hx0, hands[1][1] - hy0, 1, rp, col);
    drawBackHead(c, a, rp);
    if (crash && g.st > 0.25)
      for (let j = 0; j < 3; j++) { const an = t * 5 + j * 2.09; star5(c, Math.cos(an) * 1.6 * rp, -2.1 * rp + Math.sin(an) * 0.45 * rp, rp * 0.38, j % 2 ? "#ffe066" : "#fff"); }
    c.restore();

    // the player's name under the boat
    if (!crash && this.name) {
      const [nx, ny, ns] = this.bp(0, 0.0, 0);
      const fs = Math.max(13, Math.min(18, ns * 0.075));
      c.font = `800 ${fs}px ${this.font}`; c.textAlign = "center"; c.textBaseline = "middle";
      const w = c.measureText(this.name).width + fs * 1.2, y = ny + fs * 1.3;
      this.rr(nx - w / 2, y - fs * 0.8, w, fs * 1.6, fs * 0.8, "rgba(14,18,44,.82)", col, 2);
      c.fillStyle = "#fff"; c.fillText(this.name, nx, y + 1);
    }
    c.restore();
  }

  private drawSnow() {
    const c = this.ctx, t = performance.now() / 1000;
    c.fillStyle = "rgba(255,255,255,.85)";
    // Smaller flakes on a small canvas (the how-to example)
    const k = clamp(this.H / 640, 0.45, 1);
    for (const f of this.SNOW) { c.beginPath(); c.arc(f.x * this.W + (this.reduced ? 0 : Math.sin(t + f.ph) * 12 * k), f.y * this.H, f.r * k, 0, 7); c.fill(); }
  }

  private drawParts() {
    const c = this.ctx;
    for (const p of this.parts) {
      const a = clamp(1 - p.t / p.life, 0, 1);
      if (p.kind === "ring") {
        const k = p.t / p.life;
        c.globalAlpha = 1 - k; c.strokeStyle = p.c; c.lineWidth = 8 * (1 - k) + 1;
        c.beginPath(); c.arc(p.x, p.y, 30 + k * this.W * 0.25, 0, 7); c.stroke(); continue;
      }
      c.globalAlpha = a; c.fillStyle = p.c;
      if (p.kind === "c") { c.beginPath(); c.arc(p.x, p.y, p.s * 0.6, 0, 7); c.fill(); }
      else { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); }
    }
    c.globalAlpha = 1;
  }

  /** Countdown, big words and flying points; the question card is in the page, not here */
  private drawOverlay() {
    const c = this.ctx, g = this.g, { W, H, cx } = this;
    const mid = this.hor + (H - this.bottom - this.hor) * 0.45, big = Math.min(H * 0.12, W * 0.2);
    c.textAlign = "center"; c.textBaseline = "middle";
    for (const f of this.floats) {
      const k = f.t, e = k * k * (3 - 2 * k), tx = W * 0.2, ty = this.top - 16;
      const x = f.x0 + (tx - f.x0) * e, y = f.y0 + (ty - f.y0) * e - Math.sin(k * Math.PI) * 60;
      c.globalAlpha = 1 - 0.3 * k; c.font = `900 ${big * 0.45 * (1 - 0.4 * k)}px ${this.font}`;
      c.lineWidth = 6; c.strokeStyle = "rgba(0,0,0,.5)"; c.strokeText(f.txt, x, y);
      c.fillStyle = GOLD; c.fillText(f.txt, x, y);
    }
    c.globalAlpha = 1;
    if (g.status === "count") {
      const n = 3 - Math.floor(g.st), f = g.st % 1;
      c.globalAlpha = 1 - f * 0.6;
      c.font = `900 ${big * 2 * (0.8 + 0.25 * easeBack(Math.min(1, f * 3)))}px ${this.font}`;
      c.lineWidth = 10; c.strokeStyle = "rgba(0,0,0,.45)"; c.strokeText(String(n), cx, mid);
      c.fillStyle = "#fff"; c.fillText(String(n), cx, mid);
      c.globalAlpha = 1;
    }
    if (g.pop) {
      const a = g.pop.a, sc = easeBack(Math.min(1, a / 0.3));
      c.save(); c.globalAlpha = clamp((1.4 - a) / 0.4, 0, 1);
      // the crash word stays until the result
      if (g.status === "crash") c.globalAlpha = 1;
      c.translate(cx, mid); c.scale(sc, sc);
      c.font = `900 ${big}px ${this.font}`;
      c.lineWidth = 10; c.strokeStyle = "rgba(0,0,0,.45)"; c.strokeText(g.pop.t, 0, 0);
      c.fillStyle = g.pop.c; c.fillText(g.pop.t, 0, 0);
      if (g.pop.sub) {
        c.font = `800 ${big * 0.36}px ${this.font}`;
        c.lineWidth = 6; c.strokeText(g.pop.sub, 0, big * 0.78); c.fillStyle = "#fff"; c.fillText(g.pop.sub, 0, big * 0.78);
      }
      c.restore();
    }
    if (g.status === "win" && g.st > 0.9) {
      const sc = easeBack(Math.min(1, (g.st - 0.9) / 0.4));
      c.save(); c.translate(cx, mid); c.scale(sc, sc);
      c.font = `900 ${big * 0.75}px ${this.font}`; c.lineWidth = 10; c.strokeStyle = "rgba(0,0,0,.45)";
      c.strokeText("7/7 · ГАЙХАЛТАЙ!", 0, 0); c.fillStyle = GOLD; c.fillText("7/7 · ГАЙХАЛТАЙ!", 0, 0);
      c.restore();
    }
  }

  render() {
    const c = this.ctx, g = this.g;
    c.textAlign = "center"; c.textBaseline = "middle";
    this.drawWorld();
    const objs = [...g.objs].sort((a, b) => b.z - a.z);
    const drawO = (o: Gate) => (o.type === "q" ? this.drawQGate(o) : this.drawAGate(o));
    const bz = this.physics.boatZ;
    if (g.status === "crash") { objs.forEach(drawO); this.drawBoat(); }
    else { objs.filter((o) => o.z >= bz).forEach(drawO); this.drawBoat(); objs.filter((o) => o.z < bz).forEach(drawO); }
    if (g.flash) {
      const a = 0.45 * g.flash.t / g.flash.m, H = this.H;
      const gr = c.createRadialGradient(this.cx, H / 2, H * 0.25, this.cx, H / 2, Math.max(this.W, H) * 0.75);
      gr.addColorStop(0, `rgba(${g.flash.c},0)`); gr.addColorStop(1, `rgba(${g.flash.c},${a})`);
      c.fillStyle = gr; c.fillRect(0, 0, this.W, H);
    }
    if (g.status === "crash") { c.fillStyle = `rgba(6,8,28,${Math.min(0.4, g.st * 0.35)})`; c.fillRect(0, 0, this.W, this.H); }
    this.drawSnow();
    this.drawParts();
    this.drawOverlay();
  }
}
