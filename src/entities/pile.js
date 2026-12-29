import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../core/util.js';
import { flat } from './follower.js';
import { sigh, sniffs } from './kevinMoves.js';
import { CROWN } from './pairs.js';

// Two cats asleep in one round bed, and a dog who can't bear to be left out. Kevin trots over, looks at them across the edge, hops up and lets himself fall on both of them. There he stays, until she gets up from under him.
// The bed and the cats in it are in levels/friend.js, how he looks when he lies there is `flop` in kevinMoves.js. All places are in the measures of the bed: x to the side, z the way the cats look.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, a1 = new V(), a2 = new V(), b1 = new Q(), b2 = new Q(), v = new V();
/** Where he comes to lie, and how he is turned: his chest on her back, his chin on her shoulder, the rest of him across the other one */
const LIE = { x: -0.1, z: -0.12, y: 0.06, yaw: 0.45, lean: -0.12 };
/** Where the camera may look from: not from behind, or nobody would see their faces */
const VIEWS = [0.4, 0.2, 0.65, -0.05, 0.9, -0.35, 1.2, -0.7, 1.5, -1.1];
/** What the camera should see of them: the two cats' heads, his head, and her back */
const FACES = [[-0.34, 0.3, 0.36], [-0.14, 0.3, 0.33], [0.08, 0.42, 0.2], [0.12, 0.3, -0.15]];
const PLAIN = { pose: 'stand', speed: 0, look: null, nose: null, paw: null, wag: 0, pant: 0, cock: 0, eyes: 1, jaw: 0, cross: 0, shiver: 0, up: 0, tilt: 0, lean: 0, lying: false, quiet: false, free: false, then: null };

export class Pile {
  constructor(bed) { this.bed = bed; this.game = bed.game; this.wait = 0; this.k = this.vk = 0; this.weight = 0; this.how = {}; this.liz = 0; }
  /** Is he busy with it? */
  get on() { return !!this.job && this.game.kevin?.job === this.job; }
  get lying() { return this.game.player.host === this.bed && this.game.kevin.on; }
  #at(x, z, y, out = new V()) { const F = this.bed, c = Math.cos(F.yaw), s = Math.sin(F.yaw); return out.set(F.at.x + x * c + z * s, F.at.y + y, F.at.z - x * s + z * c); }
  #h(o) { return Object.assign(this.how, PLAIN, o); }

