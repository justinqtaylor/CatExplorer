import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { CAT_SCALE } from '../../entities/catModel.js';
import { Toy } from '../toy.js';
import { lit } from './air.js';
import { Frame, R, apart, at, heightTo, lean } from './ball.js';
import { RoundPhysics } from './physics.js';
import { Shape, Spot } from './spot.js';

// A closed bud, as large as her head, lies in the grass beyond the animals with three legs, and something in it moves. It belongs to the flower under the wide tree (picker.js): the same petals, closed the same way.
// She carries it there in her mouth. The flower opens, she hops into it, and the animal takes the bud from her, lays it down beside itself, and the flower closes over both. When it opens again there are two of them, and from then on there always are.
// What the animal does is in picker.js (`home`), what she does is here.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new V(0, 1, 0), TAU = Math.PI * 2;
export const BUD = { id: 'bud', name: 'Something in the grass', hint: 'Past the animals with three legs, something round is lying in the grass, and now and then it moves', cap: 18 };
/** About where it lies. The place itself is the nearest one that is flat and free. */
const ABOUT = at(300, 6), LONG = 0.245, STUB = 0.045;

// ---- What it looks like ----
/** It begins at the end of its short stalk and goes up from there. */
function shape() {
  const S = new Shape(), N = 90, prof = (t) => 0.088 * Math.max(0, Math.sin(Math.PI * t ** 0.72)) ** 0.78; S.grid(34, N, (i, j) => { const a = j * TAU, f = (((a + 1.1 * i) * 5) / TAU) % 1, lip = f * (1 - smooth(0.9, 1, f)), r = prof(Math.min(0.9995, i + 0.0005)) * (1 + 0.15 * lip * smooth(0.12, 0.4, i)); return S.put(Math.sin(a) * r, STUB + i * (LONG - STUB), Math.cos(a) * r, [0, 1, 0], [0, i, f, 0]); });
  S.grid(6, 10, (i, j) => { const a = j * TAU, r = 0.0135 * (i < 0.01 ? 0.75 : 1) + 0.010 * smooth(0.6, 1, i); return S.put(Math.sin(a) * r + 0.006 * (1 - i), i * (STUB + 0.004), Math.cos(a) * r, [0, 1, 0], [1, i, j, 0]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(S.a, 4)); g.setIndex(S.i); g.computeVertexNormals(); { /* the seam, where the first column lies on the last */ const n = g.attributes.normal; for (let i = 0; i <= 34; i++) { const a = i * (N + 1), b = a + N; v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } } return g;
}
const skin = (glow) => lit(new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide }), 'bud', { uniforms: { uGlow: glow }, vertHead: 'attribute vec4 part; varying vec4 vPart;', vert: 'vPart = part;', head: 'varying vec4 vPart; uniform float uGlow; vec3 gWarm = vec3(0.);', rough: 'roughnessFactor = vPart.x > .5 ? .8 : .5;', after: 'gl_FragColor.rgb += gWarm*uGlow;\n',
  color: `{ float t = vPart.y, f = vPart.z, n = texture2D(uNoise, vec2(f*.6 + t*.4, t*1.3)).g; vec3 c, coral = vec3(.80,.185,.120), pale = vec3(.90,.62,.42), green = vec3(.120,.165,.045); if (vPart.x > .5) c = mix(vec3(.30,.20,.08), green, smoothstep(.0, .3, t)); else { float vein = smoothstep(.10, .02, abs(fract(f*6. + n*.3) - .5))*(1. - t); c = mix(coral, pale, smoothstep(.25, .95, t + (n - .5)*.25)*.75); c = mix(c, vec3(.42,.040,.070), vein*.5); c *= 1. - .55*smoothstep(.16, .0, f)*smoothstep(.1, .35, t); /* what holds it from below */ float k = .30 + .15*cos(f*6.2832) ; c = mix(c, green*(.8 + .5*n), smoothstep(k + .03, k - .03, t)); gWarm = vec3(1.,.42,.18)*smoothstep(.95, .35, t)*smoothstep(.15, .45, t); } diffuseColor.rgb = c; }` });

