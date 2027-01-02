import * as THREE from 'three';
import { rng } from '../../core/util.js';
import { DEN, LANDING, R, apart, at, heightTo, lean, noise3, summit } from './ball.js';
import { SUN, hour, regions } from './hours.js';
import { cushionMaterial, leafMaterial } from './leaves.js';
import { fetchShapes } from './shapes.js';
import { fetchRockSkins, rockMaterial, shapeMaterial } from './stone.js';
import { bare, shuttle, sparse } from './things.js';
import { DUNES, bogAt, coldAt, dunesAt, pond } from './forms.js';
import { layStones } from './warm.js';
import { layBeds } from './beds.js';
import { layBasins, layBurrows, layTowers } from './basins.js';
import { layBog } from './bog.js';
import { layIce } from './ice.js';
import { bunch } from './crystals.js';

// Where everything stands: the places that one can tell apart, all the way around, and the stones in between.

const V = THREE.Vector3, Y = new V(0, 1, 0), up = new V(), o = {};
/** Everything that has to be fetched for it. */
export async function fetchAll(renderer, fine) { const [rocks, shapes, plants] = await Promise.all(['rocks', 'shapes', 'plants'].map((k) => fetchShapes(`planet_${k}.bin`))), skins = fetchRockSkins(renderer, rocks.head, fine); skins.catch(() => {}); return { rocks, shapes, plants, skins /* their pictures take longer, and are only needed when something is drawn */ }; }

/** Which rocks lie where. The same one is never seen twice at the same time (see `pick`). */
const LIE = { noon: ['lens', 'white', 'layers', 'rose', 'smooth', 'prow'], morning: ['back', 'block', 'wedge', 'hulk', 'smooth', 'crag'], dawn: ['pitted', 'mottled', 'prow', 'crumble', 'slab', 'dark'], evening: ['white', 'lens', 'smooth', 'blocks', 'layers', 'rose'], night: ['crag', 'dark', 'slab', 'crumble', 'back', 'mottled'] };

/** A place `m` meters from another, in the direction w */
const round = (d, w, m) => new V(Math.sin(w) * Math.sin(m / R), Math.cos(m / R), Math.cos(w) * Math.sin(m / R)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d));

