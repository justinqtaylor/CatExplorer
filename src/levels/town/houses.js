import * as THREE from 'three';
import { rng } from '../../core/util.js';
import { K, townMaterial } from './matter.js';
import { Bag, block, C, drum, Face, WHITE } from './kit.js';
import { LOOKS } from './looks.js';
import { Signs } from './signs.js';
import { SPECIAL } from './hall.js';

// Builds the houses out of the measured data (tools/town/make.py): each is a few boxes with their own roofs. The fronts of the middle of town are in looks.js.
// House: [x, z, turn, base, way to the street, distance to it, 0 Commercial / 1 Bradford, shop, year, number, parts]; part: [x, z, half x, half z, eave, ridge, kind], in the axes of the house.
const quarter = Math.PI / 2;
const CEDAR = ['#9a948a', '#8b857b', '#a39c92', '#958a78', '#aba294', '#8f8574'].map(C), BOARD = ['#efece4', '#efece4', '#efece4', '#ebe6d8', '#e4dfcf', '#d3d8d6', '#ddd4b6', '#c0c9c2', '#e2d3c6', '#b3bec3', '#9a6a5c', '#8c979b'].map(C), ROOF = ['#5a5753', '#66615b', '#4b4a4c', '#6f675e', '#574f4a'].map(C);
const DOORS = ['#3c5a4e', '#7d4038', '#35495c', '#c0a060', '#3a3a3c', '#5a4a5e', '#4d777a', '#8a7a62'].map(C), SHUT = ['#2c3a33', '#2b3540', '#2b2b2d', '#5a3430'].map(C), AWN = ['#3a5270', '#7c3a36', '#416252', '#b8935a', '#3b3b40', '#d8d2c4'].map(C), PIER = C('#8f8371'), TUBE = C('#2c2826');

