// All sound is synthesized with WebAudio: the low rumble of granite on pebbled
// ice, the clack of a take-out, brush swishes while sweeping, and small chimes
// for scoring. No audio files, nothing loaded from anywhere.

let ctx = null;
let rumbleGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  // Looping filtered noise = stone rumble; its gain follows stone speed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { // brownish noise, like granite grinding
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0;
  source.connect(filter).connect(rumbleGain).connect(ctx.destination);
  source.start();
}

export function setRumble(speed, sweeping) {
  if (!ctx || !rumbleGain) return;
  const target = muted ? 0 : Math.min(0.24, speed / 2600) + (sweeping && speed > 30 ? 0.05 : 0);
  rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const playClack = (power) => { // granite on granite
  tone(190 + Math.min(240, power), 0.09, 'triangle', Math.min(0.3, 0.08 + power / 900));
  tone(1240, 0.045, 'square', Math.min(0.08, power / 4000));
};
export const playRelease = () => tone(320, 0.16, 'sine', 0.07, 0, 190);
export const playSweepSwish = () => tone(880 + Math.random() * 240, 0.11, 'sawtooth', 0.016, 0, 520);
export const playScoreChime = (good) => {
  const notes = good ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((n, i) => tone(n, 0.34, 'sine', 0.1, i * 0.13));
};
export const playWinFanfare = () => [523, 659, 784, 1047, 784, 1047]
  .forEach((n, i) => tone(n, 0.42, 'triangle', 0.12, i * 0.16));
export const playClick = () => tone(660, 0.05, 'sine', 0.05);

export function toggleMute() {
  muted = !muted;
  if (muted) setRumble(0, false);
  return muted;
}
export const isMuted = () => muted;
