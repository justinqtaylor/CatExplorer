// What there is to find under the hut with the honey: the lever below the counter, six small things in the old rooms, and at the end a brick that somebody has stepped on.
// Each is found once and can be looked at again. The notes: tomb_open (the lever), tomb_ and the key of a thing, tomb_paw (the end), tomb_told (the beekeeper has said what they know).
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth } from '../../../core/util.js';
import { makeMouse, skin } from '../../../entities/animals.js';
import { buildCreature } from '../../../world/creature.js';
import { Toy } from '../../toy.js';
import { stuff } from '../matter.js';
import { PLANKS, lift } from './finds.js';
import { BRICK, CX, HATCH, HOLE, NICHES, PRINT, ROOMS, STONE, YA, YP } from './plan.js';

const V = THREE.Vector3, V2 = THREE.Vector2, tmp = new V(), PI = Math.PI, own = (o) => new THREE.MeshStandardMaterial({ roughness: 0.6, ...o }), mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); f(g, w, h); return g; };
/** A picture of heights, 0 to 1, as the two maps that a material needs: how the surface leans, and where it is dark because it is deep. `see`: how much of it shows at a place */
function relief(g, w, h, strong, see) {
  const s = g.getImageData(0, 0, w, h).data, at = (x, y) => s[(clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)) * 4] / 255, n = new Uint8Array(w * h * 4), c = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((h - 1 - y) * w + x) * 4, a = (at(x - 1, y) - at(x + 1, y)) * strong, b = (at(x, y + 1) - at(x, y - 1)) * strong, l = Math.hypot(a, b, 1), [k, q] = see(at(x, y), x / w, y / h); n[o] = ((a / l) * 0.5 + 0.5) * 255; n[o + 1] = ((b / l) * 0.5 + 0.5) * 255; n[o + 2] = ((1 / l) * 0.5 + 0.5) * 255; n[o + 3] = 255; c[o] = c[o + 1] = c[o + 2] = k * 255; c[o + 3] = q * 255; }
  return [n, c].map((d) => { const t = new THREE.DataTexture(d, w, h); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; });
}

/** Somebody or something that holds still while she looks. All places are in the frame of the hut. at: where it is. stand: where she sits meanwhile, and `way`, what she looks at. view: [where the camera is, what it looks at, how wide]. ask, again: the prompt before and after. said: the word at the points, line: what there is to know about it */
class Thing extends Toy {
  constructor(T, o) { super(T.level, 'tomb'); this.T = T; Object.assign(this, { pose: 'sit', reach: 1.1, points: 2 }, o); this.pos = T.to(...o.at); this.s = -1; this.g = new THREE.Group(); T.things.add(this.g); this.make(this.g); }
  get got() { return this.game.noted('tomb_' + this.key); }
  /** Can it be used from where she is? */
  get here() { return this.T.below; }
  target(p) { if (this.s >= 0 || !this.here || p.pos.distanceTo(this.pos) > this.reach || (this.shy && !this.got)) return null; return { pos: this.pos, label: this.got ? this.again : this.ask, range: 1, weight: this.weight ?? -0.3, act: () => this.touch(p) }; }
  markers() { return this.here && !(this.shy && !this.got) ? [{ pos: this.pos, label: this.got ? this.name : 'Something down here' }] : []; }
  exit = 'Get up';
  get stands() { return this.pose !== 'loaf' && this.pose !== 'sleep'; }
  touch(p) { this.frame(this.view_); this.from = p.pos.clone(); this.seat = this.T.to(...this.stand); this.turn = this.T.to(...(this.way || this.at), new V()); this.t = 0; this.s = -1; p.attach(this); this.game.hud.hush(); if (Math.abs(this.seat.y - p.pos.y) > 0.12) this.game.audio.jump(); }
  /** A view that has been chosen by hand, from the place of the camera and what it looks at */
  frame([a, b, fov]) { const at = this.T.to(...a, new V()), to = this.T.to(...b, new V()), d = at.clone().sub(to), l = d.length(); this.view = { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / l), dist: l, dip: 0.12, look: to, fov }; }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, this.slow || 0.45, t), up = this.seat.y - this.from.y; p.pos.lerpVectors(this.from, this.seat, u); if (Math.abs(up) > 0.12) p.pos.y += Math.sin(u * PI) * 0.2; p.hostSpeed = u < 1 ? 1.2 : 0; p.yaw = dampAngle(p.yaw, this.face ?? Math.atan2(this.turn.x - this.seat.x, this.turn.z - this.seat.z), 9, dt); p.pose = u < 1 ? 'walk' : t < 0.7 ? 'stand' : this.pose; if (this.pose !== 'sleep' && this.pose !== 'loaf') (p.gaze ||= new V()).copy(this.pos); else p.gaze = null;
    if ((t > 0.75 && was <= 0.75) || (t > 2.4 && this.s < 0 && input.hit('act'))) { this.s = 0; this.start?.(p); } if (t > 1.6) this.game.hud.prompt(this.s < 0 && !this.quiet ? this.again : null); this.during?.(dt, p);
    return !(t > 0.9 && !this.held && (input.hit('jump') || mv.mag > 0.4) && (p.vel.set(0, 0, 0), true));
  }
  released(p) { p.gaze = null; p.hostSpeed = 0; p.model.press = p.model.palm = null; p.model.purr = 0; this.game.rig.pitch = Math.min(this.game.rig.pitch, 0.5); }
  /** She has found it: points and a note the first time, and what there is to say about it */
  known(line = this.line) { const G = this.game; if (line) G.hud.hint(line, 7); if (this.got) return; G.note('tomb_' + this.key); this.earn(this.points, this.said, this.pos); this.glint(); this.T.moved(); }
  /** A few small sparks. The usual ones are made for the square and would fill the picture here */
  glint() { const E = this.game.particles, r = () => Math.random() - 0.5, p = this.pos; E.points.layers.enable(7); for (let i = 0; i < 12; i++) E.emit({ x: p.x + r() * 0.16, y: p.y + r() * 0.08, z: p.z + r() * 0.16, vx: r() * 0.22, vy: 0.05 + Math.random() * 0.2, vz: r() * 0.22, g: -0.06, drag: 1.2, life: 0.7 + Math.random() * 0.8, size: 0.014 + Math.random() * 0.018, r: 2.2, gr: 1.5, b: 0.7, shape: 2, spin: r() * 4 }); }
  update(dt) { if (this.s >= 0) this.s += dt; if (this.T.things.visible || this.always) this.play(dt, this.s); }
  /** true once, when the scene goes past t */
  on(t, dt) { return this.s >= t && this.s - dt < t; }
  make() {} play() {}
}

