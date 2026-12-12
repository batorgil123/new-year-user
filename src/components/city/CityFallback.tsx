import type { KeyboardEvent } from "react";
import type { BuildingId, CityPick } from "./cityEngine";

// WebGL-гүй эсвэл сул төхөөрөмжид: хотын изометрик зураг + дарах цэгүүд
type Box = { x: number; z: number; w: number; d: number; h: number; y?: number; color: string; top?: string };
type Piece = { id: BuildingId | null; boxes: Box[] };

const SNOW = "#f4f7fb";
const pieces: Piece[] = [
  { id: "blocks", boxes: [{ x: -3.5, z: -12.4, w: 12, d: 3.6, h: 8, color: "#d9d2c4" }] },
  { id: "blocks", boxes: [{ x: 10.2, z: -12.4, w: 9, d: 3.6, h: 6.2, color: "#d9d2c4" }] },
  { id: "blocks", boxes: [{ x: -1, z: -22.3, w: 11, d: 3.6, h: 7.2, color: "#d9d2c4" }] },
  { id: "neighbour", boxes: [{ x: -3.8, z: -2, w: 4.6, d: 5, h: 15, color: "#2f8a68" }] },
  { id: "tower", boxes: [
    { x: 3, z: -2, w: 7, d: 6, h: 3.2, color: "#f3f2ee" },
    { x: 2.4, z: -2.3, w: 4.2, d: 5, h: 19, y: 3.2, color: "#2c7682" },
    { x: 5.15, z: -1.7, w: 1.3, d: 3.8, h: 20.6, y: 3.2, color: "#f3f2ee" },
  ] },
  { id: "blocks", boxes: [{ x: 15.6, z: -2.6, w: 3.6, d: 8, h: 6.6, color: "#d9d2c4" }] },
  { id: "blocks", boxes: [{ x: -15.2, z: 10, w: 3.6, d: 7.5, h: 5.4, color: "#d9d2c4" }] },
  { id: "hall", boxes: [
    { x: -5.4, z: 8.6, w: 7, d: 5, h: 3.6, color: "#ece8dc" },
    { x: -5.4, z: 8.6, w: 3.2, d: 3.2, h: 1.8, y: 3.6, color: "#7d8a9c" },
  ] },
  { id: "tree", boxes: [
    { x: 2.2, z: 8.6, w: 9, d: 6.4, h: 0.12, color: "#dfe4ea", top: "#dfe4ea" },
    { x: 2.2, z: 8.6, w: 4.4, d: 4.4, h: 2.2, y: 0.6, color: "#1f4a35" },
    { x: 2.2, z: 8.6, w: 3, d: 3, h: 2.2, y: 2.8, color: "#1f4a35" },
    { x: 2.2, z: 8.6, w: 1.6, d: 1.6, h: 2.2, y: 5, color: "#1f4a35" },
  ] },
  { id: "cafe", boxes: [{ x: -21.5, z: -20, w: 5, d: 4, h: 3, color: "#c9a874" }] },
];

const project = (x: number, y: number, z: number) => [(x - z) * 0.866, (x + z) * 0.5 - y] as const;
const pts = (list: [number, number, number][]) => list.map(([x, y, z]) => project(x, y, z).map((v) => v.toFixed(2)).join(",")).join(" ");

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
  return `rgb(${c.join(",")})`;
}

function BoxShape({ b, night }: { b: Box; night: boolean }) {
  const y0 = b.y ?? 0;
  const y1 = y0 + b.h;
  const [x0, x1, z0, z1] = [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2];
  const k = night ? 0.45 : 1;
  return <>
    <polygon points={pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])} fill={shade(b.color, 0.8 * k)} />
    <polygon points={pts([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]])} fill={shade(b.color, k)} />
    <polygon points={pts([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])} fill={b.top ?? SNOW} />
  </>;
}

export default function CityFallback({ selected, night, labels, onSelect, className }: {
  selected: CityPick | null; night: boolean; labels: Record<BuildingId, string>;
  onSelect?: (id: BuildingId | null) => void; className?: string;
}) {
  const key = (id: BuildingId) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect?.(id); } };
  return <div className={className} style={{ display: "grid", placeItems: "center" }}>
    <svg viewBox="-40 -30 80 60" style={{ width: "100%", height: "100%" }} onClick={() => onSelect?.(null)}>
      <polygon points={pts([[-25, 0, -25], [25, 0, -25], [25, 0, 25], [-25, 0, 25]])} fill={SNOW} />
      <polygon points={pts([[-25, 0, 25], [25, 0, 25], [25, -2, 25], [-25, -2, 25]])} fill="#a9b3c1" />
      <polygon points={pts([[25, 0, -25], [25, 0, 25], [25, -2, 25], [25, -2, -25]])} fill="#c3cbd6" />
      {pieces.map((p, i) => {
        const shapes = p.boxes.map((b, j) => <BoxShape key={j} b={b} night={night} />);
        if (!p.id || !onSelect) return <g key={i}>{shapes}</g>;
        const id = p.id;
        return <g key={i} role="button" tabIndex={0} aria-label={labels[id]} aria-pressed={selected === id}
          style={{ cursor: "pointer", outline: "none", filter: selected === id ? "drop-shadow(0 0 1.2px #ffd34d)" : undefined }}
          onClick={(e) => { e.stopPropagation(); onSelect(id); }} onKeyDown={key(id)}>{shapes}</g>;
      })}
    </svg>
  </div>;
}
