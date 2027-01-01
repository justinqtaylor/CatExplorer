import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { Woodstar } from '../../../entities/woodstar.js';
import { site } from '../sites.js';
import { Spot, V, flat, piece, rnd } from './base.js';

// Beside the pond on the road to Taylor's Hill grows a patch of Turk's head cactus, the plant that the islands are named after. Five of them are in flower, and a hummingbird, a Bahama woodstar, looks after those: always one after the other, always in the same order.
// Whoever runs drives him up onto his twig. But whoever is at a flower before he is, and keeps still, gets looked at from very close.

export const TURKS_ACTIVITY = { id: 'turks', name: 'The red caps', hint: 'Beside the pond on the road to Taylor\u2019s Hill', cap: 14 };

/** The cactus: [x, z, size, how tall the cap is, 'flower' | 'fruit' | nothing]. The flowers stand in the order of the plants, not in the order of his round. */
const PATCH = [
  [-2.3, -1.2, 1.9, 0.115, 'flower'], [-0.4, -2.3, 1.65, 0.09, 'flower'], [2.0, -1.4, 2.05, 0.13, 'flower'], [1.6, 1.3, 1.75, 0.10, 'flower'], [-1.3, 1.7, 1.95, 0.12, 'flower'],
  [0.15, -0.35, 2.3, 0.16, 'fruit'], [-3.1, 0.75, 1.8, 0.10, 'fruit'], [3.2, 0.35, 1.9, 0.11, 'fruit'],
  [-2.75, -1.62, 1.1, 0.02], [0.45, 0.08, 1.2, 0.03], [2.52, -1.12, 1.25, 0.04], [-0.86, 2.12, 1.3, 0.035], [0.55, 2.65, 1.5, 0.07], [0.75, -2.95, 1.35, 0.05], [-1.0, 0.1, 0.95, 0],
];
const ROUND = [0, 2, 4, 1, 3], TWIG = [2.9, -3.1], tmp = new V(), tmp2 = new V(), ray = new THREE.Raycaster();
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

