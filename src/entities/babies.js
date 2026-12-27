import * as THREE from 'three';
import { buildCreature, furShells, furMaterial } from '../world/creature.js';
import { beads, Grazer, legs, once, skin } from './animals.js';
import { noise2, smooth, lerp, damp, clamp } from '../core/util.js';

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
    for (const n of ['fl', 'fr', 'bl', 'br']) { const f = n[0] === 'f', go = Math.min(1, speed / 2.2); b[n].rotation.x = lerp(lerp(b[n].rotation.x, (f ? -0.75 : 0.7) * go, a), f ? -1.45 : -1.42, k); b[n + '2'].rotation.x = lerp(lerp(b[n + '2'].rotation.x, f ? 0.25 : 0.1, a), f ? 3 : 3.25, k); }
    b.body.rotation.x = -clamp((s.vy || 0) * 0.13, -0.32, 0.32) * a;
    const n = b.neck.rotation, h = b.head.rotation; n.x = lerp(n.x, this.bow, this.reach) - a * 0.15; h.x = lerp(h.x, -0.35, this.reach) + Math.sin(t * 11) * 0.05 * this.reach; n.y *= 1 - this.reach; n.x = lerp(n.x, 0.5 + Math.sin(t * 8) * 0.09, this.suck); h.x = lerp(h.x, -0.75, this.suck); n.y *= 1 - this.suck; h.z = Math.sin(t * 0.43) * 0.16 * (1 - this.graze) * (1 - this.suck);
    n.x = lerp(n.x, 0.12, k); b.tail.rotation.z = Math.sin(t * 27) * 0.75 * this.wag + Math.sin(t * 1.3) * 0.08; b.tail.rotation.x = this.wag * 0.35 + a * 0.6 + this.low * 3.5 * k;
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

export { makeChick } from './hens.js';
