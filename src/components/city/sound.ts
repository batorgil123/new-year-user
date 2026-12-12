// Салютын дуу — анхнаасаа унтраалттай, хэрэглэгч асаасан үед л тоглоно
import { gameSound } from "./music";

let ctx: AudioContext | null = null;

export function playFireworks(bursts = 10) {
  gameSound();
  ctx ??= new AudioContext();
  const audio = ctx;
  void audio.resume();
  const length = Math.floor(audio.sampleRate * 0.7);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  const now = audio.currentTime;
  for (let i = 0; i < bursts; i++) {
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 700 + Math.random() * 1500;
    const gain = audio.createGain();
    gain.gain.value = 0.28;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(now + 0.15 + i * 0.32 + Math.random() * 0.2);
  }
}