/** Low under the counter, half behind a crate: an old lever of iron. It has been there for as long as anybody can remember */
class Lever extends Thing {
  always = true;
  get got() { return this.game.noted('tomb_open'); }
  get here() { return !this.T.below && !this.got && this.T.near(this.cat.pos, -0.05); }
  markers() { const q = this.T.inn(this.cat.pos); return !this.got && !this.T.below && Math.abs(q.x) < this.T.hut.w + 0.5 && Math.abs(q.z) < this.T.hut.d + 1.3 ? [{ pos: this.pos, label: 'Something under the counter' }] : []; }
  make() {
    const T = this.T, L = T.level.scene, g = (this.g = new THREE.Group()); g.position.copy(T.to(this.at[0], PLANKS, this.at[2])); g.rotation.y = T.m.yaw; L.add(g); const iron = lift(stuff(15, { color: 0x6a5648, gloss: 0.35, scale: 3 }), 0.035), wood = lift(stuff(6, { color: 0xa58358, gloss: 0.05, scale: 1.6 }), 0.02), sack = lift(stuff(12, { color: 0xb59a6a, gloss: 0, scale: 5 }), 0.02);
    // The plate that it goes through, with four nails, and the lever itself: a flat bar with a round knob at its end, worn bright
    g.add(mesh(new THREE.BoxGeometry(0.13, 0.008, 0.20), iron, 0, 0.004, 0)); const slot = mesh(new THREE.BoxGeometry(0.026, 0.002, 0.13), own({ color: 0x050403, roughness: 1 }), 0, 0.0088, 0); g.add(slot); for (const x of [-0.05, 0.05]) for (const z of [-0.085, 0.085]) { const n = mesh(new THREE.SphereGeometry(0.0065, 8, 5), iron, x, 0.008, z); n.scale.y = 0.6; g.add(n); }
    const a = (this.arm = new THREE.Group()); a.position.y = 0.0; g.add(a); a.add(mesh(new THREE.BoxGeometry(0.017, 0.27, 0.026), iron, 0, 0.135, 0)); const knob = mesh(new THREE.SphereGeometry(0.0235, 18, 12), lift(new THREE.MeshStandardMaterial({ color: 0x8d8378, metalness: 0.75, roughness: 0.36 }), 0.04), 0, 0.278, 0); knob.scale.y = 1.15; a.add(knob); a.add(mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.03, 12), iron, 0, 0.245, 0));
    // What stands in front of it: a crate with empty jars, and a folded sack
    const c = new THREE.Group(); c.position.set(0.235, 0, -0.055); c.rotation.y = 0.13; g.add(c); const W = 0.27, D = 0.25, H = 0.17; for (const y of [0.045, 0.128]) { for (const z of [-1, 1]) c.add(mesh(new THREE.BoxGeometry(W, 0.062, 0.011), wood, 0, y, (z * D) / 2)); for (const x of [-1, 1]) c.add(mesh(new THREE.BoxGeometry(0.011, 0.062, D - 0.012), wood, (x * W) / 2, y, 0)); } for (const x of [-1, 1]) for (const z of [-1, 1]) c.add(mesh(new THREE.BoxGeometry(0.022, H, 0.022), wood, x * (W / 2 - 0.017), H / 2, z * (D / 2 - 0.017))); c.add(mesh(new THREE.BoxGeometry(W - 0.02, 0.01, D - 0.02), wood, 0, 0.012, 0));
    const jar = new THREE.LatheGeometry([[0.0005, 0], [0.036, 0], [0.039, 0.004], [0.039, 0.078], [0.031, 0.092], [0.031, 0.1]].map(([x, y]) => new V2(x, y)), 22), glass = lift(new THREE.MeshStandardMaterial({ color: 0x9fb0a4, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide }), 0.05), lid = lift(new THREE.MeshStandardMaterial({ color: 0xb99a4c, metalness: 0.7, roughness: 0.4 }), 0.03), R = rng(3); for (let i = 0; i < 6; i++) { const x = ((i % 3) - 1) * 0.082, z = (Math.floor(i / 3) - 0.5) * 0.09, j = mesh(jar, glass, x, 0.018, z); j.renderOrder = 2; c.add(j); if (R() > 0.3) c.add(mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 22), lid, x, 0.122, z)); }
    const S = new THREE.BoxGeometry(0.24, 0.05, 0.16, 10, 3, 8), P = S.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), e = Math.max(Math.abs(x) / 0.12, Math.abs(z) / 0.08); P.setY(i, y * (1 - 0.35 * smooth(0.6, 1, e)) + (y > 0 ? 0.012 * Math.sin(x * 40 + z * 23) * (1 - e) : 0)); } S.computeVertexNormals(); const s = mesh(S, sack, 0.225, H + 0.024, -0.045); s.rotation.y = -0.2; g.add(s); this.set(this.got ? 1 : 0);
  }
  /** 0: up, 1: down */
  set(k) { this.arm.rotation.x = lerp(-0.42, 0.52, k); }
  start(p) { this.quiet = true; this.held = true; this.wait = 0; this.T.fetch(); this.game.audio.scratch(); p.swat(); }
  during(dt, p) {
    const s = this.s, T = this.T, A = this.game.audio, E = this.game.particles, r = () => Math.random() - 0.5; if (s < 0) return; this.set(smooth(0.1, 0.55, s)); if (this.on(0.12, dt)) { A.creak(); A.tone({ f: 210, f1: 150, t: 0.28, g: 0.05, type: 'triangle' }); } if (this.on(0.52, dt)) { A.tone({ f: 96, f1: 60, t: 0.2, g: 0.28, type: 'triangle' }); A.clang(); this.game.rig.shake = 0.25; }
    // The stones may still be on their way over the net. Then the lid takes a little longer
    if (s > 1.6 && !T.ready) { this.s = 1.6; this.wait += dt; if (this.wait > 12) { this.held = false; this.game.hud.hint('It is stuck. Try once more in a moment', 4); this.set(0); this.s = -1; this.quiet = false; return; } } if (this.on(0.75, dt)) { const m = [(HATCH.x0 + HATCH.x1) / 2, 0.05, (HATCH.z0 + HATCH.z1) / 2]; this.frame([[-1.08, 1.2, -0.86], [m[0] - 0.14, 0.36, m[2]], 58]); this.view.dip = 0; this.turn.copy(T.to(...m)); this.pos.copy(this.turn); this.pose = 'stand'; }
    if (this.on(1.75, dt)) { A.tone({ f: 70, f1: 48, t: 0.3, g: 0.3, type: 'triangle' }); A.hiss({ f0: 500, f1: 160, t: 0.5, g: 0.16, q: 0.7 }); for (let i = 0; i < 34; i++) { const e = Math.random(), side = i % 4, x = side < 2 ? lerp(HATCH.x0, HATCH.x1, e) : side === 2 ? HATCH.x0 : HATCH.x1, z = side < 2 ? (side ? HATCH.z0 : HATCH.z1) : lerp(HATCH.z0, HATCH.z1, e), q = T.to(x, PLANKS + 0.01, z, tmp); E.emit({ x: q.x, y: q.y, z: q.z, vx: r() * 0.25, vy: 0.1 + Math.random() * 0.25, vz: r() * 0.25, drag: 2.2, life: 1 + Math.random() * 0.8, size: 0.05, grow: 0.12, r: 0.1, gr: 0.076, b: 0.05, a: 0.13 }); } }
    if (s > 1.8) { const k = smooth(1.85, 3.7, s); T.raise(lerp(0.03 * smooth(1.75, 1.9, s), 1, k * k * (1.6 - 0.6 * k))); for (const c of [1.9, 2.4, 2.9, 3.3]) if (this.on(c, dt)) A.creak(); if (this.on(3.62, dt)) { A.thud(); A.tone({ f: 120, f1: 70, t: 0.16, g: 0.2, type: 'triangle' }); this.game.rig.shake = 0.2; for (let i = 0; i < 14; i++) { const q = T.to(lerp(HATCH.x0, HATCH.x1, Math.random()), 0.0, lerp(HATCH.z0, HATCH.z1, Math.random()), tmp); E.emit({ x: q.x, y: q.y, z: q.z, vx: r() * 0.1, vy: 0.12 + Math.random() * 0.12, vz: r() * 0.1, drag: 1, life: 2 + Math.random(), size: 0.07, grow: 0.14, r: 0.1, gr: 0.076, b: 0.05, a: 0.09 }); } } }
    if (this.on(4.0, dt) && !this.got) { this.game.note('tomb_open'); this.game.level.log.began('tomb'); this.game.hud.hint('Steps, and it is cool down there', 5); this.held = false; } if (this.on(4.9, dt)) this.T.keeper.speak('So you have found the lever. Mind the steps. They are worn.');
  }
  released(p) { super.released(p); this.s = -1; }
}

