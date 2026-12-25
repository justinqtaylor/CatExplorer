import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildCreature, instantiate } from '../world/creature.js';
import { clamp, damp, lerp, noise2, smooth, TAU } from '../core/util.js';
import { beads, near, once, skin } from './animals.js';

// Who lives on the beach: crabs, sandpipers, a gull, a seal pup, and what sits in a rock pool. All of them look toward +z.

const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t)));
/** The same part on both sides. `boneR` is the bone of the mirrored one. */
const both = ({ boneR, ...p }) => [p, { ...p, a: [-p.a[0], p.a[1], p.a[2]], ...(p.b ? { b: [-p.b[0], p.b[1], p.b[2]] } : {}), bone: boneR || p.bone }];
const pair = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, [parent, x, y, z]]) => [[k + 'l', { parent: parent + (o[parent] ? 'l' : ''), pos: [x, y, z] }], [k + 'r', { parent: parent + (o[parent] ? 'r' : ''), pos: [-x, y, z] }]]));

/** kind: 0 red, 1 dark violet with red claws. */
export function makeCrab(kind = 0) {
  const zs = [0.026, -0.006, -0.036, -0.060], m = once('crab' + kind, () => {
    const bones = { body: { pos: [0, 0.065, 0] }, ...pair({ arm: ['body', 0.080, 0.066, 0.040], claw: ['arm', 0.124, 0.072, 0.098], tip: ['claw', 0.110, 0.092, 0.136] }), ...pair(Object.fromEntries(zs.map((z, i) => ['leg' + i, ['body', 0.075, 0.06, z]]))) };
    const prims = [{ a: [0.028, 0.066, 0], b: [-0.028, 0.066, 0], r: 0.068, bone: 'body', sq: [1.1, 0.56, 0.86] }, { a: [0.03, 0.056, 0.040], b: [-0.03, 0.056, 0.040], r: 0.022, bone: 'body', sq: [1, 0.9, 1] }, ...both({ a: [0.024, 0.086, 0.046], b: [0.027, 0.112, 0.056], r: 0.0075, r2: 0.0085, bone: 'body', k: 0.006 }),
      ...both({ a: [0.080, 0.064, 0.040], b: [0.126, 0.070, 0.092], r: 0.015, r2: 0.018, bone: 'arml', boneR: 'armr' }), ...both({ a: [0.126, 0.072, 0.100], b: [0.110, 0.080, 0.136], r: 0.027, r2: 0.023, bone: 'clawl', boneR: 'clawr', sq: [0.86, 1.1, 1] }), ...both({ a: [0.102, 0.070, 0.146], b: [0.080, 0.074, 0.184], r: 0.0125, r2: 0.005, bone: 'clawl', boneR: 'clawr' }), ...both({ a: [0.110, 0.096, 0.138], b: [0.082, 0.092, 0.186], r: 0.0125, r2: 0.005, bone: 'tipl', boneR: 'tipr', k: 0.004 }),
      ...zs.flatMap((z, i) => { const w = [0.150, 0.158, 0.150, 0.132][i], f = z * 1.5 - 0.008; return [...both({ a: [0.072, 0.060, z], b: [w, 0.096, f], r: 0.0115, r2: 0.0095, bone: `leg${i}l`, boneR: `leg${i}r`, k: 0.008 }), ...both({ a: [w, 0.096, f], b: [w + 0.052, 0.004, z * 2.1 - 0.012], r: 0.0095, r2: 0.0035, bone: `leg${i}l`, boneR: `leg${i}r`, k: 0.006 })]; })];
    const [shellC, claw, low] = kind ? [[0.095, 0.060, 0.105], [0.40, 0.085, 0.10], [0.34, 0.27, 0.22]] : [[0.62, 0.115, 0.030], [0.72, 0.17, 0.045], [0.82, 0.62, 0.42]];
    return buildCreature({ prims, bones, cell: 0.0056, k: 0.016, skinSoft: 0.004, color: (x, y, z, n, bone) => {
      const arm = /arm|claw|tip/.test(bone), leg = bone.startsWith('leg'), s = noise2(Math.abs(x) * 95 + 7, z * 95 + 7), t = noise2(Math.abs(x) * 260 + 3, z * 260 + y * 200); let c = mix(arm ? claw : shellC, arm ? shellC : claw, smooth(0.5, 0.72, s) * 0.7); c = c.map((v) => v * (0.75 + t * 0.5));
      if (leg) c = mix(c, low, 0.45 * smooth(0.02, 0.0, Math.abs(Math.abs(x) - 0.17)) + 0.25); if (bone === 'body') c = mix(c, low, smooth(-0.15, -0.6, n[1])); if (/claw|tip/.test(bone)) c = mix(c, kind ? [0.82, 0.70, 0.62] : [0.07, 0.03, 0.025], smooth(0.166, 0.178, z)); return c;
    } });
  });
  const { mesh, bones: b } = instantiate(m, once('crabskin', () => skin({ roughness: 0.38 }))), group = new THREE.Group(); group.add(mesh); beads(b.body, [0, 0.065, 0], [0.028, 0.121, 0.058], 0.0125); let ph = Math.random() * 9, up = 0, tuck = 0;
  return { group, bones: b,
    /** s: { v: sideways speed, raise: claws up, snip: 1 while pinching, tuck: legs and claws pulled in } */
    pose(dt, s) {
      up = damp(up, s.raise || 0, 9, dt); tuck = damp(tuck, s.tuck || 0, 14, dt); const w = Math.min(1, Math.abs(s.v) * 2); ph += dt * (2 + Math.abs(s.v) * 17) * Math.sign(s.v || 1); b.body.position.y = 0.065 + Math.abs(Math.sin(ph)) * 0.006 * w + up * 0.018 - tuck * 0.034; b.body.rotation.set(-up * 0.26, 0, Math.sin(ph) * 0.05 * w);
      zs.forEach((z, i) => [['l', 1], ['r', -1]].forEach(([k, d], j) => { const q = ph + i * 1.7 + j * 2.6; b[`leg${i}${k}`].rotation.set(0, Math.cos(q) * 0.10 * w, d * (Math.sin(q) * 0.20 * w + Math.max(0, Math.cos(q)) * 0.22 * w - tuck * 0.55 - up * 0.13)); }));
      const wave = Math.sin(ph * 0.9) * 0.10 * up; for (const [k, d] of [['l', 1], ['r', -1]]) { b['arm' + k].rotation.set(-up * 0.95 + wave * d, d * (up * 0.45 - tuck * 0.75), 0); b['claw' + k].rotation.set(-up * 0.25, d * (-0.35 * tuck + up * 0.12), 0); b['tip' + k].rotation.x = -(0.10 + up * 0.38) * (1 - (s.snip || 0)) - 0.06 * Math.sin(ph * 0.7 + d); }
    } };
}

