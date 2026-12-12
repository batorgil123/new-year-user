// The boat race's one rower: Өвлийн өвгөн, seen from behind in the centre seat.
// Drawing ported from the Өвлийн өвгөн avatar in references/zavi_uraldaan.html.

type C = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;

/** Өвлийн өвгөн: red coat with white trim, white hair, santa hat */
const SKIN = "#f1c7a5";
const HAIR = "#eef0f3";
const COAT = "#c92a2a";
const TRIM = "#f8f9fa";

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16); let R = n >> 16, G = n >> 8 & 255, B = n & 255;
  const f = amt < 0 ? 0 : 255, t = Math.abs(amt);
  R = Math.round(R + (f - R) * t); G = Math.round(G + (f - G) * t); B = Math.round(B + (f - B) * t);
  return `rgb(${R},${G},${B})`;
}
function lin(c: C, x0: number, y0: number, x1: number, y1: number, stops: string[]) {
  const gr = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  return gr;
}
export function circ(c: C, x: number, y: number, r: number, col: Fill) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
export function ell(c: C, x: number, y: number, rx: number, ry: number, col: Fill, rot = 0) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); }
function rrc(c: C, x: number, y: number, w: number, h: number, r: number, col: Fill) {
  c.fillStyle = col; c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  c.fill();
}
export function star5(c: C, x: number, y: number, R: number, col: Fill) {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fill();
}
const coatGrad = (c: C, r: number) => lin(c, -1.7 * r, 0, 1.7 * r, 0, [shade(COAT, -0.32), shade(COAT, 0.06), shade(COAT, -0.38)]);

/** Body seated in the boat, from behind */
export function drawBackBody(c: C, r: number) {
  c.save(); c.lineCap = "round"; c.lineJoin = "round";
  ell(c, 0, 3.0 * r, 1.7 * r, 0.45 * r, "rgba(0,0,0,.25)");
  c.beginPath(); c.moveTo(-0.4 * r, 0.85 * r); c.quadraticCurveTo(-1.5 * r, 0.95 * r, -1.6 * r, 1.6 * r); c.lineTo(-1.38 * r, 3.0 * r);
  c.lineTo(1.38 * r, 3.0 * r); c.lineTo(1.6 * r, 1.6 * r); c.quadraticCurveTo(1.5 * r, 0.95 * r, 0.4 * r, 0.85 * r); c.closePath();
  c.fillStyle = coatGrad(c, r); c.fill();
  c.strokeStyle = shade(COAT, -0.45); c.lineWidth = 0.05 * r; c.beginPath(); c.moveTo(0, 1.15 * r); c.lineTo(0, 2.95 * r); c.stroke();
  c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 0.08 * r; c.beginPath(); c.moveTo(-1.1 * r, 1.1 * r); c.quadraticCurveTo(-0.6 * r, 1.0 * r, -0.3 * r, 1.05 * r); c.stroke();
  rrc(c, -1.42 * r, 2.72 * r, 2.84 * r, 0.3 * r, 0.1 * r, TRIM);
  c.fillStyle = shade(SKIN, -0.22); c.fillRect(-0.3 * r, 0.5 * r, 0.6 * r, 0.5 * r);
  ell(c, 0, 0.95 * r, 0.72 * r, 0.2 * r, TRIM);
  c.restore();
}

/** Head from behind: white hair under the santa hat */
export function drawBackHead(c: C, r: number) {
  c.save(); c.lineCap = "round"; c.lineJoin = "round";
  for (const sx of [-1, 1]) ell(c, sx * 0.8 * r, 0.1 * r, 0.15 * r, 0.25 * r, shade(SKIN, -0.12));
  ell(c, 0, 0, 0.8 * r, r, shade(SKIN, -0.08));
  const hg = c.createRadialGradient(-0.2 * r, -0.5 * r, 0.1 * r, 0, 0, 1.2 * r);
  hg.addColorStop(0, shade(HAIR, 0.18)); hg.addColorStop(1, shade(HAIR, -0.3));
  c.fillStyle = hg;
  const bottom = 0.72;
  c.beginPath();
  c.moveTo(-0.83 * r, 0.1 * r); c.quadraticCurveTo(-0.96 * r, -1.2 * r, 0, -1.13 * r); c.quadraticCurveTo(0.96 * r, -1.2 * r, 0.83 * r, 0.1 * r);
  c.quadraticCurveTo(0.7 * r, bottom * r, 0, (bottom + 0.05) * r); c.quadraticCurveTo(-0.7 * r, bottom * r, -0.83 * r, 0.1 * r);
  c.fill();
  c.strokeStyle = shade(HAIR, -0.4); c.lineWidth = 0.035 * r; c.globalAlpha = 0.6;
  for (const k of [-0.45, -0.15, 0.15, 0.45]) { c.beginPath(); c.moveTo(k * 0.6 * r, -1.0 * r); c.quadraticCurveTo(k * r, -0.2 * r, k * 0.95 * r, (bottom - 0.05) * r); c.stroke(); }
  c.globalAlpha = 1;
  // santa hat
  c.fillStyle = lin(c, 0, -2 * r, 0, -0.6 * r, ["#e03131", "#9b1c24"]);
  c.beginPath(); c.moveTo(-0.92 * r, -0.6 * r); c.bezierCurveTo(-0.8 * r, -1.7 * r, 0.6 * r, -2.0 * r, 1.25 * r, -1.25 * r); c.lineTo(0.92 * r, -0.6 * r); c.closePath(); c.fill();
  rrc(c, -1.0 * r, -0.82 * r, 2.0 * r, 0.38 * r, 0.19 * r, TRIM); circ(c, 1.25 * r, -1.25 * r, 0.22 * r, "#fff");
  c.restore();
}

/** One arm from the shoulder (sx, sy) to the hand on the oar (hx, hy), with a mitten */
export function drawArm(c: C, sx: number, sy: number, hx: number, hy: number, side: number, r: number, glove: string) {
  const dx = hx - sx, dy = hy - sy, L = Math.hypot(dx, dy) || 1;
  let px = -dy / L, py = dx / L; if (px * side < 0) { px = -px; py = -py; }
  const ex = (sx + hx) / 2 + px * L * 0.22, ey = (sy + hy) / 2 + py * L * 0.22;
  c.lineCap = "round";
  c.strokeStyle = shade(COAT, -0.45); c.lineWidth = 0.6 * r; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
  c.strokeStyle = shade(COAT, -0.1); c.lineWidth = 0.46 * r; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
  c.strokeStyle = TRIM; c.lineWidth = 0.5 * r;
  const tx = hx - (hx - ex) * 0.25, ty = hy - (hy - ey) * 0.25;
  c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + (hx - ex) * 0.05, ty + (hy - ey) * 0.05); c.stroke();
  circ(c, hx, hy, 0.26 * r, shade(glove, -0.3)); circ(c, hx, hy, 0.21 * r, glove);
}
