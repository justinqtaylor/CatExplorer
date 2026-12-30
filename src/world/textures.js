import * as THREE from 'three';
import { lerp, rng, TAU } from '../core/util.js';

let maxAniso = 8;
export const setAnisotropy = (n) => { maxAniso = Math.min(16, n); };

export function dataTex(data, size, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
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
  const t = canvas(512, 512, (g) => {
    const W = 256; g.scale(2, 2);
    for (let i = 0; i < count; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * W * 0.4;
      g.save(); g.translate(W / 2 + Math.cos(a) * d, W / 2 + Math.sin(a) * d); g.rotate(R() * TAU);
      const l = leaf * R.range(0.7, 1.2), depth = i / count;
      g.fillStyle = `hsl(${hue + R.range(-9, 9)},${sat + R.range(-8, 8)}%,${light * (0.6 + depth * 0.55)}%)`;
      g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -l * narrow, l / 2, 0); g.quadraticCurveTo(0, l * narrow, -l / 2, 0); g.fill();
      g.fillStyle = `rgba(10,25,5,${0.10 + R() * 0.16})`; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, l * narrow, l / 2, 0); g.fill();
      g.strokeStyle = `hsla(${hue - 6},${sat}%,${light * 1.7}%,.22)`; g.lineWidth = 0.5; for (let k = -2; k <= 2; k++) for (const e of [-1, 1]) { g.beginPath(); g.moveTo(k * l * 0.14, 0); g.lineTo((k + 0.9) * l * 0.14, e * l * narrow * 0.36 * (1 - Math.abs(k) * 0.22)); g.stroke(); }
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
  const g = t.image.getContext('2d'), px = g.getImageData(0, 0, 512, 512).data, out = new Uint8Array(px.length), base = [0, 0, 0]; let n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { for (let c = 0; c < 3; c++) base[c] += px[i + c]; n++; }
  for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] / 255; for (let c = 0; c < 3; c++) out[i + c] = lerp(base[c] / n, px[i + c], a); out[i + 3] = px[i + 3]; }
  t.dispose(); return dataTex(out, 512, true);
}

export function eyeTexture() {
  return canvas(512, 512, (g) => {
    const W = 256; g.scale(2, 2); const R = rng(4);
    g.fillStyle = '#1a2410'; g.fillRect(0, 0, W, W);
    const c = W / 2, grd = g.createRadialGradient(c, c, 4, c, c, 62);
    grd.addColorStop(0, '#e8d94a'); grd.addColorStop(0.45, '#a9cf3f'); grd.addColorStop(0.85, '#4d9a3a'); grd.addColorStop(1, '#16290d');
    g.fillStyle = grd; g.beginPath(); g.ellipse(c, c, 46, 62, 0, 0, TAU); g.fill();
    for (let i = 0; i < 230; i++) { const a = R() * TAU, r0 = R.range(0.25, 0.6), r1 = r0 + R.range(0.15, 0.4); g.lineWidth = R.range(0.4, 1.3); g.strokeStyle = R() < 0.5 ? `rgba(28,58,10,${R.range(0.12, 0.35)})` : `rgba(240,240,150,${R.range(0.08, 0.26)})`; g.beginPath(); g.moveTo(c + Math.cos(a) * 46 * r0, c + Math.sin(a) * 62 * r0); g.lineTo(c + Math.cos(a) * 46 * Math.min(0.97, r1), c + Math.sin(a) * 62 * Math.min(0.97, r1)); g.stroke(); }
    g.strokeStyle = 'rgba(12,26,6,.75)'; g.lineWidth = 3; g.beginPath(); g.ellipse(c, c, 45, 61, 0, 0, TAU); g.stroke();
    g.fillStyle = '#050505'; g.beginPath(); g.ellipse(c, c, 13, 44, 0, 0, TAU); g.fill();
  });
}

export const canvasTexture = canvas;

// ---- Things in the cottage ----