const wingGeo = (l, w, tip, inner, outer) => { const g = new THREE.PlaneGeometry(1, 1, 16, 3), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, q = 0.5 - p.getY(i), chord = w * (1 - t ** 2.6 * 0.86) * (0.86 + 0.32 * Math.sin(Math.min(1, t * 1.35) * Math.PI)), front = Math.sin(t * Math.PI * 0.62) * w * 0.55 - t * t * w * tip; p.setXYZ(i, t * l, 0.10 * l * Math.sin(t * Math.PI * 0.9) * (1 - q * 0.35), front - q * chord); const k = smooth(0.70, 0.80, t + q * 0.10), e = q > 0.9 && t < 0.72 ? 0.35 : 0; c.push(...mix(mix(inner, outer, k), [0.85, 0.85, 0.85], e)); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; };
/** A pair of wings that are only there while they are open. */
function wings(parent, key, geo, at, [x, y, z]) { const m = once('wm' + key, () => skin({ roughness: 0.6, side: THREE.DoubleSide })), g = once('wg' + key, geo), w = [1, -1].map((s) => { const p = new THREE.Group(), q = new THREE.Mesh(g, m); q.scale.x = s; q.castShadow = true; p.position.set(s * x, y - at[1], z - at[2]); p.add(q); parent.add(p); return p; }); return (open, beat) => { w.forEach((q, i) => { const s = i ? -1 : 1; q.visible = open > 0.04; q.scale.setScalar(0.35 + 0.65 * open); q.rotation.set(0, s * (1 - open) * 1.35, s * beat, 'YXZ'); }); }; }

