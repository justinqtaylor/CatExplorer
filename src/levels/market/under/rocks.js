// The corner to the left of the door, where stones have come down from the wall a long time ago. Between two of them is a crack that goes on behind the wall, and somebody small enough can fetch something out of it. Between two others an old book has been wedged.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp, noise2, rng, smooth } from '../../../core/util.js';
import { ownHide } from '../../../entities/reptiles.js';
import { silverClip } from '../../../entities/worn.js';
import { stuff } from '../matter.js';
import { BOOK, makeBook } from './book.js';
import { lift } from './finds.js';
import { ROOMS, YA } from './plan.js';
import { Thing, mesh } from './thing.js';

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), tmp = new V(), tm2 = new V(), X0 = ROOMS.hall.x0, Z1 = ROOMS.hall.z1;
/** From the corner to the frame of the hut: x to the right along the wall with the door, z out into the room, y up from the floor */
const at = (x, y, z) => [X0 + x, YA + y, Z1 - z];
/** The stones: middle, half size, how it is turned, and which stone of the wall it looks like */
const STONES = [
  { p: [0.215, 0.188, 0.205], h: [0.205, 0.19, 0.19], r: [0.03, 0.10, -0.04], k: 0 }, { p: [0.655, 0.146, 0.175], h: [0.152, 0.15, 0.165], r: [0.02, -0.07, 0.05], k: 1 }, { p: [0.955, 0.112, 0.165], h: [0.078, 0.116, 0.13], r: [0, 0.05, -0.03], k: 2, loose: true },
  { p: [0.215, 0.092, 0.50], h: [0.17, 0.098, 0.115], r: [0.04, 0.22, 0.05], k: 3 }, { p: [0.655, 0.052, 0.445], h: [0.092, 0.057, 0.08], r: [0.05, -0.35, 0.04], k: 4 }, { p: [1.0, 0.034, 0.385], h: [0.055, 0.038, 0.046], r: [0, 0.6, 0.1], k: 5 }, { p: [0.05, 0.048, 0.70], h: [0.05, 0.052, 0.06], r: [0.1, -0.3, 0], k: 6 },
  { p: [0.15, 0.475, 0.165], h: [0.158, 0.112, 0.145], r: [-0.06, -0.16, 0.05], k: 7 }, { p: [0.525, 0.386, 0.155], h: [0.20, 0.072, 0.135], r: [0.03, 0.12, -0.17], k: 8 }, { p: [0.37, 0.50, 0.11], h: [0.075, 0.05, 0.08], r: [0.2, 0.5, -0.2], k: 9 },
];
/** Single stones in the picture of the wall: left, top, right, bottom */
const CROP = [[0.31, 0.71, 0.445, 0.79], [0.53, 0.83, 0.615, 0.89], [0.38, 0.565, 0.47, 0.635], [0.525, 0.585, 0.675, 0.64], [0.40, 0.83, 0.485, 0.895], [0.22, 0.595, 0.325, 0.64], [0.655, 0.825, 0.765, 0.892], [0.52, 0.72, 0.63, 0.78], [0.83, 0.835, 0.925, 0.89], [0.255, 0.83, 0.365, 0.885]];
/** The crack: where its mouth is */
const CRACK = 0.462;

