import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Gulls } from '../gulls.js';
import { Toy } from '../toy.js';
import { facing, lot, ofLot, STOOLS, TABLES, Yard } from './canteen.js';
import { sitting } from './sit.js';
import { Person, wear } from './wear.js';

// Who eats at the Canteen on a day in July, and what is there for a cat: what fell off the plates, a float on a line, and a stool at the bar. The yard itself is in canteen.js.

const V3 = THREE.Vector3, PI = Math.PI, a3 = new V3(), b3 = new V3(), c3 = new V3(), W_ = '#ece6d8', CANVAS = '#e9e4d8', DENIM = '#4f6f92', PALE = '#9db4c9';
/** [table, seat, figure, clothes, rank (3 only on High), what is in the hand] */
const GUESTS = [
  ['c1', 0, 'm3', { top: '#2f6f6a', legs: W_, shoe: '#8a5a3a' }, 1, 'cup'], ['c1', 1, 'm8', { cloth: 'lemons', legs: DENIM, shoe: CANVAS }, 1], ['c2', 0, 'w2', { cloth: 'patches', legs: '#33405a', shoe: '#b5522f' }, 2], ['c2', 1, 'w8', { top: '#e7c35a', legs: PALE, shoe: '#7a3f2a' }, 2, 'cup'],
  ['t1', 0, 'm1', { top: '#d8dde0', print: 'lobster', hat: '#b9a880', band: '#8c4a3a', legs: '#6f7f8f', shoe: '#8a8f94' }, 3], ['t1', 1, 'w1', { top: '#c8553f', print: 'ptown', legs: PALE, shoe: CANVAS }, 3, 'cup'], ['t1', 2, 'k1', { top: '#e9e4d4', print: 'sun', hat: '#2f6a9a', band: '#2f6a9a', legs: '#5a7a52', shoe: '#c04a3c' }, 3], ['t1', 3, 'k3', { cloth: 'dots', legs: PALE, shoe: '#c8506a' }, 3],
  ['p1', 0, 'm6', { top: '#e58a6f', legs: '#33405a', shoe: CANVAS }, 1], ['p1', 1, 'm9', { top: '#26282e', hat: '#e9e2d0', band: '#2f7a6a', legs: '#c9b48c', shoe: '#e6e2d8' }, 2, 'cup'], ['p1', 2, 'w4', { cloth: 'rainbow', legs: DENIM, shoe: CANVAS }, 1, 'cup'], ['p1', 3, 'w7', { top: '#8fb0a0', hair: '#7a3560', legs: '#454a6a', shoe: '#2a2a2e' }, 2],
  ['p2', 0, 'm7', { cloth: 'palms', hat: '#e2cfa0', band: '#3a5a4a', legs: '#7a8a9a', shoe: '#8a5a3a' }, 1, 'cup'], ['p2', 1, 'm5', { cloth: 'breton', legs: '#c9a24a', shoe: CANVAS }, 1],
  ['p4', 0, 'w3', { top: '#e9e5da', print: 'ptown', hat: '#8fa6b8', legs: DENIM, shoe: '#cfd2d4' }, 3], ['p4', 1, 'k2', { top: '#d8a62e', print: 'anchor', legs: '#3a5a7a', shoe: '#e4e0d6' }, 3], ['p4', 2, 'm8', { top: '#5f7fa0', print: 'stripes', legs: '#d8cdb2', shoe: '#9a9ea2' }, 3, 'cup'],
  ['r1', 1, 'w6', { top: '#c86f8a', hat: '#e6d3a6', band: '#2f4a6a', legs: W_, shoe: '#7a5236' }, 2], ['r1', 2, 'w9', { cloth: 'shells', legs: '#7a8a5a', shoe: CANVAS }, 2, 'cup'], ['r3', 0, 'm2', { cloth: 'oranges', legs: '#4f7f86', shoe: CANVAS }, 1], ['r3', 1, 'm4', { top: '#f0ece0', print: 'love', hat: '#7a9a6a', legs: '#6a5a72', shoe: CANVAS }, 1, 'cup'],
  ['r4', 0, 'w5', { top: '#3f7f86', hair: '#d2d2d0', legs: W_, shoe: '#a8845a' }, 1], ['d1', 0, 'm5', { top: '#4f8f5f', legs: '#33405a', shoe: '#e8e2d4' }, 2, 'cup'], ['d1', 1, 'm3', { cloth: 'hibiscus', legs: '#e6dbc2', shoe: CANVAS }, 2], ['d3', 0, 'w8', { cloth: 'wave', legs: W_, shoe: '#9a5a34' }, 2], ['d3', 1, 'w1', { top: '#d9a62e', hair: '#4fa3a8', legs: '#33405a', shoe: '#e0b03c' }, 2, 'cup'], ['d5', 0, 'm6', { top: '#f1ede2', legs: '#3f7fa0', shoe: '#2f6f7f' }, 3], ['d5', 1, 'm2', { top: '#8a4a6a', legs: '#b8a07a', shoe: CANVAS }, 3],
];
/** Those on the stools; the third one is free */
const PERCHED = [[0, 'w7', { cloth: 'indigo', hair: '#b8443a', legs: W_, shoe: '#2a2a2e' }, 1], [1, 'w2', { top: '#23262c', legs: '#7f2f45', shoe: '#8a5a3a' }, 1], [3, 'm9', { top: '#f0c33f', hat: '#3f6f8a', band: '#3f6f8a', legs: DENIM, shoe: CANVAS }, 2]];
/** Those who stand: [a, b, looks along a, b, figure, clothes, rank, pal] */
const STAND = [
  [38.9, 7.98, 0, -1, 'w4', { top: '#c8302c', print: 'smallW', legs: '#26282e', shoe: '#2a2a2e' }, 1], [44.05, 8.05, 0, -1, 'm4', { top: '#e9e4d6', print: 'smallW', hat: '#c8302c', legs: '#4a5f7d', shoe: '#2a2a2e' }, 1],
  [43.8, 6.28, 0.1, 1, 'w3', { top: '#a9c46a', hat: '#efe6cf', legs: W_, shoe: '#e4c04a' }, 2, 1], [44.4, 6.2, -0.2, 1, 'w9', { top: '#b0433a', legs: '#5a7a9a', shoe: '#e9d9a0' }, 2, -1],
  [2.1, 5.35, 1, 0, 'm2', { top: '#3f5f4a', legs: '#b8a07a', shoe: CANVAS }, 2, 1], [1.85, 4.75, 1, 0.1, 'm7', { cloth: 'dots', hat: '#cdb27a', band: '#2a2a2a', legs: '#5a7a9a', shoe: CANVAS }, 2, -1], [2.9, 4.5, 1, 0.1, 'w5', { top: '#d98a3a', hair: '#4a3a30', legs: PALE, shoe: '#8a5a3a' }, 3],
];
/** What fell off a plate: [a, b] */
const CRUMBS = [[38.75, 2.66], [50.2, 6.35], [56.2, 2.05]], FLOAT = [51.1, 3.75], FREE = 2;

