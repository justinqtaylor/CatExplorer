import * as THREE from 'three';
import { buildCreature, instantiate, furShells, furMaterial } from '../world/creature.js';
import { beads, Grazer, legs, once, skin } from './animals.js';
import { noise2, fbm, smooth, lerp, damp, clamp, TAU } from '../core/util.js';

const both = (o) => [o, { ...o, a: [-o.a[0], o.a[1], o.a[2]], b: o.b && [-o.b[0], o.b[1], o.b[2]], bone: o.boneR || o.bone }];
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/** A young grazer: everything the grown-ups do, plus hopping, lying down, nursing and wagging. */
export class Young extends Grazer {
  constructor(model, mats, legH, eyes, low, bow) { super(model, mats, 1, legH); this.low = low; this.bow = bow; this.eyes = beads(this.b.head, model.geo.bones.head.pos, ...eyes); this.lie = 0; this.wag = 0; this.reach = 0; this.suck = 0; this.air = 0; this.blink = 2; }
  /** s: { down: grazing, lie, wag, reach: stretching to sniff, suck: nursing, air: off the ground, vy } */
  pose(dt, speed, s) {
    this.animate(dt, speed, s.down); const b = this.b, t = this.clock, k = (this.lie = damp(this.lie, s.lie ? 1 : 0, 3.5, dt)), a = (this.air = damp(this.air, s.air ? 1 : 0, 18, dt)); this.wag = damp(this.wag, s.wag || 0, 6, dt); this.reach = damp(this.reach, s.reach || 0, 4, dt); this.suck = damp(this.suck, s.suck ? 1 : 0, 4, dt);
    b.body.position.y = lerp(b.body.position.y, this.low + Math.sin(t * 1.8) * 0.002, k);
    // Legs fold under when lying down, and fly out fore and aft in a leap
    for (const n of ['fl', 'fr', 'bl', 'br']) { const f = n[0] === 'f', go = Math.min(1, speed / 2.2); b[n].rotation.x = lerp(lerp(b[n].rotation.x, (f ? -0.75 : 0.7) * go, a), f ? -1.35 : -1.15, k); b[n + '2'].rotation.x = lerp(lerp(b[n + '2'].rotation.x, f ? 0.25 : 0.1, a), f ? 2.55 : 2.35, k); }
    b.body.rotation.x = -clamp((s.vy || 0) * 0.13, -0.32, 0.32) * a;
    const n = b.neck.rotation, h = b.head.rotation; n.x = lerp(n.x, this.bow, this.reach) - a * 0.15; h.x = lerp(h.x, -0.35, this.reach) + Math.sin(t * 11) * 0.05 * this.reach; n.y *= 1 - this.reach; n.x = lerp(n.x, 0.5 + Math.sin(t * 8) * 0.09, this.suck); h.x = lerp(h.x, -0.75, this.suck); n.y *= 1 - this.suck; h.z = Math.sin(t * 0.43) * 0.16 * (1 - this.graze) * (1 - this.suck);
    n.x = lerp(n.x, 0.12, k); b.tail.rotation.z = Math.sin(t * 27) * 0.75 * this.wag + Math.sin(t * 1.3) * 0.08; b.tail.rotation.x = this.wag * 0.35 + a * 0.6;
    const flick = Math.max(0, Math.sin(t * 0.9) - 0.93) * 6 * Math.sin(t * 34), flop = a * clamp((s.vy || 0) * 0.3, -0.7, 0.7); b.el.rotation.z = -flop + flick; b.er.rotation.z = flop - Math.max(0, Math.sin(t * 0.77 + 2) - 0.93) * 6 * Math.sin(t * 34);
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 4; this.eyes.scale.y = this.blink < 0 || (this.suck > 0.6 && !s.air) ? 0.12 : 1;
  }
}