const n3 = (x, y, z, k) => (noise2(x + y * 0.71 + k * 3.1, z - y * 0.43 + 5) + noise2(y * 1.07 + k * 1.7 + 11, x * 0.83 - z * 0.9 + 3)) / 2;
/** One stone, broken out of a wall: a rounded block with a few edges knocked off */
function shape(o) {
  const R = rng(17 + o.k * 7), [a, b, c] = o.h, small = Math.min(a, b, c), r = small * 0.27, seg = (v) => Math.max(5, Math.min(24, Math.round(v / 0.012))), g = new THREE.BoxGeometry(a * 2, b * 2, c * 2, seg(a), seg(b), seg(c)), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, q = new V(), core = new V(), d = new V(), H = [a, b, c], cuts = Array.from({ length: 9 }, (_, i) => { const n = new V(R() - 0.5, (R() - 0.35) * 0.9, R() - 0.5).normalize(); return [n, (Math.abs(n.x) * a + Math.abs(n.y) * b + Math.abs(n.z) * c) * lerp(0.60, 0.84, R())]; }), rot = new THREE.Euler(...o.r), sides = Array.from({ length: 6 }, () => [CROP[(o.k + (R() < 0.5 ? 0 : Math.floor(R() * CROP.length))) % CROP.length], R() < 0.5, R() < 0.5]), per = [seg(b), seg(b), seg(c), seg(c), seg(b), seg(b)].map((v, i) => (v + 1) * ([seg(c), seg(c), seg(a), seg(a), seg(a), seg(a)][i] + 1)); let side = 0, left = per[0];
  for (let i = 0; i < P.count; i++) {
    if (left-- <= 0) { side++; left = per[side] - 1; } q.fromBufferAttribute(P, i); core.set(...H.map((h, k) => clamp(q.getComponent(k), r - h, h - r))); d.copy(q).sub(core).normalize(); q.copy(core).addScaledVector(d, r); const big = (n3(q.x * 7, q.y * 7, q.z * 7, o.k) - 0.5) * small * 0.36, fine = (n3(q.x * 26, q.y * 26, q.z * 26, o.k + 4) - 0.5) * 0.013 + (n3(q.x * 61, q.y * 61, q.z * 61, o.k + 9) - 0.5) * 0.008; q.addScaledVector(d, big); for (const [n, l] of cuts) { const over = q.dot(n) - l; if (over > 0) q.addScaledVector(n, -over * 0.93); } q.addScaledVector(d, fine); P.setXYZ(i, q.x, q.y, q.z);
    const [[u0, v0, u1, v1], fx, fy] = sides[side], u = fx ? 1 - U.getX(i) : U.getX(i), v = fy ? 1 - U.getY(i) : U.getY(i); U.setXY(i, lerp(u0, u1, u), 1 - lerp(v0, v1, v));
  }
  g.computeVertexNormals(); /* the sides of the block share their edges: one normal for each place */ const sum = new Map(), key = (i) => `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`; for (let i = 0; i < P.count; i++) { const k = key(i), s = sum.get(k); if (s) s.add(d.fromBufferAttribute(N, i)); else sum.set(k, new V().fromBufferAttribute(N, i)); } for (let i = 0; i < P.count; i++) { d.copy(sum.get(key(i))).normalize(); N.setXYZ(i, d.x, d.y, d.z); }
  g.rotateX(0); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(rot).setPosition(...o.p)); return g;
}
/** How far a place in the corner is from a stone, as if it were a plain rounded block */
const away = (o, p) => { o.inv ||= new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.r)).setPosition(...o.p).invert(); const q = tmp.copy(p).applyMatrix4(o.inv), r = Math.min(...o.h) * 0.45, x = Math.abs(q.x) - o.h[0] + r, y = Math.abs(q.y) - o.h[1] + r, z = Math.abs(q.z) - o.h[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; };
/** How open a place on a stone is to the room: from the distance to everything else along a few steps away from it */
function shade(g, me) {
  const P = g.attributes.position, N = g.attributes.normal, C = new Float32Array(P.count * 4), p = new V(), n = new V(), s = new V(), R = rng(5 + me.k), tint = [0.95 + R() * 0.12, 0.97 + R() * 0.05, 0.93 + R() * 0.10], pale = 0.92 + R() * 0.2;
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); let open = 1; for (const [d, w] of [[0.02, 0.30], [0.05, 0.34], [0.11, 0.34], [0.2, 0.22]]) { s.copy(p).addScaledVector(n, d); let near = Math.min(s.x, s.y, s.z); for (const o of STONES) if (o !== me) near = Math.min(near, away(o, s)); open -= w * clamp(1 - Math.max(near, 0) / d); } const dust = smooth(0.55, 0.95, n.y) * (0.6 + 0.8 * noise2(p.x * 24 + 3, p.z * 24)) * 0.26; C.set([...tint.map((t, k) => Math.sqrt(pale * lerp(t, [1.5, 1.42, 1.3][k], dust))), clamp(open, 0.02, 1)], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 4)); return g;
}
/** The soft dark round the foot of the stones, on the floor or on one of the walls. put(u, v): the place in the corner */
function dark(put, w, h) {
  const n = 72, d = new Uint8Array(n * n * 4), p = new V(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { p.set(...put((x + 0.5) / n, (y + 0.5) / n)); let near = 9; for (const o of STONES) near = Math.min(near, away(o, p)); const u = (x + 0.5) / n, v = (y + 0.5) / n, edge = smooth(0, 0.12, Math.min(1 - u, 1 - v)); d[(y * n + x) * 4 + 3] = 255 * 0.86 * edge * Math.pow(clamp(1 - Math.max(near, 0) / 0.17), 2.2); }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const g = new THREE.BufferGeometry(), c = [[0, 0], [1, 0], [1, 1], [0, 1]]; g.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap(([u, v]) => put(u, v)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(c.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0, map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); m.renderOrder = 2; return m;
}

/** All of it that does not move, and the one stone that gives way a little. In the frame of the corner */
function pile(T) {
  const g = new THREE.Group(); g.position.set(X0, YA, Z1); g.scale.z = -1; /* z out into the room: everything in here is seen in a mirror, which stones do not mind */
  const m = stuff(0, { color: 0x8c8a84, gloss: 0.02, relief: 1.1, worn: true }), f = m._shape || m.onBeforeCompile; m.onBeforeCompile = function (s, r) { f.call(this, s, r); Object.assign(s.uniforms, T.own); /* close up there is a grain in the stone, taken from the tooled one */ for (const [a, b] of [['texture(uTc, vec3(vSu, 0.)).rgb/uMean[0];', 'texture(uTc, vec3(vSu, 0.)).rgb/uMean[0]*mix(vec3(1.), texture(uTc, vec3(vSu*6.3 + .37, 2.)).rgb/uMean[2], .75);'], ['(texture(uTn, vec3(vSu, 0.)).rg-.50196)*1.10', '((texture(uTn, vec3(vSu, 0.)).rg-.50196)*1.10 + (texture(uTn, vec3(vSu*6.3 + .37, 2.)).rg-.50196)*1.5)']]) s.fragmentShader = s.fragmentShader.replace(a, b); }; m.customProgramCacheKey = () => 'fallen'; lift(m, 0.012);
  const parts = STONES.map((o) => shade(shape(o), o)), still = parts.filter((_, i) => !STONES[i].loose), R = rng(12); for (let i = 0; i < 26; i++) { const k = 0.008 + R() ** 3 * 0.022, o = { p: [0.03 + R() * 1.02, k * 0.6, 0.24 + R() * 0.62], h: [k * (1 + R() * 0.5), k * 0.8, k * (0.8 + R() * 0.5)], r: [R(), R() * 6, R()], k: i }; if (o.p[0] < 0.55 && o.p[0] > 0.37 && o.p[2] < 0.62) o.p[0] = 0.34; still.push(shade(shape(o), o)); }
  g.add(new THREE.Mesh(mergeGeometries(still), m)); const l = STONES.findIndex((o) => o.loose), foot = new V(STONES[l].p[0] + 0.05, 0, STONES[l].p[2]), hinge = new THREE.Group(); hinge.position.copy(foot); parts[l].translate(-foot.x, 0, -foot.z); hinge.add(new THREE.Mesh(parts[l], m)); g.add(hinge);
  g.add(dark((u, v) => [u * 1.2, 0.007, v * 1.0]), dark((u, v) => [0.012, u * 0.85, v * 0.95]), dark((u, v) => [u * 1.12, v * 0.85, 0.012])); const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.32), new THREE.MeshBasicMaterial({ color: 0x020101, side: THREE.DoubleSide })); hole.position.set(0.465, 0.16, 0.045); g.add(hole);
  // She can sit on them, and has to go round them
  const ph = T.level.physics, box = (x0, x1, z0, z1, top) => { const q = T.to(...at((x0 + x1) / 2, 0, (z0 + z1) / 2), tmp); ph.addBox({ x: q.x, z: q.z, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, yaw: T.m.yaw, top: YA + top, bottom: -3.4, tag: 'nocam' }).foot = 'hard'; }; box(0, 0.40, 0, 0.36, 0.57); box(0.40, 1.02, 0, 0.32, 0.27); box(0, 0.38, 0.36, 0.61, 0.18); box(0.57, 0.74, 0.36, 0.52, 0.10);
  return { group: g, hinge };
}