/** A sanderling: a pale ball on two very quick black legs. */
export function makePiper() {
  const m = once('piper', () => {
    const bones = { body: { pos: [0, 0.115, 0] }, head: { parent: 'body', pos: [0, 0.148, 0.040] }, ...pair({ leg: ['body', 0.016, 0.095, 0], shin: ['leg', 0.016, 0.050, -0.007] }) };
    const prims = [{ a: [0, 0.120, 0.022], b: [0, 0.113, -0.042], r: 0.043, r2: 0.031, bone: 'body', sq: [0.92, 1, 1] }, { a: [0, 0.113, -0.055], b: [0, 0.109, -0.108], r: 0.017, r2: 0.007, bone: 'body', sq: [1.3, 0.55, 1] }, ...both({ a: [0.032, 0.124, 0.010], b: [0.014, 0.116, -0.090], r: 0.022, r2: 0.007, bone: 'body', sq: [0.5, 1, 1] }), { a: [0, 0.138, 0.034], b: [0, 0.160, 0.046], r: 0.029, r2: 0.023, bone: 'head' }, { a: [0, 0.170, 0.050], r: 0.0255, bone: 'head' }, { a: [0, 0.167, 0.070], b: [0, 0.157, 0.113], r: 0.0050, r2: 0.0026, bone: 'head', k: 0.004 },
      ...both({ a: [0.016, 0.095, 0], b: [0.016, 0.050, -0.007], r: 0.0062, r2: 0.0036, bone: 'legl', boneR: 'legr', k: 0.008 }), ...both({ a: [0.016, 0.050, -0.007], b: [0.016, 0.005, 0], r: 0.0036, r2: 0.0030, bone: 'shinl', boneR: 'shinr', k: 0.003 }), ...both({ a: [0.016, 0.0036, -0.003], b: [0.016, 0.0034, 0.018], r: 0.0034, r2: 0.0026, bone: 'shinl', boneR: 'shinr', k: 0.003 })];
    return buildCreature({ prims, bones, cell: 0.0044, k: 0.013, skinSoft: 0.004, color: (x, y, z, n, bone) => { if (/leg|shin/.test(bone) && y < 0.088) return [0.02, 0.02, 0.022]; if (bone === 'head' && z > 0.0755) return [0.018, 0.018, 0.02]; const s = noise2(x * 210 + 9, z * 150 + 9), back = [0.40, 0.33, 0.26].map((v) => v * (s > 0.6 ? 0.34 : 0.75 + s * 0.6)), k = bone === 'head' ? smooth(0.168, 0.178, y + Math.abs(x) * 0.15) * 0.75 : smooth(-0.05, 0.25, n[1] - (0.122 - y) * 9); return mix([0.90, 0.88, 0.84], back, k); } });
  });
  const { mesh, bones: b } = instantiate(m, once('pskin', () => skin({ roughness: 0.75 }))), group = new THREE.Group(); group.add(mesh); group.scale.setScalar(1.35); beads(b.head, [0, 0.148, 0.040], [0.0215, 0.1735, 0.060], 0.0046); const wing = wings(b.body, 'p', () => wingGeo(0.21, 0.085, 0.9, [0.45, 0.39, 0.32], [0.10, 0.09, 0.09]), [0, 0.115, 0], [0.022, 0.130, 0.016]); let ph = Math.random() * 9, peck = 0;
  return { group, bones: b,
    /** s: { v: speed, peck: 0..1, fly: 0..1, look } */
    pose(dt, s) {
      const w = clamp(s.v * 2.2), fly = s.fly || 0; ph += dt * (2 + s.v * 13); peck = damp(peck, s.peck ? 0.62 + Math.sin(ph * 6) * 0.38 : 0, 16, dt); for (const [k, o] of [['l', 0], ['r', Math.PI]]) { const q = Math.sin(ph + o); b['leg' + k].rotation.x = -q * 0.62 * w * (1 - fly) + fly * 1.35 - peck * 0.55; b['shin' + k].rotation.x = Math.max(0, Math.cos(ph + o)) * 0.95 * w * (1 - fly); }
      b.body.rotation.set(peck * 0.55 + w * 0.10 - fly * 0.12, 0, 0); b.body.position.y = 0.115 + Math.abs(Math.sin(ph)) * 0.004 * w; b.head.rotation.set(peck * 0.75 - w * 0.10, s.look || 0, 0, 'YXZ'); wing(fly, Math.sin(ph * 1.35) * 0.85 + 0.1);
    } };
}

