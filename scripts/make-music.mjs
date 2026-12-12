// Builds public/audio/jingle-bells-music-box.wav: a soft, warm arrangement of the "Jingle Bells"
// chorus (James Lord Pierpont, 1857, public domain) — music box melody, string pad, a gentle
// bass, quiet sleigh bells and a room reverb. Synthesised here from the notes below, so no
// recording or sample is used. Re-run: node scripts/make-music.mjs
// The loop is exactly 16 bars and the reverb tail wraps round, so it repeats without a seam.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 22050;
const BPM = 104;
const BEAT = 60 / BPM;
const BARS = 16;
const LENGTH = Math.round(BARS * 4 * BEAT * RATE);

/** "E5" / "F#3" → Hz */
function hz(name) {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
  return 440 * 2 ** ((semis + 12 * (Number(m[3]) + 1) - 69) / 12);
}

// The chorus: [note, beats]
const A = [["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4]];
const MELODY = [
  ...A,
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2],
  ...A,
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4],
];
// One chord per bar
const CHORDS = ["C", "C", "C", "C", "F", "C", "D", "G", "C", "C", "C", "C", "F", "C", "G", "C"];
const PAD = { C: ["C3", "G3", "E4"], F: ["F3", "C4", "A4"], D: ["D3", "A3", "F#4"], G: ["G2", "D3", "B3", "F4"] };
const BASS = { C: ["C2", "G2"], F: ["F2", "C3"], D: ["D2", "A2"], G: ["G2", "D2"] };

const dry = new Float32Array(LENGTH);
/** Adds a sample at a loop position, wrapping a tail that runs past the end to the start */
const put = (i, v) => { dry[((i % LENGTH) + LENGTH) % LENGTH] += v; };

/** Music box / celesta: a few slightly inharmonic partials, each fading at its own rate */
function musicBox(freq, start, vol) {
  const partials = [[1, 1, 1.4], [2, 0.32, 0.7], [3.01, 0.1, 0.35], [4.16, 0.06, 0.2], [5.43, 0.03, 0.12]];
  const s0 = Math.round(start * RATE);
  const n = Math.round(2.6 * RATE);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let v = 0;
    for (const [k, amp, tau] of partials) v += amp * Math.exp(-t / tau) * Math.sin(2 * Math.PI * freq * k * t);
    put(s0 + i, v * vol * Math.min(1, t / 0.004));
  }
}

/** String pad: three slightly detuned sines per note, slow swell in and out */
function pad(freq, start, dur, vol) {
  const s0 = Math.round(start * RATE);
  const n = Math.round((dur + 0.6) * RATE);
  const detune = [-0.004, 0, 0.0045];
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let v = 0;
    for (const d of detune) v += Math.sin(2 * Math.PI * freq * (1 + d) * t) + 0.18 * Math.sin(4 * Math.PI * freq * (1 + d) * t);
    const env = Math.min(1, t / 0.45) * Math.min(1, Math.max(0, (dur + 0.6 - t) / 0.6));
    put(s0 + i, (v / 3) * vol * env);
  }
}

/** Soft plucked bass: a sine with a quick fade */
function bass(freq, start, vol) {
  const s0 = Math.round(start * RATE);
  for (let i = 0; i < 1.4 * RATE; i++) {
    const t = i / RATE;
    put(s0 + i, (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(4 * Math.PI * freq * t)) * vol * Math.exp(-t / 0.45) * Math.min(1, t / 0.01));
  }
}

/** Sleigh bells: a soft shake of high, filtered noise */
let seed = 12345;
const noise = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;
function bells(start, vol) {
  const s0 = Math.round(start * RATE);
  let a = 0, b = 0;
  for (let i = 0; i < 0.12 * RATE; i++) {
    const t = i / RATE;
    const x = noise();
    const hp = x - a; a = x;
    b = b * 0.4 + hp * 0.6; // take the harshest top off
    put(s0 + i, b * vol * Math.min(1, t / 0.008) * Math.exp(-t / 0.035));
  }
}

let t = 0;
for (const [note, beats] of MELODY) { musicBox(hz(note), t * BEAT, 0.3); t += beats; }
if (t !== BARS * 4) throw new Error(`melody is ${t} beats, not ${BARS * 4}`);

CHORDS.forEach((c, bar) => {
  for (const note of PAD[c]) pad(hz(note), bar * 4 * BEAT, 4 * BEAT, 0.075);
  bass(hz(BASS[c][0]), bar * 4 * BEAT, 0.28);
  bass(hz(BASS[c][1]), (bar * 4 + 2) * BEAT, 0.2);
});

// Bells on the off-beats only, quietly, after the first four bars
for (let beat = 16; beat < BARS * 4; beat++) bells((beat + 0.5) * BEAT, beat % 2 ? 0.035 : 0.05);

// Room reverb (Schroeder: 4 damped combs + 2 allpasses), run over two laps so the tail wraps
function reverb(input) {
  const two = new Float32Array(input.length * 2);
  two.set(input); two.set(input, input.length);
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ buf: new Float32Array(Math.round(d * RATE / 44100)), i: 0, low: 0 }));
  const alls = [556, 341].map((d) => ({ buf: new Float32Array(Math.round(d * RATE / 44100)), i: 0 }));
  const out = new Float32Array(two.length);
  for (let n = 0; n < two.length; n++) {
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.low = y * 0.6 + c.low * 0.4;
      c.buf[c.i] = two[n] * 0.25 + c.low * 0.84;
      c.i = (c.i + 1) % c.buf.length;
      s += y;
    }
    for (const a of alls) {
      const y = a.buf[a.i];
      a.buf[a.i] = s + y * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      s = y - s * 0.5;
    }
    out[n] = s;
  }
  return out.subarray(input.length);
}
const wet = reverb(dry);
const out = new Float32Array(LENGTH);
for (let i = 0; i < LENGTH; i++) out[i] = dry[i] * 0.8 + wet[i] * 0.55;

// Normalise and write a 16-bit mono WAV
let peak = 0;
for (const v of out) peak = Math.max(peak, Math.abs(v));
const gain = 0.85 / peak;
const data = Buffer.alloc(LENGTH * 2);
for (let i = 0; i < LENGTH; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] * gain)) * 32767), i * 2);
const header = Buffer.alloc(44);
header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write("data", 36); header.writeUInt32LE(data.length, 40);

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "audio", "jingle-bells-music-box.wav");
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, Buffer.concat([header, data]));
console.log(`${file}: ${(LENGTH / RATE).toFixed(2)} s, ${((44 + data.length) / 1024).toFixed(0)} KB`);
