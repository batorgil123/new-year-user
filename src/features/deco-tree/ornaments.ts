import type { OrnamentKind } from "./types";

export const ornamentKinds: { kind: OrnamentKind; icon: string; color: string }[] = [
  { kind: "bauble", icon: "🔴", color: "#c8323c" },
  { kind: "star", icon: "⭐", color: "#e8b54a" },
  { kind: "bell", icon: "🔔", color: "#d9a03c" },
  { kind: "gift", icon: "🎁", color: "#2f7d5b" },
  { kind: "candy", icon: "🍬", color: "#c2456f" },
  { kind: "snow", icon: "❄️", color: "#4f86c6" },
];

export function ornamentStyle(kind: OrnamentKind) {
  return ornamentKinds.find((item) => item.kind === kind) ?? ornamentKinds[0];
}

export const MESSAGE_MAX = 300;

// Модон дээрх байрлалууд (%) — нэг хуудсанд SLOTS.length чимэглэл
export const SLOTS: [x: number, y: number][] = [
  [50, 26], [41, 40], [59, 40], [33, 54], [50, 52],
  [67, 54], [25, 70], [41, 68], [59, 68], [75, 70],
];