  /** Called with every picture while the two of them are asleep */
  call(dt) { if (this.on || (this.wait -= dt) > 0) return; this.wait = 1; this.#begin(); }
  #begin() {
    const G = this.game, K = G.kevin, F = this.bed; if (!K?.on || !K.group.visible || K.held || K.gone > 0 || (K.job && !K.loose) || K.fear > 0 || flat(K.pos, F.at) > 8 || Math.abs(K.pos.y - F.at.y) > 1.8) return;
    const yaw = this.#view(), from = this.#edge(K, yaw); if (!from) return; const run = this.#run(K, from, yaw); this.job = (dt) => { this.dt = dt; const r = run.next(); return r.done ? null : r.value; }; K.act = K.spot = null; K.send(this.job);
  }
  /** From where one sees all three of them best: there has to be room for the camera, and no post or chair in front of a face */
  #view() {
    const F = this.bed, ph = F.level.physics, W = this.game.rig.walls, o = this.#at(0, 0, 0.3), c = new V(), see = FACES.map(([x, y, z]) => this.#at(x, z, y)); let best = F.yaw + VIEWS[0], most = -9; this.room = 1.2;
    VIEWS.forEach((a, i) => { const y = F.yaw + a, dx = Math.sin(y) * 0.93, dy = 0.36, dz = Math.cos(y) * 0.93; let d = 0.5; while (d < 1.6 && !ph.solid(o.x + dx * d, o.y + dy * d, o.z + dz * d, 0.12)) d += 0.1; if (W) d = Math.min(d, W.ray(o.x + dx * 0.5, o.y + dy * 0.5, o.z + dz * 0.5, dx, dy, dz, 1.2) + 0.45); d = clamp(d - 0.1, 0.9, 1.5); c.set(o.x + dx * d, o.y + dy * d, o.z + dz * d); let k = d * 2 - i * 0.12; if (W) for (const q of see) for (const e of [-0.05, 0.05]) { const X = q.x + dz * e - c.x, Y = q.y - c.y, Z = q.z - dx * e - c.z, l = Math.hypot(X, Y, Z); if (W.ray(c.x, c.y, c.z, X / l, Y / l, Z / l, l) < l - 0.12) k -= 0.6; } if (k > most) { most = k; best = y; this.room = d; } }); return best;
  }
  /** Where he hops up: near him, on good ground, and not right in front of the camera */
  #edge(K, view) {
    const F = this.bed, P = K.pos; let best = null, low = 9; for (const r of [1, 1.2, 0.85]) for (let i = 0; i < 16; i++) { const a = i * PI / 8, x = F.at.x + Math.sin(a) * r, z = F.at.z + Math.cos(a) * r, y = K.footing(x, z, P.y, 0.4); if (y === null || Math.abs(F.at.y - y) > 1.2) continue; const q = new V(x, y, z), c = flat(P, q) + (Math.abs(wrapAngle(a - view)) < 0.75 ? 1.6 : 0) + (flat(P, q) > 0.2 && !K.open(P, q) ? 2.5 : 0); if (c < low) { low = c; best = q; } } return best || (flat(P, F.at) < 2 ? P.clone() : null);
  }

  *#run(K, start, view) {
    const G = this.game, F = this.bed, p = G.player, P = K.pos, A = G.audio, eye = new V(), her = () => eye.set(p.pos.x, p.pos.y + 0.28, p.pos.z), turn = (y, k) => { K.yaw = dampAngle(K.yaw, y, k, this.dt); }; let t = 0, lost = 0, speed = 0, d;
    // Over to them
    const shot = { yaw: view, pitch: 0.36, dist: this.room, fov: 46, look: G.rig.focus.clone() }, mid = this.#at(0, 0.02, 0.24); F.view = shot; this.aim = mid;
    while ((d = flat(P, start)) > 0.07 && lost < 0.5) { if (!this.lying) return; speed = damp(speed, clamp(d * 2.6, 0.5, 2.8), 6, this.dt); lost = K.walk(start, speed, this.dt) ? 0 : lost + this.dt; yield this.#h({ speed, look: her(), wag: 0.7 }); }
    if (flat(P, F.at) > 2) return; start.copy(P);
    // They are both asleep, and there's no room left in there. He thinks about it
    const face = () => Math.atan2(F.at.x - P.x, F.at.z - P.z); sniffs(A, 1, 3); for (t = 0; t < 1.5 || (t < 3 && Math.abs(wrapAngle(G.rig.yaw - view)) > 0.6 && G.rig.idle > 0.8); t += this.dt) { if (!this.lying) return; turn(face(), 8); yield this.#h({ look: her(), nose: t < 0.7 ? this.#at(0.1, -0.1, 0.42, v) : null, cock: t < 0.8 ? 0 : t < 1.9 ? 0.42 : -0.4, wag: 0.95 }); }
    // Up, over, and down on top of them
    const to = this.#at(LIE.x, LIE.z, LIE.y), y0 = K.yaw, y1 = wrapAngle(F.yaw + LIE.yaw - y0), high = 0.13 + Math.max(0, to.y - start.y) * 0.25; for (t = 0; t < 0.18; t += this.dt) yield this.#h({ pose: 'creep', look: her(), wag: 1 }); if (G.anole?.on && G.anole.mode === 'ride') { G.anole.lend(); this.liz = 0.001; }
    for (t = 0; t < 0.5; t += this.dt) { const u = t / 0.5; P.lerpVectors(start, to, u); K.yaw = y0 + y1 * smooth(0.05, 0.95, u); yield this.#h({ pose: u < 0.62 ? 'leap' : 'flop', free: true, up: Math.sin(u * PI) * high + 0.13 * smooth(0, 0.4, u) * smooth(1, 0.8, u), lean: LIE.lean * u, wag: 0.4, then: () => this.#lizard(1) }); }
    P.copy(to); this.weight = 1; this.vk += 11; F.stir = 1.5; F.up = Math.max(F.up, 1.7); A.land(0.4); A.hiss({ f0: 420, f1: 180, t: 0.22, g: 0.09, q: 0.6 }); G.particles.hearts?.(v.copy(to).setY(to.y + 0.75), 3);
    // There he lies. After a while his eyes fall shut, and now and then his tail beats on the bed
    let beat = 0, next = 7, sighed = false; for (t = 0; this.lying; t += this.dt) {
      if (!sighed && t > 0.75) { sighed = true; sigh(A, 1.3); } if (t > next) { next = t + 6 + Math.random() * 9; beat = 0.9; } if (G.input.hit('meow') && G.state === 'play') beat = 1.3; beat -= this.dt; K.joy = 0; K.yaw = F.yaw + LIE.yaw; P.copy(to);
      yield this.#h({ pose: 'flop', free: true, lean: LIE.lean, eyes: beat > 0.2 && t > 6 ? 0.45 : 1 - smooth(1.6, 4.2, t), wag: t < 1.4 ? 0.6 : beat > 0 ? 0.55 : 0, quiet: true, cock: Math.sin(t * 0.21) * 0.14, up: -0.02 * (this.k - 1) + 0.004 * Math.sin(t * 1.5), then: () => this.#lizard(1) });
    }
    // She's gone from under him: he sinks into the warm place she left, looks after her, and gets up
    this.weight = 0.35; const low = this.#at(0.1, -0.03, LIE.y); for (t = 0; t < 0.75; t += this.dt) { P.lerpVectors(to, low, smooth(0, 0.4, t)); turn(F.yaw + 0.25, 5); yield this.#h({ pose: 'down', free: true, look: her(), eyes: smooth(0, 0.3, t), wag: 0.3, then: () => this.#lizard(0) }); }
    for (t = 0; t < 0.3; t += this.dt) { turn(Math.atan2(start.x - P.x, start.z - P.z), 9); yield this.#h({ pose: 'creep', free: true, look: her(), wag: 0.6, then: () => this.#lizard(0) }); } this.weight = 0; F.up = Math.max(F.up, 1.2);
    { const from = P.clone(); for (t = 0; t < 0.4; t += this.dt) { const u = t / 0.4; P.lerpVectors(from, start, u); turn(Math.atan2(start.x - from.x, start.z - from.z), 12); yield this.#h({ pose: 'leap', free: true, up: Math.sin(u * PI) * 0.16, look: her(), wag: 0.4, then: () => this.#lizard(0) }); } } P.copy(start); A.footstep?.('grass', 0.3); while (this.liz > 0) yield this.#h({ look: her(), wag: 0.5, then: () => this.#lizard(0) });
  }

  /** The lizard was on her back, right where he lands. So it jumps onto his head, between his ears, and back to her when it is over */
  #lizard(to) {
    const G = this.game, A = G.anole, dt = this.dt; if (!this.liz) return; if (!A?.on || A.mode !== 'lent') { this.liz = 0; return; } this.liz = clamp(this.liz + (to ? dt / 0.5 : -dt / 0.4), 0, 1); if (!this.liz) { A.ride(); return; }
    const s = A.back(G.player), H = G.kevin.dog.b.head, k = smooth(0, 1, this.liz), h = A.how, g = A.group; a1.copy(s.p); b1.copy(s.q); H.updateWorldMatrix(true, false); H.localToWorld(a2.set(...CROWN.kevin)); H.getWorldQuaternion(b2); g.position.lerpVectors(a1, a2, k); g.position.y += Math.sin(k * PI) * 0.14; g.quaternion.slerpQuaternions(b1, b2, k); g.visible = G.kevin.group.visible; A.pos.copy(g.position); h.cling = 1; h.v = k > 0 && k < 1 ? 0.5 : 0; h.flat = k === 1 ? 0.7 : 0; h.bend = h.curl = h.gape = h.nod = h.fan = 0; h.doze = false; A.body.pose(dt, h);
  }

  /** With every picture: how far the two cats are pressed down under him */
  update(dt) {
    const F = this.bed, on = this.on; if (!on) { this.job = null; this.weight = 0; if (this.liz) { this.liz = 0; if (this.game.anole?.mode === 'lent') this.game.anole.ride(); } } if (F.view && on) { const L = F.view.look, m = this.aim; for (const n of ['x', 'y', 'z']) L[n] = damp(L[n], m[n], 3, dt); }
    dt = Math.min(dt, 0.03); this.vk += ((this.weight - this.k) * 240 - this.vk * 15) * dt; this.k += this.vk * dt; if (!on && Math.abs(this.k) + Math.abs(this.vk) < 0.002) this.k = this.vk = 0; const flatter = 1 - 0.065 * clamp(this.k, -0.5, 2), m = F.model, q = this.game.player; if (m) m.group.scale.y = m.group.scale.x * flatter; if (q.host === F) { this.under = q.model.group; this.under.scale.y = this.under.scale.x * flatter; } else if (this.under) { this.under.scale.y = this.under.scale.x; this.under = null; }
  }
}
