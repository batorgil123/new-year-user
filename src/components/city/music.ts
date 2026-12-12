// Зул сарын хөгжим: one loop at 30%, 1 s fades, stops while the app is in the background and
// steps aside while a game sound plays (the "mcstn-sfx" event). Web Audio does the volume,
// since iPhones ignore an <audio>'s volume. Off until the sound button turns it on.
const SRC = "/audio/jingle-bells-music-box.wav";
const VOLUME = 0.3;
const DUCKED = 0.08;
const FADE_S = 1;
/** Game sounds this close together keep the music down */
const DUCK_HOLD_MS = 700;

let ctx: AudioContext | null = null;
let el: HTMLAudioElement | null = null;
let gain: GainNode | null = null;
let wanted = false;
let ducked = false;
let duckTimer = 0;
let pauseTimer = 0;

/** For tests and the button: off, playing, paused (background) or ducked */
function mark(state: "off" | "playing" | "paused" | "ducked" | "blocked") {
  document.documentElement.dataset.music = state;
}

function setup() {
  if (gain && el && ctx) return { ctx, el, gain };
  const W = window as unknown as { webkitAudioContext?: typeof AudioContext };
  ctx = new (window.AudioContext || W.webkitAudioContext!)();
  el = new Audio(SRC);
  el.loop = true;
  el.preload = "auto";
  gain = ctx.createGain();
  gain.gain.value = 0;
  ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("mcstn-sfx", duck);
  // Tests read the real level (development builds only)
  if (process.env.NODE_ENV !== "production") {
    (window as unknown as { __mcstnMusic?: object }).__mcstnMusic = {
      level: () => gain?.gain.value ?? 0,
      paused: () => el?.paused ?? true,
      src: () => el?.src ?? "",
      loop: () => el?.loop ?? false,
    };
  }
  return { ctx, el, gain };
}

function ramp(to: number, seconds: number) {
  if (!ctx || !gain) return;
  const g = gain.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(to, now + seconds);
}

async function play() {
  const a = setup();
  window.clearTimeout(pauseTimer);
  try {
    await a.ctx.resume();
    await a.el.play();
  } catch {
    // Autoplay rules: wait for the next tap or key
    mark("blocked");
    return false;
  }
  ramp(ducked ? DUCKED : VOLUME, FADE_S);
  mark("playing");
  return true;
}

function fadeOutAndPause(seconds: number, state: "off" | "paused") {
  if (!el) { mark(state); return; }
  ramp(0, seconds);
  const audio = el;
  window.clearTimeout(pauseTimer);
  pauseTimer = window.setTimeout(() => audio.pause(), seconds * 1000 + 50);
  mark(state);
}

function onVisibility() {
  if (!wanted) return;
  if (document.hidden) fadeOutAndPause(0.25, "paused");
  else void play();
}

function duck() {
  if (!wanted || !el || el.paused) return;
  ducked = true;
  ramp(DUCKED, 0.08);
  mark("ducked");
  window.clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => {
    ducked = false;
    if (!wanted || document.hidden) return;
    ramp(VOLUME, 0.6);
    mark("playing");
  }, DUCK_HOLD_MS);
}

let retry: (() => void) | null = null;

/** Turns the music on or off (the sound button); a blocked start retries on the next tap */
export function setMusic(on: boolean) {
  wanted = on;
  if (retry) {
    window.removeEventListener("pointerdown", retry);
    window.removeEventListener("keydown", retry);
    retry = null;
  }
  if (!on) { fadeOutAndPause(FADE_S, "off"); return; }
  void play().then((ok) => {
    if (ok || !wanted) return;
    retry = () => { if (retry) setMusic(wanted); };
    window.addEventListener("pointerdown", retry, { once: true });
    window.addEventListener("keydown", retry, { once: true });
  });
}

/** Game sounds call this so the music steps aside for them */
export function gameSound() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("mcstn-sfx"));
}
