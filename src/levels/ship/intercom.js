import { Toy } from '../toy.js';
import { place } from './furnish.js';

/** Beside each open hatch there is a button to the engine room. Whoever presses it gets a pause without having to wait for the next one. */
export class Intercom extends Toy {
  constructor(level, deck) { super(level, 'intercom'); const q = place([1, 3.88, 0], deck, 0.78); this.deck = deck; this.pos = level.cat.pos.clone().set(q.x, q.y, q.z); this.yaw = q.yaw; }
  update(dt) { this.busy -= dt; }
  target(p) { return !(this.busy > 0) && p.pos.distanceTo(this.pos) < 1.9 && Math.hypot(p.pos.x, p.pos.z) > 3.75 && this.level.drift.phase === 'way' ? { pos: this.pos, label: 'Press the intercom', range: 1.9, weight: 0.2, act: () => this.#press(p) } : null; }
  markers() { return Math.abs(this.cat.pos.y - this.pos.y) < 3 ? [{ pos: this.pos, label: 'The intercom' }] : []; }
  #press(p) { p.swat(); this.busy = 3; const L = this.level, ok = L.drift.ready; this.level.sound.intercom(ok); this.game.hud.hint(`Engine room: "${ok ? 'All right. The engines rest in ten seconds.' : this.level.parting ? (this.level.farewell?.over ? 'Not now, the captain\u2019s speaking.' : 'Not now, there\u2019s a shuttle going out today.') : this.level.drift.count ? 'The engines have only just come back on. Ask again in a minute.' : 'The engines are about to rest anyway. Hold on to something.'}"`, 4); if (ok) L.later(1.5, () => { if (L.drift.ask() && this.deck === 'bridge') L.when?.dares(); }); }
}