export function furnish(T, { rocks, shapes, plants }) {
  const r = rng(21), S = shapes.shapes, K = rocks.shapes, solid = (s, mat) => [{ near: s.levels[0], far: s.levels[1], mat }], place = (id, name, d, high) => T.places.push({ id, name, d, high });
  for (const [n, s] of Object.entries(K)) T.kind(n, solid(s, rockMaterial(s.layer)), { fine: 5, reach: 20 });
  const red = shapeMaterial({ a: [0.50, 0.225, 0.120], b: [0.66, 0.40, 0.245], l: 6, k: 0.55, bands: 0.9 }), pale = shapeMaterial({ a: [0.46, 0.36, 0.27], b: [0.72, 0.62, 0.49], l: 6, k: 0.8, bands: 0.8 }), basalt = shapeMaterial({ a: [0.045, 0.047, 0.054], b: [0.105, 0.105, 0.112], l: 7, k: 1.1, bands: 0.5 }), slate = shapeMaterial({ a: [0.105, 0.092, 0.098], b: [0.215, 0.175, 0.168], l: 7, k: 0.7, bands: 0.4 }), mud = shapeMaterial({ a: [0.235, 0.165, 0.110], b: [0.375, 0.330, 0.285], l: 6, k: 1.3, bands: 1.3, deep: 0.7 });
  T.kind('arch', solid(S.arch, red), { reach: 60 }); T.kind('steps', solid(S.steps, basalt), { fine: 2, reach: 45 }); T.kind('needle', solid(S.needle, slate), { reach: 60 }); for (const i of [0, 1, 2]) { T.kind('pillar' + i, solid(S['pillar' + i], pale), { reach: 34 }); T.kind('egg' + i, solid(S['egg' + i], mud), { fine: 4, reach: 24 }); }
  T.kind('shuttle', [{ near: shuttle(), mat: new THREE.MeshStandardMaterial() }], { hidden: true }); T.parked = T.put('shuttle', LANDING, { yaw: 2.5, up: 1.13 });
  place('start', 'Where you began', at(0, 0), 1.4); place('arch', 'The arch', at(152, -24), 9); T.put('arch', at(152, -24), { yaw: 0.5, up: -0.5 });
  /** Lays a rock down so that it leans the way the ground does. `last`: where the last ones of its kind lie. */
  const last = {};
  const rest = (n, d, s, sink) => { (last[n] ||= []).push(d); lean(d, up); const q = new THREE.Quaternion().setFromUnitVectors(Y, d).invert(); up.applyQuaternion(q); const yaw = r() * 6.283, c = Math.cos(yaw), e = Math.sin(yaw), a = up.x * c - up.z * e, b = up.x * e + up.z * c; T.put(n, d, { yaw, s, up: -s * sink, tip: [b * 0.7 + (r() - 0.5) * 0.3, -a * 0.7 + (r() - 0.5) * 0.3] }); };
  // The highest point: a flat stone that stays free, and a few others below it
  { const top = summit(); place('peak', 'The highest point', top, 1.6); /* large enough for what will stand on it, level, and deep in the ground, because the peak is round */ T.put('plate', top, { yaw: 0.7, s: 2.1, up: -0.93, tip: [-0.046, 0.218] }); ['layers', 'white', 'lens', 'prow', 'rose'].forEach((n, i) => rest(n, round(top, i * 1.26 + 0.4, 3.8 + (i % 2) * 1.5), 0.45 + (i % 3) * 0.32, 0.3)); }
  place('stones', 'The standing stones', at(478, -24), 5); for (let i = 0; i < 7; i++) T.put('pillar' + (i % 3), round(at(478, -24), i * 0.898, 7.5), { yaw: i * 1.7, s: 0.72 + r() * 0.42, up: -0.15, tip: [(r() - 0.5) * 0.16, (r() - 0.5) * 0.16] });
  place('lake', 'The lake', at(655, 8), 1.2); for (let i = 0; i < 9; i++) T.put('egg' + ((i * 2) % 3), at(628 + i * 6.2, 24 + Math.sin(i * 1.1) * 3), { yaw: i * 2.1, s: 0.8 + r() * 0.6, up: -0.35, tip: [r() * 0.5, r() * 0.5] });
  place('trees', 'The tall trees', at(806, 26), 6); place('steps', 'The stone steps', at(968, -26), 6); T.put('steps', at(968, -26), { yaw: 1.2 });
  place('balance', 'The balanced rock', at(1130, 22), 6); T.put('block', at(1130, 22), { s: 2.3, up: -0.5, yaw: 0.6 }); T.put('hulk', at(1130, 22), { yaw: 2, s: 3.5, up: 1.55, tip: [0.08, 0.13] });
  place('round', 'The round stones', at(1290, -26), 2); for (let i = 0; i < 24; i++) { const s = 0.32 + r() ** 2 * 1.5; T.put('egg' + (i % 3), round(at(1290, -26), i * 2.4, 1.5 + Math.sqrt(i) * 2.7), { yaw: r() * 6, s, up: -s * (0.15 + r() * 0.5), tip: [r(), r()] }); }
  place('needle', 'The needle', at(1445, 24), 10); T.put('needle', at(1445, 24), { yaw: 0.4 });

  // ---- What grows tall ----
  const G = plants.shapes, bark = (a, b, l, k, bands = 0.8) => shapeMaterial({ a, b, l, k, bands, deep: 0.8, moss: 0.45 }), wood = { sunleaf: bark([0.30, 0.13, 0.085], [0.20, 0.27, 0.085], 10, 2.2, 1.2), parasol: bark([0.42, 0.33, 0.245], [0.58, 0.50, 0.40], 10, 0.8), stilt: bark([0.26, 0.20, 0.165], [0.36, 0.285, 0.23], 10, 1.3), tier: bark([0.56, 0.55, 0.50], [0.68, 0.66, 0.58], 11, 0.9), spire: bark([0.16, 0.19, 0.09], [0.60, 0.44, 0.36], 10, 2) };
  const leaves = { sunleaf: leafMaterial('sunleaf', { sway: 0.05 }), parasol: leafMaterial('parasol', { rough: 0.5, sway: 0.03 }), stilt: leafMaterial('stilt', { rough: 0.8, sway: 0.13 }), reeds: leafMaterial('reeds', { rough: 0.8, sway: 0.16 }), pad: leafMaterial('pad', { rough: 0.42, sway: 0 }), tier: leafMaterial('tier', { rough: 0.55, sway: 0.14 }), spire: leafMaterial('spire', { rough: 0.55, sway: 0.03 }), rush: leafMaterial('rush', { rough: 0.7, sway: 0.05 }), spoon: leafMaterial('spoon', { rough: 0.3, sway: 0.02 }), feather: leafMaterial('feather', { rough: 0.35, sway: 0 }) }, moss = cushionMaterial();
  /* the last two numbers: how thick a branch has to be to be drawn from far away, and from very far */ for (const [n, reach, some, few] of [['sunleaf', 18], ['parasol', 9, 0.08, 0.14], ['stilt', 16, 0.06, 0.085], ['tier', 18], ['spire', 16]]) for (const v of [0, 1, 2]) { const w = G[`${n}${v}_wood`].levels, l = G[`${n}${v}_leaf`].levels; T.kind(n + v, [{ near: w[0], far: w[1], least: some && [bare(w[1], some), bare(w[1], few)], mat: wood[n], wall: n === 'sunleaf' ? w[1] : w[0] }, { near: l[0], far: l[1], least: [sparse(l[1], 2), sparse(l[1], 4)], mat: leaves[n], solid: false }], { reach, fine: n === 'spire' ? 3 : 2 }); }
  for (const v of [0, 1, 2]) { const at_ = (n) => G[n].levels; T.kind('reeds' + v, [{ near: at_(`reeds${v}_leaf`)[0], far: at_(`reeds${v}_leaf`)[1], mat: leaves.reeds, solid: false }], { reach: 12 }); T.kind('pad' + v, [{ near: at_(`pad${v}_leaf`)[0], far: at_(`pad${v}_leaf`)[1], mat: leaves.pad }], { reach: 14, fine: 3, foot: 'soft' }); T.kind('cushion' + v, [{ near: at_(`cushion${v}_wood`)[0], far: at_(`cushion${v}_wood`)[1], mat: moss }], { reach: 12, fine: 4, foot: 'soft' }); }
  const tall = [], any = () => { const z = r() * 2 - 1, w = r() * Math.PI * 2, l = Math.sqrt(1 - z * z); return new V(l * Math.sin(w), z, l * Math.cos(w)); }, toSun = (d) => { up.copy(SUN).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d).invert()); return Math.atan2(up.x, up.z); };
  /** Hardly anything stands in the sand, only around the water in the middle of it */ const pool = new V(...DUNES.pool), sand = (d, some = 0) => dunesAt(d.x, d.y, d.z) > 0.12 && r() > some, oasis = (d) => { const m = apart(pool, d); return m > 9 && m < 21; };
  const wide = { sunleaf: 2.6, parasol: 3.6, stilt: 3.2, tier: 2.4, spire: 0.9 }, grow = (n, d, s = 0.8 + r() * 0.45) => { tall.push(d); T.put(n + Math.floor(r() * 3), d, { yaw: n === 'sunleaf' ? toSun(d) + (r() - 0.5) * 0.5 : r() * 6.283, s, up: n === 'spire' ? 0 : n === 'parasol' ? -0.12 - 0.85 * s * Math.tan(Math.acos(Math.min(1, lean(d, up).dot(d)))) /* its foot is wide and round, and on a slope one would see under it */ : -0.12 }); };
  for (let i = 0; i < 9; i++) grow('tier', i ? round(at(806, 26), i * 0.86 + r() * 0.3, 5.5 + r() * 8) : at(806, 26), 0.85 + r() * 0.4);
  /** Not on the ice, and not too close to it */ const ice = (d, m) => coldAt(d.x, d.y, d.z) > 0.2 && pond(d.x, d.y, d.z).s < m;
  /** Is there room for something `m` meters wide? */
  const room = (d, m, gap) => !ice(d, m + 0.5) && Math.abs(Math.asin(d.x)) * R > 6.5 + m && apart(LANDING, d) > 13 + m && !T.places.some((p) => apart(p.d, d) < 11 + m) && !tall.some((e) => apart(e, d) < gap);
  for (let i = 0, n = 0; n < 1000 && i < 16000; i++) {
    const d = any(), h = heightTo(d.x, d.y, d.z); if (h < -0.7 || h > 21) continue; regions(hour(d) + noise3(d.x * 6, d.y * 6, d.z * 6) * 24, o); let k = r(), a = 'tier'; for (const [q, name] of [[o.noon, 'parasol'], [o.morning, 'sunleaf'], [o.dawn, 'spire'], [o.evening, 'stilt']]) if ((k -= q) < 0) { a = name; break; }
    const grove = noise3(d.x * 8 + 4, d.y * 8, d.z * 8), gap = (a === 'spire' ? 3 : a === 'parasol' ? 9 : 6.5) + 13 * Math.max(0, 0.25 - grove) * (0.4 + r()); if ((a === 'stilt' ? h > 3.2 && r() < 0.75 : h < 0.45) || lean(d, up).dot(d) < 0.9 || apart(LANDING, d) < 27 || (sand(d) && !oasis(d)) || !room(d, wide[a], oasis(d) ? 5 : gap) || (a === 'tier' && (ice(d, 9) || coldAt(d.x, d.y, d.z) > 0.3 + r() * 0.9))) continue; grow(a, d); n++;
    if (a === 'spire') for (let j = Math.floor(r() * 4); j > 0; j--) { const e = round(d, r() * 6.283, 1.2 + r() * 2.2); if (room(e, 1, 1) && heightTo(e.x, e.y, e.z) > 0.4) grow(a, e, 0.4 + r() * 0.6); }
  }
  const bog = (d) => bogAt(d.x, d.y, d.z) > 0.25; // what grows there comes from bog.js
  // Reeds along the water, pads on it, and cushions wherever it is dry
  for (let i = 0, n = 0; n < 420 && i < 40000; i++) { const d = any(), h = heightTo(d.x, d.y, d.z); if (h < -0.35 || h > 0.75 || bog(d)) continue; const e = regions(hour(d), o); if (r() > e.evening * 1.2 + e.morning * 0.6 + e.dawn * 0.6 + e.night * 0.25 + e.noon * 0.3 || noise3(d.x * 15, d.y * 15, d.z * 15 + 4) < 0 || !room(d, 0.8, 1.3)) continue; T.put('reeds' + Math.floor(r() * 3), d, { yaw: r() * 0.7, s: 0.6 + r() * 0.5 }); n++; }
  { const P = []; for (let i = 0, n = 0; n < 420 && i < 40000; i++) { const d = any(), h = heightTo(d.x, d.y, d.z), s = 0.28 + r() ** 1.6 * 0.62, e = regions(hour(d), o); if (h > -0.3 || bog(d) || r() > 0.15 + e.evening + e.night * 0.7 + e.morning * 0.6 || noise3(d.x * 13 + 3, d.y * 13, d.z * 13) < 0.10 || Math.abs(Math.asin(d.x)) * R < 5 || P.some(([p, q]) => apart(p, d) < (q + s) * 1.06)) continue; P.push([d, s]); T.put('pad' + Math.floor(r() * 3), d, { yaw: r() * 6.283, s, up: -h + 0.004 }); n++; } }
  for (let i = 0, n = 0; n < 640 && i < 20000; i++) { const d = any(), h = heightTo(d.x, d.y, d.z), s = 0.3 + r() ** 2 * 1.05; if (h < 0.7 || noise3(d.x * 12, d.y * 12 + 2, d.z * 12) < 0.05 || lean(d, up).dot(d) < 0.85 || sand(d) || bog(d) || !room(d, s, 2.2)) continue; T.put('cushion' + Math.floor(r() * 3), d, { yaw: r() * 6.283, s, up: -0.04 }); n++; }

  // Loose rocks everywhere else. A lane along the way straight ahead stays free, to have one line on which nothing is in the way, and so does the ground around the shuttle
  const free = (d, m) => Math.abs(Math.asin(d.x)) * R > m && apart(LANDING, d) > 13 + m * 0.4 && !T.places.some((p) => apart(p.d, d) < 11 + m * 0.5), pick = (d) => { regions(hour(d) + noise3(d.x * 6, d.y * 6, d.z * 6) * 26, o); let k = r(), name = 'night'; for (const n in LIE) if ((k -= o[n]) < 0) { name = n; break; } const L = LIE[name], q = Math.floor(r() * L.length); for (let i = 0; i < L.length; i++) { const n = L[(q + i) % L.length]; if (!(last[n] || []).some((e) => apart(e, d) < 48)) return n; } return null; };
  for (let i = 0, n = 0; n < 620 && i < 9000; i++) {
    const z = r() * 2 - 1, w = r() * Math.PI * 2, l = Math.sqrt(1 - z * z), d = new V(l * Math.sin(w), z, l * Math.cos(w)), h = heightTo(d.x, d.y, d.z), s = 0.35 + r() ** 3.2 * 2.5; if (!free(d, 7 + s) || ice(d, s * 1.4 + 1) || h < 0.15 || noise3(d.x * 9, d.y * 9, d.z * 9) < -0.08 + r() * 0.2 || sand(d, 0.1)) continue; const a = pick(d); if (!a) continue; rest(a, d, s, 0.17 + r() * 0.25); n++;
    for (let k = Math.floor(r() * 3.6 - 0.6), j = 0; j < k; j++) { const e = round(d, r() * 6.283, s * 1.15 + 0.3 + r() * 1.6), b = pick(e), t = Math.max(0.16, s * (0.18 + r() * 0.4)); if (b && free(e, 6.5 + t) && !ice(e, t * 1.4 + 0.5)) rest(b, e, t, 0.1 + r() * 0.2); }
  }
  // The low wall of rock on the far side of the mountain: nothing grows in front of the opening, and a few blocks have come down beside it
  { const d = (x, z) => DEN.from(x, 0, z, new V()).normalize(); for (const [x, m] of [[27, 4.6], [31, 4.6], [35, 4.2], [39, 3.4]]) T.clear(d(x, 1), m); for (const [n, x, z, s, sink] of [['hulk', 29.3, -5.2, 1.5, 0.3], ['crag', 29.6, 6.6, 1.25, 0.28], ['block', 31.6, -3.7, 0.55, 0.25], ['slab', 32.4, 5.2, 0.6, 0.2], ['wedge', 27.2, 10.5, 1.7, 0.35], ['back', 27.6, -11, 1.9, 0.35], ['dark', 33.4, -5.6, 0.32, 0.2], ['crumble', 30.4, 4.2, 0.36, 0.2]]) if (K[n]) rest(n, d(x, z), s, sink);
    // The crystals from inside come through the slope here and there. They get larger toward the opening, so somebody who stands at the top sees where there is something
    const ice = new THREE.MeshPhysicalMaterial({ color: 0xc4d6d8, roughness: 0.10, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.05, emissive: 0x3f7f92, emissiveIntensity: 0.22, transparent: true, opacity: 0.86 }); [[3, 17, 0.46, 0.062, 0.40, 1.10], [4, 24, 0.80, 0.075, 0.60, 0.86]].forEach(([seed, count, wide, thin, spread, tall], i) => T.kind('gleam' + i, [{ near: bunch(seed, { count, wide, thin, spread, tall }), far: bunch(seed, { count, wide, thin, spread, tall, plain: true }), mat: ice }], { fine: 5, reach: 30 }));
    for (const [k, x, z, s] of [[1, 36.2, -4.6, 1.5], [0, 37.4, 6.4, 1.8], [0, 40.6, -3.6, 0.8], [1, 25.2, 4.4, 1.9], [0, 24.6, -3.2, 2.1], [0, 20.5, 6.6, 1.3], [1, 15.6, 2.6, 1.0], [0, 9.6, 5.2, 0.9], [1, 3.4, 1.8, 0.65], [0, -2.6, 4.0, 0.55]]) { T.clear(d(x, z), 0.5 + s * 0.5); rest('gleam' + k, d(x, z), s, 0.06); } }
  layBasins(T); layTowers(T); layBurrows(T); layStones(T, S); layBeds(T, { moss, leaves, mud }); layBog(T, G, { moss, leaves }, tall); layIce(T, G, leaves.feather);
}
