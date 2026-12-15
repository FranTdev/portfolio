// WebSocketServer: un nodo central y clientes alrededor. Los paquetes viajan como luz
// por los cables, con los op codes reales de Protocol/OpCodes.cs. Los clientes se
// conectan (100 AuthRequest -> 101 AuthResponse -> 200 UserJoined a los demás) y se van
// (201 UserLeft). Las posiciones (300) se reenvían a todos menos al que las manda.

const OPS = {
  100: ['AuthRequest', '#ffffff'],
  101: ['AuthResponse', '#ffffff'],
  200: ['UserJoined', '#7dffb0'],
  201: ['UserLeft', '#ff6b6b'],
  202: ['UserListSync', '#7dffb0'],
  300: ['PositionUpdate', '#4fc3ff'],
  400: ['ChatSendMessage', '#ffd84f'],
  401: ['ChatBroadcast', '#ffd84f'],
  402: ['ChatHistory', '#ffd84f'],
};
const NAMES = ['ana', 'leo', 'mia', 'teo', 'sol', 'ivan', 'luz', 'nico', 'eva', 'max'];
const SLOTS = 10;

export default {
  palette: { bg: '#020814', fg: '#4fc3ff', accent: '#7dffb0', tint: '#9fd8ff' },
  camera: { pos: [0, 15, 21], target: [0, 1, 0] },

  setup({ THREE, scene, camera, controls, screen, text, small, reduced, idle, setStatus }) {
    scene.fog = new THREE.FogExp2('#020814', 0.025);

    // servidor: icosaedro de alambre con núcleo
    const server = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 1), new THREE.MeshBasicMaterial({ color: '#4fc3ff', wireframe: true }));
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: '#bfe9ff' }));
    server.add(shell, core);
    scene.add(server);
    const sLabel = text('server :8080', { size: 0.7, color: '#bfe9ff', px: 44 });
    sLabel.position.set(0, 2.8, 0);
    scene.add(sLabel);

    // base de datos SQLite bajo el servidor
    const db = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.9, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#2f7fb0', wireframe: true }));
    db.position.set(0, -3.4, 0);
    scene.add(db);
    const dbLabel = text('SQLite (WAL)', { size: 0.55, color: '#6fb6e0', px: 40 });
    dbLabel.position.set(0, -4.6, 0);
    scene.add(dbLabel);
    const dbLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1.6, 0), new THREE.Vector3(0, -2.9, 0)]),
      new THREE.LineBasicMaterial({ color: '#2f7fb0' })
    );
    scene.add(dbLine);

    // anillo de puestos para clientes
    const ring = new THREE.Mesh(new THREE.RingGeometry(7.9, 8.05, 96), new THREE.MeshBasicMaterial({ color: '#123a5a', side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);

    const slots = Array.from({ length: SLOTS }, (_, i) => {
      const a = (i / SLOTS) * Math.PI * 2;
      const pos = new THREE.Vector3(Math.cos(a) * 8, 0, Math.sin(a) * 8);
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: '#4fc3ff' }));
      node.position.copy(pos);
      node.visible = false;
      scene.add(node);
      const wire = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([pos, new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: '#4fc3ff', transparent: true, opacity: 0.35 })
      );
      wire.visible = false;
      scene.add(wire);
      return { pos, node, wire, user: null, label: null };
    });

    // traza de paquetes, como un sniffer
    const trace = screen({ w: 8, h: 4.4, res: 240 });
    trace.mesh.position.set(0, 4.5, -11);
    scene.add(trace.mesh);
    const log = [];
    const push = (dir, op, who) => {
      log.push([`${dir} ${String(op).padEnd(4)}${OPS[op][0].padEnd(16)}${who}`, OPS[op][1]]);
      if (log.length > 9) log.shift();
    };
    const drawTrace = () => {
      const { g, canvas: c } = trace;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(2,12,26,0.9)';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#2f7fb0';
      g.strokeRect(2, 2, c.width - 4, c.height - 4);
      g.font = trace.font(24);
      g.fillStyle = '#6fb6e0';
      g.fillText('dir op  name            player', 14, 26);
      log.forEach(([s, col], i) => { g.fillStyle = col; g.fillText(s, 14, 52 + i * 21); });
      trace.refresh();
    };

    // paquetes en vuelo
    const pool = [];
    const pGeo = new THREE.SphereGeometry(0.16, 8, 8);
    const send = (from, to, op, delay = 0) => {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: OPS[op][1] }));
      m.visible = false;
      scene.add(m);
      pool.push({ m, from: from.clone(), to: to.clone(), k: -delay });
    };
    const CENTER = new THREE.Vector3();
    const online = () => slots.filter((s) => s.user);

    const join = (slot) => {
      const taken = new Set(online().map((s) => s.user));
      const names = NAMES.filter((n) => !taken.has(n));
      slot.user = names[Math.floor(Math.random() * names.length)];
      slot.node.visible = slot.wire.visible = true;
      slot.label = text(slot.user, { size: 0.5, color: '#bfe9ff', px: 40 });
      slot.label.position.copy(slot.pos).add(new THREE.Vector3(0, 1, 0));
      scene.add(slot.label);
      send(slot.pos, CENTER, 100);
      send(CENTER, slot.pos, 101, 0.6);
      send(CENTER, slot.pos, 202, 0.9);
      send(CENTER, slot.pos, 402, 1.1);
      push('<-', 100, slot.user);
      push('->', 101, slot.user);
      for (const o of online()) if (o !== slot) send(CENTER, o.pos, 200, 0.7);
      push('=>', 200, slot.user);
    };
    const leave = (slot) => {
      push('=>', 201, slot.user);
      for (const o of online()) if (o !== slot) send(CENTER, o.pos, 201, 0.2);
      slot.user = null;
      slot.node.visible = slot.wire.visible = false;
      scene.remove(slot.label);
      slot.label.material.map.dispose();
      slot.label.material.dispose();
    };

    let tick = 0;
    const events = () => {
      const on = online();
      const free = slots.filter((s) => !s.user);
      const r = Math.random();
      if ((on.length < 4 || r < 0.12) && free.length) join(free[Math.floor(Math.random() * free.length)]);
      else if (r < 0.2 && on.length > 3) leave(on[Math.floor(Math.random() * on.length)]);
      else if (r < 0.35 && on.length) {
        const s = on[Math.floor(Math.random() * on.length)];
        send(s.pos, CENTER, 400);
        for (const o of on) send(CENTER, o.pos, 401, 0.6);
        push('<-', 400, s.user);
        push('=>', 401, s.user);
      } else if (on.length) {
        const s = on[Math.floor(Math.random() * on.length)];
        send(s.pos, CENTER, 300);
        for (const o of on) if (o !== s) send(CENTER, o.pos, 300, 0.6);
        push('<-', 300, s.user);
      }
      drawTrace();
    };

    setStatus('Demo: simulated players. Op codes and message flow match the server code.');
    drawTrace();

    return {
      update(dt, t) {
        tick -= dt;
        if (tick <= 0) { events(); tick = small ? 0.9 : 0.6; }
        for (let i = pool.length - 1; i >= 0; i--) {
          const p = pool[i];
          p.k += dt * 1.4;
          p.m.visible = p.k > 0;
          if (p.k > 0) p.m.position.lerpVectors(p.from, p.to, Math.min(1, p.k));
          if (p.k >= 1) { scene.remove(p.m); p.m.material.dispose(); pool.splice(i, 1); }
        }
        shell.rotation.y = t * 0.3;
        shell.rotation.x = t * 0.17;
        for (const s of slots) if (s.user) s.node.rotation.y = t * 1.5;
        if (!reduced && idle()) {
          const a = t * 0.08;
          camera.position.lerp(new THREE.Vector3(Math.sin(a) * 22, 14, Math.cos(a) * 22), 0.01);
          controls.target.lerp(new THREE.Vector3(0, 1, 0), 0.02);
        }
      },
    };
  },
};
