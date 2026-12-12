// Цасан хүн цохих: short synth blips. Only when the city's sound is on (the component asks).
// Each one also tells the background music to step aside for a moment ("mcstn-sfx").
import { gameSound } from "@/components/city/music";

let ctx: AudioContext | null = null;
let on = false;

export function setWhackSound(enabled: boolean) {
  on = enabled;
}

type Kind = "hit" | "gold" | "gift" | "empty";

const NOTES: Record<Kind, { f: number[]; type: OscillatorType; len: number; vol: number }> = {
  hit: { f: [520, 780], type: "square", len: 0.09, vol: 0.12 },
  gold: { f: [660, 880, 1320], type: "square", len: 0.08, vol: 0.12 },
  gift: { f: [220, 150], type: "sawtooth", len: 0.14, vol: 0.1 },
  empty: { f: [140], type: "triangle", len: 0.07, vol: 0.12 },
};

export function playWhack(kind: Kind) {
  if (!on || typeof window === "undefined") return;
  gameSound();
  try {
    ctx ??= new AudioContext();
    const audio = ctx;
    void audio.resume();
    const n = NOTES[kind];
    let at = audio.currentTime;
    for (const f of n.f) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = n.type;
      osc.frequency.value = f;
      gain.gain.setValueAtTime(n.vol, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + n.len);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + n.len);
      at += n.len * 0.8;
    }
  } catch { /* no audio */ }
}