/** Blue and white china: a willow-pattern sort of plate, seen from the front. */
export const plateTexture = () => canvas(256, 256, (g) => {
  const c = 128, R = rng(9), ink = 'rgba(38,70,140,'; g.fillStyle = '#eef0ec'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = ink + '.9)'; for (const [r, w] of [[122, 5], [112, 1.5], [82, 3], [77, 1]]) { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.save(); g.translate(c + Math.cos(a) * 97, c + Math.sin(a) * 97); g.rotate(a); g.fillStyle = ink + (i % 2 ? '.8)' : '.45)'); g.beginPath(); if (i % 2) g.ellipse(0, 0, 10, 5, 0, 0, TAU); else for (let k = 0; k < 5; k++) g.arc(Math.cos(k * 1.257) * 5, Math.sin(k * 1.257) * 5, 3.6, 0, TAU); g.fill(); g.restore(); }
  g.fillStyle = ink + '.55)'; g.beginPath(); g.moveTo(60, 162); g.quadraticCurveTo(100, 140, 128, 156); g.quadraticCurveTo(160, 172, 196, 156); g.lineTo(186, 178); g.quadraticCurveTo(128, 204, 72, 180); g.fill();
  g.strokeStyle = ink + '.85)'; g.lineWidth = 4; g.beginPath(); g.moveTo(100, 158); g.quadraticCurveTo(92, 120, 108, 88); g.stroke(); g.lineWidth = 1.2; for (let i = 0; i < 26; i++) { const x = 108 + R.range(-26, 34), y = 88 + R.range(-16, 14); g.beginPath(); g.moveTo(108, 88); g.quadraticCurveTo(x, y - 14, x + R.range(-4, 6), y + R.range(14, 44)); g.stroke(); }
  g.fillStyle = ink + '.8)'; g.fillRect(150, 122, 26, 30); g.beginPath(); g.moveTo(142, 124); g.lineTo(163, 104); g.lineTo(184, 124); g.fill();
});

export const quiltTexture = () => canvas(512, 512, (g) => {
  const R = rng(21), cols = ['#8d2f3c', '#d9c9a3', '#3f6b52', '#c98b3b', '#41597f', '#e8dfc8', '#6e3f5c'], n = 6, s = 512 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = R.pick(cols); let b = R.pick(cols); if (b === a) b = '#efe6d0'; g.save(); g.translate(x * s, y * s); g.fillStyle = a; g.fillRect(0, 0, s, s); g.fillStyle = b; const h = s / 2; if ((x + y) % 2) { for (let k = 0; k < 4; k++) { g.save(); g.translate(h, h); g.rotate((k * TAU) / 4); g.beginPath(); g.moveTo(0, 0); g.lineTo(h, 0); g.lineTo(h, h); g.fill(); g.restore(); } } else { g.beginPath(); g.moveTo(h, 5); g.lineTo(s - 5, h); g.lineTo(h, s - 5); g.lineTo(5, h); g.fill(); g.fillStyle = a; g.fillRect(h - 11, h - 11, 22, 22); }
    g.strokeStyle = 'rgba(255,250,235,.5)'; g.setLineDash([4, 3]); g.lineWidth = 1; g.strokeRect(4, 4, s - 8, s - 8); g.strokeStyle = 'rgba(0,0,0,.35)'; g.setLineDash([]); g.lineWidth = 2; g.strokeRect(0, 0, s, s); g.restore(); }
});

