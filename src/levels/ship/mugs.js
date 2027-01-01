import * as THREE from 'three';
import { Toy } from '../toy.js';
import { ROOMS, place } from './furnish.js';
import { thing } from './things.js';

const V = THREE.Vector3, v = new V(), w = new V(), UP = new V(0, 1, 0), NAME = { tape: 'roll of tape', torch: 'flashlight', carton: 'parcel', pot: 'teapot', wool: 'ball of wool' };

/**
 * Six mugs, each on a round mat that holds it while the ship drifts. She pushes one off its mat: under way it falls to the floor, and while the engines rest it hangs in the air until they start again.
 * Two things count, once for each mug: that it hangs in the air after a push of hers, and that it comes down, off the table or at the end of a pause. A mug that has fallen before floats in the next pause like everything else, so there is always one to push.
 * The same paw bats whatever else lies or floats about.
 */
export class Mugs extends Toy {
  constructor(level) {
    super(level, 'mugs'); this.list = ROOMS.mugs.map((q, i) => { const [m, how] = thing('mug', level.picture, 'commons'), at = place(q.on, 'commons', q.y), s = Math.sin(at.yaw) * q.to, c = Math.cos(at.yaw) * q.to; m.position.set(at.x, at.y + how.h[1], at.z); m.rotation.y = Math.random() * 6; level.scene.add(m); const o = level.loose.add(m, how); o.held = o.mat = true; o.edge = new V(s, 0, c); o.name = q.name; o.i = i; o.up = this.game.noted('mug_up' + i); o.down = this.game.noted('mug_down' + i); return o; });
  }
  /** Off its mat, one way or another */
  #free(o) { if (!o.mat) return; o.mat = o.held = false; this.level.loose.wake(o); this.level.sound.rip(); }
  target(p) {
    const fly = p.host === this.level.drift.paddler, y = p.pos.y + (fly ? 0.3 : 0.25); let best = null, bs = 1.9; for (const o of this.level.loose.list) {
      if (o.kind === 'cheese' || o.kind === 'ball' || o.kind === 'pillow') continue; /* they belong to other toys */
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, up = o.pos.y - y; if (Math.abs(up) > (fly ? 1.1 : 0.62)) continue; const flat = Math.hypot(dx, dz), d = fly ? Math.hypot(flat, up) : flat; if (d > (fly ? 1.25 : 0.95)) continue; const s = d * (1.5 - (0.5 * (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw))) / (flat || 1)) + (o.kind === 'mug' ? 0 : 0.5); /* what is in front of her comes first */ if (s < bs) { bs = s; best = o; }
    } if (!best) return null; const mug = best.kind === 'mug'; return { pos: best.pos, label: mug ? 'Push the mug' : `Bat the ${NAME[best.kind] || best.kind}`, range: 1.3, weight: mug ? (best.pos.y > 29 ? 0.7 : 0) /* on the bridge the captain comes first */ : 0.6, act: () => this.#push(best, p, fly) };
  }
  #push(o, p, fly) {
    const { level, game } = this, D = level.drift, mat = o.mat; p.yaw = fly ? p.yaw : Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z); p.swat(); this.#free(o); level.loose.wake(o); v.set(o.pos.x - p.pos.x, 0, o.pos.z - p.pos.z).normalize();
    if (D.weight < 0.4) { const y = game.rig.yaw, side = (o.pos.x - p.pos.x) * Math.cos(y) - (o.pos.z - p.pos.z) * Math.sin(y); v.applyAxisAngle(UP, side < 0 ? 0.6 : -0.6); /* a little to the side, or she would hide it */ o.v.copy(v).multiplyScalar(mat ? 0.36 : 0.75).setY(mat ? 0.2 : 0.12 + (o.pos.y - p.pos.y - 0.3) * 0.5); o.w.set(Math.random() * 1.6 - 0.8, Math.random() * 1.6 - 0.8, Math.random() * 1.6 - 0.8); if (o.kind === 'mug') this.#hangs(o); return; }
    // Under way it slides over the edge, or a little further on the floor
    if (o.kind === 'mug') { o.mine = true; o.from = o.pos.y; } if (mat || o.pos.y - level.physics.ground(o.pos.x, o.pos.z, o.pos.y - 0.3).y > 0.3) { if (mat && o.edge) v.copy(o.edge); /* the mugs on other decks have none */ o.v.copy(v).multiplyScalar(1.5).setY(0.25); } else o.v.copy(v).multiplyScalar(o.round ? 1.9 : 1.5).setY(o.round ? 0.2 : 0.7); o.w.set(v.z * 3, 0, -v.x * 3);
  }
  #hangs(o) { o.mine = true; o.from = null; if (o.up) return; o.up = true; this.game.note('mug_up' + o.i); this.earn(2, 'It hangs in the air', o.pos.clone()); }
  update(dt) {
    const { level } = this, D = level.drift, p = this.cat, fly = p.host === D.paddler, q = fly ? D.paddler.v : p.vel; for (const o of this.list) {
      if (o.mat) { v.set(p.pos.x, p.pos.y + (fly ? 0.3 : 0.24), p.pos.z); w.copy(o.pos).sub(v); if (w.length() < 0.28 + o.r && q.dot(w) > 0.02) this.#free(o); continue; } // she has walked into it
      if (o.mine && D.weight > 0.5 && (o.floor || o.still) && (o.from == null || o.pos.y < o.from - 0.3)) { o.mine = false; if (o.down) continue; o.down = true; this.game.note('mug_down' + o.i); this.earn(2, 'And down it comes', o.pos.distanceTo(p.pos) < 7 ? o.pos.clone() : p.pos); if (o.from != null && !this.told) { this.told = true; level.later(1, () => this.game.hud.hint('While the engines rest, it wouldn\u2019t fall', 5)); } }
    }
  }
  markers() { const undone = this.list.filter((o) => !o.up), l = undone.length ? undone : this.list; return l.map((o) => this.level.lead(o.pos, o.mat ? o.name : 'A mug')); }
}
