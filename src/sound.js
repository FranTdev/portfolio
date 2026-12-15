// Sonidos sintetizados con Web Audio: sin archivos de audio.
// Apagados por defecto; `sound on` los activa y se recuerda.

let ctx = null;
let hum = null;
let enabled = localStorage.getItem('crt-sound') === 'on';

function audio() {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noise(ac, seconds) {
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * seconds), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  return src;
}

function startHum() {
  if (hum || !enabled) return;
  const ac = audio();
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.frequency.value = 60;
  gain.gain.value = 0.012;
  osc.connect(gain).connect(ac.destination);
  osc.start();
  hum = { osc, gain };
}

function stopHum() {
  if (!hum) return;
  hum.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  hum.osc.stop(ctx.currentTime + 0.3);
  hum = null;
}

export const sound = {
  get enabled() {
    return enabled;
  },

  set(on, poweredNow) {
    enabled = on;
    localStorage.setItem('crt-sound', on ? 'on' : 'off');
    if (on && poweredNow) startHum();
    if (!on) stopHum();
  },

  key() {
    if (!enabled) return;
    const ac = audio();
    const src = noise(ac, 0.03);
    const band = ac.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1800 + Math.random() * 900;
    band.Q.value = 3;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.18, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.03);
    src.connect(band).connect(gain).connect(ac.destination);
    src.start();
  },

  // clic mecánico de botón o palanca: golpe seco y un chasquido corto
  click() {
    if (!enabled) return;
    const ac = audio();
    const t = ac.currentTime;
    const src = noise(ac, 0.02);
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    src.connect(hp).connect(g).connect(ac.destination);
    src.start(t);
    const thump = ac.createOscillator();
    const tg = ac.createGain();
    thump.frequency.setValueAtTime(180, t);
    thump.frequency.exponentialRampToValueAtTime(60, t + 0.05);
    tg.gain.setValueAtTime(0.2, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    thump.connect(tg).connect(ac.destination);
    thump.start(t);
    thump.stop(t + 0.07);
  },

  powerOn() {
    if (!enabled) return;
    const ac = audio();
    const t = ac.currentTime;
    // golpe del relé
    const thump = ac.createOscillator();
    const tg = ac.createGain();
    thump.frequency.setValueAtTime(90, t);
    thump.frequency.exponentialRampToValueAtTime(35, t + 0.25);
    tg.gain.setValueAtTime(0.5, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    thump.connect(tg).connect(ac.destination);
    thump.start(t);
    thump.stop(t + 0.32);
    // zumbido del desmagnetizador
    const buzz = ac.createOscillator();
    const low = ac.createBiquadFilter();
    const bg = ac.createGain();
    buzz.type = 'sawtooth';
    buzz.frequency.value = 60;
    low.type = 'lowpass';
    low.frequency.value = 500;
    bg.gain.setValueAtTime(0.14, t + 0.05);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    buzz.connect(low).connect(bg).connect(ac.destination);
    buzz.start(t + 0.05);
    buzz.stop(t + 0.95);
    startHum();
  },

  powerOff() {
    if (!enabled) return;
    const ac = audio();
    const t = ac.currentTime;
    const zap = ac.createOscillator();
    const g = ac.createGain();
    zap.frequency.setValueAtTime(1400, t);
    zap.frequency.exponentialRampToValueAtTime(60, t + 0.35);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    zap.connect(g).connect(ac.destination);
    zap.start(t);
    zap.stop(t + 0.42);
    stopHum();
  },
};
