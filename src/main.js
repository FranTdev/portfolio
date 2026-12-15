import './crt.css';
import { root } from './fs.js';
import { sound } from './sound.js';
import { installWarp } from './warp.js';
import { initPanel } from './panel.js';
import { initQuick } from './quick.js';

const USER = 'fran';
const HOST = 'cotton';

const COLORS = { green: 'green', amber: 'amber', white: 'white' };
const colorName = () => Object.keys(COLORS).find((k) => COLORS[k] === (document.documentElement.dataset.theme || 'green'));

const screen = document.getElementById('screen');
const content = document.getElementById('content');
const out = document.getElementById('output');
const input = document.getElementById('cmd');
const promptLine = document.getElementById('prompt-line');
const promptEl = document.getElementById('prompt');
const typedEl = document.getElementById('typed');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reducedMotion ? 0 : ms));

let cwd = [];
let history = [];
let hIdx = 0;
let busy = false;
let powered = false;
let skipBoot = false;
let commandsRun = 0;
let panel = null;
let pendingRun = new URLSearchParams(location.search).get('run');

/* ---------- salida ---------- */

function scroll() {
  content.scrollTop = content.scrollHeight;
}

function line(value = '', cls = '') {
  const div = document.createElement('div');
  div.className = 'line' + (cls ? ' ' + cls : '');
  if (typeof value === 'string') div.textContent = value || ' ';
  else div.append(...[].concat(value));
  out.append(div);
  scroll();
  return div;
}

function a(text, url) {
  const el = document.createElement('a');
  el.href = url;
  el.target = '_blank';
  el.rel = 'noopener noreferrer';
  el.textContent = text;
  return el;
}

function span(text, cls) {
  const el = document.createElement('span');
  el.className = cls;
  el.textContent = text;
  return el;
}

async function typeOut(lines, delay = 40) {
  for (const l of lines) {
    if (!powered) return;
    if (Array.isArray(l)) line(...l);
    else line(l);
    if (!skipBoot) await sleep(delay);
  }
}

/* ---------- sistema de archivos ---------- */

const pathStr = (segs) => (segs.length ? '~/' + segs.join('/') : '~');

function resolve(arg = '') {
  const segs = arg.startsWith('/') || arg.startsWith('~') ? [] : [...cwd];
  for (const p of arg.replace(/^~/, '').split('/').filter(Boolean)) {
    if (p === '.') continue;
    if (p === '..') segs.pop();
    else segs.push(p);
  }
  let node = root;
  for (const s of segs) {
    if (node.type !== 'dir' || !node.children[s]) return null;
    node = node.children[s];
  }
  return { node, segs };
}

/* ---------- comandos ---------- */

const ART = [
  ' .--------------. ',
  ' | >_           | ',
  ' |              | ',
  ' |              | ',
  " '--------------' ",
  '    ___|  |___    ',
];

function neofetch() {
  const info = [
    [span(`${USER}@${HOST}`, 'hl')],
    ['-------------'],
    [span('OS       ', 'dim'), 'CottonOS 0.1'],
    [span('Display  ', 'dim'), '14" CRT'],
    [span('Color    ', 'dim'), colorName()],
    [span('Uptime   ', 'dim'), Math.floor(performance.now() / 1000) + ' s'],
    [span('Console  ', 'dim'), 'Control unit 01'],
  ];
  const rows = Math.max(ART.length, info.length);
  for (let i = 0; i < rows; i++) {
    const art = ART[i] ?? ' '.repeat(ART[0].length);
    line([span(art + '  ', 'hl'), ...(info[i] || [''])]);
  }
}

// la cámara se zambulle en el tubo y se abre el espacio 3D del proyecto
async function dive(bp) {
  const stage = document.getElementById('stage');
  const r = screen.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  stage.style.transformOrigin = `${r.left - s.left + r.width / 2}px ${r.top - s.top + r.height / 2}px`;
  input.blur();
  sound.powerOn();
  stage.classList.add('diving');
  const [{ enterSpace }] = await Promise.all([import('./space.js'), sleep(650)]);
  await enterSpace(bp, {
    onExit: () => {
      stage.classList.remove('diving');
      input.focus();
    },
  });
}

