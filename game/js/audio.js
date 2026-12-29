// audio.js — procedural rink sound: stone rumble, brush hiss, granite crack.
// Everything is synthesised with WebAudio; the game ships no audio files.

let ctx = null;
let rumbleGain = null;
let brushGain = null;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const loop = (type, freq, q) => {
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    return gain;
  };
  rumbleGain = loop('lowpass', 220, 0.6);   // granite on pebble
  brushGain = loop('bandpass', 2400, 0.8);  // broom on ice
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
}

// Called every frame while a stone slides: rumble follows its speed, the
// brush hiss follows how hard the sweepers are working.
export function slideSound(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.16, speed / 2400), t, 0.08);
  brushGain.gain.setTargetAtTime(sweeping * 0.07, t, 0.05);
}

export function quietIce() { slideSound(0, 0); }

export function stoneCrack(strength) {
  const c = ensureContext();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1180 + strength * 500, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(420, c.currentTime + 0.09);
  gain.gain.setValueAtTime(Math.min(0.28, 0.05 + strength * 0.22), c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.14);
  osc.connect(gain).connect(c.destination);
  osc.start(); osc.stop(c.currentTime + 0.16);
}

export function scoreChime(good) {
  const c = ensureContext();
  if (!c) return;
  const notes = good ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    const at = c.currentTime + i * 0.13;
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    osc.connect(gain).connect(c.destination);
    osc.start(at); osc.stop(at + 0.55);
  });
}

// A soft whoosh as the stone leaves the hack.
export function deliveryWhoosh() {
  const c = ensureContext();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(180, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(520, c.currentTime + 0.22);
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.3);
  osc.connect(gain).connect(c.destination);
  osc.start(); osc.stop(c.currentTime + 0.32);
}
