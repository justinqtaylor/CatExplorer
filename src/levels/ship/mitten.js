import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Strand, makeBall, makeGlow } from '../../entities/thread.js';
import { DECK, STEP, where } from './plan.js';
import { place } from './furnish.js';
import { Scene, wait } from './scene.js';
import { LINES } from './words.js';

// What the spell does on board. While the engines run, the thread rolls over the floor as it does anywhere. While they rest, the ball floats, and then it finds something that nobody else has found in nine years: a mitten that a baby lost, behind the blankets in the net under the ceiling of the commons.
// Nobody needs it and nobody is told that it is there. The log knows of it as soon as she has it, and not before. mitt_has it is in her mouth, mitt_done its owner has it back.
// Nothing of it can get lost: if she does not catch it, it lies on the floor when the weight comes back, and in her mouth it stays until it is where it belongs.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), v = new V(), w = new V(), a = new V(), q1 = new Q(), q2 = new Q(), E = new THREE.Euler(), Y = DECK.commons.y;
const on = (at, y) => { const p = place(at, 'commons', y); return new V(p.x, p.y, p.z); };
/** Behind the blankets, at the edge of the net, and where it drifts to from there. And the nail in the pink wall, beside the first of the lines that say how tall she was */
const NET = on([2, 10.0, 0.42], 2.76), EDGE = on([2, 9.46, 0.42], 2.5), AIR = on([2, 8.75, 0.2], 1.9), NAIL = on([-1, 3.822, -0.52], 0.7), NAIL_YAW = -STEP;
/** The size of the ball, how many points its thread has at most, and how far they are apart */
const SIZE = 0.085, N = 84, GAP = 0.24;
/** Where the girl holds it: over one finger, in the frame of her hand */
const FINGER = [new V(-0.0232, -0.007, 0.076), new Q().setFromUnitVectors(new V(0, -1, 0), new V(-0.06, -0.29, 0.955).normalize()).multiply(new Q().setFromAxisAngle(UP, PI))];

const SAY = {
  what: ['You\u2019ve got something in your mouth. Can I see it?'], small: ['A mitten! It\u2019s so small, it only fits on my finger.'],
  mine: ['It\u2019s mine. It flew off my hand when I was a baby, while the engines were resting. Everybody on board looked for it, and nobody ever found it.', 'I\u2019ll hang it up by the lowest line on the wall. That\u2019s how tall I was then.'],
  thanks: ['Thank you.'], late: ['Thank you. That\u2019s a good thing to get back tonight.'],
};

/** Knitted: every stitch is a small V. Rows of them in two colors, and the cuff is ribbed */
function knit(rows, cols, color) {
  const s = 14, c = document.createElement('canvas'), h = document.createElement('canvas'); c.width = h.width = cols * s; c.height = h.height = rows * s; const x = c.getContext('2d'), y = h.getContext('2d'); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; y.fillStyle = '#1a1a1a'; y.fillRect(0, 0, h.width, h.height);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [R, G, B] = color(j), k = 0.88 + 0.2 * rnd(); if (!i) { x.fillStyle = `rgb(${R * 0.42},${G * 0.42},${B * 0.42})`; x.fillRect(0, j * s, c.width, s); } for (const m of [-1, 1]) for (const [t, u] of [[x, 0], [y, 1]]) { t.save(); t.translate((i + 0.5 + m * 0.25) * s, (j + 0.5) * s); t.rotate(m * -0.42); t.beginPath(); t.ellipse(0, 0, s * 0.235, s * 0.66, 0, 0, 7); if (u) { const g = t.createRadialGradient(0, 0, 0, 0, 0, s * 0.62); g.addColorStop(0, '#fff'); g.addColorStop(1, '#555'); t.fillStyle = g; } else t.fillStyle = `rgb(${Math.min(255, R * k)},${Math.min(255, G * k)},${Math.min(255, B * k)})`; t.fill(); t.restore(); } }
  return [c, h].map((o, i) => { const t = new THREE.CanvasTexture(o); if (!i) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
}
/** It hangs from y = 0, its opening up and its thumb to +x, about nine centimeters long */
export function mitten() {
  const g = new THREE.Group(), blue = [60, 104, 138], pale = [232, 224, 204], [map, bump] = knit(28, 40, (j) => (j < 7 || j === 13 || j === 15 ? pale : blue)), m = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.96, envMapIntensity: 0.6, side: THREE.DoubleSide }), H = 0.088, nu = 72, nv = 44, P = [], T = [], I = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv, b = (i / nu) * 2 * PI, cuff = smooth(0.27, 0.22, t), end = t < 0.68 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.68) / 0.32) ** 2)), rib = 1 + 0.035 * cuff * Math.cos(b * 20), rx = (0.0205 + 0.006 * smooth(0.2, 0.5, t) + 0.0015 * smooth(0.06, 0, t)) * end * rib, rz = (0.0125 + 0.002 * smooth(0.2, 0.6, t)) * Math.pow(end, 0.8) * rib; P.push(Math.cos(b) * rx, -t * H, Math.sin(b) * rz); T.push(i / nu, 1 - t); if (i < nu && j < nv) { const k = j * (nu + 1) + i; I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setIndex(I); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, m));
  const tg = new THREE.CapsuleGeometry(0.0088, 0.021, 8, 24), u = tg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.45, 0.05 + u.getY(i) * 0.34); /* only from the blue part */ const th = new THREE.Mesh(tg, m); th.position.set(0.0285, -0.044, 0); th.rotation.z = 0.5; th.scale.z = 0.95; g.add(th);
  const L = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0012, 6, 24), new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 1, envMapIntensity: 0.5 })); L.position.set(-0.019, 0.007, 0); g.add(L); g.hook = new V(-0.019, 0.0145, 0); g.traverse((o) => { o.userData.noWall = true; }); g.name = 'mitten'; return g;
}

