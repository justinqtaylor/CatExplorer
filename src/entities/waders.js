import * as THREE from 'three';
import { buildCreature, instantiate } from '../world/creature.js';
import { clamp, damp, lerp, noise2, smooth } from '../core/util.js';
import { beads, once, skin } from './animals.js';
import { both, mix, pair, wingGeo, wings } from './shore.js';

// Birds on long legs: the egrets and herons of the salt ponds, and the oystercatchers at the edge of the sea. They look toward +z.

/** Great egret, snowy egret, reddish egret, great blue heron. size 1 is a great egret, one metre tall. */
export const HERONS = {
  great: { size: 1, body: [0.92, 0.92, 0.90], neck: [0.92, 0.92, 0.90], bill: [0.90, 0.50, 0.05], tip: null, leg: [0.022, 0.022, 0.024], foot: [0.022, 0.022, 0.024], wing: [[0.92, 0.92, 0.90], [0.92, 0.92, 0.90]] },
  snowy: { size: 0.66, body: [0.94, 0.94, 0.93], neck: [0.94, 0.94, 0.93], bill: [0.025, 0.025, 0.028], lore: [0.95, 0.70, 0.06], leg: [0.022, 0.022, 0.024], foot: [0.92, 0.66, 0.05], wing: [[0.94, 0.94, 0.93], [0.94, 0.94, 0.93]] },
  reddish: { size: 0.80, body: [0.165, 0.185, 0.215], neck: [0.40, 0.155, 0.085], bill: [0.82, 0.42, 0.40], tip: [0.03, 0.03, 0.03], shaggy: 1, leg: [0.075, 0.095, 0.13], foot: [0.06, 0.07, 0.09], wing: [[0.185, 0.205, 0.235], [0.13, 0.145, 0.17]] },
  blue: { size: 1.26, body: [0.25, 0.30, 0.365], neck: [0.47, 0.42, 0.39], bill: [0.66, 0.46, 0.12], cap: 1, leg: [0.17, 0.145, 0.105], foot: [0.15, 0.13, 0.10], wing: [[0.27, 0.32, 0.385], [0.045, 0.05, 0.065]] },
};
/** The neck as three pieces and a head, each by its angle from upright, forward is positive. */
const NECK = { tall: [0.28, -0.12, 0.06, 0], rest: [0.95, -0.85, 0.12, 0.05], hunch: [1.15, -1.55, 0.35, 0.10], peer: [1.05, 0.30, 0.75, 0.55], strike: [1.75, 1.95, 2.1, 1.95], fly: [1.25, -1.75, 1.35, 0.06] }, REST = [0.519, -0.211, 0.180, 0];

