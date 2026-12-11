import type { CSSProperties } from "react";
import styles from "./snow.module.css";

// Унаж буй цас — портал болон Deco My Tree хоёуланд
const snowflakes = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  size: 3 + (i * 7) % 4,
  duration: `${9 + (i * 13) % 11}s`,
  delay: `${-((i * 29) % 20)}s`,
  drift: `${((i * 17) % 40) - 20}px`,
}));

export default function Snow() {
  return <div className={styles.snow} aria-hidden="true">
    {snowflakes.map((f, i) => <i key={i} style={{ left: f.left, width: f.size, height: f.size, animationDuration: f.duration, animationDelay: f.delay, "--drift": f.drift } as CSSProperties} />)}
  </div>;
}