/** Round braided rag rug. */
export const rugTexture = () => canvas(1024, 1024, (g) => {
  const R = rng(3), cols = ['#7c2f33', '#c9b48a', '#38505f', '#8a6a3c', '#4f6b48', '#b98f5a', '#59344a']; g.clearRect(0, 0, 1024, 1024); g.translate(512, 512);
  for (let r = 494, i = 0; r > 4; r -= 19, i++) { const c = cols[(i * 3 + (i >> 2)) % cols.length], n = Math.max(6, Math.round((r * TAU) / 21)); for (let k = 0; k < n; k++) { const a = ((k + (i % 2) * 0.5) / n) * TAU; g.save(); g.rotate(a); g.translate(r - 8, 0); g.rotate(k % 2 ? 0.55 : -0.55); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 9, 14.5, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(${R() < 0.5 ? '255,240,210' : '0,0,0'},${R.range(0.04, 0.2)})`; g.beginPath(); g.ellipse(-2, 0, 5, 12, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(15,8,5,.55)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(0, 0, 9, 14.5, 0, 0, TAU); g.stroke(); g.restore(); } }
});

/** A tear-off calendar, yellowed: nobody has torn off a page for a long time */
export const calendarTexture = () => canvas(192, 256, (g, W, H) => {
  g.fillStyle = '#e6d8b4'; g.fillRect(0, 0, W, H); const v = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 170); v.addColorStop(0, 'rgba(150,110,50,0)'); v.addColorStop(1, 'rgba(120,80,30,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  g.fillStyle = '#7a2f26'; g.fillRect(0, 0, W, 34); g.fillStyle = '#e6d8b4'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 22px Georgia, serif'; g.fillText('APRIL', W / 2, 18); g.fillStyle = '#4a3a2a'; g.font = '700 118px Georgia, serif'; g.fillText('11', W / 2, 132); g.font = 'italic 24px Georgia, serif'; g.fillText('Saturday', W / 2, 222);
  g.strokeStyle = 'rgba(90,60,30,.4)'; g.beginPath(); g.moveTo(24, 198); g.lineTo(W - 24, 198); g.stroke();
});

/** Little oil painting of sea cliffs. */
export const paintingTexture = () => canvas(512, 344, (g, W, H) => {
  const R = rng(14), sky = g.createLinearGradient(0, 0, 0, H * 0.56); [[0, '#5f86a4'], [0.55, '#b9c7c0'], [1, '#f3d9a4']].forEach(([k, c]) => sky.addColorStop(k, c)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) { const y = R.range(12, 150); g.fillStyle = `rgba(${y > 95 ? '255,214,160' : '250,244,232'},.13)`; g.beginPath(); g.ellipse(R() * W, y, R.range(24, 90), R.range(4, 15), R.range(-0.08, 0.08), 0, TAU); g.fill(); }
  const sea = g.createLinearGradient(0, H * 0.55, 0, H); sea.addColorStop(0, '#9db3a6'); sea.addColorStop(0.3, '#4f7f8e'); sea.addColorStop(1, '#2d5566'); g.fillStyle = sea; g.fillRect(0, H * 0.55, W, H); for (let i = 0; i < 420; i++) { const y = H * 0.56 + R() ** 1.4 * H * 0.42; g.fillStyle = `rgba(${R() < 0.45 ? '238,236,214' : '28,62,78'},.2)`; g.fillRect(R() * W, y, R.range(5, 14 + (y - H * 0.5) * 0.35), 1.5); }
  // Headlands, farthest first: a ragged edge, layered rock, a green cap
  for (let j = 0; j < 4; j++) { const x0 = W * (0.36 + j * 0.13), top = (x) => H * (0.33 - j * 0.035) - (x - x0) * 0.1 + Math.sin(x * 0.03 + j * 2) * 4, base = H * (0.585 + j * 0.055), haze = ['#8f9a92', '#717a6e', '#565a4d', '#3f4038'][j], edge = Array.from({ length: 15 }, (_, i) => [x0 + Math.sin(i * 1.7 + j) * 6 + i * 0.7 + R.range(-3, 3), i / 14]); g.fillStyle = haze; g.beginPath(); g.moveTo(W, top(W)); for (let x = W; x > x0; x -= 12) g.lineTo(x, top(x)); edge.forEach(([x, k]) => g.lineTo(x, top(x0) + (base - top(x0)) * k)); g.lineTo(W, base + 14); g.fill(); g.save(); g.clip(); for (let i = 0; i < 26; i++) { const y = H * 0.27 + i * 6; g.strokeStyle = `rgba(${i % 2 ? '20,22,18' : '205,190,150'},.16)`; g.lineWidth = R.range(1, 3); g.beginPath(); for (let x = x0 - 12; x < W; x += 14) g.lineTo(x, y - (x - x0) * 0.05 + R.range(-1.5, 1.5)); g.stroke(); } g.restore();
    g.strokeStyle = ['#9fae82', '#86a05c', '#779548', '#6b8a3b'][j]; g.lineWidth = 9 + j * 2; g.beginPath(); for (let x = x0 + 1; x <= W + 12; x += 12) g.lineTo(x, top(x) + 2); g.stroke(); g.fillStyle = 'rgba(245,245,235,.5)'; for (let i = 0; i < 24; i++) g.fillRect(x0 - 8 + i * R.range(5, 12), base + R.range(-3, 6), R.range(5, 16), 2); }
  g.fillStyle = '#54722f'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.78); g.quadraticCurveTo(W * 0.35, H * 0.74, W, H * 0.95); g.lineTo(W, H); g.fill(); for (let i = 0; i < 1100; i++) { const x = R() * W, y = H * (0.79 + (x / W) * 0.15) + R() * H * 0.2; g.fillStyle = `rgba(${R.pick(['150,175,80', '52,80,30', '110,140,58', '225,205,90', '205,110,150'])},.55)`; g.fillRect(x, y, 2, R.range(3, 7)); }
  for (let i = 0; i < 7; i++) { const x = R.range(40, 210), y = R.range(60, 130); g.strokeStyle = 'rgba(60,66,70,.7)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 6, y - 3); g.quadraticCurveTo(x - 2, y - 4, x, y); g.quadraticCurveTo(x + 2, y - 4, x + 6, y - 3); g.stroke(); } for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,250,230' : '30,24,16'},.05)`; g.fillRect(R() * W, R() * H, R.range(3, 12), 1.4); }
});

/** Woven willow. */
export const wickerTexture = () => { const t = canvas(256, 256, (g) => { const R = rng(21); g.fillStyle = '#3a2513'; g.fillRect(0, 0, 256, 256); for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { const over = (r + c) % 2, y = r * 16, x = c * 32, k = g.createLinearGradient(0, y, 0, y + 16), l = R.range(0.82, 1.12), tone = (v) => `rgb(${[176, 124, 70].map((q) => Math.round(q * v * l)).join()})`; k.addColorStop(0, tone(0.45)); k.addColorStop(0.4, tone(over ? 1.12 : 0.62)); k.addColorStop(1, tone(0.4)); g.fillStyle = k; if (over) { g.beginPath(); g.ellipse(x + 16, y + 8, 21, 8, 0, 0, TAU); g.fill(); } else { g.fillRect(x, y + 3, 32, 10); const s = g.createLinearGradient(x + 11, 0, x + 21, 0); s.addColorStop(0, tone(0.5)); s.addColorStop(0.5, tone(1)); s.addColorStop(1, tone(0.5)); g.fillStyle = s; g.fillRect(x + 11, y - 1, 10, 18); } } }); t.wrapS = t.wrapT = 1000; t.repeat.set(4, 1.6); return t; };

/** Goatskin drum head with a triple spiral. */
export const drumTexture = () => canvas(256, 256, (g) => {
  const R = rng(6); g.fillStyle = '#d9c39a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '120,85,45' : '255,240,205'},.06)`; g.beginPath(); g.arc(R() * 256, R() * 256, R.range(3, 22), 0, TAU); g.fill(); }
  g.translate(128, 128); g.strokeStyle = '#5a2f1a'; g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.stroke(); g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.save(); g.rotate((k * TAU) / 3); g.translate(0, -42); g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i * 0.155 + Math.PI / 2, r = 36 - i * 0.38; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.restore(); }
});

export const ginghamTexture = (c) => { const t = canvas(128, 128, (g) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 128, 128); g.fillStyle = c; g.globalAlpha = 0.55; for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 16, 128); g.fillRect(0, i * 32, 128, 16); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** Soft round shadow for things that touch the ground. */
export function softDot() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.55, 'rgba(0,0,0,.34)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
