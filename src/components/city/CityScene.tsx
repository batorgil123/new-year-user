"use client";

import { useEffect, useRef, useState } from "react";
import { CityEngine, type BuildingId, type CityPick } from "./cityEngine";
import CityFallback from "./CityFallback";

type Props = {
  selected: CityPick | null;
  night: boolean;
  midnightKey: number;
  interactive: boolean;
  showStart: number;
  newYear: number;
  labels: Record<BuildingId, string>;
  onSelect: (id: CityPick | null) => void;
  className?: string;
};

// next/dynamic (ssr: false)-оор ачаална — зөвхөн browser-т ажиллана
export default function CityScene({ selected, night, midnightKey, interactive, showStart, newYear, labels, onSelect, className }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<CityEngine | null>(null);
  const select = useRef(onSelect);
  const latest = useRef({ night, selected, interactive });
  const [supported, setSupported] = useState(() => CityEngine.supported());

  useEffect(() => { select.current = onSelect; }, [onSelect]);
  useEffect(() => { latest.current = { night, selected, interactive }; }, [night, selected, interactive]);

  useEffect(() => {
    if (!supported || !host.current) return;
    let e: CityEngine;
    try {
      e = new CityEngine(host.current, { showStart, newYear, onSelect: (id) => select.current(id) });
    } catch {
      queueMicrotask(() => setSupported(false));
      return;
    }
    // Шинээр үүссэн engine одоогийн төлөвийг авна
    e.setNight(latest.current.night);
    e.focus(latest.current.selected);
    e.setInteractive(latest.current.interactive);
    engine.current = e;
    return () => { e.dispose(); engine.current = null; };
  }, [supported, showStart, newYear]);

  useEffect(() => { engine.current?.setNight(night); }, [night, supported]);
  useEffect(() => { engine.current?.focus(selected); }, [selected, supported]);
  useEffect(() => { engine.current?.setInteractive(interactive); }, [interactive, supported]);
  useEffect(() => { if (midnightKey) engine.current?.midnight(); }, [midnightKey]);

  if (!supported) return <CityFallback className={className} selected={selected} night={night} labels={labels} onSelect={interactive ? onSelect : undefined} />;
  return <div ref={host} className={className} aria-hidden="true" />;
}
