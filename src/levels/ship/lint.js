import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { Scene, wait } from './scene.js';
import { aside } from './crew.js';
import { DECK } from './plan.js';
import { ALONG, OUT, VENT, watches } from './inquiry.js';
import { Magnet } from './magnet.js';
import { Robot, battery, load, tones } from './robot.js';
import { LINT } from './words.js';

// What rattles. The fan is quiet again, and it still rattles in the hold: behind the air vent next to the empty airlock stands the small machine that keeps the ducts clean, without power, for three years. The man at the workbench has its second battery. When it runs again it goes with the cat, as one of her buddies (robot.js).
// It goes on from the last of these notes: lint_call he has called, lint_ask she helps him, lint_open the vent is open, lint_flat the empty battery is in her mouth, lint_full the charged one is, lint_on the machine runs, lint_done he has thanked her.
// Nothing of it can get lost: a battery stays in her mouth until it is where it belongs, and the vent stays open.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, NOTES = ['lint_call', 'lint_ask', 'lint_open', 'lint_flat', 'lint_full', 'lint_on', 'lint_done'];
const v = new V(), w = new V(), a = new V(), b = new V(), T1 = new V(), q1 = new Q(), q2 = new Q(), UP = new V(0, 1, 0), PINCHED = new V(0.03, -0.045, 0.115), FACE = Math.atan2(OUT.x, OUT.z);
/** A place in front of the vent: so far out of the wall, so far along it, so high over the floor */
const at = (out, along = 0, y = 0, o = new V()) => o.copy(VENT).addScaledVector(OUT, out).addScaledVector(ALONG, along).setY(Y + y);
/** The hole in the wall, half its measures, and the cover: where it is hinged and how far it falls */
const HX = 0.243, HY = 0.163, SILL = VENT.y - Y - HY, HINGE = [0.014, VENT.y - Y - 0.2], FALL = 2.215, INSIDE = -0.158;
/** The floor for something that drives out: the duct, the cover as a ramp, the floor of the hold */
const ground = (o) => (o < 0.02 ? SILL : o < 0.325 ? 0.285 - ((o - 0.02) * 0.258) / 0.305 : 0);
/** Where she sits, on one side, so that there is room for whoever comes out */
const SEAT = at(0.50, -0.72), BY = [at(1.25, -0.6), at(1.2, 0.1)];

const SAY = {
  call: 'Do you hear that? The fan\u2019s quiet, but something\u2019s still rattling.', radio: 'This is Dario, in the cargo hold. The fan\u2019s quiet now, but something\u2019s still rattling down here. Can the cat come and listen?',
  one: ['The fan\u2019s quiet, and the screw is where it belongs.', 'But something\u2019s still rattling, very softly, so listen.', 'I think it\u2019s coming from the air vent, in the wall next to the empty airlock.'], ask: 'Can you go over there and listen? You hear better than I do, and I don\u2019t want to go near that airlock again today.',
  yes: ['Thank you. You won\u2019t need any tools, because the vent\u2019s just a flap. Pull at the top, and it opens.'], no: ['Fair enough. It\u2019s been rattling for a long time, so it can wait.'], back: ['It\u2019s still rattling.'],
  what: ['Show me what you\u2019ve got there.'], old: ['A battery, and it\u2019s empty. It\u2019s from one of our duct cleaners, which are small machines with a brush.', 'Number three drove into that vent three years ago and never came back out.', 'We called it Lint, because that\u2019s what it always brought back.', 'So it\u2019s been sitting in there this whole time with an empty battery.'],
  new: ['This is its spare battery. It says to charge it every 30 days, so that\u2019s what I\u2019ve been doing.', 'I don\u2019t fit into that vent, but you do. Put the battery into its box and press the lid down until it clicks.'],
  thanks: ['There it is, and it\u2019s running!', 'Hello, Lint.'], more: ['It only needed a battery, and I could\u2019ve done that three years ago.', 'I think it wants to stay with you. That\u2019s fine with me.', 'Thank you. That\u2019s the first good thing that\u2019s happened today.'], home: ['It drove right past me a moment ago. So it\u2019s running again!'],
};

/** Dario at his bench, as in inquiry.js. Beyond that: s.kneels: he comes down to the cat. s.takes: a place to which his hand goes, s.reach: something on the bench */
function tends(s, dt, n, f) {
  const want = s.kneels && n < 0.02 ? 1 : 0; s.knee = clamp((s.knee || 0) + clamp(want - (s.knee || 0), -dt / 1.2, dt / 1.2)); const k = smooth(0, 1, s.knee), t = s.takes || s.reach; if (!k && s.low) { s.low = false; f.sit = null; f.back = null; s.feet(false); s.FL = s.FR = null; s.let('R'); s.let('L'); } if (!k && !t && !s.grip) { watches(s, dt, n, f); return; }
  if (!k) aside(s, dt, n, f); else { const top = f.S.hip - f.S.seat - 0.085 * (f.S.hip / 0.93) - 0.012; s.low = true; f.sit = top + (0.26 - top) * k; f.back = 0.02 - 0.06 * k; for (const [e, x] of [['L', 0.10], ['R', -0.10]]) { s.foot(e, x * (1 + 0.3 * k), 0.085 - 0.015 * k + 0.03 * Math.sin(k * PI), -0.02 - 0.34 * k, 1.6 * k); s['F' + e].pole = e === 'L' ? KL : KR; } f.play('rest'); }
  const y = k ? f.sit - (f.S.hip - f.S.seat - 0.09) : 0; let bow = 0.03 + 0.14 * k; f.rise = 0; if (k) s.hand('L', a.set(0.15, 0.93 + y, 0.25 + 0.03 * k), [-0.1, -0.35, 0.93], [0.1, 0.92, 0.35], [0.35, 0.3, 0.3]);
  if (t) { f.local(t, b); const d = T1.copy(b).sub(v.set(-0.17, 1.32 + y, 0.02)), l = d.length(); d.normalize(); if (l > 0.58) bow += Math.min(0.55, (l - 0.58) * 1.6); s.hand('R', b.addScaledVector(d, -0.145), [d.x, d.y, d.z], [-0.45, 0.85, 0.1], [0.5, 0.6, 0.05]); if (!f.look) f.look = t; }
  else if (s.grip) { s.hand('R', b.set(-0.10, 1.16 + y, 0.36), [0.42, 0.20, 0.88], [-0.45, 0.88, 0.1], [0.55, 0.62, 0.05]); if (!f.look || s.studies) f.look = f.world(P1.set(-0.03, 1.12 + y, 0.48)); } else if (k) s.hand('R', b.set(-0.15, 0.93 + y, 0.28), [0.1, -0.35, 0.93], [-0.1, 0.92, 0.35], [0.35, 0.3, 0.3]); f.bow = bow;
}
const KL = new V(0.2, -0.75, 1), KR = new V(-0.2, -0.75, 1), P1 = new V();

