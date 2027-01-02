import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { heightAt } from './ground.js';
import { wet } from './water.js';

// An old rope on the sand. It is wound round three barrel sponges, and at the far end of it a green turtle sits with a loop round its flipper. The cat takes the loose end and swims round the sponges, each of them the other way than the rope goes, until it lies free.
// The rope is worked out as seen from above: from the turtle over the places where it touches a sponge to whoever has the end of it. Going round the wrong way winds it up further, and it is only so long.
// Afterwards the turtle is not afraid of her any more, and she may hold on to its shell.

const V3 = THREE.Vector3, a = new V3(), b = new V3(), s0 = new V3(), t = new V3(), n = new V3(), m = new V3(), R = Math.random;
/** The sponges: x, z, how large. Further in reef.js, where they are set up. */
export const POSTS = [[17.4, 28.9, 1.0], [21.4, 25.0, 0.9], [15.8, 23.2, 1.1]];
const AT = [21.2, 31.4], END = [6.3, 26.2], ROUND = POSTS.map(([, , s]) => 0.95 * s), TURNS = [[0, 1, 1.7], [1, -1, 1.9], [2, 1, 1.35]], SLACK = 1.6, THICK = 0.026, MAX = 420, SIDES = 6, HALF = Math.PI / 2;
/** Where she is taken, once the turtle lets her hold on: over the reef, out past its edge, up for a breath of air, and round again. */
const TOUR = [[9, -7.6, 14], [3, -7.4, -4], [-7, -7.2, -22], [-15, -9.5, -45], [2, -10.5, -55], [20, -8, -46], [31, -6.6, -22], [33, -6, -2], [22, -3.4, 14], [9, -1.05, 23], [-8, -3.2, 20]].map((p) => new V3(...p));

/** A taut line from a fixed point round some posts to a loose end. Angles as in atan2(x, z); `dir` is which way it goes round a post, from the fixed end to the loose one. */
export class Line {
  constructor(from, posts, r) { this.from = from; this.posts = posts; this.r = r; this.on = []; this.used = 0; }
  #tan(i, x, z, dir, in_) { const [px, pz] = this.posts[i], d = Math.hypot(x - px, z - pz), k = Math.acos(Math.min(1, this.r[i] / Math.max(d, 1e-3))); return Math.atan2(x - px, z - pz) + (in_ ? dir : -dir) * k; }
  spot(i, w, o) { const [x, z] = this.posts[i]; o.x = x + Math.sin(w) * this.r[i]; o.z = z + Math.cos(w) * this.r[i]; return o; }
  /** Where the last, straight piece begins. */
  last(o) { const k = this.on.at(-1); if (k) return this.spot(k.i, k.a1, o); o.x = this.from.x; o.z = this.from.z; return o; }
  move(x, z) {
    for (let g = 0; g < 8; g++) {
      const k = this.on.at(-1); if (k) { const w = this.#tan(k.i, x, z, k.dir, false); k.a1 += wrapAngle(w - k.a1); if (k.dir * (k.a1 - k.a0) < 0) { this.on.pop(); continue; } }
      // Does it touch another one on its way?
      const s = this.last(s0), dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz); if (l < 1e-3) break; let hit = -1, near = 1; this.posts.forEach(([px, pz], i) => { if (i === k?.i) return; const u = ((px - s.x) * dx + (pz - s.z) * dz) / (l * l); if (u <= 0.001 || u >= near) return; if (Math.hypot(s.x + dx * u - px, s.z + dz * u - pz) < this.r[i] - 1e-3) { near = u; hit = i; } }); if (hit < 0) break;
      const [px, pz] = this.posts[hit], ux = s.x + dx * near - px, uz = s.z + dz * near - pz, dir = uz * dx - ux * dz > 0 ? 1 : -1, w = this.#tan(hit, s.x, s.z, dir, true); this.on.push({ i: hit, dir, a0: w, a1: w });
    }
    let u = 0, p = a.set(this.from.x, 0, this.from.z); for (const k of this.on) { const q = this.spot(k.i, k.a0, b); u += Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(k.a1 - k.a0) * this.r[k.i]; this.spot(k.i, k.a1, p); } this.fixed = u; return (this.used = u + Math.hypot(x - p.x, z - p.z));
  }
}

