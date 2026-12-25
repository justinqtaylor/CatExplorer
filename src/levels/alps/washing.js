import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { patch, shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import { puff } from './toys.js';
import { icicle, iceMaterial } from './nature.js';
import { spar, bar, tube, snowCap } from './hut.js';
import { PLACES } from './layout.js';

const V = THREE.Vector3, tmp = new V(), LINE = 1.52, HALF = 2.75, HITS = 3;

/**
 * A piece of clothing as a flat, slightly swollen tube along a path [x, y, half width]. Every point is worked out twice:
 * as it froze (with `gust`, how far the wind had blown it out when it did) and as it hangs once it is soft again.
 */
function sleeve(stiff, soft, { thick = 0.016, gust = () => 0, rows = 18, ring = 18 } = {}) {
  const pos = [], uv = [], ix = [], lay = (keys, frozen) => {
    const cv = new THREE.CatmullRomCurve3(keys.map(([x, y]) => new V(x, y, 0))), P = [], c = new V(), t = new V();
    for (let i = 0; i <= rows + 2; i++) { const u = clamp((i - 1) / rows), end = i === 0 || i === rows + 2; cv.getPoint(u, c); cv.getTangent(u, t); const f = u * (keys.length - 1), k = Math.min(keys.length - 2, Math.floor(f)), w = lerp(keys[k][2], keys[k + 1][2], f - k);
      for (let j = 0; j < ring; j++) { const a = (j / ring) * TAU, ca = Math.cos(a), sa = Math.sin(a), q = Math.sign(ca) * Math.abs(ca) ** 0.75 * w * (end ? 0.98 : 1), z = Math.sign(sa) * Math.abs(sa) ** 0.8 * thick * (end ? 0.25 : 1) * (0.65 + 0.35 * Math.sin(u * 9 + 1)), x = c.x - t.y * q, y = c.y + t.x * q; P.push(x, y, z + (frozen ? gust(x, y) : 0)); } } return P; };
  const A = lay(stiff, true), B = lay(soft || stiff, false), n = (rows + 3) * ring; for (let i = 0; i < n; i++) { pos.push(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]); uv.push(A[i * 3], A[i * 3 + 1]); }
  for (let i = 0; i < rows + 2; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + ((j + 1) % ring), c = a + ring, d = b + ring; ix.push(a, b, c, b, d, c); } for (const [o, s] of [[0, 0], [(rows + 2) * ring, 1]]) for (let j = 1; j < ring - 1; j++) s ? ix.push(o, o + j, o + j + 1) : ix.push(o, o + j + 1, o + j);
  const make = (P) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }, g = make(pos), h = make(B); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('soft', h.attributes.position); g.setAttribute('softN', h.attributes.normal); return g;
}
/** Cloth that is ice for now. uSoft goes from 0 to 1 as the cat knocks the winter out of it. */
const cloth = (color, uSoft, { check = 0, stripe = 0 } = {}) => patch(new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide }), {
  key: `washing${check}${stripe}`, uniforms: { uSoft, uTime: shared.uTime, uNoise: shared.uNoise, uGust: shared.uWashing ||= { value: 0 } }, vertHead: 'attribute vec3 soft; attribute vec3 softN; uniform float uSoft; uniform float uTime; uniform float uGust; varying vec2 vCl;',
  vert: { beginnormal_vertex: 'objectNormal = normalize(mix(objectNormal, softN, uSoft));', begin_vertex: 'vCl = uv; transformed = mix(transformed, soft, uSoft); float low = max(0., -soft.y); transformed.z += uSoft*low*low*(.10 + uGust*.5)*(sin(uTime*(1.7+uGust*4.) + soft.x*5. - low*4.) + .5*uGust); transformed.x += uSoft*low*.02*sin(uTime*1.3 + low*5.);' },
  fragHead: 'uniform float uSoft; uniform sampler2D uNoise; varying vec2 vCl;',
  frag: { color_fragment: `${check ? 'vec2 cq = step(.5, fract(vCl*9.)); diffuseColor.rgb *= mix(vec3(1.), vec3(.42,.40,.44), (cq.x + cq.y)*.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75), step(.94, fract(vCl.x*9.+.25))*.5);' : ''}${stripe ? 'float st = step(-.52, vCl.y)*step(vCl.y, -.44) + step(-.42, vCl.y)*step(vCl.y, -.40); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5,.03,.03), st);' : ''}
    float weft = texture2D(uNoise, vCl*vec2(9., 5.)).r, rime = texture2D(uNoise, vCl*1.7 + .3).g; diffuseColor.rgb *= .86 + weft*.28; rime = rime*.6 + texture2D(uNoise, vCl*5.3).r*.4; float ice = (1. - uSoft)*(.10 + .5*smoothstep(.25,.95, rime + smoothstep(-.1,-1., vCl.y)*.12) + .22*smoothstep(.6,.75, weft)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.87,.96), ice);`, roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor, .32, ice);' },
});

