import * as THREE from 'three';
import { noise2, fbm, voronoi, clamp, lerp, smooth, rng, TAU } from '../core/util.js';

let maxAniso = 8;
export const setAnisotropy = (n) => { maxAniso = Math.min(8, n); };

function dataTex(data, size, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Build a tiling colour map and matching normal map from one function. fn(u,v) -> [height, r, g, b] in 0..1. */
function surface(size, bump, fn) {
  const col = new Uint8Array(size * size * 4), nor = new Uint8Array(size * size * 4), h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, s = fn(x / size, y / size);
    h[i] = s[0];
    for (let k = 0; k < 3; k++) col[i * 4 + k] = clamp(s[k + 1]) * 255;
    col[i * 4 + 3] = 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const dx = (h[y * size + ((x + 1) % size)] - h[y * size + ((x + size - 1) % size)]) * bump;
    const dy = (h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x]) * bump;
    const l = 1 / Math.hypot(dx, dy, 1);
    nor[i * 4] = (-dx * l * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; nor[i * 4 + 2] = (l * 0.5 + 0.5) * 255; nor[i * 4 + 3] = 255;
  }
  return { map: dataTex(col, size, true), normalMap: dataTex(nor, size, false) };
}

/** Four channels of tiling noise at different scales, shared by terrain, water, clouds and rock shaders. */
export function makeNoiseTexture() {
  const n = 256, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, u = x / n, v = y / n;
    d[i] = fbm(u * 8, v * 8, 5, 8) * 255;
    d[i + 1] = fbm(u * 16 + 3, v * 16 + 9, 4, 16) * 255;
    d[i + 2] = clamp(voronoi(u * 24, v * 24, 24).d1 * 1.1) * 255;
    d[i + 3] = noise2(u * 64, v * 64, 64) * 255;
  }
  return dataTex(d, n, false);
}

const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function makeSurfaces() {
  const S = 512;
  return {
    stone: surface(S, 5, (u, v) => {
      const wx = (fbm(u * 8, v * 8, 2, 8) - 0.5) * 0.5, wy = (fbm(u * 8 + 5, v * 8, 2, 8) - 0.5) * 0.5;
      const c = voronoi(u * 6 + wx, v * 10 + wy, 6, 0.75, 10);
      const e = smooth(0.02, 0.2, c.d2 - c.d1), n = fbm(u * 32, v * 32, 4, 32);
      const base = mix3([0.5, 0.48, 0.44], [0.68, 0.64, 0.56], c.id), s = 0.72 + n * 0.5;
      const lichen = smooth(0.6, 0.75, fbm(u * 10 + 2, v * 10, 3, 10)) * 0.4;
      const col = mix3([base[0] * s, base[1] * s, base[2] * s], [0.72, 0.73, 0.6], lichen);
      return [e * 0.7 + n * 0.3, ...mix3([0.36, 0.33, 0.28], col, e)];
    }),
    plaster: surface(S, 3, (u, v) => {
      const n = fbm(u * 6, v * 6, 5, 6), f = fbm(u * 40, v * 40, 3, 40);
      const s = 0.9 + n * 0.1 - smooth(0.62, 0.85, n) * 0.06;
      return [n * 0.6 + f * 0.3, s, s * 0.985, s * 0.94];
    }),
    thatch: surface(S, 5, (u, v) => {
      const s = fbm(u * 90, v * 5, 3, 90, 5);
      const rows = smooth(0, 0.12, (v * 5) % 1);
      const m = fbm(u * 5, v * 5, 3, 5);
      const c = mix3([0.4, 0.31, 0.18], [0.82, 0.68, 0.42], s);
      return [s * 0.8 + rows * 0.2, ...mix3(c, [0.4, 0.42, 0.24], smooth(0.58, 0.8, m) * 0.5).map((k) => k * (0.75 + 0.25 * rows))];
    }),
    tin: surface(S, 9, (u, v) => {
      const w = 0.5 + 0.5 * Math.sin(u * TAU * 14), r = smooth(0.55, 0.95, fbm(u * 7, v * 5, 5, 7, 5)) * 0.8;
      const n = fbm(u * 24, v * 24, 3, 24);
      return [w * 0.6 + n * 0.05, ...mix3([0.54 + n * 0.12, 0.17 + n * 0.06, 0.13], [0.4, 0.22, 0.13], r).map((k) => k * (0.75 + 0.25 * w))];
    }),
    wood: surface(S, 4, (u, v) => {
      const p = u * 5, id = Math.floor(p), f = p - id, gap = smooth(0, 0.04, f) * smooth(0, 0.04, 1 - f);
      const g = fbm(u * 70 + id * 9, v * 4 + id * 3, 4, 70, 4), t = noise2(id * 3.7, 2);
      const s = (0.62 + g * 0.55) * (0.85 + t * 0.25);
      return [gap * 0.7 + g * 0.3, ...mix3([0.12, 0.09, 0.07], [0.56 * s, 0.43 * s, 0.31 * s], gap)];
    }),
    bark: surface(256, 7, (u, v) => {
      const r = Math.abs(fbm(u * 14, v * 4, 4, 14, 4) - 0.5) * 2, n = fbm(u * 20, v * 20, 3, 20), k = 0.55 + r * 0.6;
      return [r, ...mix3([0.42 * k, 0.36 * k, 0.3 * k], [0.38, 0.42, 0.26], smooth(0.55, 0.75, n) * 0.45)];
    }),
    hay: surface(S, 6, (u, v) => {
      let best = 0, tone = 0;
      for (let l = 0; l < 4; l++) {
        const a = [0.3, -0.5, 1.2, 2.3][l], c = Math.cos(a), s = Math.sin(a);
        const n = noise2((u * c + v * s) * 9 + l * 40, (-u * s + v * c) * 110 + l * 11);
        if (n > best) { best = n; tone = noise2(l, n * 9); }
      }
      return [best, ...mix3([0.44, 0.33, 0.13], [0.93, 0.78, 0.42], clamp(best * 1.1 - 0.15 + tone * 0.1))];
    }),
  };
}

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  return t;
}