export class Knot {
  constructor(dive) { this.dive = dive; this.game = dive.game; this.float = dive.float; this.green = dive.reef.beasts.green; this.done = this.game.noted('kn'); this.t = 0; this.tug = 0; this.end = new V3(); this.held = false; this.out = 0; this.group = new THREE.Group(); dive.scene.add(this.group); this.#make(); if (this.done) this.group.visible = false; else this.#lay(); }
  get open() { return !this.done && this.game.noted('kn0'); }
  /** Does the turtle belong to this, and not to its own round? */
  get mine() { return !this.done || !!this.thanks || this.riding; }
  #make() {
    const g = (this.geo = new THREE.BufferGeometry()), I = new Uint16Array((MAX - 1) * SIDES * 6); let k = 0; for (let i = 0; i < MAX - 1; i++) for (let j = 0; j < SIDES; j++) { const p = i * SIDES + j, q = i * SIDES + ((j + 1) % SIDES); I.set([p, q, p + SIDES, q, q + SIDES, p + SIDES], k); k += 6; } g.setAttribute('position', (this.P = new THREE.BufferAttribute(new Float32Array(MAX * SIDES * 3), 3)).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', (this.N = new THREE.BufferAttribute(new Float32Array(MAX * SIDES * 3), 3)).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aL', (this.A = new THREE.BufferAttribute(new Float32Array(MAX * SIDES * 2), 2)).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const stuff = wet(new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.9 }), { key: 'oldrope', vert: 'attribute vec2 aL; varying vec2 vR;', bend: 'vR = aL;', frag: 'varying vec2 vR;', paint: '{ float s = fract(vR.x*9. + vR.y*3.); diffuseColor.rgb *= .45 + .75*smoothstep(.0, .35, s)*smoothstep(1., .65, s); float g = .5 + .5*sin(vR.x*1.7)*sin(vR.x*.63 + 2.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.13,.05), g*.55); }' });
    const r = (this.rope = new THREE.Mesh(g, stuff)); r.castShadow = true; r.frustumCulled = false; this.group.add(r);
    // The loop round its flipper, and the float at the loose end: cork-sized foam, once orange
    const coil = (rad, turns, up) => { const c = new THREE.CatmullRomCurve3(Array.from({ length: turns * 14 + 1 }, (_, i) => { const w = (i / 14) * TAU, q = rad * (1 + 0.07 * Math.sin(w * 2.3)); return new V3(Math.cos(w) * q, up * (i / 14) + 0.008 * Math.sin(w * 3.1), Math.sin(w) * q); })), q = new THREE.TubeGeometry(c, turns * 30, THICK * 0.9, 6), U = q.attributes.uv, L = new Float32Array(U.count * 2); for (let i = 0; i < U.count; i++) { L[i * 2] = U.getX(i) * turns * TAU * rad; L[i * 2 + 1] = U.getY(i); } q.setAttribute('aL', new THREE.BufferAttribute(L, 2)); return q; };
    this.loop = new THREE.Mesh(coil(0.115, 2, 0.045), stuff); this.pack = new THREE.Mesh(coil(0.15, 6, 0.018), stuff); this.pack.visible = false; for (const o of [this.loop, this.pack]) { o.castShadow = true; this.group.add(o); }
    const f = new THREE.CapsuleGeometry(0.085, 0.10, 8, 18), c = new Float32Array(f.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) { const y = f.attributes.position.getY(i); c.set(Math.abs(y) < 0.022 ? [0.75, 0.74, 0.68] : [0.95, 0.24, 0.05], i * 3); } f.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.cork = new THREE.Mesh(f, wet(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), { key: 'paint' })); this.cork.castShadow = true; this.group.add(this.cork);
  }
  /** As it lies when she finds it. */
  #lay() {
    const y = heightAt(...AT); this.at = new V3(AT[0], y + 0.24, AT[1]); this.face = 1.15; this.hook = new V3(); this.#flipper(this.hook); const L = (this.line = new Line(this.hook, POSTS, ROUND)); L.move(AT[0], AT[1] - 0.5);
    const p = this.end.set(AT[0], 0, AT[1] - 0.5), to = (x, z, k) => { const fx = p.x, fz = p.z; for (let i = 1; i <= k; i++) L.move(fx + ((x - fx) * i) / k, fz + ((z - fz) * i) / k); p.set(x, 0, z); };
    for (const [i, dir, turns] of TURNS) { const [x, z] = POSTS[i], r = ROUND[i] + 0.75; let w = Math.atan2(p.x - x, p.z - z); to(x + Math.sin(w) * r, z + Math.cos(w) * r, 20); for (let k = 0; k < turns * 40; k++) { w += (dir * TAU) / 40; to(x + Math.sin(w) * r, z + Math.cos(w) * r, 1); } } to(...END, 30);
    this.end.set(END[0], heightAt(...END) + 0.55, END[1]); this.long = L.used + SLACK; this.green.p.copy(this.at); this.green.yaw = this.face; this.stale = true;
  }
  /** The place on its flipper where the loop is. */
  #flipper(o) { const s = Math.sin(this.face), c = Math.cos(this.face), x = -0.44, z = 0.17; o.set(this.at.x + c * x + s * z, this.at.y - 0.02, this.at.z - s * x + c * z); return o; }
  /** While she has the rope she cannot carry it over a sponge: it has grown fast in the folds of it. */
  far(x, y, z) { if (!this.held || this.done) return 99; let d = 99; POSTS.forEach(([px, pz], i) => { d = Math.min(d, Math.hypot(x - px, z - pz) - ROUND[i] + 0.06); }); return d; }
  get left() { return new Set(this.line.on.map((k) => k.i)).size; }

  take() { const G = this.game; this.held = true; this.#begin(); G.audio.drip(0.8); G.audio.gain(1); this.rest = 0; }
  drop() { if (!this.held) return; this.held = false; this.end.copy(this.tip || this.float.c); this.line.move(this.end.x, this.end.z); this.game.audio.drip(0.4); }
  #begin() { const G = this.game; if (G.noted('kn0')) return; G.note('kn0'); this.dive.level.log?.began('dq_knot'); }
  next() { return this.held ? (this.left ? 'Swim round the sponges with the end of the rope until it comes off them' : 'The rope is free. Take the loop off the turtle\u2019s flipper') : this.line && !this.left ? 'Take the loop off the turtle\u2019s flipper' : 'The rope is wound round three sponges. Take the loose end, the one with the float on it'; }
  get mark() { return this.held && this.left ? null : this.line && !this.left ? { pos: this.at, label: 'The turtle' } : { pos: this.end, label: 'The end of the rope' }; }

  target() {
    const c = this.float.c; if (this.done) { const g = this.green; return this.thanks || this.riding || this.dive.sit || g.p.distanceTo(c) > 2.5 ? null : { pos: g.p, label: 'Hold on to the turtle', act: () => this.#ride() }; }
    if (!this.left && this.at.distanceTo(c) < 2.7) return { pos: this.at, label: 'Take the loop off its flipper', act: () => this.#free() };
    if (!this.held) return this.end.distanceTo(c) < 2.3 ? { pos: this.end, label: 'Take the end of the rope', act: () => this.take() } : null;
    return this.rest > 3 ? { pos: this.end, label: 'Let go of the rope', act: () => this.drop() } : null;
  }

  update(dt) {
    const F = this.float, G = this.game; this.t += dt; if (this.riding) return this.#carry(dt); if (this.done) { if (this.thanks) this.#thank(dt); if (this.pack.visible) this.#pack(dt); return; }
    const c = F.c, L = this.line, g = this.green, l = c.distanceTo(this.at); if (!G.noted('kn0') && (l < 5.5 || this.held)) this.#begin();
    // It sits there and waits. Now and then it tries to get away, and the rope goes tight
    this.tug = Math.max(0, this.tug - dt); if (this.tug === 0 && R() < dt * (l < 9 ? 0.16 : 0.05)) { this.tug = 1.7; if (l < 16) this.dive.sand(this.at, 9); } const k = Math.sin(Math.min(1, this.tug / 1.7) * Math.PI); g.p.set(this.at.x + Math.sin(this.face) * 0.16 * k, this.at.y + 0.10 * k, this.at.z + Math.cos(this.face) * 0.16 * k); g.yaw = this.face + 0.05 * Math.sin(this.t * 9) * k; g.pitch = -0.22 * k; g.roll = 0.05 * Math.sin(this.t * 7) * k; g.beat = 1.2 + 7 * k; g.B.value.y = damp(g.B.value.y, 0.08 + 0.9 * k, 6, dt); g.speed = 0;
    if (this.held) {
      const before = this.left, turns = L.on.length; L.move(c.x, c.z); const s = L.last(n), over = L.used - this.long, d = Math.hypot(c.x - s.x, c.z - s.z); // no further than it is long
      if (over > 0) { const ux = (c.x - s.x) / Math.max(d, 0.01), uz = (c.z - s.z) / Math.max(d, 0.01), e = Math.min(over, 0.4); c.x -= ux * e; c.z -= uz * e; const o = F.v.x * ux + F.v.z * uz; if (o > 0) { F.v.x -= ux * o; F.v.z -= uz * o; if (o > 1.3 && !(this.hush > 0)) { this.hush = 0.8; F.jolt = Math.min(2, o * 0.5); G.audio.tone({ f: 130, f1: 84, t: 0.2, g: 0.08 }); } } L.move(c.x, c.z); } this.hush = Math.max(0, (this.hush || 0) - dt);
      const low = heightAt(c.x, c.z) + 3.1; if (c.y > low) { c.y = damp(c.y, low, 3, dt); F.v.y = Math.min(F.v.y, 0.3); } // and it is heavy
      this.rest = F.still > 1 ? this.rest + dt : 0; if (this.left < before) { G.audio.gain(3 - this.left); G.audio.trill(); this.dive.sand(s, 8); if (!this.left) { G.player.happy = 1.6; this.dive.level.log?.moved('dq_knot'); } } if (turns !== L.on.length) this.stale = true;
      a.set(s.x - c.x, 0, s.z - c.z).normalize(); (this.tip ||= new V3()).set(c.x + a.x * F.size * 0.8, c.y - F.size * 0.45, c.z + a.z * F.size * 0.8); this.cork.position.set(c.x + a.x * F.size * 0.5, c.y - F.size * 0.42, c.z + a.z * F.size * 0.5); this.cork.rotation.set(HALF, Math.atan2(a.x, a.z), 0, 'YXZ'); this.end.copy(this.tip); this.stale = true;
    } else { // Its float stands up from the sand and sways
      const e = this.end, h = heightAt(e.x, e.z) + 0.55; if (L.used > this.long) { const s = L.last(n), d = Math.hypot(e.x - s.x, e.z - s.z), q = (L.used - this.long) / Math.max(d, 0.1); e.x += (s.x - e.x) * q; e.z += (s.z - e.z) * q; L.move(e.x, e.z); } if (Math.abs(e.y - h) > 0.01) { e.y = damp(e.y, h, 1.2, dt); this.stale = true; } const w = this.dive.sway, x = w ? w.y * 0.16 : 0; this.cork.position.set(e.x + Math.sin(this.t * 0.9) * 0.05, e.y + 0.06, e.z + x); this.cork.rotation.set(0.25 * Math.sin(this.t * 0.9 + 1), 0, 0.3 * Math.sin(this.t * 0.7)); this.near = e.distanceTo(c) < 26; if (this.near) { this.lag = (this.lag || 0) + dt; if (this.lag > 0.05) { this.lag = 0; this.stale = true; } }
    }
    this.#flipper(this.hook); this.hook.x += g.p.x - this.at.x; this.hook.z += g.p.z - this.at.z; this.hook.y = g.p.y; this.loop.position.copy(this.hook); this.loop.rotation.set(0.5, this.face + 0.4, 1.25); if (this.stale || k > 0.01) { this.stale = false; this.#draw(); }
  }

  /** Puts the tube where the line is. */
  #draw() {
    const L = this.line, X = (this.X ||= new Float32Array(MAX * 3)); let k = 0, len = 0; const add = (x, y, z) => { if (k >= MAX) return; X[k * 3] = x; X[k * 3 + 1] = y; X[k * 3 + 2] = z; k++; }, span = (p, q, slack) => { // from p to q, hanging down as far as there is rope to spare, and lying on the sand where it gets that far
      const l = Math.hypot(q.x - p.x, q.z - p.z), c = Math.max(3, Math.min(56, Math.ceil(l * 4))), sag = Math.min(1.6, Math.sqrt(Math.max(0, slack) * l * 0.375)), side = Math.min(0.7, slack * 0.22); for (let i = 1; i < c; i++) { const u = i / c, w = 4 * u * (1 - u), o = Math.sin(u * 7.5 + 1) * w * side, x = p.x + (q.x - p.x) * u + ((q.z - p.z) / l) * o, z = p.z + (q.z - p.z) * u - ((q.x - p.x) / l) * o; add(x, Math.max(heightAt(x, z) + THICK, p.y + (q.y - p.y) * u - sag * w), z); } };
    const p = new V3().copy(this.hook), q = new V3(), spare = Math.max(0, this.long - L.used); add(p.x, p.y, p.z); let prev = -1, lift = 0; for (const o of L.on) { const [x, z, s] = POSTS[o.i], g = heightAt(x, z) + 0.5 * s; L.spot(o.i, o.a0, q); q.y = g; span(p, q, 0.02); const arc = Math.abs(o.a1 - o.a0), c = Math.max(1, Math.ceil(arc / 0.2)); for (let i = 0; i <= c; i++) { const w = o.a0 + ((o.a1 - o.a0) * i) / c; L.spot(o.i, w, q); q.y = g + (arc * i * 0.075) / c / 1.0 + 0.02 * Math.sin(w * 3); const e = 1 + 0.03 * Math.sin(w * 5 + o.i); add(x + (q.x - x) * e, q.y, z + (q.z - z) * e); } p.copy(q); }
    span(p, this.end, this.held ? spare : spare + 0.4); add(this.end.x, this.end.y, this.end.z);
    const P = this.P.array, N = this.N.array, A = this.A.array; for (let i = 0; i < k; i++) { const i0 = Math.max(0, i - 1) * 3, i1 = Math.min(k - 1, i + 1) * 3, o = i * 3; t.set(X[i1] - X[i0], X[i1 + 1] - X[i0 + 1], X[i1 + 2] - X[i0 + 2]).normalize(); n.set(t.z, 0, -t.x); if (n.lengthSq() < 1e-4) n.set(1, 0, 0); n.normalize(); m.crossVectors(t, n); if (i) len += Math.hypot(X[o] - X[o - 3], X[o + 1] - X[o - 2], X[o + 2] - X[o - 1]); for (let j = 0; j < SIDES; j++) { const w = (j / SIDES) * TAU, c = Math.cos(w), s = Math.sin(w), e = (i * SIDES + j) * 3; for (let d = 0; d < 3; d++) { const u = (d === 0 ? n.x : d === 1 ? n.y : n.z) * c + (d === 0 ? m.x : d === 1 ? m.y : m.z) * s; N[e + d] = u; P[e + d] = X[o + d] + u * THICK; } A[(i * SIDES + j) * 2] = len; A[(i * SIDES + j) * 2 + 1] = j / SIDES; } }
    this.geo.setDrawRange(0, Math.max(0, k - 1) * SIDES * 6); this.P.needsUpdate = this.N.needsUpdate = this.A.needsUpdate = true;
  }

  // ---- It is free
  #free() {
    const G = this.game, D = this.dive, g = this.green; this.done = true; this.held = false; this.thanks = 0.001; this.loop.visible = this.rope.visible = this.cork.visible = false; this.pack.visible = true; this.pk = 0; this.from = this.at.clone(); G.note('kn'); D.sand(this.at, 22); this.float.jolt = 1.4; G.audio.drip(1); G.audio.trill(); G.player.happy = 3; this.ang = Math.atan2(g.p.x - this.float.c.x, g.p.z - this.float.c.z);
    G.fulfill('dknot', 20, 'The turtle is free', g.p); D.level.log?.ended('dq_knot');
  }
  /** It swims once all the way round her, close, before it goes its way. */
  #thank(dt) {
    const g = this.green, c = this.float.c, u = (this.thanks += dt), up = smooth(0, 1.4, u); this.ang += dt * 0.72 * up; const r = 2.0 + 0.8 * smooth(9, 12, u); a.set(c.x + Math.sin(this.ang + 0.55) * r, Math.max(heightAt(c.x, c.z) + 1.1, c.y + 0.35 + 0.35 * Math.sin(u * 0.9)), c.z + Math.cos(this.ang + 0.55) * r); g.swim(dt, a, 1.55 * up, 1.9); g.beat = 2.6 + g.speed * 1.6; g.B.value.y = damp(g.B.value.y, 0.85, 2, dt); if (!this.kiss && u > 4.5) { this.kiss = true; this.game.particles.hearts(a.copy(g.p).setY(g.p.y + 0.5), 4); } if (u > 12 || g.p.distanceTo(c) > 14) { this.thanks = 0; g.state = 'go'; g.t = 0; g.n = 1; }
  }
  /** The rope comes along, rolled up, in her bubble: nobody is going to swim into it again. */
  #pack(dt) { const F = this.float, k = (this.pk = Math.min(1, this.pk + dt * 0.9)), o = this.pack; a.set(0, -F.size * 0.5, 0); o.position.lerpVectors(this.from, a.add(F.c), smooth(0, 1, k)); o.rotation.set(0.25 * Math.sin(this.t * 0.8), this.t * 0.25, 0.2 * Math.sin(this.t * 0.6)); o.scale.setScalar(Math.min(1.15, 0.6 + k)); if (k >= 1 && !this.kept) { this.kept = true; this.game.keep('rope'); } /* good for something on the farm, levels/farm/tug.js */ }
  /** She has come up, and has left it there where it does no harm. */
  away() { this.drop(); this.riding = false; this.pack.visible = false; this.thanks = 0; }

  // ---- On its back
  #ride() {
    const D = this.dive, g = this.green, view = { yaw: g.yaw + Math.PI, pitch: 0.2, dist: 3.5 }; this.riding = true; this.far0 = 0; let best = 0, l = 1e9; TOUR.forEach((p, i) => { const q = p.distanceTo(g.p); if (q < l) { l = q; best = i; } }); this.stop = best; this.game.audio.trill(); this.seat = new V3().copy(this.float.c); D.hang({ at: this.seat, view, pose: 'float', rate: 6, yaw: g.yaw, words: 'Let go', end: () => { this.riding = false; g.state = 'go'; g.t = 0; } });
  }
  #carry(dt) {
    const g = this.green, S = this.dive.sit, T = TOUR[this.stop]; if (!S) { this.riding = false; return; } const l = g.swim(dt, T, T.y > -1.5 && g.p.y > -4 ? 2.2 : 3.1, 0.62); if (l < 3.2) this.stop = (this.stop + 1) % TOUR.length; if (g.p.y > -0.7) { g.p.y = -0.7; } const low = Math.max(heightAt(g.p.x, g.p.z), heightAt(g.p.x + Math.sin(g.yaw) * 2, g.p.z + Math.cos(g.yaw) * 2)) + 0.9; if (g.p.z > -38 && g.p.y < low) g.p.y = damp(g.p.y, low, 2, dt); g.beat = 1.9 + g.speed * 0.75; g.B.value.y = damp(g.B.value.y, 1, 1.5, dt); g.roll *= 0.985;
    const s = Math.sin(g.yaw), c = Math.cos(g.yaw); this.seat.set(g.p.x - s * 0.28, g.p.y + 0.80, g.p.z - c * 0.28); if (S.Q) S.Q.setFromAxisAngle(b.set(0, 1, 0), g.yaw); S.view.yaw = g.yaw + Math.PI; S.view.pitch = clamp(0.22 + g.pitch * 0.5, 0, 0.5); this.out += dt; if (this.out > 20 && !this.paid) { this.paid = true; const first = !this.game.noted('kn_r'); this.game.note('kn_r'); this.game.fulfill('dknot', first ? 6 : 3, 'A ride on the turtle', g.p); } if (!S.was) { S.was = true; this.out = 0; this.paid = false; }
  }
}