export function buildHouses(level, town) {
  const S = 60, bags = new Map(), bag = (x, z) => { const k = Math.floor(x / S) + ',' + Math.floor(z / S); if (!bags.has(k)) bags.set(k, new Bag()); return bags.get(k); }, _ = (bag.all = () => bags.values()), ph = level.physics, signs = (level.signs = new Signs()), flags = (level.flags = []), blooms = (level.blooms = []); for (const id in LOOKS) if (LOOKS[id].parts) town.houses[id][10] = LOOKS[id].parts;
  // Every part in the map, to know which walls are hidden behind another one
  const cell = new Map(), mine = new Map(); for (const h of town.houses) { const c = Math.cos(h[2]), s = Math.sin(h[2]); for (const p of h[10]) { const q = { x: h[0] + p[0] * c + p[1] * s, z: h[1] - p[0] * s + p[1] * c, c, s, hx: p[2], hz: p[3], top: h[3] + p[4], h, p }; mine.set(p, q); const r = Math.hypot(p[2], p[3]) + 1; for (let i = Math.floor((q.x - r) / 12); i <= Math.floor((q.x + r) / 12); i++) for (let j = Math.floor((q.z - r) / 12); j <= Math.floor((q.z + r) / 12); j++) { const k = i * 4096 + j; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); } } }
  const covered = (x, z, y, me) => (cell.get(Math.floor(x / 12) * 4096 + Math.floor(z / 12)) || []).some((q) => { if (q === me || q.top < y) return false; const dx = x - q.x, dz = z - q.z; return Math.abs(dx * q.c - dz * q.s) < q.hx && Math.abs(dx * q.s + dz * q.c) < q.hz; });
  const env = { H: level.heightAt, B: null, signs, flags, blooms, ph };
  town.houses.forEach((h, id) => {
    if (SPECIAL.has(id)) return;
    const front_ = (at, half, si, ax, az) => { const o = at(0, 0), c = Math.cos(h[2]), s = Math.sin(h[2]), right = [ax * c + az * s, -ax * s + az * c], f = new Face({ ...env, B: bag(h[0], h[1]) }, [o[0], o[2]], right, half, 0), g = []; for (let u = -half; u <= half; u += 0.8) { const q = f.at(u, 0, 0.5); g.push(level.heightAt(q[0], q[2])); } g.sort((a, b) => a - b); f.base = g[Math.floor(g.length * 0.6)] + 0.03; f.trim = LOOKS[id].trim ? C(LOOKS[id].trim) : WHITE; return f; };
    const R = rng(id * 7 + 11), L = LOOKS[id], own = (v, other) => (v ? C(v) : other), cedar = R() < (h[7] ? 0.45 : 0.6), wall0 = own(L?.wall?.[1], cedar ? R.pick(CEDAR) : R.pick(BOARD)), kind0 = L?.wall ? L.wall[0] : cedar ? K.shingle : K.board, roof = own(L?.roof, R.pick(ROOF)), trim = own(L?.trim, WHITE), door = R.pick(DOORS), shut = L ? own(L.shut, null) : R() < 0.45 ? R.pick(SHUT) : null, near = h[5] < 60, B = bag(h[0], h[1]), base = h[3], c = Math.cos(h[2]), s = Math.sin(h[2]);
    let front = null; // the wall that looks at the street: on it are the door and the shop
    h[10].forEach((p, pi) => {
      const [px, pz, hx, hz, eave, ridge, rk] = p, me = mine.get(p), other = L?.walls?.[pi], wall = other ? C(other[1]) : wall0, kind = other ? other[0] : kind0, low = base - 0.7, y1 = base + eave, y2 = base + ridge, W = (x, y, z) => [h[0] + (px + x) * c + (pz + z) * s, y, h[1] - (px + x) * s + (pz + z) * c];
      // Four walls, each seen from outside with x running to the right
      const sides = [[0, hz, 1, 0, hx], [0, -hz, -1, 0, hx], [hx, 0, 0, -1, hz], [-hx, 0, 0, 1, hz]];
      const cuts = []; // openings go deeper than the wall: recessed doors, galleries
      sides.forEach(([ox, oz, ax, az, half], si) => {
        const mineFace = L?.faces?.find((q) => q[0] === pi && q[1] === si);
        const nx = si < 2 ? 0 : si === 2 ? 1 : -1, nz = si === 0 ? 1 : si === 1 ? -1 : 0, at = (u, y, out = 0) => W(ox + ax * u + nx * out, y, oz + az * u + nz * out), gable = (rk === 1 && si > 1) || (rk === 2 && si < 2), H = y1 - low;
        const holes = mineFace?.[3] || [], face = mineFace && front_(at, half, si, ax, az); if (face) face.holes = holes; if (!holes.length) B.quad(at(-half, low), at(half, low), at(half, y1), at(-half, y1), [[0, 0], [half * 2, 0], [half * 2, H], [0, H]], wall, kind); else pierce(face, half, y1 - face.base, holes, wall, kind, low - face.base); if (holes.length) cuts.push([si, half, face, holes]); if (gable) B.quad(at(-half, y1), at(half, y1), at(0, y2), at(0, y2), [[0, H], [half * 2, H], [half, H + y2 - y1], [half, H + y2 - y1]], wall, kind);
        if (!near) return; if (face) { for (const e of [-1, 1]) face.box(e * half - 0.07 - e * 0.07, e * half + 0.07 - e * 0.07, low - face.base, y1 - face.base, 0, 0.035, trim); mineFace[2](face, half, y1 - face.base, R); return; } const O = (u, y) => { const q = at(u, y, 0.5); return covered(q[0], q[2], y, me); };
        for (const e of [-1, 1]) { const w = 0.13; if (!O(e * (half - 0.2), y1 - 0.4)) B.quad(at(e * half - (e > 0 ? w : 0), low, 0.03), at(e * half + (e > 0 ? 0 : w), low, 0.03), at(e * half + (e > 0 ? 0 : w), y1, 0.03), at(e * half - (e > 0 ? w : 0), y1, 0.03), [[0, 0], [w, 0], [w, H], [0, H]], trim, K.paint); }
        const box = (u0, u1, v0, v1, o, col, k = K.paint, uv = null) => { // a board that stands `o` out of the wall, with its edges
          B.quad(at(u0, v0, o), at(u1, v0, o), at(u1, v1, o), at(u0, v1, o), uv || [[0, 0], [u1 - u0, 0], [u1 - u0, v1 - v0], [0, v1 - v0]], col, k); if (o < 0.035) return; const z = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]];
          B.quad(at(u0, v1, o), at(u1, v1, o), at(u1, v1, 0), at(u0, v1, 0), z, col, K.paint); B.quad(at(u0, v0, 0), at(u1, v0, 0), at(u1, v0, o), at(u0, v0, o), z, col, K.paint); B.quad(at(u0, v0, 0), at(u0, v0, o), at(u0, v1, o), at(u0, v1, 0), z, col, K.paint); B.quad(at(u1, v0, o), at(u1, v0, 0), at(u1, v1, 0), at(u1, v1, o), z, col, K.paint);
        };
        const glass = (u, y, w, t, nxp, nyp) => { const a = w / 2, f = 0.1; box(u - a - f, u + a + f, y - f, y + t + f, 0.05, trim); box(u - a, u + a, y, y + t, 0.056, trim, K.pane, [[0, 0], [nxp, 0], [nxp, nyp], [0, nyp]]); box(u - a - f - 0.03, u + a + f + 0.03, y - f - 0.05, y - f, 0.11, trim); if (shut) for (const e of [-1, 1]) box(u + e * (a + f + 0.19) - 0.17, u + e * (a + f + 0.19) + 0.17, y - 0.04, y + t + 0.04, 0.045, shut); };
        const way = h[4] - h[2], toStreet = !L?.faces && Math.sin(way) * nx + Math.cos(way) * nz > 0.72, story = eave / Math.max(1, Math.round(eave / 2.75)), n = Math.max(1, Math.round(eave / 2.75)); let first = 0;
        if (toStreet && half > 1.1 && !O(0, base + 1.5) && (!front || (front === 1 && h[7]))) {
          front = 1; first = 1; if (h[7] && h[5] < 26 && eave > 2.7) { // a shop: large panes, a door between them, a board for the name, and often an awning
            const shop = R.pick([K.goods, K.goods, K.clothes, K.gallery, K.cafe, K.books]), m = Math.min(half - 0.35, 5.2), d = 0.55; box(-d, d, base - 0.05, base + 2.15, 0.05, door); box(-d + 0.17, d - 0.17, base + 0.85, base + 2, 0.06, [0, 0.35, 0.5], shop, [[9, 0.85], [9.8, 0.85], [9.8, 2], [9, 2]]); for (const e of [-1, 1]) if (m - d > 0.8) { const a = e < 0 ? -m : d + 0.18, b = e < 0 ? -d - 0.18 : m; box(a - 0.08, b + 0.08, base + 0.42, base + 2.3, 0.06, WHITE); box(a, b, base + 0.5, base + 2.22, 0.066, [0.125, 0.36, 0.5], shop, [[a + 40, 0.5], [b + 40, 0.5], [b + 40, 2.22], [a + 40, 2.22]]); const q = Math.max(1, Math.round((b - a) / 1.5)); for (let i = 1; i < q; i++) box(a + ((b - a) * i) / q - 0.03, a + ((b - a) * i) / q + 0.03, base + 0.5, base + 2.22, 0.09, WHITE); }
            box(-m, m, base + 2.42, base + 2.86, 0.09, R.pick(DOORS)); if (R() < 0.5) { const o = 1.05, col = R.pick(AWN), A = [at(-m, base + 2.2, o), at(m, base + 2.2, o), at(m, base + 2.42, 0.1), at(-m, base + 2.42, 0.1)]; B.quad(...A, [[0, 0], [1, 0], [1, 1], [0, 1]], col, K.paint); B.quad(at(-m, base + 2.02, o), at(m, base + 2.02, o), at(m, base + 2.2, o), at(-m, base + 2.2, o), [[0, 0], [1, 0], [1, 1], [0, 1]], col, K.paint); }
          } else { const u = half > 2.6 ? 0 : -half * 0.4; box(u - 0.6, u + 0.6, base - 0.1, base + 2.25, 0.05, WHITE); box(u - 0.46, u + 0.46, base - 0.05, base + 2.08, 0.06, door); box(u - 0.75, u + 0.75, base + 2.25, base + 2.38, 0.2, WHITE); first = 2; }
        }
        const m = Math.max(1, Math.round((half * 2 - 0.6) / 2.5)), step = (half * 2) / m; if (half < 0.85) return;
        for (let l = 0; l < n; l++) for (let i = 0; i < m; i++) { const u = -half + step * (i + 0.5), y = base + l * story + 0.88, t = Math.min(1.36, story - 1.25); if (t < 0.7 || (l === 0 && first === 1) || (l === 0 && first === 2 && Math.abs(u - (half > 2.6 ? 0 : -half * 0.4)) < 1.2) || O(u, y + 0.7)) continue; if (R() < (toStreet ? 0.04 : 0.22)) continue; glass(u, y, Math.min(0.82, step - 0.5), t, 2, 4); }
        if (gable && y2 - y1 > 2.1 && !O(0, y1 + 0.6)) glass(0, y1 + 0.28, 0.72, Math.min(1.15, y2 - y1 - 1.35), 2, 4);
      });
      // The roof, with a little overhang and a white edge
      const o = near ? 0.24 : 0.1, th = 0.13, slab = (a, b, cc, d, col = roof, k = K.roof) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), dn = (q) => [q[0], q[1] - th, q[2]], z = [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]]; B.quad(a, b, cc, d, [[0, 0], [l, 0], [l, w], [0, w]], col, k); B.quad(dn(d), dn(cc), dn(b), dn(a), z, WHITE, K.paint); B.quad(dn(a), dn(b), b, a, z, WHITE, K.paint); B.quad(dn(b), dn(cc), cc, b, z, WHITE, K.paint); B.quad(dn(d), dn(a), a, d, z, WHITE, K.paint); };
      const cx = me.x, cz = me.z, yaw = h[2], add = (q, tag) => { const k = ph.addBox({ ...q, tag }); k.foot = 'hard'; return k; }, core = (top) => { const r = [hx, hx, hz, hz]; for (const [si, half, f, holes] of cuts) { const deep = Math.max(...holes.map((q) => q[4])); r[[3, 2, 1, 0][si]] -= deep; carve(f, half, top - f.base, holes, deep, low - f.base); } const mx = (r[1] - r[0]) / 2, mz = (r[3] - r[2]) / 2; add({ x: cx + mx * c + mz * s, z: cz - mx * s + mz * c, hx: (r[0] + r[1]) / 2, hz: (r[2] + r[3]) / 2, yaw, top, bottom: low }); };
      if (rk === 0) { slab(W(-hx - o, y1 + th, hz + o), W(hx + o, y1 + th, hz + o), W(hx + o, y1 + th, -hz - o), W(-hx - o, y1 + th, -hz - o)); core(y1 + th); return; }
      core(y1);
      if (rk === 4) { const d = 1.15, a = [W(-hx - o, y1, hz + o), W(hx + o, y1, hz + o), W(hx + o, y1, -hz - o), W(-hx - o, y1, -hz - o)], r = [W(-hx + d, y2, hz - d), W(hx - d, y2, hz - d), W(hx - d, y2, -hz + d), W(-hx + d, y2, -hz + d)]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; slab(a[i], a[j], r[j], r[i], roof, L?.slope || K.roof); } slab(r[0], r[1], r[2], r[3], C('#6f6c68')); add({ x: cx, z: cz, hx: hx - 0.6, hz: hz - 0.6, yaw, top: y2 + th, bottom: y1 }); return; }
      if (rk === 3) { const f = Math.max(0, hx - hz), g = Math.max(0, hz - hx), a = [W(-hx - o, y1, hz + o), W(hx + o, y1, hz + o), W(hx + o, y1, -hz - o), W(-hx - o, y1, -hz - o)], r = [W(-f, y2, g), W(f, y2, g), W(f, y2, -g), W(-f, y2, -g)]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; slab(a[i], a[j], r[j], r[i]); } add({ x: cx, z: cz, hx: hx * 0.55, hz: hz * 0.55, yaw, top: (y1 + y2) / 2, bottom: y1 }); return; }
      const alongX = rk === 1, run = alongX ? hz : hx, len = alongX ? hx : hz, drop = ((y2 - y1) / run) * o;
      for (const e of [-1, 1]) {
        const P = (u, y, v) => (alongX ? W(u, y + th, v) : W(v, y + th, -u)), a = P(-e * (len + o), y1 - drop, e * (run + o)), b = P(e * (len + o), y1 - drop, e * (run + o)), d = P(-e * (len + o), y2, 0), f = P(e * (len + o), y2, 0); slab(a, b, f, d);
        const mx = alongX ? 0 : (e * run) / 2, mz = alongX ? (e * run) / 2 : 0, wx = cx + mx * c + mz * s, wz = cz - mx * s + mz * c, up = [y2 + th, y1 + th]; if (alongX) add({ x: wx, z: wz, hx: len, hz: run / 2, yaw, top: e > 0 ? up : [up[1], up[0]], bottom: [y1 - 0.1, y1 - 0.1] }); else add({ x: wx, z: wz, hx: len, hz: run / 2, yaw: yaw + quarter, top: e > 0 ? up : [up[1], up[0]], bottom: [y1 - 0.1, y1 - 0.1] });
      }
      if (near && pi === (L?.chimneys || 0) && y2 - y1 > 1.4 && (L?.chimney || R() < 0.75)) { const u = L?.chimney ? 0 : (R() - 0.5) * len, q = alongX ? [u, 0] : [0, u], w = 0.32, t = y2 + 0.85, v = (x, y, z) => W(q[0] + x, y, q[1] + z), col = C(L?.chimney ? L.chimney[2] : R() < 0.5 ? '#7a4337' : '#d8d2c6'); [[-w, w, w, w], [w, w, w, -w], [w, -w, -w, -w], [-w, -w, -w, w]].forEach(([x0, z0, x1, z1]) => B.quad(v(x0, y2 - 0.7, z0), v(x1, y2 - 0.7, z1), v(x1, t, z1), v(x0, t, z0), [[0, 0], [w * 2, 0], [w * 2, 1.5], [0, 1.5]], col, K.brick)); B.quad(v(-w, t, w), v(w, t, w), v(w, t, -w), v(-w, t, -w), [[0, 0], [1, 0], [1, 1], [0, 1]], TUBE, K.paint); const k = v(0, 0, 0); add({ x: k[0], z: k[2], hx: w, hz: w, yaw, top: t, bottom: y2 - 0.7 }); }
    });
  });
  level.townMat = townMaterial(); piers(town, bag, ph); monument(level, bag, town.houses[783]); { const [x, z, , y] = town.houses[743], m = town.houses[764]; drum(bag(x, z), x, z, 11.5, 11.5, y - 2, y + 37, '#c9d3d2', K.paint, 28); drum(bag(x, z), x, z, 11.6, 0.5, y + 37, y + 39.6, '#bcc7c6', K.paint, 28); drum(bag(m[0], m[1]), m[0], m[1], 0.55, 0.3, m[3] - 1, m[3] + 32, '#9aa0a0', K.paint, 6); } level.place = { H: level.heightAt, bag, signs, flags, blooms, ph };
}
/** Everything built becomes one shape per square; call when all is in the bags */
export function finishBlocks(level) { for (const b of level.place.bag.all()) { const m = new THREE.Mesh(b.geometry(), level.townMat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; level.scene.add(m); (level.blocks ||= []).push(m); } level.signs.build(level, level.flags); }

/** A wall with openings: the pieces around them, and behind each a niche with its own floor, back and sides */
function pierce(f, half, top, holes, tint, k, low) {
  const us = [-half, half, ...holes.flatMap((q) => [q[0], q[1]])].sort((a, b) => a - b), ys = [low, top, ...holes.flatMap((q) => [q[2], q[3]])].sort((a, b) => a - b), P = (u, y, o) => f.at(u, y, o);
  for (let i = 1; i < us.length; i++) for (let j = 1; j < ys.length; j++) { const a = us[i - 1], b = us[i], c = ys[j - 1], d = ys[j], u = (a + b) / 2, y = (c + d) / 2; if (b - a < 1e-3 || d - c < 1e-3 || holes.some((q) => u > q[0] && u < q[1] && y > q[2] && y < q[3])) continue; f.B.quad(P(a, c, 0), P(b, c, 0), P(b, d, 0), P(a, d, 0), [[a + half, c - low], [b + half, c - low], [b + half, d - low], [a + half, d - low]], tint, k); }
  for (const [a, b, c, d, deep, col] of holes) { const t = col || '#e7e4da', o = -deep; f.quad(P(a, c, o), P(b, c, o), P(b, d, o), P(a, d, o), t); f.quad(P(a, c, 0), P(a, c, o), P(a, d, o), P(a, d, 0), t); f.quad(P(b, c, o), P(b, c, 0), P(b, d, 0), P(b, d, o), t); f.quad(P(a, c, 0), P(b, c, 0), P(b, c, o), P(a, c, o), '#7d6350', K.plank); f.quad(P(a, d, o), P(b, d, o), P(b, d, 0), P(a, d, 0), '#cfcabd'); if (c < 0.6 && b - a < 4.4 && deep < 3) { const g = f.turned((a + b) / 2, o, 0, (b - a) / 2), w = Math.min(1.5, b - a - 0.35), two = w > 1.25; g.door(0, w, Math.min(2.2, d - c - 0.2), '#4a4038', { two, glass: 0.85, y: c, frame: 0.1 }); } }
}
/** The front slice of a house that has openings: solid between and above them */
function carve(f, half, top, holes, deep, low) {
  const us = [-half, half, ...holes.flatMap((q) => [q[0], q[1]])].sort((a, b) => a - b); for (let i = 1; i < us.length; i++) { const a = us[i - 1], b = us[i], u = (a + b) / 2; if (b - a < 0.02) continue; const mine = holes.filter((q) => u > q[0] && u < q[1]).sort((p, q) => p[2] - q[2]); let y = low; for (const q of mine) { f.solid(a, b, y, q[2], -deep, 0); if (deep - q[4] > 0.05) f.solid(a, b, q[2], q[3], -deep, -q[4]); y = q[3]; } f.solid(a, b, y, top, -deep, 0); }
}
const DECK = 2.9;
function piers(town, bag, ph) {
  for (const [w, line] of town.piers) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 12)), yaw = Math.atan2(-(bz - az), bx - ax), y = w > 5 ? DECK : 1.6; if (l < 1) continue;
    for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, B = bag(x, z), hl = l / n / 2; block(B, x, z, yaw, hl, w / 2, y - 0.35, y, PIER, K.plank); ph.addBox({ x, z, hx: hl, hz: w / 2, yaw, top: y, bottom: y - 0.35 }).foot = 'hard'; for (const e of [-1, 1]) block(B, x + Math.sin(yaw) * e * (w / 2 - 0.2), z + Math.cos(yaw) * e * (w / 2 - 0.2), yaw, 0.16, 0.16, -4.5, y + (w > 5 ? 0.9 : 0.7), C('#5d5143'), K.paint); }
  }
}
/** The Pilgrim Monument, 77 m of granite on its hill behind Bradford Street. It is only there to be seen. */
function monument(level, bag, h) {
  const x = h[0], z = h[1], y = h[3], B = bag(x, z), g = C('#b3aa9c'), yaw = h[2], c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c]; block(B, x, z, yaw, 5.2, 5.2, y - 2, y + 6, g, K.stone); block(B, x, z, yaw, 4.2, 4.2, y + 6, y + 53, g, K.stone); block(B, x, z, yaw, 5, 5, y + 53, y + 55.6, g, K.stone);
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) { const q = at(a * 3.5, b * 3.5); block(B, ...q, yaw, a && b ? 0.75 : 0.45, a && b ? 0.75 : 0.45, y + 55.6, y + 62, g, K.stone); } block(B, x, z, yaw, 4.4, 4.4, y + 62, y + 64, g, K.stone); block(B, x, z, yaw, 2.6, 2.6, y + 64, y + 72.5, g, K.stone); block(B, x, z, yaw, 2.9, 2.9, y + 72.5, y + 74, g, K.stone);
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) { let q = at(a * 4.4, b * 4.4); block(B, ...q, yaw, 0.55, 0.55, y + 55.6, y + 57, g, K.stone); q = at(a * 2.4, b * 2.4); block(B, ...q, yaw, 0.4, 0.4, y + 74, y + 77, g, K.stone); } level.physics.addBox({ x, z, hx: 5.2, hz: 5.2, yaw, top: y + 60, bottom: y - 2 });
}
