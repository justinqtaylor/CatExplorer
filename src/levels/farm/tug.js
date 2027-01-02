import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';

// The old rope from Salt Cay (levels/beach/dive/knot.js), laid down in front of the sleeping sheepdog. He takes the other end, and the two of them pull. He pulls hard for a moment and then takes a breath: while he pulls she digs her paws in, and while he breathes she pulls him over. Nothing more to it, and it can be done again.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), A = new V(), B = new V(), M = new V(), SIDE = 7, RINGS = 30, OPEN = 1.5, END = 1.25;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** A rope between two mouths, with a knot in the middle and both ends hanging down */
class Line {
  constructor(scene) {
    const n = (RINGS + 1) * (SIDE + 1), g = new THREE.BufferGeometry(), uv = new Float32Array(n * 2), ix = []; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDE; j++) { uv[(i * (SIDE + 1) + j) * 2] = i * 0.9 + j / SIDE; uv[(i * (SIDE + 1) + j) * 2 + 1] = j / SIDE; if (i < RINGS && j < SIDE) { const a = i * (SIDE + 1) + j, b = a + SIDE + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); const c = document.createElement('canvas'); c.width = 32; c.height = 4; const q = c.getContext('2d'), s = q.createLinearGradient(0, 0, 32, 0); s.addColorStop(0, '#6f5526'); s.addColorStop(0.5, '#dcbc74'); s.addColorStop(1, '#6f5526'); q.fillStyle = s; q.fillRect(0, 0, 32, 4); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); t.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.021, 0.0125, 48, 8, 2, 3), this.mesh.material); this.knot.castShadow = true; this.group = new THREE.Group(); this.group.add(this.mesh, this.knot); this.group.visible = false; scene.add(this.group); this.pts = Array.from({ length: RINGS + 1 }, () => new V());
  }
  /** From a to b, hanging through by `sag`, never into the ground */
  lay(a, b, sag, floor, trail = 0.12) {
    const P = this.pts, e = 4; for (let i = 0; i <= RINGS; i++) { const q = P[i]; if (i < e) q.copy(a).add(tmp.set((a.x - b.x) * 0.03, -trail * (1 - i / e), (a.z - b.z) * 0.03).multiplyScalar(1)); else if (i > RINGS - e) q.copy(b).add(tmp.set((b.x - a.x) * 0.03, -trail * (1 - (RINGS - i) / e), (b.z - a.z) * 0.03)); else { const t = (i - e) / (RINGS - 2 * e); q.lerpVectors(a, b, t); q.y -= sag * 4 * t * (1 - t); } q.y = Math.max(q.y, floor(q.x, q.z) + 0.014); }
    for (let i = 0; i <= RINGS; i++) { tmp.copy(P[Math.min(RINGS, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); tmp2.set(-tmp.z, 0, tmp.x); if (tmp2.lengthSq() < 0.01) tmp2.set(1, 0, 0); tmp2.normalize(); M.crossVectors(tmp, tmp2); for (let j = 0; j <= SIDE; j++) { const w = (j / SIDE) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), k = (i * (SIDE + 1) + j) * 3; for (const [o, f] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const d = tmp2[f] * c + M[f] * s; this.nor[k + o] = d; this.pos[k + o] = P[i][f] + d * 0.0125; } } }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true; this.knot.position.copy(P[RINGS / 2]); this.knot.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  }
}