export class Mitten extends Scene {
  constructor(level) {
    super(level, 'mitten'); const G = this.game, C = (this.crew = level.crew); this.n = G.noted('mitt_done') ? 2 : G.noted('mitt_has') ? 1 : 0; this.at = [null, 'mouth', 'wall'][this.n]; this.mode = null; this.pos = new V(); this.list = []; this.was = new V(); this.vel = new V(); this.spin = new V(); this.k = 1; this.age = 0;
    Object.defineProperty(level, 'spin', { get: () => (level.drift.floating ? () => this.#cast() : null) }); // see Thread.cast
    level.log.add({ id: 'ship:mitten', title: 'A very small mitten', from: 'Found in the commons', about: 'It was behind the blankets, in the net under the ceiling. The thread led there.', quiet: true, begun: () => this.n > 0, done: () => this.n > 1, next: () => 'Find out whose it is. It was made for a very small hand', marks: () => { const s = C.juno, k = level.lead(v.copy(s.f.pos).setY(s.floor + 0.9).clone(), `${s.name}, next to the door to the shaft`); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.6, label: k.label }]; } });
  }
  get m() { if (!this.m_) { this.m_ = mitten(); this.level.scene.add(this.m_); this.m_.visible = false; } return this.m_; }

  // ---- the ball without weight
  #make() { if (this.group) return; const S = this.level.scene, g = (this.group = new THREE.Group()); this.ball = makeBall(0.9); this.glow = makeGlow(0.7); this.strand = new Strand(g, 0.95); g.add(this.ball, this.glow); g.visible = false; S.add(g); }
  /** Is there nothing else going on that she is needed for? Then it looks for the mitten. Otherwise it only goes round her */
  get open() { const L = this.level; return !this.n && !this.at && !L.asking && !L.dinner.has && !L.lint?.has && !L.case.some((q) => q.has) && !L.parting && !L.farewell?.on; }
  #cast() {
    const D = this.level.drift, U = D.paddler, A = this.game.audio, p = this.cat; if (this.mode && this.mode !== 'gone') { this.#ends(); A.tone({ f: 620, f1: 410, t: 0.25, g: 0.05, type: 'triangle', wet: 1 }); return; } if (p.host !== U) return; this.#make(); p.swat();
    [0, 7, 12, 19].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); this.list.length = 0; this.s = this.cut = this.v = this.fast = this.clock = 0; this.fade = 1; this.flash = false; this.was.copy(U.c); v.set(Math.sin(p.yaw), 0.1, Math.cos(p.yaw)); this.pos.copy(U.c).addScaledVector(v, 0.6); this.group.visible = true; this.game.particles.sparkle(this.pos, 10, [2.4, 1.5, 0.5], 0.4);
    if (this.open && D.phase === 'drift' && this.#path()) { this.mode = 'run'; this.run = 0; } else { this.mode = 'play'; this.turn = Math.atan2(this.pos.x - U.c.x, this.pos.z - U.c.z); }
  }
  /** Through the air to the net: round the ring of this deck, through the hatch, up or down the shaft, and round the ring again */
  #path() {
    const ph = this.level.physics, c = this.pos, room = where(c.x, c.y, c.z, 0.25), P = [c.clone()], ring = (y0, from, to) => { let best = null, least = 99; for (const y of [2.2, 1.9, 1.6, 2.45]) for (const r of [6.9, 6.0, 7.8, 5.2]) { const l = [], k = Math.max(1, Math.ceil(Math.abs(to - from) / 0.16)); let bad = 0; for (let i = 0; i <= k; i++) { const b = from + ((to - from) * i) / k, q = new V(Math.sin(b) * r, y0 + y, Math.cos(b) * r); l.push(q); if (ph.solid(q.x, q.y, q.z, 0.16, true)) bad++; } if (bad < least) { least = bad; best = l; } if (!bad) return l; } return best; };
    const side = Math.atan2(c.x, c.z), end = 2 * STEP, deck = Object.values(DECK).filter((k) => k.y < c.y + 0.3).at(-1), out = (y) => P.push(new V(0, y, 4.6), new V(0, y, 3.65), new V(0, y, 2.4)), into = () => P.push(new V(0, Y + 1.35, 1.7), new V(0, Y + 1.35, 2.6), new V(0, Y + 1.35, 3.65), new V(0, Y + 1.5, 4.8), ...ring(Y, 0.18, end)); if (!room) return false;
    if (room === 'commons') P.push(...ring(Y, side, end).slice(1)); else if (room === 'shaft' || (room === 'door' && c.z < 3.65)) into(); else if (room === 'door') { if (deck === DECK.commons) P.push(...ring(Y, 0.18, end)); else { out(deck.y + 1.35); into(); } } else { P.push(...ring(deck.y, side, 0).slice(1)); out(deck.y + 1.35); into(); }
    P.push(EDGE.clone().lerp(AIR, 0.35), EDGE.clone(), NET.clone()); this.way = new THREE.CatmullRomCurve3(P.filter((q, i) => !i || q.distanceTo(P[i - 1]) > 0.12), false, 'centripetal'); this.way.arcLengthDivisions = 500; this.long = this.way.getLength(); return true;
  }
  #ends() { this.mode = 'gone'; this.clock = 0; }
  #balls(dt) {
    if (!this.mode) return; const { level: L, game: G, pos: b } = this, D = L.drift, c = D.floating && this.cat.host === D.paddler ? D.paddler.c : v.copy(this.cat.pos).setY(this.cat.pos.y + 0.3), t = (this.clock += dt), size = this.mode === 'gone' ? (this.flash ? 0 : 1 - smooth(0, 0.35, t)) : smooth(0, 0.35, t + (this.s || 0)); this.time = (this.time || 0) + dt; if (dt > 0) this.fast = damp(this.fast, Math.min(6, c.distanceTo(this.was) / dt), 4, dt); this.was.copy(c); w.copy(b);
    if (this.mode !== 'gone' && (D.phase !== 'drift' || L.asking)) this.#ends(); // it falls with everything else
    if (this.mode === 'run') { const far = b.distanceTo(c), lead = 2.5 + this.fast * 0.5, near = this.run > this.long - 1.6; this.v = damp(this.v, near && far > 4.2 ? 0 : far < lead || near ? Math.max(2.1, this.fast * 1.3 + 0.7) : far < lead + 1.4 ? this.fast * 0.9 : 0, 5, dt); this.run = Math.min(this.long, this.run + this.v * dt); this.way.getPointAt(this.run / this.long, b); if (this.run >= this.long) { this.mode = 'net'; this.clock = 0; L.sound.card?.(0.12); G.audio.rustle?.(0.08); } }
    else if (this.mode === 'net') { b.copy(NET); b.x += Math.sin(t * 23) * 0.02; b.y += Math.sin(t * 17) * 0.012; if (t > 0.9) this.#out(); }
    else if (this.mode === 'play') { this.turn += dt * 3.4; const r = 0.75 + 0.1 * Math.sin(t * 2); v.set(c.x + Math.sin(this.turn) * r, c.y + 0.1 + Math.sin(this.turn * 0.5 + 0.6) * 0.3, c.z + Math.cos(this.turn) * r); b.lerp(v, 1 - Math.exp(-9 * dt)); if (t > 4.2) this.#ends(); }
    else if (this.mode === 'gone') { this.fade = 1 - smooth(0.2, 1.6, t); b.y -= D.phase === 'back' ? dt * 1.2 * t : 0; if (t > 1.7) { this.mode = null; this.group.visible = false; return; } }
    const step = b.distanceTo(w); if (step > 1e-5) { a.crossVectors(UP, w.subVectors(b, w)).normalize(); if (a.lengthSq() > 0.5) this.ball.rotateOnWorldAxis(a, step * 5); } this.ball.rotation.y += dt * 0.8; this.s += step; const l = this.list; if (!l.length || this.s - l[0].s > GAP) { l.unshift({ x: b.x, y: b.y, z: b.z, s: this.s }); if (l.length > N) l.pop(); this.cut = Math.min(this.cut + 1, N); }
    // What she has already followed goes away behind her
    let near = l.length, bd = 1e9; l.forEach((o, i) => { const d = (o.x - c.x) ** 2 + (o.y - c.y) ** 2 + (o.z - c.z) ** 2; if (d < bd) { bd = d; near = i; } }); const want = Math.min(l.length + 2, bd < 5 ? near + 5 : l.length + 2); this.cut = this.cut > want ? Math.max(want, this.cut - dt * (12 + this.fast * 5)) : Math.min(want, this.cut + dt * 20); while (l.length > 2 && l.length > this.cut + 3) l.pop(); this.strand.draw([{ x: b.x, y: b.y, z: b.z, s: this.s }, ...l], this.cut, this.time, this.fade);
    this.ball.position.copy(b); this.glow.position.copy(b); this.ball.scale.setScalar(Math.max(1e-4, SIZE * size)); this.glow.scale.setScalar(0.5 + 0.04 * Math.sin(this.time * 4.3)); this.glow.material.uniforms.uA.value = 0.7 * size; if ((this.spark = (this.spark || 0) - dt) < 0 && size > 0.5) { this.spark = 0.1; const r = () => Math.random() - 0.5; G.particles.emit({ x: b.x + r() * 0.14, y: b.y + r() * 0.14, z: b.z + r() * 0.14, vx: r() * 0.25, vy: r() * 0.25, vz: r() * 0.25, g: 0, life: 0.6 + Math.random() * 0.5, size: 0.02, r: 2.4, gr: 1.5, b: 0.5, a: 0.9 }); }
  }
  /** It comes out between two blankets, and it has time */
  #out() {
    const A = this.game.audio; this.at = 'air'; this.k = 1; const m = this.m; this.level.scene.attach(m); m.visible = true; m.scale.setScalar(1); m.position.copy(NET).lerp(EDGE, 0.5); m.rotation.set(0.6, 1.2, 0.9); this.vel.copy(EDGE).sub(NET).setY(-0.45).normalize().multiplyScalar(0.75); this.game.particles.sparkle(this.pos, 26, [2.6, 1.6, 0.5], 0.6); [12, 16, 19, 24].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.9, g: 0.04, delay: i * 0.07, wet: 1, type: 'triangle' })); this.flash = true; this.#ends();
  }

  // ---- the mitten
  #drifts(dt) {
    const m = this.m, D = this.level.drift, g = D.weight, ph = this.level.physics, p = m.position, u = this.vel; this.age += dt;
    if (g < 0.5) { this.lies = false; v.copy(AIR); if (Math.hypot(p.x - AIR.x, p.z - AIR.z) > 1.6) v.set(p.x, AIR.y, p.z); v.y += Math.sin(this.age * 0.5) * 0.12; u.addScaledVector(v.sub(p).clampLength(0, 0.6), dt * 0.35).multiplyScalar(Math.exp(-0.55 * dt)); m.rotation.x += dt * (0.25 + 0.2 * Math.sin(this.age * 0.3)); m.rotation.y += dt * 0.5; }
    else if (!this.lies) { u.y -= 9 * g * dt; u.x *= Math.exp(-dt); u.z *= Math.exp(-dt); const f = ph.ground(p.x, p.z, p.y + 0.05).y + 0.015; if (p.y + u.y * dt < f) { p.y = f; u.set(0, 0, 0); this.lies = true; this.level.sound.card?.(0.06); } }
    if (this.lies) { q1.setFromEuler(E.set(PI / 2, 0, m.rotation.y % 6.28, 'XYZ')); m.quaternion.slerp(q1, 1 - Math.exp(-14 * dt)); } p.addScaledVector(u, dt);
    // Her nose has come to it
    const U = D.paddler; if (this.reach && !this.lies && this.cat.host === U && U.mouth(v).distanceTo(p) < 0.13) this.#caught();
  }
  #caught() { this.reach = false; this.n = 1; this.at = 'mouth'; this.#bite(0.2); this.game.note('mitt_has'); this.level.sound.tap?.(); this.game.treat(2, 'A very small mitten', this.m.getWorldPosition(new V())); this.level.log.began('ship:mitten'); }
  #bite(secs) { const M = this.cat.model, m = this.m; M.bones.head.attach(m); M.held = m; m.visible = true; this.secs = secs; this.k = secs ? 0 : 1; (this.p0 ||= new V()).copy(m.position); (this.q0 ||= new Q()).copy(m.quaternion); if (!secs) m.scale.setScalar(1 / M.bones.head.getWorldScale(v).x); }
  /** It hangs from her mouth, straight down as long as there is a down. If something else has to be carried first, it waits */
  #hangs(dt) {
    const M = this.cat.model, m = this.m; if (M.held !== m) { if (M.held) { m.visible = false; return; } this.level.scene.attach(m); m.scale.setScalar(1); this.#bite(0); } const h = M.bones.head, fl = this.level.drift.weight; h.getWorldQuaternion(q1).invert(); this.sway = damp(this.sway || 0, clamp(this.cat.speed * 0.06, 0, 0.4), 3, dt); q2.setFromAxisAngle(UP, this.cat.yaw + PI / 2).multiply(a4.setFromEuler(E.set(0, 0, this.sway + Math.sin(this.level.time * 5) * 0.12 * this.sway))); q2.premultiply(q1); if (fl < 1) q2.slerp(a4.setFromEuler(E.set(-0.5, PI / 2, 0.15 * Math.sin(this.level.time * 0.8))), 1 - fl);
    v.set(0.004, -0.008, 0.119); if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.secs); const u = smooth(0, 1, this.k); m.position.lerpVectors(this.p0, v, u); m.quaternion.slerpQuaternions(this.q0, q2, u); } else { m.position.copy(v); m.quaternion.copy(q2); }
  }
  /** On its nail */
  #nail() { const m = this.m; this.at = 'wall'; this.level.scene.attach(m); m.visible = true; m.scale.setScalar(1); m.rotation.set(0, NAIL_YAW, 0.06); m.position.copy(v.copy(m.hook).applyQuaternion(m.quaternion).negate()).add(NAIL); if (!this.pin) { const k = (this.pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.02, 10).rotateX(PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.35, metalness: 0.7 }))); k.position.copy(NAIL); k.rotation.y = NAIL_YAW; k.userData.noWall = true; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(30,14,8,.6)'); r.addColorStop(0.55, 'rgba(30,14,8,.28)'); r.addColorStop(1, 'rgba(30,14,8,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); /* what it throws on the wall, from the lamps under the ceiling */ sh.position.set(0.026, -0.068, -0.0085).applyAxisAngle(UP, NAIL_YAW).add(NAIL); sh.rotation.y = NAIL_YAW; sh.userData.noWall = true; this.level.scene.add(k, sh); } }

  // ---- its owner
  target(p) {
    const L = this.level, D = L.drift, m = this.m_; if (this.at === 'air' && m) {
      const q = m.position; if (!this.lies) { if (p.host !== D.paddler || D.phase !== 'drift') return null; return D.paddler.c.distanceTo(q) < 1.5 ? { pos: q.clone(), label: 'Catch the mitten', range: 1.8, weight: -1.2, act: () => { this.reach = true; p.host.goal = { at: q, t: 4, near: 0, on: () => this.at === 'air' && !this.lies }; } } : null; }
      return !p.host && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 1.1 && Math.abs(q.y - p.pos.y) < 0.6 ? { pos: q.clone(), label: 'Pick up the mitten', range: 1.4, weight: -1.2, act: () => this.#caught() } : null;
    }
    if (this.at !== 'mouth' || p.host || this.rest > 0 || D.phase !== 'way' || L.asking || L.still || L.farewell?.on || L.case.some((q) => q?.wants) || p.model.held !== m) return null; const s = this.crew.juno; if (s.away || Math.abs(p.pos.y - s.floor) > 0.6 || Math.hypot(s.f.pos.x - p.pos.x, s.f.pos.z - p.pos.z) > 2.7) return null;
    return { pos: v.copy(s.f.pos).setY(s.floor + 0.4).clone(), label: `Show ${s.name === 'Juno' ? 'Juno' : 'the girl'} the mitten`, range: 3.1, weight: -2.4, act: () => this.#sits(p, s) };
  }
  #sits(p, s) {
    const at = (x, z, y = 0) => s.f.world(new V(x, 0, z)).setY(s.floor + y), first = !s.said; s.awe = 0.8; this.crew.quiet = Math.max(this.crew.quiet, 14); this.exit = 'Get up'; this.level.crew.part?.(at(0.4, 0.95)); this.begin(p, s, this.#tale(p, s, first), { seat: at(0.36, 0.93), by: [at(0.62, 2.0), at(-0.2, 1.5), at(1.1, 1.1)], watch: [at(-1.5, 0.85), at(-2, 2.2)], past: at(-0.3, 3.1), shot: { yaw: s.home.yaw + 1.2, pitch: 0.15, dist: 2.3, at: at(0.16, 0.45, 0.36) } });
  }
  *#tale(p, s, first) {
    yield* this.walk(p); yield wait(0.4); yield this.say([...(first ? [LINES.juno.first] : []), ...SAY.what]); s.finger = 1; let t = 0; yield (dt) => { s.touch = smooth(0.4, 1.3, (t += dt)); return t > 1.5; };
    p.model.held = null; this.level.scene.attach(this.m); this.m.scale.setScalar(1); s.f.hold('L', this.m, ...FINGER); this.at = 'hand'; this.n = 2; this.level.sound.tap?.(); this.game.note('mitt_done'); this.game.treat(2, 'It fits on one finger', v.copy(s.f.pos).setY(s.floor + 0.8)); yield (dt) => (s.touch = Math.max(0, s.touch - dt * 1.4)) === 0;
    this.eyes = this.m.getWorldPosition(new V()); this.look({ dist: 1.6, yaw: s.home.yaw + 0.95, pitch: 0.14, at: s.f.world(new V(0.12, 0, 0.32)).setY(s.floor + 0.31) }); yield wait(0.7); yield this.say([...SAY.small, ...SAY.mine]); this.eyes = null; yield this.say(this.crew.grave ? SAY.late : SAY.thanks); this.level.log.ended('ship:mitten'); this.told = true; this.idle = true; yield () => false;
  }
  /** She lays it into her book. As soon as the cat is somewhere else it hangs on the wall */
  left() { const s = this.crew.juno; s.finger = s.touch = 0; if (this.at !== 'hand') return; if (!this.told) { this.told = true; this.level.log.ended('ship:mitten'); } const m = s.f.drop('L') || this.m; if (s.book) { s.book.add(m); m.scale.setScalar(1); m.position.set(0.05, 0.022, 0.035); m.rotation.set(-PI / 2, 0, 0.5); } else m.visible = false; this.at = 'book'; }

  update(dt) {
    super.update(dt); this.#balls(dt); if (this.on) this.crew.juno.puts = 'side'; /* she needs a hand, so the notebook lies beside her, see inquiry.js */ if (this.at === 'air') this.#drifts(dt); else if (this.at === 'mouth') this.#hangs(dt); else if (this.at === 'wall' && !this.pin) this.#nail(); else if (this.at === 'book') { const s = this.crew.juno, q = this.cat.pos; if (Math.abs(q.y - s.floor) > 3 || Math.hypot(q.x - s.f.pos.x, q.z - s.f.pos.z) > 5.5) this.#nail(); }
  }
  markers() { return []; }
}
const a4 = new Q();