/** What he hung out on washing day: where on the line, how far down it hangs, how wide it is, and what it says when it is knocked. */
const THINGS = [
  { name: 'A sock', x: -2.0, low: 0.4, half: 0.1, note: 1174, parts: (u) => footed(u, 0x8c8f94, 0xb02a22) },
  { name: 'The other sock', x: -1.62, low: 0.4, half: 0.1, note: 1318, parts: (u) => footed(u, 0x8c8f94, 0xb02a22) },
  { name: 'The long johns', x: -0.82, low: 0.98, half: 0.24, note: 392, parts: (u) => {
    // They froze in the middle of a step
    const red = cloth(0xb3231c, u), cream = cloth(0xe6dcc6, u), g = { thick: 0.03, gust: (x, y) => (x < 0 ? 0.3 : -0.2) * smooth(-0.3, -0.98, y) }; return [
      [sleeve([[0, 0.01, 0.16], [0, -0.16, 0.175], [0, -0.33, 0.18]], null, { thick: 0.036 }), red], [sleeve([[0, 0.03, 0.163], [0, -0.03, 0.163]], null, { rows: 3, thick: 0.042 }), cream],
      ...[-1, 1].flatMap((s) => [[sleeve([[s * 0.085, -0.27, 0.094], [s * 0.105, -0.58, 0.076], [s * 0.125, -0.9, 0.056]], [[s * 0.085, -0.27, 0.094], [s * 0.088, -0.58, 0.07], [s * 0.085, -0.9, 0.05]], g), red], [sleeve([[s * 0.124, -0.88, 0.05], [s * 0.128, -0.98, 0.047]], [[s * 0.085, -0.88, 0.046], [s * 0.085, -0.98, 0.043]], { ...g, rows: 4 }), cream]]),
      ...[-0.06, -0.12, -0.18].map((y) => [new THREE.SphereGeometry(0.011, 10, 7).scale(1, 1, 0.5).translate(0, y, 0.036), cream])]; } },
  { name: 'The shirt', x: 0.42, low: 0.72, half: 0.3, note: 523, parts: (u) => {
    // One sleeve was waving at somebody when it froze
    const m = cloth(0x4d6f9c, u, { check: 1 }), g = { thick: 0.024 }; return [[sleeve([[0, 0.0, 0.19], [0, -0.1, 0.23], [0, -0.4, 0.225], [0, -0.72, 0.24]], null, { thick: 0.034, gust: (x, y) => 0.07 * Math.sin(y * 5) }), m],
      [sleeve([[0.17, -0.06, 0.085], [0.36, -0.06, 0.075], [0.48, 0.08, 0.065], [0.5, 0.26, 0.055]], [[0.17, -0.06, 0.085], [0.26, -0.2, 0.075], [0.28, -0.4, 0.065], [0.285, -0.6, 0.055]], g), m], [sleeve([[-0.17, -0.06, 0.085], [-0.3, -0.18, 0.075], [-0.36, -0.36, 0.065], [-0.38, -0.56, 0.055]], [[-0.17, -0.06, 0.085], [-0.26, -0.2, 0.075], [-0.28, -0.4, 0.065], [-0.285, -0.6, 0.055]], g), m],
      [sleeve([[-0.1, 0.035, 0.03], [0, 0.0, 0.03], [0.1, 0.035, 0.03]], null, { ...g, thick: 0.03, rows: 8 }), m]]; } },
  { name: 'The towel', x: 1.62, low: 0.68, half: 0.24, note: 659, parts: (u) => [[sleeve([[0, 0.0, 0.23], [0, -0.3, 0.232], [0, -0.68, 0.23]], null, { thick: 0.014, gust: (x, y) => 0.16 * smooth(-0.1, -0.68, y) * (0.6 + x * 2.2) }), cloth(0xe9e6dc, u, { stripe: 1 })]] },
];
function footed(u, main, trim) {
  const m = cloth(main, u), t = cloth(trim, u), g = { thick: 0.026 }; return [[sleeve([[0, -0.02, 0.05], [0, -0.16, 0.046], [0.004, -0.27, 0.046], [0.04, -0.335, 0.046], [0.1, -0.35, 0.044], [0.14, -0.352, 0.03]], null, { ...g, rows: 26 }), m], [sleeve([[0, 0.01, 0.055], [0, -0.07, 0.055]], null, { ...g, thick: 0.03, rows: 4 }), t], [sleeve([[0.115, -0.351, 0.047], [0.16, -0.353, 0.028]], null, { thick: 0.029, rows: 5 }), t]];
}

