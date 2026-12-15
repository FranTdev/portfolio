// Visor 3D en fósforo: dibuja solo las aristas visibles de una pieza, como un CAD en vectorial.
// three.js se carga bajo demanda, la primera vez que se usa `view`.

function gearGeometry(THREE, { teeth = 18, outer = 1.0, root = 0.86, hole = 0.22, depth = 0.28 } = {}) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts = [
      [root, a],
      [outer, a + step * 0.18],
      [outer, a + step * 0.48],
      [root, a + step * 0.66],
    ];
    pts.forEach(([r, t], j) => {
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r;
      i === 0 && j === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y);
    });
  }
  shape.closePath();

  const circle = (cx, cy, r) => {
    const p = new THREE.Path();
    p.absarc(cx, cy, r, 0, Math.PI * 2, true);
    return p;
  };
  shape.holes.push(circle(0, 0, hole));
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * Math.PI * 2;
    shape.holes.push(circle(Math.cos(t) * 0.55, Math.sin(t) * 0.55, 0.13));
  }

  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 24 });
}

export async function mountViewer(container, spec) {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');

  let geo;
  if (spec.kind === 'gear') {
    geo = gearGeometry(THREE, spec);
  } else {
    const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js');
    geo = await new STLLoader().loadAsync(spec.url);
  }
  geo.center();
  geo.computeBoundingSphere();
  const s = 1.25 / geo.boundingSphere.radius;
  geo.scale(s, s, s);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0.6, 1.4, 4.2);

  // El relleno no pinta color: solo tapa las aristas traseras (líneas ocultas).
  const fill = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  );
  const mat = new THREE.LineBasicMaterial();
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), mat);
  edges.renderOrder = 1;
  const part = new THREE.Group();
  part.add(fill, edges);
  part.rotation.x = -0.5;
  scene.add(part);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 1.6;

  const size = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(container);
  size();

  let frame = 0;
  const tick = () => {
    if (!container.isConnected) {
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      geo.dispose();
      return;
    }
    if (frame++ % 30 === 0) mat.color.set(getComputedStyle(container).color);
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };
  tick();
}
