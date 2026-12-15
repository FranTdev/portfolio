// Unity2DBackend: una sala 2D vista en 3D. Los jugadores son bloques de píxel que caminan
// por el Lobby; cada paso que supera el umbral de PlayerController envía SendMovement y el
// hub lo reenvía a los demás (OnPlayerMoved). El chat de proximidad solo llega a quien está
// a menos de 10 unidades, como en ChatUIManager. Otras salas son plataformas (JoinRoom).

const PLAYERS = 6;
const PROXIMITY = 10;
const COLORS = ['#ff5fa2', '#ffd23f', '#5fd3ff', '#9bff5f', '#c88bff', '#ff9a4d'];
const LINES = ['hola!', 'gg', 'vamos al norte', 'alguien aquí?', 'nice', 'brb'];

export default {
  palette: { bg: '#12061a', fg: '#ff5fa2', accent: '#ffd23f', tint: '#ffb0d8' },
  camera: { pos: [0, 22, 24], target: [0, 0, 0] },

  setup({ THREE, scene, camera, controls, text, reduced, idle, setStatus }) {
    scene.add(new THREE.HemisphereLight('#ffd6ec', '#200a2a', 1.6));
    const key = new THREE.DirectionalLight('#ffffff', 1.4);
    key.position.set(6, 20, 10);
    scene.add(key);

    // el Lobby: un suelo de baldosas como un tilemap 2D
    const tiles = new THREE.Group();
    const tGeo = new THREE.BoxGeometry(0.96, 0.3, 0.96);
    const tA = new THREE.MeshStandardMaterial({ color: '#3a1846' });
    const tB = new THREE.MeshStandardMaterial({ color: '#2c1236' });
    for (let x = -12; x < 12; x++) {
      for (let z = -8; z < 8; z++) {
        const m = new THREE.Mesh(tGeo, (x + z) & 1 ? tA : tB);
        m.position.set(x + 0.5, -0.15, z + 0.5);
        tiles.add(m);
      }
    }
    scene.add(tiles);
    const lobby = text('Lobby', { size: 1.2, color: '#ff5fa2', px: 64 });
    lobby.position.set(-10, 2, -9);
    scene.add(lobby);

    // otras salas flotando: JoinRoom / LeaveRoom
    const rooms = [
      { name: 'north', pos: new THREE.Vector3(-8, 6, -18) },
      { name: 'arena', pos: new THREE.Vector3(10, 8, -16) },
    ].map((r) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 0.6, 6), new THREE.MeshStandardMaterial({ color: '#4a1f5c', emissive: '#2a0f36' }));
      p.position.copy(r.pos);
      scene.add(p);
      const l = text(r.name, { size: 0.8, color: '#ffd23f', px: 48 });
      l.position.copy(r.pos).add(new THREE.Vector3(0, 1.6, 0));
      scene.add(l);
      return { ...r, mesh: p };
    });

    // jugadores: un cuerpo de bloque con "cara" de píxel
    const body = new THREE.BoxGeometry(0.8, 1.2, 0.8);
    body.translate(0, 0.6, 0);
    const players = Array.from({ length: PLAYERS }, (_, i) => {
      const mesh = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color: COLORS[i], emissive: COLORS[i], emissiveIntensity: 0.3 }));
      mesh.position.set((Math.random() - 0.5) * 18, 0, (Math.random() - 0.5) * 12);
      scene.add(mesh);
      return { mesh, goal: mesh.position.clone(), lastSent: mesh.position.clone(), room: null, bubble: null, bubbleT: 0 };
    });
    const me = players[0];
    const meTag = text('you', { size: 0.6, color: '#ffffff', px: 44 });
    scene.add(meTag);

    // radio del chat de proximidad alrededor del jugador local
    const radius = new THREE.Mesh(
      new THREE.RingGeometry(PROXIMITY - 0.08, PROXIMITY, 96),
      new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    radius.rotation.x = -Math.PI / 2;
    radius.position.y = 0.05;
    scene.add(radius);

    // pulsos de red: un anillo que sube cuando un jugador envía su posición
    const pulses = [];
    const pulseGeo = new THREE.RingGeometry(0.5, 0.62, 24);
    const pulse = (pos, color) => {
      const m = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.position.copy(pos).setY(0.1);
      scene.add(m);
      pulses.push(m);
    };

    const say = (p) => {
      if (p.bubble) { scene.remove(p.bubble); p.bubble.material.map.dispose(); p.bubble.material.dispose(); }
      const dist = p.mesh.position.distanceTo(me.mesh.position);
      const heard = p === me || dist <= PROXIMITY;
      p.bubble = text(LINES[Math.floor(Math.random() * LINES.length)], {
        size: 0.9, px: 44, color: heard ? '#12061a' : '#7a5a86', bg: heard ? 'rgba(255,240,250,0.95)' : 'rgba(60,30,70,0.8)',
      });
      p.bubbleT = 3;
      scene.add(p.bubble);
      setStatus(heard ? 'Chat inside 10 units: you see it.' : `Chat from ${dist.toFixed(0)} units away: your client hides it.`);
    };

    let chatT = 2;
    let roomT = 6;
    setStatus('Demo: simulated players on the real hub events.');

    return {
      update(dt, t) {
        for (const p of players) {
          const pos = p.mesh.position;
          if (pos.distanceTo(p.goal) < 0.2) {
            p.goal = p.room
              ? p.room.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.3, (Math.random() - 0.5) * 3))
              : new THREE.Vector3((Math.random() - 0.5) * 22, 0, (Math.random() - 0.5) * 14);
          }
          const step = p.goal.clone().sub(pos);
          const len = step.length();
          if (len > 0) pos.addScaledVector(step.divideScalar(len), Math.min(len, dt * (p.room ? 4 : 2.2)));
          p.mesh.rotation.y = Math.atan2(step.x, step.z);
          // PlayerController solo envía si se movió más que un umbral
          if (pos.distanceTo(p.lastSent) > 1.5) {
            p.lastSent.copy(pos);
            pulse(pos, p.mesh.material.color);
          }
          if (p.bubble) {
            p.bubble.position.copy(pos).add(new THREE.Vector3(0, 2.1, 0));
            p.bubbleT -= dt;
            if (p.bubbleT <= 0) { scene.remove(p.bubble); p.bubble.material.map.dispose(); p.bubble.material.dispose(); p.bubble = null; }
          }
        }
        meTag.position.copy(me.mesh.position).add(new THREE.Vector3(0, 1.8, 0));
        radius.position.x = me.mesh.position.x;
        radius.position.z = me.mesh.position.z;
        radius.position.y = me.mesh.position.y + 0.05;

        for (let i = pulses.length - 1; i >= 0; i--) {
          const m = pulses[i];
          m.scale.multiplyScalar(1 + dt * 2.5);
          m.material.opacity -= dt * 1.4;
          if (m.material.opacity <= 0) { scene.remove(m); m.material.dispose(); pulses.splice(i, 1); }
        }

        chatT -= dt;
        if (chatT <= 0) { say(players[1 + Math.floor(Math.random() * (PLAYERS - 1))]); chatT = 3.2; }
        roomT -= dt;
        if (roomT <= 0) {
          const p = players[1 + Math.floor(Math.random() * (PLAYERS - 1))];
          p.room = p.room ? null : rooms[Math.floor(Math.random() * rooms.length)];
          p.goal = p.room ? p.room.pos.clone().setY(p.room.pos.y + 0.3) : new THREE.Vector3(0, 0, 0);
          setStatus(p.room ? `A player calls JoinRoom("${p.room.name}").` : 'A player calls LeaveRoom and walks back.');
          roomT = 7;
        }
        rooms.forEach((r, i) => (r.mesh.position.y = r.pos.y + Math.sin(t + i) * 0.2));

        if (!reduced && idle()) {
          const a = t * 0.05;
          camera.position.lerp(new THREE.Vector3(Math.sin(a) * 26, 20, Math.cos(a) * 26), 0.01);
          controls.target.lerp(new THREE.Vector3(0, 0, -3), 0.02);
        }
      },
    };
  },
};
