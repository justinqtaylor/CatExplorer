import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { ROOMS, place } from './furnish.js';

const V = THREE.Vector3, a = new V(), PI = Math.PI;
// How she sits in each of them: her pose, how high above the bottom, which way she faces (0: along the depth of the box, 1: along its width), how tight she curls her tail, from how far above one looks into it, what it is like, and where it stands
const FIT = {
  x1: ['sleep', 0.02, 1, 1.2, 0.92, 'Room to turn around', 'An open box in front of the workbench'],
  x2: ['sit', 0.03, 1, 1.7, 0.42, 'A good fit', 'An open box in front of the workbench'],
  x3: ['sit', 0.02, 0, 1.7, 0.66, 'Room for two', 'The big box in front of the workbench'],
  x4: ['sit', 0.05, 1, 0, 0.3, 'Most of her fits', 'The smallest box, in front of the workbench'],
  x5: ['loaf', 0.06, 1, 1.8, 0.5, 'Exactly right', 'The box on the low crate'],
  x6: ['sit', 0.03, 0, 1.7, 0.5, 'Tall and narrow', 'The tall box on the crate beside the containers'],
  x7: ['sleep', 0.02, 1, 1.2, 0.72, 'Quiet up here', 'The flat box on top of a container, up over the gray crate'],
};
// The middle of her body is not where her place is: how far she has to move forward and to her right to be in the middle of a box
const MOVE = { sit: [0.09, 0.03], loaf: [0.03, 0.085], sleep: [-0.025, 0.125] };

