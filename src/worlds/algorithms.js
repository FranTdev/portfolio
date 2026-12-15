// Algorithms: cuatro pistas de columnas que se ordenan solas, una operación por tick.
// Los cuatro algoritmos siguen el código del repo (QuickSort con partición de Lomuto y
// pivote central, HeapSort con montículo máximo, MergeSort de arriba abajo, BubbleSort
// con salida temprana) sobre los mismos números.

const N = 36;

function* bubble(a) {
  for (let i = 0; i < a.length - 1; i++) {
    let swapped = false;
    for (let j = 0; j < a.length - 1 - i; j++) {
      yield { cmp: [j, j + 1] };
      if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; swapped = true; yield { set: [j, j + 1] }; }
    }
    if (!swapped) break;
  }
}

function* quick(a) {
  const stack = [[0, a.length - 1]];
  while (stack.length) {
    let [lo, hi] = stack.pop();
    if (lo >= hi) continue;
    const mid = lo + ((hi - lo) >> 1);
    [a[mid], a[hi]] = [a[hi], a[mid]];
    yield { set: [mid, hi] };
    const pivot = a[hi];
    let i = lo - 1;
    for (let j = lo; j < hi; j++) {
      yield { cmp: [j, hi] };
      if (a[j] <= pivot) { i++; [a[i], a[j]] = [a[j], a[i]]; yield { set: [i, j] }; }
    }
    [a[i + 1], a[hi]] = [a[hi], a[i + 1]];
    yield { set: [i + 1, hi], done: i + 1 };
    stack.push([lo, i], [i + 2, hi]);
  }
}

function* heap(a) {
  const n = a.length;
  function* sift(size, root) {
    while (true) {
      let big = root;
      const l = 2 * root + 1;
      const r = l + 1;
      if (l < size) { yield { cmp: [l, big] }; if (a[l] > a[big]) big = l; }
      if (r < size) { yield { cmp: [r, big] }; if (a[r] > a[big]) big = r; }
      if (big === root) return;
      [a[root], a[big]] = [a[big], a[root]];
      yield { set: [root, big] };
      root = big;
    }
  }
  for (let i = (n >> 1) - 1; i >= 0; i--) yield* sift(n, i);
  for (let i = n - 1; i > 0; i--) {
    [a[0], a[i]] = [a[i], a[0]];
    yield { set: [0, i], done: i };
    yield* sift(i, 0);
  }
}

function* merge(a) {
  function* sort(lo, hi) {
    if (hi - lo < 1) return;
    const mid = (lo + hi) >> 1;
    yield* sort(lo, mid);
    yield* sort(mid + 1, hi);
    const left = a.slice(lo, mid + 1);
    const right = a.slice(mid + 1, hi + 1);
    let i = 0, j = 0, k = lo;
    while (i < left.length && j < right.length) {
      yield { cmp: [lo + i, mid + 1 + j] };
      a[k] = left[i] <= right[j] ? left[i++] : right[j++];
      yield { set: [k++] };
    }
    while (i < left.length) { a[k] = left[i++]; yield { set: [k++] }; }
    while (j < right.length) { a[k] = right[j++]; yield { set: [k++] }; }
  }
  yield* sort(0, a.length - 1);
}

const LANES = [
  { name: 'QuickSort', gen: quick, color: '#ffb347' },
  { name: 'HeapSort', gen: heap, color: '#ff7a3d' },
  { name: 'MergeSort', gen: merge, color: '#ffd36e' },
  { name: 'BubbleSort', gen: bubble, color: '#d9663a' },
];