/** A western gull, standing: white, slate-backed, and sure of itself. */
export function makeGull() {
  const m = once('gull', () => {
    const bones = { body: { pos: [0, 0.235, 0] }, neck: { parent: 'body', pos: [0, 0.285, 0.085] }, head: { parent: 'neck', pos: [0, 0.390, 0.122] }, jaw: { parent: 'head', pos: [0, 0.396, 0.150] }, ...pair({ leg: ['body', 0.036, 0.175, -0.005] }) };
    const prims = [{ a: [0, 0.245, 0.055], b: [0, 0.232, -0.090], r: 0.090, r2: 0.062, bone: 'body', sq: [0.94, 1, 1] }, ...both({ a: [0.062, 0.262, 0.045], b: [0.040, 0.250, -0.180], r: 0.052, r2: 0.020, bone: 'body', sq: [0.5, 1, 1], k: 0.02 }), ...both({ a: [0.034, 0.250, -0.180], b: [0.010, 0.246, -0.305], r: 0.018, r2: 0.006, bone: 'body', k: 0.01 }), { a: [0, 0.232, -0.130], b: [0, 0.226, -0.245], r: 0.032, r2: 0.024, bone: 'body', sq: [1.3, 0.35, 1] }, { a: [0, 0.285, 0.080], b: [0, 0.372, 0.118], r: 0.062, r2: 0.044, bone: 'neck', k: 0.05 }, { a: [0, 0.405, 0.132], r: 0.0475, bone: 'head', sq: [0.92, 1, 1.05], k: 0.03 },
      { a: [0, 0.406, 0.172], b: [0, 0.402, 0.232], r: 0.0140, r2: 0.0100, bone: 'head', k: 0.008, sq: [0.8, 1, 1] }, { a: [0, 0.401, 0.232], b: [0, 0.391, 0.246], r: 0.0092, r2: 0.0050, bone: 'head', k: 0.004 }, { a: [0, 0.392, 0.165], b: [0, 0.386, 0.226], r: 0.0100, r2: 0.0065, bone: 'jaw', k: 0.003, sq: [0.8, 1, 1] }, ...both({ a: [0.036, 0.178, -0.005], b: [0.036, 0.012, 0.002], r: 0.0110, r2: 0.0078, bone: 'legl', boneR: 'legr', k: 0.012 }), ...both({ a: [0.036, 0.007, -0.008], b: [0.038, 0.006, 0.050], r: 0.0070, r2: 0.0150, bone: 'legl', boneR: 'legr', sq: [1.5, 0.36, 1], k: 0.006 })];
    return buildCreature({ prims, bones, cell: 0.0085, k: 0.03, skinSoft: 0.008, color: (x, y, z, n, bone) => {
      const ax = Math.abs(x); if (bone.startsWith('leg') && y < 0.165) return [0.72, 0.40, 0.33]; if (bone === 'jaw') return z > 0.205 ? [0.72, 0.05, 0.03] : [0.88, 0.52, 0.05]; if (bone === 'head' && z > 0.178) return [0.92, 0.58, 0.06]; if (bone === 'head') { const e = Math.hypot(ax - 0.040, y - 0.415, z - 0.150); return mix([0.90, 0.89, 0.86], [0.75, 0.35, 0.05], smooth(0.0165, 0.013, e)); }
      const k = 0.94 + noise2(x * 60 + 9, z * 60 + y * 30) * 0.12; if (bone === 'body' && z < -0.205 && y > 0.234) return noise2(z * 70, 3) > 0.66 ? [0.8, 0.8, 0.8] : [0.025, 0.025, 0.03]; if (bone === 'body' && z < 0.075 && y > 0.232 && (ax > 0.036 || n[1] > 0.45) && z > -0.21) return mix([0.125, 0.140, 0.165], [0.86, 0.86, 0.86], smooth(0.240, 0.232, y) * 0.8).map((v) => v * k); return [0.88 * k, 0.87 * k, 0.84 * k];
    } });
  });
  const { mesh, bones: b } = instantiate(m, once('gskin', () => skin({ roughness: 0.62 }))), group = new THREE.Group(); group.add(mesh); beads(b.head, [0, 0.390, 0.122], [0.0405, 0.4155, 0.152], 0.0092); const wing = wings(b.body, 'g', () => wingGeo(0.66, 0.21, 0.75, [0.15, 0.165, 0.19], [0.02, 0.02, 0.025]), [0, 0.235, 0], [0.050, 0.275, 0.045]); let ph = Math.random() * 9, open = 0, yaw = 0;
  return { group, bones: b, get look() { return yaw; },
    /** s: { yaw, pitch: where the head points, cry: 0..1, wings: 0..1, fast: beats, walk, dip: bows forward, turn: how quickly the head follows } */
    pose(dt, s) {
      ph += dt * (s.fast || 9); open = damp(open, s.wings || 0, 9, dt); yaw = damp(yaw, s.yaw || 0, s.turn || 7, dt); const w = s.walk || 0, bob = Math.sin(ph * 0.24) * 0.02; b.body.rotation.set((s.dip || 0) * 0.55 - (s.cry || 0) * 0.1 + bob * 0.5, 0, Math.sin(ph * 0.8) * 0.05 * w); b.neck.rotation.set((s.dip || 0) * 0.7 - (s.cry || 0) * 0.30, yaw * 0.45, 0, 'YXZ'); b.head.rotation.set((s.pitch || 0) - (s.cry || 0) * 0.22 + bob, yaw * 0.62, 0, 'YXZ'); b.jaw.rotation.x = (s.cry || 0) * (0.42 + Math.sin(ph * 3) * 0.1);
      const fly = s.legs ? 1 : 0; for (const [k, o] of [['l', 1], ['r', -1]]) b['leg' + k].rotation.x = Math.sin(ph * 0.8) * o * 0.45 * w + fly * 1.3; wing(open, Math.sin(ph) * (0.35 + 0.4 * open) + 0.25);
    } };
}

