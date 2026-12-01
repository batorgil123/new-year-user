import { css } from "@/lib/css";

/** Багийн галактик icon (public/team-icons/team-N.png) — доор нь багийн дугаар */
export default function TeamIcon({
  id,
  num,
  size,
  glow,
  captionColor,
}: {
  /** Багийн id (1-10) — icon файлыг сонгоно */
  id: number;
  /** Icon доор харагдах багийн дугаар */
  num: string;
  size: number;
  /** Icon-ий эргэн тойрны гэрэл (өнгө) — байхгүй бол glow-гүй */
  glow?: string;
  /** Өгвөл icon доор дугаар харуулна */
  captionColor?: string;
}) {
  return (
    <div style={css("display:flex; flex-direction:column; align-items:center; gap:2px; flex-shrink:0;")}>
      <img
        src={`/team-icons/team-${id}.png`}
        alt={`Баг ${num}`}
        width={size}
        height={size}
        style={css(`width:${size}px; height:${size}px; border-radius:50%; object-fit:cover;${glow ? ` box-shadow:0 0 ${Math.round(size * 0.4)}px ${glow};` : ""}`)}
      />
      {captionColor && (
        <span style={css(`font-family:var(--font-grotesk),sans-serif; font-weight:700; font-size:${size >= 50 ? 11 : 9}px; letter-spacing:.04em; color:${captionColor};`)}>
          №{num}
        </span>
      )}
    </div>
  );
}