export function makeHeron(kind) {
  const K = HERONS[kind], m = once('heron' + kind, () => {
    const bones = { body: { pos: [0, 0.50, 0] }, n1: { parent: 'body', pos: [0, 0.58, 0.12] }, n2: { parent: 'n1', pos: [0, 0.72, 0.20] }, n3: { parent: 'n2', pos: [0, 0.86, 0.17] }, head: { parent: 'n3', pos: [0, 0.97, 0.19] }, ...pair({ leg: ['body', 0.036, 0.43, -0.02], shin: ['leg', 0.036, 0.235, -0.045] }) }, sh = K.shaggy ? 1.28 : K.cap ? 1.12 : 1;
    const prims = [{ a: [0, 0.520, 0.075], b: [0, 0.468, -0.130], r: 0.082, r2: 0.052, bone: 'body', sq: [0.88, 1, 1] }, { a: [0, 0.462, -0.150], b: [0, 0.428, -0.245], r: 0.032, r2: 0.014, bone: 'body', sq: [1.1, 0.5, 1] }, ...both({ a: [0.056, 0.535, 0.060], b: [0.030, 0.455, -0.205], r: 0.058, r2: 0.018, bone: 'body', sq: [0.45, 1, 1], k: 0.02 }), { a: [0, 0.545, 0.090], b: [0, 0.60, 0.135], r: 0.058, r2: 0.034, bone: 'body', k: 0.03 },
      { a: [0, 0.58, 0.12], b: [0, 0.72, 0.20], r: 0.032 * sh, r2: 0.023 * sh, bone: 'n1' }, { a: [0, 0.72, 0.20], b: [0, 0.86, 0.17], r: 0.022 * sh, r2: 0.0195 * sh, bone: 'n2' }, { a: [0, 0.86, 0.17], b: [0, 0.968, 0.19], r: 0.0195 * sh, r2: 0.0200, bone: 'n3' }, { a: [0, 0.978, 0.186], b: [0, 0.974, 0.222], r: 0.0265, r2: 0.0165, bone: 'head', sq: [0.84, 1, 1], k: 0.012 }, { a: [0, 0.977, 0.226], b: [0, 0.966, 0.345], r: 0.0105, r2: 0.0022, bone: 'head', sq: [0.72, 1, 1], k: 0.005 }, ...(K.cap ? [{ a: [0, 0.992, 0.168], b: [0, 0.962, 0.075], r: 0.0050, r2: 0.0018, bone: 'head', k: 0.006 }] : []),
      ...both({ a: [0.036, 0.440, -0.018], b: [0.036, 0.330, -0.034], r: 0.034, r2: 0.0115, bone: 'legl', boneR: 'legr', k: 0.02 }), ...both({ a: [0.036, 0.330, -0.034], b: [0.036, 0.235, -0.045], r: 0.0090, r2: 0.0086, bone: 'legl', boneR: 'legr', k: 0.006 }), ...both({ a: [0.036, 0.235, -0.045], b: [0.036, 0.008, 0], r: 0.0088, r2: 0.0064, bone: 'shinl', boneR: 'shinr', k: 0.004 }), ...[[0, 0.074], [0.034, 0.060], [-0.034, 0.060], [0, -0.042]].flatMap(([x, z]) => [1, -1].map((s) => ({ a: [s * 0.036, 0.006, 0], b: [s * 0.036 + x, 0.004, z], r: 0.0056, r2: 0.0032, bone: s > 0 ? 'shinl' : 'shinr', k: 0.004 })))];
    return buildCreature({ prims, bones, cell: 0.0078, k: 0.022, skinSoft: 0.012, color: (x, y, z, n, bone) => {
      const s = noise2(x * 120 + 9, z * 60 + y * 90 + 9); if (/leg|shin/.test(bone) && y < 0.335) return y < 0.030 ? K.foot : K.leg; if (bone === 'head' && z > 0.232) return K.tip && z > 0.292 ? K.tip : mix(K.bill, K.bill.map((v) => v * 0.6), smooth(0.300, 0.345, z) * (K.tip ? 0 : 0.6)); if (bone === 'head' && K.lore && z > 0.208 && y > 0.962 && y < 0.986) return K.lore;
      const neck = /^n\d|head/.test(bone); if (K.cap && bone === 'head') return y > 0.984 && Math.abs(x) > 0.007 ? [0.03, 0.03, 0.04] : z < 0.16 ? [0.03, 0.03, 0.04] : [0.86, 0.86, 0.85]; if (K.cap && neck && n[2] > 0.55 && s > 0.45) return [0.10, 0.09, 0.09]; const c = mix(neck ? K.neck : K.body, neck ? K.neck.map((v) => v * 1.5) : K.body.map((v) => v * 1.28), K.shaggy || K.cap ? smooth(0.5, 0.75, s) * 0.7 : 0); return c.map((v) => v * (0.90 + s * 0.14));
    } });
  });
  const { mesh, bones: b } = instantiate(m, once('wskin', () => skin({ roughness: 0.72 }))), group = new THREE.Group(); group.add(mesh); group.scale.setScalar(K.size); beads(b.head, [0, 0.97, 0.19], [0.0190, 0.9825, 0.2120], 0.0054); const wing = wings(b.body, 'h' + kind, () => wingGeo(0.72, 0.36, 0.30, K.wing[0], K.wing[1]), [0, 0.50, 0], [0.040, 0.565, 0.075]), now = [...NECK.rest]; let ph = Math.random() * 9, open = 0, look = 0, lean = 0, lift = 0.2, fold = 0, kick = 0;
  return { group, bones: b, size: K.size, get look() { return look; },
    /** s: { v: speed, neck: name of a shape, quick: how fast the neck moves, yaw: head turn, wings: 0..1 open, beat: 1 flying, raise: wings held up, fly: 0..1 legs back, stir: 0..1 one foot shakes } */
    pose(dt, s) {
      const w = clamp(s.v * 1.1), fly = s.fly || 0; ph += dt * (s.beat ? 5.4 / Math.sqrt(K.size) : 1.2 + s.v * 5.2 / K.size); open = damp(open, s.wings || 0, 6, dt); look = damp(look, s.yaw || 0, 6, dt); lift = damp(lift, s.raise || 0, 6, dt); fold = damp(fold, fly, 3.5, dt); kick = damp(kick, s.stir || 0, 8, dt); const T = NECK[s.neck || 'rest'], bob = s.beat ? 0 : Math.sin(ph) * 0.09 * w; for (let i = 0; i < 4; i++) now[i] = damp(now[i], T[i] + (i === 0 ? bob : i === 3 ? 0 : -bob), s.quick || 5, dt);
      const strike = s.neck === 'strike' ? 1 : 0; lean = damp(lean, fly * 0.42 + strike * 0.55 + (s.neck === 'peer' ? 0.22 : 0) + (s.lean || 0), strike ? 14 : 5, dt); b.body.rotation.set(lean, 0, Math.sin(ph) * 0.03 * w * (1 - fly)); b.body.position.y = 0.50 + (s.beat ? Math.sin(ph + 2.4) * 0.03 : 0) - w * 0.004 * Math.cos(ph * 2); let acc = lean; ['n1', 'n2', 'n3', 'head'].forEach((k, i) => { const r = now[i] - REST[i] - acc; b[k].rotation.set(r, i === 3 ? look * 0.6 : i === 2 ? look * 0.4 : 0, 0); acc += r; });
      for (const [k, o] of [['l', 0], ['r', Math.PI]]) { const q = Math.sin(ph + o) * w, up = Math.max(0, Math.cos(ph + o)) * w, st = k === 'l' ? kick : 0; b['leg' + k].rotation.set(lerp(-lean - q * 0.50 - up * 0.25 - st * 0.22, 1.36 - lean, fold), 0, 0); b['shin' + k].rotation.set(lerp(up * 1.05 + st * (0.24 + Math.sin(ph * 19) * 0.16), 0.10, fold), 0, 0); }
      wing(open, s.beat ? Math.sin(ph) * 0.62 + 0.16 : lift + Math.sin(ph * 2.2) * 0.05 * open);
    } };
}