/** One stone in the wall of the passage does not sit as tight as the others */
class Loose extends Thing {
  make(g) {
    // One stone out of the picture that the walls are made of, with its edges worn round
    const m = stuff(0, { color: 0x85796a, gloss: 0.02, relief: 1.1 }), wear = m.onBeforeCompile; m.onBeforeCompile = (k) => { wear(k); Object.assign(k.uniforms, this.T.own); }; const H = [0.105, (HOLE.y1 - HOLE.y0) / 2 - 0.006, (HOLE.z1 - HOLE.z0) / 2 - 0.007], b = new THREE.BoxGeometry(H[0] * 2, H[1] * 2, H[2] * 2, 14, 12, 16), P = b.attributes.position, N = b.attributes.normal, U = b.attributes.uv, q = new V(), core = new V(), r = 0.026;
    for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i); core.set(...H.map((h, k) => clamp(q.getComponent(k), r - h, h - r))); const d = q.sub(core).normalize(), n = (noise2(core.y * 30 + d.y + 4, core.z * 30 + core.x * 17 + d.x) - 0.5) * 0.017; N.setXYZ(i, d.x, d.y, d.z); P.setXYZ(i, core.x + d.x * (r + n), core.y + d.y * (r + n * 0.5), core.z + d.z * (r + n * 0.5)); U.setXY(i, lerp(0.652, 0.762, U.getX(i)), lerp(0.108, 0.182, U.getY(i))); } this.stone = mesh(b, m); this.stone.rotation.order = 'YXZ'; g.add(this.stone);
    // A bronze coin, green with age. Whoever is on it has been worn away to a head and a few letters that nobody can read any more
    const w = 160, c = canvas(w, w, (q) => { q.fillStyle = '#666'; q.fillRect(0, 0, w, w); q.fillStyle = '#8a8a8a'; q.beginPath(); q.arc(80, 80, 74, 0, 7); q.fill(); for (let i = 0; i < 46; i++) { const a = (i / 46) * PI * 2; q.fillStyle = i % 5 ? '#b5b5b5' : '#8a8a8a'; q.beginPath(); q.arc(80 + Math.cos(a) * 68, 80 + Math.sin(a) * 68, 2.4, 0, 7); q.fill(); } q.fillStyle = '#c4c4c4'; q.filter = 'blur(2px)'; q.beginPath(); q.ellipse(76, 66, 23, 27, 0.12, 0, 7); q.fill(); q.beginPath(); q.moveTo(96, 60); q.lineTo(106, 74); q.lineTo(97, 80); q.lineTo(99, 88); q.lineTo(88, 96); q.lineTo(86, 108); q.quadraticCurveTo(110, 114, 112, 128); q.lineTo(46, 130); q.quadraticCurveTo(50, 110, 62, 104); q.lineTo(60, 84); q.fill(); q.fillStyle = '#a0a0a0'; for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.27; q.save(); q.translate(80 + Math.cos(a) * 56, 80 + Math.sin(a) * 56); q.rotate(a + PI / 2); q.fillRect(-1.5, -5, 3, 9 * (0.5 + 0.5 * Math.abs(Math.sin(i * 7)))); q.restore(); } }), [nm, cm] = relief(c, w, w, 5, (h, x, y) => [clamp((0.10 + 1.25 * Math.max(0, h - 0.42) ** 0.8) * (0.65 + 0.7 * noise2(x * 9, y * 9))), 1]);
    const face = lift(new THREE.MeshStandardMaterial({ color: 0xc2c89c, map: cm, normalMap: nm, metalness: 0.25, roughness: 0.45 }), 0.075), coin = (this.coin = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.003, 34), [new THREE.MeshStandardMaterial({ color: 0x5d6340, metalness: 0.5, roughness: 0.5 }), face, face])); coin.position.set(ROOMS.way.x0 - 0.035, HOLE.y0 + 0.0125, (HOLE.z0 + HOLE.z1) / 2 - 0.012); coin.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(0.6, 0.76, -0.27).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), PI + 0.49)); g.add(coin); /* a crumb of mortar that it leans on */ const crumb = mesh(new THREE.IcosahedronGeometry(0.011, 1), m, coin.position.x - 0.015, HOLE.y0 + 0.005, coin.position.z + 0.008); crumb.scale.set(1, 0.9, 1.4); g.add(crumb); this.k = this.got ? 1 : 0; this.pos0 = (HOLE.z0 + HOLE.z1) / 2; this.lay();
  }
  /** k: 0 in the wall, 1 on the floor below it */
  lay() { const k = this.k, x0 = ROOMS.way.x0, a = smooth(0, 0.6, k), f = clamp((k - 0.6) / 0.4), s = this.stone; s.position.set(x0 - 0.098 + a * 0.19 + f * 0.09, lerp((HOLE.y0 + HOLE.y1) / 2, YP + 0.082, f * f), (HOLE.z0 + HOLE.z1) / 2 - f * 0.03); s.rotation.set(0, f * 0.35, -f * 0.12 - Math.sin(f * PI) * 0.3); }
  start(p) { p.swat(); if (!this.got) this.game.audio.scratch(); else { this.known(); this.close(); } }
  /** Close up, so that the head on it can be seen */
  close() { this.frame([[0.80, YP + 0.56, this.pos0 - 0.24], [ROOMS.way.x0, HOLE.y0 + 0.022, this.pos0 - 0.006], 11.5]); this.view.dip = 0; this.iris = 4.4; }
  play(dt, s) { if (s < 0 || this.k >= 1 && s > 3) { if (!this.cat.host) this.s = -1; return; } if (this.got) return; const A = this.game.audio; if (this.on(0.05, dt) || this.on(0.55, dt)) A.hiss({ f0: 420, f1: 260, t: 0.32, g: 0.16, q: 1.2 }); if (this.on(0.5, dt)) this.cat.swat(); this.k = s < 0.45 ? 0.2 * smooth(0, 0.4, s) : s < 1.05 ? lerp(0.2, 0.6, smooth(0.5, 1, s)) : lerp(0.6, 1, clamp((s - 1.05) / 0.26)); this.lay(); if (this.on(1.3, dt)) { A.thud(); const p = this.stone.getWorldPosition(tmp), r = () => Math.random() - 0.5; for (let i = 0; i < 12; i++) this.game.particles.emit({ x: p.x + r() * 0.2, y: p.y - 0.06, z: p.z + r() * 0.2, vx: r() * 0.35, vy: 0.04 + Math.random() * 0.1, vz: r() * 0.35, drag: 2.5, life: 0.7 + Math.random() * 0.7, size: 0.035, grow: 0.08, r: 0.075, gr: 0.055, b: 0.035, a: 0.2 }); this.close(); } if (this.on(1.9, dt)) this.known(); }
}

