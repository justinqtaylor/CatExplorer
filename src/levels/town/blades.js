import { inYard } from './canteen.js';
import * as THREE from 'three';
import { Grass } from '../race/grass.js';
import { bare, inTower } from './hill.js';
import { onWharf } from './wharf.js';

/** Real blades on the lawns and beach grass behind the houses at the harbor. What may grow where is worked out once, a cell for each meter: not on a road or a path, not in a house, not where the sea comes */
export function blades(level, ways, low) {
  const [RX, RZ, RW, RD] = level.town.rect, im = ways.image, c = document.createElement('canvas'); c.width = RW; c.height = RD; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, RW, RD); const px = g.getImageData(0, 0, RW, RD).data, F = new Uint8Array(RW * RD * 4), N = RW / 2 + 1, H = level.heightAt;
  for (let j = 0; j < RD; j++) for (let i = 0; i < RW; i++) { const k = (j * RW + i) * 4, x = RX + i + 0.5, z = RZ + j + 0.5, s = level.sand[(j >> 1) * N + (i >> 1)], m = Math.max(px[k], px[k + 1], px[k + 2]), y = H(x, z); F[k] = Math.max(s, y < 1.2 ? 1 : 0) * 255; F[k + 3] = 255; F[k + 2] = m < 112 && y > (s > 0.3 ? 1.75 : 1.3) && !bare(x, z) && !onWharf(x, z) && !inYard(x, z) ? Math.min(255, (112 - m) * 12) : 0; }
  for (const h of level.town.houses) { const c = Math.cos(h[2]), s = Math.sin(h[2]); for (const p of h[10]) { const x = h[0] + p[0] * c + p[1] * s, z = h[1] - p[0] * s + p[1] * c, r = Math.hypot(p[2], p[3]) + 1; for (let j = Math.max(0, Math.floor(z - r - RZ)); j < Math.min(RD, z + r - RZ); j++) for (let i = Math.max(0, Math.floor(x - r - RX)); i < Math.min(RW, x + r - RX); i++) { const a = RX + i + 0.5 - x, b = RZ + j + 0.5 - z; if (Math.abs(a * c - b * s) < p[2] + 0.35 && Math.abs(a * s + b * c) < p[3] + 0.35) F[(j * RW + i) * 4 + 2] = 0; } } }
  const t = new THREE.DataTexture(F, RW, RD, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  // a coarse map, so that nothing is asked of the graphics card where nothing grows
  const C = 8, W = Math.ceil(RW / C), some = new Uint8Array(W * Math.ceil(RD / C)); for (let j = 0; j < RD; j++) for (let i = 0; i < RW; i++) if (F[(j * RW + i) * 4 + 2] > 60) some[((j / C) | 0) * W + ((i / C) | 0)] |= F[(j * RW + i) * 4] > 127 ? 1 : 2; const near = (x, z, r, lawn) => { if (inTower({ x, y: 30, z })) return false; for (let j = Math.floor((z - r - RZ) / C); j <= (z + r - RZ) / C; j++) for (let i = Math.floor((x - r - RX) / C); i <= (x + r - RX) / C; i++) if (i >= 0 && i < W && some[j * W + i] & (lawn ? 2 : 1)) return true; return false; };
  return new Grass(level, t, low, { rect: [RX, RZ, RW, RD], near });
}
