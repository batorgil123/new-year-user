import styles from "../pixel-tree.module.css";

// Пиксел гацуур — анхандаа хоосон. Чимэглэл өлгөх бүрт гэрэл, од, бэлэг нэмэгдэнэ.
const tiers: [number, number, number][] = [[18, 44, 22], [34, 66, 32], [54, 88, 40], [76, 106, 48]];

export default function PixelTree({ filled }: { filled: number }) {
  const rows: { x: number; y: number; w: number; snow: boolean }[] = [];
  tiers.forEach(([top, bottom, half]) => {
    for (let y = top; y < bottom; y += 4) {
      const hw = Math.round((4 + ((half - 4) * (y - top)) / (bottom - top)) / 2) * 2;
      rows.push({ x: 50 - hw, y, w: hw * 2, snow: y === top });
    }
  });
  const lights = tiers.flatMap(([, bottom, half], t) => Array.from({ length: 5 + t }, (_, k) => {
    const y = bottom - 6;
    const span = half * 1.6;
    return { x: 50 - span / 2 + (span * (k + 0.5)) / (5 + t), y: y - (k % 2) * 4, t };
  })).slice(0, filled);
  const decorated = filled > 0;
  const dots = Array.from({ length: Math.min(filled, 48) }, (_, k) => {
    const [top, bottom, half] = tiers[k % 4];
    const fy = ((k * 37) % 100) / 100;
    const y = top + 6 + fy * (bottom - top - 10);
    const hw = (4 + ((half - 4) * (y - top)) / (bottom - top)) * 0.8;
    return { x: 50 + (((k * 53) % 100) / 50 - 1) * hw, y };
  });
  return <>
    <i className={styles.treeSpot} aria-hidden="true" />
    <svg className={styles.treeArt} viewBox="0 0 100 120" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="44" y="104" width="12" height="12" fill="#4a3626" />
      {rows.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height="4" fill={r.snow ? "#f4f7fb" : "#1f4a35"} />)}
      {tiers.map(([, bottom, half], i) => <g key={i} fill="#f4f7fb"><rect x={50 - half} y={bottom - 4} width="6" height="2" /><rect x={50 + half - 6} y={bottom - 4} width="6" height="2" /></g>)}
      {dots.map((d, i) => <rect key={i} x={d.x - 1.5} y={d.y - 1.5} width="3" height="3" fill={["#ffd34d", "#c8323c", "#f4f7fb"][i % 3]} />)}
      {lights.map((l, i) => <circle key={i} className={styles.bulb} cx={l.x} cy={l.y} r="1.6" style={{ animationDelay: `${-(i % 5) * 0.55}s` }} />)}
      {decorated && <g className={styles.star}><path d="M50 4 l2.6 5.4 5.9 .8 -4.3 4.1 1 5.8 -5.2 -2.8 -5.2 2.8 1 -5.8 -4.3 -4.1 5.9 -.8z" fill="#ffd34d" /></g>}
      {decorated && <><rect x="30" y="110" width="10" height="8" fill="#c8323c" /><rect x="60" y="111" width="9" height="7" fill="#ffd34d" /></>}
      <rect x="0" y="116" width="100" height="4" fill="#f4f7fb" />
    </svg>
  </>;
}
