"use client";

import { useEffect, useRef } from "react";
import type { BoatPhysics } from "@/lib/games";
import { BoatEngine } from "./engine";
import styles from "./boat.module.css";

/** The race's world, for the how-to example only (the race itself uses the server's) */
const DEMO_PHYSICS: BoatPhysics = {
  boatZ: 2.6, firstQuestionZ: 24, answerZ: 42, nextQuestionZ: 28,
  baseSpeed: 5.6, speedStep: 0.5, countdownMs: 3000, laneCentres: [-1.5, -0.5, 0.5, 1.5],
};

/** How-to example: the boat steers itself into lane B, the right answer, again and again. */
export default function BoatExample() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const engine = new BoatEngine(cv, DEMO_PHYSICS, {}, { demo: true });
    const ro = new ResizeObserver(() => engine.resize(0, 0));
    ro.observe(cv);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) engine.play();
    const vis = () => { if (document.hidden) engine.pause(); else if (!reduced) engine.play(); };
    document.addEventListener("visibilitychange", vis);
    return () => { ro.disconnect(); document.removeEventListener("visibilitychange", vis); engine.destroy(); };
  }, []);
  return <canvas ref={ref} className={styles.example} aria-hidden="true" />;
}
