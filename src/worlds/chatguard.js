// chatguard-ml: los mensajes flotan como placas. Los que el servicio marcaría
// se vuelven rojos y caen a la zona de cuarentena; los limpios siguen hacia el chat.
// Guion de demo: cada mensaje y su resultado salen de las pruebas del repo
// (service/src/api/routes.rs). No se llama al servicio.

const SCRIPT = [
  { text: 'te voy a matar en mid jaja', domain: 'gaming', action: 'allow', sev: 0 },
  { text: 'gg parce', domain: 'gaming', action: 'allow', sev: 0 },
  { text: 'v3nd0 cuentas baratas entra a bit.ly/xxx', domain: 'gaming', action: 'delete_and_mute', sev: 3, why: 'obfuscated text + suspicious link' },
  { text: 'que mas parce, ya hice la tarea', domain: 'education', action: 'warn', sev: 1, why: 'informal slang' },
  { text: '!play despacito', domain: 'gaming', action: 'allow', sev: 0, why: 'bot command' },
  { text: 'eres un idiota', domain: 'education', action: 'delete_message', sev: 2, why: 'insult, strict profile' },
];

const SEV = ['none', 'low', 'medium', 'high'];
const SEV_COLOR = ['#5ff2d0', '#ffd25e', '#ff8a4c', '#ff3b5c'];

export default {
  palette: { bg: '#07040d', fg: '#5ff2d0', accent: '#ff3b5c', tint: '#c9a8ff' },
  camera: { pos: [0, 4, 20], target: [0, 3, 0] },

  setup({ THREE, scene, camera, controls, screen, text, reduced, idle, setStatus }) {
    scene.fog = new THREE.FogExp2('#07040d', 0.03);

    // estrellas lejanas
    const starGeo = new THREE.BufferGeometry();
    const pts = new Float32Array(600 * 3);
    for (let i = 0; i < pts.length; i++) pts[i] = (Math.random() - 0.5) * 120;
    starGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#8a6cff', size: 0.12, transparent: true, opacity: 0.6 })));

    // cuarentena: una jaula de alambre abajo a la derecha
    const cage = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(7, 4, 5)),
      new THREE.LineBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: 0.8 })
    );
    cage.position.set(8, -3, -2);
    scene.add(cage);
    const qLabel = text('quarantine', { size: 0.8, color: '#ff3b5c', px: 52 });
    qLabel.position.set(8, -0.4, -2);
    scene.add(qLabel);

    // salida al chat: un aro por donde pasan los mensajes limpios
    const gate = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: '#5ff2d0' }));
    gate.position.set(-8, 7, -4);
    scene.add(gate);
    const gLabel = text('to the chat', { size: 0.7, color: '#5ff2d0', px: 48 });
    gLabel.position.set(-8, 9.8, -4);
    scene.add(gLabel);

    // medidor de severidad: un arco con aguja
    const gauge = new THREE.Group();
    gauge.position.set(0, 9, -6);
    scene.add(gauge);
    SEV.forEach((s, i) => {
      const seg = new THREE.Mesh(
        new THREE.TorusGeometry(2.4, 0.14, 6, 24, Math.PI / 4 - 0.05),
        new THREE.MeshBasicMaterial({ color: SEV_COLOR[i] })
      );
      seg.rotation.z = Math.PI - (i + 1) * (Math.PI / 4);
      gauge.add(seg);
    });
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.08), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    needle.geometry.translate(0, 1.1, 0);
    gauge.add(needle);
    const gTitle = text('severity', { size: 0.6, color: '#c9a8ff', px: 44 });
    gTitle.position.set(0, -0.6, 0);
    gauge.add(gTitle);

    // diagnóstico JSON del último mensaje
    const panel = screen({ w: 7, h: 3.2, res: 220 });
    panel.mesh.position.set(-7.5, -1.5, -3);
    panel.mesh.rotation.y = 0.35;
    scene.add(panel.mesh);
    const drawPanel = (m) => {
      const { g, canvas: c } = panel;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(12,6,24,0.9)';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#8a6cff';
      g.strokeRect(2, 2, c.width - 4, c.height - 4);
      g.font = panel.font(28);
      const lines = [
        ['POST /v1/analyze', '#c9a8ff'],
        [`domain: ${m.domain}`, '#a0a0c0'],
        [`flagged: ${m.sev > 0}`, m.sev ? SEV_COLOR[m.sev] : '#5ff2d0'],
        [`severity: ${SEV[m.sev]}`, SEV_COLOR[m.sev]],
        [`action: ${m.action}`, SEV_COLOR[m.sev]],
        [m.why ? `why: ${m.why}` : '', '#a0a0c0'],
      ];
      lines.forEach(([s, col], i) => { g.fillStyle = col; g.fillText(s, 16, 36 + i * 30); });
      panel.refresh();
    };

    const tiles = [];
    let next = 0;
    let timer = 1;
    let needleTarget = 0;

    const spawn = () => {
      const m = SCRIPT[next++ % SCRIPT.length];
      const s = text(m.text, { size: 0.75, color: '#e8fff8', px: 44, bg: 'rgba(40,30,70,0.9)' });
      s.position.set(-2 + Math.random() * 4, -6, 2);
      s.userData = { m, age: 0, judged: false };
      scene.add(s);
      tiles.push(s);
    };

    setStatus('Demo: scripted messages. Each result comes from the tests in the repo.');

    return {
      update(dt, t) {
        timer -= dt;
        if (timer <= 0) { spawn(); timer = 2.6; }

        for (let i = tiles.length - 1; i >= 0; i--) {
          const s = tiles[i];
          const u = s.userData;
          u.age += dt;
          if (!u.judged && s.position.y > 2.5) {
            u.judged = true;
            needleTarget = u.m.sev;
            drawPanel(u.m);
            if (u.m.sev) s.material.color.set(SEV_COLOR[u.m.sev]);
          }
          if (!u.judged) {
            s.position.y += dt * 3.2;
          } else {
            const target = u.m.sev ? new THREE.Vector3(8 + Math.sin(i) * 2, -3.5 + (i % 3) * 0.8, -2) : new THREE.Vector3(-8, 7, -4);
            s.position.lerp(target, dt * 0.9);
            if (!u.m.sev && s.position.distanceTo(target) < 0.6) s.material.opacity = Math.max(0, s.material.opacity - dt * 2);
          }
          if (u.age > 16 || s.material.opacity <= 0) {
            scene.remove(s);
            s.material.map?.dispose();
            s.material.dispose();
            tiles.splice(i, 1);
          }
        }

        const ang = Math.PI / 2 - (needleTarget + 0.5) * (Math.PI / 4);
        needle.rotation.z += (ang - needle.rotation.z) * Math.min(1, dt * 4);
        gate.rotation.z = t * 0.4;
        cage.rotation.y = Math.sin(t * 0.3) * 0.1;

        if (!reduced && idle()) {
          camera.position.x += (Math.sin(t * 0.15) * 6 - camera.position.x) * 0.01;
          controls.target.y += (3 - controls.target.y) * 0.02;
        }
      },
    };
  },
};
