"use client";

import PixelIcon from "@/components/city/PixelIcon";
import styles from "@/components/portal/new-year.module.css";
import { companyById, companyText, type CompanyId } from "@/config/companies";

// Хотын компанийн самбар дээр дарахад гарах доод sheet (барилгын sheet-тэй ижил загвар).
// Лого зөвхөн 3D хотын самбар дээр харагдана — энд нэр, тайлбар л.

export default function CompanySheet({ id, onClose }: { id: CompanyId; onClose: () => void }) {
  const c = companyById[id];
  return <section className={styles.sheet} aria-live="polite">
    <div className={styles.sheetHead}>
      <span className={styles.sheetIcon}><PixelIcon name={c.icon} size={26} /></span>
      <div><p className={styles.kicker}>{c.place}</p><h2>{c.name}</h2></div>
      <button className={styles.iconBtn} aria-label={companyText.close} onClick={onClose}><PixelIcon name="close" size={16} /></button>
    </div>
    <p>{c.line}</p>
  </section>;
}
