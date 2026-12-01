import type { CSSProperties } from "react";

// Дизайны inline CSS string-ийг React style объект руу хөрвүүлнэ.
// (Digital Galaxy дизайны утгуудыг яг хэвээр нь хадгалах зорилготой.)
export function css(style: string): CSSProperties {
  const out: Record<string, string> = {};
  for (const decl of style.split(";")) {
    const idx = decl.indexOf(":");
    if (idx === -1) continue;
    const rawProp = decl.slice(0, idx).trim();
    const value = decl.slice(idx + 1).trim();
    if (!rawProp || !value) continue;
    const prop = rawProp
      .split("-")
      .map((part, i) =>
        i === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1),
      )
      .join("");
    out[prop] = value;
  }
  return out as CSSProperties;
}