export class Bud extends Toy {
  exit = null; stands = true;
  constructor(level) {
    super(level, 'bud'); const G = this.game; this.t = Math.random() * 9; this.rest = 0; this.has = null; this.glow = { value: 0 }; this.f = { at: new V(), way: new V(0, 1, 0), lie: 0 }; const g = shape(), m = skin(this.glow); this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.group = new THREE.Group(); this.group.add(this.mesh); this.group.visible = false; this.mine = new THREE.Group(); { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.scale.setScalar(1 / CAT_SCALE); this.mine.add(o); } level.globe.add(this.group); if (!this.home) this.#lies((this.first = this.#free())); level.prime(this.group);
    level.log.add({ id: 'planet:bud', get title() { return BUD.name; }, from: 'The grass past the animals with three legs', act: 'bud', quiet: true, about: 'It\u2019s a closed flower bud, as large as your head, and something in it is moving. There must be a very big flower somewhere.', begun: () => G.noted('bud_on'), done: () => G.noted('bud_born'), next: () => (this.home ? 'Stay near the flower and see what happens' : this.has ? 'Carry the bud to the wide tree with the red blossoms on top' : 'Pick up the bud'), marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: this.has ? 5 : 2, label })) });
  }
  get picker() { return this.level.picker; }
  /** It is back in its flower. */
  get home() { return this.game.noted('bud_home'); }
  #free() { const F = new Frame(), ph = new RoundPhysics(F, this.level.things), n = new V(); for (let i = 0; i < 80; i++) { const d = new Spot(ABOUT, i * 2.4).ahead(1.1 * Math.sqrt(i), 0, new V()); if (heightTo(d.x, d.y, d.z) < 0.5 || lean(d, n).dot(d) < 0.97) continue; F.put(d); const h = ph.heightAt(0, 0); if (ph.ceiling(0, 0, h + 0.4) < h + 9 || ph.resolve(v.set(0, h, 0), 0.8, 0.6, 0.1)) continue; return d; } return ABOUT.clone(); }
  /** On its side, at a place on the ball. */
  #lies(d) { this.spot = new Spot(d, 0.7); this.group.visible = false; this.#roll(0); }
  #roll(k) { this.spot.matrix(M, { up: 0.072 }); M.decompose(this.group.position, this.group.quaternion, v); this.mesh.position.set(0, 0, -0.12); this.mesh.rotation.set(Math.PI / 2 - 0.10, 0, 0); this.group.quaternion.multiply(q.setFromAxisAngle(w.set(0, 0, 1), k * 0.45)); this.group.position.addScaledVector(this.spot.d, Math.abs(k) * 0.012); }
  markers() { if (this.home) return []; const C = this.level.compass; return this.has ? [{ pos: C.place(this.picker.tree.dir, 6.5, 'bud', new V()), label: 'The tree with the red blossoms' }] : [{ pos: C.place(this.spot.d, 0.5, 'bud', new V()), label: BUD.name }]; }
  /** Two or three small notes, higher than those of the large one. */
  peep(k = 2, f = 940, pos = this.spot.at(0.2, v)) { const L = this.level, A = this.game.audio, d = apart(pos, L.top); if (d > 16 || L.cavern.in || L.story?.hush.on) return; const g = clamp(1 - d / 16) ** 1.2; A.from(L.frame.here(pos, new V()), () => { for (let i = 0; i < k; i++) for (const [m, b] of [[1, 0.034], [2, 0.009]]) A.tone({ f: f * (1 + i * 0.12) * m, f1: f * (1.2 + i * 0.12) * m, t: 0.10, g: b * g, a: 0.02, delay: i * 0.13, wet: 0.45 }); }); }

  // ---- What she can do ----
  target(p) {
    if (this.home || this.rest > 0 || p.host || !p.grounded) return null; const L = this.level, K = this.picker;
    if (this.has) { if (K.waits && apart(K.d, L.top) < 4.2) return { pos: L.frame.here(K.ball(0, 1.3, 0, v), new V()), label: 'Bring it the bud', range: 5, weight: 0.5, act: () => this.#bring() }; if (p.speed > 0.2 || apart(K.d, L.top) < 14) return null; return { pos: p.model.noseWorld(new V()), label: 'Put it down', range: 1, weight: 2.2, act: () => { this.#drop(); this.rest = 0.8; } }; }
    if (p.model.held || apart(this.spot.d, L.top) > 1.3) return null; return { pos: L.frame.here(this.spot.at(0.15, v), new V()), label: 'Pick it up', range: 1.4, act: () => this.take() };
  }
  take() {
    const G = this.game, p = this.cat, h = this.level.frame.here(this.spot.at(0, v), v); p.yaw = Math.atan2(h.x - p.pos.x, h.z - p.pos.z); this.has = p.model; p.model.carry(this.mine); this.#hold(); this.group.visible = false; this.rest = 0.6; G.audio.rustle(0.14); this.peep(3, 940, this.spot.at(0.4, v)); if (!G.noted('bud_on')) { G.note('bud_on'); this.earn(4, 'A very large bud', p.pos); this.level.log.began('planet:bud'); } this.level.log.follow('planet:bud'); G.hud.hint('It\u2019s a flower bud, and something in it is moving. Look for the wide tree with the red blossoms on top', 7);
  }
  /** Crosswise, its stalk between her teeth. */
  #hold() { const m = this.mine, p = this.cat, s = Math.sin(this.level.time * (5 + p.speed)) * Math.min(p.speed, 8) * 0.008; m.position.set(0.012, -0.012, 0.122); m.rotation.set(0.15, 0, -1.35 + s + this.stir * 0.10, 'YXZ'); }
  /** It lies where she is, or where it was before if she can't reach that place again. */
  #drop(away = false) { if (this.has?.held === this.mine) this.has.carry(null); this.has = null; const d = this.level.top, out = new Spot(d).ahead(0, 0, new V()); this.#lies(away || heightTo(d.x, d.y, d.z) < 0.3 || this.cat.pos.y > this.level.heightAt(this.cat.pos.x, this.cat.pos.z) + 0.6 ? this.first : out); }

  /** She hops into the open flower, holds still until the animal has taken the bud, and hops down again. */
  #bring() { const p = this.cat, K = this.picker, c = K.cat_, a = Math.atan2(c.x, c.z); this.step = 0; this.s = 0; this.from = this.level.frame.ball(p.pos.x, p.pos.y, p.pos.z, new V()); this.to = this.#in(a, 0.98); this.out = [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.5, -1.5].map((o) => this.#in(a + o, 2.75, true)).find(Boolean) || this.from.clone(); p.attach(this); this.game.audio.jump(); }
  /** A place on the ball, so far from the middle of the flower. `free`: only if there is room for her. */
  #in(a, m, free) { const L = this.level, K = this.picker, F = L.frame, h = F.here(K.ball(Math.sin(a) * m, 0, Math.cos(a) * m, v), u), y = L.physics.ground(h.x, h.z, h.y + (free ? 0.5 : 1.3)).y; if (free && L.physics.resolve(w.set(h.x, y, h.z), 0.22, 0.4, 0.1)) return null; return F.ball(h.x, y, h.z, new V()); }
  control(dt, p) {
    const L = this.level, K = this.picker, F = L.frame, hop = (a, b, k) => { v.lerpVectors(a, b, k); v.addScaledVector(w.copy(v).normalize(), Math.sin(k * Math.PI) * 0.42); F.here(v, p.pos); }, mid = F.here(K.ball(0, 1.05, 0, v), new V()); p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; this.s += dt; const yaw = Math.atan2(mid.x - p.pos.x, mid.z - p.pos.z); if (this.step !== 2) p.yaw += Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)) * (1 - Math.exp(-9 * dt)); if (!this.view) { const side = Math.sin(this.game.rig.yaw - yaw) < 0 ? -1 : 1; this.view = { yaw: yaw + side * 1.75, pitch: 0.16, dist: 3.7, look: mid, fov: 46 }; } else this.view.look.copy(mid);
    if (this.step === 0) { const k = clamp(this.s / 0.62); hop(this.from, this.to, smooth(0, 1, k)); p.pose = k < 1 ? 'rise' : 'stand'; if (k >= 1) { this.step = 1; this.s = 0; this.giving = true; } return true; }
    if (this.step === 1) { F.here(this.to, p.pos); p.pose = 'stand'; p.happy = 1; if (!this.taken && this.s < 9) return true; if (!this.taken) this.handOver(); if ((this.wait = (this.wait || 0) + dt) < 2.2) return true; this.step = 2; this.s = 0; const a = F.here(this.to, v).clone(), b = F.here(this.out, v); p.yaw = Math.atan2(b.x - a.x, b.z - a.z); this.game.audio.jump(); return true; }
    const k = clamp(this.s / 0.6); hop(this.to, this.out, k); p.pose = 'rise'; return k < 1;
  }
  released(p) { this.view = null; this.giving = false; this.rest = 0.6; p.hostSpeed = 0; if (!this.taken) return; const h = this.level.frame.here(this.picker.ball(0, 0, 0, v), v); p.yaw = Math.atan2(h.x - p.pos.x, h.z - p.pos.z); }
  /** For the animal: where the bud in her mouth is, in the coordinates of the flower. */
  mouth() { const o = this.mine, F = this.level.frame, K = this.picker, inF = (x, y, z, out) => { o.localToWorld(out.set(x, y, z)); F.ball(out.x, out.y, out.z, out); return K.toFlower(out, out); }; inF(0, 0, 0, this.f.at); inF(0, LONG / CAT_SCALE, 0, this.f.way).sub(this.f.at).normalize(); return this.f; }
  /** It has the bud now. */
  handOver() { const G = this.game; if (this.taken) return; this.mouth(); this.taken = true; if (this.has?.held === this.mine) this.has.carry(null); this.has = null; this.picker.group.add(this.mesh); this.held = true; this.put(); G.note('bud_home'); this.earn(4, 'It belongs to this flower', this.cat.pos); this.level.log.moved('planet:bud'); }
  put() { this.mesh.position.copy(this.f.at); this.mesh.quaternion.setFromUnitVectors(UP, this.f.way); }
  /** The flower has closed over it. */
  gone() { this.held = false; this.mesh.removeFromParent(); }
  #born() { const G = this.game; G.note('bud_born'); this.cat.happy = 1.5; this.earn(10, 'Now there are two of them', this.cat.pos); G.audio.gain(5); this.level.log.ended('planet:bud'); }

  update(dt) {
    const L = this.level, p = this.cat, G = this.game, K = this.picker; dt = Math.min(dt, 0.05); this.rest -= dt; this.t += dt; const c = this.t % 3.4, k = (this.stir = c < 0.9 ? Math.sin(c * 15) * Math.sin((c / 0.9) * Math.PI) : 0); this.glow.value = 0.10 + 0.05 * Math.sin(this.t * 1.7) + 0.16 * Math.abs(k); if (c < dt && !this.home) this.peep(2, 940, this.has ? w.copy(L.top).multiplyScalar(R + 1) : this.spot.at(0.2, v));
    if (this.held) this.put(); if (this.home) { this.group.visible = false; if (!G.noted('bud_born') && K.kid && K.kidUp > 0.55 && apart(K.d, L.top) < 40) this.#born(); return; }
    // The other cat has taken over, or she has something else in her mouth
    if (this.has && this.has.held !== this.mine) { this.has = null; this.#drop(); } else if (this.has && this.has !== p.model) { this.has.carry(null); if (p.model.held) this.#drop(); else { this.has = p.model; p.model.carry(this.mine); } }
    if (this.has) { const m = L.landing?.mode; if (m === 'in' || m === 'up' || L.cavern.in) { this.#drop(true); G.hud.hint('The bud stays where it was, in the grass', 5); } else this.#hold(); return; }
    const d = apart(this.spot.d, L.top); this.group.visible = !L.cavern.in && L.high < 60 && d < 70; if (!this.group.visible) return; this.#roll(k); if (d < 7 && !this.told && !G.noted('bud_on') && G.state === 'play') { this.told = true; G.hud.hint('Something in the grass just moved', 4); }
  }
}