/** A harbour seal pup, lying on its belly. Mostly eyes. */
export function makeSeal() {
  const m = once('seal', () => {
    const bones = { body: { pos: [0, 0.115, 0] }, neck: { parent: 'body', pos: [0, 0.135, 0.145] }, head: { parent: 'neck', pos: [0, 0.178, 0.262] }, tail: { parent: 'body', pos: [0, 0.095, -0.150] }, feet: { parent: 'tail', pos: [0, 0.066, -0.325] }, ...pair({ fin: ['body', 0.110, 0.066, 0.120] }) };
    const prims = [{ a: [0, 0.128, 0.090], b: [0, 0.118, -0.090], r: 0.138, r2: 0.128, bone: 'body', sq: [1, 0.94, 1] }, { a: [0, 0.110, -0.120], b: [0, 0.070, -0.315], r: 0.122, r2: 0.046, bone: 'tail' }, { a: [0, 0.140, 0.150], b: [0, 0.176, 0.250], r: 0.120, r2: 0.098, bone: 'neck' }, { a: [0, 0.194, 0.300], r: 0.103, bone: 'head', sq: [1, 0.95, 1] }, ...both({ a: [0.027, 0.164, 0.382], r: 0.037, bone: 'head', k: 0.03 }), { a: [0, 0.142, 0.362], r: 0.032, bone: 'head', k: 0.03 }, { a: [0, 0.186, 0.398], r: 0.020, bone: 'head', k: 0.02 },
      ...both({ a: [0.112, 0.066, 0.125], b: [0.182, 0.026, 0.062], r: 0.036, r2: 0.026, bone: 'finl', boneR: 'finr', sq: [1, 0.6, 1.25], k: 0.035 }), ...both({ a: [0.182, 0.024, 0.060], b: [0.200, 0.016, -0.012], r: 0.027, r2: 0.016, bone: 'finl', boneR: 'finr', sq: [1.1, 0.5, 1], k: 0.02 }), ...both({ a: [0.020, 0.066, -0.325], b: [0.062, 0.058, -0.432], r: 0.026, r2: 0.034, bone: 'feet', sq: [0.95, 0.42, 1], k: 0.02 })];
    return buildCreature({ prims, bones, cell: 0.0115, k: 0.05, skinSoft: 0.014, color: (x, y, z, n, bone) => {
      const ax = Math.abs(x), f = noise2(x * 24 + 9, z * 24 + y * 17 + 9), g = noise2(x * 62 + 4, z * 62 + y * 50 + 4); let c = mix([0.62, 0.57, 0.49], [0.40, 0.385, 0.365], smooth(0.05, 0.75, n[1])); c = mix(c, [0.145, 0.135, 0.13], smooth(0.60, 0.68, f * 0.42 + g * 0.58 + 0.02) * smooth(-0.4, 0.3, n[1]) * (bone === 'head' ? 0.55 : 0.9)); c = c.map((v) => v * (0.9 + g * 0.2));
      if (bone === 'head') { c = mix(c, [0.68, 0.62, 0.53], smooth(0.335, 0.375, z) * 0.8); c = mix(c, [0.70, 0.65, 0.57], 0.5 * smooth(0.034, 0.020, Math.hypot(ax - 0.045, y - 0.246, z - 0.365))); if (z > 0.400 && Math.hypot(ax * 0.85, y - 0.194) < 0.0165) c = [0.02, 0.018, 0.018]; c = mix(c, [0.10, 0.075, 0.07], 0.7 * smooth(0.0052, 0.001, Math.abs(y - 0.160 + ax * 0.28)) * smooth(0.392, 0.402, z)); } if (/fin|feet/.test(bone)) c = c.map((v) => v * 0.72); return c;
    } });
  });
  const { mesh, bones: b } = instantiate(m, once('sealskin', () => skin({ roughness: 0.5, color: 0xa39c94, envMapIntensity: 0.45 }))), group = new THREE.Group(); group.add(mesh); const eyes = beads(b.head, [0, 0.178, 0.262], [0.0500, 0.2140, 0.3800], 0.0215);
  const hairs = once('sealhair', () => mergeGeometries([1, -1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => { const g = new THREE.CylinderGeometry(0.0004, 0.0009, 0.075, 3).translate(0, 0.0375, 0); g.rotateZ(-s * (1.35 + i * 0.10)); g.rotateY(-s * (0.15 + (i % 2) * 0.3)); return g.translate(s * 0.045, 0.164 - 0.178 - (i % 3) * 0.008, 0.402 - 0.262 - (i % 2) * 0.008); })))), h = new THREE.Mesh(hairs, once('sealhairm', () => new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.6 }))); b.head.add(h); let blink = 2, wake = 0, t = Math.random() * 9, roll = 0;
  return { group, bones: b, get awake() { return wake; },
    /** s: { awake: 0..1, yaw, pitch: where it looks, wag: hind flippers, roll: onto its side, cry } */
    pose(dt, s) {
      t += dt; wake = damp(wake, s.awake || 0, 3, dt); roll = damp(roll, s.roll || 0, 3, dt); const br = Math.sin(t * 1.5) * 0.5 + 0.5; b.body.scale.set(1 + br * 0.016, 1 + br * 0.022, 1); group.rotation.z = roll * 0.9; b.neck.rotation.set(lerp(0.20, -0.24, wake) + (s.pitch || 0) * 0.4, (s.yaw || 0) * 0.45, 0, 'YXZ'); b.head.rotation.set(lerp(0.12, -0.06, wake) + (s.pitch || 0) * 0.6 - (s.cry || 0) * 0.35, (s.yaw || 0) * 0.65, wake < 0.5 ? 0.08 : Math.sin(t * 0.7) * 0.10 * wake, 'YXZ');
      const w = s.wag || 0; b.tail.rotation.set(-0.10 * w, Math.sin(t * 7) * 0.12 * w, 0); b.feet.rotation.set(-0.35 * w, Math.sin(t * 7 - 0.8) * 0.35 * w, 0); b.finl.rotation.z = Math.max(0, Math.sin(t * 9)) * 0.7 * w; b.finr.rotation.z = -Math.max(0, Math.sin(t * 9 + 0.5)) * 0.7 * w; blink -= dt; if (blink < -0.12) blink = 1.6 + Math.random() * 3; eyes.scale.y = Math.max(0.10, blink < 0 ? 0.10 : smooth(0.25, 0.7, wake)); eyes.position.z = 0.380 - 0.262;
    } };
}