/** An American oystercatcher: black head, brown back, white below, and a long bill the colour of a traffic light. */
export function makeOyster() {
  const m = once('oyster', () => {
    const bones = { body: { pos: [0, 0.185, 0] }, neck: { parent: 'body', pos: [0, 0.220, 0.070] }, head: { parent: 'neck', pos: [0, 0.285, 0.092] }, jaw: { parent: 'head', pos: [0, 0.284, 0.120] }, ...pair({ leg: ['body', 0.028, 0.150, -0.004], shin: ['leg', 0.028, 0.080, -0.012] }) };
    const prims = [{ a: [0, 0.192, 0.045], b: [0, 0.182, -0.075], r: 0.070, r2: 0.050, bone: 'body', sq: [0.95, 1, 1] }, ...both({ a: [0.050, 0.202, 0.035], b: [0.026, 0.192, -0.150], r: 0.040, r2: 0.014, bone: 'body', sq: [0.5, 1, 1], k: 0.015 }), { a: [0, 0.182, -0.10], b: [0, 0.178, -0.185], r: 0.026, r2: 0.017, bone: 'body', sq: [1.3, 0.4, 1] }, { a: [0, 0.222, 0.066], b: [0, 0.278, 0.090], r: 0.046, r2: 0.034, bone: 'neck', k: 0.03 }, { a: [0, 0.296, 0.098], r: 0.0365, bone: 'head', sq: [0.92, 1, 1.08], k: 0.02 }, { a: [0, 0.295, 0.128], b: [0, 0.284, 0.226], r: 0.0088, r2: 0.0046, bone: 'head', sq: [0.62, 1, 1], k: 0.005 }, { a: [0, 0.287, 0.126], b: [0, 0.279, 0.220], r: 0.0060, r2: 0.0034, bone: 'jaw', sq: [0.62, 1, 1], k: 0.002 },
      ...both({ a: [0.028, 0.150, -0.004], b: [0.028, 0.080, -0.012], r: 0.0115, r2: 0.0062, bone: 'legl', boneR: 'legr', k: 0.012 }), ...both({ a: [0.028, 0.080, -0.012], b: [0.028, 0.006, 0], r: 0.0062, r2: 0.0052, bone: 'shinl', boneR: 'shinr', k: 0.004 }), ...[0.022, 0, -0.022].flatMap((x) => [1, -1].map((s) => ({ a: [s * 0.028, 0.005, 0], b: [s * 0.028 + x, 0.003, 0.036], r: 0.0050, r2: 0.0034, bone: s > 0 ? 'shinl' : 'shinr', k: 0.003 })))];
    return buildCreature({ prims, bones, cell: 0.0062, k: 0.02, skinSoft: 0.006, color: (x, y, z, n, bone) => {
      const ax = Math.abs(x), s = noise2(x * 110 + 9, z * 110 + y * 60 + 9); if (/leg|shin/.test(bone) && y < 0.142) return [0.80, 0.52, 0.47]; if (bone === 'jaw' || (bone === 'head' && z > 0.133)) return mix([0.86, 0.11, 0.02], [0.92, 0.34, 0.05], smooth(0.18, 0.225, z)); if (bone === 'head') { const e = Math.hypot(ax - 0.0315, y - 0.304, z - 0.114); return e < 0.0115 && e > 0.0066 ? [0.85, 0.10, 0.02] : e < 0.0067 ? [0.95, 0.70, 0.06] : [0.020, 0.019, 0.021]; } if (bone === 'neck' || (bone === 'body' && z > 0.088 && y > 0.185) || (bone === 'body' && z > 0.055 && y > 0.222)) return [0.022, 0.021, 0.022];
      if (z < -0.165) return [0.035, 0.030, 0.028]; if (y > 0.186 - ax * 0.12 + (s - 0.5) * 0.004 && (ax > 0.02 || n[1] > 0.3)) return [0.150, 0.110, 0.080].map((v) => v * (0.8 + s * 0.4)); return [0.90, 0.89, 0.87];
    } });
  });
  const { mesh, bones: b } = instantiate(m, once('wskin', () => skin({ roughness: 0.72 }))), group = new THREE.Group(); group.add(mesh); group.scale.setScalar(1.12); beads(b.head, [0, 0.285, 0.092], [0.0345, 0.304, 0.1150], 0.0036); const wing = wings(b.body, 'oy', () => wingGeo(0.42, 0.16, 0.75, [0.15, 0.115, 0.085], [0.03, 0.028, 0.028]), [0, 0.185, 0], [0.038, 0.215, 0.030]); let ph = Math.random() * 9, open = 0, look = 0, probe = 0;
  return { group, bones: b,
    /** s: { v, fly: 0..1, probe: bill in the sand, cry: 0..1, yaw } */
    pose(dt, s) {
      const w = clamp(s.v * 1.6), fly = s.fly || 0; ph += dt * (fly ? 15 : 2 + s.v * 11); open = damp(open, fly ? 1 : 0, 9, dt); look = damp(look, s.yaw || 0, 7, dt); probe = damp(probe, s.probe ? 0.9 + Math.sin(ph * 4) * 0.12 : 0, 9, dt); const cry = s.cry || 0; for (const [k, o] of [['l', 0], ['r', Math.PI]]) { const q = Math.sin(ph + o); b['leg' + k].rotation.x = -q * 0.55 * w * (1 - fly) + fly * 1.3 - probe * 0.6; b['shin' + k].rotation.x = Math.max(0, Math.cos(ph + o)) * 0.9 * w * (1 - fly); }
      b.body.rotation.set(probe * 0.6 - fly * 0.05 + cry * 0.12, 0, Math.sin(ph) * 0.03 * w); b.neck.rotation.set(probe * 0.75 + cry * 0.62 + fly * 0.35, look * 0.4, 0, 'YXZ'); b.head.rotation.set(probe * 0.35 - cry * 0.15 - fly * 0.35, look * 0.6, 0, 'YXZ'); b.jaw.rotation.x = cry * (0.16 + 0.10 * Math.sin(ph * 6)); wing(open, Math.sin(ph) * 0.75 + 0.1);
    } };
}