const WAIT = [0.75, 1.65, 2.5, 3.2, 3.95, 6.7, 7.5, 8.1, 8.9, 9.7];
/** Something glints in there. Too far in for a paw, but not for a lizard */
export class Clip extends Thing {
  make(g) {
    this.pile = pile(this.T); g.add(this.pile.group);
    // The glint: a small star that comes and goes
    const w = 64, c = document.createElement('canvas'); c.width = c.height = w; const q = c.getContext('2d'), s = q.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(0.14, 'rgba(225,235,255,.65)'); s.addColorStop(0.45, 'rgba(190,210,255,.10)'); s.addColorStop(1, 'rgba(190,210,255,0)'); q.fillStyle = s; q.fillRect(0, 0, w, w); q.globalCompositeOperation = 'lighter'; for (const [a, b] of [[30, 1.3], [1.3, 30]]) { const l = q.createRadialGradient(0, 0, 0, 0, 0, 1); l.addColorStop(0, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)'); q.save(); q.translate(32, 32); q.scale(a, b); q.fillStyle = l; q.beginPath(); q.arc(0, 0, 1, 0, 7); q.fill(); q.restore(); }
    this.spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.spark.position.set(...at(CRACK + 0.004, 0.062, 0.13)); this.spark.renderOrder = 6; g.add(this.spark); this.tw = 0; this.P = Array.from({ length: 4 }, () => new V()); this.q = [new Q(), new Q()]; this.h = {};
  }
  get liz() { const A = this.game.anole; return A?.on ? A : null; }
  target(p) { return this.got ? null : super.target(p); }
  markers() { return this.got ? [] : super.markers(); }
  exit = 'Get up';
  start(p) {
    const G = this.game, A = this.liz; if (this.got) return; if (!A) { G.hud.hint(G.pockets.has('anole') ? 'Something glints deep in the crack. No paw gets in there, but the lizard would fit' : 'Something glints deep in the crack, but no paw gets in there. It would take somebody much smaller', 7); this.s = -1; this.t = Math.min(this.t, 2.4); return; }
    this.quiet = true; this.busy = true; this.out = false; this.wait = 0; this.T.to(...at(0.74, 0, 0.90), this.P[1]); this.T.to(...at(CRACK, 0, 0.56), this.P[2]); this.T.to(...at(CRACK + 0.02, 0, -0.52), this.P[3]);
  }
  /** While the lizard is on its way, only the key that gets her up ends it */
  control(dt, p, input, mv) { return super.control(dt, p, input, this.busy ? { ...mv, mag: 0 } : mv); }
  /** From a to b along the ground. Gives back which way that is */
  #along(A, a, b, u) { A.group.position.lerpVectors(a, b, u); return Math.atan2(b.x - a.x, b.z - a.z); }
  play(dt, s) {
    this.tw += dt; const k = Math.max(0, Math.sin(this.tw * 1.7)) ** 6 * (0.75 + 0.25 * Math.sin(this.tw * 5.1)), sp = this.spark; sp.visible = !this.got && !this.out && !(this.busy && s > WAIT[4]); sp.material.opacity = 0.25 + 0.75 * k; sp.scale.setScalar(0.020 + 0.034 * k); if (!this.busy) return;
    const G = this.game, A = this.liz, p = this.cat, S = G.audio, [P0, P1, P2, P3] = this.P, h = this.h; if (!A) { this.busy = false; this.s = -1; return; } if (A.mode !== 'lent') { if (A.mode !== 'ride' && (this.wait += dt) < 2) { this.s = 0; return; } A.lend(); ownHide().emissive.setRGB(0.055, 0.045, 0.032); /* a little lighter than the floor it runs over */ this.s = 0; return; }
    const seat = A.back(p), g = A.group, W = WAIT; let yaw = this.yaw ?? 0, flat = true; for (const n in h) delete h[n]; Object.assign(h, { v: 0, cling: 0, flat: 0, look: 0, tilt: 0, bend: 0, curl: 0, gape: this.out ? 0.32 : 0, dark: 0.12 }); g.visible = true;
    const climb = (u, up) => { const e = smooth(0, 1, u), f = up ? e : 1 - e; g.position.lerpVectors(P1, seat.p, f); g.position.y += Math.sin(PI * e) * (up ? 0.10 : 0.06); this.q[0].setFromAxisAngle(UP, this.yaw); if (!up) this.q[0].multiply(this.q[1].setFromAxisAngle(tm2.set(1, 0, 0), 0.9 * Math.sin(PI * clamp(e * 1.15)))); g.quaternion.slerpQuaternions(this.q[0], seat.q, up ? e : 1 - smooth(0, 0.6, u)); h.cling = f; h.v = 0.8 * Math.sin(PI * u); flat = false; };
    if (s < W[0]) { g.position.copy(seat.p); g.quaternion.copy(seat.q); h.cling = 1; h.tilt = 0.3; h.look = -0.4; flat = false; this.yaw = Math.atan2(P2.x - P1.x, P2.z - P1.z); }
    else if (s < W[1]) climb((s - W[0]) / (W[1] - W[0]), false);
    else if (s < W[2]) { const u = (s - W[1]) / (W[2] - W[1]); yaw = this.#along(A, P1, P2, smooth(0, 1, u)); h.v = 0.9 * Math.sin(PI * clamp(u * 0.9 + 0.08)); }
    else if (s < W[3]) { g.position.copy(P2); yaw = Math.atan2(P3.x - P2.x, P3.z - P2.z); h.tilt = -0.2 + 0.5 * smooth(W[2] + 0.2, W[3], s); h.look = Math.sin(s * 7) * 0.3; }
    else if (s < W[4]) { const u = (s - W[3]) / (W[4] - W[3]); yaw = this.#along(A, P2, P3, u * u * (1.6 - 0.6 * u)); h.v = 1.4; h.tilt = -0.25; }
    else if (s < W[5]) { g.visible = false; g.position.copy(P3); yaw = Math.atan2(P2.x - P3.x, P2.z - P3.z); this.yaw = yaw; if (this.on(4.3, dt) || this.on(5.35, dt)) { S.scratch(); this.#puff(); } if (this.on(4.62, dt)) S.scratch(); if (this.on(5.0, dt)) { S.tone({ f: 2500, f1: 2380, t: 0.22, g: 0.035, wet: 0.8 }); S.tone({ f: 3740, f1: 3650, t: 0.16, g: 0.018, wet: 0.8 }); } if (this.on(5.7, dt)) S.tone({ f: 2620, f1: 2500, t: 0.18, g: 0.026, wet: 0.8 }); if (this.on(6.2, dt)) this.#bring(A); }
    else if (s < W[6]) { const u = (s - W[5]) / (W[6] - W[5]); yaw = this.#along(A, P3, P2, 1 - (1 - u) ** 1.6); h.v = 1.2 * (1 - u * 0.7); }
    else if (s < W[7]) { g.position.copy(P2); yaw = Math.atan2(P1.x - P2.x, P1.z - P2.z); h.tilt = 0.75; }
    else if (s < W[8]) { const u = (s - W[7]) / (W[8] - W[7]); yaw = this.#along(A, P2, P1, smooth(0, 1, u)); h.v = 0.8 * Math.sin(PI * clamp(u * 0.9 + 0.08)); }
    else if (s < W[9]) climb((s - W[8]) / (W[9] - W[8]), true);
    else { this.#give(); return; }
    if (flat) { this.yaw = this.yaw === undefined ? yaw : this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-12 * dt)); g.quaternion.setFromAxisAngle(UP, this.yaw); if (h.v > 0.2 && (this.step = (this.step || 0) - dt) < 0) { this.step = 0.07; S.hiss({ f0: 3000, t: 0.012, g: 0.012, q: 4 }); } } A.pos.copy(g.position); A.body.pose(dt, h); if (g.visible) (p.gaze ||= new V()).copy(g.position).y += 0.05; else p.gaze?.copy(this.pos);
  }
  #puff() { const E = this.game.particles, r = () => Math.random() - 0.5, q = this.T.to(...at(CRACK, 0.06, 0.40), tm2); for (let i = 0; i < 9; i++) E.emit({ x: q.x + r() * 0.05, y: q.y + r() * 0.08, z: q.z + r() * 0.05, vx: r() * 0.16, vy: 0.02 + Math.random() * 0.07, vz: r() * 0.16, drag: 2.2, life: 0.8 + Math.random() * 0.8, size: 0.022, grow: 0.07, r: 0.075, gr: 0.055, b: 0.035, a: 0.16 }); }
  /** What it has in its mouth when it comes out */
  #bring(A) { this.out = true; const c = (this.clip = silverClip(this.game.level.env)); c.group.scale.setScalar(1.18); c.group.position.set(0.004, -0.004, 0.054); c.group.rotation.set(0.2, 0, PI / 2); c.group.traverse((o) => o.layers.enable(7)); A.body.b.head.add(c.group); }
  #drop() { ownHide().emissive.setRGB(0, 0, 0); const c = this.clip; if (!c) return; this.clip = null; c.group.removeFromParent(); c.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
  /** She has it, whether she has waited for the end or not */
  #give() {
    const G = this.game, A = G.anole, p = this.cat; this.busy = false; this.s = -1; this.#drop(); A.ride(); G.audio.fanfare(); G.found({ icon: 'earclip', title: 'You found a silver ear clip!', text: 'It lay behind the stones for about 1,800 years, and the lizard has carried it out to you. Somebody made it for a cat.', then: () => {
      G.keep('earclip'); this.known(); p.happy = 3; if (p.host !== this) return; /* and a look at it */ const o = p.pos, a = this.T.m.yaw + PI + 0.9, f = this.face_ = a - 0.62; this.turn.set(o.x + Math.sin(f) * 3, o.y, o.z + Math.cos(f) * 3); this.view = { yaw: a, pitch: 0.10, dist: 1.05, dip: 0, look: new V(o.x, o.y + 0.56, o.z), fov: 34 }; this.t = 1; this.show = 1; this.pos.copy(this.turn).y = o.y + 0.5; } });
  }
  released(p) { super.released(p); if (this.busy) { this.busy = false; if (this.out && !this.got) this.#give(); else { this.#drop(); const A = this.liz; if (A?.mode === 'lent') { if (this.s < WAIT[1]) A.ride(); else { this.T.to(...at(CRACK, 0, 0.6), A.pos); A.down(); } } } } this.s = -1; this.quiet = false; }
}

const turnOf = (x, y, z) => new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(...x), new V(...y), new V(...z)));
/** How the book stands between the stones, and how it lies in front of her afterwards */
const STANDS = turnOf([0, 0, 1], [-1, 0, 0], [0, -1, 0]), LIES = turnOf([-1, 0, 0], [0, 1, 0], [0, 0, -1]).multiply(new Q().setFromAxisAngle(UP, 0.22));
/** An old book, stuck between two stones. It takes three pulls */
export class Spellbook extends Thing {
  make(g) { this.book = new THREE.Group(); if (!this.got) { const b = makeBook(); b.position.y = -BOOK.t / 2; this.book.add(b); } g.add(this.book); this.lean = new Q(); this.k = 0; this.lay(0, 0); }
  target(p) { return this.got ? null : super.target(p); }
  markers() { return this.got ? [] : super.markers(); }
  /** out: 0 between the stones, 1 in front of them on the floor. shake: how far it is tilted meanwhile */
  lay(out, shake) {
    const b = this.book, a = smooth(0, 0.5, out), f = clamp((out - 0.42) / 0.58), y = lerp(0.146, 0.165, a); b.position.set(...at(lerp(0.842, 0.80, f), lerp(y, BOOK.t / 2 + 0.004, f * f), lerp(0.235, 0.50, a) + f * 0.24)); this.lean.setFromAxisAngle(tm2.set(0, 0, 1), -0.10 + shake); b.quaternion.copy(this.lean).multiply(STANDS).slerp(LIES, smooth(0, 1, f * f * 0.6 + f * 0.4));
  }
  start(p) { this.quiet = true; this.held = true; p.swat(); }
  play(dt, s) {
    if (s < 0 || !this.held) return; const A = this.game.audio, tug = (t0) => { const u = clamp((s - t0) / 0.5); return Math.sin(u * PI * 3) * (1 - u); }; for (const t of [0.10, 1.05, 2.0]) if (this.on(t, dt)) { A.scratch(); A.hiss({ f0: 380, f1: 240, t: 0.28, g: 0.12, q: 1.2 }); this.#dust(4); } for (const t of [0.95, 1.9]) if (this.on(t, dt)) this.cat.swat();
    const give = smooth(2.05, 2.5, s) * 0.05 + 0.02 * smooth(0.1, 0.5, s) + 0.03 * smooth(1.05, 1.45, s), fall = clamp((s - 2.2) / 0.62), out = s < 2.2 ? give : Math.max(give, 0.1 + 0.9 * fall ** 1.35); this.lay(out, (tug(0.1) * 0.035 + tug(1.05) * 0.055) * (1 - fall));
    // The stone beside it has nothing to lean on any more
    const hinge = this.T.rocks.pile.hinge, sink = clamp((s - 2.55) / 0.22); hinge.rotation.z = 0.115 * sink * sink + 0.012 * Math.sin(sink * PI * 2) + (tug(0.1) + tug(1.05)) * -0.012; if (this.on(2.77, dt)) { A.thud(); this.game.rig.shake = 0.12; this.#dust(9); }
    if (this.on(2.82, dt)) { A.tone({ f: 120, f1: 74, t: 0.14, g: 0.2, type: 'triangle' }); A.hiss({ f0: 700, f1: 300, t: 0.2, g: 0.1, q: 0.8 }); this.#dust(12, 0.76); this.frame([at(0.86, 0.58, 1.12), at(0.80, 0.03, 0.72), 34]); this.view.dip = 0; } if (this.on(4.6, dt)) this.#give();
  }
  #dust(n, z = 0.36) { const E = this.game.particles, r = () => Math.random() - 0.5, q = this.T.to(...at(0.84, z > 0.5 ? 0.03 : 0.2, z), tm2); for (let i = 0; i < n; i++) E.emit({ x: q.x + r() * 0.16, y: q.y + r() * 0.1, z: q.z + r() * 0.16, vx: r() * 0.25, vy: 0.03 + Math.random() * 0.1, vz: r() * 0.25, drag: 2.3, life: 0.8 + Math.random() * 0.9, size: 0.03, grow: 0.09, r: 0.075, gr: 0.055, b: 0.035, a: 0.17 }); }
  #give() { const G = this.game; this.held = false; G.audio.fanfare(); G.found({ icon: 'spellbook', title: 'You found an old spellbook!', text: 'It was wedged between the stones. On the front is a ball of yarn, and its thread runs off over the edge. The clasp is stuck. Somebody may know what to do with it.', then: () => { this.book.visible = false; G.keep('spellbook'); this.known(); this.cat.happy = 3; } }); }
  released(p) { super.released(p); this.s = -1; this.quiet = false; this.held = false; }
}
