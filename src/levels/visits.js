import { clamp, dampAngle, smooth, wrapAngle } from '../core/util.js';
import { Toy } from './toy.js';

// Small surprises: what happens when a friend from a later level comes along to an earlier one. The pup meets a hen, Kevin meets the sheepdog.
// Nobody is told beforehand. There is no marker, no line in the lists and no hint, not even when the right friend is there. It begins by itself when she comes by with him, the friend begins it or somebody reacts to him, and when she walks on it is over.
//
// Each level has its own in a file visitors.js, with a list VISITS. One of them is
//   { id,                              a short name for the notes of the level: it has happened, and has been paid
//     who,                             the buddy it needs: 'pup', 'anole', 'kevin'. One that is made later, like the robot from the ship, only needs its name here
//     far, leash,                      it is over when she is further than that from the place, or from the buddy, in meters
//     apart,                           and from the buddy up or down, 0.9 if nothing is said
//     seat,                            true if it may also begin while she sits with somebody. Otherwise she has to be on her feet
//     rest,                            seconds before it may happen again
//     ready(visits, p, buddy),         gives { pos, ... } if it can begin now: the place, and whatever play() needs. Otherwise nothing
//     *play(s, at, visits) }           a scene like those in entities/pairs.js. `s.first`: it has not happened before. visits.won(...) when the best of it is over. What has been borrowed goes back in s.ends, `s.each` runs in every picture, and `s.quit = true` ends it at once
// The first time is the long one. Later on a small one may follow, as a greeting.
// If a second one is along on legs of his own, he goes to one side meanwhile and watches, see #aside.

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Visits extends Toy {
  /** `load` brings the file with the list. It is only fetched for somebody who has a buddy. */
  constructor(level, load) { super(level, 'visits'); this.load = load; this.list = []; this.wait = 1.5; }
  /** Another toy of this level */
  toy(id) { return this.level.toys.find((t) => t.id === id); }
  /** Is this buddy with her, and has nothing better to do? */
  free(k) { const b = this.game[k]; if (!b?.on || !b.group.visible) return false; if (k === 'anole') return b.mode === 'ride' || b.mode === 'bask'; return !b.held && b.gone <= 0 && (!b.job || b.loose === true) && !(b.fear > 0) && !(b.soaked > 0.6); }
  /** The best of it is over: points, the first time in this level. How often, over all levels, is counted in `said`. */
  won(points, label, pos) { const G = this.game, s = this.now; s.good = true; if (!s.first) return; G.note(s.id); G.said.add(s.id); G.treat(points, label, pos); }

  update(dt) {
    const G = this.game, p = this.cat, B = G.buddies; if (G.state !== 'play') return; if (!this.Scene) { if (B.list.length && !this.asked) { this.asked = true; Promise.all([this.load(), import('../entities/pairs.js')]).then(([m, P]) => { this.list = m.VISITS.map((o) => ({ ...o, cool: 0 })); this.Scene = P.Scene; }); } return; }
    for (const o of this.list) o.cool -= dt; if (this.now) { this.#run(this.now, dt); return; } if ((this.wait -= dt) > 0) return; this.wait = 0.2; if (!B.pairs || B.pairs.now || B.pairs.back) return;
    for (const o of this.list) { if (o.cool > 0 || (p.host && !o.seat) || !this.free(o.who)) continue; const at = o.ready(this, p, G[o.who]); if (at && this.play(o, at)) return; }
  }
  /** Begins one of them. For testing: level.visits.play(...) */
  play(o, at) {
    const G = this.game, b = G[o.who]; if (b.trail) b.act = null; const s = new this.Scene(G, [o.who], (S) => { S.first = !G.noted(o.id); return o.play(S, at, this); }); Object.assign(s, { o, id: o.id, at }); if (b.trail) { b.leash = o.leash || 14; b.apart = o.apart || 0.9; } else { b.lend(); s.put(s.her()); }
    this.now = s; if (s.gen.next().done) { this.now = null; s.over = true; for (const f of s.ends) f(); if (b.trail) s[o.who].undo(); else b.ride(); o.cool = 4; return false; } return true;
  }
  #run(s, dt) {
    const G = this.game, o = s.o, b = G[o.who], p = this.cat, P = G.buddies.pairs; s.dt = dt; P.rest = Math.max(P.rest, 14); /* nothing else for the two of them meanwhile */
    const off = s.quit || !b.on || !b.group.visible || b.fear > 0 || (b.trail ? b.job !== s[o.who].job : b.mode !== 'lent' && !s.good) || flat(p.pos, s.at.pos) > (o.far || 10); s.each?.(dt); if (off || s.gen.next().done) this.stop(); else this.#aside(s);
  }
  /** Two are along, and one of them is busy: the other one leaves them the stage. He goes a little to one side, where he does not stand in the picture, sits down and looks on. When she walks off he comes along. */
  #aside(s) {
    const G = this.game, p = this.cat, b = G[s.o.who], o = G.buddies.pack.find((k) => k !== b); if (!o || s.mate || o.held || o.gone > 0 || o.fear > 0 || (o.job && o.loose !== true) || p.speed > 1.6 || p.host || !p.grounded) return;
    let spot = null, from = null, bad = 0, next = 0, sat = 0, lost = 0, fast = 0; const how = { pose: 'stand', speed: 0, look: s.eye.clone() }, past = s.eye.clone(), act = b.trail ? b.pos : s.at.pos; s.mate = o; o.act = null;
    o.roam((dt) => {
      fast = p.speed > 1.8 ? fast + dt : 0; if (s.over || fast > 0.25 || o.fear > 0) { s.mate = null; return null; }
      if ((next -= dt) < 0) { next = 0.3; bad = spot && this.#blocks(spot, act, s.at.pos) ? bad + 0.3 : 0; if (!spot || bad > 0.5 || flat(from, p.pos) > 1.1 || lost > 0.4) { from = p.pos.clone(); spot = this.#corner(o, act, s.at.pos) || o.pos.clone(); bad = -1.5; lost = sat = 0; } }
      const d = flat(o.pos, spot); how.look.set(act.x, act.y + 0.3, act.z); if (d > 0.1 && lost < 0.4) { how.pose = 'stand'; how.speed = clamp(d * 2.6, 0.5, 3.2); lost = o.walk(o.round(spot, 0.7, past), how.speed, dt, true) ? 0 : lost + dt; sat = 0; return how; }
      sat += dt; how.speed = 0; o.yaw = dampAngle(o.yaw, Math.atan2(act.x - o.pos.x, act.z - o.pos.z), 4, dt); how.pose = sat > 0.7 ? 'sit' : 'stand'; return how;
    }, 8);
  }
  /** Would somebody at q stand between the camera and her, or one of those two places? */
  #blocks(q, a, b) { const c = this.game.camera.position, w = Math.atan2(q.x - c.x, q.z - c.z), d = Math.hypot(q.x - c.x, q.z - c.z); return d < 0.7 || [this.cat.pos, a, b].some((k) => d < flat(c, k) + 0.25 && Math.abs(wrapAngle(Math.atan2(k.x - c.x, k.z - c.z) - w)) < Math.atan(0.42 / d) + 0.1); }
  /** A place near her where he is in nobody's way */
  #corner(o, a, b) {
    const p = this.cat.pos; let best = null, bd = 1e9; for (const r of [1.1, 1.5, 2]) for (let i = 0; i < 16; i++) {
      const w = i * Math.PI / 8, q = { x: p.x + Math.sin(w) * r, z: p.z + Math.cos(w) * r }, y = o.footing(q.x, q.z, p.y); if (y === null || flat(q, a) < 1 || flat(q, b) < 1 || !o.free(q.x, q.z)) continue; const k = flat(q, o.pos) + r * 0.3 + (this.#blocks(q, a, b) ? 6 : 0) + 1.5 * smooth(1, 0.2, this.#off(q, p, a)) + 3 * smooth(2.6, 1.6, flat(q, this.game.camera.position)); /* close to the camera he would be the biggest thing in the picture */ if (k < bd) { const v = o.pos.clone().set(q.x, y, q.z); if (o.open(o.pos, v)) { bd = k; best = v; } }
    } return best;
  }
  /** How far q is from the straight line between a and b */
  #off(q, a, b) { const x = b.x - a.x, z = b.z - a.z, u = clamp(((q.x - a.x) * x + (q.z - a.z) * z) / (x * x + z * z || 1)); return Math.hypot(a.x + x * u - q.x, a.z + z * u - q.z); }

  /** Over, one way or the other. Everybody goes back to where he belongs. */
  stop() { const s = this.now, p = this.cat, A = this.game.anole; if (!s) return; this.now = null; s.over = true; for (const f of s.ends) f(); if (p.gaze === s.eye) p.gaze = null; s.o.cool = s.good ? s.o.rest || 90 : 25; if (s.o.who === 'anole' && A.mode === 'lent') { if (A.on && !p.host && A.group.position.distanceTo(p.pos) > 1.6) A.down(); else A.ride(); } }
}
