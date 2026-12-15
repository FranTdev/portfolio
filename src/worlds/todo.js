// todo-api-fastapi: una sala de correo. Cada petición llega como un sobre por la cinta,
// la mesa de FastAPI la sella con el código de estado y vuelve por la cinta de arriba.
// La secuencia usa las rutas, los cuerpos y los códigos reales del repo (incluido el 422
// de un PATCH con titulo null). Es una repetición escrita a mano, no llama a la API.

const SEQ = [
  { req: 'POST /api/v1/tareas/', body: '{"titulo": "Buy milk"}', status: 201, res: '{"id": 1, "titulo": "Buy milk", "completada": false}' },
  { req: 'GET /api/v1/tareas/', status: 200, res: '[{"id": 1, "titulo": "Buy milk", ...}]' },
  { req: 'PATCH /api/v1/tareas/1', body: '{"completada": true}', status: 200, res: '{"id": 1, "completada": true, ...}' },
  { req: 'PATCH /api/v1/tareas/1', body: '{"titulo": null}', status: 422, res: '{"detail": [... "cannot be null" ...]}' },
  { req: 'GET /api/v1/tareas/99999', status: 404, res: '{"detail": "Tarea no encontrada"}' },
  { req: 'DELETE /api/v1/tareas/1', status: 204, res: '(no body)' },
  { req: 'GET /api/v1/tareas/1', status: 404, res: '{"detail": "Tarea no encontrada"}' },
];
const STAMP = { 200: '#7be37b', 201: '#4fe0a8', 204: '#9fe8ff', 404: '#ffb84d', 422: '#ff5f5f' };