/** The end of the coffin that looks toward the door. Two letters can still be read */
class Letters extends Thing {
  make(g) {
    const w = 640, h = 400, R = rng(9), c = canvas(w, h, (q) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); const cut = (a, b) => { q.strokeStyle = a; q.lineWidth = b; q.lineCap = 'butt'; }; for (const [col, bl, k] of [['#8a8a8a', 5, 1], ['#333', 2.2, 0.72], ['#000', 1.2, 0.36]]) { q.filter = `blur(${bl}px)`; cut(col, 25 * k); q.beginPath(); /* D */ q.moveTo(214, 62); q.lineTo(214, 190); q.stroke(); cut(col, 21 * k); q.beginPath(); q.moveTo(194, 63); q.lineTo(238, 63); q.bezierCurveTo(312, 66, 312, 186, 238, 189); q.lineTo(194, 189); q.stroke(); /* M */ q.beginPath(); q.moveTo(366, 190); q.lineTo(390, 63); q.lineTo(424, 172); q.lineTo(458, 63); q.lineTo(482, 190); q.stroke(); cut(col, 11 * k); for (const [x, y] of [[366, 190], [482, 190]]) { q.beginPath(); q.moveTo(x - 17, y); q.lineTo(x + 17, y); q.stroke(); } /* a dot between them, as masons made it */ q.fillStyle = col; q.beginPath(); q.moveTo(338, 120 - 9 * k); q.lineTo(338 + 9 * k, 131); q.lineTo(338 - 9 * k, 131); q.fill(); }
      // Below that there were more lines. Rain and hands have left a few strokes of them
      q.filter = 'blur(3.4px)'; for (let l = 0; l < 3; l++) for (let x = 92; x < 548; x += 13 + R() * 9) { if (R() < 0.56) continue; q.strokeStyle = `rgba(120,120,120,${0.16 + R() * 0.3})`; q.lineWidth = 6; const y = 242 + l * 50, a = (R() - 0.5) * 0.9; q.beginPath(); q.moveTo(x - a * 12, y + R() * 12); q.lineTo(x + a * 12, y + 18 + R() * 14); q.stroke(); } }), wear = (x, y) => clamp(0.35 + 1.15 * noise2(x * 5 + 2, y * 4 + 7) + 0.3 * noise2(x * 21, y * 17)), [nm, cm] = relief(c, w, h, 3.4, (v, x, y) => [0.10 + 0.32 * v, (1 - v) * 0.80 * lerp(1, wear(x, y), 0.55)]);
    const m = new THREE.MeshStandardMaterial({ color: 0x8d8168, map: cm, normalMap: nm, normalScale: new V2(1.4, 1.4), roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), o = mesh(new THREE.PlaneGeometry(0.55, 0.344), m, STONE.x, YA + 0.4, STONE.z1 - 0.0085); o.renderOrder = 3; g.add(o);
  }
  start() { this.known(); }
  play() { if (this.s > 3 && !this.cat.host) this.s = -1; }
}

