// node maps.mjs <work folder> : what the island is like, metre by metre, for paint.py. Reads the game's own files, so it is always the same ground.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import { makeTile, T } from '../../src/levels/beach/tile.js';
import { plantsIn, KIND, KINDS } from '../../src/levels/beach/grown.js';
import { outAt, islandMaps, useMaps, swellMap, MAP } from '../../src/levels/beach/island.js';
import { SEA, height } from '../../src/levels/beach/layout.js';

export const BOX = { i0: -55, i1: 34, j0: -3, j1: 48 }, FAR = { x0: -4864, z0: -1536, cell: 16, nx: 577, nz: 385 }; // FAR: the bed of the sea all round, in steps of 16 m
const NEAR = { x0: -3584, z0: -512, cell: 4, nx: 1473, nz: 929 }; // the shore and the shallows, in steps of 4 m
if (isMainThread) {
  const out = process.argv[2], W = (BOX.i1 - BOX.i0) * T, H = (BOX.j1 - BOX.j0) * T, n = W * H, maps = islandMaps(); fs.mkdirSync(out, { recursive: true });
  const h = new Float32Array(n), cov = new Int8Array(n * 2), lin = new Int8Array(n * 2), plants = [], far = new Float32Array(FAR.nx * FAR.nz), near = new Float32Array(NEAR.nx * NEAR.nz), jobs = [];
  for (let j = BOX.j0; j < BOX.j1; j++) jobs.push({ j }); for (let k = 0; k < FAR.nz; k += 16) jobs.push({ far: k }); for (let k = 0; k < NEAR.nz; k += 32) jobs.push({ near: k }); let open = 0; const t0 = Date.now();
  await new Promise((done) => { for (let k = 0; k < 10; k++) { const w = new Worker(new URL(import.meta.url), { workerData: { maps } }), next = () => { const q = jobs.shift(); if (q) { open++; w.postMessage(q); } else { w.terminate(); if (!open) done(); } }; w.on('message', (m) => { open--; if (m.far !== undefined) far.set(m.d, m.far * FAR.nx); else if (m.near !== undefined) near.set(m.d, m.near * NEAR.nx); else { const o = (m.j - BOX.j0) * T * W; h.set(m.h, o); cov.set(m.cov, o * 2); lin.set(m.lin, o * 2); plants.push(m.plants); } next(); }); next(); } });
  const save = (n2, a) => fs.writeFileSync(out + '/' + n2, Buffer.from(a.buffer, a.byteOffset, a.byteLength)); save('h.f32', h); save('cov.i8', cov); save('lin.i8', lin); save('far.f32', far); save('near.f32', near); save('sea.f32', maps.sea); save('pond.f32', maps.pond); save('swell.f32', swellMap()); const P = new Float32Array(plants.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of plants) { P.set(p, o); o += p.length; } save('plants.f32', P);
  fs.writeFileSync(out + '/maps.json', JSON.stringify({ box: { x0: BOX.i0 * T, z0: BOX.j0 * T, w: W, h: H }, far: FAR, near: NEAR, map: MAP, sea: SEA, kind: KIND, plants: P.length / 7 })); console.log('plants', P.length / 7, 'in', Date.now() - t0, 'ms');
} else {
  useMaps(workerData.maps); const c8 = (v) => Math.max(-127, Math.min(127, Math.round(v))), W = (BOX.i1 - BOX.i0) * T, hf = (v) => { const s = v & 0x8000 ? -1 : 1, e = (v >> 10) & 31, f = v & 1023; return s * (e ? 2 ** (e - 15) * (1 + f / 1024) : (2 ** -14 * f) / 1024); };
  parentPort.on('message', (q) => {
    if (q.far !== undefined || q.near !== undefined) { const M = q.far !== undefined ? FAR : NEAR, k = q.far ?? q.near, rows = Math.min(M === FAR ? 16 : 32, M.nz - k), d = new Float32Array(rows * M.nx); for (let b = 0; b < rows; b++) for (let a = 0; a < M.nx; a++) d[b * M.nx + a] = height(M.x0 + a * M.cell, M.z0 + (k + b) * M.cell) - SEA; parentPort.postMessage(M === FAR ? { far: k, d } : { near: k, d }); return; }
    const h = new Float32Array(W * T).fill(-60), cov = new Int8Array(W * T * 2), lin = new Int8Array(W * T * 2).fill(-90), plants = [];
    for (let i = BOX.i0; i < BOX.i1; i++) { const mid = outAt((i + 0.5) * T, (q.j + 0.5) * T); if (mid > 260) continue; const t = makeTile(i, q.j), x0 = (i - BOX.i0) * T; for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) { const o = b * W + x0 + a, k = (b * T + a) * 4; h[o] = t.H[b * (T + 1) + a] - SEA; cov[o * 2] = c8(hf(t.field[k + 1]) * 100); cov[o * 2 + 1] = c8(hf(t.field[k + 2]) * 100); lin[o * 2] = c8(hf(t.line[k]) * 10); lin[o * 2 + 1] = c8(hf(t.line[k + 1]) * 4); }
      if (mid > 60) continue; const { m, at } = plantsIn(i, q.j, t, false); for (let k = 0; k < KINDS; k++) for (let e = at[k * 16]; e < at[(k + 1) * 16]; e++) { const o = e * 16, sx = Math.hypot(m[o], m[o + 1], m[o + 2]), sy = Math.hypot(m[o + 4], m[o + 5], m[o + 6]); plants.push(k, m[o + 12], m[o + 13] - SEA, m[o + 14], sx, sy, Math.atan2(m[o + 8], m[o + 10])); } }
    parentPort.postMessage({ j: q.j, h, cov, lin, plants: Float32Array.from(plants) });
  });
}
