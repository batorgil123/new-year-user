"use client";

import { useEffect, useRef, useState } from "react";
import { CityEngine, type SpotDiff } from "@/components/city/cityEngine";

// Image size; the game shows it at about half this on a phone
const W = 720;
const H = 540;

type Frames = { w: number; h: number; a: string; b: string; spots: SpotDiff[] };

declare global {
  interface Window { __spotdiff?: Frames }
}

export default function SpotDiffRender() {
  const hosts = useRef<(HTMLDivElement | null)[]>([]);
  const [frames, setFrames] = useState<Frames | null>(null);
  useEffect(() => {
    const [a, b] = [false, true].map((changed, i) => {
      const e = new CityEngine(hosts.current[i]!, { newYear: 0, onSelect: () => {}, still: { changed } });
      const f = e.stillFrame();
      e.dispose();
      return f;
    });
    const result = { w: W, h: H, a: a.image, b: b.image, spots: a.spots };
    window.__spotdiff = result;
    queueMicrotask(() => setFrames(result));
  }, []);

  return <main style={{ padding: 16, background: "#1c2533", color: "#f4f7fb", font: "14px Manrope, sans-serif" }}>
    {[0, 1].map((i) => <div key={i} ref={(el) => { hosts.current[i] = el; }}
      style={{ width: W, height: H, position: "absolute", left: -10000, top: 0 }} />)}
    {frames && ["a", "b"].map((k) => <div key={k} style={{ position: "relative", width: W, marginBottom: 8 }}>
      <img src={k === "a" ? frames.a : frames.b} alt="" width={W} height={H} style={{ display: "block" }} />
      {frames.spots.map((s) => <span key={s.id} title={s.id} style={{
        position: "absolute", left: `${(s.x - s.r) * 100}%`, top: `${(s.y - (s.r * W) / H) * 100}%`,
        width: `${s.r * 200}%`, aspectRatio: "1", border: "2px solid #ffd34d", borderRadius: "50%",
      }} />)}
    </div>)}
  </main>;
}
