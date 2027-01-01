import { Vector3 } from 'three';
import { clamp, damp, dampAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK, P, deckAt } from './plan.js';
import { riders } from './pals.js';
import { Telling } from './talk.js';
import { LIFT } from './cameos.js';
import { TIMES } from './drift.js';

const L = P.lift, MID = (L.z0 + L.z1) / 2, FAST = 1.9, PULL = 1.3;
/** What a deck is called in the lift */
const NAME = (k) => (k.key === 'engines' ? 'engine room' : k.name.toLowerCase());

/** The small open lift in the shaft. It comes to every deck when it is called, and from inside there are two buttons beside the gate: one deck up and one deck down, of those that are open. Where both lead somewhere she is asked which one. */
export class Lift extends Toy {
  constructor(level) {
    super(level, 'lift'); this.tell = new Telling(level); this.exit = 'Leave'; this.stands = true; this.y = DECK.hold.y; this.v = 0; this.to = null; const ph = level.physics, box = (o) => ph.addBox({ x: 0, z: MID, hx: L.hx + 0.02, hz: (L.z1 - L.z0) / 2 + 0.02, tag: 'nocam', moves: true, ...o }); this.floor = box({ bottom: this.y - 0.1, top: this.y }); this.floor.foot = 'hard'; this.roof = box({ bottom: 0, top: 0 });
    this.gates = P.decks.map((k) => ({ k, open: 0, wall: ph.addBox({ x: L.hx + 0.04, z: MID, hx: 0.02, hz: (L.z1 - L.z0) / 2 + 0.06, bottom: k.y, top: k.y + L.gate, tag: 'nocam' }) })); this.#set();
  }
  #set() { this.floor.b0 = this.floor.b1 = this.y - 0.1; this.floor.t0 = this.floor.t1 = this.y; this.roof.b0 = this.roof.b1 = this.y + 2.14; this.roof.t0 = this.roof.t1 = this.y + 2.2; }
  get deck() { return this.v || this.to ? null : deckAt(this.y + 0.1); }
  /** The next open room above a deck, and the one below it */
  ways(here) { const open = P.decks.filter((k) => k.open); return [open.find((k) => k.y > here.y + 1), open.filter((k) => k.y < here.y - 1).pop()]; }
  /** Is she, or anybody else, inside? */
  aboard(q, more = 0) { return Math.abs(q.x) < L.hx + more && q.z > L.z0 - more && q.z < L.z1 + more && q.y > this.y - 0.3 && q.y < this.y + 2.1; }
  /** Is there still time for the whole way before nothing has any weight? */
  time(k) { const D = this.level.drift; return D.phase === 'way' && D.left + TIMES.warn > Math.abs(k.y - this.y) / FAST + 3.5; }
  go(k) { if (this.to || !this.time(k)) return false; this.to = k; this.level.sound.gate(true); return true; }
  /** The same with a paw. If it's too late for the ride, she's told why nothing happens */
  press(k) { if (!this.go(k) && !this.to) this.game.hud.hint('The engines are about to rest, so the lift is waiting. It runs again as soon as they are back on.'); }
  /** Up or down? She stands there until she has pressed one of the two, or walks away */
  #ask(p, here) { const to = P.decks.filter((k) => k.open && k !== here).reverse().map((k) => ({ label: `${k.y > here.y ? 'Up' : 'Down'} to the ${NAME(k)}`, then: () => { this.next = k; } })); this.t = 0; this.next = null; this.free = false; p.attach(this); this.tell.begin([{ ask: to[0].label[0] !== to.at(-1).label[0] ? 'Up or down?' : 'Which deck?', answers: to }], { who: () => 'The lift', face: () => LIFT }); this.tell.on.wait = 0; }
  control(dt, p, input, mv) { this.t += dt; p.pose = 'stand'; p.hostSpeed = 0; this.tell.update(dt, input); if (this.t > 0.3 && input.hit('act')) this.tell.click(); if (mv.mag < 0.2) this.free = true; return !!this.tell.on && !this.next && !(this.t > 0.3 && (input.hit('jump') || (this.free && Math.abs(input.move.x) > 0.5 && Math.abs(input.move.y) < 0.5))); }
  released(p) { const k = this.next; this.next = null; this.tell.stop(); p.vel.set(0, 0, 0); if (k) this.press(k); }
  target(p) {
    if (this.to || this.level.drift.phase !== 'way') return null; const here = deckAt(p.pos.y); if (this.aboard(p.pos)) { const [up, down] = this.ways(here), at = (z) => new Vector3(L.hx - 0.1, this.y + 0.9, z), k = up || down; return (up && down) || P.decks.filter((k) => k.open).length > 3 ? { pos: at(MID), label: 'Press a button in the lift', range: 2, act: () => this.#ask(p, here) } : { pos: at(up ? L.z1 - 0.15 : L.z0 + 0.15), label: `Ride ${up ? 'up' : 'down'} to the ${NAME(k)}`, range: 2, act: () => this.press(k) }; }
    if (this.deck === here || Math.abs(p.pos.y - here.y) > 0.6) return null; const at = new Vector3(L.hx + 0.1, here.y + 0.9, L.z1 + 0.05); return Math.hypot(at.x - p.pos.x, at.z - p.pos.z) < 1.5 ? { pos: at, label: 'Call the lift', range: 1.5, act: () => this.press(here) } : null;
  }
  markers() { const k = deckAt(this.cat.pos.y); return [{ pos: new Vector3(L.hx, k.y + 1, MID), label: 'The lift' }]; }
  update(dt) {
    // The gate shuts first, and not on anybody's tail
    const here = this.gates.find((g) => Math.abs(g.k.y - this.y) < 0.02), arrived = this.to && Math.abs(this.to.y - this.y) < 0.002, p = this.cat.pos, door = this.late > this.level.time || Math.abs(p.x - L.hx - 0.04) < 0.24 && p.z > L.z0 - 0.3 && p.z < L.z1 + 0.3; if (arrived) { this.y = this.to.y; this.to = null; this.v = 0; this.level.sound.arrive(); this.level.later(0.15, () => this.level.sound.gate(false)); }
    if ((this.to || this.soon) && !this.v && this.aboard(p) && !this.cat.host) p.x -= Math.min(1.1 * dt, Math.max(0, p.x - L.hx + 0.37)); // whoever presses the button right behind the gate goes a step further in, or it would wait for her without a word, and the edge of the gallery would be in the way of the view
    if (this.to) riders(this.level, this);
    for (const g of this.gates) { const want = g === here && !this.to ? 1 : 0; if (want || !(door && Math.abs(p.y - g.k.y) < 1.5)) g.open = clamp(g.open + (want ? dt : -dt) * 1.8); g.wall.on = g.open < 0.6; }
    if (this.to && (!here || here.open <= 0 || this.v)) { const d = this.to.y - this.y, top = Math.min(FAST, Math.sqrt(2 * PULL * Math.abs(d)) + 0.04); this.v = Math.min(Math.abs(this.v) + PULL * dt, top) * Math.sign(d); const s = this.v * dt; this.y = Math.abs(s) >= Math.abs(d) ? this.to.y : this.y + s; }
    // On the way, and as soon as it is clear that there will be one (`soon`: somebody else rides), the view comes round to the open middle of the shaft, or every gallery would push it
    const rig = this.game.rig; if ((this.to || this.soon) && rig && rig.idle > 0.5 && !this.cat.host && this.aboard(this.cat.pos)) { rig.yaw = dampAngle(rig.yaw, 0, this.v ? 2.6 : 3.6, dt); rig.pitch = damp(rig.pitch, 0.2, 2, dt); }
    this.#set(); if (this.car) { this.car.position.y = this.y; for (const g of this.gates) if (g.mesh) g.mesh.scale.z = 1 - g.open * 0.88; } this.hum = damp(this.hum || 0, Math.abs(this.v) / FAST, 6, dt);
  }
}
export { MID };