// igual que dive(), pero abre el mundo propio del proyecto
async function diveWorld(node) {
  const stage = document.getElementById('stage');
  const r = screen.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  stage.style.transformOrigin = `${r.left - s.left + r.width / 2}px ${r.top - s.top + r.height / 2}px`;
  input.blur();
  sound.powerOn();
  stage.classList.add('diving');
  const [{ enterWorld }] = await Promise.all([import('./worlds/runtime.js'), sleep(650)]);
  const back = () => {
    stage.classList.remove('diving');
    input.focus();
  };
  await enterWorld(node, node.load, {
    onExit: back,
    onBlueprint: node.blueprint
      ? async () => {
          const bp = (await node.blueprint()).default;
          const { enterSpace } = await import('./space.js');
          await enterSpace(bp, { onExit: back });
        }
      : null,
  });
}

async function mountViewer(box, spec) {
  const { mountViewer: mount } = await import('./viewer.js');
  await mount(box, spec);
}

const commands = {
  help: {
    desc: 'list available commands',
    run() {
      for (const [name, c] of Object.entries(commands)) {
        if (!c.hidden) line([span(name.padEnd(10), 'hl'), c.desc]);
      }
      line('');
      line('Tab completes names. Up and down arrows browse the history.', 'dim');
    },
  },
  ls: {
    desc: 'list directory contents',
    run([arg]) {
      const r = resolve(arg);
      if (!r) return line(`ls: no such file or directory: ${arg}`, 'err');
      if (r.node.type !== 'dir') return line(arg);
      const names = Object.keys(r.node.children);
      if (!names.length) return line('(empty)', 'dim');
      line(
        names.flatMap((n) => {
          const t = r.node.children[n].type;
          return [span(t === 'dir' ? n + '/' : n, t === 'world' ? 'project' : t), '   '];
        })
      );
    },
  },
  cd: {
    desc: 'change directory',
    run([arg]) {
      if (!arg) { cwd = []; return; }
      const r = resolve(arg);
      if (!r) return line(`cd: no such file or directory: ${arg}`, 'err');
      if (r.node.type !== 'dir') return line(`cd: not a directory: ${arg}`, 'err');
      cwd = r.segs;
    },
  },
  cat: {
    desc: 'print a file',
    run([arg]) {
      if (!arg) return line('usage: cat <file>', 'err');
      const r = resolve(arg);
      if (!r) return line(`cat: no such file or directory: ${arg}`, 'err');
      const n = r.node;
      if (n.type === 'dir') return line(`cat: is a directory: ${arg}`, 'err');
      if (n.type === 'model') return line(`cat: 3D model. Use  view ${arg}`, 'err');
      if (n.type === 'world') {
        line(n.line);
        line(n.repo ? ['-> ', a(n.repo, n.repo)] : 'Private repository.', n.repo ? '' : 'dim');
        return line(`Type  enter ${arg}  to step inside.`, 'dim');
      }
      if (n.type === 'project') {
        if (n.content) line(n.content);
        return line(`Type  enter ${arg}  to step inside.`, 'dim');
      }
      if (n.type === 'link') {
        if (n.content) line(n.content);
        return line(['-> ', a(n.url, n.url)]);
      }
      n.content.split('\n').forEach((l) => line(l));
    },
  },
  open: {
    desc: 'open a link (.lnk)',
    run([arg]) {
      if (!arg) return line('usage: open <link>', 'err');
      const r = resolve(arg);
      if (!r || r.node.type !== 'link') return line(`open: not a link: ${arg}`, 'err');
      line(['opening ', a(r.node.url, r.node.url)]);
      window.open(r.node.url, '_blank', 'noopener');
    },
  },
  view: {
    desc: 'render a 3D model (drag to rotate)',
    async run([arg]) {
      if (!arg) return line('usage: view <model.3d>', 'err');
      const r = resolve(arg);
      if (!r || r.node.type !== 'model') return line(`view: not a 3D model: ${arg}`, 'err');
      const box = line('', 'viewport');
      const status = line('loading geometry...', 'dim');
      try {
        await mountViewer(box, r.node);
        status.textContent = r.node.content || arg;
      } catch (err) {
        box.remove();
        status.className = 'line err';
        status.textContent = `view: failed to load: ${err.message}`;
      }
    },
  },
  enter: {
    desc: 'step inside a project (.prj)',
    async run([arg]) {
      if (!arg) return line('usage: enter <project.prj>', 'err');
      const r = resolve(arg);
      if (r?.node.type === 'world') {
        const status = line(`loading ${r.node.title}...`, 'dim');
        try {
          status.textContent = `entering ${r.node.title}. Press Esc to come back.`;
          await diveWorld(r.node);
        } catch (err) {
          document.getElementById('stage').classList.remove('diving');
          status.className = 'line err';
          status.textContent = `enter: failed to load: ${err.message}`;
        }
        return;
      }
      if (!r || r.node.type !== 'project') return line(`enter: not a project: ${arg}`, 'err');
      const status = line('loading blueprint...', 'dim');
      try {
        const bp = (await r.node.load()).default;
        status.textContent = `entering ${bp.title}. Press Esc to come back.`;
        await dive(bp);
      } catch (err) {
        status.className = 'line err';
        status.textContent = `enter: failed to load: ${err.message}`;
      }
    },
  },
  sound: {
    desc: 'console sound: on | off',
    run([v]) {
      if (v !== 'on' && v !== 'off') return line('sound: ' + (sound.enabled ? 'on' : 'off') + '.  usage: sound on | off');
      sound.set(v === 'on', powered);
      line('sound: ' + v);
    },
  },
  pwd: { desc: 'print working directory', run() { line(pathStr(cwd)); } },
  whoami: { desc: 'print current user', run() { line('guest'); } },
  date: { desc: 'print date and time', run() { line(new Date().toString()); } },
  echo: { desc: 'print text', run(args) { line(args.join(' ')); } },
  history: {
    desc: 'show command history',
    run() { history.forEach((h, i) => line(String(i + 1).padStart(4) + '  ' + h)); },
  },
  clear: { desc: 'clear the screen', run() { out.replaceChildren(); } },
  color: {
    desc: 'display color: green | amber | white',
    run([c]) {
      const key = (c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      if (!COLORS[key]) return line('usage: color ' + Object.keys(COLORS).join(' | '), 'err');
      setColor(key);
      line('color: ' + key);
    },
  },
  neofetch: { desc: 'show system information', run: neofetch },
  reboot: { desc: 'restart the system', async run() { await powerOff(); await powerOn(); } },
  shutdown: { desc: 'power off', run: () => powerOff() },
  sudo: {
    hidden: true,
    run() { line('sudo: permission denied', 'err'); },
  },
  exit: { hidden: true, run: () => powerOff() },
};

async function execute(raw) {
  line([span(promptText(), 'prompt'), raw], 'echo');
  const cmd = raw.trim();
  panel?.pulse(1);
  if (!cmd) return;
  history.push(cmd);
  commandsRun++;
  const [name, ...args] = cmd.split(/\s+/);
  const c = commands[name];
  if (!c) return line(`${name}: command not found. Type  help  for a list of commands.`, 'err');
  await c.run(args);
}

/* ---------- entrada ---------- */

async function submit(v) {
  if (!powered || busy) return;
  busy = true;
  promptLine.hidden = true;
  await execute(v);
  busy = false;
  if (powered) promptLine.hidden = false;
  hIdx = history.length;
  render();
}

const promptText = () => `${USER}@${HOST}:${pathStr(cwd)}$ `;

function render() {
  promptEl.textContent = promptText();
  const v = input.value;
  const pos = input.selectionStart ?? v.length;
  const cursor = span(v[pos] || ' ', 'cursor');
  typedEl.replaceChildren(v.slice(0, pos), cursor, v.slice(pos + 1));
  scroll();
}

function complete() {
  const v = input.value;
  const parts = v.split(/\s+/);
  const last = parts[parts.length - 1];
  let options;
  if (parts.length === 1) {
    options = Object.keys(commands).filter((c) => !commands[c].hidden);
  } else {
    const slash = last.lastIndexOf('/');
    const base = slash >= 0 ? last.slice(0, slash + 1) : '';
    const r = resolve(base || '.');
    if (!r || r.node.type !== 'dir') return;
    options = Object.entries(r.node.children).map(([n, node]) => base + n + (node.type === 'dir' ? '/' : ''));
  }
  const matches = options.filter((o) => o.startsWith(last));
  if (matches.length === 1) {
    parts[parts.length - 1] = matches[0];
    input.value = parts.join(' ') + (matches[0].endsWith('/') ? '' : ' ');
  } else if (matches.length > 1) {
    line([span(promptText(), 'prompt'), v], 'echo');
    line(matches.join('   '));
  }
}

input.addEventListener('keydown', async (e) => {
  if (!powered || document.querySelector('.space')) return;
  if (busy) { skipBoot = true; e.preventDefault(); return; }
  if (!e.ctrlKey && !e.metaKey && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')) {
    sound.key();
    panel?.pulse(0.35);
  }

  if (e.key === 'Enter') {
    e.preventDefault();
    const v = input.value;
    input.value = '';
    await submit(v);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (hIdx > 0) input.value = history[--hIdx];
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    hIdx = Math.min(hIdx + 1, history.length);
    input.value = history[hIdx] || '';
  } else if (e.key === 'Tab') {
    e.preventDefault();
    complete();
  } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
    e.preventDefault();
    out.replaceChildren();
  } else if (e.ctrlKey && e.key.toLowerCase() === 'c' && !window.getSelection().toString()) {
    e.preventDefault();
    line([span(promptText(), 'prompt'), input.value + '^C'], 'echo');
    input.value = '';
  }
  requestAnimationFrame(render);
});