/** The bright orange fish of this coast, a young and rather small one. */
export function makeGaribaldi() {
  const m = once('gari', () => buildCreature({ cell: 0.0062, k: 0.014, skinSoft: 0.006, bones: { body: { pos: [0, 0, 0] }, tail: { parent: 'body', pos: [0, 0, -0.045] } }, prims: [{ a: [0, 0, 0.040], b: [0, 0, -0.022], r: 0.030, r2: 0.038, bone: 'body', sq: [0.5, 1, 1] }, { a: [0, 0, -0.030], b: [0, 0, -0.085], r: 0.033, r2: 0.012, bone: 'tail', sq: [0.45, 1, 1] }, { a: [0, 0, -0.085], b: [0, 0.036, -0.125], r: 0.010, r2: 0.013, bone: 'tail', sq: [0.4, 1, 1], k: 0.008 }, { a: [0, 0, -0.085], b: [0, -0.036, -0.125], r: 0.010, r2: 0.013, bone: 'tail', sq: [0.4, 1, 1], k: 0.008 }, { a: [0, 0.036, 0.018], b: [0, 0.050, -0.040], r: 0.010, r2: 0.013, bone: 'body', sq: [0.35, 1, 1], k: 0.01 }, { a: [0, -0.034, -0.005], b: [0, -0.050, -0.036], r: 0.010, r2: 0.011, bone: 'body', sq: [0.35, 1, 1], k: 0.01 }],
    color: (x, y, z) => { if (near(x, y, z, [0.0135, 0.008, 0.049], 0.0068)) return [0.01, 0.01, 0.01]; const spot = noise2(z * 130 + 9, y * 130 + 9); return spot > 0.82 && z < 0.03 ? [0.10, 0.36, 0.85] : mix([1.0, 0.24, 0.01], [1.0, 0.42, 0.04], smooth(0.02, -0.02, y)); } }));
  const { mesh, bones } = instantiate(m, once('gariskin', () => skin({ roughness: 0.32, emissive: 0x240600 }))), group = new THREE.Group(); group.add(mesh); mesh.castShadow = false; return { group, bones };
}