/** A niche in the wall, just wide enough for somebody of her size */
class Seat extends Thing {
  start(p) { this.known(); this.game.audio.land(0.2); p.happy = Math.max(p.happy, 1.5); }
  during(dt, p) { if (this.s > 0) p.model.purr = damp(p.model.purr || 0, 0.7, 1.5, dt); }
  play() { if (this.s > 3 && !this.cat.host) this.s = -1; }
}
/** The lamp that stands on the floor, with a blanket beside it */
class Lamp extends Seat { }

/** A bird of clay, as big as an egg, with something in it that rattles */
class Bird extends Thing {
  make(g) {
    // In tenths of a meter. Shaped by hand from one lump: a round body on a foot, a flat tail, a small head. Wings, tail and eyes were scratched in while the clay was wet
    const wing = (x, y, z) => { const a = (z + 0.10) * 0.96 + (y - 0.33) * 0.28, b = (y - 0.33) * 0.96 - (z + 0.10) * 0.28; return [a / 0.27, b / 0.125, Math.abs(x) > 0.09]; }, line = (d, w) => 1 - smooth(w * 0.4, w, Math.abs(d)), cuts = (x, y, z) => { const [a, b, side] = wing(x, y, z), q = Math.hypot(a, b); let k = 0; if (side && z < 0.25) { k = line(q - 1, 0.11); if (q < 1 && a < 0.35) for (const o of [-0.42, 0.05, 0.5]) k = Math.max(k, line(b - o, 0.13)); if (q < 1) k = Math.max(k, line(a - 0.4 + b * b * 0.2, 0.07)); } if (z < -0.36 && y > 0.33) for (const o of [-0.075, 0, 0.075]) k = Math.max(k, line(x - o, 0.016)); if (y > 0.6) { const e = Math.hypot(y - 0.715, z - 0.355); k = Math.max(k, Math.abs(x) > 0.05 ? Math.max(line(e - 0.032, 0.013), line(e, 0.012)) : 0); } if (z > 0.1 && y > 0.45 && y < 0.6) k = Math.max(k, line(y - 0.5 - (z - 0.2) * -0.35, 0.013), line(y - 0.545 - (z - 0.2) * -0.35, 0.013)); return k; };
    const { geo } = buildCreature({ cell: 0.0125, k: 0.1, bones: { all: { pos: [0, 0, 0] } }, prims: [{ a: [0, 0.29, 0], r: 0.215, bone: 'all', sq: [0.92, 0.92, 1.3] }, { a: [0, 0.31, -0.2], b: [0, 0.40, -0.55], r: 0.15, r2: 0.12, bone: 'all', sq: [1, 0.42, 1] }, { a: [0, 0.38, 0.18], b: [0, 0.62, 0.30], r: 0.135, r2: 0.088, bone: 'all' }, { a: [0, 0.69, 0.32], r: 0.1, bone: 'all', sq: [0.92, 0.95, 1.1], k: 0.05 }, { a: [0, 0.675, 0.41], b: [0, 0.65, 0.49], r: 0.036, r2: 0.014, bone: 'all', k: 0.04 }, { a: [0, 0.0, 0], b: [0, 0.12, 0], r: 0.15, r2: 0.09, bone: 'all', k: 0.08 }],
      displace: (x, y, z) => cuts(x, y, z) * 0.011 + (noise2(x * 8 + z * 5 + 9, y * 8 + 4) - 0.5) * 0.016, color: (x, y, z) => { const n = 0.82 + 0.36 * noise2(x * 9 + y * 4 + 7, z * 9 + 2), pale = smooth(0.52, 0.75, noise2(x * 4 + 11, z * 5 + y * 6)) * 0.5, c = 1 - 0.62 * cuts(x, y, z) - 0.35 * smooth(0.14, 0, y); return [[0.33, 0.36], [0.225, 0.31], [0.14, 0.23]].map(([a, b]) => lerp(a, b, pale) * n * c); } });
    geo.scale(0.1, 0.1, 0.1); const o = (this.bird = new THREE.Group()), [x, y, z] = this.at; this.body = new THREE.Group(); this.body.add(mesh(geo, skin({ roughness: 0.86 }), 0, 0.002, 0)); o.add(this.body); o.position.set(x, y, z); o.rotation.y = 0.75; o.scale.setScalar(1.3); g.add(o);
  }
  start(p) { p.model.press = NICHES.bird.y + 0.05; p.swat(); }
  play(dt, s) { if (this.on(0.16, dt)) { this.push = 1; const A = this.game.audio; for (let i = 0; i < 9; i++) A.hiss({ f0: 2100 + Math.random() * 900, t: 0.022, g: 0.05 * (1 - i / 11), q: 4, delay: i * 0.075 + Math.random() * 0.03, wet: 0.6 }); for (const d of [0, 0.3, 0.55]) A.tone({ f: 900 + Math.random() * 90, f1: 760, t: 0.05, g: 0.02, delay: d }); } this.push = Math.max(0, (this.push || 0) - dt * 0.7); this.body.rotation.z = Math.sin(this.push * 24) * 0.30 * this.push ** 1.5; if (this.on(0.7, dt)) { this.cat.model.press = null; this.known(); } if (s > 2.2) this.s = -1; }
}