export default {
  palette: { bg: '#0d0703', fg: '#ffb347', accent: '#ff7a3d', tint: '#ffcc88', bloom: [0.45, 0.55] },
  camera: { pos: [-14, 13, 30], target: [0, 3, 0] },

  setup({ THREE, scene, camera, controls, text, screen, small, reduced, idle, setStatus }) {
    scene.fog = new THREE.Fog('#0d0703', 30, 75);
    scene.add(new THREE.HemisphereLight('#ffcc88', '#1a0d05', 1.4));
    const sun = new THREE.DirectionalLight('#ffd9a0', 1.6);
    sun.position.set(-10, 20, 8);
    scene.add(sun);

    // suelo de tablero
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: '#140a04', roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const grid = new THREE.GridHelper(120, 120, '#4a2a10', '#2a1608');
    grid.position.y = 0.01;
    scene.add(grid);

    const values = Array.from({ length: N }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    const geo = new THREE.BoxGeometry(0.5, 1, 0.5);
    geo.translate(0, 0.5, 0);
    const span = N * 0.62;

    const lanes = LANES.map((def, li) => {
      const z = (li - 1.5) * 6;
      const arr = values.slice();
      const mat = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.25, roughness: 0.5 });
      const hot = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff2d0', emissiveIntensity: 0.5 });
      const bars = arr.map((v, i) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(i * 0.62 - span / 2, 0, z);
        m.scale.y = v * 0.22;
        scene.add(m);
        return m;
      });
      const label = text(def.name, { size: 0.9, color: def.color, px: 56 });
      label.position.set(-span / 2 - 3.2, 1.2, z);
      scene.add(label);
      return { def, arr, bars, mat, hot, it: def.gen(arr), ops: 0, done: false, lit: [] };
    });

    // marcador de operaciones
    const board = screen({ w: 9, h: 4.2, res: 220 });
    board.mesh.position.set(0, 7.5, -12);
    scene.add(board.mesh);

    const drawBoard = () => {
      const { g, canvas: c } = board;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(20,10,4,0.85)';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#ffb347';
      g.strokeRect(2, 2, c.width - 4, c.height - 4);
      g.font = board.font(30);
      g.fillStyle = '#ffd36e';
      g.fillText(`Same ${N} numbers. Steps so far:`, 16, 34);
      lanes.forEach((l, i) => {
        g.fillStyle = l.def.color;
        g.fillText(`${l.def.name.padEnd(11)} ${String(l.ops).padStart(5)}${l.done ? '  sorted' : ''}`, 16, 76 + i * 34);
      });
      board.refresh();
    };

    let acc = 0;
    let restartAt = 0;
    let camT = 0;
    const STEP = small ? 0.03 : 0.02;

    const reset = () => {
      const fresh = Array.from({ length: N }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
      for (const l of lanes) {
        l.arr.splice(0, N, ...fresh);
        l.it = l.def.gen(l.arr);
        l.ops = 0;
        l.done = false;
        l.bars.forEach((b, i) => (b.scale.y = l.arr[i] * 0.22));
      }
    };

    drawBoard();
    setStatus('Demo: every lane gets one compare or swap per tick.');

    return {
      update(dt, t) {
        acc += dt;
        let changed = false;
        while (acc > STEP) {
          acc -= STEP;
          for (const l of lanes) {
            if (l.done) continue;
            l.lit.forEach((b) => (b.material = l.mat));
            l.lit = [];
            const r = l.it.next();
            if (r.done) { l.done = true; changed = true; continue; }
            l.ops++;
            const step = r.value;
            for (const i of step.cmp || step.set || []) {
              l.bars[i].material = l.hot;
              l.lit.push(l.bars[i]);
            }
            if (step.set) for (const i of step.set) l.bars[i].scale.y = l.arr[i] * 0.22;
            changed = true;
          }
        }
        if (changed && Math.floor(t * 10) % 2 === 0) drawBoard();
        if (lanes.every((l) => l.done)) {
          if (!restartAt) { restartAt = t + 4; drawBoard(); }
          else if (t > restartAt) { restartAt = 0; reset(); }
        }
        // sin interacción, la cámara recorre las pistas despacio
        if (!reduced && idle()) {
          camT += dt * 0.05;
          const x = Math.sin(camT) * 18;
          camera.position.lerp(new THREE.Vector3(x, 11 + Math.sin(camT * 0.7) * 3, 26), 0.02);
          controls.target.lerp(new THREE.Vector3(x * 0.4, 3, -2), 0.02);
        }
      },
    };
  },
};
