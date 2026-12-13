// Synthesized WebAudio: war drums, bowstrings, spell chimes, victory horns
// and a low vale drone. No audio files, no network. Starts on first input.
let ctx = null, master = null, muted = false, droneNodes = null;
export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startDrone();
  } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export const isMuted = () => muted;
function tone(freq, dur, type = "sine", vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 800, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(filter); filter.connect(g); g.connect(master); src.start(t);
}
function startDrone() {
  if (!ctx || droneNodes) return;
  const g = ctx.createGain(); g.gain.value = 0.035; g.connect(master);
  const notes = [110, 164.8, 220];
  droneNodes = notes.map((f, i) => {
    const o = ctx.createOscillator(); o.type = i ? "triangle" : "sine"; o.frequency.value = f;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.07 + i * 0.03; lg.gain.value = 2.5;
    lfo.connect(lg); lg.connect(o.frequency); o.connect(g); o.start(); lfo.start();
    return o;
  });
}
export const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.12),
  move: () => { noise(0.12, 0.08, 500); tone(196, 0.1, "triangle", 0.08); },
  sword: () => { noise(0.14, 0.2, 2400); tone(880, 0.12, "sawtooth", 0.06, 220); },
  bow: () => { noise(0.1, 0.14, 3200); tone(1200, 0.16, "sine", 0.08, 500); },
  magic: () => { tone(523, 0.25, "sine", 0.14, 1046); tone(784, 0.3, "triangle", 0.1, 1568, 0.05); },
  heal: () => { tone(659, 0.3, "sine", 0.14); tone(988, 0.4, "sine", 0.12, null, 0.12); },
  hit: () => { noise(0.12, 0.22, 700); tone(140, 0.15, "square", 0.1, 70); },
  crit: () => { noise(0.2, 0.28, 1800); tone(110, 0.3, "sawtooth", 0.16, 55); },
  miss: () => noise(0.16, 0.1, 4000),
  death: () => { tone(220, 0.5, "triangle", 0.18, 55); noise(0.3, 0.12, 400); },
  levelup: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.14, null, i * 0.09)),
  turn: () => { tone(98, 0.18, "sine", 0.22, 65); noise(0.08, 0.1, 300); },
  enemyTurn: () => { tone(82, 0.22, "sawtooth", 0.1, 61); },
  victory: () => [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, "triangle", 0.16, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, "triangle", 0.15, null, i * 0.2)),
  coin: () => { tone(1318, 0.1, "square", 0.07); tone(1760, 0.18, "square", 0.07, null, 0.07); },
  boss: () => { tone(65, 0.8, "sawtooth", 0.2, 49); tone(98, 0.8, "sawtooth", 0.12, 73, 0.1); noise(0.6, 0.1, 250); },
  ui: () => tone(440, 0.06, "triangle", 0.08),
};
