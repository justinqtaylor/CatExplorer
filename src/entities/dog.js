import * as THREE from 'three';
import { buildCreature, instantiate, furShells, furMaterial } from '../world/creature.js';
import { noise2, lerp, damp, smooth, clamp, TAU } from '../core/util.js';

const TAIL = 6, near = (x, y, z, p, r) => Math.hypot(Math.abs(x) - p[0], y - p[1], z - p[2]) < r;
const both = (f) => [f(1, 'l'), f(-1, 'r')].flat();

function collie() {
  const bones = { body: { pos: [0, 0.46, 0] }, hips: { parent: 'body', pos: [0, 0.47, -0.08] }, neck: { parent: 'body', pos: [0, 0.53, 0.2] }, head: { parent: 'neck', pos: [0, 0.67, 0.33] }, earl: { parent: 'head', pos: [0.045, 0.725, 0.345] }, earr: { parent: 'head', pos: [-0.045, 0.725, 0.345] } };
  for (const [s, k] of [[1, 'l'], [-1, 'r']]) { bones['f' + k] = { parent: 'body', pos: [s * 0.075, 0.42, 0.17] }; bones['f' + k + '2'] = { parent: 'f' + k, pos: [s * 0.078, 0.215, 0.16] }; bones['b' + k] = { parent: 'hips', pos: [s * 0.078, 0.43, -0.24] }; bones['b' + k + '2'] = { parent: 'b' + k, pos: [s * 0.082, 0.24, -0.2] }; bones['b' + k + '3'] = { parent: 'b' + k + '2', pos: [s * 0.08, 0.13, -0.29] }; }
  const tp = (i) => [0, 0.49 - i * 0.022, -0.31 - i * 0.075]; for (let i = 0; i < TAIL; i++) bones['t' + i] = { parent: i ? 't' + (i - 1) : 'hips', pos: tp(i) };
  const prims = [
    { a: [0, 0.455, 0.17], b: [0, 0.465, 0.0], r: 0.135, r2: 0.12, bone: 'body', sq: [0.86, 1.06, 1] }, { a: [0, 0.47, -0.02], b: [0, 0.475, -0.23], r: 0.112, r2: 0.112, bone: 'hips', sq: [0.88, 1, 1] }, { a: [0, 0.42, 0.225], r: 0.108, bone: 'body', sq: [0.85, 1.1, 0.9] },
    { a: [0, 0.52, 0.2], b: [0, 0.655, 0.32], r: 0.098, r2: 0.072, bone: 'neck', sq: [0.92, 1, 1] }, { a: [0, 0.69, 0.365], r: 0.07, bone: 'head', sq: [1, 0.94, 1.06] }, { a: [0, 0.672, 0.4], b: [0, 0.65, 0.5], r: 0.045, r2: 0.028, bone: 'head', k: 0.03 }, { a: [0, 0.64, 0.4], b: [0, 0.63, 0.48], r: 0.028, r2: 0.02, bone: 'head', k: 0.02 }, { a: [0, 0.662, 0.527], r: 0.0135, bone: 'head', k: 0.006 },
    ...both((s, k) => [{ a: [s * 0.045, 0.735, 0.345], b: [s * 0.066, 0.795, 0.335], r: 0.027, r2: 0.017, bone: 'ear' + k, sq: [1, 1, 0.55], k: 0.014 }, { a: [s * 0.066, 0.795, 0.335], b: [s * 0.08, 0.78, 0.375], r: 0.016, r2: 0.007, bone: 'ear' + k, sq: [1, 1, 0.8], k: 0.01 },
      { a: [s * 0.07, 0.42, 0.17], b: [s * 0.078, 0.215, 0.16], r: 0.058, r2: 0.034, bone: 'f' + k, k: 0.04 }, { a: [s * 0.078, 0.215, 0.16], b: [s * 0.078, 0.04, 0.17], r: 0.03, r2: 0.023, bone: 'f' + k + '2', k: 0.015 }, { a: [s * 0.078, 0.027, 0.175], b: [s * 0.078, 0.022, 0.205], r: 0.027, r2: 0.022, bone: 'f' + k + '2', k: 0.012 },
      { a: [s * 0.075, 0.43, -0.23], b: [s * 0.082, 0.25, -0.2], r: 0.085, r2: 0.043, bone: 'b' + k, sq: [0.75, 1, 1], k: 0.04 }, { a: [s * 0.082, 0.24, -0.2], b: [s * 0.08, 0.13, -0.29], r: 0.038, r2: 0.022, bone: 'b' + k + '2', k: 0.015 }, { a: [s * 0.08, 0.13, -0.29], b: [s * 0.08, 0.03, -0.275], r: 0.022, r2: 0.021, bone: 'b' + k + '3', k: 0.012 }, { a: [s * 0.08, 0.025, -0.27], b: [s * 0.08, 0.021, -0.235], r: 0.025, r2: 0.021, bone: 'b' + k + '3', k: 0.012 }]),
    ...Array.from({ length: TAIL }, (_, i) => ({ a: tp(i), b: tp(i + 1), r: [0.034, 0.041, 0.046, 0.046, 0.039, 0.028][i], r2: [0.041, 0.046, 0.046, 0.039, 0.028, 0.012][i], bone: 't' + i, k: 0.02 })),
  ];
  const built = buildCreature({ prims, bones, cell: 0.0155, k: 0.055, color: (x, y, z) => {
    if (z > 0.518 && y > 0.652) return [0.012, 0.011, 0.012, 0]; if (near(x, y, z, [0.034, 0.703, 0.418], 0.0125)) return [0.02, 0.01, 0.005, 0];
    const n = noise2(x * 24 + 20, y * 24 + z * 20 + 20) * 0.05, blaze = z > 0.36 && y > 0.6 && Math.abs(x) < 0.012 + Math.max(0, z - 0.42) * 0.5 + n * 0.3, ruff = y > 0.33 && z > 0.12 && z < 0.4 && y < 0.47 + (z - 0.12) * 0.62 + n && Math.abs(x) < 0.2, legs = y < 0.23 + n && z > -0.33, tip = z < -0.66 - n, belly = y < 0.375 + n, w = blaze || ruff || legs || tip || belly; const k = 0.85 + noise2(x * 60 + 9, z * 60 + y * 50 + 9) * 0.3, tan = !w && near(x, y, z, [0.03, 0.74, 0.4], 0.013);
    const fur = z > 0.44 ? 0.12 : z > 0.35 && y > 0.6 ? 0.35 : y < 0.2 ? 0.3 : z < -0.33 ? 1.35 : ruff ? 1.15 : 0.85, c = tan ? [0.42, 0.2, 0.08] : w ? [0.86, 0.83, 0.77] : [0.032, 0.029, 0.031]; return [...c.map((v) => v * k), fur];
  } });
  return { built, shell: furShells(built.geo, 11) };
}
let cache;