/** kind: 0 white, 1 white with its mother's dark face and socks, 2 black with a white star. */
export function makeLamb(kind) {
  const m = once('lamb' + kind, () => {
    const L = legs(0.3, 0.062, 0.12, -0.13, 0.041, 0.022, 0.03), bones = { body: { pos: [0, 0.375, 0] }, neck: { parent: 'body', pos: [0, 0.42, 0.12] }, head: { parent: 'neck', pos: [0, 0.545, 0.19] }, el: { parent: 'head', pos: [0.055, 0.605, 0.185] }, er: { parent: 'head', pos: [-0.055, 0.605, 0.185] }, tail: { parent: 'body', pos: [0, 0.425, -0.2] }, ...L.bones };
    const prims = [{ a: [0, 0.38, 0.09], b: [0, 0.38, -0.12], r: 0.106, r2: 0.104, bone: 'body', sq: [0.9, 1, 1] }, { a: [0, 0.42, 0.13], b: [0, 0.53, 0.19], r: 0.07, r2: 0.056, bone: 'neck' }, { a: [0, 0.578, 0.21], r: 0.073, bone: 'head', sq: [0.98, 1, 1] }, { a: [0, 0.562, 0.25], b: [0, 0.54, 0.305], r: 0.05, r2: 0.036, bone: 'head', k: 0.035 }, { a: [0, 0.64, 0.195], r: 0.034, bone: 'head', k: 0.025 },
      ...both({ a: [0.058, 0.606, 0.185], b: [0.15, 0.572, 0.175], r: 0.026, r2: 0.016, bone: 'el', boneR: 'er', sq: [1, 1, 0.55], k: 0.012 }), { a: [0, 0.425, -0.205], b: [0, 0.29, -0.255], r: 0.03, r2: 0.027, bone: 'tail', k: 0.03 }, ...L.prims];
    const wool = kind === 2 ? [0.075, 0.062, 0.055] : [1.02, 0.95, 0.83], face = [[0.98, 0.88, 0.76], [0.05, 0.043, 0.04], [0.055, 0.045, 0.04]][kind], pink = [0.85, 0.42, 0.38];
    const geo = buildCreature({ prims, bones, cell: 0.0135, k: 0.05, color: (x, y, z, n, bone) => {
      const ax = Math.abs(x), ear = bone === 'el' || bone === 'er', w = ear ? 0.12 : bone === 'head' ? smooth(0.222, 0.185, z) : smooth(0.17, 0.27, y), k = 0.9 + noise2(x * 40 + 9, z * 40 + y * 30 + 9) * 0.18; let c = mix(face, wool.map((v) => v * k), w);
      if (ear && n[2] > 0.25) c = mix(c, pink, 0.6); if (y < 0.03) c = [0.05, 0.04, 0.035];
      if (bone === 'head' && z > 0.318) c = mix(c, kind ? [0.16, 0.1, 0.1] : pink, smooth(0.022, 0.012, Math.hypot(x, y - 0.547))); if (bone === 'head' && z > 0.29) c = mix(c, [0.35, 0.18, 0.16], 0.55 * smooth(0.004, 0.001, Math.abs(y - 0.527 - ax * 0.22)) * smooth(0.028, 0.02, ax));
      if (kind === 2 && bone === 'head') c = mix(c, [0.95, 0.9, 0.82], smooth(0.024, 0.014, Math.hypot(x, (y - 0.615) * 0.8))); if (kind === 2 && bone === 'tail' && y < 0.33) c = [0.95, 0.9, 0.82]; return [...c, w];
    } });
    return { geo, shell: furShells(geo.geo, 9) };
  });
  return new Young(m, [once('skin', skin), once('lambwool', () => furMaterial({ length: 0.026, density: 105, curl: 1 }))], 0.375, [[0.05, 0.588, 0.258], 0.0135], 0.115, 0.55);
}

