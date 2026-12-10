"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "../deco-tree.module.css";

export default function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  return (
    <dialog
      ref={ref}
      className={styles.modal}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" aria-label="Хаах" onClick={onClose}>×</button>
      </header>
      {children}
    </dialog>
  );
}