/** One of them, standing on the ground at 0: a ball with deep ribs and stars of thorns, and on top the red cap of bristles and wool that gave it its name. Adds to `green`, to `fine` with the thorns, and to `pink`, and returns how high and how wide it is. */
function turksHead(seed, s, cap, kind, green, fine, pink) {
  const R = rng(seed * 31 + 7), n = 12 + Math.floor(R() * 4), rad = 0.118 * s * R.range(0.94, 1.06), high = 0.215 * s * R.range(0.92, 1.1), off = R() * TAU, rc = 0.040 * s, up = new V(), side = new V(), out = new V(), o = new V();
  const at = (a, f) => { const c = Math.cos(f), crest = Math.abs(Math.cos(((a - off) * n) / 2)) ** 0.8, r = rad * Math.max(0, c) ** 0.86 * (0.80 + 0.20 * crest); return [Math.cos(a) * r, high * (0.44 + 0.56 * Math.sin(f)), Math.sin(a) * r, crest]; };
  const add = (list, P, C, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); if (I) g.setIndex(I); g.computeVertexNormals(); list.push(I ? g.toNonIndexed() : g); };
  const net = (nu, nv, f) => { const P = [], C = [], I = [], w = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [p, c] = f(i / nu, j / nv); P.push(...p); C.push(...c); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; I.push(a, b, a + 1, b, b + 1, a + 1); } return [P, C, I]; };
  add(green, ...net(15, n * 6, (u, v) => { const a = v * TAU, f = lerp(-0.85, 1.5708, u), [x, y, z, k] = at(a, f), old = smooth(0.42, 0.0, u) * (0.5 + 0.5 * noise2(a * 3 + seed, u * 9)), knob = smooth(0.90, 0.99, k) * smooth(0.55, 0.9, Math.sin(u * 52)), d = (0.74 + 0.34 * noise2(a * 9 + seed * 3, u * 22) + 0.22 * noise2(a * 31 + seed, u * 70)) * (1 + knob * 0.8), g = mix(mix([0.030, 0.062, 0.022], [0.115, 0.205, 0.062], k), [0.26, 0.20, 0.10], old * 0.85); return [[x, y, z], g.map((c) => c * d * lerp(0.55, 1, smooth(0.18, 0.5, u)))]; }));
  // Thorns: a star of them on every knob, and the longest in its middle
  const P = [], C = [], thorn = (o, d, l, w, c) => { side.set(-d.z, 0, d.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up.crossVectors(d, side); const e = [0, 1, 2].map((i) => o.clone().addScaledVector(side, Math.cos(i * 2.094) * w).addScaledVector(up, Math.sin(i * 2.094) * w)), t = o.clone().addScaledVector(d, l); for (let i = 0; i < 3; i++) { for (const p of [e[i], e[(i + 1) % 3], t]) P.push(p.x, p.y, p.z); C.push(...c.map((v) => v * 0.7), ...c.map((v) => v * 0.7), ...c); } };
  for (let k = 0; k < n; k++) for (let j = 0; j < 8; j++) { const a = off + (k / n) * TAU, f = lerp(-0.12, 1.12, (j + (k % 2) * 0.35) / 7.6), [x, y, z] = at(a, f), old = f < 0.25, tone = mix([0.66, 0.50, 0.30], [0.42, 0.19, 0.09], R()), c = old ? mix(tone, [0.34, 0.30, 0.25], 0.7) : tone; out.set(Math.cos(a) * Math.cos(f), Math.sin(f) * 0.9, Math.sin(a) * Math.cos(f)).normalize(); o.set(x, y, z).addScaledVector(out, -0.001); const t1 = new V(-Math.sin(a), 0, Math.cos(a)), t2 = new V().crossVectors(t1, out); for (let i = 0; i < 7; i++) { const w = (i / 7) * TAU + R() * 0.4, d = new V().addScaledVector(t1, Math.cos(w)).addScaledVector(t2, Math.sin(w)).addScaledVector(out, 0.55).normalize(); thorn(o, d, 0.0165 * s * R.range(0.8, 1.25), 0.00078 * s, c); } thorn(o, out.clone().addScaledVector(t2, 0.25).normalize(), 0.022 * s * R.range(0.8, 1.25), 0.00095 * s, c); }
  // The cap grows a little every year. Between the bristles there is white wool
  if (cap > 0) {
    const y0 = high * 0.955, h = cap * s * 0.62, top = y0 + h; add(green, ...net(18, 32, (u, v) => { const a = v * TAU, e = u < 0.72 ? 0 : (u - 0.72) / 0.28, ca = Math.cos(a), sa = Math.sin(a), w = noise2(ca * 5.2 + seed * 3, sa * 5.2 + u * 34), r = rc * (e ? Math.max(0, Math.cos(e * 1.5708)) ** 0.6 : 1 + 0.03 * Math.sin(u * 17 + seed)) * (0.96 + 0.08 * w), y = u < 0.72 ? lerp(y0 - 0.012, top, u / 0.72) : top + Math.sin(e * 1.5708) * rc * 0.42, wool = smooth(0.52, 0.76, noise2(ca * 7 + seed * 2, sa * 7 + u * 21)); return [[Math.cos(a) * r, y, Math.sin(a) * r], mix(mix([0.20, 0.035, 0.022], [0.44, 0.085, 0.045], w), [0.56, 0.40, 0.30], wool * 0.42 * (1 - e * 0.5)).map((c) => c * lerp(0.7, 1, u))]; }));
    for (let i = 0, m = Math.round(400 + h * 4200); i < m; i++) { const a = R() * TAU, u = R(), e = u > 0.62 ? (u - 0.62) / 0.38 : 0, r = rc * (e ? Math.cos(e * 1.4) : 1), y = e ? top + Math.sin(e * 1.4) * rc * 0.42 : lerp(y0, top, u / 0.62); thorn(o.set(Math.cos(a) * r * 0.97, y, Math.sin(a) * r * 0.97), new V(Math.cos(a) * (1 - e * 0.7), 0.35 + e, Math.sin(a) * (1 - e * 0.7)).normalize(), 0.0068 * s * R.range(0.7, 1.4), 0.00068 * s, mix([0.52, 0.10, 0.045], [0.24, 0.035, 0.022], R())); }
    add(fine, P, C); const crown = top + rc * 0.40; if (kind === 'flower') for (let i = 0; i < 6; i++) { const a = i * 1.047 + R() * 0.5, r = rc * 0.60, c = new V(Math.cos(a) * r, crown - 0.004, Math.sin(a) * r), lean = new V(Math.cos(a) * 0.45, 1, Math.sin(a) * 0.45).normalize(), e = new V(-Math.sin(a), 0, Math.cos(a)), g = new V().crossVectors(e, lean), size = 0.0088 * s * R.range(0.85, 1.15), FP = [], FC = []; for (let k = 0; k < 11; k++) { const w = (k / 11) * TAU, d = new V().addScaledVector(e, Math.cos(w)).addScaledVector(g, Math.sin(w)), t = new V().crossVectors(lean, d), at2 = (l, b) => c.clone().addScaledVector(lean, size * (0.15 + 0.75 * l)).addScaledVector(d, size * (0.12 + 0.9 * l * l)).addScaledVector(t, b * size * 0.26), Q = [at2(0, -0.5), at2(0, 0.5), at2(0.62, 1), at2(1, 0), at2(0.62, -1)]; for (const [x, y, z] of [[0, 1, 2], [0, 2, 4], [4, 2, 3]]) for (const m of [x, y, z]) { FP.push(...Q[m].toArray()); FC.push(...(m < 2 ? [0.62, 0.10, 0.26] : [0.86, 0.17, 0.44])); } } add(pink, FP, FC); }
    return { top: crown + 0.012 * s, r: rad };
  }
  add(fine, P, C); return { top: high, r: rad };
}

