import { clamp } from '../../core/util.js';
import { P, STEP, TAN } from './plan.js';

/** Across the shaft there is a net at every deck, so that nobody falls far. They are drawn aside before the engines stop, and are back before the weight is. */
export class Nets {
  constructor(level) {
    this.level = level; this.open = 0; const R = P.shaft.hole; this.list = P.decks.slice(1).map((k) => ({ y: k.y - 0.05, walls: Array.from({ length: 6 }, (_, i) => { const c = level.physics.addBox({ x: 0, z: 0, hx: R * TAN + 0.02, hz: R + 0.03, yaw: i * STEP, bottom: k.y - 0.09, top: k.y - 0.05, tag: 'nocam' }); c.hidden = true; c.foot = 'soft'; return c; }) }));
  }
  update(dt) {
    const d = this.level.drift, want = (d.phase === 'warn' && d.left < 2.2) || (d.phase === 'drift' && d.left > 3); this.open = clamp(this.open + (want ? dt : -dt) / 1.8); const shut = this.open < 0.35 && !(d.phase === 'warn' && want);
    for (const n of this.list) { for (const w of n.walls) w.on = shut || (d.phase === 'warn' && d.left > 0.05); if (n.mesh) { const s = 1 - this.open * 0.9; n.mesh.scale.set(1, 1, s); n.mesh.position.z = -this.open * 1.9; } }
  }
}