/** The open boxes in the hold. She gets into them, turns round once and settles down. A box counts when she has settled, and only then. */
export class Boxes extends Toy {
  constructor(level) {
    super(level, 'boxes'); this.exit = 'Get out'; this.holds = true; /* she stays in it while the ship drifts, see drift.js */ this.list = ROOMS.boxes.map((o) => { const q = place(o.on, 'hold', o.y || 0), yaw = q.yaw + ((o.turn || 0) * PI) / 180, [pose, up, turn, tuck, high, words, name] = FIT[o.id], way = yaw + (turn * PI) / 2, [f, r] = MOVE[pose], s = Math.sin(way), c = Math.cos(way); return { id: o.id, at: new V(q.x, q.y + up, q.z), sit: new V(q.x + s * f + c * r, q.y + up, q.z + c * f - s * r), mid: new V(q.x, q.y + o.size[1], q.z), yaw, h: o.size[1], hx: o.size[0] / 2, hz: o.size[2] / 2, pose, way, tuck, high, words, name, done: this.game.noted('box_' + o.id) }; });
  }
  /** Is she standing in it, or over it? `more`: how far beside it */
  #over(b, p, more) { const x = p.x - b.at.x, z = p.z - b.at.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw); return Math.abs(x * c - z * s) < b.hx + more && Math.abs(x * s + z * c) < b.hz + more; }
  target(p) {
    const fly = !!p.host; let best = null, bd = 9; for (const b of this.list) { if (!this.#over(b, p.pos, fly ? 0.85 : 0.75) || p.pos.y - b.mid.y > (fly ? 0.9 : 0.6) || b.mid.y - p.pos.y > (fly ? 0.9 : 0.95)) continue; const dx = b.mid.x - p.pos.x, dz = b.mid.z - p.pos.z, d = p.pos.distanceTo(b.mid) * (1.6 - (0.6 * (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw))) / (Math.hypot(dx, dz) || 1)); if (d < bd) { bd = d; best = b; } }
    return best && { pos: best.mid, label: 'Get into the box', range: 1.7, weight: 0.1, act: () => this.enter(best, p) };
  }
  markers() { const left = this.list.filter((b) => !b.done); return (left.length ? left : this.list).map((b) => this.level.lead(b.mid, b.name)); }
  /** `walked`: she has jumped in on her own and stands in it already */
  enter(b, p, walked = false) {
    if (p.host) p.release(); this.b = b; this.t = 0; this.in = walked; this.from = p.pos.clone(); this.yaw0 = p.yaw; this.out = this.view = null; this.told = false; p.attach(this); if (!walked) this.game.audio.jump();
  }
  update(dt) {
    const p = this.cat; if (p.host || !p.grounded || p.speed > 0.4 || p.idle < 0.5 || this.game.state !== 'play') return; const b = this.list.find((k) => Math.abs(p.pos.y - k.at.y) < 0.16 && this.#over(k, p.pos, -0.05)); if (b) this.enter(b, p, true);
  }
  control(dt, p, input, mv) {
    const { b, level } = this, A = this.game.audio; this.t += dt; const t = this.t; if (this.out) return this.#leave(dt, p);
    if (!this.in) { // over the edge in an arc
      const u = clamp(t / 0.5), top = Math.max(b.mid.y + 0.22, this.from.y + 0.2); p.pos.lerpVectors(this.from, b.at, u); p.pos.y += Math.sin(u * PI) * Math.max(0.1, top - Math.max(this.from.y, b.at.y)); p.yaw = dampAngle(p.yaw, Math.atan2(b.at.x - this.from.x, b.at.z - this.from.z), 12, dt); p.pose = u < 0.5 ? 'rise' : 'fall'; p.hostSpeed = 0; if (u >= 1) { this.in = true; this.t = 0; this.yaw0 = p.yaw; level.sound.card(1); p.model.squash = 0.35; } return true;
    }
    if (!this.view && t > 0.5) this.#look(b);
    const to = t < 1.2 ? b.at : b.sit; p.pos.x = damp(p.pos.x, to.x, 6, dt); p.pos.z = damp(p.pos.z, to.z, 6, dt); p.pos.y = damp(p.pos.y, b.at.y, 12, dt); this.stands = true; if (b.tuck && t > 1.5) p.model.tuck = b.tuck;
    // Once round, as they do, and then down
    const turn = smooth(0.25, 1.75, t); let way = b.way - this.yaw0; way = Math.atan2(Math.sin(way), Math.cos(way)); if (way < 0) way += 2 * PI; p.yaw = this.yaw0 + way * turn; p.hostSpeed = t > 0.25 && t < 1.7 ? 0.8 : 0; p.pose = t < 1.75 ? 'stand' : b.pose; const n = Math.floor(t / 0.55); if (t < 1.8 && n !== this.n) level.sound.card(0.25); this.n = n;
    if (t > 2.7 && !this.told) { this.told = true; p.happy = 2; level.sound.card(0.4); this.#settled(b, p); } p.model.purr = damp(p.model.purr || 0, t > 2.7 ? 0.8 : 0, 2, dt);
    if (t > 0.5 && (mv.mag > 0.4 || input.hit('jump') || (t > 0.8 && input.hit('act')))) this.#off(p, mv); return true;
  }
  #settled(b, p) { if (b.done) { this.game.hud.pop(0, b.words, p.pos); return; } b.done = true; this.game.note('box_' + b.id); this.earn(5, b.words, p.pos); }
  /** From the front, a little to one side, and from high enough to see what is in the box: on the side that is nearer to where one looks from now, if there is room */
  #look(b) {
    const { rig } = this.game, look = b.sit.clone(); look.y += 0.24; const free = (w) => { const c = Math.cos(b.high), y = Math.sin(b.high); for (let d = 0.6; d <= 2.3; d += 0.15) { a.set(look.x + Math.sin(w) * c * d, look.y + y * d, look.z + Math.cos(w) * c * d); if (this.level.physics.solid(a.x, a.y, a.z, 0.1) || this.list.some((k) => k !== b && a.y < k.mid.y + 0.25 && this.#over(k, a, 0.2))) return false; } return true; }, far = (w) => Math.abs(Math.atan2(Math.sin(w - rig.yaw), Math.cos(w - rig.yaw)));
    const L = [0.6, -0.6, 0.15, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4].map((o) => b.way + o).filter(free).slice(0, 3).sort((x, y) => far(x) - far(y)); this.view = { look, yaw: L[0] ?? rig.yaw, pitch: b.high, dist: 2.3 };
  }
  /** Out of it again: the way she wants to go, or the nearest one with room for her */
  #off(p, mv) {
    const { b, level } = this, ph = level.physics, want = mv.mag > 0.4 ? Math.atan2(mv.x, mv.z) : p.yaw; let to = null; for (const d of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.6, -2.6, PI]) {
      const w = want + d, s = Math.sin(w), c = Math.cos(w); let r = 0.2; while (r < 1.5 && this.#over(b, a.set(b.at.x + s * r, 0, b.at.z + c * r), 0.25)) r += 0.05; a.set(b.at.x + s * r, b.mid.y + 0.12, b.at.z + c * r); let bad = this.list.some((k) => k !== b && this.#over(k, a, 0.2)); ph.touch(a.x, a.y + 0.25, a.z, 0.2, () => { bad = true; }); if (!bad) { to = a.clone(); this.way = w; break; }
    } if (!to) { to = b.mid.clone(); to.y += 0.1; this.way = want; } this.out = to; this.view = null; this.from.copy(p.pos); this.t = 0; this.game.audio.jump(); level.sound.card(0.6);
  }
  #leave(dt, p) {
    const { level } = this, u = clamp(this.t / 0.3), D = level.drift; p.pos.lerpVectors(this.from, this.out, u); p.pos.y += Math.sin(u * PI) * 0.12; p.yaw = dampAngle(p.yaw, this.way, 14, dt); p.pose = 'rise'; p.hostSpeed = 0; if (u < 1) return true;
    p.vel.set(Math.sin(this.way) * 1.6, 0.4, Math.cos(this.way) * 1.6); if (D.floating && D.weight < 0.5) { const v = p.vel.clone(); D.paddler.begin(p); D.paddler.v.copy(v); return true; } return false;
  }
  released(p) { this.view = null; p.model.purr = 0; p.hostSpeed = 0; }
}