/** Black-and-white like its mother (`seed` picks the same markings), with a white face and very long legs. */
export function makeCalf(seed) {
  const m = once('calf' + seed, () => {
    const L = legs(0.56, 0.1, 0.24, -0.27, 0.058, 0.03, 0.07), bones = { body: { pos: [0, 0.71, 0] }, neck: { parent: 'body', pos: [0, 0.79, 0.25] }, head: { parent: 'neck', pos: [0, 0.965, 0.42] }, el: { parent: 'head', pos: [0.082, 1.045, 0.41] }, er: { parent: 'head', pos: [-0.082, 1.045, 0.41] }, tail: { parent: 'body', pos: [0, 0.83, -0.38] }, ...L.bones };
    const prims = [{ a: [0, 0.72, 0.2], b: [0, 0.725, -0.25], r: 0.165, r2: 0.162, bone: 'body', sq: [0.84, 1, 1] }, { a: [0, 0.69, -0.02], r: 0.165, bone: 'body', sq: [0.95, 1, 1.3] }, { a: [0, 0.78, 0.26], b: [0, 0.95, 0.42], r: 0.118, r2: 0.09, bone: 'neck', sq: [0.8, 1, 1] }, { a: [0, 1.005, 0.45], r: 0.104, bone: 'head', sq: [0.98, 1, 1] }, { a: [0, 0.975, 0.51], b: [0, 0.925, 0.64], r: 0.078, r2: 0.063, bone: 'head', k: 0.045, sq: [1.05, 1, 1] },
      ...both({ a: [0.085, 1.045, 0.41], b: [0.235, 1.015, 0.385], r: 0.044, r2: 0.024, bone: 'el', boneR: 'er', sq: [1, 1, 0.5], k: 0.02 }), { a: [0, 0.83, -0.385], b: [0, 0.5, -0.455], r: 0.026, r2: 0.018, bone: 'tail', k: 0.025 }, { a: [0, 0.48, -0.457], b: [0, 0.41, -0.457], r: 0.028, r2: 0.022, bone: 'tail', k: 0.012 }, ...L.prims,
      // Knobbly knees, and a haunch to hang the back legs on
      ...both({ a: [0.1, 0.285, 0.255], r: 0.044, bone: 'fl2', boneR: 'fr2', k: 0.03 }), ...both({ a: [0.1, 0.3, -0.275], r: 0.041, bone: 'bl2', boneR: 'br2', k: 0.03 }), ...both({ a: [0.09, 0.66, -0.25], b: [0.1, 0.52, -0.265], r: 0.098, r2: 0.06, bone: 'bl', boneR: 'br', k: 0.08 })];
    const geo = buildCreature({ prims, bones, cell: 0.0195, k: 0.075, color: (x, y, z, n, bone) => {
      const ear = bone === 'el' || bone === 'er', p = fbm(x * 3.6 + y * 2.8 + seed * 13 + 20, z * 4 + seed * 7 + 20, 2), k = 0.92 + noise2(x * 60 + 9, z * 60 + y * 40 + 9) * 0.14, ink = [0.036, 0.03, 0.028], milk = [0.84, 0.79, 0.71], ax = Math.abs(x);
      let c = (p > 0.455 && y > 0.36) || bone === 'tail' ? ink : milk; if (bone === 'head') c = mix(ink, milk, smooth(0.094, 0.08, ax * (1.12 - smooth(0.5, 0.6, z) * 0.6))); if (ear) c = n[2] > 0.3 ? [0.72, 0.42, 0.36] : ink; if (bone === 'tail' && y < 0.5) c = milk;
      if (bone === 'head' && z > 0.655) c = [0.78, 0.43, 0.38]; if (bone === 'head' && z > 0.665 && Math.hypot(ax - 0.026, y - 0.945) < 0.012) c = [0.16, 0.07, 0.06]; if (y < 0.05) c = [0.05, 0.04, 0.035]; return [...c.map((v) => v * k), bone === 'head' && z > 0.6 ? 0.1 : lerp(0.18, 0.75, smooth(0.3, 0.6, y))];
    } });
    return { geo, shell: furShells(geo.geo, 5) };
  });
  return new Young(m, [once('hide', () => skin({ roughness: 0.75 })), once('calfhair', () => furMaterial({ length: 0.013, density: 150, curl: 0.35 }))], 0.71, [[0.079, 1.02, 0.522], 0.0205], 0.2, 1.15);
}

