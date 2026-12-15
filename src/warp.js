// Curvatura del tubo: un mapa de desplazamiento SVG deforma el contenido en barril.
// Se omite en pantallas táctiles y con movimiento reducido (cuesta en móviles).

export function installWarp(target, strength = 0.07) {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (coarse || reduced) return false;

  const N = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const c2d = canvas.getContext('2d');
  const img = c2d.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = (x / (N - 1)) * 2 - 1;
      const v = (y / (N - 1)) * 2 - 1;
      const r2 = u * u + v * v;
      const i = (y * N + x) * 4;
      img.data[i] = 128 + ((u * r2) / 2) * 127;
      img.data[i + 1] = 128 + ((v * r2) / 2) * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  c2d.putImageData(img, 0, 0);

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = `
    <filter id="crt-warp" x="0" y="0" width="1" height="1"
            primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
      <feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${strength}"
                         xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
  svg.querySelector('feImage').setAttribute('href', canvas.toDataURL());
  document.body.append(svg);
  target.classList.add('warped');
  return true;
}
