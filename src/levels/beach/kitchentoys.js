import * as THREE from 'three';
import { makeHen } from '../../entities/animals.js';
import { clamp, damp, dampAngle, lerp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { softDot } from '../../world/textures.js';
import { Toy } from '../toy.js';
import { give } from './hometoys.js';
import { clump, put, stuff } from './sewtoys.js';
import * as kitchen from './town/open/kitchen.js';

// What there is to do in the house north of the airport, see town/open/kitchen.js: a telephone that rings, a tap that drips, and a hen that has come in and has to be shown the way out.
// Places are in the frame of the house: x to the right seen from the road, z toward the road, y from the floor. What moves hangs in the group of the room, which counts y from the yard: F higher.

const V = THREE.Vector3, HALF = Math.PI / 2, F = 0.25, FAR = 34, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + Math.random() * (b - a), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- the telephone

/** One call. Whoever it is does not know that only a cat is there. */
const CALL = ['Hello? It’s me.', 'I’m coming on the plane this afternoon. Can you meet me at the airport?', 'Hello? Is anybody there?', 'I’ll call again tonight, bye.'];
const RING = 3.4, RINGS = 7, PAUSE = 15, REST = [0, 0.126, -0.028], OFF = [-0.23, 0.026, 0.02], CORD = 150, TURNS = 19;
class Telephone extends Toy {
  constructor(level, H) { super(level, 'ajar'); this.H = H; const { x, y, z } = kitchen.PHONE; this.at = [x - 0.19, y, z]; this.pos = H.world(this.at[0], y + 0.1, z); this.state = 'wait'; this.t = 0; this.k = 0; H.inside.then(() => this.#make()); }
  #make() {
    const { H } = this, [x, y, z] = this.at, k = H.inside.bright(x, F + y + 0.1, z - 0.1, 0, 0.6, -0.8), g = (this.g = new THREE.Group()), red = 0xa8281f, dark = 0x1d1b1a, white = 0xf1ecdd, look = stuff(H, k, 0xffffff, { vertexColors: true, roughness: 0.28 }), box = (...a) => new THREE.BoxGeometry(...a), round = (r, h, n = 24) => new THREE.CylinderGeometry(r, r, h, n);
    // The body is a wedge, the dial lies on its slope: a white plate, a red disk with ten holes, a pale middle
    const s = new THREE.Shape(); [[-0.1, 0], [0.105, 0], [0.105, 0.026], [0.022, 0.084], [-0.075, 0.084], [-0.1, 0.05]].forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b)); const tilt = Math.atan2(0.058, 0.083), l = [[new THREE.ExtrudeGeometry(s, { depth: 0.186, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }).translate(0, 0, -0.093).rotateY(-HALF), red]], dial = (r, o) => [Math.sin(o) * r, Math.cos(o) * r], on = (g, hex, u, v, up) => l.push([g, hex, u, 0.056 + Math.cos(tilt) * up + Math.sin(tilt) * v, 0.0635 + Math.sin(tilt) * up - Math.cos(tilt) * v, tilt]); on(round(0.05, 0.006), white, 0, 0, 0.007); on(round(0.046, 0.005), red, 0, 0, 0.0115); on(round(0.019, 0.004), white, 0, 0, 0.0145); for (let i = 0; i < 10; i++) { const [u, v] = dial(0.034, 0.7 + i * 0.52); on(round(0.0074, 0.002, 12), white, u, v, 0.0138); } on(box(0.004, 0.006, 0.016), 0xb4b8b8, ...dial(0.042, 0.35), 0.016);
    for (const e of [-1, 1]) for (const f of [-1, 1]) l.push([box(0.024, 0.026, 0.012), red, e * 0.056, 0.096, -0.028 + f * 0.024], [round(0.009, 0.008, 12), dark, e * 0.075, -0.001, f * 0.075]); for (const e of [-1, 1]) l.push([round(0.006, 0.016, 10), white, e * 0.056, 0.09, -0.028]); g.add(new THREE.Mesh(clump(l), look));
    // The receiver: a bent handle with a shell at each end
    { const c = new THREE.CatmullRomCurve3([[-0.09, 0.0, 0], [-0.06, 0.022, 0], [0, 0.03, 0], [0.06, 0.022, 0], [0.09, 0.0, 0]].map((p) => new V(...p))), q = [[new THREE.TubeGeometry(c, 24, 0.0125, 12), red]]; for (const e of [-1, 1]) q.push([new THREE.CylinderGeometry(0.016, 0.03, 0.03, 24), red, e * 0.088, -0.006, 0, 0, 0, e * 0.12], [round(0.0275, 0.004), dark, e * 0.09, -0.022, 0, 0, 0, e * 0.12]); this.ear = new THREE.Mesh(clump(q), look); this.ear.rotation.order = 'YXZ'; g.add(this.ear); }
    { const geo = new THREE.BufferGeometry(), ix = []; for (const a of ['position', 'normal']) geo.setAttribute(a, new THREE.BufferAttribute(new Float32Array(CORD * 12), 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < CORD - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4); ix.push(a, b, a + 4, b, b + 4, a + 4); } geo.setIndex(ix); this.cord = new THREE.Mesh(geo, stuff(H, k, red, { roughness: 0.45 })); this.cord.frustumCulled = false; g.add(this.cord); }
    g.position.set(x, F + y, z); g.rotation.y = Math.PI; put(H, g); this.#pose(0);
  }
  /** Where the receiver is: 0 on its hook, 1 beside the telephone on the table. The cord hangs from its left end. */
  #pose(k, shake = 0) {
    const e = this.ear, s = Math.sin(k * Math.PI); this.k = k; e.position.set(lerp(REST[0], OFF[0], k), lerp(REST[1], OFF[1], k) + s * 0.09, lerp(REST[2], OFF[2], k)); e.rotation.set(smooth(0.1, 0.9, k) * Math.PI * 0.94, k * 1.25, shake * 0.05); e.position.y += Math.abs(shake) * 0.003; e.updateMatrix();
    const a = tmp.set(-0.1, 0.018, -0.045), b = tmp2.set(-0.112, 0.0, 0).applyMatrix4(e.matrix), m = new V((a.x + b.x) / 2 - 0.05, 0.012, (a.z + b.z) / 2 - 0.05), P = this.cord.geometry.attributes.position, N = this.cord.geometry.attributes.normal, r = 0.0068, w = 0.0023, at = (t, o) => { const q = 1 - t, i = t * TURNS * TAU; o.set(q * q * a.x + 2 * q * t * m.x + t * t * b.x + Math.cos(i) * r, q * q * a.y + 2 * q * t * m.y + t * t * b.y + r + Math.sin(i) * r, q * q * a.z + 2 * q * t * m.z + t * t * b.z + Math.sin(i + 1) * r * 0.7); return o; }, p = new V(), n = new V(), u = new V(), v = new V(), up = new V(0.3, 1, 0.2).normalize();
    for (let i = 0; i < CORD; i++) { const t = i / (CORD - 1); at(t, p); at(Math.min(1, t + 0.002), n).sub(at(Math.max(0, t - 0.002), u)).normalize(); u.crossVectors(n, up).normalize(); v.crossVectors(n, u); for (let j = 0; j < 4; j++) { const c = Math.cos(j * HALF), d = Math.sin(j * HALF), x = u.x * c + v.x * d, y = u.y * c + v.y * d, z = u.z * c + v.z * d; P.setXYZ(i * 4 + j, p.x + x * w, p.y + y * w, p.z + z * w); N.setXYZ(i * 4 + j, x, y, z); } } P.needsUpdate = N.needsUpdate = true;
  }
  #loud() { const p = this.cat; return clamp(1.15 - flat(p.pos, this.pos) / 14) * (this.H.indoors(p.pos) > 0.3 ? 1 : 0.4); }
  /** Two small bells and a clapper between them. */
  #bell(secs, g = 1) { const A = this.game.audio, c = A.ctx, k = this.#loud() * g; if (!c || k < 0.02) return; const b = (this.bus = c.createGain()); b.gain.value = k; b.connect(A.master); for (let i = 0; i * 0.052 < secs; i++) { const f = i % 2 ? 1420 : 1190; A.tone({ f, t: 0.16, g: 0.05, type: 'triangle', a: 0.002, delay: i * 0.052, bus: b }); A.tone({ f: f * 2.72, t: 0.07, g: 0.014, a: 0.002, delay: i * 0.052, bus: b }); } setTimeout(() => b.disconnect(), (secs + 0.6) * 1000); }
  #still() { if (this.bus) { this.bus.gain.setTargetAtTime(0, this.game.audio.ctx.currentTime, 0.02); this.bus = null; } }
  #click(f = 900) { const A = this.game.audio; A.tone({ f, f1: f * 0.5, t: 0.035, g: 0.13, type: 'triangle' }); A.hiss({ f0: 1700, f1: 900, t: 0.05, g: 0.07 }); }
  markers() { return this.g && this.state !== 'done' ? [{ pos: this.pos, label: 'A telephone' }] : []; }
  target(p) {
    if (p.host || !this.g || this.wait || flat(p.pos, this.pos) > 1.3 || Math.abs(p.pos.y - this.pos.y) > 0.85) return null; const label = this.state === 'ring' ? 'Answer the telephone' : this.state === 'tone' ? 'Put the receiver back' : null;
    return label && { pos: this.pos, label, range: 1.7, weight: -0.25, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.wait = 0.12; } };
  }
  /** What the voice says comes out of a very small loudspeaker. */
  #say(text) { const G = this.game, A = G.audio, t = Math.max(1.5, A.murmur(text, 168, true) || 0), b = A.speech; if (b && A.ctx) { b.disconnect(); const h = A.ctx.createBiquadFilter(), g = A.ctx.createGain(); h.type = 'bandpass'; h.frequency.value = 1500; h.Q.value = 0.8; g.gain.value = 1.5 * this.#loud(); b.connect(h).connect(g).connect(A.master); } G.hud.say('On the telephone', text, t + 1.6, { portrait: CAMEO }); this.said = true; return t + 1.1; }
  #hush() { if (this.said) { this.said = false; this.game.audio.hushSpeech(); this.game.hud.hush(); } }
  #reset() { this.#still(); this.#hush(); this.state = 'wait'; this.t = 0; this.wait = 0; this.#pose(0); }
  update(dt) {
    if (!this.g) return; const p = this.cat, d = flat(p.pos, this.H.mid), near = flat(p.pos, this.pos); if (d > FAR) { if (this.state !== 'wait') this.#reset(); return; } this.t += dt;
    if (this.wait && (this.wait -= dt) <= 0) { this.wait = 0; if (this.state === 'ring') { this.state = 'lift'; this.#still(); this.#click(); } else if (this.state === 'tone') { this.state = 'back'; } this.t = 0; }
    if (this.state === 'wait') { if (d > 9 || this.game.state !== 'play') this.t = 0; else if (this.t > 2.5) { this.state = 'ring'; this.t = 0; this.n = 0; } }
    // Seven rings, then whoever it is waits a little and tries again
    else if (this.state === 'ring') { const now = this.n < RINGS; if (now && this.t >= this.n * RING) { this.n++; this.#bell(1.3); } const u = this.t - (this.n - 1) * RING; this.#pose(0, u < 1.3 ? Math.sin(this.t * 95) : 0); if (this.t > RINGS * RING + PAUSE) { this.t = 0; this.n = 0; } }
    else if (this.state === 'lift') { this.game.audio.hark(0.1); this.#pose(smooth(0, 0.45, this.t)); if (this.t > 0.45 && !this.down) { this.down = true; this.#click(520); } if (this.t > 1.2) { this.down = false; this.state = 'talk'; this.t = 0; this.i = 0; this.next = 0; } }
    else if (this.state === 'talk') { this.game.audio.hark(0.1); if (near > 7.5 || (near > 2.5 && this.H.indoors(p.pos) < 0.2)) { this.#hush(); this.state = 'tone'; this.t = 0; this.b = 0; } else if (this.t >= this.next) { if (this.i < CALL.length) { this.next = this.t + this.#say(CALL[this.i++]); } else { this.said = false; this.#click(1300); this.state = 'tone'; this.t = 0; this.b = 0; } } }
    else if (this.state === 'tone') { if (this.t > 0.7 + this.b * 0.8 && this.b < 14) { this.b++; const k = this.#loud(); if (k > 0.02) this.game.audio.tone({ f: 440, t: 0.38, g: 0.035 * k, a: 0.012 }); } }
    else if (this.state === 'back') { this.#pose(1 - smooth(0, 0.4, this.t)); if (this.t > 0.42) { this.#pose(0); this.state = 'done'; this.#click(); this.#bell(0.06, 1.3); this.game.hud.hush(); give(this, this.got ? 0 : 4, 'The call is over', this.pos); this.got = true; this.game.audio.gain(3); this.game.particles.sparkle(this.pos, 10); p.happy = 3; } }
  }
}

// ---------------------------------------------------------------- the tap

const MANY = 5, DROP = 4.2, LOW = kitchen.SINK.y - kitchen.SINK.deep + 0.004, HANG = kitchen.TAP.y - 0.012;
class Tap extends Toy {
  constructor(level, H) { super(level, 'ajar'); this.H = H; const { x, y, z } = kitchen.TAP, s = kitchen.SEAT, yaw = H.h.yaw; this.pos = H.world(x, y - 0.03, z); this.seat = H.world(s.x, s.y, s.z); this.yaw = yaw - HALF - 0.06; this.stands = true; this.view = { yaw: yaw - 0.32, pitch: 0.3, dist: 1.3, look: H.world(x + 0.22, y - 0.05, z) }; this.exit = 'Jump down'; this.n = 0; this.gap = 0; this.end = 0; H.inside.then(() => this.#make()); }
  #make() {
    const { H } = this, { x, y, z } = kitchen.HANDLE, k = H.inside.bright(x, F + y, z + 0.1, 0, 0.5, 0.8), brass = 0xb08a42, l = [[new THREE.CylinderGeometry(0.009, 0.011, 0.034, 14), brass, 0, 0.0, 0], [new THREE.SphereGeometry(0.0125, 14, 10), brass, 0, 0.018, 0]]; for (let i = 0; i < 4; i++) l.push([new THREE.CylinderGeometry(0.0052, 0.0045, 0.042, 10).rotateZ(HALF).translate(0.021, 0, 0).rotateY(i * HALF), brass, 0, 0.014, 0], [new THREE.SphereGeometry(0.0088, 12, 9).translate(0.043, 0, 0).rotateY(i * HALF), i ? 0xf1ecdd : 0xb63a2c, 0, 0.014, 0]);
    const g = (this.g = new THREE.Group()); g.add(new THREE.Mesh(clump(l), stuff(H, k, 0xffffff, { vertexColors: true, roughness: 0.35 }))); g.position.set(x, F + y, z); g.rotation.y = 0.4; put(H, g);
    const m = stuff(H, 1, 0xd6ecf5, { roughness: 0.05, emissive: 0x8fc6de, emissiveIntensity: 0.3, envMapIntensity: 1.2 }); this.drop = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m); { const P = this.drop.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getY(i), q = v > 0 ? 1 - 0.72 * v * v : 1; P.setX(i, P.getX(i) * q); P.setZ(i, P.getZ(i) * q); if (v > 0) P.setY(i, v * 1.5); } this.drop.geometry.computeVertexNormals(); } put(H, this.drop, false); this.ring = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 32).rotateX(-HALF), new THREE.MeshBasicMaterial({ color: 0xbfe0ec, transparent: true, opacity: 0, depthWrite: false })); put(H, this.ring, false); this.ring.position.set(kitchen.TAP.x, F + LOW + 0.004, kitchen.TAP.z); this.wave = 9; this.#hang();
  }
  #hang() { this.falls = false; this.t0 = 0; this.T = rnd(0.95, 1.9); this.y = HANG; this.v = 0; }
  #reset() { this.n = 0; this.end = 0; this.gap = 0; this.g.rotation.y = 0.4; this.#hang(); }
  markers() { return this.g && !this.end ? [{ pos: this.pos, label: 'A dripping tap' }] : []; }
  target(p) { if (p.host || !this.g || this.end) return null; const q = this.H.local(p.pos, tmp); return flat(p.pos, this.seat) < 1.3 && q.z < -1.2 && q.y > -0.2 && q.y < 1.2 ? { pos: this.pos, label: 'Sit by the tap', range: 1.9, weight: -0.1, act: () => { this.from = p.pos.clone(); this.t = 0; this.idle = 0; p.attach(this); this.game.audio.jump(); if (!this.told) { this.told = true; this.game.hud.hint('Click when a drop falls, and catch five of them', 5); } } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), s = smooth(0, 0.5, t), A = this.game.audio; p.pos.lerpVectors(this.from, this.seat, s); p.pos.y = lerp(this.from.y, this.seat.y, smooth(0, 0.32, t)) + Math.sin(s * Math.PI) * 0.16; p.yaw = dampAngle(p.yaw, this.yaw, 11, dt); p.pose = t < 0.3 ? 'rise' : t < 0.5 ? 'fall' : 'stand'; p.grounded = true; p.hostSpeed = 0; if (t > 0.5 && !this.up) { this.up = true; A.land(0.3); } this.gap -= dt;
    // A paw that is too early is busy for a moment
    if (t > 0.6 && !this.end && this.gap <= 0 && input.hit('act')) { p.swat(); const ok = this.falls ? this.y > LOW + 0.05 : this.T - this.t0 < 0.1; this.gap = ok ? 0.3 : 0.62; if (ok) this.hit = 0.05; }
    if ((this.end && t > this.end + 2) || (t > 0.6 && (input.hit('jump') || mv.mag > 0.5))) { const a = this.H.h.yaw; p.vel.set(Math.sin(a) * 2.3, 1.7, Math.cos(a) * 2.3); return false; } return true;
  }
  released() { this.up = false; this.hit = 0; }
  update(dt) {
    if (!this.g) return; const p = this.cat, G = this.game, A = G.audio, d = flat(p.pos, this.pos), near = clamp(1.2 - d / 8) * (this.H.indoors(p.pos) > 0.3 ? 1 : 0.3); if (d > FAR) { if (this.n || this.end) this.#reset(); return; } if (d > 14) return;
    if (this.end) { this.off += dt; this.g.rotation.y = 0.4 - 1.5 * smooth(0.3, 0.75, this.off); if (this.off > 0.3 && !this.shut) { this.shut = true; A.voice({ pitch: [620, 900, 740], form1: [1100, 1500, 1200], form2: [2600, 3000, 2700], t: 0.34, g: 0.05 }); } if (this.off > 0.85 && !this.paid) { this.paid = true; give(this, this.got ? 0 : 4, 'The tap is shut', this.pos); this.got = true; A.gain(4); G.particles.sparkle(this.pos, 12); p.happy = 3; } this.drop.visible = false; }
    else {
      this.shut = this.paid = false;
      if (this.hit && (this.hit -= dt) <= 0) { this.hit = 0; this.n++; this.H.world(kitchen.TAP.x, this.y, kitchen.TAP.z, tmp); G.particles.splash(tmp, 3); A.tone({ f: 587 * 2 ** ([0, 2, 4, 7, 9][this.n - 1] / 12), t: 0.3, g: 0.08, type: 'triangle', wet: 0.4 }); A.drip(1.4); this.#hang(); if (this.n >= MANY) { this.end = Math.max(0.01, this.t); this.off = 0; } else G.hud.pop(0, `${this.n} of ${MANY}`, this.pos); }
      else if (!this.falls) { this.t0 += dt; if (this.t0 > this.T) { this.falls = true; this.v = 0; } }
      else { this.v += DROP * dt; this.y -= this.v * dt; if (this.y < LOW) { if (near > 0.02) A.drip(near * 1.8); this.wave = 0; this.#hang(); } }
      const k = this.falls ? 1 : smooth(0, 1, this.t0 / this.T), r = 0.0028 + 0.0078 * k, w = !this.falls && this.T - this.t0 < 0.3 ? 0.08 * Math.sin(this.t0 * 60) : 0; this.drop.visible = true; this.drop.scale.set(r * (1 + w), r * (1 - w) * (1 + (this.falls ? this.v * 0.12 : 0)), r * (1 + w)); this.drop.position.set(kitchen.TAP.x, F + this.y - r * 0.6, kitchen.TAP.z);
    }
    this.wave += dt; this.ring.visible = this.wave < 0.7; if (this.ring.visible) { const r = 0.012 + this.wave * 0.12; this.ring.scale.set(r, 1, r); this.ring.material.opacity = 0.7 * (1 - this.wave / 0.7); }
  }
}

// ---------------------------------------------------------------- the hen

/** The way from the door through the gate to the other two, who are waiting on the sand. */
const WAY = [[-0.24, 2.62], [-0.14, 3.4], [0.06, 4.3], [0.06, 5.4], [0.1, 6.4], [0.5, 7.5], [0.35, 8.5]], ROOST = [0.55, 8.9], GRID = { x: -4.7, z: -2.8, s: 0.1, nx: 95, nz: 62 };
// Around the couch, behind the branch and between the chairs she could get cornered: she does not go there
const NOOKS = [[3.3, 5, -3, 3], [2.9, 5, -3, -1.75], [-3.7, -1.8, -0.45, 1.45]];
class Hen extends Toy {
  constructor(level, H) { super(level, 'ajar'); this.H = H; this.pos = H.world(kitchen.CRUMBS.x, 0, kitchen.CRUMBS.z); H.inside.then(() => this.#make()); }
  #make() {
    const { nx, nz } = GRID; this.free = new Uint8Array(nx * nz); this.far = new Float32Array(nx * nz).fill(1e9); this.cell = 0; this.hen = this.#bird(0); this.others = [this.#bird(1), this.#bird(2)]; this.dot = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42).rotateX(-HALF), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.dot.renderOrder = 1; this.dot.userData.noWall = true; this.level.scene.add(this.dot); this.#reset();
  }
  #bird(tone) { const b = makeHen(tone); Object.assign(b, { x: 0, z: 0, yaw: 0, want: 0, v: 0, goal: 0, t: rnd(1, 3), ph: rnd(0, 6), peck: 0, tall: 0, pos: new V() }); this.level.scene.add(b.group); return b; }
  #reset() { const h = this.hen; this.state = 'in'; this.i = 0; h.x = kitchen.CRUMBS.x; h.z = kitchen.CRUMBS.z; h.y = this.H.world(0, 0, 0, tmp).y; h.want = h.yaw = 2.2; h.v = h.goal = h.tall = 0; h.t = 3; this.push = this.cross = this.pinned = 0; this.mark = 1e9; this.others.forEach((o, i) => { o.x = ROOST[0] + (i ? 0.6 : -0.45); o.z = ROOST[1] + (i ? 0.35 : -0.1); o.y = this.level.heightAt(...this.#world(o)); o.want = o.yaw = i * 2; }); }
  #world(b) { const q = this.H.world(b.x, 0, b.z, tmp); return [q.x, q.z]; }
  /** Finds out where a hen can walk in the room, and how far it is from there to the door. A few hundred places with every picture. */
  #survey() {
    const { x, z, s, nx, nz } = GRID, P = this.level.physics; for (let n = 0; n < 420 && this.cell < nx * nz; n++, this.cell++) { const i = this.cell % nx, j = Math.floor(this.cell / nx), q = this.H.world(x + i * s, 0.02, z + j * s, tmp); this.free[this.cell] = NOOKS.some(([a, b, c, d]) => x + i * s > a && x + i * s < b && z + j * s > c && z + j * s < d) || P.resolve(q, 0.15, 0.36, 0.1) ? 0 : 1; } if (this.cell < nx * nz) return;
    const D = this.far, Q = []; for (let i = 0; i < nx; i++) if (Math.abs(x + i * s) < 0.4) { const c = (nz - 1) * nx + i; D[c] = 0; Q.push(c); } for (let h = 0; h < Q.length; h++) { const c = Q[h], i = c % nx, j = (c - i) / nx; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = i + a, v = j + b, k = v * nx + u; if (u < 0 || v < 0 || u >= nx || v >= nz || !this.free[k]) continue; const d = D[c] + s * Math.hypot(a, b); if (d < D[k] - 1e-4) { D[k] = d; Q.push(k); } } } this.known = true;
  }
  #to(x, z) { const { s, nx, nz } = GRID, i = Math.round((x - GRID.x) / s), j = Math.round((z - GRID.z) / s); return i < 0 || j < 0 || i >= nx || j >= nz ? 1e9 : this.far[j * nx + i]; }
  /** The best way to go from where she is: nearer to the door, but not nearer to the cat. Null when it is best to stay. When she has got no nearer for two seconds she goes round the cat, close by. */
  #best(h, c) {
    const bold = this.pinned > 2, fear = (x, z) => (bold ? 1.2 : 1.9) * Math.exp(-((Math.hypot(x - c.x, z - c.z) / (bold ? 0.36 : 0.9)) ** 2)); let best = this.#to(h.x, h.z) + fear(h.x, h.z) - 0.02, dir = null; if (best > 1e8) best = 1e8; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, s = Math.sin(a), k = Math.cos(a); if ([0.05, 0.1, 0.17, 0.26].some((l) => this.#to(h.x + s * l, h.z + k * l) > 1e8)) continue; const e = this.#to(h.x + s * 0.36, h.z + k * 0.36); if (e > 1e8) continue; const v = e + fear(h.x + s * 0.36, h.z + k * 0.36) + 0.05 * Math.abs(wrapAngle(a - h.want)); if (v < best) { best = v; dir = a; } } return dir;
  }
  /** A step in the room. Where it is too narrow she slides along, and where the cat pushes her she makes room. */
  #step(h, x, z) { const ok = (a, b) => this.#to(a, b) < 1e8, stuck = !ok(h.x, h.z); if (stuck || ok(h.x + x, h.z + z)) { h.x += x; h.z += z; } else if (ok(h.x + x, h.z)) h.x += x; else if (ok(h.x, h.z + z)) h.z += z; else return false; return true; }
  #aside(h, c, d, room) { const r = room && this.pinned > 2 ? 0.26 : 0.5; if (d > r || d < 1e-3 || Math.abs(this.cat.pos.y - h.pos.y) > 0.5) return; const s = ((r - d) / d) * 0.2, x = (h.x - c.x) * s, z = (h.z - c.z) * s; if (room) this.#step(h, x, z); else { h.x += x; h.z += z; } }
  #cluck(b, n = 2, g = 1) { const k = clamp(1.2 - flat(this.cat.pos, b.pos) / 11) * g; if (k > 0.02) for (let i = 0; i < n; i++) this.game.audio.tone({ f: rnd(600, 760), f1: 330, t: 0.07, g: 0.045 * k, type: 'square', delay: i * 0.14 }); }
  markers() { return this.hen && this.state === 'in' ? [{ pos: this.pos, label: 'A hen in the house' }] : []; }
  /** Legs, neck and body, and where she stands. */
  #show(b, dt, turn = 6) {
    b.v = damp(b.v, b.goal, 8, dt); b.ph += dt * (3 + b.v * 9); if (b.v > 0.04) b.yaw = dampAngle(b.yaw, b.want, turn, dt); const w = Math.min(1, b.v * 1.6), B = b.bones, jab = b.peck > 0 && b.v < 0.1 ? Math.max(0, Math.sin(b.ph * 1.7)) * 1.5 : 0; b.tall = damp(b.tall, b.up ? 1 : 0, 7, dt); B.l.rotation.x = Math.sin(b.ph * 2) * 0.6 * w; B.r.rotation.x = -B.l.rotation.x; B.body.rotation.x = jab * 0.35 - b.tall * 0.16; B.neck.rotation.x = jab * 0.75 + Math.sin(b.ph * 4) * 0.12 * w - b.tall * 0.12;
    const q = this.H.world(b.x, 0, b.z, tmp), y = this.level.physics.ground(q.x, q.z, b.y + 0.3).y; b.y = damp(b.y, y, 14, dt); b.pos.set(q.x, b.y, q.z); b.group.position.copy(b.pos); b.group.rotation.y = this.H.h.yaw + b.yaw; b.group.visible = this.cat.pos.distanceTo(b.pos) < 60;
  }
  /** Out on the sand: a few steps, a few grains, and out of the way of a cat that runs. */
  #graze(b, dt, c) {
    b.t -= dt; const d = Math.hypot(c.x - b.x, c.z - b.z), run = this.cat.speed > 4.8 && d < 2.4 && Math.abs(this.cat.pos.y - b.pos.y) < 1.2; if ((run || d < 0.55) && !(b.hop > 0)) { b.hop = 0.9; b.want = Math.atan2(b.x - c.x, b.z - c.z) + rnd(-0.4, 0.4); this.#cluck(b, 3); } if (b.hop > 0) { b.hop -= dt; b.goal = 2.2; b.peck = 0; }
    else if (b.goal > 0) { if (b.t < 0) { b.goal = 0; b.t = rnd(2, 6); b.peck = 1; } } else if (b.t < 0) { const a = rnd(0, TAU), r = rnd(0, 1.1), x = ROOST[0] + Math.sin(a) * r, z = ROOST[1] + Math.cos(a) * r; b.want = Math.atan2(x - b.x, z - b.z); b.t = Math.hypot(x - b.x, z - b.z) / 0.5; b.goal = 0.5; b.peck = 0; }
    b.x += Math.sin(b.want) * b.v * dt; b.z = Math.max(7.5, b.z + Math.cos(b.want) * b.v * dt); this.#aside(b, c, d); this.#show(b, dt);
  }
  update(dt) {
    if (!this.hen) return; const p = this.cat, h = this.hen, G = this.game, away = flat(p.pos, this.H.mid); if (away > FAR + 6) { if (this.state !== 'in') this.#reset(); if (away > 62) { for (const b of [h, ...this.others]) b.group.visible = false; this.dot.visible = false; return; } } if (!this.known) { this.#survey(); }
    const c = this.H.local(p.pos, tmp2), cx = c.x, cz = c.z, at = { x: cx, z: cz }, d = Math.hypot(cx - h.x, cz - h.z), low = Math.abs(c.y) < 1.1; for (const o of this.others) this.#graze(o, dt, at); h.up = false; h.t -= dt; this.push -= dt;
    if (this.state === 'in' && this.known) {
      if (!this.told && d < 3.2 && this.H.indoors(p.pos) > 0.3 && G.state === 'play') { this.told = true; G.hud.hint('A hen has come in. Walk behind her, and she goes ahead of you to the door', 6); this.#cluck(h, 3); }
      // Whoever runs at her or strikes out gets nowhere: she stops and draws herself up
      const wild = low && ((p.speed > 5.4 && d < 1.7) || ((p.lunging || p.swatT > 0) && d < 1.2)); if (wild) { if (!(this.cross > 0)) { this.#cluck(h, 4, 1.4); if ((this.fuss = (this.fuss || 0) + 1) === 1) G.hud.hint('She stays where she is when somebody runs. Walk', 4); } this.cross = 1.5; } this.cross -= dt;
      if (low && d < 1.6) this.push = 0.5; const pushed = this.push > 0;
      if (this.cross > 0 && d > 0.62) { h.goal = 0; h.peck = 0; h.up = true; h.yaw = dampAngle(h.yaw, Math.atan2(cx - h.x, cz - h.z), 6, dt); }
      else if (pushed) { h.peck = 0; if ((this.look = (this.look || 0) - dt) < 0) { this.look = 0.14; const a = this.#best(h, at), D = this.#to(h.x, h.z); if ((D < this.mark - 0.15 && !(this.pinned > 2)) || this.pinned > 5 || d > 1.2 || (cz > 1.9 && Math.abs(cx) < 0.8)) { this.pinned = 0; this.mark = D; } else if ((this.pinned += 0.14) > 4.5 && !this.asked) { this.asked = true; G.hud.hint('She cannot get past, so give her some room', 4); } if (a === null) { h.goal = 0; h.up = true; } else { h.want = a; h.goal = lerp(1.7, 0.75, smooth(0.5, 1.4, d)); } if (Math.random() < 0.05) this.#cluck(h, 1); } h.up = h.goal === 0; h.t = rnd(1, 2); }
      else if (h.goal > 0) { if (h.t < 0) { h.goal = 0; h.t = rnd(2, 5); h.peck = 1; } } else if (h.t < 0) { h.peck = 1; h.t = rnd(2, 4); for (let i = 0; i < 6; i++) { const a = rnd(0, TAU), r = rnd(0.4, 0.9), x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r; if (this.#to(x, z) < 1e8 && this.#to(x, z) > 2.4 && this.#to((x + h.x) / 2, (z + h.z) / 2) < 1e8) { h.want = a; h.goal = 0.4; h.t = r / 0.4; h.peck = 0; break; } } if (Math.random() < 0.4) this.#cluck(h, 2, 0.8); }
      const s = h.v * dt; if (!this.#step(h, Math.sin(h.want) * s, Math.cos(h.want) * s)) { if (!pushed) h.goal = 0; this.look = 0; } this.#aside(h, at, d, true); if (h.z > 2.55 && Math.abs(h.x) < 0.5) { this.state = 'out'; this.i = 1; this.slow = 0; }
    } else if (this.state === 'out') {
      // From the threshold on she knows the way. When somebody stands in it she waits
      const [x, z] = WAY[this.i], l = Math.hypot(x - h.x, z - h.z), a = Math.atan2(x - h.x, z - h.z), wait = low && d < 0.7 && Math.cos(Math.atan2(cx - h.x, cz - h.z) - a) > 0.4; if (wait && (this.slow -= dt) < 0) { this.slow = 2.5; this.#cluck(h, 3); } h.want = a; h.goal = wait ? 0 : d < 1.2 ? 1.25 : 0.85; h.up = wait; h.peck = 0; if (l > 0.02) { h.x += Math.sin(a) * Math.min(l, h.v * dt); h.z += Math.cos(a) * Math.min(l, h.v * dt); }
      if (h.z > 3.35 && !this.paid) { this.paid = true; give(this, this.got ? 0 : 4, 'The hen is out', h.pos); this.got = true; G.audio.gain(4); G.particles.sparkle(tmp.copy(h.pos).setY(h.pos.y + 0.3), 10); this.#cluck(h, 3); p.happy = 3; } if (l < 0.12 && ++this.i === WAY.length) { this.state = 'home'; this.paid = false; h.goal = 0; h.t = 2; h.peck = 1; for (const b of [h, ...this.others]) this.#cluck(b, 2); }
    }
    if (this.state === 'home') this.#graze(h, dt, at); else this.#show(h, dt, this.push > 0 ? 9 : 6); this.pos.copy(h.pos); this.dot.visible = h.group.visible && h.z < 4.6; this.dot.position.copy(h.pos).y += 0.006; this.dot.rotation.y = h.group.rotation.y;
  }
}

/** A red telephone, in the frame that everybody who speaks has. */
const CAMEO = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="tc"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath><linearGradient id="tw" x2="0" y2="1"><stop offset="0" stop-color="#f6e2a8"/><stop offset="1" stop-color="#e6c679"/></linearGradient><linearGradient id="tr" x2="0" y2="1"><stop offset="0" stop-color="#c73a2c"/><stop offset="1" stop-color="#8e2018"/></linearGradient></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#tw)"/><g clip-path="url(#tc)"><path d="M4 86h92v40H4z" fill="#9a7044"/><path d="M4 86h92v3H4z" fill="#b98a55"/><path d="M34 52h32l14 34a4 4 0 0 1-4 5H24a4 4 0 0 1-4-5z" fill="url(#tr)"/><path d="M36 46h6v8h-6zM58 46h6v8h-6z" fill="#8e2018"/><path d="M19 45c0-13 14-17 31-17s31 4 31 17c0 5-3 7-8 7s-8-2-8-6c0-5-6-6-15-6s-15 1-15 6c0 4-3 6-8 6s-8-2-8-7z" fill="url(#tr)"/><path d="M25 38c5-5 14-6.500 25-6.500" stroke="#e8786a" stroke-width="1.600" fill="none" stroke-linecap="round"/>
  <circle cx="50" cy="70" r="14.500" fill="#f1ecdd"/><circle cx="50" cy="70" r="13" fill="#a8281f"/><g fill="#f1ecdd"><circle cx="50" cy="60.500" r="2"/><circle cx="56" cy="62.500" r="2"/><circle cx="59.500" cy="68" r="2"/><circle cx="58.500" cy="74.500" r="2"/><circle cx="53.500" cy="79" r="2"/><circle cx="46.500" cy="79" r="2"/><circle cx="41.500" cy="74.500" r="2"/><circle cx="40.500" cy="68" r="2"/><circle cx="44" cy="62.500" r="2"/><circle cx="50" cy="70" r="5"/></g><path d="M22 52c-6 6 2 9-3 14s3 8-2 13" stroke="#8e2018" stroke-width="2.400" fill="none" stroke-linecap="round"/></g>
  <g fill="none"><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#5a3614" stroke-width="7"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#e2b45a" stroke-width="4.500"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#fff0c0" stroke-width="1.200" stroke-dasharray="1 5" stroke-linecap="round"/></g></svg>`;

export const kitchenToys = (level, open) => { const f = open?.of('kitchen'); return f ? [new Telephone(level, f), new Tap(level, f), new Hen(level, f)] : []; };
