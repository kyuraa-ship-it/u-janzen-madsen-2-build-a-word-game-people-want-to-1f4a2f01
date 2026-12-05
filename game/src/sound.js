// sound.js — SPARKSPELL's tiny synthesized voice.
//
// No audio files: every sound is a few WebAudio oscillators shaped
// on the fly. The context wakes on the first user gesture (browser
// policy), stays silent in screenshot scenes, and never throws —
// a game must not break because a speaker is missing.

let ctx = null;
let muted = false;

// ensureContext creates the AudioContext lazily, inside a gesture.
function ensureContext() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  if (muted) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

// tone plays one shaped note: frequency, seconds, wave, loudness,
// and an optional slide to a second frequency.
function tone(freq, seconds, { type = "sine", gain = 0.12, slideTo = null, delay = 0 } = {}) {
  const audio = ensureContext();
  if (!audio) return;
  try {
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(audio.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  } catch {
    // Silence is an acceptable soundtrack.
  }
}

// clickSound ticks as the path grows, rising with its length.
export function clickSound(pathLength) {
  tone(420 + pathLength * 40, 0.05, { type: "triangle", gain: 0.06 });
}

// wordSound chimes a scored word; higher streaks ring brighter.
export function wordSound(streak) {
  const base = 523 + Math.min(3, streak - 1) * 80;
  tone(base, 0.12, { type: "triangle", gain: 0.14 });
  tone(base * 1.25, 0.16, { type: "triangle", gain: 0.12, delay: 0.05 });
  tone(base * 1.5, 0.22, { type: "sine", gain: 0.1, delay: 0.1 });
}

// sparkSound crackles when a spark ignites its neighbors.
export function sparkSound() {
  tone(1400, 0.08, { type: "square", gain: 0.05, slideTo: 300 });
  tone(900, 0.12, { type: "sawtooth", gain: 0.04, slideTo: 180, delay: 0.03 });
}

// blastSound thuds when a fuse reaches zero and takes its row.
export function blastSound() {
  tone(120, 0.35, { type: "sine", gain: 0.22, slideTo: 40 });
  tone(70, 0.4, { type: "triangle", gain: 0.18, delay: 0.02 });
}

// invalidSound buzzes a rejected word, low and short.
export function invalidSound() {
  tone(160, 0.14, { type: "square", gain: 0.07, slideTo: 110 });
}

// tickSound warns through the last five seconds of the clock.
export function tickSound() {
  tone(880, 0.05, { type: "sine", gain: 0.07 });
}

// winSound plays the little three-note fanfare for a cleared level.
export function winSound() {
  [523, 659, 784, 1046].forEach((f, i) =>
    tone(f, 0.2, { type: "triangle", gain: 0.13, delay: i * 0.09 }));
}

// loseSound sinks when the clock runs out short of target.
export function loseSound() {
  [392, 330, 262].forEach((f, i) =>
    tone(f, 0.22, { type: "sine", gain: 0.11, delay: i * 0.12 }));
}

// setMuted silences the synth (screenshot scenes, the mute button).
export function setMuted(value) {
  muted = value;
}