/** Five arms and no opinion. kind: 0 orange, 1 violet. A plain shape, for scattering about. */
export function starfish(kind) { return once('star' + kind, () => buildCreature({ cell: 0.0075, k: 0.02, bones: { body: { pos: [0, 0, 0] } }, prims: Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU + 0.3; return { a: [0, 0.012, 0], b: [Math.cos(a) * 0.088, 0.006, Math.sin(a) * 0.088], r: 0.024, r2: 0.009, bone: 'body', sq: [1, 0.62, 1] }; }), color: (x, y, z) => { const s = noise2(x * 300 + 9, z * 300 + 9), c = kind ? [0.27, 0.085, 0.25] : [0.80, 0.24, 0.045]; return s > 0.62 ? mix(c, [0.95, 0.74, 0.58], 0.6) : c.map((v) => v * (0.8 + s * 0.4)); } }).geo); }

/** A sea anemone: a ring of soft fingers that all fold in when something touches them. hue: 0 green, 1 pink. */
export class Anemone {
  constructor(hue = 0) {
    this.n = 44; this.open = 1; this.want = 1; this.t = Math.random() * 9; this.o = new THREE.Object3D(); this.group = new THREE.Group(); const [a, b] = hue ? [[0.75, 0.22, 0.30], [0.95, 0.70, 0.68]] : [[0.055, 0.30, 0.17], [0.40, 0.85, 0.48]];
    const g = once('tentacle' + hue, () => { const q = new THREE.CylinderGeometry(0.0022, 0.0065, 0.075, 6, 5).translate(0, 0.0375, 0), p = q.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.075; p.setZ(i, p.getZ(i) + t * t * 0.022); c.push(...mix(a, b, t)); } q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.computeVertexNormals(); return q; });
    this.arms = new THREE.InstancedMesh(g, once('tentm', () => skin({ roughness: 0.35 })), this.n); this.arms.frustumCulled = false; const col = new THREE.Mesh(once('ancol', () => new THREE.SphereGeometry(0.05, 18, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.62, 1)), once('ancm' + hue, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(...a).multiplyScalar(0.7), roughness: 0.4 }))); this.col = col; this.group.add(col, this.arms); this.#lay();
  }
  #lay() { const k = this.open, O = this.o; for (let i = 0; i < this.n; i++) { const r = i % 3, a = i * 2.39996, s = Math.sin(this.t * 1.1 + i * 0.7) * 0.10 * k; O.position.set(Math.sin(a) * (0.014 + r * 0.013) * (0.5 + k * 0.5), 0.022 + (2 - r) * 0.003, Math.cos(a) * (0.014 + r * 0.013) * (0.5 + k * 0.5)); O.rotation.set(lerp(-0.55, 0.30 + r * 0.42, k) + s, a, 0, 'YXZ'); O.scale.set(1, lerp(0.22, 1, k), 1); O.updateMatrix(); this.arms.setMatrixAt(i, O.matrix); } this.arms.instanceMatrix.needsUpdate = true; this.col.scale.set(lerp(0.85, 1, k), lerp(1.35, 1, k), lerp(0.85, 1, k)); }
  update(dt) { this.t += dt; this.open = damp(this.open, this.want, this.want ? 1.2 : 11, dt); this.#lay(); }
}
