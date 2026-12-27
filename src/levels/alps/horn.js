import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, TAU } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { Toy } from '../toy.js';
import { puff } from './toys.js';
import { spar, tube } from './hut.js';
import { PLACES } from './layout.js';

const V = THREE.Vector3, tmp = new V(), LONG = 3.15, MOUTH = 0.455;
/** A call in the notes such a horn has, as multiples of its lowest one (see music.js), and how long each is held. */
const CALL = [[6, 0.9], [8, 0.9], [10, 1.3], [9, 0.7], [8, 0.9], [10, 0.9], [12, 1.5], [8, 2]];

/** Three metres of hollow spruce on a forked stick, with the bell in the snow. Points along +z, mouthpiece at the origin end. */
function model(k, W, M) {
  const path = new THREE.CatmullRomCurve3([[0, MOUTH, 0.03], [0, 0.4, 0.7], [0, 0.245, 1.6], [0, 0.06, 2.45], [0, 0.03, 2.78], [0, 0.08, 3.02], [0, 0.18, LONG]].map((p) => new V(...p))), ring = 28, wide = (u) => 0.016 + 0.044 * u + 0.09 * smooth(0.85, 1, u) ** 2;
  // Out along the wood to the rim, round it, and a little way back in
  const rows = [...Array.from({ length: 70 }, (_, i) => [i / 69, wide(i / 69)]), [1.0, wide(1) - 0.004], ...Array.from({ length: 12 }, (_, i) => { const u = 1 - i * 0.013; return [u, wide(u) - 0.011]; })], pos = [], uv = [], ix = [], c = new V(), t = new V(), side = new V(1, 0, 0), up = new V();
  rows.forEach(([u, r]) => { path.getPointAt(u, c); path.getTangentAt(u, t); up.crossVectors(t, side).normalize(); for (let j = 0; j <= ring; j++) { const a = (j / ring) * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r; pos.push(c.x + x, c.y + up.y * y, c.z + up.z * y); uv.push(u * LONG, (a * r) + 8); } });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); k.add(W.pine, g);
  const inner = (u, r) => { path.getPointAt(u, c); path.getTangentAt(u, t); const d = new THREE.CircleGeometry(r, 24); d.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), t.clone())); d.translate(c.x, c.y, c.z); return d; }; k.add(W.iron, inner(0.862, wide(0.862) - 0.006));
  // Wound with cane, and a red band where the bell begins
  const hoop = (u, r, mat, w = 0.006) => { path.getPointAt(u, c); path.getTangentAt(u, t); const h = new THREE.TorusGeometry(wide(u) + r, w, 8, 26); h.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), t.clone())); h.translate(c.x, c.y, c.z); k.add(mat, h); };
  for (const [a, n] of [[0.03, 5], [0.3, 7], [0.58, 7], [0.83, 5]]) for (let i = 0; i < n; i++) hoop(a + i * 0.0036, 0.001, W.rope); hoop(0.905, 0.001, W.red, 0.009); hoop(0.918, 0.001, W.trim, 0.004); hoop(0.999, -0.002, W.red, 0.006);
  k.add(W.bone, new THREE.CylinderGeometry(0.021, 0.012, 0.05, 16).rotateX(-Math.PI / 2), 0, MOUTH + 0.001, 0.012); k.add(W.iron, new THREE.CircleGeometry(0.012, 14), 0, MOUTH + 0.001, -0.0135, 0, Math.PI, 0);
  for (const s of [-1, 1]) spar(k, W.bark, [s * 0.13, -0.25, 0.3], [-s * 0.045, 0.53, 0.3], 0.026); k.add(W.rope, tube([[-0.025, 0.4, 0.29], [0, 0.425, 0.32], [0.025, 0.4, 0.31], [0, 0.38, 0.28], [-0.025, 0.4, 0.29]], 0.008, 0.008, 18, 6));
}

/** The alphorn. The first breath only fetches the snow out of it; after that, the mountain answers. */
export class Horn extends Toy {
  exit = 'Stop';
  constructor(level) {
    super(level, 'horn'); const P = PLACES.horn, H = level.terrain.heightAt, end = { x: P.x + Math.sin(P.yaw) * 2.8, z: P.z + Math.cos(P.yaw) * 2.8 }, y0 = H(P.x, P.z), y1 = H(end.x, end.z), k = new Kit(null, { x: P.x, y: y0, z: P.z, yaw: P.yaw }); model(k, level.hut.woods, level.M); k.finish(level.scene);
    k.group.rotation.order = 'YXZ'; k.group.rotation.x = -Math.atan2(y1 - y0, 2.8); k.group.updateMatrixWorld(true); const at = (z, y) => k.group.localToWorld(new V(0, y, z)); this.mouth = at(0, MOUTH); this.bell = at(LONG + 0.05, 0.3); for (const z of [1, 2]) { const q = at(z, 0); level.physics.addBox({ x: q.x, z: q.z, hx: 0.05, hz: 0.5, top: q.y + 0.3, bottom: q.y - 0.4, yaw: P.yaw, tag: 'nocam' }); } { const q = at(2.85, 0); level.physics.addCylinder({ x: q.x, z: q.z, r: 0.13, top: q.y + 0.34, bottom: q.y - 0.4, tag: 'nocam' }); }
    this.stand = new V(P.x - Math.sin(P.yaw) * 0.45, 0, P.z - Math.cos(P.yaw) * 0.45); this.stand.y = level.heightAt(this.stand.x, this.stand.z); this.stands = true; this.yaw = P.yaw; this.n = 0; this.flock = 0; this.near = 0;
    this.view = { yaw: P.yaw + Math.PI + 0.75, pitch: 0.13, dist: 3.3, dip: 0.2, look: at(1.2, 0.35) };
  }
  markers() { return [{ pos: this.mouth, label: 'An alphorn' }]; }
  target(p) { return !(this.rest > 0) && p.pos.distanceTo(this.stand) < 1.1 ? { pos: this.mouth, label: 'Blow the alphorn', range: 1.1, act: () => { this.from = p.pos.clone(); this.t = 0; this.wait = 0.75; this.first = true; this.n = 0; this.push = 0; p.attach(this); } } : null; }

