"use client";

import { useState, type CSSProperties } from "react";
import PixelTree from "./PixelTree";
import { ornamentStyle, SLOTS } from "../ornaments";
import type { Ornament } from "../types";
import styles from "../deco-tree.module.css";

/** Гацуур + чимэглэлүүд. onOpen өгвөл чимэглэл дээр дарж захидал нээнэ. */
export default function TreeScene({
  ornaments,
  highlightId,
  onOpen,
}: {
  ornaments: Ornament[];
  highlightId?: string | null;
  onOpen?: (ornament: Ornament) => void;
}) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(ornaments.length / SLOTS.length));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = ornaments.slice(currentPage * SLOTS.length, (currentPage + 1) * SLOTS.length);

  return (
    <>
      <div className={styles.tree}>
        <PixelTree filled={ornaments.length} />
        {visible.map((ornament, index) => {
          const [x, y] = SLOTS[index];
          const { icon, color } = ornamentStyle(ornament.kind);
          const author = ornament.authorName ?? "Нууц";
          return (
            <button
              key={ornament.id}
              type="button"
              className={styles.ornament}
              data-mine={ornament.id === highlightId || undefined}
              style={{ left: `${x}%`, top: `${y}%`, "--glow": color } as CSSProperties}
              disabled={!onOpen}
              onClick={() => onOpen?.(ornament)}
              aria-label={`${author}-ийн чимэглэл`}
            >
              <span aria-hidden="true">{icon}</span>
              <small>{author}</small>
            </button>
          );
        })}
      </div>

      {pageCount > 1 && (
        <div className={styles.pager}>
          <button type="button" aria-label="Өмнөх" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>‹</button>
          <span aria-live="polite">{currentPage + 1} / {pageCount}</span>
          <button type="button" aria-label="Дараах" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>›</button>
        </div>
      )}
    </>
  );
}