// ---- The hole in the wall
/** Cuts a rectangle out of the triangles of one mesh. `to`: from the world into the frame of the hole, where x runs along the wall and z out of it */
function cut(o, to) {
  const g = o.geometry, A = g.attributes, I = g.index.array, M = to.clone().multiply(o.matrixWorld), names = Object.keys(A), more = Object.fromEntries(names.map((k) => [k, []])), keep = [], P = A.position, n0 = P.count; let n = n0; const q = [new V(), new V(), new V()];
  for (let i = 0; i < I.length; i += 3) {
    for (let j = 0; j < 3; j++) q[j].fromBufferAttribute(P, I[i + j]).applyMatrix4(M); const lo = (k) => Math.min(q[0][k], q[1][k], q[2][k]), hi = (k) => Math.max(q[0][k], q[1][k], q[2][k]); let left = null, out = [];
    if (lo('x') < HX && hi('x') > -HX && lo('y') < HY && hi('y') > -HY && lo('z') < 0.012 && hi('z') > -0.14) { left = [0, 1, 2].map((j) => ({ x: q[j].x, y: q[j].y, k: [+(j === 0), +(j === 1), +(j === 2)] })); for (const [ax, s, l] of [['x', 1, HX], ['x', -1, HX], ['y', 1, HY], ['y', -1, HY]]) { const inn = [], off = []; left.forEach((p, j) => { const r = left[(j + 1) % left.length], d = s * p[ax] - l, e = s * r[ax] - l; (d > 0 ? off : inn).push(p); if (d > 0 !== e > 0) { const u = d / (d - e), m = { x: p.x + (r.x - p.x) * u, y: p.y + (r.y - p.y) * u, k: p.k.map((c, z) => c + (r.k[z] - c) * u) }; off.push(m); inn.push(m); } }); if (off.length > 2) out.push(off); left = inn; if (left.length < 3) break; } }
    if (!left || left.length < 3) { keep.push(I[i], I[i + 1], I[i + 2]); continue; }
    for (const poly of out) { const first = n; for (const p of poly) { for (const k of names) { const t = A[k], z = t.itemSize; for (let c = 0; c < z; c++) { const x = t.array[I[i] * z + c] * p.k[0] + t.array[I[i + 1] * z + c] * p.k[1] + t.array[I[i + 2] * z + c] * p.k[2]; more[k].push(t.array instanceof Float32Array ? x : Math.round(x)); } } n++; } for (let j = 1; j < poly.length - 1; j++) keep.push(first, first + j, first + j + 1); }
  }
  if (keep.length === I.length && n === n0) return false; for (const k of names) { const t = A[k], z = t.itemSize, N = new t.array.constructor(n * z); N.set(t.array.subarray(0, n0 * z)); N.set(more[k], n0 * z); g.setAttribute(k, new THREE.BufferAttribute(N, z, t.normalized)); } g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(keep) : new Uint32Array(keep), 1)); return true;
}
/** Sheet metal: what little light of the room gets in, dust on the floor with the two tracks it has left when it came, and the light of its lamps once it runs */
const sheet = (U) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vP, vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `varying vec3 vP, vN; uniform vec4 uEye; uniform float uWay;
  float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
  void main(){ vec2 q = abs(vN.x) > .5 ? vP.zy : vP.xz; float d = max(0., -vP.z), big = ns(q*9.), fine = ns(q*70.), up = step(.5, vN.y), end = step(.5, vN.z); vec3 c = vec3(.40, .41, .41)*(.80 + .22*big + .14*fine); float seam = smoothstep(.004, .0, abs(d - .42)) + smoothstep(.004, 0., abs(d - .86)); c *= 1. - .5*min(seam, 1.);
    float dust = up*clamp(.55 + .6*big + .3*fine, 0., 1.), lane = smoothstep(.026, .020, abs(abs(vP.x) - .1))*step(${(-INSIDE - 0.2).toFixed(3)}, d + .2); dust *= 1. - .75*lane*(.6 + .4*step(.45, fract(d*69.))); dust *= 1. - .6*smoothstep(.09, .08, abs(vP.x))*(1. - uWay)*0.; c = mix(c, vec3(.30, .27, .23)*(.8 + .4*fine), dust*.85);
    float corner = min(smoothstep(0., .07, ${HX.toFixed(3)} - abs(vP.x)) + (1. - step(abs(vN.x), .5)), 1.)*min(smoothstep(0., .07, ${HY.toFixed(3)} - abs(vP.y)) + step(.5, abs(vN.y)), 1.), room = exp(-d*3.4)*.62*(.45 + .55*corner); vec3 l = uEye.xyz - vP; float r = length(l), beam = uEye.w*clamp(dot(vN, l/r)*.8 + .2, 0., 1.)*.030/(.012 + r*r); 
    gl_FragColor = vec4(c*(vec3(.96, .98, 1.)*room + vec3(1., .80, .55)*beam)*(1. - .85*end), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });

export class Lint extends Scene {
  constructor(level) {
    super(level, 'lint'); const G = this.game; this.jar = true; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.age = 0; this.fall = this.n > 2 ? 1 : 0; this.fv = 0; this.tapped = 1; this.flap = 0; this.crew = level.crew; this.U = { uEye: { value: new THREE.Vector4(0, 0.03, -0.2, 0) }, uWay: { value: 0 } }; this.glow = new Glow(level.scene, GOLD, { r: 0.30, k: 0.7, front: 0.2 }); this.glow2 = new Glow(level.scene, GOLD, { r: 0.24, k: 0.6, front: 0.1 });
    /** For Scene: what she looks at in the vent, as if somebody sat there */
    this.box = { name: '', who: 'lint', floor: Y, word: 0, gaze: 0, eyes: at(-0.02, 0, 0.52), P: {}, f: { pos: at(-0.05), yaw: FACE } };
    level.log.add({ id: 'ship:lint', title: 'What rattles', from: 'Dario', act: 'lint', get about() { return G.noted('lint_open') ? 'There\u2019s a small machine behind the air vent, next to the empty airlock. Its battery is empty.' : 'The fan\u2019s quiet, but something\u2019s still rattling in the cargo hold.'; }, begun: () => this.n > 0, done: () => this.n > 6, offer: () => !!this.waits && !this.n, take: () => this.#begins(), next: () => (this.n ? this.#next() : 'Talk to Dario. He\u2019s at the workbench in the cargo hold'), marks: () => this.#marks() });
  }
  get has() { return this.n === 4 || (this.n === 5 && !this.put); }
  get unseen() { return this.game.camera.position.y > 9.4; }
  get near() { const q = this.cat.pos; return Math.abs(q.y - Y) < 3 && Math.hypot(q.x, q.z) > 3.6; }
  #mark(k, points, label, pos) { if (this.n >= k) return; this.n = k; this.game.note(NOTES[k - 1]); if (points) this.earn(points, label, pos); this.#calm(); if (k < 7) this.level.log.moved('ship:lint'); this.#lines(); }
  #calm() { const D = this.level.drift; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 45); }
  #lines() { const l = LINT.filter((q) => q[0] <= this.n).at(-1), S = this.crew.bench; if (!l || S.late === l[1]) return; S.late = l[1]; S.last = l[1].last ?? null; }

  // ---- everything in its place
  /** The level has just begun */
  async start() {
    const G = this.game; this.level.toys.push(new Magnet(this.level)); /* what she can do with it while the engines rest */ if (this.n > 5) { if (!G.pockets.has('robot')) G.pockets.add('robot'); this.#open(); this.#lines(); } if (this.n > 0 && this.n < 6) { await this.#prepare(); this.#lines(); } else if (this.n > 5) load().then(() => this.#batteries(null));
  }
  /** The machine in the wall, its two batteries, the hole and the cover */
  async #prepare() { if (this.asked) return this.asked; return (this.asked = (async () => { await load(); const R = (this.bot = new Robot(this.game)), B = R.body; this.#open(); B.dust = 1; B.jump({ cap: 0, high: -0.03, nod: 0.08, lamp: 0, fx: 0.20, fz: 0.12, lid: 0 }); R.group.visible = true; this.o = INSIDE; this.pitch = 0; this.#drives(0, 0); this.#batteries(B); const { renderer, camera } = this.game; renderer.compileAsync?.(this.level.scene, camera).catch?.(() => {}); this.ready = true; })()); }
  #open() {
    if (this.duct) return; const L = this.level, S = L.scene, to = new THREE.Matrix4().makeBasis(ALONG, UP, OUT).setPosition(VENT); const frame = to.clone(), back = frame.clone().invert(); S.updateMatrixWorld(true); S.traverse((o) => { if (o.name === 'room_hold' && o.isMesh && o.geometry?.index) cut(o, back); });
    const g = new THREE.BoxGeometry(HX * 2, HY * 2, 1.2).translate(0, 0, -0.6), I = g.index.array, side = []; for (let i = 0; i < I.length; i += 6) if (i !== 24) /* open to the room */ side.push(I[i], I[i + 2], I[i + 1], I[i + 3], I[i + 5], I[i + 4]); g.setIndex(side); const N = g.attributes.normal; for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; const D = (this.duct = new THREE.Mesh(g, sheet(this.U))); D.matrixAutoUpdate = false; D.matrix.copy(frame); D.userData.noWall = true; S.add(D);
    // A narrow frame of the same metal round the hole. The black plate behind the slats goes: from now on one looks through them
    const metal = new THREE.MeshStandardMaterial({ color: 0x8d908c, roughness: 0.55, metalness: 0.25 }), box = (x, y, z, X, Y_, Z, into) => { const k = new THREE.Mesh(new THREE.BoxGeometry(X, Y_, Z), metal); k.position.set(x, y, z); k.userData.noWall = true; into.add(k); }, rim = new THREE.Group(); rim.applyMatrix4(frame); S.add(rim); for (const s of [1, -1]) { box(s * (HX + 0.012), 0, 0.001, 0.03, HY * 2 + 0.054, 0.007, rim); box(0, s * (HY + 0.012), 0.001, HX * 2 - 0.006, 0.03, 0.007, rim); }
    const C = (this.cover = new THREE.Group()), vent = L.inquiry.vent, vg = vent.geometry, vi = vg.index.array, tint = vg.attributes.tint, open = []; for (let i = 0; i < vi.length; i += 3) if (tint.getX(vi[i]) > 0.12) open.push(vi[i], vi[i + 1], vi[i + 2]); vg.setIndex(open); C.position.copy(at(HINGE[0], 0, HINGE[1])); C.rotation.order = 'YXZ'; C.rotation.y = FACE; S.add(C); C.updateMatrixWorld(true); C.attach(vent);
    this.ramp = [0, 1, 2, 3, 4].map((i) => { const o = 0.05 + i * 0.061, p = at(o); return L.physics.addBox({ x: p.x, z: p.z, hx: 0.0305, hz: 0.27, yaw: Math.atan2(-OUT.z, OUT.x), bottom: Y, top: Y + ground(o), tag: 'nocam' }); }); for (const c of this.ramp) c.on = this.fall === 1; this.#falls(0);
  }
  /** The empty one and the charged one. A battery is somewhere: in the box on its back, in her mouth, in his hand, or on the bench */
  #batteries(B) {
    const S = this.crew.bench, h = S.home, on = (x, z) => new V(x, 0.92 + 0.0195, z).applyAxisAngle(UP, h.yaw).add(h.pos), n = this.n; this.spots = [on(-0.17, 0.60), on(-0.44, 0.56)]; const cell = B?.cell || battery(); this.old = { m: cell, at: 'box' }; this.new = { m: cell.clone(), at: 'bench' }; const led = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.0032), new THREE.MeshBasicMaterial({ color: 0x59ff8a })); led.position.set(0, 0.0133, 0.0302); this.new.m.add(led);
    this.level.scene.add(this.new.m); this.#lies(this.new, 1, 0); if (n > 4) this.#lies(this.old, 0, 0); if (n === 4) this.#mouth(this.old, 0); if (n === 5) this.#mouth(this.new, 0); if (n > 5) this.new.m.visible = false; // it is where it belongs
  }
  /** From where it is to somewhere else, in so many seconds */
  #to(o, where, parent, secs) { if (o.at === 'mouth' && where !== 'mouth' && this.cat.model.held === o.m) { this.level.scene.attach(o.m); this.cat.model.held = null; } parent.attach(o.m); o.at = where; o.p = o.m.position.clone(); o.q = o.m.quaternion.clone(); o.k = secs ? 0 : 1; o.secs = secs; }
  #lies(o, i, secs = 0.3) { this.#to(o, 'bench', this.level.scene, secs); o.pos = this.spots[i]; o.turn = this.crew.bench.home.yaw + (i ? PI - 0.25 : PI + 0.2); }
  #mouth(o, secs = 0.25) { const m = this.cat.model; if (m.held && m.held !== o.m) m.carry(null); this.#to(o, 'mouth', m.bones.head, secs); m.held = o.m; }
  #hand(o, secs = 0.3) { this.#to(o, 'hand', this.level.scene, secs); }
  #boxed(o, secs = 0.4) { this.#to(o, 'box', this.bot.body.b.body, secs); }
  /** Between the thumb and the fingers of his right hand */
  #fingers(o) { const f = this.crew.bench.f, i = f.S.b.R_Hand; return f.world(o.copy(PINCHED).applyQuaternion(q1.fromArray(f.G, i * 4).multiply(f.S.arm.R.palm)).add(w.fromArray(f.H, i * 3))); }
  #carried(dt) {
    for (const o of [this.old, this.new]) {
      if (!o) continue; const m = o.m; if (o.at === 'mouth') { const M = this.cat.model; if (M.held !== m) { M.held = m; M.bones.head.add(m); o.k = 1; } /* another cat has taken her place */ const h = M.bones.head; h.getWorldQuaternion(q1).invert(); q2.setFromAxisAngle(UP, this.cat.yaw); const fl = this.level.drift.floating ? 0 : 1; if (fl) q2.premultiply(q1); else q2.identity(); a.set(0, -0.0475, 0).applyQuaternion(q2).add(v.set(0, -0.014, 0.112)); }
      else if (o.at === 'hand') { this.#fingers(a).y -= 0.047; q2.setFromAxisAngle(UP, this.crew.bench.f.yaw); } else if (o.at === 'bench') { a.copy(o.pos); q2.setFromAxisAngle(UP, o.turn); a.y += (1 - this.level.drift.weight) * 0.06; } else { a.set(0, 0.083, -0.0545); q2.identity(); }
      if (o.k < 1) { o.k = Math.min(1, o.k + dt / o.secs); const u = o.k * o.k * (3 - 2 * o.k); m.position.lerpVectors(o.p, a, u); if (o.at === 'box') m.position.y += Math.sin(u * PI) * 0.05; m.quaternion.slerpQuaternions(o.q, q2, u); } else { m.position.copy(a); m.quaternion.copy(q2); }
    }
  }

  // ---- the page of the log
  get where() { return [, 'Dario, at the workbench in the cargo hold', 'The air vent in the wall, next to the empty airlock', 'The air vent in the wall, next to the empty airlock', 'Dario, at the workbench in the cargo hold', 'The air vent in the wall, next to the empty airlock', 'Dario, at the workbench in the cargo hold'][this.n]; }
  #next() {
    if (this.on) return this.soul === this.box ? 'Look into the vent' : `Listen to ${this.soul.name}`; if (this.level.drift.floating) return 'Wait until the engines are back on';
    return ['', 'Talk to Dario. He\u2019s at the workbench in the cargo hold', 'Go to the air vent in the wall, next to the empty airlock, and listen', 'There\u2019s a small machine behind the air vent, next to the empty airlock. Take the battery out of the box on its back', 'Show Dario the empty battery. He\u2019s at the workbench in the cargo hold', 'Put the charged battery into the box on the back of the small machine. It stands behind the air vent next to the empty airlock', 'Show Dario that it\u2019s running again. He\u2019s at the workbench in the cargo hold'][this.n];
  }
  #spot() { const S = this.crew.bench; return this.n === 6 && this.wake ? null : [2, 3, 5].includes(this.n) ? at(0.05, 0, 0.8) : v.copy(S.f.pos).setY(S.floor + 1.9).clone(); }
  #marks() { const q = this.on ? null : this.#spot(); if (!q) return []; const k = this.level.lead(q, this.where); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.4, label: k.label }]; }
  markers() { const q = this.n && this.n < 7 && !this.on ? this.#spot() : null; if (!q) return []; const k = this.level.lead(q, this.where); return k.label === this.level.beacon?.label ? [] : [k]; }

  // ---- what she can do
  target(p) {
    const L = this.level, n = this.n, S = this.crew.bench; if (!n || n > 6 || p.host || L.dinner.has || this.rest > 0 || L.drift.phase !== 'way' || this.wake || Math.abs(p.pos.y - Y) > 0.6 || (n < 6 && !this.ready)) return null;
    if (n === 1 || n === 4 || n === 6) { const d = Math.hypot(S.f.pos.x - p.pos.x, S.f.pos.z - p.pos.z); return d < 2.2 ? { pos: v.copy(S.f.pos).setY(Y + 0.7).clone(), label: n === 1 ? 'Sit down with Dario' : n === 4 ? 'Show Dario the battery' : 'Sit down with Dario', range: 2.4, weight: -2.5, act: () => this.#bench(p, n === 1 ? this.#asks(p) : n === 4 ? this.#shows(p) : this.#thanks(p)) } : null; }
    const d = Math.hypot(VENT.x - p.pos.x, VENT.z - p.pos.z); return d < 1.9 ? { pos: VENT, label: n === 2 && !this.dropped ? 'Listen at the air vent' : n < 4 ? 'Look into the air vent' : this.put ? 'Press the lid down' : 'Put the battery into its box', range: 2.1, weight: -3, act: () => this.#vent(p, n === 5 ? this.#puts(p) : this.#looks(p)) } : null;
  }
  #vent(p, tale) { this.exit = 'Step back'; this.box.floor = Y; this.begin(p, this.box, tale, { seat: SEAT, by: BY, watch: [at(1.35, -0.95), at(1.75, -0.25)], shot: FAR }); }
  /** He stands with his back to her at first, so everything is measured from his place at the bench */
  #bench(p, tale) { const S = this.crew.bench, h = S.home, on = (x, z) => new V(x, 0, z).applyAxisAngle(UP, h.yaw).add(h.pos).setY(Y); this.exit = 'Get up'; this.begin(p, S, tale, { seat: on(0.25, -1.12), by: [on(1.2, -1.2), on(-1.0, -0.9)], watch: [on(-0.55, -0.88), on(0.3, -2.1)], shot: { yaw: h.yaw + PI - 0.95, pitch: 0.13, dist: 3.3, at: on(0.05, -0.45).setY(Y + 0.85) } }); S.turns = 60; }
  *#faces(p) { const s = this.soul, f = s.f; s.turns = 60; yield () => !s.spin || Math.abs(wrapAngle(Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z) - f.yaw)) < 0.25; }

  *#asks(p) {
    yield* this.walk(p); yield* this.#faces(p); let go = false; yield this.say([...(this.told ? SAY.back : SAY.one), { ask: SAY.ask, answers: [{ label: 'Help him', then: () => { go = true; this.#mark(2); this.level.log.follow('ship:lint'); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }]); this.told = true; if (go) { this.idle = true; yield wait(0.2); }
  }
  /** She listens, pulls at the flap, and takes the battery out */
  *#looks(p) {
    const B = this.bot.body; yield* this.walk(p); if (this.n < 3) { if (!this.dropped) { yield wait(1.4); yield this.choose('Pull the vent open'); p.swat(); yield wait(0.12); this.#drop(); } yield () => this.fall === 1; yield wait(0.35); this.#mark(3, 3, 'A small machine', at(0, 0, 0.6)); this.game.hud.hint('A small machine, full of dust. It doesn\u2019t move, and its lamps are dark', 6); yield wait(2.2); } else yield wait(0.5);
    yield this.choose('Take out the battery'); this.game.hud.hush(); yield* this.#in(p); p.swat(); this.lid = 1; this.level.sound.tap(); yield wait(0.7); this.eyes = null; this.#mouth(this.old, 0.45); this.game.audio.rustle?.(0.08); yield wait(0.7); this.#mark(4, 0); this.level.log.follow('ship:lint'); yield* this.#back(p); this.game.hud.hint('An empty battery, and Dario may know what it\u2019s from', 5); this.idle = true; yield wait(1.2);
  }
  /** Up on the cover, so that her head is in the opening */
  *#in(p) {
    this.look(CLOSE); const B = this.box, up = [at(0.80, -0.05), at(0.33, 0)]; this.sits = false; this.eyes = at(-0.12, 0, 0.47); for (const [i, q] of up.entries()) yield (dt) => { const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz), o = clamp(1 - d / 0.45); if (i) B.floor = Y + 0.10 * o; if (d < (i ? 0.02 : 0.12)) return true; p.yaw = dampAngle(p.yaw, i ? FACE + PI : Math.atan2(dx, dz), 7, dt); const m = Math.min(d, (i ? 0.55 : 0.9) * dt); p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.hostSpeed = i ? 0.55 : 0.9; return false; };
    yield (dt) => { p.yaw = dampAngle(p.yaw, FACE + PI, 8, dt); return Math.abs(wrapAngle(FACE + PI - p.yaw)) < 0.03; };
  }
  *#back(p) { const q = at(0.86, -0.12); this.look(FAR); this.eyes = null; yield (dt) => { const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); this.box.floor = Y + 0.10 * clamp(1 - (0.53 - d) / 0.4); if (d < 0.04) return true; const m = Math.min(d, 0.5 * dt); p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.hostSpeed = 0.5; return false; }; this.box.floor = Y; }

  /** He looks at it, and gets the other one */
  *#shows(p) {
    const s = this.soul, f = s.f; yield* this.walk(p); yield* this.#faces(p); yield this.say(SAY.what); this.look({ dist: 2.8, at: v.copy(this.shot.look).setY(Y + 0.62).clone() }); s.kneels = true; yield () => s.knee > 0.95; const t = (s.takes = this.#lips(new V())); let k = 0; yield (dt) => { this.#lips(t); return (k += dt) > 0.8; };
    s.grip = s.studies = true; this.#hand(this.old); yield wait(0.35); s.takes = null; yield wait(0.7); yield this.say(SAY.old, () => { s.studies = this.tell.on?.i < 2; }); s.kneels = false; s.studies = false; this.look({ dist: 3.3, at: v.copy(this.shot.look).setY(Y + 0.85).clone() }); yield () => !(s.knee > 0);
    // Round to the bench: down with the empty one, and up with the other
    s.turns = 0; s.heeds = this.spots[0]; yield () => Math.abs(wrapAngle(s.home.yaw - f.yaw)) < 0.12; const over = (i, y) => this.spots[i].clone().setY(this.spots[i].y + y); s.reach = f.world(new V(-0.12, 1.12, 0.42)); const go = (q, secs) => { let u = 0; return (dt) => { s.reach.lerp(q, 1 - Math.exp(-5 * dt)); return (u += dt) > secs; }; }; yield go(over(0, 0.055), 0.9); this.#lies(this.old, 0, 0.12); this.level.sound.tap(); s.heeds = this.spots[1]; yield go(over(1, 0.16), 0.5); yield go(over(1, 0.055), 0.6); this.#hand(this.new, 0.15); yield go(over(1, 0.25), 0.4); s.reach = null; s.heeds = null; s.turns = 60; yield () => !s.spin || Math.abs(wrapAngle(Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z) - f.yaw)) < 0.25; yield wait(0.2);
    yield this.say(SAY.new); this.look({ dist: 2.8, at: v.copy(this.shot.look).setY(Y + 0.62).clone() }); s.kneels = true; yield () => s.knee > 0.95; s.takes = this.#lips(new V()).setY(p.pos.y + 0.42); yield wait(0.8); this.#mouth(this.new, 0.3); this.game.audio.trill(); yield wait(0.35); s.takes = null; s.grip = false; this.#mark(5, 4, 'The second battery', w.copy(f.pos).setY(Y + 0.8)); this.level.log.follow('ship:lint'); s.kneels = false; this.idle = true; yield () => !(s.knee > 0);
  }
  /** Where the loop of the battery is, in her mouth */
  #lips(o) { const h = this.cat.model.bones.head; h.updateWorldMatrix(true, false); return h.localToWorld(o.set(0, -0.016, 0.118)); }

  /** The battery goes in, and one press with her paw */
  *#puts(p) {
    yield* this.walk(p); yield wait(0.2); if (!this.put) { yield* this.#in(p); this.lid = 1; yield wait(0.4); this.put = true; this.#boxed(this.new); yield wait(0.55); this.level.sound.tap(); this.lid = 0; yield wait(0.4); } else yield* this.#in(p);
    yield this.choose('Press the lid down'); p.swat(); yield wait(0.12); const A = this.game.audio; A.tone({ f: 1900, f1: 1500, t: 0.03, g: 0.12, type: 'square' }); A.tone({ f: 420, f1: 300, t: 0.07, g: 0.12, type: 'triangle' }); this.wake = this.#wakes(); this.#mark(6, 0); yield wait(0.5); yield* this.#back(p); this.sits = false; yield* this.walk(p); this.eyes = this.gaze = new V().copy(this.box.eyes); yield () => !this.wake; this.eyes = null; this.idle = true; yield wait(1.5);
  }

  /** It wakes up. This goes on by itself, whether she stays and watches or not */
  *#wakes() {
    const R = this.bot, B = R.body, A = this.game.audio, G = this.game, say = (k, g = 0.8) => tones(A, k, this.near ? g : 0); this.live = true; this.alive = { lamp: 0 }; const M = this.alive;
    yield wait(1.0); for (const [l, t] of [[0.25, 0.07], [0, 0.16], [0.4, 0.09], [0, 0.32], [0.55, 0.6]]) { M.lamp = l; if (l) A.tone({ f: 110, t: 0.05, g: 0.05, type: 'sawtooth' }); yield wait(t); } say('low', 0.7); yield wait(0.7); B.set({ cap: 0.35 }); yield wait(0.6); B.set({ cap: 0.12 }); yield wait(0.35); B.set({ cap: 1, high: 0.028, nod: 0, fx: 0.02, fz: 0.03, wide: 1 }); M.lamp = 0.9; yield wait(0.9);
    // Off with the dust of three years
    let t = 0; yield (dt) => { t += dt; this.shake = Math.sin(t * 46) * 0.035 * smooth(0, 0.15, t) * smooth(0.9, 0.6, t); B.dust = Math.min(B.dust, 1 - 0.80 * smooth(0.1, 0.9, t)); if (Math.random() < dt * 40) this.#puff(at(-0.12 + Math.random() * 0.12, (Math.random() - 0.5) * 0.25, SILL + 0.14)); if ((this.buzz = (this.buzz || 0) - dt) < 0) { this.buzz = 0.09; if (this.near) A.hiss({ f0: 1300, t: 0.06, g: 0.05 }); } return t > 0.95; }; this.shake = 0; B.set({ wide: 0.6 }); yield wait(0.5);
    // It turns its head all the way round, and there she is
    M.look = true; say('ask'); yield wait(1.5); B.blink = 0.22; yield wait(0.42); B.blink = 0.22; yield wait(0.6); say('hello'); M.lamp = 1.1; yield wait(0.9);
    // Backwards down the cover
    let v_ = 0, stop = 0, shown = false; yield (dt) => { const c = this.cat.pos, d = Math.hypot(c.x - R.pos.x, c.z - R.pos.z), room = Math.min(...[0.3, 0.5, 0.7].map((o) => { const q = at(o + 0.05, 0, 0, a); return Math.hypot(c.x - q.x, c.z - q.z); })); const free = this.o > 0.5 || room > 0.42 || d > 3; stop = free ? 0 : stop + dt; if (stop > 2.5) { stop = 0; say('ask', 0.5); } v_ = damp(v_, free ? 0.34 : 0, 5, dt); this.o += v_ * dt; this.#drives(dt, -v_); if (this.on && this.o > 0.08 && !shown) { shown = true; this.look(FLOOR); } return this.o > 0.74; };
    yield (dt) => { v_ = damp(v_, 0, 8, dt); this.o += v_ * dt; this.#drives(dt, -v_); return v_ < 0.02; }; this.out = true; R.pos.copy(R.group.position); R.yaw = R.group.rotation.y;
    // And over to her
    M.look = true; t = 0; yield (dt) => { t += dt; const c = this.cat.pos, d = Math.hypot(c.x - R.pos.x, c.z - R.pos.z), to = Math.atan2(c.x - R.pos.x, c.z - R.pos.z), e = Math.abs(wrapAngle(to - R.yaw)); let s = 0; if (e > 0.15) R.yaw = dampAngle(R.yaw, to, 3.2, dt); else if (d > 0.62 && d < 5) { s = clamp((d - 0.55) * 1.4, 0.15, 0.5); R.walk(c, s, dt); } R.put(dt, R.yaw, { pose: 'stand', look: this.#eye(), mood: { lamp: 1, high: 0.012 } }); return (e < 0.16 && (d < 0.63 || d > 5)) || t > 6; };
    t = 0; yield (dt) => { t += dt; const k = smooth(0, 0.3, t) * smooth(1.9, 1.5, t); R.put(dt, R.yaw, { pose: 'stand', sweep: -26 * k, look: a.set(R.pos.x + Math.sin(R.yaw) * 0.42, R.pos.y, R.pos.z + Math.cos(R.yaw) * 0.42), mood: { high: -0.012, cap: 0.86 } }); if (k > 0.5 && Math.random() < dt * 9) this.#puff(b.set(R.pos.x + Math.sin(R.yaw) * 0.22, Y + 0.02, R.pos.z + Math.cos(R.yaw) * 0.22), 0.5); return t > 1.9; }; say('glad'); this.earn(8, 'It runs again', R.pos.clone().setY(Y + 0.4)); t = 0;
    yield (dt) => { t += dt; R.put(dt, R.yaw, { pose: t < 0.36 ? 'hop' : 'stand', up: Math.sin(clamp(t / 0.36) * PI) * 0.09, look: this.#eye(), mood: { high: 0.03, cap: 1.08, fx: -0.05, fz: 0.05, tilt: Math.sin(t * 9) * 0.12 * smooth(1.2, 0.8, t), wide: 1, lamp: 1.3 } }); return t > 1.3; };
    B.dust = 0.16; G.robot = R; R.follow(R.pos, R.yaw); R.lap = true; /* and as soon as there's room, once round her */ G.keep('robot'); this.bot = null; this.level.log.moved('ship:lint');
  }
  #eye() { const c = this.cat.pos; return b.set(c.x, c.y + 0.36, c.z); }
  /** Gray fluff in the air */
  #puff(q, k = 1) { const r = () => Math.random() - 0.5; this.game.particles.emit({ x: q.x, y: q.y, z: q.z, vx: OUT.x * 0.25 * k + r() * 0.3, vy: 0.1 + Math.random() * 0.2, vz: OUT.z * 0.25 * k + r() * 0.3, g: -0.1, drag: 1.8, life: 1.2 + Math.random(), size: 0.05, grow: 0.09, r: 0.55, gr: 0.51, b: 0.46, a: 0.13 }); }
  /** Where it stands on its way out: on the metal, on the slope or on the floor, and nowhere through it */
  #drives(dt, s) {
    const R = this.bot, B = R.body, g = R.group, o = this.o, c = Math.cos(this.pitch), hr = ground(o + 0.112 * c), hf = ground(o - 0.078 * c), to = -Math.atan2(hf - hr, 0.19); this.pitch = dt ? damp(this.pitch, to, 9, dt) : to; const k = Math.sin(-this.pitch); let y = -1; for (let z = -0.126; z <= 0.08; z += 0.0103) y = Math.max(y, ground(o - z * Math.cos(this.pitch)) - z * k); this.py = dt ? Math.max(y, damp(this.py ?? y, y, 18, dt)) : y; at(o, 0, this.py, g.position); g.rotation.set(this.pitch, FACE + PI + (this.shake || 0), 0); this.speed = s;
  }

  /** The machine is back, and he sees it */
  *#thanks(p) {
    const s = this.soul, R = this.game.robot, here = R?.on && R.group.visible && R.pos.distanceTo(p.pos) < 5; yield* this.walk(p); yield* this.#faces(p); if (here) {
      s.heeds = R.group.position; yield this.say(SAY.thanks.slice(0, 1)); const M = this.#meets(p, R); this.look({ yaw: s.home.yaw + PI - 1.05, pitch: 0.2, dist: 3.3, at: this.#beside(0.12, -0.55).setY(Y + 0.27) }); this.eyes = this.#beside(0.40, -0.56).setY(Y + 0.2); s.kneels = true; yield () => M.at > 1 && s.knee > 0.95; yield this.say(SAY.thanks.slice(1)); s.takes = R.group.localToWorld(new V(0, 0.15, 0.02)); yield wait(0.5); R.say('hello'); M.glad = 0; yield wait(1.6); s.takes = null; yield wait(0.4);
      yield this.say(SAY.more, (t) => { M.to = t === SAY.more[1] ? p.pos : s.f.pos; if (t === SAY.more[2]) this.#over(); }); this.eyes = null; s.kneels = false; s.heeds = null; yield wait(1);
    } else yield this.say([...SAY.home, SAY.more[0], SAY.more[2]], (t) => { if (t === SAY.more[2]) this.#over(); }); this.idle = true;
  }
  /** Beside the bench: x along it, z out of it */
  #beside(x, z) { const h = this.crew.bench.home; return new V(x, 0, z).applyAxisAngle(UP, h.yaw).add(h.pos).setY(Y); }
  /** It drives up to him, between the two, and then looks at whoever is spoken of */
  #meets(p, R) {
    const way = [this.#beside(0.95, -1.35), this.#beside(0.40, -0.56)], M = { at: 0, to: this.soul.f.pos, glad: 9 }, how = { speed: 0, look: new V(), mood: null }, flat = (q) => Math.hypot(q.x - R.pos.x, q.z - R.pos.z); let lost = 0;
    R.send((dt) => {
      if (!this.on) return null; const q = way[M.at], c = M.to === p.pos, e = c ? p.pos : this.soul.f.pos; how.look.set(e.x, e.y + (c ? 0.38 : 0.85), e.z); how.up = 0; how.pose = 'stand'; if (q) { const d = flat(q); if (d < (M.at ? 0.05 : 0.25) || lost > 0.8) { M.at++; lost = 0; } else { how.speed = clamp(d * 2, 0.25, 0.9); lost = R.walk(q, how.speed, dt) ? 0 : lost + dt; } return how; }
      how.speed = 0; R.yaw = dampAngle(R.yaw, Math.atan2(e.x - R.pos.x, e.z - R.pos.z), 3, dt); M.glad += dt; const u = clamp(M.glad / 0.36); if (u < 1) { how.pose = 'hop'; how.up = Math.sin(u * PI) * 0.06; } how.mood = M.glad < 1.4 ? { high: 0.03, cap: 1.08, fx: -0.05, fz: 0.05, tilt: Math.sin(M.glad * 9) * 0.12 * smooth(1.4, 0.9, M.glad), wide: 1, lamp: 1.3 } : { high: 0.02, cap: 1.02, wide: 0.8 }; return how;
    }); return M;
  }
  #over() { if (this.n > 6) return; this.#mark(7, 5, 'Nothing rattles anymore', w.copy(this.crew.bench.f.pos).setY(Y + 0.9)); this.level.log.ended('ship:lint'); }
  /** She has stepped back or got up: what was half done is as it was before */
  left() {
    const s = this.crew.bench; s.kneels = s.grip = s.studies = false; s.takes = s.reach = s.heeds = null; s.turns = Math.min(s.turns || 0, 1.5); this.box.floor = Y; if (this.n < 4 && this.fall === 1) this.lid = 0;
    if (this.n === 4 && this.old.at !== 'mouth') { this.#mouth(this.old, 0); this.#lies(this.new, 1, 0); }
  }

  // ---- the cover, the lid that taps, and who calls
  #drop() { this.fv = 0.8; this.dropped = true; this.game.audio.creak?.(); }
  #falls(dt) {
    if (this.dropped && this.fall < 1) { this.fv += 13 * dt * (0.25 + this.fall); this.fall += this.fv * dt; if (this.fall >= 1) { if (this.fv > 0.7) { this.fall = 0.999; this.fv *= -0.22; this.#clang(0.5); } else { this.fall = 1; this.fv = 0; } if (!this.dusty) { this.dusty = true; this.#clang(1); for (let i = 0; i < 16; i++) this.#puff(at(0.05 + Math.random() * 0.1, (Math.random() - 0.5) * 0.4, SILL + Math.random() * 0.25), 1.6); } for (const c of this.ramp) c.on = true; } }
    if (this.cover) this.cover.rotation.x = clamp(this.fall) * FALL;
  }
  #clang(k) { const A = this.game.audio; for (const [f, t, g] of [[310, 0.35, 0.10], [742, 0.25, 0.05], [1290, 0.16, 0.03]]) A.tone({ f, f1: f * 0.99, t, g: g * k, wet: 0.6, type: 'triangle', a: 0.002 }); A.hiss({ f0: 900, f1: 400, t: 0.12, g: 0.16 * k }); }
  /** The lid of the box taps in the draft. One hears where it comes from: the nearer, the louder */
  #taps(dt) {
    const p = this.cat.pos, on = this.n > 0 && this.n < 4 && !(this.lid > 0) && this.near && this.game.state === 'play'; if (on) this.game.audio.hark(smooth(17, 26, VENT.distanceTo(p))); this.flap = Math.max(0, this.flap - dt * 7); if (on && (this.tapped -= dt) < 0) { this.run = (this.run || 0) + 1; this.tapped = this.run % 5 ? 0.11 + Math.random() * 0.16 : 0.9 + Math.random() * 1.6; this.flap = 0.5 + Math.random() * 0.5; const g = 0.06 * smooth(13, 1, VENT.distanceTo(p)) + 0.004, A = this.game.audio, k = 0.95 + Math.random() * 0.1; A.from(VENT, () => { A.tone({ f: 640 * k, f1: 520 * k, t: 0.035, g, type: 'triangle', a: 0.002, wet: 0.5 }); A.hiss({ f0: 2100, f1: 1400, t: 0.03, g: g * 0.8 }); }); }
  }
  /** It is quiet enough in the hold now to hear it. From then on he has something to tell her, and it is in the list of what she could take on */
  get may() { const L = this.level; return !this.n && this.waits && !this.cat.host && !L.inquiry.on && this.crew.bench.role === watches; }
  invite(s, p) { const L = this.level; if (s !== this.crew.bench || !this.may || L.dinner.has || L.drift.phase !== 'way' || Math.abs(p.pos.y - Y) > 0.6) return false; this.#begins(); this.#bench(p, this.#asks(p)); return true; }
  #begins() { const L = this.level; this.n = 1; this.game.note('lint_call'); this.#lines(); L.activities.push(CARD()); L.log.all = null; L.log.began('ship:lint'); L.log.follow('ship:lint'); }
  update(dt) {
    super.update(dt); const L = this.level, G = this.game, C = this.crew, S = C.bench, D = L.drift, n = this.n, I = L.inquiry, play = G.state === 'play';
    if (!n) { if (I.n < 7 || G.pockets.has('robot')) return; this.#prepare(); if (play && this.ready && !I.on && S.role === watches && (this.age += dt) > 14 && !this.waits) { this.waits = true; if (!G.hud.open) G.hud.quest('Something new to take on', 'What rattles'); } return; }
    if (S.role === watches && n < 7) S.role = tends; if (!this.duct) return; this.#falls(dt); this.#taps(dt); const wake = this.wake; if (wake && play && (!this.step || this.step(dt))) { const k = wake.next(); if (k.done) this.wake = this.step = null; else this.step = k.value; }
    const R = this.bot; if (R) {
      R.group.visible = this.near || this.on; if (R.group.visible && !this.out) { const M = this.alive; R.body.U.uWall.value.set(OUT.x, OUT.y, OUT.z, -VENT.dot(OUT)); R.body.set({ lid: this.lid > 0 ? 1 : this.flap * 0.10, ...(M && { lamp: M.lamp }) }); R.body.update(dt, { v: this.speed || 0, aim: M?.look ? this.#eye() : null, turns: 3.05, far: G.camera.position.distanceTo(R.group.position) }); this.speed = 0; } if (this.out) R.body.U.uWall.value.set(0, 0, 0, 1);
      const E = this.U.uEye.value, h = R.body.b.head; if (R.body.now.lamp > 0.02 && !this.out) { h.updateWorldMatrix(true, false); h.localToWorld(v.set(0, 0, 0.09)); v.sub(VENT); E.set(v.dot(ALONG), v.y, v.dot(OUT), R.body.now.lamp); } else E.w = 0;
    } this.#carried(dt);
    const alone = !this.on && !this.cat.host; this.glow.at(VENT, (n === 2 || n === 3 || n === 5) && alone && this.near, dt); this.glow2.at(this.new?.m.position || VENT, false, dt);
  }
}
const FAR = { yaw: FACE + 0.1, pitch: 0.26, dist: 1.85, at: at(0.1, -0.12, 0.38) }, CLOSE = { yaw: FACE - 0.6, pitch: 0.34, dist: 1.75, at: at(0.06, 0, 0.44) }, FLOOR = { yaw: FACE - 0.5, pitch: 0.30, dist: 2.2, at: at(0.55, -0.25, 0.33) };
/** In the list of what there is to do, as soon as he has called */
export const CARD = () => ({ id: 'lint', name: 'What rattles', hint: 'Dario\u2019s at the workbench in the cargo hold', cap: 20, got: 0 });