/** A clump of leaves on a transparent card. `blossom` sprinkles little flowers on top. */
export function leafTexture({ hue, sat, light, leaf = 26, narrow = 0.5, count = 85, blossom, blossoms = 0, seed = 1 }) {
  const R = rng(seed);
  const t = canvas(256, 256, (g, W) => {
    for (let i = 0; i < count; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * W * 0.4;
      g.save(); g.translate(W / 2 + Math.cos(a) * d, W / 2 + Math.sin(a) * d); g.rotate(R() * TAU);
      const l = leaf * R.range(0.7, 1.2), depth = i / count;
      g.fillStyle = `hsl(${hue + R.range(-9, 9)},${sat + R.range(-8, 8)}%,${light * (0.6 + depth * 0.55)}%)`;
      g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -l * narrow, l / 2, 0); g.quadraticCurveTo(0, l * narrow, -l / 2, 0); g.fill();
      g.strokeStyle = `hsla(${hue - 10},${sat}%,${light * 1.5}%,.35)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(l / 2, 0); g.stroke();
      g.restore();
    }
    for (let i = 0; i < blossoms; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * W * 0.4, x = W / 2 + Math.cos(a) * d, y = W / 2 + Math.sin(a) * d, s = R.range(4, 7);
      g.fillStyle = blossom;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * s * 0.7, y + Math.sin(k * 1.257) * s * 0.7, s * 0.6, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(200,150,60,.8)'; g.beginPath(); g.arc(x, y, s * 0.3, 0, TAU); g.fill();
    }
  });
  // Canvas throws away the colour of transparent pixels, which would mipmap into dark edges. Fill it back in.
  const g = t.image.getContext('2d'), px = g.getImageData(0, 0, 256, 256).data, out = new Uint8Array(px.length), base = [0, 0, 0]; let n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { for (let c = 0; c < 3; c++) base[c] += px[i + c]; n++; }
  for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] / 255; for (let c = 0; c < 3; c++) out[i + c] = lerp(base[c] / n, px[i + c], a); out[i + 3] = px[i + 3]; }
  t.dispose(); return dataTex(out, 256, true);
}

export function eyeTexture() {
  return canvas(256, 256, (g, W) => {
    g.fillStyle = '#1a2410'; g.fillRect(0, 0, W, W);
    const c = W / 2, grd = g.createRadialGradient(c, c, 4, c, c, 62);
    grd.addColorStop(0, '#e8d94a'); grd.addColorStop(0.45, '#a9cf3f'); grd.addColorStop(0.85, '#4d9a3a'); grd.addColorStop(1, '#16290d');
    g.fillStyle = grd; g.beginPath(); g.ellipse(c, c, 46, 62, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(30,60,10,.25)';
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * 14, c + Math.sin(a) * 20); g.lineTo(c + Math.cos(a) * 42, c + Math.sin(a) * 58); g.stroke(); }
    g.fillStyle = '#050505'; g.beginPath(); g.ellipse(c, c, 13, 44, 0, 0, TAU); g.fill();
  });
}

export const canvasTexture = canvas;
