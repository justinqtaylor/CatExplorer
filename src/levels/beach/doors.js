import * as THREE from 'three';
import { Toy } from '../toy.js';

// The houses where people live. Their doors are shut, and a cat that tries one is told so. The few that can be gone into are built by hand and are not in this list.

const V = THREE.Vector3, NEAR = 1.35, SAY = 'Private, no trespassing. Try a different house';

export class Doors extends Toy {
  /** list: { x, y, z: the doorstep, yaw: which way the door looks }. More can be added at any time. */
  constructor(level, list = []) { super(level, 'doors'); this.list = []; this.rest = 0; for (const d of list) this.add(d); }
  add({ x, y, z, yaw }) { const d = { x, y, z, yaw, at: new V(x, y + 0.75, z), out: new V(Math.sin(yaw), 0, Math.cos(yaw)) }; this.list.push(d); return d; }
  update(dt) { this.rest -= dt; }
  /** The one she stands in front of, on the outside and looking at it. */
  target(p) {
    if (p.host || this.rest > 0) return null; let best = null, bd = NEAR; for (const d of this.list) { const dx = p.pos.x - d.x, dz = p.pos.z - d.z; if (Math.abs(dx) > 2 || Math.abs(dz) > 2 || Math.abs(p.pos.y - d.y) > 0.7) continue; const out = dx * d.out.x + dz * d.out.z, l = Math.hypot(dx, dz); if (out > 0.05 && l < bd && Math.sin(p.yaw) * d.out.x + Math.cos(p.yaw) * d.out.z < 0.3) { bd = l; best = d; } }
    return best && { pos: best.at, label: 'Try the door', range: NEAR + 1, act: () => this.#try(best, p) };
  }
  #try(d, p) {
    const A = this.game.audio; p.yaw = Math.atan2(d.x - p.pos.x, d.z - p.pos.z); p.swat(); this.rest = 1.2; for (const [t, f] of [[0.12, 190], [0.21, 165]]) { A.tone({ f, f1: f * 0.6, t: 0.07, g: 0.09, type: 'triangle', delay: t }); A.hiss({ f0: 900, f1: 400, t: 0.05, g: 0.05, q: 1.2, delay: t }); }
    this.level.later(0.35, () => { if (this.game.state === 'play') this.game.hud.hint(SAY, 3.5); });
  }
}