export class Turks extends Spot {
  constructor(level) {
    const S = site('turks'); super(level, 'turks', S.x, S.z); const green = [], fine = [], pink = [], c = Math.cos(S.yaw), s = Math.sin(S.yaw), world = (x, z) => [S.x + c * x + s * z, S.z - s * x + c * z], thorny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }), petals = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), ripe = new THREE.MeshStandardMaterial({ color: 0xe0386c, roughness: 0.28 });
    this.root = new THREE.Group(); this.root.position.copy(this.at); level.scene.add(this.root); this.flowers = []; this.fruits = []; this.spiny = [];
    PATCH.forEach(([x, z, size, cap, kind], i) => {
      const [wx, wz] = world(x, z), y = level.heightAt(wx, wz) - 0.012, a = [], b = [], e = [], k = turksHead(i + 3, size, cap, kind, a, e, b), move = (g) => g.translate(wx - this.at.x, y - this.at.y, wz - this.at.z); green.push(...a.map(move)); fine.push(...e.map(move)); pink.push(...b.map(move)); level.physics.addCylinder({ x: wx, z: wz, r: k.r * 0.9, top: y + k.top * 0.92, bottom: y - 0.5, tag: 'nocam' }); this.spiny.push({ x: wx, z: wz, r: k.r * 0.9 + 0.12, low: y + k.top * 0.5 }); const head = new V(wx, y + k.top, wz);
      if (kind === 'flower') this.flowers[i] = { pos: head, met: false }; if (kind === 'fruit') { const R = rng(i * 7), g = mergeGeometries(Array.from({ length: 4 }, (_, j) => { const w = j * 1.6 + R(), r = 0.040 * size * 0.55, l = 0.017 * size * R.range(0.8, 1.15); return new THREE.CapsuleGeometry(0.0052 * size, l, 5, 12).scale(1, 1, 1).translate(0, l * 0.62, 0).rotateZ(-0.35).rotateY(-w).translate(Math.cos(w) * r, -0.014 * size, Math.sin(w) * r); })); const m = piece(g, ripe, this.root, wx - this.at.x, head.y - this.at.y, wz - this.at.z); this.fruits.push({ pos: head, m, gone: false }); }
    });
    const add = (l, m, to) => { const o = new THREE.Mesh(mergeGeometries(l), m); o.receiveShadow = true; o.castShadow = !to; o.userData.noWall = true; this.root.add(o); return o; }; add(green, thorny); const near = [add(fine, thorny, 1), add(pink, petals, 1)]; this.#twig(level, ...world(...TWIG)); level.fade(this.root, 0, 120); for (const o of near) level.fade(o, 0, 24);
    this.bird = new Woodstar(); level.scene.add(this.bird.group); this.pos = this.perch.clone(); this.yaw = 0; this.i = 0; this.mode = 'perch'; this.t = 2; this.met = 0; this.calm = 0; this.hum = 0; this.v = 0; this.eye = new V(); this.marks = [...ROUND.map((i) => ({ pos: this.flowers[i].pos, label: 'A flower on his round' }))];
  }
  /** A bush that has been dead for a long time. From its highest twig he can see everything. */
  #twig(level, x, z) {
    const y = level.heightAt(x, z), R = rng(5), G = [], grow = (p, d, l, r, n) => { const pts = [p.clone()], e = d.clone(); for (let i = 1; i <= 4; i++) { e.add(tmp.set(R.range(-0.22, 0.22), R.range(-0.08, 0.16), R.range(-0.22, 0.22))).normalize(); pts.push(pts[i - 1].clone().addScaledVector(e, l / 4)); } const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 8, r, 5), A = g.attributes.position, w = new V(); for (let i = 0; i <= 8; i++) { c.getPointAt(i / 8, w); const k = lerp(1, n ? 0.62 : 0.3, i / 8) * (1 + 0.12 * Math.sin(i * 2.3)); for (let j = 0; j <= 5; j++) { const m = i * 6 + j; A.setXYZ(m, w.x + (A.getX(m) - w.x) * k, w.y + (A.getY(m) - w.y) * k, w.z + (A.getZ(m) - w.z) * k); } } g.computeVertexNormals(); G.push(g); if (n) for (let i = 0; i < 3; i++) { const o = c.getPointAt([0.45, 0.75, 1][i]); grow(o, e.clone().add(tmp.set(R.range(-0.8, 0.8), R.range(0.1, 0.7), R.range(-0.8, 0.8))).normalize().clone(), l * R.range(0.55, 0.75), r * 0.55, n - 1); } return pts[4]; };
    let best = new V(0, -1, 0); for (const [a, b] of [[0.3, 0.9], [2.5, 0.75], [4.4, 1.0]]) grow(new V(Math.cos(a) * 0.05, -0.1, Math.sin(a) * 0.05), new V(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(), 0.62 * b, 0.019, 2); const g = mergeGeometries(G), A = g.attributes.position; for (let i = 0; i < A.count; i++) if (A.getY(i) > best.y) best.fromBufferAttribute(A, i); const m = piece(g, new THREE.MeshStandardMaterial({ color: 0x9a9084, roughness: 0.9 }), this.root, x - this.at.x, y - this.at.y, z - this.at.z); m.userData.noWall = true; this.perch = new V(x + best.x, y + best.y + 0.004, z + best.z);
  }

  markers() { return [...this.marks, ...this.fruits.filter((f) => !f.gone).map((f) => ({ pos: f.pos, label: 'Ripe fruit' }))]; }
  target(p) { if (p.host || !p.grounded || p.model.held || this.far > 6) return null; const f = this.fruits.find((k) => !k.gone && flat(k.pos, p.pos) < 0.95); return f ? { pos: f.pos, label: 'Taste the pink fruit', range: 1, act: () => this.#taste(f, p) } : null; }
  #taste(f, p) { const G = this.game, n = this.fruits.filter((k) => k.gone).length; f.gone = true; p.swat(); G.audio.rustle(0.25); this.level.later(0.12, () => { f.m.visible = false; p.happy = 1.6; G.particles.sparkle(f.pos, 5, [2.2, 0.5, 1.0], 0.25); this.earn(1, ['Sweet, and a little sour', 'It is full of tiny black seeds', 'The last ripe one'][n], f.pos); }); }

  // ---------------------------------------------------------------- the bird
  /** Nobody stands on one of these for long. */
  #sting(p) {
    const c = this.spiny.find((k) => p.pos.y > k.low && flat(k, p.pos) < k.r); if (!c) return; const d = flat(c, p.pos), a = d > 0.03 ? Math.atan2(p.pos.x - c.x, p.pos.z - c.z) : p.yaw, A = this.game.audio; p.vel.set(Math.sin(a) * 2.6, 2.8, Math.cos(a) * 2.6); p.grounded = false; p.flung = true; p.lunging = false; p.peak = p.pos.y; A.voice({ pitch: [820, 1050, 760], form1: [1100, 1400, 1100], form2: [2500, 2800, 2400], t: 0.2, g: 0.12 }); if ((this.ouch = (this.ouch || 0) + 1) < 3) this.game.hud.hint('Thorns, all the way round', 3);
  }
  get flower() { return this.flowers[ROUND[this.i]]; }
  /** She has been keeping still at this flower for a moment. */
  #waits(f) { const p = this.cat; return this.calm > 0.7 && !p.host && flat(p.pos, f.pos) < 1.15; }
  #nose(out) { const B = this.cat.model.bones.head; B.updateWorldMatrix(true, false); return out.set(0, 0.012, 0.05).applyMatrix4(B.matrixWorld); }
  /** An arm's length beside her head, on the side where he comes from, so that she does not stand between him and the player. */
  #beside(out) { const a = this.game.rig.yaw, k = (this.hand || 1) * 0.40; this.#nose(out); out.x += Math.cos(a) * k - Math.sin(a) * 0.10; out.z += -Math.sin(a) * k - Math.cos(a) * 0.10; out.y += 0.13; return out; }
  /** On top of her head behind the ears, where the player can see him, or on the hat that she wears. */
  #crown(out) {
    const p = this.cat, B = p.model.bones.head; B.updateWorldMatrix(true, false); if (this.top === undefined) { const F = p.model.real?.field; let y = 0.56; if (F) while (y > 0.44 && F(0, y, 0.234) > 0) y -= 0.001; else y = 0.50; this.top = y - 0.435 + (p.model.real?.L.fur || 0) * 0.5; const from = new V(0, 0.45, -0.021).applyMatrix4(B.matrixWorld), down = tmp2.set(0, -1, 0).transformDirection(B.matrixWorld), list = []; B.traverseVisible((m) => { if (m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh) list.push(m); }); ray.set(from, down); ray.far = 1; const h = ray.intersectObjects(list, false)[0]; if (h) this.top = Math.max(this.top, B.worldToLocal(tmp2.copy(h.point)).y); }
    return out.set(0, this.top, -0.021).applyMatrix4(B.matrixWorld);
  }
  /** Where he hangs in the air to drink from this flower: on the side that she is not on. */
  #before(f, out) { const p = this.cat, a = flat(p.pos, f.pos) < 2 ? Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z) + 1.25 : this.side ?? 0; this.dir = a; return out.set(f.pos.x + Math.sin(a) * Woodstar.bill.z, f.pos.y - Woodstar.bill.y + 0.012, f.pos.z + Math.cos(a) * Woodstar.bill.z); }
  #to(mode, where) { this.mode = 'fly'; this.next = mode; this.where = where; this.from = this.pos.clone(); this.t = 0; where(tmp); this.secs = clamp(this.pos.distanceTo(tmp) / 6.5, 0.26, 1.2); this.bow = rnd(0.10, 0.26) * this.secs; this.game.audio.hiss({ f0: 420, f1: 1500, t: this.secs * 0.8, g: 0.035 * this.near, q: 2.2 }); }
  #onward() { this.i = (this.i + 1) % ROUND.length; const f = this.flower; this.side = Math.atan2(this.pos.x - f.pos.x, this.pos.z - f.pos.z); this.#to('drink', (o) => this.#before(f, o)); }
  /** Up onto the twig, where he says what he thinks. */
  #away() { this.#to('perch', (o) => o.copy(this.perch)); this.secs = Math.min(this.secs, 0.55); this.scold = 0.25; this.leave(); }
  leave() { if (this.cat.gaze === this.eye) this.cat.gaze = null; }
  #tick(n) { const A = this.game.audio; for (let i = 0; i < n; i++) A.tone({ f: rnd(5000, 5600), f1: 4300, t: 0.028, g: 0.05 * this.near, type: 'triangle', delay: i * rnd(0.075, 0.1) }); }

  update(dt) {
    const p = this.cat, G = this.game, B = this.bird, d3 = this.far; B.group.visible = d3 < 60; if (d3 > 60) { this.leave(); return; } dt = Math.min(dt, 0.05); this.greet(9, 'Turk\u2019s head cactus, which gave the islands their name');
    this.near = clamp(1.3 - p.pos.distanceTo(this.pos) / 11); this.calm = p.grounded && p.speed < 0.15 && p.swatT <= 0 ? this.calm + dt : 0; this.t += dt; const d = p.pos.distanceTo(this.pos), f = this.flower, old = tmp2.copy(this.pos), scared = !p.host && this.mode !== 'perch' && !(this.mode === 'fly' && this.next === 'perch') && ((p.speed > 2.6 && d < 2.6) || (p.speed > 0.6 && d < 1.0) || (p.swatT > 0 && d < 1.5)); let turn = 0, nod = 0, face = this.yaw, quick = 14;
    if (p.grounded && !p.host && d3 < 6) this.#sting(p);
    // The first time she has watched him for a while
    if (!this.told && !this.met && d3 < 7 && G.state === 'play' && this.mode !== 'perch' && (this.seen = (this.seen || 0) + dt) > 7) { this.told = true; G.hud.hint('He goes to his five flowers in the same order, over and over. Be at one before he is, and keep still', 8); }
    if (scared) this.#away();
    else if (this.mode === 'fly') {
      const u = clamp(this.t / this.secs), e = smooth(0, 1, u); this.where(tmp); this.pos.lerpVectors(this.from, tmp, e); this.pos.y += Math.sin(e * Math.PI) * this.bow; const x = tmp.x - this.from.x, z = tmp.z - this.from.z; if (x * x + z * z > 0.01 && u < 0.7) face = Math.atan2(x, z); else face = this.next === 'drink' ? this.dir + Math.PI : this.next === 'meet' ? this.#toHer() : this.next === 'crown' ? p.yaw : this.yaw; quick = 18; if (u >= 1) { this.mode = this.next; this.t = 0; this.paid = false; if (this.mode === 'crown') G.audio.hiss({ f0: 300, f1: 200, t: 0.12, g: 0.02, q: 1 }); }
    } else if (this.mode === 'drink') {
      // From one flower on the cap to the next, the bill in each for a moment
      this.#before(f, tmp); const k = Math.floor(this.t / 0.55), s = (this.t / 0.55) % 1, a = k * 2.1, dip = Math.sin(clamp(s * 1.25) * Math.PI) * 0.016, side = Math.sin(a) * 0.022; face = this.dir + Math.PI; tmp.x += Math.cos(this.dir) * side + Math.sin(this.dir) * (0.018 - dip); tmp.z += -Math.sin(this.dir) * side + Math.cos(this.dir) * (0.018 - dip); tmp.y += 0.004 * Math.sin(this.t * 7) - dip * 0.35; this.pos.lerp(tmp, 1 - Math.exp(-13 * dt)); nod = 0.16; if (this.t > 2.1) { this.leave(); this.#onward(); const g = this.flower; if (this.#waits(g)) this.#greetHer(); }
    } else if (this.mode === 'meet') {
      // A little to the left, a little to the right, and he looks her in the eye
      const a = this.#toHer(), w = Math.sin(this.t * 3.4) * 0.05; this.#beside(tmp); tmp.x += Math.cos(a) * w; tmp.z -= Math.sin(a) * w; tmp.y += 0.012 + 0.01 * Math.sin(this.t * 5.1); this.pos.lerp(tmp, 1 - Math.exp(-11 * dt)); face = a; turn = Math.sin(this.t * 2.1) * 0.35; this.eye.copy(this.pos); p.gaze = this.eye;
      if (this.t > 0.9 && !this.paid) { this.paid = true; this.#meet(f); } if (this.t > 2.9) { if (this.met >= 3 && (!this.over || Math.random() < 0.4) && f !== this.last) { this.leave(); this.top = undefined; this.#to('crown', (o) => this.#crown(o)); } else { this.leave(); this.#to('drink', (o) => this.#before(f, o)); } }
    } else if (this.mode === 'crown') {
      this.#crown(this.pos); face = p.yaw + 0.25; quick = 6; turn = Math.sin(this.t * 1.3) > 0.3 ? 0.6 : Math.sin(this.t * 0.9) < -0.4 ? -0.7 : 0; if (this.t > 1.2 && !this.paid) { this.paid = true; p.happy = 3; if (!this.over) { this.over = true; this.earn(4, 'He takes a rest on her head', this.pos); G.audio.gain(6); G.particles.sparkle(this.pos, 7, [2.4, 1.0, 1.8], 0.4); this.level.later(2.4, () => { if (this.far < 9) G.hud.hint('He knows her now. Whenever she waits at one of his flowers, he comes to look', 6); }); } } if (this.t > 7) { this.#tick(2); this.#to('drink', (o) => this.#before(f, o)); }
    } else {
      this.pos.copy(this.perch); face = this.far < 12 ? this.#toHer() : 0.6; quick = 5; turn = Math.sin(this.t * 1.7) * 0.6; if (this.far < 9 && (this.scold = (this.scold ?? 1) - dt) < 0) { this.scold = rnd(1.1, 2.2); this.#tick(2 + Math.floor(rnd(0, 3))); } if ((this.t > 3 && (this.calm > 0.6 || d > 4)) || this.t > 7) { this.i--; if (this.i < 0) this.i = ROUND.length - 1; this.#onward(); if (this.#waits(this.flower)) this.#greetHer(); }
    }
    // A low hum, as long as he is in the air
    this.v = lerp(this.v, dt ? old.distanceTo(this.pos) / dt : 0, 0.3); const sits = this.mode === 'perch' || this.mode === 'crown'; if (!sits && this.near > 0.55 && (this.hum -= dt) < 0) { this.hum = 0.24; const g = (this.near - 0.5) * 0.05; G.audio.tone({ f: rnd(88, 94), t: 0.36, g, type: 'triangle', a: 0.1 }); G.audio.hiss({ f0: 210, f1: 230, t: 0.34, g: g * 0.8, q: 3 }); }
    this.yaw = dampAngle(this.yaw, face, quick, dt); B.pose(dt, { sit: sits, v: this.v, turn, nod }); B.group.position.copy(this.pos); if (sits) B.group.position.y += this.mode === 'crown' ? 0.036 : 0.0275; if (this.mode === 'meet' || this.mode === 'crown' || (this.mode === 'fly' && (this.next === 'meet' || this.next === 'crown'))) G.rig.near = 1; B.group.rotation.y = this.yaw;
  }
  #toHer() { this.#nose(tmp); return Math.atan2(tmp.x - this.pos.x, tmp.z - this.pos.z); }
  /** She was there first. */
  #greetHer() { const p = this.cat, a = this.game.rig.yaw; this.hand = (this.pos.x - p.pos.x) * Math.cos(a) - (this.pos.z - p.pos.z) * Math.sin(a) < 0 ? -1 : 1; this.#to('meet', (o) => this.#beside(o)); }
  #meet(f) {
    const G = this.game; this.#tick(1); this.cat.happy = Math.max(this.cat.happy, 1); if (f.met) { if (this.met < 3 && !this.hinted) { this.hinted = true; G.hud.hint('This one he has seen you at, so try another flower', 5); } return; } f.met = true; this.last = null; const n = ++this.met; if (n > 3) return; this.earn([2, 2, 3][n - 1], ['She was there first', 'He has a good look at her', 'He is not surprised anymore'][n - 1], this.pos); G.audio.gain(n + 1);
    if (n < 3) this.level.later(1.6, () => { if (this.far < 9) G.hud.hint(n === 1 ? 'Now another of his flowers' : 'One more of his flowers', 4); }); else this.last = f; if (n === 3) this.level.later(1.6, () => { if (this.far < 9) G.hud.hint('Wait for him once more, and do not move at all', 5); });
  }
}
