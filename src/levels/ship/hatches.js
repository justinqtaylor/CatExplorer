import { Vector3 } from 'three';
import { Toy } from '../toy.js';
import { DECK, LIVE, P, STEP } from './plan.js';

const AT = 8.1; // how far out the hatches at both ends of a room are

/** The hatches that are closed, at the shaft and at both ends of a room. The bridge has none at its ends, and neither do the rooms that open later. She can scratch at them, and hears that there is something behind, and what it is called */
export class Hatches extends Toy {
  constructor(level) {
    super(level, 'hatches'); this.list = P.decks.filter((k) => !k.open).map((k) => ({ k, pos: new Vector3(0, k.y + 0.7, P.shaft.in + 0.05), text: `Deck ${k.n}, ${k.name}. ${k.lock ? 'It\u2019s locked. The captain decides who goes in' : 'This hatch is closed'}` })); this.wait = 0;
    for (const n of LIVE) if (n !== 'bridge' && !DECK[n].later) for (const s of [-1, 1]) { const a = s * (P.rooms[n].n + 0.5) * STEP; this.list.push({ pos: new Vector3(Math.sin(a) * AT, DECK[n].y + 0.7, Math.cos(a) * AT), text: 'This hatch is closed' }); }
  }
  update(dt) { this.wait -= dt; }
  target(p) { if (this.wait > 0) return null; const h = this.list.find((k) => !k.k?.open && Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) < 1.15 && Math.abs(k.pos.y - 0.5 - p.pos.y) < 1.1); return h ? { pos: h.pos, label: 'Scratch at the hatch', range: 1.2, weight: 0.5, act: () => { this.wait = 1.2; if (!p.host) p.yaw = Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z); p.swat(); this.level.sound.hatch(); this.game.hud.hint(h.k?.lock && this.level.garden?.free ? 'The lock\u2019s opening, but it takes a moment' : h.text, 3); } } : null; }
}