/** A ball of fluff on two legs. kind: 0 yellow, 1 yellow with brown stripes. */
export function makeChick(kind) {
  const m = once('chick' + kind, () => {
    const bones = { body: { pos: [0, 0.05, 0] }, head: { parent: 'body', pos: [0, 0.074, 0.016] }, wl: { parent: 'body', pos: [0.029, 0.064, 0.004] }, wr: { parent: 'body', pos: [-0.029, 0.064, 0.004] }, l: { parent: 'body', pos: [0.014, 0.03, 0] }, r: { parent: 'body', pos: [-0.014, 0.03, 0] } };
    const prims = [{ a: [0, 0.052, 0.005], b: [0, 0.055, -0.018], r: 0.034, r2: 0.029, bone: 'body' }, { a: [0, 0.064, -0.04], b: [0, 0.074, -0.053], r: 0.013, r2: 0.006, bone: 'body', k: 0.014 }, { a: [0, 0.0945, 0.024], r: 0.0275, bone: 'head', k: 0.012 }, { a: [0, 0.0915, 0.05], b: [0, 0.0895, 0.0595], r: 0.0066, r2: 0.0026, bone: 'head', k: 0.003 },
      ...both({ a: [0.031, 0.06, 0.003], b: [0.034, 0.051, -0.027], r: 0.0145, r2: 0.007, bone: 'wl', boneR: 'wr', sq: [0.5, 1, 1], k: 0.006 }), ...both({ a: [0.014, 0.03, 0], b: [0.014, 0.006, 0.002], r: 0.006, r2: 0.0042, bone: 'l', boneR: 'r', k: 0.006 }), ...both({ a: [0.014, 0.0045, -0.004], b: [0.014, 0.0045, 0.0165], r: 0.0046, r2: 0.0034, bone: 'l', boneR: 'r', k: 0.003 })];
    const yolk = [0.98, 0.63, 0.1], butter = [1.05, 0.83, 0.36], beak = [0.86, 0.36, 0.06], brown = [0.23, 0.105, 0.03];
    const geo = buildCreature({ prims, bones, cell: 0.0046, k: 0.014, skinSoft: 0.005, color: (x, y, z, n, bone) => {
      if (bone === 'l' || bone === 'r' || (bone === 'head' && z > 0.0505 && y < 0.098)) return [...beak, 0]; let c = mix(yolk, butter, smooth(0.25, -0.7, n[1]) * 0.8 + (bone === 'head' ? smooth(0.03, 0.05, z) * 0.35 : 0)); c = c.map((v) => v * (0.9 + noise2(x * 260 + 9, z * 260 + y * 200 + 9) * 0.2));
      if (kind) c = mix(c, brown, 0.85 * (bone === 'head' ? smooth(0.011, 0.006, Math.abs(x)) * smooth(0.112, 0.117, y) + smooth(0.0045, 0.002, Math.abs(y - 0.099)) * smooth(0.03, 0.01, z) : bone === 'body' ? smooth(0.0085, 0.005, Math.abs(Math.abs(x) - 0.013)) * smooth(0.07, 0.078, y) : 0)); return [...c, bone === 'head' ? (z > 0.044 ? 0.3 : lerp(0.05, 1, smooth(0.008, 0.017, Math.hypot(Math.abs(x) - 0.024, y - 0.0985, z - 0.038)))) : 1];
    } });
    return { geo, shell: furShells(geo.geo, 7) };
  });
  const { mesh, bones, skeleton } = instantiate(m.geo, once('skin', skin)), f = new THREE.SkinnedMesh(m.shell, once('fluff', () => furMaterial({ length: 0.0105, density: 390, curl: 0.4 }))); f.bind(skeleton, mesh.bindMatrix); f.receiveShadow = true; f.boundingSphere = mesh.boundingSphere; mesh.add(f);
  const group = new THREE.Group(); group.add(mesh); group.scale.setScalar(1.3); const eyes = beads(bones.head, m.geo.bones.head.pos, [0.0232, 0.0985, 0.0385], 0.0058); let blink = Math.random() * 3, ph = Math.random() * 9, sq = 0;
  return { group, bones, squash() { sq = 1; },
    /** s: { v: speed, flap: 0..1, peck: 0..1, look: head turn, tilt } */
    pose(dt, s) {
      const w = Math.min(1, s.v * 1.5); ph += dt * (3 + s.v * 13); const k = Math.sin(ph * 1.6), b = bones; b.l.rotation.x = k * 0.75 * w; b.r.rotation.x = -k * 0.75 * w; b.body.rotation.set((s.peck || 0) * 0.85 + w * 0.1, 0, k * 0.1 * w); b.body.position.y = 0.05 + Math.abs(k) * 0.005 * w; b.head.rotation.set((s.peck || 0) * 0.5 - w * 0.1, s.look || 0, s.tilt || 0, 'YXZ');
      const fl = (s.flap || 0) * (0.7 + Math.sin(ph * 5 + s.v) * 0.6) + w * 0.12; b.wl.rotation.z = fl * 1.25; b.wr.rotation.z = -fl * 1.25; sq = damp(sq, 0, 10, dt); group.scale.set(1.3 * (1 + sq * 0.2), 1.3 * (1 - sq * 0.28), 1.3 * (1 + sq * 0.2)); blink -= dt; if (blink < -0.1) blink = 1 + Math.random() * 3; eyes.scale.y = blink < 0 ? 0.1 : 1;
    } };
}
