"use client";

import { useState, type FormEvent } from "react";
import type { PortalSession } from "@/lib/portal-data";
import { errorMessage, hangOrnament } from "../api";
import { MESSAGE_MAX, ornamentKinds } from "../ornaments";
import type { Ornament, OrnamentKind } from "../types";
import Modal from "./Modal";
import styles from "../deco-tree.module.css";

export default function HangOrnamentDialog({
  session,
  ownerId,
  ownerName,
  onClose,
  onHung,
}: {
  session: PortalSession;
  ownerId: string;
  ownerName: string;
  onClose: () => void;
  onHung: (ornament: Ornament) => void;
}) {
  const [kind, setKind] = useState<OrnamentKind>("bauble");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !message.trim()) return;
    setSending(true);
    setError("");
    try {
      const ornament = await hangOrnament(session, ownerId, { kind, message: message.trim(), anonymous });
      onHung(ornament);
    } catch (reason) {
      setError(errorMessage(reason));
      setSending(false);
    }
  }

  return (
    <Modal title={`${ownerName}-д чимэглэл өлгөх`} onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        <div className={styles.kindGrid} role="radiogroup" aria-label="Чимэглэл сонгох">
          {ornamentKinds.map((item) => (
            <button
              key={item.kind}
              type="button"
              role="radio"
              aria-checked={kind === item.kind}
              style={{ borderColor: kind === item.kind ? item.color : undefined }}
              onClick={() => setKind(item.kind)}
            >
              {item.icon}
            </button>
          ))}
        </div>

        <textarea
          required
          rows={5}
          maxLength={MESSAGE_MAX}
          placeholder="Шинэ оны мэндчилгээгээ бичээрэй…"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <span className={styles.counter}>{message.length}/{MESSAGE_MAX}</span>

        <label className={styles.check}>
          <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
          Нэрээ нуух
        </label>

        <p className={styles.hint}>Нэг модонд зөвхөн нэг удаа өлгөнө. Илгээсний дараа засах боломжгүй.</p>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className={styles.primary} disabled={sending || !message.trim()}>
          {sending ? "Өлгөж байна…" : "Өлгөх"}
        </button>
      </form>
    </Modal>
  );
}
