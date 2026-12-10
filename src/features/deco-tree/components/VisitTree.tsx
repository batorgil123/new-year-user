"use client";

import { useState } from "react";
import type { PortalSession } from "@/lib/portal-data";
import type { Ornament } from "../types";
import { useTree } from "../useTree";
import HangOrnamentDialog from "./HangOrnamentDialog";
import TreeScene from "./TreeScene";
import TreeSkeleton from "./TreeSkeleton";
import styles from "../deco-tree.module.css";

export default function VisitTree({
  session,
  ownerId,
  onBack,
}: {
  session: PortalSession;
  ownerId: string;
  onBack: () => void;
}) {
  const { tree, setTree, error } = useTree(session, ownerId);
  const [hanging, setHanging] = useState(false);

  function onHung(ornament: Ornament) {
    setTree((current) => current && {
      ...current,
      ornaments: [...current.ornaments, ornament],
      myOrnamentId: ornament.id,
    });
    setHanging(false);
  }

  return (
    <>
      <header className={styles.heading}>
        <h2>{tree ? `${tree.owner.name}-ийн гацуур` : "Гацуур"}</h2>
        <p>{tree ? `${tree.ornaments.length} чимэглэл` : " "}</p>
      </header>

      {error && <p role="alert" className={styles.error}>{error}</p>}
      {tree ? <TreeScene ornaments={tree.ornaments} highlightId={tree.myOrnamentId} /> : !error && <TreeSkeleton />}

      <div className={styles.actions}>
        {tree && (tree.myOrnamentId ? (
          <p className={styles.done}>✨ Та энэ модыг чимсэн байна</p>
        ) : (
          <button type="button" className={styles.primary} onClick={() => setHanging(true)}>
            Чимэглэл өлгөх
          </button>
        ))}
        <button type="button" className={styles.secondary} onClick={onBack}>
          ‹ Миний гацуур
        </button>
      </div>

      {hanging && tree && (
        <HangOrnamentDialog
          session={session}
          ownerId={ownerId}
          ownerName={tree.owner.name}
          onClose={() => setHanging(false)}
          onHung={onHung}
        />
      )}
    </>
  );
}
