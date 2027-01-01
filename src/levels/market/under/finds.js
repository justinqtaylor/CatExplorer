// What lies under the counters, on the side where the sellers stand. Nobody sees it from in front: she has to jump over the counter and look.
// Seven huts have something, and it is what belongs there. Each is found once (the note is uc_ and its key), and can be looked at again.
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth } from '../../../core/util.js';
import { makeMouse } from '../../../entities/animals.js';
import { Toy } from '../../toy.js';
import { glassBall } from '../folk.js';
import { stuff } from '../matter.js';
import { spot } from '../stalls.js';
import { mesh } from '../tries.js';

const V = THREE.Vector3, V2 = THREE.Vector2, tmp = new V(), tm2 = new V(), PI = Math.PI;
/** The top of the planks that every hut stands on */
export const PLANKS = 0.09;
/** Below a counter there is hardly any light. What lies there gets a little of its own, more where it faces the eye, so that it keeps its shape */
export function lift(m, k = 0.02) {
  const f = m._shape, key = m._key; m.onBeforeCompile = function (s, r) { f?.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*${(k * 1.7).toFixed(4)}*(.35 + .9*abs(dot(normal, normalize(vViewPosition))));`); }; m.customProgramCacheKey = function () { return `${key ? key.call(this) : f ? f.toString() : ''}|lift${k}`; }; return m;
}
const S = (layer, color, o = {}, k) => lift(stuff(layer, { color, gloss: 0.1, ...o }), k), M = (o, k) => lift(new THREE.MeshStandardMaterial({ roughness: 0.6, ...o }), k), box = (w, h, d, m, p, r) => mesh(new THREE.BoxGeometry(w, h, d), m, p, r), turned = (L, n = 28) => new THREE.LatheGeometry(L.map(([x, y]) => new V2(x, y)), n);
/** Many copies of one shape. each(i, o) puts the i-th one where it belongs, and may give back a color */
const many = (g, m, n, each) => { const o = new THREE.InstancedMesh(g, m, n), e = new THREE.Object3D(); for (let i = 0; i < n; i++) { e.position.set(0, 0, 0); e.rotation.set(0, 0, 0); e.scale.setScalar(1); const c = each(i, e); e.updateMatrix(); o.setMatrixAt(i, e.matrix); if (c) o.setColorAt(i, c); } o.frustumCulled = false; return o; };
/** A hut: its place, how it is turned, and half its size */
const hutOf = (level, n) => { const [x, z, yaw, w, d] = level.world.mark.huts[n]; return { x, y: PLANKS, z, yaw, w: w / 2, d: d / 2 }; };
/** Where somebody is in the frame of a hut */
const inHut = (m, p, out = tm2) => { const dx = p.x - m.x, dz = p.z - m.z, c = Math.cos(m.yaw), s = Math.sin(m.yaw); return out.set(dx * c - dz * s, p.y - PLANKS, dx * s + dz * c); };

/** One thing under a counter. key: what it is kept under. hut, x: where it lies, and how far to the left as one looks out. ask, again: the prompt before and after. said: the word at the points, line: what there is to know about it */
class Find extends Toy {
  constructor(level, o) {
    super(level, 'counters'); Object.assign(this, o); this.m = hutOf(level, o.hut); this.out = this.m.d - (o.in ?? 0.21); this.g = new THREE.Group(); this.g.position.copy(spot(this.m, this.x, 0, this.out)); this.g.rotation.y = this.m.yaw; level.scene.add(this.g); this.at = this.g.position.clone(); this.eye = this.at.clone().setY(PLANKS + 0.16); this.s = -1;
  }
  get got() { return this.game.noted('uc_' + this.key); }
  /** Is she in the hut, behind the counter? */
  get here() { const q = inHut(this.m, this.cat.pos); return Math.abs(q.x) < this.m.w && Math.abs(q.z) < this.m.d && q.y < 0.7; }
  get spotted() { return this.at; }
  target(p) { if (this.s >= 0 || p.pos.distanceTo(this.spotted) > (this.reach || 1.25) || !this.here) return null; return { pos: this.eye, label: this.got ? this.again : this.ask, range: 1, weight: this.heavy || -0.5, act: () => this.touch(p) }; }
  /** Sense shows it to her when she is behind the counter or stands right at the hut, and does not say what it is before she knows */
  markers() { const q = inHut(this.m, this.cat.pos); return Math.abs(q.x) < this.m.w + 0.5 && Math.abs(q.z) < this.m.d + 1.3 ? [{ pos: this.eye, label: this.got ? this.name : 'Something under the counter' }] : []; }
  /** She stands beside it, and the view comes round so that both can be seen. She stays as long as she likes, and a click does it once more */
  touch(p) {
    const side = Math.sign(this.x), m = this.m; if (!this.stand) { this.stand = spot(m, this.x - side * 0.44, 0, m.d - 0.60); this.way = Math.atan2(this.at.x - this.stand.x, this.at.z - this.stand.z); const [pitch, dist] = this.close || [0.62, 1.12]; this.view = { yaw: m.yaw + PI - side * 0.30, pitch, dist, dip: 0, fov: 46, look: spot(m, this.x - side * 0.10, 0.10, this.out - 0.05) }; }
    this.from = p.pos.clone(); this.t = 0; this.s = -1; p.attach(this); this.game.hud.hush();
  }
  exit = 'Get up';
  get stands() { return true; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.35, t); p.pos.lerpVectors(this.from, this.stand, u); p.hostSpeed = u < 1 ? 1 : 0; p.yaw = dampAngle(p.yaw, this.way, 9, dt); p.pose = u < 1 ? 'walk' : t < 3.4 ? 'stand' : 'sit'; (p.gaze ||= new V()).copy(this.eye); if ((t > 0.45 && t - dt <= 0.45) || (t > 2 && this.s < 0 && input.hit('act'))) { if (this.paws !== false) p.swat(); this.s = 0; this.start?.(p); } if (t > 1.2) this.game.hud.prompt(this.s < 0 ? this.again : null);
    return !(t > 0.7 && (input.hit('jump') || mv.mag > 0.4) && (p.vel.set(0, 0, 0), true));
  }
  released(p) { p.gaze = null; p.hostSpeed = 0; this.back = 1.4; }
  /** She has found it: points and a note the first time, and what there is to say about it */
  known(line = this.line) { const G = this.game; if (line) G.hud.hint(line, 7); if (this.got) return; G.note('uc_' + this.key); this.earn(2, this.said, this.eye); G.particles.sparkle(this.eye, 9, [2.2, 1.6, 0.8], 0.3); this.level.counters.found(); }
  update(dt) { const d = this.cat.pos.distanceTo(this.at), near = (this.g.visible = d < 11); /* the view comes down again once she is done */ if (this.back > 0) { this.back -= dt; const c = this.game.rig; if (c.pitch > 0.34 && c.idle > 0.3) c.pitch = damp(c.pitch, 0.32, 3, dt); } if (!near) { this.s = -1; return; } if (this.s >= 0) this.s += dt; this.play(dt, this.s); }
  /** true once, when the scene goes past t */
  on(t, dt) { return this.s >= t && this.s - dt < t; }
  make() {} play() {}
}

/** In the hut with the baskets one of them stands on the floor, half full of straw */
class Mouse extends Find {
  make(g) {
    const R = rng(21), B = (this.B = 0.150), wicker = S(5, 0xa8763f, { scale: 1.6, relief: 1.2 }, 0.026), n = 88, k = 26, P = [], U = [], I = [], prof = (v) => [lerp(B * 0.80, B * 1.12, Math.sin(v * 1.25)), v * 0.125]; wicker.side = THREE.DoubleSide;
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const v = j / k, a = (i / n) * PI * 2, [r, y] = prof(v), w = r + 0.0052 * Math.sin((i / n) * 44 * PI) * (Math.floor(j / 2) % 2 ? 1 : -1); P.push(Math.sin(a) * w, y + 0.004, Math.cos(a) * w * 0.86); U.push(i / 14, v * 0.6); if (i < n && j < k) { const q = j * (n + 1) + i; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); b.computeVertexNormals(); g.add(new THREE.Mesh(b, wicker)); const rim = new THREE.TorusGeometry(B * 1.075, 0.0085, 8, 70).rotateX(PI / 2).scale(1, 1, 0.86); { const q = rim.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + 0.0022 * Math.sin(Math.atan2(q.getX(i), q.getZ(i)) * 34 + Math.sign(q.getY(i)))); } g.add(mesh(rim, wicker, [0, 0.127, 0]));
    // Straw: a bed of short bent stalks that lie round the hollow where the mouse is, and a few that hang over the rim
    const tone = new THREE.Color(), stalk = new THREE.CylinderGeometry(0.0017, 0.0015, 1, 5, 5); { const q = stalk.attributes.position; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) + 0.10 * (q.getY(i) ** 2 - 0.1)); stalk.computeVertexNormals(); } g.add(mesh(new THREE.CircleGeometry(B * 0.98, 26).rotateX(-PI / 2).scale(1, 1, 0.86), S(5, 0x8a6a30, { scale: 0.5 }, 0.014), [0, 0.052, 0]));
    g.add(many(stalk, M({ color: 0xffffff, roughness: 0.55 }, 0.03), 330, (i, e) => { const a = R() * PI * 2, r = Math.sqrt(R()), h = 0.056 + 0.052 * r * r + R() * 0.012, l = 0.07 + R() * 0.07; e.position.set(Math.sin(a) * r * B * 0.88, h, Math.cos(a) * r * B * 0.76); e.rotation.set(PI / 2 + (R() - 0.5) * 0.5, 0, a + PI / 2 + (R() - 0.5) * 1.5, 'YXZ'); e.rotation.set(PI / 2 + (R() - 0.5) * 0.55, a + PI / 2 + (R() - 0.5) * 1.7, 0, 'YXZ'); if (i > 316) { e.position.set(Math.sin(a) * B * 1.02, 0.122, Math.cos(a) * B * 0.88); e.rotation.set(PI / 2 + 0.7, a, 0, 'YXZ'); } e.scale.set(1, l, 1); return tone.setRGB(0.62 + R() * 0.2, 0.44 + R() * 0.14, 0.15 + R() * 0.09); }));
    const w = makeMouse(), skin = M({ vertexColors: true, roughness: 0.9 }, 0.03); w.group.traverse((o) => { if (o.isMesh) o.material = o === w.tail ? M({ color: 0xc08a80, roughness: 0.7 }, 0.02) : skin; }); w.tail.visible = false; w.group.scale.setScalar(0.74); w.group.position.set(0.004, 0.050, -0.004); w.group.rotation.set(0.10, -2.2, 0.16, 'YXZ'); g.add(w.group); this.w = w.group;
    const c = Array.from({ length: 9 }, (_, i) => { const a = 0.35 + i * 0.36; return new V(Math.sin(a) * 0.077, 0.066 + 0.005 * Math.sin(i), Math.cos(a) * 0.068); }); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 30, 0.0034, 6), M({ color: 0xb98278, roughness: 0.7 }, 0.03))); this.ear = 0;
  }
  start() { this.game.audio.rustle(0.05); }
  play(dt, s) {
    const t = this.level.time, w = this.w, b = Math.sin(t * 3.4); this.ear = Math.max(0, this.ear - dt * 2); w.scale.set(0.74 * (1 + b * 0.012), 0.74 * (1 + b * 0.028), 0.74); w.rotation.z = 0.16 + Math.sin(t * 40) * 0.02 * this.ear; if (s < 0) return;
    if (this.on(0.35, dt)) { this.ear = 1; this.game.audio.tone({ f: 3100, f1: 3700, t: 0.05, g: 0.018 }); this.game.audio.tone({ f: 3300, f1: 2900, t: 0.06, g: 0.014, delay: 0.09 }); this.known(); } if (s > 1.6) this.s = -1;
  }
}

/** Under the counter with the wreaths: last year's ornaments, cut out of linden wood */
class Ornaments extends Find {
  make(g) {
    const pine = S(4, 0xb08455, { gloss: 0.25, scale: 1.1 }, 0.02), inn = S(4, 0x7d5a36, { scale: 1.1 }, 0.014), W = 0.34, D = 0.22, H = 0.115, T = 0.011; for (const s of [-1, 1]) g.add(box(W, H, T, pine, [0, H / 2, s * (D / 2 - T / 2)]), box(T, H, D - T * 2, pine, [s * (W / 2 - T / 2), H / 2, 0])); g.add(box(W - 0.01, 0.008, D - 0.01, inn, [0, 0.005, 0])); const l = (this.lid = new THREE.Group()); l.add(box(W + 0.012, 0.010, D / 2 + 0.002, pine, [0, 0, -D / 4 - 0.001]), box(W + 0.012, 0.010, D / 2 + 0.002, pine, [0, 0, D / 4 + 0.003]), box(0.026, 0.010, D * 0.86, inn, [-W * 0.3, 0.009, 0]), box(0.026, 0.010, D * 0.86, inn, [W * 0.3, 0.009, 0])); g.add(l);
    // Shavings below, and on them what has been cut out: each has a hole with a red thread in it
    const R = rng(8), curl = new THREE.TorusGeometry(0.012, 0.0032, 3, 14, 4.6).scale(1, 1, 2.2); g.add(many(curl, S(5, 0x6b4526, { scale: 0.3 }, 0.012), 130, (i, e) => { e.position.set((R() - 0.5) * (W - 0.05), 0.016 + R() * 0.020, (R() - 0.5) * (D - 0.05)); e.rotation.set(R() * 6, R() * 6, R() * 6); e.scale.setScalar(0.7 + R() * 0.7); }));
    const poly = (P) => new THREE.Shape(P.map(([x, y]) => new V2(x, y))), star = poly(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * PI * 2, r = i % 2 ? 0.021 : 0.043; return [Math.sin(a) * r, Math.cos(a) * r]; })), heart = poly(Array.from({ length: 36 }, (_, i) => { const t = (i / 36) * PI * 2; return [0.0022 * 16 * Math.sin(t) ** 3, 0.0022 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; })), fir = poly([[-0.006, -0.045], [0.006, -0.045], [0.006, -0.032], [0.034, -0.032], [0.018, -0.010], [0.027, -0.010], [0.013, 0.012], [0.020, 0.012], [0, 0.046], [-0.020, 0.012], [-0.013, 0.012], [-0.027, -0.010], [-0.018, -0.010], [-0.034, -0.032], [-0.006, -0.032]]);
    const bird = new THREE.Shape(); bird.moveTo(-0.050, 0.012); bird.quadraticCurveTo(-0.030, -0.002, -0.014, -0.018); bird.quadraticCurveTo(0.012, -0.030, 0.026, -0.008); bird.quadraticCurveTo(0.030, 0.004, 0.036, 0.010); bird.lineTo(0.050, 0.014); bird.lineTo(0.037, 0.022); bird.quadraticCurveTo(0.026, 0.034, 0.015, 0.020); bird.quadraticCurveTo(-0.010, 0.010, -0.050, 0.026); bird.closePath(); const moon = poly([...Array.from({ length: 25 }, (_, i) => { const a = lerp(0.62, PI * 2 - 0.62, i / 24); return [Math.cos(a) * 0.040, Math.sin(a) * 0.040]; }), ...Array.from({ length: 15 }, (_, i) => { const a = lerp(PI * 2 - 1.06, 1.06, (i + 1) / 16); return [0.0160 + Math.cos(a) * 0.0270, Math.sin(a) * 0.0270]; })]);
    const thread = M({ color: 0xa3151b }, 0.03), wood = [0xe2bd86, 0xd3a56a, 0xead0a2].map((c) => S(5, c, { gloss: 0.3, scale: 6 }, 0.05)), cut = (s, i, x, y, z, a, tilt, hy) => { const o = new THREE.Group(), q = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 14 }); q.translate(0, 0, -0.003); o.add(new THREE.Mesh(q, wood[i % 3]), mesh(new THREE.TorusGeometry(0.0105, 0.0011, 5, 20), thread, [0, hy + 0.010, 0.001], [0.3, 0.5, 0])); o.position.set(x, y, z); o.rotation.set(-PI / 2 + tilt, 0, a, 'YXZ'); o.scale.setScalar(1.22); g.add(o); return o; };
    cut(fir, 1, 0.112, 0.056, 0.006, -0.25, 0.10, 0.045); cut(heart, 2, -0.112, 0.056, 0.048, 0.35, 0.10, 0.030); cut(star, 0, -0.100, 0.060, -0.046, 3.3, -0.06, 0.040); cut(moon, 0, 0.012, 0.056, -0.052, 2.3, -0.05, 0.030); this.bird = cut(bird, 2, 0.000, 0.068, 0.040, 0.12, 0.10, 0.022); this.k = this.got ? 1 : 0; this.#put();
  }
  /** The lid: on the box, but not quite straight, and then off it, leaning at its side */
  #put() { const k = this.k, u = smooth(0, 0.55, k), v = smooth(0.45, 1, k), l = this.lid; l.position.set(lerp(0.006, 0.225, u) + v * 0.004, lerp(0.121, 0.106, v), lerp(0.004, 0.0, u)); l.rotation.set(0, lerp(0.09, 0, u), -v * 0.99); l.position.y -= v * 0.012; }
  start(p) { if (this.k < 1) this.game.audio.hiss({ f0: 600, f1: 1000, t: 0.4, g: 0.09, q: 1.3 }); }
  play(dt, s) { if (s < 0) return; if (this.k < 1 && s > 0.12) { this.k = Math.min(1, this.k + dt * 1.7); this.#put(); if (this.k === 1) this.game.audio.tone({ f: 310, f1: 190, t: 0.06, g: 0.12, type: 'triangle' }); } this.bird.rotation.y = Math.sin(Math.min(1, s / 1.2) * PI * 3) * 0.25 * Math.max(0, 1 - s / 1.2); if (this.on(0.9, dt)) this.known(); if (s > 1.5) this.s = -1; }
}

/** Where the hot chocolate is sold: two bricks from the stove, wrapped in a blanket, for cold feet */
class Brick extends Find {
  exit = 'Get up';
  make(g) {
    const clay = S(9, 0xa8573a, { scale: 1.2, relief: 0.9 }, 0.022), wool = S(12, 0xa5483a, { scale: 3.4, relief: 1.5 }, 0.05), hem = S(12, 0xcdbb96, { scale: 3.4, relief: 1.5 }, 0.03); wool.side = hem.side = THREE.DoubleSide; for (const s of [-1, 1]) g.add(box(0.245, 0.068, 0.118, clay, [s * 0.128, 0.034, s * 0.006], [0, s * 0.05, 0]));
    // The blanket lies over both of them, and one corner of a brick looks out
    const W = 0.70, D = 0.34, nx = 70, nz = 34, P = [], U = [], K = [], I = [[], []]; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx - 0.5, v = j / nz - 0.5, x = u * W + 0.030, z = v * D, e = Math.max(Math.abs(x) - 0.246, Math.abs(z) - 0.058), h = 0.074 * smooth(0.085, 0.0, e) + 0.004, f = 0.006 * Math.sin(x * 38 + z * 21) * Math.sin(z * 47 + 1) + 0.009 * Math.max(0, Math.sin(x * 19 + z * 60 + 2)) ** 3; P.push(x + 0.012 * Math.sin(z * 24), h + f * (e > 0 ? 1.2 : 0.55) + (e > 0.03 ? 0.003 : 0), z + 0.008 * Math.sin(x * 15)); U.push(u * W, v * D); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, u = i / nx; if (u < 0.13 && j > nz * 0.62) continue; I[(u > 0.06 && u < 0.10) || (u > 0.90 && u < 0.94) ? 1 : 0].push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex([...I[0], ...I[1]]); b.addGroup(0, I[0].length, 0); b.addGroup(I[0].length, I[1].length, 1); b.computeVertexNormals(); g.add(new THREE.Mesh(b, [wool, hem]));
    this.lies = spot(this.m, this.x, 0.066, this.out - 0.05); this.view = { yaw: this.m.yaw + PI + (this.x < 0 ? -0.5 : 0.5), pitch: 0.42, dist: 1.5, dip: 0.1, look: this.at.clone().setY(PLANKS + 0.26) };
  }
  touch(p) { this.from = p.pos.clone(); this.t = 0; this.warm = false; p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  get stands() { return this.t > 0.5; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t); p.pos.lerpVectors(this.from, this.lies, u); p.pos.y += Math.sin(u * PI) * 0.14; p.yaw = dampAngle(p.yaw, this.m.yaw + PI / 2 * (this.x < 0 ? 1 : -1), 6, dt); p.pose = t < 0.5 ? 'rise' : t < 1 ? 'stand' : 'loaf'; p.model.purr = damp(p.model.purr || 0, t > 1.4 ? 1 : 0, 1.6, dt); if (t > 1.6) p.happy = 1; if (!this.warm && t > 2.2) { this.warm = true; this.known(); }
    if (t > 0.9 && (input.hit('jump') || mv.mag > 0.4)) { const a = this.m.yaw + PI; p.vel.set(Math.sin(a) * 1.8, 2.2, Math.cos(a) * 1.8); return false; } return true;
  }
  released(p) { super.released(p); p.model.purr = 0; }
}

/** Whoever sells hot wine all evening has something else to drink */
class Supper extends Find {
  make(g) {
    const steel = M({ color: 0xb9bcc0, roughness: 0.28, metalness: 0.7 }, 0.03), green = M({ color: 0x2c5540, roughness: 0.38 }, 0.045), dark = M({ color: 0x24221f }, 0.03); const f = new THREE.Group(); f.add(new THREE.Mesh(turned([[0, 0], [0.041, 0], [0.044, 0.004], [0.044, 0.014]]), dark), new THREE.Mesh(turned([[0.0435, 0.014], [0.0435, 0.196], [0.040, 0.206], [0.031, 0.214]]), green), new THREE.Mesh(turned([[0.0445, 0.014], [0.0455, 0.018], [0.0445, 0.022]]), steel), new THREE.Mesh(turned([[0.0445, 0.190], [0.0455, 0.194], [0.0445, 0.198]]), steel), new THREE.Mesh(turned([[0.031, 0.212], [0.031, 0.232], [0.027, 0.236], [0, 0.236]]), dark)); f.position.set(0.125, 0, -0.018); g.add(f);
    const cup = new THREE.Group(), c2 = M({ color: 0xaeb1b5, roughness: 0.3, metalness: 0.7, side: THREE.DoubleSide }, 0.035); cup.add(new THREE.Mesh(turned([[0, 0.003], [0.028, 0.003], [0.034, 0.010], [0.037, 0.050], [0.0385, 0.051], [0.0355, 0.008], [0.029, 0], [0, 0]]), c2), mesh(new THREE.CircleGeometry(0.035, 26).rotateX(-PI / 2), M({ color: 0x6a3410, roughness: 0.08 }, 0.03), [0, 0.036, 0])); cup.position.set(0.030, 0, 0.034); g.add(cup); this.cup = cup;
    // A sheet of paper, still creased from being folded, and half a ring of twisted dough with poppy seed
    const R = rng(3), sheet = new THREE.PlaneGeometry(0.21, 0.19, 24, 22).rotateX(-PI / 2); { const q = sheet.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setY(i, 0.003 + 0.010 * Math.abs(x / 0.105) ** 3 + 0.012 * Math.abs(z / 0.095) ** 4 + 0.0035 * Math.abs(Math.sin(x * 34 + z * 11)) + 0.004 * Math.exp(-((z / 0.006) ** 2))); } sheet.computeVertexNormals(); } const paper = S(19, 0xcdb88f, { scale: 3, relief: 1 }, 0.026); paper.side = THREE.DoubleSide; g.add(mesh(sheet, paper, [-0.100, 0, 0.0], [0, 0.22, 0]));
    const crust = M({ color: 0x8f5a26, roughness: 0.34 }, 0.04), crumb = M({ color: 0xe0c896, roughness: 0.95 }, 0.04), RR = 0.062, r = 0.0125, A0 = 0.35, A1 = 3.55, way = (s) => (u, out = new V()) => { const a = lerp(A0, A1, u), t = u * 15 + s * PI, k = 0.0072; return out.set(Math.sin(a) * (RR + Math.cos(t) * k), r + 0.004 + Math.sin(t) * k, Math.cos(a) * (RR + Math.cos(t) * k)); }, cov = (this.cov = new THREE.Group()); for (const s of [0, 1]) { const w = way(s), c = new THREE.CatmullRomCurve3(Array.from({ length: 46 }, (_, i) => w(i / 45))); cov.add(new THREE.Mesh(new THREE.TubeGeometry(c, 110, r, 9), crust)); for (const u of [0, 1]) cov.add(mesh(new THREE.SphereGeometry(r * 0.99, 10, 8), crumb, w(u).toArray())); }
    cov.add(many(new THREE.SphereGeometry(0.0013, 5, 4), M({ color: 0x15171c, roughness: 0.6 }, 0.01), 150, (i, e) => { const s = i % 2, q = way(s)(R()), a = R() * PI * 2, h = 0.3 + R() * 0.7; e.position.set(q.x + Math.cos(a) * r * Math.sqrt(1 - h * h), q.y + r * h, q.z + Math.sin(a) * r * Math.sqrt(1 - h * h)); })); cov.position.set(-0.104, 0.008, 0.002); cov.rotation.y = -0.5; g.add(cov); g.add(many(new THREE.IcosahedronGeometry(0.0022, 0), crumb, 22, (i, e) => { e.position.set(-0.10 + (R() - 0.5) * 0.15, 0.008, (R() - 0.5) * 0.12); e.scale.setScalar(0.5 + R()); }));
  }
  play(dt, s) {
    const G = this.game; if (Math.random() < dt * 5 && this.cat.pos.distanceTo(this.at) < 4) { this.cup.getWorldPosition(tmp); G.particles.emit({ x: tmp.x, y: tmp.y + 0.05, z: tmp.z, vx: 0.01, vy: 0.10 + Math.random() * 0.05, vz: 0, drag: 0.4, life: 1.1, size: 0.02, grow: 0.06, r: 0.34, gr: 0.31, b: 0.28, a: 0.03 }); } if (s < 0) return; const p = this.cat;
    if (s < 1.7 && p.host === this) p.pose = 'stalk'; if (this.on(0.5, dt) || this.on(0.95, dt)) G.audio.hiss({ f0: 1500, f1: 800, t: 0.05, g: 0.05 }); this.cov.rotation.y = -0.5 + Math.sin(clamp(s / 1.4) * PI * 4) * 0.05; if (this.on(1.1, dt)) this.known(); if (s > 1.8) this.s = -1;
  }
}

/** A tin that has stood there for years, and in it money that is none any more */
class Tin extends Find {
  make(g) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'), R = rng(12); x.fillStyle = '#2b4a72'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#b8923e'; x.fillRect(0, 8, 512, 5); x.fillRect(0, 112, 512, 5); for (let i = 0; i < 16; i++) { const u = i * 32 + 16; x.save(); x.translate(u, 62); for (let k = 0; k < 6; k++) { x.rotate(PI / 3); x.fillStyle = i % 2 ? '#c8a04a' : '#d8cba6'; x.beginPath(); x.ellipse(0, -8.5, 3.2, 7.5, 0, 0, 7); x.fill(); } x.restore(); x.fillStyle = '#8d2b26'; x.beginPath(); x.arc(u + 16, 92, 3.4, 0, 7); x.arc(u + 16, 32, 3.4, 0, 7); x.fill(); } for (let i = 0; i < 80; i++) { x.fillStyle = `rgba(74,42,22,${0.25 + R() * 0.4})`; x.beginPath(); x.ellipse(R() * 512, R() > 0.5 ? 120 + R() * 8 : R() * 14, 2 + R() * 7, 1 + R() * 3, 0, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    const print = M({ map: t, roughness: 0.4 }, 0.045), tin = M({ color: 0x9d9a92, roughness: 0.42, metalness: 0.6, side: THREE.DoubleSide }, 0.022), gold = M({ color: 0xa5823a, roughness: 0.35, metalness: 0.5 }, 0.03), r = 0.098, h = 0.078; g.add(mesh(new THREE.CylinderGeometry(r, r, h, 44, 1, true), print, [0, h / 2, 0]), mesh(new THREE.CylinderGeometry(r - 0.002, r - 0.002, h, 44, 1, true), tin, [0, h / 2, 0]), mesh(new THREE.TorusGeometry(r - 0.001, 0.0022, 6, 44).rotateX(PI / 2), gold, [0, h, 0]), mesh(new THREE.CircleGeometry(r, 40).rotateX(-PI / 2), tin, [0, 0.002, 0]));
    const l = (this.lid = new THREE.Group()), top = M({ color: 0x2b4a72, roughness: 0.4 }, 0.06); l.add(mesh(new THREE.CylinderGeometry(r + 0.003, r + 0.003, 0.018, 44, 1, true), top, [0, -0.007, 0]), mesh(turned([[r + 0.003, 0], [r - 0.004, 0.004], [r - 0.014, 0.003], [r - 0.018, 0.0055], [0, 0.0065]], 44), top), mesh(new THREE.TorusGeometry(r - 0.012, 0.0024, 6, 44).rotateX(PI / 2), gold, [0, 0.005, 0]), mesh(new THREE.CircleGeometry(r, 40).rotateX(PI / 2), tin, [0, -0.002, 0])); g.add(l);
    // Light coins of aluminum, and a few of yellow metal
    const disc = turned([[0, 0.0011], [0.0100, 0.0011], [0.0108, 0.0016], [0.0125, 0.0015], [0.0128, 0], [0.0125, -0.0015], [0.0108, -0.0016], [0.0100, -0.0011], [0, -0.0011]].map(([a, b]) => [a, -b]).reverse(), 26), pale = (this.pale = M({ color: 0xc9cbcc, roughness: 0.4, metalness: 0.55 }, 0.035)), yellow = M({ color: 0xb8903f, roughness: 0.36, metalness: 0.6 }, 0.035), heap = (n, m) => many(disc, m, n, (i, e) => { const a = R() * PI * 2, q = Math.sqrt(R()) * (r - 0.020); e.position.set(Math.sin(a) * q, 0.020 + 0.024 * (1 - (q / r) ** 2) + R() * 0.010, Math.cos(a) * q); e.rotation.set((R() - 0.5) * 0.9, R() * 6, (R() - 0.5) * 0.9); e.scale.setScalar(0.92 + R() * 0.35); }); g.add(mesh(new THREE.CylinderGeometry(r - 0.004, r - 0.004, 0.024, 30), pale, [0, 0.014, 0]), heap(64, pale), heap(26, yellow)); this.coin = new THREE.Group(); this.coin.add(new THREE.Mesh(disc, yellow)); this.coin.scale.setScalar(1.35); g.add(this.coin); this.k = this.got ? 1 : 0; this.#put(); this.#roll(-1);
  }
  #put() { const k = this.k, u = smooth(0, 1, k), l = this.lid; l.position.set(lerp(0.002, -0.128, u), lerp(0.084, 0.088, u) + Math.sin(u * PI) * 0.055, 0.004); l.rotation.set(0, 0.6, 0); l.rotation.z = u * 1.13; }
  /** One of them jumps out, runs in a bow over the planks, and falls over, faster and faster */
  #roll(t) {
    const o = this.coin, u = clamp(t / 1.5), a = lerp(-0.2, 2.6, 1 - (1 - u) ** 2), R = 0.056, r = 0.0172, x = 0.135 + Math.sin(a) * R, z = 0.02 - (1 - Math.cos(a)) * R, f = clamp((t - 1.5) / 1.25), lean = lerp(0.10, PI / 2, f ** 0.55), w = t < 1.5 ? 0 : 26 * f + 34 * f * f; o.visible = t > 0; o.position.set(x, Math.max(0.0022, Math.cos(lean) * r + Math.sin(lean) * 0.0022) + (t < 0.22 ? 0.09 * (1 - t / 0.22) : 0), z); const dir = a + PI / 2 + w; o.rotation.set(0, dir, PI / 2 - lean, 'YXZ'); if (t < 1.5) o.children[0].rotation.y = -t * 16;
  }
  start() { const A = this.game.audio; for (let i = 0; i < 7; i++) A.tone({ f: 3200 + Math.random() * 2600, t: 0.06, g: 0.03, type: 'triangle', delay: i * 0.035 + Math.random() * 0.02 }); A.hiss({ f0: 2600, f1: 3400, t: 0.14, g: 0.05 }); this.new_ = this.k < 1 || !this.mine; }
  /** One of the yellow ones is hers to keep. It is worth nothing, or so they say, see levels/town/pals.js */
  get mine() { return this.game.pockets.has('lei'); }
  play(dt, s) {
    const A = this.game.audio; if (s < 0) return; if (!this.new_) { this.g.rotation.y = this.m.yaw + Math.sin(s * 40) * 0.03 * Math.max(0, 1 - s * 2.5); if (this.on(0.4, dt)) this.known(); if (s > 0.8) this.s = -1; return; }
    if (this.k < 1 && s > 0.12) { this.k = Math.min(1, this.k + dt * 2.4); this.#put(); if (this.k === 1) { A.tone({ f: 1450, f1: 1380, t: 0.35, g: 0.06, type: 'triangle', wet: 1 }); A.tone({ f: 2310, t: 0.2, g: 0.03, wet: 1 }); } } this.#roll(s - 0.3); if (s > 0.55 && s < 3 && (this.ring = (this.ring || 0) - dt) < 0) { const f = clamp((s - 1.8) / 1.25); this.ring = s < 1.8 ? 0.2 : lerp(0.11, 0.022, f); A.tone({ f: 4100 + Math.random() * 300, t: 0.04, g: s < 1.8 ? 0.012 : 0.026, type: 'triangle' }); } if (this.on(1.7, dt)) this.known(); if (s > 3.3) { this.new_ = false; this.s = -1; if (!this.mine) { this.coin.visible = false; this.game.particles.sparkle(this.coin.getWorldPosition(new V()), 3, [1.4, 1, 0.5], 0.15); this.game.audio.tick(1); this.game.keep('lei'); } }
  }
}

/** A strip of an old rug, nailed to the wall of the hut, and other claws than hers have been at it */
class Rug extends Find {
  exit = 'Stop';
  make(g) {
    g.position.copy(spot(this.m, Math.sign(this.x) * (this.m.w - 0.058), 0, this.out)); g.rotation.y = this.m.yaw + (this.x < 0 ? PI / 2 : -PI / 2); this.at.copy(g.position); this.eye = this.at.clone().setY(PLANKS + 0.42); const W = 0.21, top = 0.70, low = 0.10, cell = [0.006, 0.006, 0.238], nx = 10, ny = 34, P = [], U = [], I = [], R = rng(31);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, worn = smooth(0.15, 0.55, v) * smooth(1, 0.8, v), y = lerp(top, low, v); P.push((u - 0.5) * W * (1 - 0.10 * worn * Math.sin(v * 9 + 1)) + 0.004 * Math.sin(v * 21), y, 0.006 + 0.010 * worn * Math.sin(v * 13 + u * 5) ** 2 + 0.012 * v ** 3); U.push(cell[0] + u * cell[2], cell[1] + ((1 - v) * 1.7 % 1) * cell[2]); if (i < nx && j < ny) { if (worn > 0.6 && R() < 0.10) continue; const q = j * (nx + 1) + i; I.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); } } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setIndex(I); b.computeVertexNormals(); const cloth = S(28, 0xffffff, { gloss: 0, relief: 1.2 }, 0.03); cloth.side = THREE.DoubleSide; g.add(new THREE.Mesh(b, cloth));
    // Pulled threads, and four nails
    const yarn = [0xc7b48e, 0x7c1f1b, 0x2b2a2c].map((k) => M({ color: k, roughness: 1 }, 0.03)); for (let i = 0; i < 42; i++) { const x = (R() - 0.5) * W * 0.9, y = lerp(0.60, 0.16, R()), l = 0.03 + R() * 0.07, o = (R() - 0.5) * 0.03; g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(x, y, 0.010), new V(x + o * 0.4, y + 0.004, 0.020 + R() * 0.012), new V(x + o, y - l * 0.55, 0.022 + R() * 0.010), new V(x + o * 1.3, y - l, 0.014 + R() * 0.012)]), 7, 0.0011, 3), yarn[Math.floor(R() * 3)])); } const nail = M({ color: 0x8b8880, roughness: 0.4, metalness: 0.7 }, 0.03); for (const x of [-0.085, -0.03, 0.03, 0.085]) g.add(mesh(new THREE.SphereGeometry(0.0052, 10, 6), nail, [x, top - 0.012, 0.009]));
    // Deep old scratches in the wood beside it
    const cutm = M({ color: 0x1c1008, roughness: 1 }, 0); for (let i = 0; i < 9; i++) { const o = box(0.0022, 0.05 + R() * 0.07, 0.0015, cutm, [0.120 + (i % 3) * 0.010 + (R() - 0.5) * 0.004, 0.46 + Math.floor(i / 3) * 0.055, 0.001], [0, 0, -0.10 + R() * 0.05]); g.add(o); } this.way = g.rotation.y; this.stand = new V(this.at.x + Math.sin(this.way) * 0.40, PLANKS, this.at.z + Math.cos(this.way) * 0.40);
  }
  touch(p) { this.from = p.pos.clone(); this.t = 0; this.n = 0; p.attach(this); this.game.hud.hush(); }
  get stands() { return true; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.3, t); p.pos.lerpVectors(this.from, this.stand, u); p.yaw = dampAngle(p.yaw, this.way + PI, 12, dt); p.pose = t < 0.3 ? 'walk' : 'scratch'; p.happy = 1; if (t > 0.45 + this.n * 0.42) { this.n++; this.game.audio.scratch(); for (let i = 0; i < 3; i++) this.game.particles.emit({ x: this.at.x, y: PLANKS + 0.40 + Math.random() * 0.2, z: this.at.z, vx: Math.sin(this.way) * 0.25 + (Math.random() - 0.5) * 0.3, vy: 0.1, vz: Math.cos(this.way) * 0.25 + (Math.random() - 0.5) * 0.3, g: 1.2, drag: 1.5, life: 0.8, size: 0.007, r: 0.20, gr: 0.13, b: 0.08, a: 0.7 }); if (this.n === 3) this.known(); }
    return !(this.n > 9 || (t > 0.6 && (input.hit('jump') || mv.mag > 0.4)) || (p.vel.set(0, 0, 0), false));
  }
}

/** It has rolled away under Ilinca's counter, and nobody could find it. It rolls still */
class Ball extends Find {
  make(g) { const r = (this.r = 0.05); this.b = glassBall(r, 4); for (const o of this.b.children) lift(o.material, 0.035); this.level.scene.add(this.b); g.visible = false; this.p = new V(this.x, r, this.out); this.v = new V(); this.spun = new THREE.Quaternion(); this.b.quaternion.setFromEuler(new THREE.Euler(1.1, 0.4, 0.3)); this.reach = 1.15; this.heavy = -0.9; this.#put(); }
  get spotted() { return this.b.position; }
  #put() { spot(this.m, this.p.x, this.p.y, this.p.z, this.b.position); this.eye.copy(this.b.position).setY(PLANKS + 0.08); }
  ring(k) { const A = this.game.audio; A.tone({ f: 1870, t: 0.5, g: 0.045 * k, wet: 1, a: 0.002 }); A.tone({ f: 4720, t: 0.18, g: 0.018 * k, wet: 1, a: 0.001 }); }
  touch(p) { p.swat(); this.s = 0; this.hit = false; }
  update(dt) {
    const p = this.cat, d = p.pos.distanceTo(this.at); this.b.visible = d < 12; if (d > 12) return; const q = inHut(this.m, p.pos), { p: P, v, r, m } = this; if (this.s >= 0) this.s += dt; if (this.s > 0.13 && !this.hit) { this.hit = true; const a = Math.atan2(P.x - q.x, P.z - q.z) + (Math.random() - 0.5) * 0.5; v.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(1.7); this.ring(0.8); if (!this.got) { this.level.later(0.7, () => { this.known(); this.level.glass.speak(this.line2); this.level.glass.glad = 5; }); } } if (this.s > 0.5) this.s = -1;
    // Her legs push it along as well
    const dx = P.x - q.x, dz = P.z - q.z, l = Math.hypot(dx, dz); if (l < 0.24 && q.y < 0.2 && p.speed > 0.4) { v.x += (dx / (l || 1)) * dt * 9; v.z += (dz / (l || 1)) * dt * 9; } if (v.lengthSq() < 1e-5) return; const f = Math.exp(-0.75 * dt); v.multiplyScalar(f); if (v.length() < 0.02) v.set(0, 0, 0); const n = Math.min(v.length(), 2.4); v.setLength(n || 0); P.x += v.x * dt; P.z += v.z * dt; const X = m.w - 0.075 - r, Z0 = -m.d + 0.075 + r, Z1 = m.d - 0.078 - r; for (const [k, a, b] of [['x', -X, X], ['z', Z0, Z1]]) if (P[k] < a || P[k] > b) { P[k] = clamp(P[k], a, b); if (Math.abs(v[k]) > 0.15) this.ring(clamp(Math.abs(v[k]) * 0.6)); v[k] *= -0.55; } this.#put(); const c = Math.cos(m.yaw), s = Math.sin(m.yaw), wx = v.x * c + v.z * s, wz = -v.x * s + v.z * c; if (n > 1e-3) this.b.quaternion.premultiply(this.spun.setFromAxisAngle(tmp.set(wz / n, 0, -wx / n), (n * dt) / r));
  }
}

/** All of them, the floors that the huts stand on, and the entry in the list */
export class Counters {
  constructor(level) {
    this.level = level; level.counters = this; const G = level.game, ph = level.physics, H = level.world.mark.huts; this.floors = {};
    for (const n in H) if (n !== 'chestnuts') { const [x, z, yaw, w, d] = H[n]; (this.floors[n] = ph.addBox({ x, z, hx: w / 2, hz: d / 2, yaw, top: PLANKS, bottom: 0 })).foot = 'hard'; /* in front she stays clear of the edge of the counter, or a jump from close by would end with her head against it. Not at the potter: the wheel can only be reached from close by */ if (n === 'potter') continue; const q = spot({ x, y: 0, z, yaw }, 0, 0, d / 2 + 0.15); ph.addBox({ x: q.x, z: q.z, hx: w / 2, hz: 0.15, yaw, top: 0.92, bottom: 0, tag: 'nocam' }); }
    // Whoever stands behind a counter is not made of air
    for (const p of [...level.visitors.sell.map((s) => s.pos), ...['ilinca', 'smaranda', 'ion', 'matei'].map((n) => level.folk[n].group.position)]) ph.addCylinder({ x: p.x, z: p.z, r: 0.16, bottom: 0, top: 1.7, tag: 'nocam' });
    this.list = [
      new Mouse(level, { key: 'mouse', hut: 'baskets', x: -0.80, paws: false, close: [0.80, 0.72], name: 'The mouse in the basket', ask: 'Look into the basket', again: 'Look at the mouse', said: 'Fast asleep', line: 'A mouse, asleep in the straw, and you let it sleep.' }),
      new Ornaments(level, { key: 'wood', hut: 'wreaths', x: 0.72, in: 0.24, close: [0.92, 0.70], name: 'Last year\u2019s ornaments', ask: 'Push the lid off', again: 'Look at the ornaments', said: 'Cut by hand', line: 'Last year\u2019s ornaments, kept in shavings. Somebody has cut them all out of linden wood.' }),
      new Brick(level, { key: 'brick', hut: 'choc', x: -0.78, in: 0.23, name: 'The warm blanket', ask: 'Lie down on the blanket', again: 'Lie down on the warm blanket', said: 'Warm from below', line: 'There are two hot bricks under the blanket. That is how somebody keeps their feet warm here.' }),
      new Supper(level, { key: 'tea', hut: 'wine2', x: 0.84, in: 0.24, paws: false, close: [0.62, 0.84], name: 'Somebody\u2019s supper', ask: 'Sniff at the paper', again: 'Sniff at the supper', said: 'One crumb', line: 'Half a covrig, and tea. After selling hot wine all evening, somebody would rather have tea.' }),
      new Tin(level, { key: 'coins', hut: 'cozonac', x: 0.80, in: 0.25, close: [0.70, 0.84], name: 'The tin with the coins', ask: 'Paw at the tin', again: 'Rattle the tin', said: 'Money from another time', line: 'Old lei, from before 2005. Then four zeros were taken off, and the small coins were worth nothing.' }),
      new Rug(level, { key: 'claws', hut: 'rugs', x: -0.80, in: 0.52, name: 'The strip of old rug', ask: 'Sharpen your claws', again: 'Sharpen your claws', said: 'At just the right height', line: 'A strip of old rug, nailed up at just the right height. You are not the first cat to use it.' }),
      new Ball(level, { key: 'ball', hut: 'glass', x: -0.95, in: 0.16, name: 'The glass ball', ask: 'Give it a push', again: 'Push the glass ball', said: 'It rolls', line: '', line2: 'So that is where it went! It fell down on the first evening and has a crack, so keep it down there and play with it.' }),
    ]; for (const f of this.list) f.make(f.g);
    level.log.add({ id: 'counters', act: 'counters', title: 'Under the counters', from: 'Behind a counter', about: 'Some of the huts have more in them than can be seen from in front.', watch: true, begun: () => this.count > 0, done: () => G.noted('uc_all'), next: () => 'Jump over a counter and look where the sellers stand', count: () => [this.count, this.list.length], marks: () => [] });
  }
  get count() { return this.list.filter((f) => f.got).length; }
  /** The last one ends it, with a little more than the others */
  found() { const G = this.level.game, n = this.count; if (n < this.list.length || G.noted('uc_all')) return; this.level.later(3.2, () => { G.note('uc_all'); this.list[0].earn(4, 'You know every counter now', this.level.cat.pos); G.audio.fanfare(); G.hud.hint('That was the last of them. The sellers have seen you, of course, and nobody minds.', 7); }); }
}
/** For the list of things to play with. It says no more than she could guess from in front */
export const COUNTERS = { id: 'counters', name: 'Under the counters', hint: 'Behind the counters, where the sellers stand', cap: 18 };