//             y     pitch  neck   head   fUp    fLow   bUp    bLow   bFoot  tail
const POSES = {
  sleep: [0.150, 0.00, 1.02, -0.72, -1.42, 0.06, -1.18, 2.35, -1.45, 0.17], rest: [0.150, 0.00, -0.12, 0.10, -1.42, 0.06, -1.18, 2.35, -1.45, 0.17], sit: [0.37, -0.62, 0.42, 0.12, 0.60, 0.0, -0.72, 1.5, -0.42, 0.95],
  stand: [0.46, 0.00, 0.05, 0.00, 0.0, 0.0, 0.0, 0.0, 0.0, -0.35], run: [0.43, 0.02, 0.42, -0.30, 0.0, 0.0, 0.0, 0.0, 0.0, -0.75], leap: [0.60, -0.30, -0.35, -0.20, -0.7, 0.5, 0.65, 0.25, -0.2, 1.05],
};

/** Sheepdog. Sleeps with its tail out, which is asking for trouble. */
export class Dog {
  constructor() {
    cache ||= collie(); const { mesh, bones, skeleton } = instantiate(cache.built, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), fur = new THREE.SkinnedMesh(cache.shell, furMaterial({ length: 0.034, density: 150, curl: 0.45 })); fur.bind(skeleton, mesh.bindMatrix); fur.receiveShadow = true; fur.boundingSphere = mesh.boundingSphere; mesh.add(fur); mesh.boundingSphere.radius = 1.2;
    this.b = bones; this.mesh = mesh; this.group = new THREE.Group(); this.group.add(mesh); this.group.scale.setScalar(1.28); this.p = POSES.sleep.slice(); this.t = Math.random() * 9; this.phase = 0; this.wag = 0.2; this.look = 0;
    const eye = new THREE.MeshStandardMaterial({ color: 0x3a1f0c, roughness: 0.05 }); this.eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0118, 14, 10), eye); e.position.set(s * 0.034, 0.703 - 0.67, 0.419 - 0.33); bones.head.add(e); return e; });
  }
  /** World position of the tail, `k` from root (0) to tip (1). */
  tail(out, k = 0.8) { return this.b['t' + Math.round(k * (TAIL - 1))].getWorldPosition(out); }
  animate(dt, pose, speed = 0, look = 0) {
    this.t += dt; const T = POSES[pose], P = this.p, t = this.t, rate = { leap: 18, run: 12, sleep: 3.2, rest: 5, sit: 5 }[pose] || 7; for (let i = 0; i < P.length; i++) P[i] = damp(P[i], T[i], rate, dt);
    const [y, pitch, neck, head, fu, fl, bu, bl, bf, tail] = P, b = this.b, go = clamp(speed / 1.2), gallop = smooth(3, 6.5, speed), f = lerp(1.9, 2.9, gallop); if (speed > 0.05) this.phase += dt * f; const ph = this.phase * TAU, A = go * lerp(0.42, 0.95, gallop);
    b.body.position.y = y + go * (gallop * (Math.sin(ph) * 0.05 + 0.02) + (1 - gallop) * Math.abs(Math.sin(ph)) * 0.014) + (pose === 'sleep' ? Math.sin(t * 1.6) * 0.004 : 0); b.body.rotation.x = pitch + gallop * Math.sin(ph + 0.9) * 0.16; b.hips.rotation.x = -gallop * Math.sin(ph + 0.5) * 0.3;
    this.look = damp(this.look, look, 4, dt); b.neck.rotation.set(neck - gallop * Math.sin(ph + 0.9) * 0.1, this.look * 0.5, 0); b.head.rotation.set(head, this.look * 0.5, pose === 'sit' ? Math.sin(t * 0.6) * 0.16 : 0);
    const off = { fl: lerp(0, 0.1, gallop), fr: lerp(0.5, 0.0, gallop), bl: lerp(0.5, 0.58, gallop), br: lerp(0, 0.5, gallop) };
    for (const k of ['fl', 'fr']) { const s = Math.sin(ph + off[k] * TAU), c = Math.cos(ph + off[k] * TAU); b[k].rotation.x = fu + s * A; b[k + '2'].rotation.x = fl + Math.max(0, c) * A * 1.25; } for (const k of ['bl', 'br']) { const s = Math.sin(ph + off[k] * TAU), c = Math.cos(ph + off[k] * TAU); b[k].rotation.x = bu + s * A * 0.9; b[k + '2'].rotation.x = bl + Math.max(0, c) * A * 0.7; b[k + '3'].rotation.x = bf - Math.max(0, c) * A * 0.5; }
    // Asleep, the tail sweeps slowly across the floor
    const lazy = pose === 'sleep' || pose === 'rest'; for (let i = 0; i < TAIL; i++) b['t' + i].rotation.set((i === 0 ? tail - pitch : lazy ? (i < 3 ? -0.05 : -0.09) : pose === 'run' ? 0.05 : -0.16) + (pose === 'run' ? Math.sin(ph + i) * 0.08 : 0), Math.sin(t * (lazy ? 1.5 : 5) - i * 0.5) * (lazy ? 0.16 : 0.09), 0);
    const shut = pose === 'sleep' ? 0.08 : 1; this.eyes.forEach((e) => { e.scale.y = damp(e.scale.y, shut, 8, dt); }); const flick = lazy && Math.sin(t * 0.83) > 0.97 ? Math.sin(t * 40) * 0.25 : 0, bk = gallop * 0.7; b.earl.rotation.set(-bk, 0, flick - bk * 0.3); b.earr.rotation.set(-bk, 0, bk * 0.3);
  }
}