/** Washing that has been out since Monday. Stiff as boards, and every piece has its own note. */
export class Washing extends Toy {
  constructor(level) {
    super(level, 'washing'); const P = PLACES.washing, W = level.hut.woods, y = Math.min(...[-1, 1].map((s) => level.terrain.heightAt(P.x + Math.cos(P.yaw) * HALF * s, P.z - Math.sin(P.yaw) * HALF * s))), k = (this.k = new Kit(level.physics, { ...P, y })), sag = (x) => LINE - 0.1 * (1 - (x / HALF) ** 2), pip = [1, 2, 3].map(icicle), ice = iceMaterial(level.env);
    for (const s of [-1, 1]) { spar(k, W.log, [s * (HALF + 0.12), -0.4, 0], [s * HALF, LINE + 0.14, 0], 0.09); bar(k, W.log, 0.07, 0.07, 0.62, s * HALF, LINE + 0.02, 0, { c: 0.015 }); k.add(W.snow, snowCap(0.13, 0.6, 0.07, s + 4), s * HALF, LINE + 0.1, 0); k.cylinder(s * (HALF + 0.06), 0, 0.08, LINE, -0.3, 'nocam'); }
    k.add(W.rope, tube(Array.from({ length: 11 }, (_, i) => { const x = (i / 5 - 1) * HALF; return [x, sag(x), 0]; }), 0.007, 0.007, 50, 6)); k.finish(level.scene);
    this.list = THINGS.map((t, i) => {
      const soft = { value: 0 }, g = new THREE.Group(), ices = new THREE.Group(); for (const [geo, mat] of t.parts(soft)) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); } g.position.set(t.x, sag(t.x), 0); g.add(ices);
      for (const s of t.half > 0.2 ? [-0.7, 0.7] : [0]) { const p = new Kit(null); bar(p, W.split, 0.014, 0.085, 0.022, 0, -0.035, 0, { c: 0.004 }); p.finish(g).group.position.x = s * (t.half - 0.06); }
      // Small icicles where it dripped
      const hem = t.name === 'The long johns' ? [[-0.125, -0.98, 0.3], [0.12, -0.98, -0.2], [0.15, -0.97, -0.2]] : t.name === 'The shirt' ? [[-0.17, -0.71, 0.03], [-0.05, -0.72, 0.03], [0.1, -0.72, 0.03], [0.19, -0.71, 0.03], [-0.38, -0.56, 0]] : t.name === 'The towel' ? [[-0.18, -0.67, 0.05], [-0.02, -0.67, 0.1], [0.13, -0.67, 0.14]] : [[0.03, -0.375, 0], [0.12, -0.39, 0]];
      hem.forEach(([x, yy, z], j) => { const m = new THREE.Mesh(pip[(i + j) % 3], ice), s = 0.18 + ((j * 7 + i * 3) % 5) * 0.045; m.position.set(x, yy + 0.02, z); m.scale.set(s * 1.3, s, s * 1.3); ices.add(m); }); k.group.add(g);
      return { ...t, i, g, ices, soft, a: 0, v: 0, hits: 0, cool: 0, k: 14 + 9 / t.low, y: sag(t.x), pos: k.world(t.x, sag(t.x) - t.low * 0.7, 0) };
    });
    level.weather.when('clearing', () => { for (const c of this.list) { c.hits = 0; c.ices.visible = true; } this.done = false; });
  }
  get left() { return this.list.filter((c) => c.hits < HITS); }
  markers() { return this.left.map((c) => ({ pos: c.pos, label: 'Washing day' })); }
  /** How high the cat has to reach for a piece. */
  #high(c, p) { return this.k.o.y + c.y - c.low - p.pos.y; }
  target(p) {
    let best = null, bd = 1.5; for (const c of this.list) { const h = this.#high(c, p); if (h > 1.9 || h < -c.low - 0.5) continue; const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) - c.half * 0.5 + (c.hits >= HITS ? 0.6 : 0); if (d < bd) { bd = d; best = c; } }
    if (!best) return null; const high = this.#high(best, p) > 0.62 || bd > 0.75; return { pos: best.pos, label: best.hits < HITS ? 'Bat the washing' : 'Bat the wet washing', range: 1.6, pounce: high, weight: 0.2, act: () => { p.yaw = Math.atan2(best.pos.x - p.pos.x, best.pos.z - p.pos.z); p.swat(); } };
  }
  /** One knock. The third takes the winter out of it. */
  hit(c, side, power) {
    const A = this.game.audio, frozen = c.hits < HITS, at = tmp.copy(c.pos); c.cool = 0.6; c.v += side * power * (frozen ? 4.6 : 3); this.list.forEach((o) => { const d = Math.abs(o.i - c.i); if (d) o.v += (side * power * (d === 1 ? 0.9 : 0.35) * (0.7 + Math.random() * 0.6)); });
    if (!frozen) { A.rustle(0.12); return; } c.hits++; this.#knock(c, 1); this.game.particles.sparkle(at, 5, [1.6, 2.1, 2.8], 0.5); puff(this.game.particles, at, 5, 0.3, 0.2);
    if (c.hits < HITS) { if (c.hits === 1) this.earn(1, ['Clack', 'Clack', 'Clonk', 'Knock knock', 'Tock'][c.i], at); return; }
    A.ice(0.3 + c.i * 0.12, true); this.game.particles.sparkle(at, 18, [1.7, 2.2, 3], 0.9); puff(this.game.particles, at, 16, 0.5, 0.25); c.ices.visible = false; this.earn(1, `${c.name} give${c.i === 2 ? '' : 's'} in`, at);
    if (!this.left.length && !this.done) { this.done = true; this.level.deeds.add('washing'); this.level.later(0.9, () => { A.gain(4); this.earn(4, 'Washing day is over', this.cat.pos); }); }
  }
  /** A board of frozen wool: a dry knock with a little ice in it. */
  #knock(c, g) { const A = this.game.audio; A.tone({ f: c.note, f1: c.note * 0.985, t: 0.16, g: 0.13 * g, type: 'triangle', a: 0.002, wet: 1 }); A.tone({ f: c.note * 2.71, t: 0.07, g: 0.045 * g, a: 0.002 }); A.hiss({ f0: 2100, f1: 900, t: 0.045, g: 0.1 * g, q: 1.2 }); }
  update(dt) {
    const p = this.cat, P = PLACES.washing, gust = this.level.weather.wind; if (Math.hypot(p.pos.x - P.x, p.pos.z - P.z) > 45) return; shared.uWashing.value = damp(shared.uWashing.value, gust, 2, dt); const cs = Math.cos(P.yaw), sn = Math.sin(P.yaw), f = p.host ? null : p.front(tmp, 0.22);
    const dx = f ? f.x - P.x : 0, dz = f ? f.z - P.z : 0, u = dx * cs - dz * sn, w = dx * sn + dz * cs, bx = p.pos.x - P.x, bz = p.pos.z - P.z, back = bx * sn + bz * cs, go = p.vel.x * sn + p.vel.z * cs;
    for (const c of this.list) {
      c.cool -= dt; c.v += (-Math.sin(c.a) * c.k - c.v * (c.hits < HITS ? 0.75 : 1.8) + gust * Math.sin(this.level.time * 3.1 + c.i * 1.7) * 9 * (c.hits < HITS ? 1 : 0.3)) * dt; c.a = clamp(c.a + c.v * dt, -1.9, 1.9); c.g.rotation.x = -c.a; const soft = c.hits >= HITS ? 1 : 0; c.soft.value = damp(c.soft.value, soft, soft ? 5 : 0.4, dt);
      if (!f || c.cool > 0) continue; const high = this.#high(c, p), reach = c.half + 0.1; if (Math.abs(u - c.x) > reach || Math.abs(w) > 0.42) continue;
      if ((p.lunging || p.swatT > 0) && high < (p.grounded ? 0.7 : 0.62) && high > -c.low) this.hit(c, -Math.sign(back) || 1, 1);
      // Walking through it only makes it swing
      else if (high < 0.32 && Math.abs(back) < 0.25 && Math.abs(go) > 0.7) { c.v += Math.sign(go) * 2.2; c.cool = 0.5; if (c.hits < HITS) this.#knock(c, 0.35); else this.game.audio.rustle(0.08); }
    }
  }
}
