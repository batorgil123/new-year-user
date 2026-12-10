import PixelTree from "./PixelTree";
import styles from "../deco-tree.module.css";

/** Мод ачаалж байхад: чимэглэлгүй гацуурын дүрс анивчина */
export default function TreeSkeleton() {
  return (
    <div className={`${styles.tree} ${styles.skeleton}`} role="status" aria-label="Уншиж байна">
      <PixelTree filled={0} />
    </div>
  );
}