/** Somebody lives here after all. It only comes out when she keeps still, and it shows the way through the gap */
class Mouse extends Thing {
  shy = true;
  make(g) { const m = (this.m = makeMouse()); m.group.scale.setScalar(1.0); m.group.visible = false; g.add(m.group); this.wait = 0; this.path = [[2.2, -9.12], [1.75, -9.16], [1.3, -8.98], [0.82, -8.72], [0.3, -8.7], [0.06, -9.3], [0.04, -9.95], [-0.36, -10.6], [-0.5, -10.95], [-0.76, -11.38]].map(([x, z]) => new V2(x, z)); this.d = -1; let l = 0; this.len = this.path.map((q, i) => (l += i ? q.distanceTo(this.path[i - 1]) : 0)); }
  target() { return null; }
  markers() { return []; }
  play(dt) {
    const T = this.T, p = this.cat, q = T.q, hall = q && q.z < -5.4 && q.z > -9.3, m = this.m.group; if (this.d < 0) { const still = (this.got || !p.host) && p.speed < 0.08 && !(p.swatT > 0); this.wait = still && T.below && hall && Math.hypot(q.x - 0.1, q.z + 9.1) > 0.8 && Math.hypot(q.x - 1.9, q.z + 9.1) > 0.9 ? this.wait + dt : 0; if (this.wait > (this.got ? 14 : 2.4)) { this.d = 0; this.hold = 0.9; this.wait = 0; this.stops = [0.42, 1.9, 2.05]; this.game.audio.tone({ f: 3300, f1: 3900, t: 0.05, g: 0.018 }); } return void (m.visible = false); }
    // It runs a bit, sits up and listens, and runs on. If she comes after it, it does not wait
    const end = this.len.at(-1), chased = Math.hypot(m.position.x - q.x, m.position.z - q.z) < 0.9; if (this.hold > 0 && !chased) this.hold -= dt; else { this.d += dt * (chased ? 3.4 : 1.35); if (this.stops.length && this.d > this.stops[0]) { this.stops.shift(); this.hold = this.stops.length ? 0.8 : 0; } } if (this.d >= end) { this.d = -1; m.visible = false; return; }
    let i = 1; while (this.len[i] < this.d) i++; const a = this.path[i - 1], b = this.path[i], u = (this.d - this.len[i - 1]) / (this.len[i] - this.len[i - 1]), runs = this.hold <= 0 || chased; m.visible = true; m.position.set(lerp(a.x, b.x, u), YA + 0.002 + (runs ? Math.abs(Math.sin(this.d * 26)) * 0.006 : 0), lerp(a.y, b.y, u)); m.rotation.y = dampAngle(m.rotation.y, Math.atan2(b.x - a.x, b.y - a.y), 14, dt); m.rotation.x = damp(m.rotation.x, runs ? 0 : -0.22, 9, dt); this.m.tail.rotation.y = Math.sin(this.d * 9) * 0.25; if (runs && (this.pat = (this.pat || 0) - dt) < 0) { this.pat = 0.11; this.game.audio.hiss({ f0: 3200, t: 0.014, g: 0.012, q: 4 }); }
    if (!this.got && this.d > 1.0 && !p.host) { m.getWorldPosition(this.pos).y += 0.1; this.known(); }
  }
}