export default {
  palette: { bg: '#04110e', fg: '#9de8c4', accent: '#ffb84d', tint: '#c8f0dc' },
  camera: { pos: [2, 9, 16], target: [0, 1.5, 0] },

  setup({ THREE, scene, camera, controls, screen, text, reduced, idle, setStatus }) {
    scene.add(new THREE.HemisphereLight('#dff7ea', '#0d3328', 2.2));
    const lamp = new THREE.SpotLight('#fff1cc', 60, 30, 0.6, 0.5);
    lamp.position.set(3, 10, 4);
    scene.add(lamp);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ color: '#082019' }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // dos cintas: ida (abajo) y vuelta (arriba)
    const beltMat = new THREE.MeshStandardMaterial({ color: '#1d3a31', roughness: 0.9 });
    const rollerMat = new THREE.MeshStandardMaterial({ color: '#5b7a70', metalness: 0.7, roughness: 0.4 });
    const belts = [0.8, 2.6].map((y) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 1.4), beltMat);
      b.position.set(-3, y, 0);
      scene.add(b);
      const rollers = [];
      for (let i = 0; i < 16; i++) {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 8), rollerMat);
        r.rotation.x = Math.PI / 2;
        r.position.set(-10.5 + i, y - 0.18, 0);
        scene.add(r);
        rollers.push(r);
      }
      return rollers;
    });

    // la mesa de FastAPI con el sello, y el archivador de SQLite
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 2.4), new THREE.MeshStandardMaterial({ color: '#3d2a1a' }));
    desk.position.set(6.6, 0.8, 0);
    scene.add(desk);
    const stamp = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.9, 12), new THREE.MeshStandardMaterial({ color: '#c9b07a' }));
    handle.position.y = 0.6;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.6), new THREE.MeshStandardMaterial({ color: '#552222' }));
    stamp.add(handle, head);
    stamp.position.set(6.6, 3.4, 0);
    scene.add(stamp);
    const fastapi = text('FastAPI', { size: 0.8, color: '#9de8c4', px: 52 });
    fastapi.position.set(6.6, 4.9, 0);
    scene.add(fastapi);

    const cabinet = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.6), new THREE.MeshStandardMaterial({ color: '#4a5e57', metalness: 0.5, roughness: 0.5 }));
      d.position.y = 0.45 + i * 0.95;
      cabinet.add(d);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.08), rollerMat);
      knob.position.set(0, 0.5 + i * 0.95, 0.82);
      cabinet.add(knob);
    }
    cabinet.position.set(10.2, 0, -0.5);
    scene.add(cabinet);
    const dbl = text('todo_db.sqlite', { size: 0.5, color: '#9de8c4', px: 40 });
    dbl.position.set(10.2, 3.4, -0.5);
    scene.add(dbl);

    const client = text('curl', { size: 0.8, color: '#ffb84d', px: 52 });
    client.position.set(-12, 2.2, 0);
    scene.add(client);

    // consola con la repetición tipo curl
    const term = screen({ w: 9, h: 3.6, res: 240 });
    term.mesh.position.set(-2, 6.6, -3.5);
    scene.add(term.mesh);
    const drawTerm = (s, stamped) => {
      const { g, canvas: c } = term;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(3,16,12,0.92)';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#2f6b55';
      g.strokeRect(2, 2, c.width - 4, c.height - 4);
      g.font = term.font(28);
      g.fillStyle = '#ffb84d';
      g.fillText(`$ ${s.req}`, 14, 34);
      g.fillStyle = '#9de8c4';
      if (s.body) g.fillText(`  -d '${s.body}'`, 14, 66);
      if (stamped) {
        g.fillStyle = STAMP[s.status];
        g.fillText(`HTTP ${s.status}`, 14, 120);
        g.fillStyle = '#c8f0dc';
        g.fillText(s.res, 14, 152);
      } else {
        g.fillStyle = '#5c8a78';
        g.fillText('...', 14, 120);
      }
      term.refresh();
    };

    // sobres
    const envGeo = new THREE.BoxGeometry(1.3, 0.12, 0.9);
    const make = (s) => {
      const g = new THREE.Group();
      const env = new THREE.Mesh(envGeo, new THREE.MeshStandardMaterial({ color: '#efe6cf' }));
      g.add(env);
      const label = text(s.req.split(' ')[0], { size: 0.32, color: '#3d2a1a', px: 40 });
      label.position.set(0, 0.35, 0);
      g.add(label);
      g.position.set(-11, 1.0, 0);
      scene.add(g);
      return { g, env, s, phase: 'in', stampT: 0 };
    };

    let current = null;
    let i = 0;
    let gap = 0.5;

    setStatus('Demo: a replay of real routes and status codes from the repo.');

    return {
      update(dt, t) {
        belts.forEach((rs) => rs.forEach((r) => (r.rotation.y += dt * 4)));
        if (!current) {
          gap -= dt;
          if (gap <= 0) { current = make(SEQ[i++ % SEQ.length]); drawTerm(current.s, false); }
        } else {
          const c = current;
          const p = c.g.position;
          if (c.phase === 'in') {
            p.x += dt * 4.5;
            if (p.x >= 6.6) { p.set(6.6, 1.65, 0); c.phase = 'stamp'; }
          } else if (c.phase === 'stamp') {
            c.stampT += dt;
            stamp.position.y = 3.4 - Math.sin(Math.min(1, c.stampT / 0.5) * Math.PI) * 1.5;
            if (c.stampT > 0.25 && !c.stamped) {
              c.stamped = true;
              const seal = text(String(c.s.status), { size: 0.5, color: STAMP[c.s.status], px: 52, weight: 700 });
              seal.position.set(0.2, 0.2, 0.2);
              c.g.add(seal);
              drawTerm(c.s, true);
            }
            if (c.stampT > 0.9) { c.phase = 'up'; }
          } else if (c.phase === 'up') {
            p.y += dt * 3;
            if (p.y >= 2.85) { p.y = 2.85; c.phase = 'out'; }
          } else {
            p.x -= dt * 5;
            if (p.x < -11) {
              c.g.traverse((o) => { o.material?.map?.dispose(); o.material?.dispose?.(); });
              scene.remove(c.g);
              current = null;
              gap = 1.2;
            }
          }
        }
        if (!reduced && idle()) {
          camera.position.lerp(new THREE.Vector3(Math.sin(t * 0.07) * 8 + 2, 9, 16), 0.01);
          controls.target.lerp(new THREE.Vector3(0, 1.5, 0), 0.02);
        }
      },
    };
  },
};
