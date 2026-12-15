// TinyLM: una cámara con un chip de CPU (n_threads=2 en main.py, así que dos núcleos
// encendidos). Los tokens salen del chip uno a uno y forman la respuesta en el aire,
// como el stream SSE de POST /api/chat. Pregunta y respuesta están escritas a mano.

const QUESTION = 'What is quantization?';
const ANSWER =
  'Quantization stores the model weights with fewer bits. Q4_K_M uses around 4 to 5 bits per weight, ' +
  'so a 1.5B model fits in about 1 GB and runs on a normal CPU. It loses a little quality.';

export default {
  palette: { bg: '#0a0806', fg: '#ffe2a8', accent: '#ff9d2e', tint: '#ffd9a0' },
  camera: { pos: [0, 5, 15], target: [0, 4, 0] },

  setup({ THREE, scene, camera, controls, screen, text, reduced, idle, setStatus }) {
    scene.fog = new THREE.Fog('#0a0806', 18, 50);
    scene.add(new THREE.AmbientLight('#ffd9a0', 0.4));
    const glow = new THREE.PointLight('#ff9d2e', 30, 20);
    glow.position.set(0, 2, 2);
    scene.add(glow);

    // el chip: sustrato, tapa metálica, patillas y dos núcleos
    const chip = new THREE.Group();
    chip.add(new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 5), new THREE.MeshStandardMaterial({ color: '#1c3a1c', roughness: 0.8 })));
    const lid = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 3.4), new THREE.MeshStandardMaterial({ color: '#b8b0a0', metalness: 0.9, roughness: 0.35 }));
    lid.position.y = 0.27;
    chip.add(lid);
    const pinGeo = new THREE.BoxGeometry(0.12, 0.1, 0.5);
    const pinMat = new THREE.MeshStandardMaterial({ color: '#d4a84a', metalness: 1, roughness: 0.3 });
    for (let i = 0; i < 12; i++) {
      for (const side of [0, 1, 2, 3]) {
        const p = new THREE.Mesh(pinGeo, pinMat);
        const off = -2.2 + i * 0.4;
        if (side < 2) p.position.set(off, -0.1, side ? 2.7 : -2.7);
        else { p.rotation.y = Math.PI / 2; p.position.set(side === 2 ? 2.7 : -2.7, -0.1, off); }
        chip.add(p);
      }
    }
    const cores = [-0.8, 0.8].map((x) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 2.2), new THREE.MeshBasicMaterial({ color: '#ff9d2e' }));
      c.position.set(x, 0.45, 0);
      chip.add(c);
      return c;
    });
    chip.rotation.x = 0.35;
    scene.add(chip);
    const cLabel = text('Qwen2.5 1.5B Q4_K_M, 2 threads, 2 GB RAM limit', { size: 0.45, color: '#c8a878', px: 40 });
    cLabel.position.set(0, -1.6, 2);
    scene.add(cLabel);

    // pantalla del stream SSE
    const sse = screen({ w: 6, h: 4.6, res: 260 });
    sse.mesh.position.set(-8, 4, -2);
    sse.mesh.rotation.y = 0.5;
    scene.add(sse.mesh);
    const sseLines = [];
    const drawSse = () => {
      const { g, canvas: c } = sse;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(16,10,4,0.9)';
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = '#ff9d2e';
      g.strokeRect(2, 2, c.width - 4, c.height - 4);
      g.font = sse.font(24);
      g.fillStyle = '#ffe2a8';
      g.fillText('POST /api/chat  stream: true', 12, 26);
      g.fillStyle = '#c8a878';
      sseLines.slice(-9).forEach((s, i) => g.fillText(s, 12, 56 + i * 22));
      sse.refresh();
    };

    const q = text(`> ${QUESTION}`, { size: 0.7, color: '#ff9d2e', px: 48 });
    q.position.set(0, 10.6, -1);
    scene.add(q);

    // los tokens: palabras con su espacio, como los trozos que manda llama.cpp
    const tokens = ANSWER.match(/\S+\s*/g);
    const flying = [];
    const placed = [];
    let next = 0;
    let wait = 1.2;
    let again = 0;
    const MAX_W = 13;
    let cursorX = -MAX_W / 2;
    let row = 0;

    const reset = () => {
      [...flying, ...placed].forEach((s) => { scene.remove(s); s.material.map.dispose(); s.material.dispose(); });
      flying.length = placed.length = 0;
      sseLines.length = 0;
      next = 0;
      cursorX = -MAX_W / 2;
      row = 0;
      wait = 1.5;
    };

    setStatus('Demo: a written answer, streamed token by token like the real API.');
    drawSse();

    return {
      update(dt, t) {
        wait -= dt;
        if (wait <= 0) {
          if (next < tokens.length) {
            const tok = tokens[next++];
            const s = text(tok.trim(), { size: 0.62, color: '#fff3d6', px: 44 });
            const w = s.scale.x + 0.22;
            if (cursorX + w > MAX_W / 2) { cursorX = -MAX_W / 2; row++; }
            s.userData = { from: new THREE.Vector3(0, 0.8, 0), to: new THREE.Vector3(cursorX + w / 2, 9.4 - row * 0.85, -1), k: 0 };
            cursorX += w;
            s.position.copy(s.userData.from);
            scene.add(s);
            flying.push(s);
            sseLines.push(`data: {"text": "${tok.replace(/\s+$/, ' ')}"}`);
            drawSse();
            wait = 0.16 + Math.random() * 0.12;
          } else {
            sseLines.push('data: [DONE]');
            drawSse();
            wait = 1e9;
            again = setTimeout(reset, reduced ? 12000 : 6000);
          }
        }
        for (let i = flying.length - 1; i >= 0; i--) {
          const s = flying[i];
          s.userData.k = Math.min(1, s.userData.k + dt * 1.6);
          const k = 1 - Math.pow(1 - s.userData.k, 3);
          s.position.lerpVectors(s.userData.from, s.userData.to, k);
          s.position.z += Math.sin(k * Math.PI) * 2.5;
          if (s.userData.k >= 1) { flying.splice(i, 1); placed.push(s); }
        }
        const busy = flying.length > 0;
        cores.forEach((c, i) => c.material.color.setHSL(0.08, 1, busy ? 0.45 + 0.15 * Math.sin(t * 20 + i * 2) : 0.25));
        glow.intensity = busy ? 30 + Math.sin(t * 15) * 8 : 12;
        if (!reduced && idle()) {
          camera.position.lerp(new THREE.Vector3(Math.sin(t * 0.1) * 5, 5, 15), 0.01);
          controls.target.lerp(new THREE.Vector3(0, 5, 0), 0.02);
        }
      },
      dispose() { clearTimeout(again); },
    };
  },
};