export class Tug extends Toy {
  exit = 'Let go';
  constructor(level) { super(level, 'tug'); this.rope = this.game.pockets.has('rope') ? new Line(level.scene) : null; this.wins = this.paid = 0; this.on = false; this.view = { yaw: 0, pitch: 0.3, dist: 3.1, look: null }; }
  get D() { return this.level.dog; }
  nose(out) { const D = this.D; return out.set(D.pos.x + Math.sin(D.yaw) * 0.62, D.pos.y, D.pos.z + Math.cos(D.yaw) * 0.62); }
  /** The three places where he sleeps have walls: he must have room to pull in the direction she comes from */
  target(p) { if (!this.rope || this.on || this.rest > 0) return null; const D = this.D; if (D.state !== 'sleep' || !p.grounded || Math.abs(p.pos.y - D.pos.y) > 0.5 || this.level.indoors(D.pos) > 0.3) return null; const n = this.nose(tmp), d = flat(p.pos, n); return d < 1.9 && flat(p.pos, D.pos) > 0.5 ? { pos: n.clone().setY(n.y + 0.2), label: 'Lay the rope in front of the dog', range: 2, weight: -0.5, act: () => this.#start(p) } : null; }
  #start(p) {
    const D = this.D; this.on = true; this.t = 0; this.state = 'lay'; this.s = 0; this.v = 0; this.back = D.pos.clone(); this.bed = { x: D.pos.x, z: D.pos.z }; D.state = 'guest'; D.v = 0; p.attach(this); this.from = p.pos.clone(); this.mid = this.nose(new V()); this.#line(Math.atan2(p.pos.x - D.pos.x, p.pos.z - D.pos.z)); this.n = 0; this.slack = 0.3; this.bite = 0; this.view.look = new V(); this.#watch(p); this.view.yaw = this.a + 0.55; this.game.audio.rustle(0.15); this.hold = 0; this.lean = 0;
  }
  /** The camera looks at the middle of the two */
  #watch(p) { const q = this.D.pos; this.view.look.set((p.pos.x + q.x) / 2, (p.pos.y + q.y) / 2 + 0.34, (p.pos.z + q.z) / 2); }
  /** Which way they pull: as she stands, or turned a little, until both of them have room behind them */
  #line(a0) {
    const D = this.D, set = (a) => { this.a = a; this.ux = Math.sin(a); this.uz = Math.cos(a); this.mid.x = D.pos.x + this.ux * 1.15; this.mid.z = D.pos.z + this.uz * 1.15; }; let best = -1, way = a0; for (let i = 0; i < 15; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.24; set(a); let n = 0; for (let k = 0; k <= 1.9 && this.#free(this.#spot(1, tmp2, OPEN / 2 + k)); k += 0.25) n++; for (let k = 0; k <= 1.9 && this.#free(this.#spot(-1, tmp2, 0.95 + k)); k += 0.25) n++; if (n > best) { best = n; way = a; } if (n >= 16) break; } set(way);
  }
  /** Her end, or his: `side` 1 is where she stands */
  #spot(side, out, gap = OPEN / 2) { const k = this.s + side * gap; out.set(this.mid.x + this.ux * k, 0, this.mid.z + this.uz * k); return out; }
  #free(q) { const ph = this.level.physics, y = ph.ground(q.x, q.z, this.back.y + 0.7).y; return Math.abs(y - this.back.y) < 0.5 && !ph.resolve(tmp.set(q.x, y, q.z), 0.22, 0.5, 0.3); }
  control(dt, p, input, mv) {
    const G = this.game, L = this.level, D = this.D, g = D.dog, ph = L.physics, t = (this.t += dt), floor = (x, z) => ph.ground(x, z, this.back.y + 0.7).y; let pose = 'stand', shake = 0, sag = 0.02, dogLean = 0, herPose = 'stand', herV = 0; p.grounded = true; p.happy = Math.max(p.happy, 0.5); const pull = -(mv.x * -this.ux + mv.z * -this.uz) * (mv.mag > 0.1 ? 1 : 0); // how much she walks away from him
    if (this.state === 'lay') { // he opens his eyes, gets up and takes his end
      const u = smooth(0, 0.7, t), to = this.#spot(1, A); to.y = floor(to.x, to.z); p.pos.lerpVectors(this.from, to, u); herPose = u < 1 ? 'walk' : t < 1.9 ? 'stalk' : 'stand'; herV = u < 1 ? 1.2 : 0; pose = t < 1.1 ? 'rest' : 'stand'; const w = smooth(1.2, 2.1, t), q = this.#spot(-1, B, 0.95); D.pos.x = lerp(this.back.x, q.x, w); D.pos.z = lerp(this.back.z, q.z, w); D.v = w > 0 && w < 1 ? 0.5 : 0; D.yaw = dampAngle(D.yaw, this.a, t < 1.1 ? 0 : 5, dt); sag = 0.3; this.bite = smooth(2.1, 2.5, t); dogLean = 0.5 * this.bite;
      if (t > 2.7) { this.state = 'pull'; this.t = 0; this.phase = 'breath'; this.pt = 1.1; if (!this.told) { this.told = true; G.hud.hint('Pull when he takes a breath, and hold still when he pulls', 5); } }
    } else if (this.state === 'pull') {
      this.pt -= dt; if (this.pt < 0) { this.phase = { breath: 'set', set: 'heave', heave: 'breath' }[this.phase]; this.pt = this.phase === 'set' ? 0.38 : this.phase === 'heave' ? 1.0 + Math.random() * 0.7 : 1.15 + Math.random() * 0.75; if (this.phase === 'set') this.#growl(0.5); if (this.phase === 'heave') this.#growl(1); else if (this.phase === 'breath') G.audio.hiss({ f0: 1400, f1: 900, t: 0.25, g: 0.04, q: 0.7 }); }
      const heave = this.phase === 'heave', want = heave ? (pull > 0.25 ? -1.15 : -0.16) : this.phase === 'set' ? 0 : clamp(pull, 0, 1) * 0.92; this.v = damp(this.v, want, heave ? 7 : 5, dt); const next = this.s + this.v * dt, edge = (k) => this.#free(this.#spot(this.v > 0 ? 1 : -1, tmp2, k)); if (!edge(this.v > 0 ? OPEN / 2 + next - this.s : 0.95)) this.v = 0; this.s += this.v * dt; shake = heave ? 1 : this.phase === 'set' ? 0.35 : 0;
      this.lean = damp(this.lean, heave ? 1 : this.phase === 'set' ? 0.7 : 0.15, 8, dt); dogLean = 0.5 + this.lean * 0.5; herPose = heave || pull > 0.2 ? 'stalk' : 'stand'; herV = Math.abs(this.v) > 0.3 ? Math.abs(this.v) * 1.6 : 0; sag = this.phase === 'breath' && pull < 0.2 ? 0.07 : 0.004; D.v = Math.abs(this.v) > 0.3 ? Math.abs(this.v) * 1.3 : 0;
      if (heave && pull > 0.25 && Math.random() < dt * 14) { G.particles.dust(tmp.copy(p.pos), 1, [0.4, 0.36, 0.2]); if (Math.random() < 0.3) G.audio.rustle(0.08); }
      if (this.s > END) { this.state = 'won'; this.t = 0; G.audio.bark(1.05); } else if (this.s < -END) { this.state = 'lost'; this.t = 0; }
    } else if (this.state === 'won') { // he lets go, and she sits down with the whole rope
      this.bite = 0; const u = smooth(0, 0.32, t); if (t < 0.34) { this.s += dt * 1.4; herPose = 'fall'; p.hop = Math.sin(u * Math.PI) * 0.16; } else { p.hop = 0; herPose = t < 0.7 ? 'stand' : 'sit'; } pose = t < 0.3 ? 'stand' : t < 1.5 ? 'bow' : 'sit'; sag = 0.3; if (t > 0.34 && !this.got) { this.got = true; this.wins++; G.particles.dust(p.pos, 6, [0.4, 0.36, 0.2]); G.audio.trill(); p.happy = 3; if (this.paid++ < 3) G.treat(this.paid === 1 ? 6 : 2, this.paid === 1 ? 'He let go first' : 'Won again', p.pos); } if (t > 1 && !this.woofed) { this.woofed = true; G.audio.bark(1.1); }
      if (t > 1.6 && (mv.mag > 0.3 || input.hit('jump') || t > 3.2)) return this.#end(p);
    } else { // over the grass on her belly, until he notices
      const k = smooth(1.15, 0.6, t); this.v = -2.1 * k; if (this.#free(this.#spot(-1, tmp2, 1))) this.s += this.v * dt; herPose = t < 1.2 ? 'belly' : 'stand'; pose = k > 0.1 ? 'stand' : t < 1.9 ? 'stand' : 'bow'; D.v = 1.8 * k; dogLean = k; this.bite = t < 1.3 ? 1 : 0; sag = this.bite ? 0.01 : 0.3; if (k > 0.3 && Math.random() < dt * 24) G.particles.dust(p.pos, 1, [0.4, 0.36, 0.2]); if (t > 1.5 && !this.woofed) { this.woofed = true; G.audio.bark(1.1); } if (t > 2 && (mv.mag > 0.3 || input.hit('jump') || t > 3)) return this.#end(p);
    }
    if (this.state !== 'lay') { const a = this.#spot(1, A), b = this.#spot(-1, B, 0.95), still = this.state === 'won'; a.y = floor(a.x, a.z) + (p.hop || 0); p.pos.copy(a); if (!still) { D.pos.x = damp(D.pos.x, b.x, 14, dt); D.pos.z = damp(D.pos.z, b.z, 14, dt); } else D.v = 0; }
    if (this.state !== 'won' && this.state !== 'lost' && (t > 0.8 || this.state === 'pull') && (input.hit('jump') || input.hit('act'))) return this.#end(p); D.pos.y = floor(D.pos.x, D.pos.z);
    p.yaw = dampAngle(p.yaw, this.a + Math.PI, 9, dt); this.#watch(p); p.pose = herPose; p.hostSpeed = herV; this.#dog(dt, pose, dogLean, shake, p); p.model.group.updateMatrixWorld(true);
    // The rope: from her mouth to his, or to where it lies in front of him
    p.model.bones.head.localToWorld(A.set(0, -0.012, 0.115)); g.b.head.localToWorld(B.set(0, -0.03, 0.15)); if (this.bite < 1) { this.#spot(-1, M, 0.34); M.y = floor(M.x, M.z) + 0.02; const near = tmp2.copy(M); if (this.state === 'won') near.set(p.pos.x - this.ux * 0.85, 0, p.pos.z - this.uz * 0.85).setY(floor(p.pos.x - this.ux * 0.85, p.pos.z - this.uz * 0.85) + 0.02); this.slid = this.state === 'won' ? Math.min(1, (this.slid || 0) + dt * 5) : 0; if (this.state === 'won') B.lerp(near, this.slid); else B.lerpVectors(near, B, this.bite); } this.rope.group.visible = t > 0.35 || this.state !== 'lay'; this.rope.lay(A, B, sag, floor, 0.1 * (this.bite || 0.2)); return true;
  }
  /** His legs: braced against the ground, and his back end low */
  #dog(dt, pose, lean, shake, p) {
    const D = this.D, g = D.dog, b = g.b, low = pose === 'bow'; this.bowK = damp(this.bowK || 0, low ? 1 : 0, 7, dt); this.legs = damp(this.legs || 0, lean, 8, dt); const a = Math.atan2(p.pos.x - D.pos.x, p.pos.z - D.pos.z) - D.yaw; g.animate(dt, low ? 'stand' : pose, D.v, clamp(wrapAngle(a), -1, 1)); const k = this.legs, w = this.bowK, q = Math.sin(this.t * 34) * shake * 0.05;
    b.body.position.y -= 0.07 * k + 0.10 * w; b.body.position.z = -0.10 * k; b.body.rotation.x += -0.05 * k + 0.42 * w; b.neck.rotation.x += 0.62 * k - 0.55 * w; b.neck.rotation.y += q * 2; b.head.rotation.x += -0.42 * k; for (const s of ['fl', 'fr']) { b[s].rotation.x += -0.62 * k - 1.25 * w; b[s + '2'].rotation.x += 0.10 * k + 0.1 * w; } for (const s of ['bl', 'br']) { b[s].rotation.x += -0.42 * k - 0.35 * w; b[s + '2'].rotation.x += 0.75 * k; b[s + '3'].rotation.x += -0.45 * k; } if (w > 0.1 || this.state === 'won') for (let i = 0; i < 6; i++) b['t' + i].rotation.y += Math.sin(this.t * 13 - i * 0.4) * 0.2; if (w > 0.1) b.t0.rotation.x += 0.9 * w;
    g.group.position.copy(D.pos); g.group.rotation.y = D.yaw; g.group.updateMatrixWorld(); g.tail(D.tip, 0.8);
  }
  #growl(k) { const A = this.game.audio; if (!A.ctx) return; for (const f of [71, 74.5, 142]) A.tone({ f, f1: f * 0.92, t: 0.35 + 0.5 * k, g: 0.022 * (f > 100 ? 0.5 : 1), a: 0.06, type: 'sawtooth', wet: 0.2 }); A.hiss({ f0: 260, f1: 210, t: 0.3 + 0.5 * k, g: 0.03, q: 1.4 }); }
  #end(p) { p.hop = 0; p.vel.set(0, 0, 0); p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, this.back.y + 0.7).y; return false; }
  released() { if (!this.on) return; const D = this.D; this.on = this.got = this.woofed = false; this.slid = 0; this.bowK = this.legs = 0; this.rest = 1.5; this.rope.group.visible = false; D.dog.b.body.position.z = 0; D.v = 0; D.path = [[this.bed.x, this.bed.z]]; D.state = flat(D.pos, this.bed) > 0.6 ? 'trot' : 'settle'; D.t = D.state === 'trot' ? 60 : 1.6; this.cat.hop = 0; }
  update(dt) { this.rest = (this.rest || 0) - dt; if (!this.rope && this.game.pockets.has('rope')) this.rope = new Line(this.level.scene); }
}
