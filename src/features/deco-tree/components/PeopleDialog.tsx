"use client";

import { useEffect, useState } from "react";
import type { PortalSession } from "@/lib/portal-data";
import { errorMessage, fetchPeople } from "../api";
import type { Person } from "../types";
import Modal from "./Modal";
import styles from "../deco-tree.module.css";

/** Хамт олны модыг нэр эсвэл имэйлээр хайж очих */
export default function PeopleDialog({
  session,
  onClose,
  onPick,
}: {
  session: PortalSession;
  onClose: () => void;
  onPick: (ownerId: string) => void;
}) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    fetchPeople(session)
      .then((result) => { if (active) setPeople(result); })
      .catch((reason) => { if (active) setError(errorMessage(reason)); });
    return () => { active = false; };
  }, [session]);

  const search = query.trim().toLowerCase();
  const matches = (people ?? []).filter(
    (person) => person.name.toLowerCase().includes(search) || person.email.toLowerCase().includes(search),
  );

  return (
    <Modal title="Хэний модыг чимэх вэ?" onClose={onClose}>
      <input
        className={styles.search}
        type="search"
        placeholder="Нэр эсвэл имэйлээр хайх"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {!people && !error && (
        <ul className={styles.people} role="status" aria-label="Уншиж байна">
          {Array.from({ length: 5 }, (_, index) => <li key={index} className={`${styles.skeleton} ${styles.skeletonRow}`} />)}
        </ul>
      )}
      <ul className={styles.people}>
        {matches.map((person) => (
          <li key={person.id}>
            <button type="button" onClick={() => onPick(person.id)}>
              <span aria-hidden="true">{Array.from(person.name)[0]}</span>
              <div className={styles.person}>
                <strong>{person.name}</strong>
                <small>{person.email}</small>
              </div>
              <small>🎄 {person.ornamentCount}</small>
            </button>
          </li>
        ))}
      </ul>
      {people && matches.length === 0 && <p className={styles.hint}>Олдсонгүй.</p>}
    </Modal>
  );
}
