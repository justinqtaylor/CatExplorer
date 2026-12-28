import * as THREE from 'three';
import { Toy } from '../toy.js';
import { R, apart, heightTo } from './ball.js';

// What a buddy could find on the small world, and what the cat alone would walk past. So far nothing is hidden: this is only the place for it.
//
// To hide something, from anywhere in the level:
//   level.finds.hide({ d: at(340, 12), who: ['pup', 'kevin'], reach: 6, found: (buddy, spot, id) => { ... } })
//     d      where it is: a direction from the middle of the ball, like every place on it. It must be somewhere the cat can walk to
//     who    who notices it: the short names from core/buddies.js. A nose (pup, kevin), small enough for a crack (anole), or later a robot
//     reach  how near that buddy has to come, in meters along the ground
//     found  called once. `spot` is the place in her world, so buddy and hud can point at it. If it returns false, it has not been found yet
//   level.finds.near('pup') says what is next for one of them and how far away it is, for example to let the buddy look that way.
// A buddy that rides along on her counts as well, and so does every buddy that is added to core/buddies.js later.

const d = new THREE.Vector3();
export class Finds extends Toy {
  constructor(level) { super(level, 'finds'); this.list = []; this.t = 0; }
  hide(o) { this.list.push({ reach: 6, ...o }); return o; }
  /** The buddies who are with her right now: [short name, buddy]. */
  get here() { const B = this.game.buddies; return (B?.all || []).map((k) => [k, this.game[k]]).filter(([, b]) => b?.on && b.group?.visible); }
  /** Where a buddy is, as a direction on the ball. */
  #at(b) { const p = b.pos || b.group.position; return this.level.frame.ball(p.x, p.y, p.z, d).normalize(); }
  near(id) { const b = this.here.find(([k]) => k === id)?.[1]; if (!b) return null; let best = null; for (const o of this.list) if (o.who.includes(id)) { const m = apart(this.#at(b), o.d); if (!best || m < best.m) best = { o, m }; } return best; }
  update(dt) {
    if (!this.list.length || (this.t -= dt) > 0) return; this.t = 0.3;
    for (const [k, b] of this.here) for (const o of [...this.list]) if (o.who.includes(k) && apart(this.#at(b), o.d) < o.reach) { const spot = this.level.frame.here(d.copy(o.d).multiplyScalar(R + heightTo(o.d.x, o.d.y, o.d.z)), new THREE.Vector3()); if (o.found(b, spot, k) !== false) this.list.splice(this.list.indexOf(o), 1); }
  }
}