export class Canteen extends Toy {
  get exit() { return this.at_ === 'stool' ? 'Hop down' : 'Leave it'; }
  constructor(level, low) {
    super(level, 'canteen'); level.activities.push({ id: 'canteen', name: 'The Canteen', hint: 'The white house with buoys on its roof, on the harbor side of Commercial Street. The tables are behind it, on the sand', cap: 8, got: 0 }); level.toys.push(this);
    const Y = (this.yard = new Yard(level, GUESTS)); this.rest = 0; this.all = []; this.time = 0;
    this.crumbs = CRUMBS.map(([a, b], i) => { const p = Y.at(a, b, 0.012), m = this.#bite(); m.position.set(...p); m.rotation.y = i * 2.1; level.scene.add(m); return { m, i, pos: new V3(...p) }; });
    { const p = Y.at(FLOAT[0], FLOAT[1], 0); this.ball = { at: new V3(p[0] + 0.3, p[1] + 1.55, p[2] - 0.26), a: 0, b: 0, va: 0, vb: 0, n: 0, len: 1.02 }; this.ball.g = this.#float(this.ball.len); this.ball.g.position.copy(this.ball.at); level.scene.add(this.ball.g); this.ball.pos = this.ball.at.clone(); this.ball.pos.y -= this.ball.len; }
    { const s = STOOLS[FREE], p = lot(s.a, s.b); this.stool = new V3(p[0], Y.top(s.a, s.b) + 0.755, p[1]); const q = lot(s.a, 6.93); this.dish = this.#dish(); this.dish.position.set(q[0], Y.top_ + 0.001, q[1]); this.dish.visible = false; level.scene.add(this.dish); }
    { const s = (a, b, h, stays, kind, r) => ({ at: new V3(...Y.at(a, b, h)), r, kind, stays }); const sea = lot(118, 4), here = lot(52, 5); level.toys.push(new Gulls(level, [s(45.14, 7.6, 0, true, 'herring', 0), s(64.3, 5.3, 0, false, undefined, 1), ...(low ? [] : [s(68.2, 3.4, 0, false, 'herring', 1), s(74, 6, 0, false, 'black', 2)])].map((g, i) => { if (i === 0) g.at.y = 3.73; return g; }), { note: 'cg_', sea: 0.2, out: [sea[0] - here[0], sea[1] - here[1]], ground: (x, z) => { const [a, b] = ofLot(x, z); return a > 45.3 && a < 69 && b > -0.1 && b < 9.5 ? Y.top(a, b) : Math.max(0.2, level.heightAt(x, z)); } })); }
  }
  /** Nothing else is put out on the bricks in front of it */
  room() { return [[-1.3, 4.6]].map(([c, d]) => { const q = lot((c + d) / 2, 4.1); return this.level.physics.addBox({ x: q[0], z: q[1], hx: (d - c) / 2, hz: 4.5, yaw: Math.atan2(-0.612, 0.791), top: 6, bottom: 2, tag: 'nocam' }); }); }
  #mesh(g, m) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.noWall = true; return o; }
  #tinted(list) { return mergeGeometries(list.map(([g, c]) => { const q = g.index ? g.toNonIndexed() : g, t = new THREE.Color(c), n = q.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) t.toArray(k, i * 3); q.setAttribute('color', new THREE.BufferAttribute(k, 3)); return q; })); }
  get mat() { return (this.mat_ ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); }
  #cup(c) { const L = (P) => new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), 14); return this.#mesh(this.#tinted([[L([[0, -0.055], [0.029, -0.055], [0.04, 0.05], [0.041, 0.056], [0.037, 0.056], [0.036, 0.04], [0, 0.04]]), c]]), this.mat); }
  /** A piece of a roll with lobster in it */
  #bite() { const s = (r, x, y, z, k = 0.7) => { const g = new THREE.SphereGeometry(r, 10, 7); g.scale(1, k, 1); g.translate(x, y, z); return g; }; return this.#mesh(this.#tinted([[s(0.034, 0, 0.014, 0, 0.6), '#d9a860'], [s(0.026, 0.008, 0.03, 0.004), '#f0e2c4'], [s(0.019, 0.03, 0.018, 0.02), '#d8553a'], [s(0.016, 0.012, 0.038, -0.008), '#e0654a'], [s(0.012, -0.045, 0.008, 0.02), '#e5c48a'], [s(0.014, 0.05, 0.01, -0.012), '#eda28e'], [s(0.008, -0.03, 0.006, -0.04), '#d9a860']]), this.mat); }
  #float(len) { const r = new THREE.CylinderGeometry(0.006, 0.006, len - 0.1, 5), g = new THREE.SphereGeometry(0.095, 20, 14); r.translate(0, -(len - 0.1) / 2, 0); g.scale(1, 1.45, 1); g.translate(0, -len, 0); const k = new THREE.TorusGeometry(0.018, 0.007, 6, 12); k.translate(0, -len + 0.15, 0); return this.#mesh(this.#tinted([[r, '#c9b184'], [g, '#f0ac12'], [k, '#c9b184']]), this.mat); }
  #dish() { const g = new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.085, 0.022], [0.082, 0.024], [0.05, 0.006], [0, 0.006]].map(([x, y]) => new THREE.Vector2(x, y)), 20), list = [[g, '#eef0ec']]; for (let i = 0; i < 4; i++) { const t = new THREE.TorusGeometry(0.019, 0.0085, 7, 10, 4); t.rotateX(PI / 2); t.rotateY(i * 1.7); t.translate(Math.sin(i * 1.6) * 0.032, 0.017, Math.cos(i * 1.6) * 0.032); list.push([t, i % 2 ? '#eb9a82' : '#f0b09a']); } const m = this.#mesh(this.#tinted(list), this.mat); return m; }

  // ---- Who is here ----
  join(crowd) {
    const Y = this.yard, ph = this.level.physics, put = (fig, w, a, b, yaw, high, rank, has) => { const i = this.all.length, p = crowd.add(new Person(crowd, fig, wear(fig, w), 0.96 + ((i * 37) % 8) * 0.01)); p.pos.set(...Y.at(a, b)); p.yaw = p.home = yaw; p.rank = rank; p.play('rest', true); p.idle = 1 + ((i * 1.7) % 6); p.body = ph.addCylinder({ x: p.pos.x, z: p.pos.z, r: 0.17, top: p.pos.y + (high ? high + 0.72 : 1.7) * p.tall, bottom: p.pos.y, tag: 'nocam' }); p.body.soft = true; const e = { p, i, near: 0, bite: 2 + ((i * 2.3) % 9), child: fig[0] === 'k', high }; this.all.push(e); if (has) { e.g = this.#cup(['#f2efe6', '#e6c27a', '#d98a86', '#cfe0dc'][i % 4]); this.level.scene.add(e.g); } return e; };
    const by = {}; for (const [id, n, fig, w, rank, has] of GUESTS) { const t = TABLES.find((q) => q.id === id), [da, db] = t.seats[n], side = t.kind === 'picnic' || t.kind === 'deck', kid = fig[0] === 'k', e = put(fig, w, t.a + da, t.b + db, side ? facing(0, -db) : facing(-da, -db), 0.455, rank, has); e.p.arms = this.#rests(t.y - e.p.pos.y, side ? Math.abs(db) : Math.hypot(da, db), e.p.tall, kid); e.p.reach = { L: 1, R: 1 }; sitting(e.p, 0.455, { knees: 0.1 + (fig[0] === 'm' ? 0.07 : 0), feet: [0.1 - (e.i % 3) * 0.1, (e.i % 2) * 0.12 - 0.03], back: 0.05 + (e.i % 3) * 0.03 }); if (e.g) this.#holds(e); (by[id] ||= []).push(e); } for (const k in by) by[k].forEach((e, i, l) => { e.pal = l.length > 1 ? l[(i + 1) % l.length] : null; });
    const P = PERCHED.map(([n, fig, w, rank]) => { const s = STOOLS[n], e = put(fig, w, s.a, s.b, facing(0, 1), 0.745, rank); e.p.arms = this.#rests(1.075, 0.55, e.p.tall); e.p.reach = { L: 1, R: 1 }; sitting(e.p, 0.745, { knees: 0.12, feet: [-0.35, -0.5 + n * 0.1], back: 0.1 }); return e; }); P[0].pal = P[1]; P[1].pal = P[0];
    const S = STAND.map(([a, b, da, db, fig, w, rank]) => { const e = put(fig, w, a, b, facing(da, db), 0, rank); e.stands = true; return e; }); STAND.forEach((q, i) => { if (q[7]) S[i].pal = S[i + q[7]]; }); this.keeper = S[0]; P[2].pal = this.keeper;
  }
  /** Forearms on the edge of the table */
  #rests(top, far, tall, kid) { const y = (top + 0.045) / tall, z = Math.max(0.24, far - 0.3), arm = (s) => ({ at: new V3(s * (kid ? 0.1 : 0.14), y, z), z: new V3(-s * 0.5, -0.1, 0.85), y: new V3(s * 0.1, 1, 0.1), out: 0.75 }); return { L: arm(1), R: arm(-1) }; }
  #holds(e) { const A = e.p.arms.R; e.free = A.at.clone(); A.at.y += 0.03; e.free.y += 0.03; Object.assign(A, { z: new V3(0.45, 0.1, 0.9), y: new V3(-0.9, 0.15, 0.35), out: 0.55 }); e.p.after = () => { e.p.on_(13, 0.012, -0.085, 0.045, e.g.position); e.g.rotation.set(0, e.p.yaw, 0); e.g.rotateX(-0.5 * e.near); }; }
  #people(dt) {
    const c = this.cat, G = this.game, top = { high: 3, medium: 2, low: 1 }[G.settings.quality] ?? 3, mine = this.at_ === 'stool'; for (const e of this.all) {
      const p = e.p, d = Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z), on = p.rank <= top && d < 120; if (p.on !== on || e.was !== on) { e.was = p.on = on; p.body.on = on; } if (e.g) e.g.visible = on && d < 45; if (!on || (d > 55 && !p.fresh)) continue;
      if ((p.idle -= dt) < 0) { p.idle = 4 + Math.random() * 6; p.play(['rest', 'wait', 'look'][Math.floor(Math.random() * 3)]); } if ((e.chat = (e.chat ?? 1 + e.i * 0.9) - dt) < 0) { e.chat = 4 + Math.random() * 8; e.says = e.pal && !(e.pal.says > 0) ? 1.4 + Math.random() * 2.6 : 0; } e.says = Math.max(0, (e.says || 0) - dt);
      const sees = (mine && e === this.keeper) || (d < 2.4 && G.state === 'play' && !c.host); p.look = sees ? (p.eye_ ||= new V3()).copy(c.pos).setY(c.pos.y + 0.25) : e.pal && (e.says > 0 || e.pal.says > 0) && e.pal.p.fresh ? e.pal.p.lips((p.eye2 ||= new V3())) : null; p.talk = e.says > 0 && e.near < 0.3 ? 1 : 0;
      if (e === this.keeper) p.yaw = dampAngle(p.yaw, mine ? Math.atan2(this.stool.x - p.pos.x, this.stool.z - p.pos.z) : p.home, 3, dt);
      if (e.g) { if ((e.bite -= dt) < 0) { e.bite = 9 + Math.random() * 14; e.sip = 1.9; } e.sip = Math.max(0, (e.sip || 0) - dt); e.near = damp(e.near, e.sip > 0 && !(e.says > 0) ? 1 : 0, 4, dt); if (p.fresh) { p.lips(b3); const s = Math.sin(p.yaw), k = Math.cos(p.yaw), dx = b3.x - p.pos.x, dz = b3.z - p.pos.z; p.arms.R.at.copy(e.free).lerp(c3.set(dx * k - dz * s - 0.03, b3.y - p.pos.y - 0.075, dx * s + dz * k + 0.1), e.near); } } p.tick(dt, 0);
    }
  }

  // ---- For a cat ----
  update(dt) {
    if (this.rest > 0) this.rest -= dt; this.#people(dt); const b = this.ball, p = this.cat; if (Math.hypot(b.at.x - p.pos.x, b.at.z - p.pos.z) < 40) { b.va += (-9.8 / b.len) * Math.sin(b.a) * dt; b.vb += (-9.8 / b.len) * Math.sin(b.b) * dt; const k = Math.exp(-0.55 * dt); b.va *= k; b.vb *= k; b.a += b.va * dt; b.b += b.vb * dt; for (const q of ['a', 'b']) if (Math.abs(b[q]) > 1.1) { b[q] = Math.sign(b[q]) * 1.1; b['v' + q] *= -0.4; } b.g.rotation.set(b.a + Math.sin(this.level.time * 0.9) * 0.02, 0, b.b); b.pos.set(0, -b.len, 0).applyEuler(b.g.rotation).add(b.at); }
  }
  has(k) { return this.game.noted('ca_' + k); }
  markers() { const A = this.activity; if (!A || A.got >= A.cap) return []; return [...this.crumbs.filter((c) => !this.has(c.i)).map((c) => ({ pos: c.pos, label: 'Something fell off a plate' })), ...(this.has('float') ? [] : [{ pos: this.ball.pos, label: 'A float on a line' }]), ...(this.has('stool') ? [] : [{ pos: this.stool, label: 'A free stool at the bar' }])]; }
  target(p) {
    if (p.host || p.model.held || this.rest > 0) return null; for (const c of this.crumbs) if (c.m.visible && p.grounded && Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) < 1 && Math.abs(c.pos.y - p.pos.y) < 0.5) return { pos: c.pos, label: 'Eat it', range: 1, weight: -0.2, act: () => this.#eat(p, c) };
    const b = this.ball, d = Math.hypot(b.at.x - p.pos.x, b.at.z - p.pos.z); if (d < 1.15 && Math.abs(p.pos.y + 0.5 - b.pos.y) < 0.8) return { pos: b.pos, label: 'Bat at the float', range: 1.2, act: () => this.#bat(p) };
    if (p.grounded && Math.hypot(this.stool.x - p.pos.x, this.stool.z - p.pos.z) < 1.25 && Math.abs(this.stool.y - p.pos.y) < 1.1) return { pos: this.stool, label: 'Take the free stool', range: 1.3, weight: 0.1, act: () => this.#perch(p) }; return null;
  }
  #bat(p) { const b = this.ball, G = this.game, yaw = Math.atan2(b.at.x - p.pos.x, b.at.z - p.pos.z); p.swat(); G.audio.thud(); b.va += -Math.cos(yaw) * 3.4; b.vb += Math.sin(yaw) * 3.4; G.particles.sparkle(b.pos, 4); b.n++; this.rest = 0.35; if (b.n >= 3 && !this.has('float')) { G.note('ca_float'); this.earn(2, 'Like a pendulum', b.pos); } }
  #eat(p, c) { this.at_ = 'crumb'; this.meal = { c, t: 0, near: 0, n: 0 }; const a = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z); this.view = { yaw: a + 2.2, pitch: 0.3, dist: 2, look: c.pos.clone().setY(c.pos.y + 0.25), fov: 50 }; p.attach(this); }
  #perch(p) { this.at_ = 'stool'; this.t = 0; this.from = p.pos.clone(); this.view = { yaw: facing(0.75, -1), pitch: 0.2, dist: 2.5, look: this.stool.clone().setY(this.stool.y + 0.3), fov: 50 }; p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) { return this.at_ === 'stool' ? this.#sits(dt, p, input, mv) : this.#eats(dt, p, input, mv); }
  #eats(dt, p, input, mv) {
    const M = this.meal, c = M.c, t = (M.t += dt), m = p.model, n = m.noseWorld(c3), a = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z), ex = c.pos.x - Math.sin(a) * 0.02 - n.x, ez = c.pos.z - Math.cos(a) * 0.02 - n.z, e = Math.hypot(ex, ez), go = Math.min(e, Math.min(1, e * 5) * dt); if (t > 0.1 && e > 1e-4) { p.pos.x += (ex / e) * go; p.pos.z += (ez / e) * go; } p.yaw += wrapAngle(a - p.yaw) * (1 - Math.exp(-8 * dt)); const step = go / Math.max(dt, 1e-3); p.hostSpeed = step > 0.14 ? step : 0; const close = e < 0.2 || t > 2; p.pose = close ? 'nose' : 'walk'; m.sip = 0; p.gaze = c.pos;
    if (close) { M.near += dt; m.dip = clamp((m.dip || 0) + (n.y - c.pos.y - 0.045 - Math.max(0, Math.sin(M.near * 9)) * 0.02) * 6 * dt, -0.6, 1.8); const k = Math.floor((M.near - 0.5) / 0.38); if (k > M.n && k < 6) { M.n = k; c.m.scale.setScalar(Math.max(0.01, 1 - k * 0.19)); this.game.audio.hiss({ f0: 1900, f1: 900, t: 0.06, g: 0.07, q: 1.2 }); } if (M.near > 2.6) { c.m.visible = false; if (!this.has(c.i)) { this.game.note('ca_' + c.i); this.earn(1, 'Lobster roll', c.pos); this.game.particles.hearts(a3.copy(p.pos).setY(p.pos.y + 0.5), 2); } return false; } }
    if (t > 0.6 && (mv.mag > 0.6 || input.hit('jump'))) { if (M.n < 2) c.m.scale.setScalar(1); else if (!this.has(c.i)) { this.game.note('ca_' + c.i); this.earn(1, 'Lobster roll', c.pos); c.m.visible = false; } return false; } return true;
  }
  #sits(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.5, t), G = this.game, yaw = facing(0, 1), D = this.dish; p.pos.lerpVectors(this.from, this.stool, u); p.pos.y += Math.sin(u * PI) * 0.3; p.yaw = dampAngle(p.yaw, yaw, 8, dt); p.pose = t < 0.5 ? 'rise' : t < 1 ? 'stand' : 'sit'; p.hostSpeed = 0; if (was < 0.5 && t >= 0.5) G.audio.land?.(0.3); const first = !this.has('stool');
    if (t > 1.7 && !D.visible && !this.fed) { D.visible = true; this.slide = 0; G.audio.hiss({ f0: 700, f1: 500, t: 0.35, g: 0.05, q: 1 }); const q = this.keeper.p; q.arms.R = { at: new V3(-0.12, 1.02 / q.tall, 0.42), z: new V3(0.2, -0.1, 1), y: new V3(0, 1, 0.1), out: 0.5 }; } if (D.visible) { this.slide = Math.min(1, this.slide + dt * 2.2); const s = STOOLS[FREE], q = lot(s.a, 7.18 - 0.28 * smooth(0, 1, this.slide)); D.position.x = q[0]; D.position.z = q[1]; } if (t > 2.6 && this.keeper.p.arms.R) this.keeper.p.arms.R = null;
    if (t > 2.8 && t < 5.6 && !this.fed) { p.pose = 'nose'; p.gaze = D.position; const n = p.model.noseWorld(c3); p.model.dip = clamp((p.model.dip || 0) + (n.y - D.position.y - 0.05 - Math.max(0, Math.sin(t * 9)) * 0.02) * 6 * dt, -0.8, 1.6); const k = Math.floor((t - 3.2) / 0.4); if (k !== this.k && k > 0) { this.k = k; G.audio.hiss({ f0: 1900, f1: 900, t: 0.06, g: 0.06, q: 1.2 }); } } if (t > 5.6 && !this.fed) { this.fed = true; p.gaze = null; p.model.dip = 0; D.visible = false; G.particles.hearts(a3.copy(p.pos).setY(p.pos.y + 0.55), 4); if (first) { G.note('ca_stool'); this.earn(3, 'Shrimp, at the bar', a3); } }
    p.happy = Math.max(p.happy || 0, this.fed ? 1 : 0); p.model.purr = damp(p.model.purr || 0, this.fed ? 1 : 0, 2, dt); if ((t > 0.9 && input.hit('jump')) || (t > 1.2 && (mv.mag > 0.5 || (this.fed && input.hit('act'))))) { const a = facing(0.25, -1); p.vel.set(Math.sin(a) * 1.9, 2.2, Math.cos(a) * 1.9); return false; } return true;
  }
  released(p) { p.gaze = null; p.model.purr = 0; p.model.dip = p.model.sip = 0; p.hostSpeed = 0; this.dish.visible = false; this.fed = false; this.k = 0; if (this.keeper) this.keeper.p.arms.R = null; this.meal = null; this.at_ = null; this.rest = 0.8; }
}
