// Finds the ways of the wandering herds (src/levels/planet/wanderers.js): two rings right around the ball that keep clear of water, trees, rocks and every place where something else happens.
// It needs the finished world, so it runs in the page: open the game with ?level=planet and call `(await import('/tools/planet/ways.js')).plan(game.level)` in the console. What it gives back goes into src/levels/planet/ways.js. To be done again when things have moved.
import * as THREE from 'three';
import { DEN, LANDING, MOUTH, R, apart, at, heightTo, lean } from '/src/levels/planet/ball.js';
import { SPRINGS, bogAt, coldAt, dunesAt, pond } from '/src/levels/planet/forms.js';
import { TOWERS } from '/src/levels/planet/basins.js';
import { HOME } from '/src/levels/planet/hoppers.js';
import { onSalt } from '/src/levels/planet/salt.js';

const V = THREE.Vector3, N = 60000, NEAR = 6.4;
/** Where each of them has to come by, [ahead, left] in meters. */
const VIA = [[[60, 75], [250, 30], [430, -70], [560, 110], [760, 95], [900, -40], [1060, 55], [1240, 60], [1390, -40], [1510, 40]], [[20, -70], [130, -95], [300, -150], [470, -190], [640, -200], [820, -120], [960, 110], [1100, 170], [1240, 200], [1390, 150], [1500, 80]]];

export function plan(L) {
  const T = L.things, off = [[LANDING, 27], [at(0, 0), 15], [DEN.from(MOUTH.x + 1, 0, MOUTH.z, new V()).normalize(), 28], [L.story.peak, 34], [new V(...SPRINGS[2].d), 22], [TOWERS.d, 25], [HOME, 21], [at(47, -25), 20], ...T.places.map((p) => [p.d, 14]), ...(L.naps.spots || []).map((s) => [s.ball.clone().normalize(), 10]), ...(L.toys.find((t) => t.id === 'warm').stones || []).map((s) => [(s.p || s.ball || s.d || s).clone().normalize(), 10]), ...(L.toys.find((t) => t.id === 'seeds').patches || []).map((s) => [(s.ball || s.d || s.p || s).clone().normalize(), 10])];
  const wide = { sunleaf: 2.2, parasol: 2.8, stilt: 2.6, tier: 2.2, spire: 0.9, reeds: 0, pad: 0 }, solid = T.list.map((t) => { const n = t.kind.name.replace(/\d$/, ''); return [t.dir, wide[n] !== undefined ? wide[n] * t.size : t.r * 0.75]; }).filter((o) => o[1] > 0.3);
  // Points spread evenly over the ball, each with what it costs to stand there
  const P = [], cost = new Float32Array(N), bins = new Map(), CELL = 8, key = (x, y, z) => Math.floor(x / CELL) * 73856093 ^ Math.floor(y / CELL) * 19349663 ^ Math.floor(z / CELL) * 83492791, put = (d, i, B) => { const k = key(d.x * R, d.y * R, d.z * R); if (!B.has(k)) B.set(k, []); B.get(k).push(i); }, around = (d, B, f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const o of B.get(key(d.x * R + i * CELL, d.y * R + j * CELL, d.z * R + k * CELL)) || []) f(o); }, stones = new Map(), up = new V(); solid.forEach((s, i) => put(s[0], i, stones));
  for (let i = 0; i < N; i++) { const y = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - y * y), w = i * 2.399963229728653; P.push(new V(Math.cos(w) * r, y, Math.sin(w) * r)); put(P[i], i, bins); }
  for (let i = 0; i < N; i++) {
    const d = P[i], h = heightTo(d.x, d.y, d.z), s = lean(d, up, 2).dot(d); let c = 1; if (h < 0.7 || h > 15 || s < 0.90 || onSalt(d) || bogAt(d.x, d.y, d.z) > 0.08 || (coldAt(d.x, d.y, d.z) > 0.05 && pond(d.x, d.y, d.z).s < 7)) { cost[i] = 1e9; continue; }
    for (const [e, m] of off) if (apart(d, e) < m) { c = 1e9; break; } if (c > 1) { cost[i] = c; continue; } let gap = 9; around(d, stones, (o) => { gap = Math.min(gap, apart(d, solid[o][0]) - solid[o][1]); }); if (gap < 1.3) { cost[i] = 1e9; continue; }
    c += 5 * Math.max(0, 1 - (gap - 1.3) / 3.2) ** 2 + 14 * Math.max(0, 0.985 - s) * 6 + (h < 1.4 ? 2.5 : 0) + 0.5 * dunesAt(d.x, d.y, d.z); cost[i] = c;
  }
  const best = (d) => { let b = 0, bd = 9; for (let i = 0; i < N; i++) { const e = P[i].distanceTo(d) + (cost[i] > 1e8 ? 9 : 0.002 * cost[i]); if (e < bd) { bd = e; b = i; } } return b; };
  const path = (a, b) => { const from = new Int32Array(N).fill(-1), g = new Float32Array(N).fill(1e12), heap = [[0, a]]; g[a] = 0; const push = (e) => { heap.push(e); let i = heap.length - 1; while (i && heap[(i - 1) >> 1][0] > heap[i][0]) { const p = (i - 1) >> 1; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const o = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= heap[i][0]) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return o; };
    while (heap.length) { const [, i] = pop(); if (i === b) break; around(P[i], bins, (j) => { if (j === i || cost[j] > 1e8) return; const m = apart(P[i], P[j]); if (m > NEAR) return; const n = g[i] + m * (cost[i] + cost[j]) / 2; if (n < g[j] - 1e-6) { g[j] = n; from[j] = i; push([n + apart(P[j], P[b]), j]); } }); }
    const o = []; for (let i = b; i >= 0; i = from[i]) o.unshift(i); return o[0] === a ? o : null; };
  return VIA.map((via) => {
    const k = via.map(([a, l]) => best(at(a, l))), ring = []; for (let i = 0; i < k.length; i++) { const p = path(k[i], k[(i + 1) % k.length]); if (!p) throw new Error('no way from ' + via[i]); ring.push(...p.slice(0, -1).map((j) => P[j].clone())); }
    // Drawn smooth, as animals walk, but not into anything: a point only moves where it costs no more than before
    const at0 = (d) => { let c = 9e9, m = 9; around(d, bins, (j) => { const e = apart(d, P[j]); if (e < m) { m = e; c = cost[j]; } }); return c; }; for (let n = 0; n < 60; n++) for (let i = 0; i < ring.length; i++) { const q = ring[(i + ring.length - 1) % ring.length], s = ring[(i + 1) % ring.length], d = q.clone().add(s).normalize().lerp(ring[i], 0.35).normalize(); if (at0(d) < Math.max(1.6, at0(ring[i]) + 0.02)) ring[i].copy(d); }
    const out = []; let gone = 1e9; ring.forEach((d, i) => { if (i) gone += apart(d, ring[i - 1]); if (gone > 11) { out.push(d); gone = 0; } }); return out.map((d) => [Math.round(((Math.atan2(d.z, d.y) + 2 * Math.PI) % (2 * Math.PI)) * R * 10) / 10, Math.round(Math.asin(d.x) * R * 10) / 10]);
  });
}