  control(dt, p, input, mv) {
    this.t += dt; this.wait -= dt; const u = smooth(0, 0.5, this.t), b = (this.puffed = Math.max(0, (this.puffed || 0) - dt)); p.pos.lerpVectors(this.from, this.stand, u); p.yaw = dampAngle(p.yaw, this.yaw, 9, dt); p.pose = 'stand'; p.speed = 0; p.hostSpeed = u < 1 ? 1.2 : 0; p.happy = 1; p.model.squash = Math.max(p.model.squash || 0, b > 0 ? 0.12 + 0.05 * Math.sin(this.t * 31) : 0);
    if (this.t > 0.8 && this.wait <= 0 && (this.first || input.hit('act'))) { this.first = false; this.blow(p); } this.push = mv.mag > 0.5 && this.t > 0.6 ? this.push + dt : 0; if (this.push > 0.12 || (this.t > 0.6 && input.hit('jump'))) { p.vel.set(-Math.sin(this.yaw) * 2.4, 2.6, -Math.cos(this.yaw) * 2.4); return false; } return true;
  }
  blow(p) {
    const G = this.game, A = G.audio, P = G.particles; this.level.deeds.add('horn');
    if (!this.cleared) { this.cleared = true; this.wait = 1.1; this.puffed = 0.7; A.voice({ pitch: [92, 74, 98, 61, 52], form1: [260, 340, 240, 300, 200], form2: [700, 900, 640, 800, 600], t: 0.75, g: 0.34, vib: 31 }); A.whump(0.5); this.level.later(0.45, () => { puff(P, this.bell, 46, 0.75, 0.2); A.whump(0.5); }); this.earn(1, 'Pffft. There was snow in it', this.mouth); G.hud.hint('Click again, and again. Walk away to stop', 5); return; }
    const [h, long] = CALL[this.n % CALL.length]; this.n++; this.wait = 0.32; this.puffed = Math.min(1.1, long); this.#sound(h, long); const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (let i = 0; i < 5; i++) P.emit({ x: this.bell.x, y: this.bell.y + 0.05, z: this.bell.z, vx: s * (0.9 + i * 0.2), vy: 0.35 + i * 0.05, vz: c * (0.9 + i * 0.2), drag: 1.4, life: 1.6, size: 0.09, grow: 0.3, r: 1, gr: 1.02, b: 1.06, a: 0.2 });
    if (this.n === 3 && !this.heard) { this.heard = true; this.level.later(1.4, () => this.earn(2, 'Somebody answered. It was the mountain', this.mouth)); } if (this.n % CALL.length) return;
    this.flock = 16; this.level.later(1.6, () => { A.chough(); A.gain(5); this.earn(this.played ? 3 : 5, this.played ? 'Encore' : 'The whole valley is listening', this.mouth); if (!this.played) G.hud.hint('That was the whole tune. Play it again, or walk away to stop', 5); this.played = true; }); for (const t of [2.4, 3.3, 4.6]) this.level.later(t, () => A.chough());
  }
  /** One note, near and full, and then from the far side of the valley, twice. The voice is the horn of the music, so they are always in tune. */
  #sound(h, long) {
    const A = this.game.audio, c = A.ctx; if (!c) return; if (!this.out) { const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }, f = (hz, to) => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = hz; n.connect(to); return n; }, d = c.createDelay(3); this.out = f(1700, g(0.85, A.master)); this.out.connect(g(0.5, A.reverb)); d.delayTime.value = 1.25; this.out.connect(d); const back = f(900, g(0.2, A.master)); back.connect(g(0.55, A.reverb)); d.connect(back); d.connect(g(0.42, d)); }
    if (this.last) { this.last.gain.setTargetAtTime(0, c.currentTime, 0.05); } this.last = c.createGain(); this.last.connect(this.out); A.score.horn?.([[h, long]], c.currentTime + 0.01, 0.22, this.last);
  }
  released() { this.rest = 0.8; this.puffed = 0; }
  update(dt) {
    this.rest = (this.rest || 0) - dt; this.flock = Math.max(0, this.flock - dt); const on = this.cat.host === this; this.near = damp(this.near, on ? 1 : 0, on ? 3 : 0.8, dt);
    // The music makes room
    const A = this.game.audio; if (A.ctx && A.music && Math.abs(this.near - (this.set || 0)) > 0.04) { this.set = this.near < 0.05 ? 0 : this.near; for (const b of [A.musicBus, A.musicWet]) b.gain.setTargetAtTime(0.76 * lerp(1, 0.12, clamp(this.set)), A.ctx.currentTime, 0.15); }
  }
}
