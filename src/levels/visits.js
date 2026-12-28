import { Toy } from './toy.js';

// Small surprises: what happens when a friend from a later level comes along to an earlier one. The pup meets a hen, Kevin meets the sheepdog.
// Nobody is told beforehand. There is no marker, no line in the lists and no hint, not even when the right friend is there. It begins by itself when she comes by with him, the friend begins it or somebody reacts to him, and when she walks on it is over.
//
// Each level has its own in a file visitors.js, with a list VISITS. One of them is
//   { id,                              a short name for the notes of the level: it has happened, and has been paid
//     who,                             the buddy it needs: 'pup', 'anole', 'kevin'. One that is made later, like the robot from the ship, only needs its name here
//     far, leash,                      it is over when she is further than that from the place, or from the buddy, in meters
//     rest,                            seconds before it may happen again
//     ready(visits, p, buddy),         gives { pos, ... } if it can begin now: the place, and whatever play() needs. Otherwise nothing
//     *play(s, at, visits) }           a scene like those in entities/pairs.js. `s.first`: it has not happened before. visits.won(...) when the best of it is over. What has been borrowed goes back in s.ends, `s.each` runs in every picture
// The first time is the long one. Later on a small one may follow, as a greeting.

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
    for (const o of this.list) o.cool -= dt; if (this.now) { this.#run(this.now, dt); return; } if ((this.wait -= dt) > 0) return; this.wait = 0.2; if (p.host || !B.pairs || B.pairs.now || B.pairs.back) return;
    for (const o of this.list) { if (o.cool > 0 || !this.free(o.who)) continue; const at = o.ready(this, p, G[o.who]); if (at && this.play(o, at)) return; }
  }
  /** Begins one of them. For testing: level.visits.play(...) */
  play(o, at) {
    const G = this.game, b = G[o.who]; if (b.trail) b.act = null; const s = new this.Scene(G, [o.who], (S) => { S.first = !G.noted(o.id); return o.play(S, at, this); }); Object.assign(s, { o, id: o.id, at }); if (b.trail) b.leash = o.leash || 14; else { b.lend(); s.put(s.her()); }
    this.now = s; if (s.gen.next().done) { this.now = null; s.over = true; for (const f of s.ends) f(); if (b.trail) s[o.who].undo(); else b.ride(); o.cool = 4; return false; } return true;
  }
  #run(s, dt) {
    const G = this.game, o = s.o, b = G[o.who], p = this.cat, P = G.buddies.pairs; s.dt = dt; P.rest = Math.max(P.rest, 14); /* nothing else for the two of them meanwhile */
    const off = !b.on || !b.group.visible || b.fear > 0 || (b.trail ? b.job !== s[o.who].job : b.mode !== 'lent' && !s.good) || flat(p.pos, s.at.pos) > (o.far || 10); s.each?.(dt); if (off || s.gen.next().done) this.stop();
  }
  /** Over, one way or the other. Everybody goes back to where he belongs. */
  stop() { const s = this.now, p = this.cat, A = this.game.anole; if (!s) return; this.now = null; s.over = true; for (const f of s.ends) f(); if (p.gaze === s.eye) p.gaze = null; s.o.cool = s.good ? s.o.rest || 90 : 25; if (s.o.who === 'anole' && A.mode === 'lent') { if (A.on && !p.host && A.group.position.distanceTo(p.pos) > 1.6) A.down(); else A.ride(); } }
}