input.addEventListener('input', render);
input.addEventListener('blur', () => screen.classList.add('unfocused'));
input.addEventListener('focus', () => screen.classList.remove('unfocused'));

screen.addEventListener('click', () => {
  if (!window.getSelection().toString()) input.focus();
});
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open], .space')) return;
  if (document.activeElement !== input && !e.metaKey && !e.altKey && !e.ctrlKey && e.key !== 'Tab') input.focus();
});

/* ---------- encendido ---------- */

async function boot() {
  busy = true;
  skipBoot = false;
  promptLine.hidden = true;
  out.replaceChildren();

  await typeOut([
    'CottonOS BIOS v0.1  (c) ' + new Date().getFullYear() + ' Francisco S. Tabares U.',
    'Control unit 01',
    '',
  ], 60);

  const mem = line('Memory test: 0 KB');
  for (let k = 0; k <= 640 && powered; k += 32) {
    mem.textContent = `Memory test: ${k} KB`;
    if (!skipBoot) await sleep(25);
  }
  mem.textContent += '  OK';

  await typeOut([
    '',
    'Detecting drives ........ OK',
    'Calibrating display ..... OK',
    'Linking control panel ... OK',
    'Loading CottonOS ........ OK',
    '',
  ], 120);
  if (!powered) return;

  neofetch();
  line('');
  line('Type  help  for a list of commands, or  cat readme.txt  to begin.', 'dim');
  line('Prefer a plain page? Open  Quick view  at the top right.', 'dim');
  if (!sound.enabled) line('Audio is off. Use the Sound switch or type  sound on', 'dim');
  line('');

  // Enlaces que ejecutan comandos al abrir: ?run=cd piezas;view engranaje.3d
  const run = pendingRun;
  pendingRun = null;
  if (run) {
    for (const c of run.split(';')) if (powered) await execute(c);
  }

  busy = false;
  promptLine.hidden = false;
  render();
}

