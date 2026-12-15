// La consola es una foto renderizada en Blender (public/console/base.webp).
// Cada zona viva se coloca encima con las coordenadas que Blender calculó (console-spots.json).
// Las luces, interruptores y botones encendidos muestran el recorte de on.webp, el render encendido.

import spots from './console-spots.json';

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const clock = (s) => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;

export const KEYS = [
  { label: 'readme', cmd: 'cat ~/readme.txt' },
  { label: 'about', cmd: 'cat ~/about.txt' },
  { label: 'projects', cmd: 'ls ~/projects' },
  { label: 'parts', cmd: 'ls ~/parts' },
  { label: 'links', cmd: 'ls ~/links' },
  { label: 'help', cmd: 'help' },
  { label: 'clear', cmd: 'clear' },
];

function place(el, name) {
  const r = spots.rects[name];
  if (!r) return;
  const [l, t, w, h] = r;
  Object.assign(el.style, { left: l + '%', top: t + '%', width: w + '%', height: h + '%' });
  // recorte de on.webp / pressed.webp exactamente sobre la misma zona
  el.style.setProperty('--bs', `${(100 / w) * 100}% ${(100 / h) * 100}%`);
  el.style.setProperty('--bp', `${(l / (100 - w)) * 100}% ${(t / (100 - h)) * 100}%`);
}

export function initPanel(api) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let onSince = null;
  let energy = 0;

  /* teclas */
  const keys = $('keys');
  KEYS.forEach(({ label, cmd }, i) => {
    const k = document.createElement('button');
    k.type = 'button';
    k.className = 'spot key press';
    k.dataset.spot = `K_${i}`;
    k.setAttribute('aria-label', label);
    k.title = cmd;
    k.addEventListener('click', () => api.run(cmd));
    keys.append(k);
  });

  document.querySelectorAll('[data-spot]').forEach((el) => place(el, el.dataset.spot));

  /* controles */
  $('sw-sound').addEventListener('click', () => api.sound.set(!api.sound.get()));
  const swCurve = $('sw-curve');
  swCurve.disabled = !api.warp.available;
  swCurve.addEventListener('click', () => api.warp.set(!api.warp.get()));
  const colorBtns = [...document.querySelectorAll('[data-color]')];
  colorBtns.forEach((b) => b.addEventListener('click', () => api.color.set(b.dataset.color)));
  $('power').addEventListener('click', (e) => {
    e.stopPropagation();
    api.power();
  });
  document.querySelectorAll('.control, .key').forEach((b) => b.addEventListener('click', (e) => e.stopPropagation()));

  /* al presionar: se muestra el render con la pieza hundida y suena un clic */
  document.querySelectorAll('button.spot').forEach((b) => {
    let downAt = 0;
    const down = () => {
      if (b.disabled) return;
      downAt = performance.now();
      b.classList.add('pressed');
      api.click();
    };
    const up = () => {
      const left = Math.max(0, 90 - (performance.now() - downAt));
      setTimeout(() => b.classList.remove('pressed'), left);
    };
    b.addEventListener('pointerdown', down);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, up));
    b.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) down(); });
    b.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') up(); });
  });

  /* lecturas y luces */
  const lit = (el, on) => el.classList.toggle('on', on);
  const update = () => {
    const st = api.state();
    if (st.powered && onSince === null) onSince = Date.now();
    if (!st.powered) onSince = null;

    document.body.classList.toggle('powered', st.powered);
    $('r-time').textContent = st.powered ? new Date().toLocaleTimeString('en-GB', { hour12: false }) : '';
    $('r-up').textContent = onSince ? clock(Math.floor((Date.now() - onSince) / 1000)) : '';
    $('r-cmds').textContent = st.powered ? st.commands : '';
    $('r-dir').textContent = st.powered ? st.path : '';

    lit($('l-sys'), st.powered);
    lit($('l-audio'), st.powered && api.sound.get());
    lit($('l-curve'), st.powered && api.warp.get());
    lit($('l-3d'), st.powered && !!document.querySelector('.viewport canvas'));

    const sOn = api.sound.get();
    lit($('sw-sound'), sOn);
    $('sw-sound').setAttribute('aria-checked', String(sOn));
    const cOn = api.warp.get();
    lit(swCurve, cOn);
    swCurve.setAttribute('aria-checked', String(cOn));
    const current = api.color.get();
    colorBtns.forEach((b) => {
      const on = b.dataset.color === current;
      lit(b, st.powered && on);
      b.setAttribute('aria-checked', String(on));
    });
    lit($('power'), st.powered);
  };
  setInterval(update, 250);
  update();

  /* osciloscopio: una onda que se agita con cada tecla */
  const scope = $('scope');
  const g = scope.getContext('2d');
  let t = 0;
  const draw = () => {
    const w = (scope.width = scope.clientWidth * devicePixelRatio);
    const h = (scope.height = scope.clientHeight * devicePixelRatio);
    const color = getComputedStyle(scope).color;
    g.clearRect(0, 0, w, h);
    if (api.state().powered) {
      g.strokeStyle = 'rgba(255,255,255,0.06)';
      g.lineWidth = 1;
      for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo((w / 8) * i, 0); g.lineTo((w / 8) * i, h); g.stroke(); }
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, (h / 4) * i); g.lineTo(w, (h / 4) * i); g.stroke(); }
      const amp = h * (0.06 + energy * 0.34);
      g.strokeStyle = color;
      g.shadowColor = color;
      g.shadowBlur = 6 * devicePixelRatio;
      g.lineWidth = 1.4 * devicePixelRatio;
      g.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const p = x / w;
        const y = h / 2
          + Math.sin(p * 14 + t) * amp
          + Math.sin(p * 41 - t * 2.3) * amp * 0.35 * energy
          + (Math.random() - 0.5) * h * 0.03 * energy;
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
      g.shadowBlur = 0;
    }
    energy *= 0.95;
    t += 0.08;
    if (!reduced) requestAnimationFrame(draw);
  };
  draw();
  if (reduced) setInterval(draw, 500);

  /* en vertical la consola se recorre de lado: empieza centrada en la pantalla */
  const room = $('room');
  const center = () => {
    const [l, , w] = spots.rects.screen;
    const stage = $('stage');
    room.scrollLeft = stage.offsetLeft + stage.clientWidth * ((l + w / 2) / 100) - room.clientWidth / 2;
  };
  center();
  window.addEventListener('resize', center);

  return {
    pulse(amount) {
      energy = Math.min(1, energy + amount);
    },
  };
}
