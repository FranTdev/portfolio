// Blueprint space: un proyecto como bloques 3D conectados.
// Vista general por grupos; al tocar un grupo se despliegan sus bloques (simplificar / detallar).
// Formato del blueprint: ver src/blueprints/cottonos.json (groups, nodes, links).

const SHAPES = {
  ui: { w: 2.4, h: 1.0, d: 1.5 },
  logic: { w: 2.4, h: 1.0, d: 1.5 },
  asset: { w: 2.4, h: 0.45, d: 1.5 },
  data: { cyl: true, r: 0.85, h: 1.0 },
  external: { octa: true, r: 0.95 },
  group: { w: 4.2, h: 1.5, d: 3.0 },
};

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export async function enterSpace(bp, { onExit }) {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
  const { CSS2DRenderer, CSS2DObject } = await import('three/examples/jsm/renderers/CSS2DRenderer.js');
  const { EffectComposer } = await import('three/examples/jsm/postprocessing/EffectComposer.js');
  const { RenderPass } = await import('three/examples/jsm/postprocessing/RenderPass.js');
  const { UnrealBloomPass } = await import('three/examples/jsm/postprocessing/UnrealBloomPass.js');
  const { OutputPass } = await import('three/examples/jsm/postprocessing/OutputPass.js');

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fg = getComputedStyle(document.documentElement).getPropertyValue('--fg').trim() || '#33ff66';
  const COLOR = new THREE.Color(fg);

  /* ---------- interfaz superpuesta ---------- */
  const root = el('div', 'space');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', `${bp.title} blueprint`);
  const hud = el('div', 'sp-hud');
  const head = el('div', 'sp-head');
  head.append(el('h1', null, bp.title), el('p', null, bp.summary || ''));
  const tools = el('div', 'sp-tools');
  const btnOverview = el('button', 'sp-btn', 'Overview');
  const btnDetail = el('button', 'sp-btn', 'Full detail');
  const btnExit = el('button', 'sp-btn sp-exit', 'Exit');
  [btnOverview, btnDetail, btnExit].forEach((b) => (b.type = 'button'));
  tools.append(btnOverview, btnDetail, btnExit);
  const info = el('aside', 'sp-info');
  info.hidden = true;
  const hint = el('p', 'sp-hint', 'Drag to orbit. Scroll to zoom. Click a block to open it. Esc to exit.');
  hud.append(head, tools, info, hint);
  root.append(hud);
  document.body.append(root);

  /* ---------- escena ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.xr.enabled = true;
  root.prepend(renderer.domElement);
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'sp-labels';
  root.insertBefore(labels.domElement, hud);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010302');
  scene.fog = new THREE.FogExp2('#010302', 0.028);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  camera.position.set(0, 16, 24);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 5;
  controls.maxDistance = 70;

  const grid = new THREE.GridHelper(160, 80, COLOR, COLOR);
  grid.material.transparent = true;
  grid.material.opacity = 0.09;
  grid.position.y = -0.8;
  scene.add(grid);

  // polvo de fondo
  const dust = new THREE.BufferGeometry();
  const pts = new Float32Array(900 * 3);
  for (let i = 0; i < pts.length; i += 3) {
    pts[i] = (Math.random() - 0.5) * 160;
    pts[i + 1] = Math.random() * 40 - 2;
    pts[i + 2] = (Math.random() - 0.5) * 160;
  }
  dust.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  scene.add(new THREE.Points(dust, new THREE.PointsMaterial({ color: COLOR, size: 0.08, transparent: true, opacity: 0.5 })));

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.9, 0.5, 0.1);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------- datos ---------- */
  const groups = new Map(bp.groups.map((g) => [g.id, g]));
  const nodes = new Map(bp.nodes.map((n) => [n.id, n]));
  const expanded = new Set();

  // grupos en una cuadrícula; los bloques de cada grupo alrededor de su centro
  const cols = Math.ceil(Math.sqrt(bp.groups.length));
  const groupPos = new Map();
  bp.groups.forEach((g, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const rows = Math.ceil(bp.groups.length / cols);
    groupPos.set(g.id, new THREE.Vector3((c - (cols - 1) / 2) * 11, 0, (r - (rows - 1) / 2) * 10));
  });
  const nodePos = new Map();
  for (const g of bp.groups) {
    const kids = bp.nodes.filter((n) => n.group === g.id);
    const kc = Math.ceil(Math.sqrt(kids.length));
    kids.forEach((n, i) => {
      const c = i % kc;
      const r = Math.floor(i / kc);
      const kr = Math.ceil(kids.length / kc);
      nodePos.set(n.id, groupPos.get(g.id).clone().add(new THREE.Vector3((c - (kc - 1) / 2) * 3.6, 0, (r - (kr - 1) / 2) * 3.2)));
    });
  }

  const unitOf = (nodeId) => {
    const n = nodes.get(nodeId);
    return n && expanded.has(n.group) ? nodeId : n ? 'g:' + n.group : null;
  };

  /* ---------- construcción ---------- */
  let world = new THREE.Group();
  scene.add(world);
  let units = new Map();
  let links = [];
  let pickables = [];

  function makeUnit(id, spec, label, pos) {
    const s = SHAPES[spec] || SHAPES.logic;
    let geo;
    if (s.cyl) geo = new THREE.CylinderGeometry(s.r, s.r, s.h, 32);
    else if (s.octa) geo = new THREE.OctahedronGeometry(s.r);
    else geo = new THREE.BoxGeometry(s.w, s.h, s.d);
    const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.07, depthWrite: false }));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.9 }));
    const obj = new THREE.Group();
    obj.add(fill, edges);
    obj.position.copy(pos);
    if (spec === 'external') obj.position.y += 0.2;
    const tag = el('div', 'sp-label' + (id.startsWith('g:') ? ' group' : ''), label);
    const lbl = new CSS2DObject(tag);
    lbl.position.set(0, (s.h || s.r * 2) / 2 + 0.55, 0);
    obj.add(lbl);
    obj.userData = { id, fill, edges, tag, born: performance.now() };
    obj.scale.setScalar(reduced ? 1 : 0.01);
    fill.userData.unit = obj;
    pickables.push(fill);
    world.add(obj);
    units.set(id, obj);
  }

  function build() {
    scene.remove(world);
    world.traverse((o) => {
      o.geometry?.dispose?.();
      o.material?.dispose?.();
      if (o.isCSS2DObject) o.element.remove();
    });
    world = new THREE.Group();
    scene.add(world);
    units = new Map();
    links = [];
    pickables = [];

    for (const g of bp.groups) {
      if (expanded.has(g.id)) {
        for (const n of bp.nodes.filter((x) => x.group === g.id)) makeUnit(n.id, n.kind, n.label, nodePos.get(n.id));
        // marco del grupo desplegado en el piso
        const kids = bp.nodes.filter((x) => x.group === g.id).map((x) => nodePos.get(x.id));
        const box = new THREE.Box3().setFromPoints(kids).expandByScalar(2.1);
        const size = box.getSize(new THREE.Vector3());
        const frame = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.PlaneGeometry(size.x, size.z)),
          new THREE.LineDashedMaterial({ color: COLOR, dashSize: 0.4, gapSize: 0.3, transparent: true, opacity: 0.45 })
        );
        frame.computeLineDistances();
        frame.rotation.x = -Math.PI / 2;
        frame.position.set(box.getCenter(new THREE.Vector3()).x, -0.75, box.getCenter(new THREE.Vector3()).z);
        const tag = new CSS2DObject(el('div', 'sp-label frame', g.label));
        tag.position.set(0, -size.z / 2 - 0.2, 0);
        frame.add(tag);
        world.add(frame);
      } else {
        makeUnit('g:' + g.id, 'group', g.label, groupPos.get(g.id));
      }
    }

    // enlaces entre lo visible; los internos de un grupo cerrado desaparecen
    const seen = new Map();
    for (const l of bp.links) {
      const a = unitOf(l.from);
      const b = unitOf(l.to);
      if (!a || !b || a === b) continue;
      const key = a + '>' + b;
      if (seen.has(key)) { seen.get(key).count++; continue; }
      seen.set(key, { a, b, label: l.label, count: 1 });
    }
    for (const { a, b, label } of seen.values()) {
      const pa = units.get(a).position;
      const pb = units.get(b).position;
      const mid = pa.clone().lerp(pb, 0.5);
      mid.y += 1.2 + pa.distanceTo(pb) * 0.12;
      const curve = new THREE.QuadraticBezierCurve3(pa.clone(), mid, pb.clone());
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)),
        new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.35 })
      );
      world.add(line);
      const packets = [];
      for (let i = 0; i < 2; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: COLOR, transparent: true }));
        p.userData.t = i / 2;
        world.add(p);
        packets.push(p);
      }
      let tag = null;
      if (label) {
        tag = new CSS2DObject(el('div', 'sp-link', label));
        tag.position.copy(curve.getPoint(0.5));
        world.add(tag);
      }
      links.push({ a, b, curve, line, packets, tag });
    }
    applyFocus();
  }

  /* ---------- foco: lo conectado brilla, lo demás se apaga ---------- */
  let hovered = null;
  let selected = null;
  function applyFocus() {
    const f = hovered || selected;
    const near = new Set(f ? [f] : []);
    if (f) for (const l of links) if (l.a === f || l.b === f) { near.add(l.a); near.add(l.b); }
    for (const [id, u] of units) {
      const on = !f || near.has(id);
      u.userData.edges.material.opacity = on ? 0.95 : 0.15;
      u.userData.fill.material.opacity = id === f ? 0.22 : on ? 0.07 : 0.02;
      u.userData.tag.classList.toggle('dim', !on);
    }
    for (const l of links) {
      const on = f && (l.a === f || l.b === f);
      l.line.material.opacity = !f ? 0.35 : on ? 0.95 : 0.05;
      l.packets.forEach((p) => (p.material.opacity = !f || on ? 1 : 0.08));
      if (l.tag) l.tag.element.classList.toggle('show', !!on);
    }
  }

  /* ---------- panel de información ---------- */
  function showInfo(id) {
    info.replaceChildren();
    if (!id) { info.hidden = true; return; }
    const isGroup = id.startsWith('g:');
    const d = isGroup ? groups.get(id.slice(2)) : nodes.get(id);
    info.append(el('p', 'sp-kicker', isGroup ? 'Group' : groups.get(d.group)?.label || ''));
    info.append(el('h2', null, d.label));
    if (d.desc) info.append(el('p', null, d.desc));
    if (d.tech?.length) info.append(el('p', 'sp-meta', d.tech.join(', ')));
    if (d.files?.length) {
      const ul = el('ul', 'sp-files');
      d.files.forEach((f) => ul.append(el('li', null, f)));
      info.append(ul);
    }
    const rel = links.filter((l) => l.a === id || l.b === id);
    if (rel.length) {
      const ul = el('ul', 'sp-rel');
      for (const l of rel) {
        const other = l.a === id ? l.b : l.a;
        const name = other.startsWith('g:') ? groups.get(other.slice(2)).label : nodes.get(other).label;
        const li = el('li');
        const b = el('button', 'sp-go', (l.a === id ? 'to ' : 'from ') + name);
        b.type = 'button';
        b.addEventListener('click', () => select(other));
        li.append(b);
        ul.append(li);
      }
      info.append(ul);
    }
    if (isGroup) {
      const b = el('button', 'sp-btn', 'Open group');
      b.type = 'button';
      b.addEventListener('click', () => openGroup(id.slice(2)));
      info.append(b);
    } else if (expanded.has(d.group)) {
      const b = el('button', 'sp-btn', 'Simplify group');
      b.type = 'button';
      b.addEventListener('click', () => closeGroup(d.group));
      info.append(b);
    }
    info.hidden = false;
  }

  /* ---------- cámara ---------- */
  let fly = null;
  function flyTo(target, dist = 14) {
    const dir = camera.position.clone().sub(controls.target).normalize();
    fly = {
      fromT: controls.target.clone(), toT: target.clone(),
      fromP: camera.position.clone(), toP: target.clone().add(dir.multiplyScalar(dist)),
      start: performance.now(), dur: reduced ? 1 : 700,
    };
  }

  function select(id) {
    selected = id;
    applyFocus();
    showInfo(id);
    const u = units.get(id);
    if (u) flyTo(u.position, id.startsWith('g:') ? 16 : 11);
  }
  function openGroup(gid) {
    expanded.add(gid);
    build();
    select(bp.nodes.find((n) => n.group === gid).id);
    flyTo(groupPos.get(gid), 15);
  }
  function closeGroup(gid) {
    expanded.delete(gid);
    build();
    select('g:' + gid);
  }

  /* ---------- puntero ---------- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  const pick = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(pickables)[0];
    return hit ? hit.object.userData.unit.userData.id : null;
  };
  renderer.domElement.addEventListener('pointermove', (e) => {
    const id = pick(e);
    if (id !== hovered) {
      hovered = id;
      renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      applyFocus();
    }
  });
  let downAt = null;
  renderer.domElement.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
    const id = pick(e);
    if (!id) { selected = null; showInfo(null); applyFocus(); return; }
    if (id.startsWith('g:') && selected === id) openGroup(id.slice(2));
    else select(id);
  });

  btnOverview.addEventListener('click', () => {
    expanded.clear(); build(); selected = null; showInfo(null); flyTo(new THREE.Vector3(), 30);
  });
  btnDetail.addEventListener('click', () => {
    bp.groups.forEach((g) => expanded.add(g.id)); build(); selected = null; showInfo(null); flyTo(new THREE.Vector3(), 34);
  });

  /* ---------- realidad virtual, si el equipo la tiene ---------- */
  if (navigator.xr) {
    navigator.xr.isSessionSupported('immersive-vr').then(async (ok) => {
      if (!ok) return;
      const { VRButton } = await import('three/examples/jsm/webxr/VRButton.js');
      const vr = VRButton.createButton(renderer);
      vr.classList.add('sp-vr');
      vr.removeAttribute('style');
      tools.prepend(vr);
    }).catch(() => {});
  }

  /* ---------- tamaño y ciclo ---------- */
  const size = () => {
    const w = root.clientWidth;
    const h = root.clientHeight;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', size);
  size();
  build();

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    const now = performance.now();
    for (const u of units.values()) {
      const k = Math.min(1, (now - u.userData.born) / 450);
      u.scale.setScalar(reduced ? 1 : 0.01 + 0.99 * (1 - Math.pow(1 - k, 3)));
    }
    for (const l of links) {
      for (const p of l.packets) {
        p.userData.t = (p.userData.t + dt * 0.35) % 1;
        p.position.copy(l.curve.getPoint(p.userData.t));
      }
    }
    if (fly) {
      const k = Math.min(1, (now - fly.start) / fly.dur);
      const e = 1 - Math.pow(1 - k, 3);
      controls.target.lerpVectors(fly.fromT, fly.toT, e);
      camera.position.lerpVectors(fly.fromP, fly.toP, e);
      if (k === 1) fly = null;
    }
    controls.update();
    if (renderer.xr.isPresenting) renderer.render(scene, camera);
    else composer.render();
    labels.render(scene, camera);
  });

  /* ---------- salida ---------- */
  const exit = () => {
    renderer.setAnimationLoop(null);
    window.removeEventListener('resize', size);
    window.removeEventListener('keydown', onKey, true);
    controls.dispose();
    scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    composer.dispose?.();
    renderer.dispose();
    root.classList.add('leaving');
    setTimeout(() => { root.remove(); onExit?.(); }, reduced ? 0 : 350);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exit(); }
  };
  window.addEventListener('keydown', onKey, true);
  btnExit.addEventListener('click', exit);

  flyTo(new THREE.Vector3(), 30);
  btnExit.focus();
}