async function powerOn() {
  if (powered) return;
  powered = true;
  document.body.classList.add('powered');
  screen.classList.remove('off');
  screen.classList.add('turning-on');
  sound.powerOn();
  await sleep(700);
  screen.classList.remove('turning-on');
  input.focus();
  await boot();
}

async function powerOff() {
  if (!powered) return;
  powered = false;
  busy = false;
  promptLine.hidden = true;
  screen.classList.add('turning-off');
  sound.powerOff();
  await sleep(500);
  screen.classList.remove('turning-off');
  screen.classList.add('off');
  document.body.classList.remove('powered');
  out.replaceChildren();
  cwd = [];
}

function setColor(key) {
  document.documentElement.dataset.theme = COLORS[key];
  localStorage.setItem('cotton-color', key);
}

const savedColor = localStorage.getItem('cotton-color');
if (COLORS[savedColor]) setColor(savedColor);

const warpAvailable = installWarp(content);

// ejecuta un comando desde fuera de la terminal; si está apagada, la enciende primero
function runCommand(cmd) {
  if (!powered) {
    pendingRun = cmd;
    powerOn();
  } else {
    submit(cmd);
  }
  input.focus();
}

initQuick({ run: runCommand, focus: () => input.focus() });

panel = initPanel({
  state: () => ({ powered, path: pathStr(cwd), commands: commandsRun }),
  run: runCommand,
  power: () => (powered ? powerOff() : powerOn()),
  click: () => sound.click(),
  sound: {
    get: () => sound.enabled,
    set: (on) => sound.set(on, powered),
  },
  warp: {
    available: warpAvailable,
    get: () => content.classList.contains('warped'),
    set: (on) => {
      content.classList.toggle('warped', on);
      localStorage.setItem('cotton-curva', on ? 'on' : 'off');
    },
  },
  color: {
    names: Object.keys(COLORS),
    get: colorName,
    set: setColor,
  },
});

if (warpAvailable && localStorage.getItem('cotton-curva') === 'off') content.classList.remove('warped');

screen.classList.add('off');
powerOn();