/** How far in front of her she lays the paw down, in her own measure, and from where she has to do it so that it ends up in the print: the print points away from the door, just as she comes in */
const REACH = 0.27, FROM = (r, side) => [PRINT.x + Math.sin(PRINT.turn) * r + Math.cos(PRINT.turn) * side, YA, PRINT.z + Math.cos(PRINT.turn) * r - Math.sin(PRINT.turn) * side];
/** The end of it: a brick on which somebody stepped while it lay in the sun to dry */
class Paw extends Thing {
  slow = 0.7; laid = 0;
  start(p) { if (!this.asked) { this.asked = true; this.game.hud.hint('Paw prints. The clay was still soft when somebody walked over it', 6); this.s = -1; this.t = Math.min(this.t, 2.0); return; } this.held = true; this.game.hud.prompt(null); }
  touch(p) { this.asked = this.got; super.touch(p); }
  /** Slowly she lowers one paw into it, and leaves it there for a while */
  during(dt, p) {
    const M = p.model, s = this.s; if (s < 0) return; p.pose = s < 3.4 ? 'stalk' : 'stand'; M.swatSide = 1; M.palm = REACH; const u = s < 0.9 ? 0.4 * smooth(0.15, 0.9, s) : s < 3.2 ? 0.4 : lerp(0.4, 1, smooth(3.2, 3.9, s)), up = s < 1 ? smooth(0.15, 0.5, s) * smooth(1.15, 0.7, s) : s < 3.2 ? 0 : 1; M.press = this.high + 0.05 * up; M.swat = s < 3.95 ? 1 - u + dt * 3.6 : 0; p.gaze = null; M.purr = damp(M.purr || 0, 1, 1.4, dt); if (this.on(1.1, dt)) this.game.audio.tone({ f: 130, f1: 90, t: 0.12, g: 0.06 });
    if (this.on(1.9, dt)) { const A = this.game.audio, first = !this.got; if (first) { A.fanfare(); this.known(); this.game.award('tomb'); p.happy = 3; } else { A.gain(3); this.game.hud.hint(this.line, 6); } } if (s > 4.1) { this.held = false; M.press = M.palm = null; this.s = -1; this.t = 3; }
  }
  released(p) { super.released(p); this.s = -1; this.held = false; }
}

/** The beekeeper, who sells the honey, keeps the lamps down there filled. They say something when the lever goes down, and once more when she comes back up from the end of it */
class Keeper {
  constructor(T) { this.T = T; this.p = T.level.visitors.sell.find((s) => s.stall === 'honey'); this.wait = 0; }
  speak(text, more = 2.8) { const G = this.T.game; let talk = Math.max(1.3, G.audio.murmur(text, 108, true)); if (!G.audio.ctx) talk = 2.2; if (this.p) this.p.word = talk; G.hud.say('The beekeeper', text, talk + more, { portrait: this.T.level.faces.honey }); return talk + more; }
  update(dt) {
    const T = this.T, G = T.game, p = G.player; if (this.next && (this.next.t -= dt) <= 0) { const f = this.next.f; this.next = null; f(); } if (!G.noted('tomb_paw') || G.noted('tomb_told') || T.below || p.host || !T.near(p.pos, 0.9) || G.hud.open) { this.wait = 0; return; }
    if ((this.wait += dt) < 0.8) return; G.note('tomb_told'); const a = this.speak('My grandmother filled the lamps down there every evening. Now I do it.'); this.next = { t: a - 0.2, f: () => { this.speak('She always said that a cat was here before any of us. Go down whenever you like.'); p.happy = 3; } };
  }
}

