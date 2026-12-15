// Mundos de proyecto: un runtime three.js compartido (render, cámara, CRT, salida)
// y un módulo por mundo que se descarga solo al entrar (import() dinámico desde fs.js).
//
// Un mundo exporta por defecto:
//   { palette: { bg, fg, accent, tint }, camera: { pos: [x,y,z], target: [x,y,z] },
//     setup(ctx) -> { update(dt, t) } }
// ctx trae THREE, scene, camera, controls, la paleta, utilidades de texto y pantallas,
// y `reduced` / `small` para bajar el movimiento y el detalle.

import './world.css';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// Scanlines, viñeta y un tinte suave: el aire de CottonOS en todos los mundos.
const CRT_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTint: { value: null },
    uLines: { value: 400 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uTint;
    uniform float uLines;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float scan = 0.88 + 0.12 * sin((vUv.y * uLines + uTime * 2.0) * 3.14159);
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.85, 0.25, length(d * vec2(1.0, 1.15)));
      vec3 col = mix(c.rgb, c.rgb * uTint, 0.18) * scan * vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export async function enterWorld(meta, loadWorld, { onExit, onBlueprint } = {}) {
  const [THREE, { OrbitControls }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }, mod] =
    await Promise.all([
      import('three'),
      import('three/examples/jsm/controls/OrbitControls.js'),
      import('three/examples/jsm/postprocessing/EffectComposer.js'),
      import('three/examples/jsm/postprocessing/RenderPass.js'),
      import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
      import('three/examples/jsm/postprocessing/ShaderPass.js'),
      import('three/examples/jsm/postprocessing/OutputPass.js'),
      loadWorld(),
    ]);
  const world = mod.default;
  const pal = world.palette;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;

  /* ---------- interfaz superpuesta ---------- */
  const root = el('div', 'space world');
  root.style.setProperty('--w-fg', pal.fg);
  root.style.setProperty('--w-accent', pal.accent);
  root.style.setProperty('--w-bg', pal.bg);
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', meta.title);
  const hud = el('div', 'sp-hud');
  const head = el('div', 'sp-head w-head');
  head.append(el('h1', null, meta.title), el('p', null, meta.line));
  if (meta.repo) {
    const a = el('a', 'w-repo', meta.repo.replace(/^https?:\/\//, ''));
    a.href = meta.repo;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    head.append(a);
  } else {
    head.append(el('span', 'w-private', 'Private repository'));
  }
  const tools = el('div', 'sp-tools');
  const btnExit = el('button', 'sp-btn sp-exit', 'Exit');
  btnExit.type = 'button';
  if (onBlueprint) {
    const btnBp = el('button', 'sp-btn', 'Blueprint');
    btnBp.type = 'button';
    btnBp.addEventListener('click', () => exit(onBlueprint));
    tools.append(btnBp);
  }
  tools.append(btnExit);
  const note = el('p', 'w-demo', meta.demo || '');
  const status = el('p', 'w-status', '');
  status.setAttribute('aria-live', 'polite');
  const hint = el('p', 'sp-hint', 'Drag to look around. Scroll to zoom. Esc to exit.');
  hud.append(head, tools, note, status, hint);
  root.append(hud);
  document.body.append(root);

  /* ---------- render ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1 : 1.5));
  root.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(pal.bg);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  const cam = world.camera || { pos: [0, 8, 18], target: [0, 0, 0] };
  camera.position.set(...cam.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...cam.target);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 4;
  controls.maxDistance = 80;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // brillo por mundo: palette.bloom = [fuerza, umbral]
  const [bStrength, bThreshold] = pal.bloom || [0.8, 0.15];
  const bloom = small ? null : new UnrealBloomPass(new THREE.Vector2(1, 1), bStrength, 0.5, bThreshold);
  if (bloom) composer.addPass(bloom);
  const crt = new ShaderPass(CRT_SHADER);
  crt.uniforms.uTint.value = new THREE.Color(pal.tint || pal.fg);
  composer.addPass(crt);
  composer.addPass(new OutputPass());

  /* ---------- utilidades para los mundos ---------- */
  const textures = [];
  const font = (px, weight = 400) => `${weight} ${px}px VT323, ui-monospace, monospace`;

  // Texto plano como sprite (siempre mira a la cámara).
  function text(str, { size = 0.6, color = pal.fg, px = 48, weight = 400, bg = null } = {}) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    g.font = font(px, weight);
    const w = Math.ceil(g.measureText(str).width) + 16;
    c.width = w;
    c.height = px + 16;
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.font = font(px, weight);
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.fillText(str, 8, c.height / 2 + 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.scale.set((size * c.width) / c.height, size, 1);
    return s;
  }

  // Pantalla plana con un canvas 2D que el mundo redibuja (logs, trazas, consolas).
  function screen({ w = 4, h = 2.5, res = 256 } = {}) {
    const c = document.createElement('canvas');
    c.width = Math.round(res * (w / h));
    c.height = res;
    const g = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
    );
    return { mesh, g, canvas: c, font, refresh: () => (tex.needsUpdate = true) };
  }

  function image(url) {
    const tex = new THREE.TextureLoader().load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
    return tex;
  }

  // la cámara automática de cada mundo solo se mueve si nadie la está tocando
  let lastTouch = -1e9;
  ['pointerdown', 'wheel', 'touchstart'].forEach((ev) =>
    renderer.domElement.addEventListener(ev, () => (lastTouch = performance.now()), { passive: true })
  );
  const idle = () => performance.now() - lastTouch > 4000;

  const ctx = {
    THREE, scene, camera, controls, renderer, palette: pal, reduced, small,
    text, screen, image, idle,
    setStatus: (s) => (status.textContent = s),
  };
  const instance = (await world.setup(ctx)) || {};

  /* ---------- tamaño y ciclo ---------- */
  const size = () => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom?.setSize(w, h);
    crt.uniforms.uLines.value = h * 0.5;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', size);
  size();

  // Con movimiento reducido el mundo avanza muy despacio y la cámara no gira sola.
  const speed = reduced ? 0.15 : 1;
  const clock = new THREE.Clock();
  let t = 0;
  renderer.setAnimationLoop(() => {
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05) * speed;
    t += dt;
    crt.uniforms.uTime.value = reduced ? 0 : t;
    instance.update?.(dt, t);
    controls.update();
    composer.render();
  });

  /* ---------- salida: libera la GPU ---------- */
  let gone = false;
  function exit(after = onExit) {
    if (gone) return;
    gone = true;
    renderer.setAnimationLoop(null);
    window.removeEventListener('resize', size);
    window.removeEventListener('keydown', onKey, true);
    instance.dispose?.();
    controls.dispose();
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      [].concat(o.material || []).forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
    });
    textures.forEach((x) => x.dispose());
    composer.dispose?.();
    renderer.dispose();
    renderer.forceContextLoss?.();
    root.classList.add('leaving');
    setTimeout(() => { root.remove(); after?.(); }, reduced ? 0 : 350);
  }
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exit(); }
  };
  window.addEventListener('keydown', onKey, true);
  btnExit.addEventListener('click', () => exit());
  btnExit.focus();
}
