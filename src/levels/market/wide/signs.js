import * as THREE from 'three';
import { NOTES, SHUT, STAND } from './words.js';

// The names over the closed huts, the notes on their shutters, and the sign of the stall with the tin cans. All of them are painted into one picture and drawn at once.
const COLS = 3, W = 512, H = 128, PAINT = ['#e9d9ae', '#d8c79c', '#e6e0cc', '#caa75c'];

export function makeSigns(mark) {
  const all = [...SHUT.map((t, i) => ({ t, h: mark.shops[i] })), { t: STAND, h: mark.stand }], notes = NOTES.map(([i, t]) => ({ t, h: mark.shops[i], note: true, i })), list = [...all, ...notes], rows = Math.ceil(list.length / COLS), c = document.createElement('canvas'); c.width = W * COLS; c.height = H * rows; const g = c.getContext('2d'), P = [], N = [], U = [], I = [];
  list.forEach((s, k) => {
    const x = (k % COLS) * W, y = Math.floor(k / COLS) * H; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.translate(x + W / 2, y + H / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (s.note) { g.fillStyle = '#d9cfb6'; g.fillRect(-W / 2, -H / 2, W, H); g.fillStyle = 'rgba(90,70,40,.16)'; for (let i = 0; i < 9; i++) g.fillRect(-W / 2, -H / 2 + ((i * 37) % H), W, 1); g.fillStyle = '#2b2a33'; const L = s.t.split('\n'); g.font = `italic ${L.length > 1 ? 46 : 62}px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`; g.scale(1.75, 1); L.forEach((q, i) => g.fillText(q, 0, (i - (L.length - 1) / 2) * 54, W / 1.9)); }
    else { g.fillStyle = '#2a1a10'; g.fillRect(-W / 2, -H / 2, W, H); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${i % 2 ? '120,80,45' : '0,0,0'},.10)`; g.fillRect(-W / 2, -H / 2 + ((i * 53) % H), W, 1 + (i % 3)); } g.strokeStyle = PAINT[k % 4]; g.globalAlpha = 0.55; g.lineWidth = 3; g.strokeRect(-W / 2 + 9, -H / 2 + 9, W - 18, H - 18); g.globalAlpha = 0.94; g.fillStyle = PAINT[k % 4]; g.font = `600 ${s.t.length > 14 ? 50 : 62}px Georgia, "Times New Roman", serif`; g.fillText(s.t, 0, 4, W - 56); }
    g.restore(); const [hx, hz, a, , d, high] = s.h, cs = Math.cos(a), sn = Math.sin(a), w = s.note ? 0.30 : 1.33, h = s.note ? 0.20 : 0.325, X = s.note ? (s.i % 2 ? -0.42 : 0.5) : 0, Y = s.note ? 1.78 : high + 0.30, Z = d / 2 + (s.note ? 0.030 : 0.0335), t = s.note ? (s.i % 3 - 1) * 0.05 : 0, b = P.length / 3;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = X + ((u * w) / 2) * Math.cos(t) - ((v * h) / 2) * Math.sin(t), py = Y + ((v * h) / 2) * Math.cos(t) + ((u * w) / 2) * Math.sin(t); P.push(hx + px * cs + Z * sn, py, hz - px * sn + Z * cs); N.push(sn, 0, cs); U.push((x + 3 + ((u + 1) / 2) * (W - 6)) / c.width, 1 - (y + 3 + ((1 - v) / 2) * (H - 6)) / c.height); } I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; return new THREE.Mesh(q, new THREE.MeshStandardMaterial({ map: m, roughness: 0.62 }));
}