export function secrets(T) {
  const { level } = T, G = level.game, d = T.hut.d, hall = ROOMS.hall, S = NICHES.seat, B = NICHES.bird, zs = (HOLE.z0 + HOLE.z1) / 2; T.keeper = new Keeper(T);
  const lever = new Lever(T, { key: 'lever', at: [-0.8, PLANKS + 0.18, d - 0.22], stand: [-1.08, PLANKS, d - 0.60], view_: [[-0.36, 0.74, -0.16], [-0.80, 0.24, d - 0.26], 48], ask: 'Put a paw on the lever', again: 'Put a paw on the lever', reach: 1.35, weight: -0.6 });
  const things = [
    new Loose(T, { key: 'coin', name: 'The loose stone', at: [ROOMS.way.x0 + 0.02, HOLE.y0 + 0.06, zs], stand: [0.80, YP, zs + 0.14], view_: [[1.06, YP + 0.72, zs - 0.46], [ROOMS.way.x0 + 0.06, YP + 0.24, zs + 0.03], 38], ask: 'Paw at the loose stone', again: 'Look at the coin', reach: 0.95, said: 'Behind the stone', line: 'A bronze coin, green with age. Roman coins have been found in this town time and again.' }),
    new Letters(T, { key: 'letters', name: 'The letters on the stone', at: [STONE.x, YA + 0.42, STONE.z1 + 0.02], stand: [STONE.x - 0.56, YA, STONE.z1 + 0.52], way: [STONE.x, 0, STONE.z1], view_: [[STONE.x + 0.12, YA + 0.70, STONE.z1 + 0.98], [STONE.x - 0.06, YA + 0.40, STONE.z1], 44], ask: 'Look at the letters', again: 'Look at the letters', reach: 0.95, said: 'Two letters are left', weight: -0.55, line: 'D M, dis manibus: to the spirits of the departed. Whatever stood below it has worn away.' }),
    new Seat(T, { key: 'seat', pose: 'loaf', name: 'The niche', at: [hall.x0 - 0.1, YA + S.y + 0.2, S.z], stand: [hall.x0 - 0.2, YA + S.y, S.z], face: T.m.yaw + PI / 2 - 0.25, view_: [[0.86, YA + 0.86, S.z + 0.42], [hall.x0 - 0.1, YA + 0.52, S.z], 46], ask: 'Curl up in the niche', again: 'Curl up in the niche', reach: 1.0, said: 'Just the right size', line: 'Cool stone all round, and hardly a sound from the square.' }),
    new Lamp(T, { key: 'lamp', pose: 'sleep', name: 'The lamp on the floor', at: [1.92, YA + 0.12, -5.76], stand: [1.55, YA + 0.045, -5.71], face: T.m.yaw + Math.atan2(-1, -0.12), view_: [[0.78, YA + 1.0, -6.42], [1.76, YA + 0.1, -5.74], 40], ask: 'Lie down by the lamp', again: 'Lie down by the lamp', reach: 0.95, said: 'Warm on one side', line: 'The lamp is full of oil, and somebody has left a blanket. This place is looked after.' }),
    new Bird(T, { key: 'bird', name: 'The clay bird', at: [hall.x0 - B.d / 2 + 0.04, YA + B.y, B.z], stand: [hall.x0 + 0.33, YA, B.z + 0.13], view_: [[hall.x0 + 0.52, YA + 0.78, B.z - 0.42], [hall.x0 - 0.02, YA + B.y + 0.04, B.z + 0.03], 40], ask: 'Tap the clay bird', again: 'Tap the clay bird', reach: 0.95, said: 'It rattles', line: 'A bird of clay with a small stone in it. It was a rattle once, and it belonged to a child.' }),
    new Mouse(T, { key: 'mouse', name: 'The mouse', at: [0.4, YA + 0.1, -9.1], stand: [0, 0, 0], view_: [[0, 0, 0], [0, 0, 1], 50], said: 'Somebody lives here', line: 'A mouse. It seems to know its way around down here.' }),
  ];
  const paw = new Paw(T, { key: 'paw', points: 8, name: 'The brick with the prints', at: [PRINT.x, YA + 0.03, PRINT.z], stand: FROM(0.33, 0.066), view_: [[PRINT.x + 0.34, YA + 0.5, PRINT.z - 0.66], [PRINT.x + 0.04, YA + 0.11, PRINT.z + 0.1], 45], face: T.m.yaw + PRINT.turn + PI, ask: 'Look at this brick', again: 'Lay your paw in it', reach: 0.8, weight: -0.2, high: 0.02, said: 'Paw to paw', line: 'It fits. A cat walked over this brick about 1,800 years ago.' });
  const all = [...things, paw], count = () => all.filter((t) => t.got).length; T.moved = () => { if (!G.noted('tomb_paw')) level.log.moved('tomb'); else level.log.ended('tomb'); };
  level.log.add({ id: 'tomb', act: 'tomb', title: 'Under the honey', from: 'The lever under the counter', about: 'A trapdoor in one of the huts, and old stone steps that go down below the square.', begun: () => G.noted('tomb_open'), done: () => G.noted('tomb_paw'), next: () => (!T.below ? 'Go down through the trapdoor in the hut with the honey' : count() < 3 ? 'Look around' : 'See how far it goes'), count: () => [count(), all.length], marks: () => (T.below ? [] : [{ x: T.mid.x, z: T.mid.z, y: 0.6, label: 'The trapdoor' }]) });
  T.paw = paw; T.things_ = all; const keeper = { target: () => null, markers: () => [], update: (dt) => T.keeper.update(dt) }; return [lever, ...all, keeper];
}
/** For the list of things to play with. It is not in it before she has found the lever */
export const TOMB = { id: 'tomb', name: 'Under the honey', hint: 'Down the steps in the hut with the honey', behind: 'tomb_open', secret: 'Something at the market has been shut for a long time', cap: 20 };
