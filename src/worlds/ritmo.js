// Ritmo: un teléfono flotando en un espacio que late. La pantalla pasa por tres capturas
// reales de la app (public/worlds/ritmo/, sacadas de herramientas/ del repo). Las esferas
// que orbitan usan los 10 colores de tema de la app (data/Modelos.kt).

const SHOTS = [
  ['worlds/ritmo/today.webp', 'Today: habits with a streak'],
  ['worlds/ritmo/focus.webp', 'Focus: a Pomodoro-style timer'],
  ['worlds/ritmo/achievements.webp', 'Achievements: levels and 18 badges'],
];
const THEME = ['#2E7D52', '#1F6F8B', '#5B4B9E', '#8E44AD', '#C0392B', '#C4651F', '#B08427', '#0F766E', '#9D174D', '#334155'];
const BEAT = 1.2; // segundos por pulso

export default {
  palette: { bg: '#06120c', fg: '#8fe0b4', accent: '#8fe0b4', tint: '#bff0d4', bloom: [0.35, 0.92] },
  camera: { pos: [0, 1.5, 12], target: [0, 0.5, 0] },

  async setup({ THREE, scene, camera, controls, image, reduced, small, idle, setStatus }) {
    const { RoundedBoxGeometry } = await import('three/examples/jsm/geometries/RoundedBoxGeometry.js');
    scene.add(new THREE.HemisphereLight('#e8fff0', '#03140a', 1.2));
    const rim = new THREE.DirectionalLight('#8fe0b4', 2);
    rim.position.set(-4, 3, -4);
    scene.add(rim);
    const front = new THREE.DirectionalLight('#ffffff', 1.2);
    front.position.set(2, 2, 6);
    scene.add(front);

    // el teléfono
    const phone = new THREE.Group();
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(3.3, 7, 0.35, 6, 0.35),
      new THREE.MeshStandardMaterial({ color: '#0e1f17', metalness: 0.6, roughness: 0.35 })
    );
    phone.add(body);
    const textures = SHOTS.map(([url]) => image(url));
    const display = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 6.67), new THREE.MeshBasicMaterial({ map: textures[0], color: '#d8d8d8' }));
    display.position.z = 0.18;
    phone.add(display);
    scene.add(phone);

    // anillos en el suelo que laten
    const rings = [];
    const ringGeo = new THREE.RingGeometry(0.96, 1, 96);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#2E7D52', transparent: true, opacity: 0, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = -4.2;
      scene.add(m);
      rings.push({ m, age: 1e9 });
    }

    // los 10 colores de tema, orbitando
    const orbs = THEME.map((c, i) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, small ? 12 : 20, small ? 8 : 14), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6 }));
      m.userData = { a: (i / THEME.length) * Math.PI * 2, r: 4.2 + (i % 2) * 0.8, y: -1.5 + (i % 3) * 1.2 };
      scene.add(m);
      return m;
    });

    let shot = 0;
    let shotT = 0;
    let beatT = 0;
    let nextRing = 0;
    setStatus(SHOTS[0][1]);

    return {
      update(dt, t) {
        shotT += dt;
        if (shotT > 4) {
          shotT = 0;
          shot = (shot + 1) % SHOTS.length;
          display.material.map = textures[shot];
          display.material.needsUpdate = true;
          setStatus(SHOTS[shot][1]);
        }
        beatT += dt;
        if (beatT > BEAT) {
          beatT -= BEAT;
          rings[nextRing].age = 0;
          nextRing = (nextRing + 1) % rings.length;
        }
        const pulse = Math.exp(-beatT * 5);
        for (const r of rings) {
          r.age += dt;
          const s = 1 + r.age * 5;
          r.m.scale.set(s, s, s);
          r.m.material.opacity = Math.max(0, 0.7 - r.age * 0.25);
        }
        phone.position.y = Math.sin(t * 0.8) * 0.25;
        phone.rotation.y = Math.sin(t * 0.3) * 0.35;
        phone.scale.setScalar(1 + pulse * 0.015);
        for (const o of orbs) {
          const u = o.userData;
          const a = u.a + t * 0.35;
          o.position.set(Math.cos(a) * u.r, u.y + Math.sin(t + u.a) * 0.3, Math.sin(a) * u.r);
          o.scale.setScalar(1 + pulse * 0.35);
        }
        if (!reduced && idle()) {
          camera.position.lerp(new THREE.Vector3(Math.sin(t * 0.12) * 3, 1.5, 12), 0.01);
          controls.target.lerp(new THREE.Vector3(0, 0.3, 0), 0.02);
        }
      },
    };
  },
};
