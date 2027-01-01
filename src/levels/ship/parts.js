import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Glow } from '../beach/glow.js';
import { Toy } from '../toy.js';
import { onRing, spot } from './below.js';

// Eight parts that have been drawn to the ring, because it is a magnet while the engines run. When they rest, the parts come off and hang in the air in front of it. A push from the cat, and one sails across the room to the bins over the workbench.
// eng_p0 to eng_p7: which of them are back.

const V = THREE.Vector3, Y = new V(0, 1, 0), q = new THREE.Quaternion(), w = new V(), PI = Math.PI;
/** What it is, on which side of the ring (degrees), how far up (180 is the side to the room, 90 the top), and how far out: some of them lie on the quilted cloth */
const LIST = [['bignut', -58, 192, 0.022], ['toothed', -41, 158, 0.09], ['bolt', -33.8, 206, 0.024], ['wrench', -18, 164, 0.09], ['toothed', 12, 200, 0.09], ['bignut', 33.8, 154, 0.022], ['bolt', 42, 190, 0.105], ['bignut', 58, 160, 0.022]];
export const CARD = () => ({ id: 'parts', name: 'Eight lost parts', hint: 'They stick to the big ring in the engine room, and only come off while the engines rest', cap: 18, got: 0 });

export class Parts extends Toy {
  constructor(level) { super(level, 'parts'); const G = this.game; this.list = LIST.map(([k, t, f, d], i) => ({ k, i, on: onRing(t, f, d), n: onRing(t, f, 1).sub(onRing(t, f, 0)), bin: spot('bench', -1.0 + (i % 5) * 0.24 + (i > 4 ? 0.05 : -0.03), 1.262, 0.24).at, in: G.noted('eng_p' + i), u: 0, ph: i * 1.7, pos: new V() })); this.yes = G.noted('eng_parts') || this.count > 0;
    level.log.add({ id: 'ship:parts', title: 'Eight lost parts', from: 'Tomek', act: 'parts', about: 'The ring in the engine room is a magnet while the engines run. Eight parts have ended up on it, and they only come off while the engines rest.', begun: () => this.yes, done: () => this.over, offer: () => !this.yes && G.noted('eng_asked'), take: () => this.take(), count: () => [this.count, 8], next: () => (level.drift.phase === 'drift' ? 'Float up to one of the parts and give it a push' : 'Lean on the lever in the engine room, so that the parts come off the ring'), marks: () => this.#marks() }); }
  get count() { return this.list.filter((o) => o.in).length; }
  get over() { return this.count === 8; }
  take() { this.yes = true; this.game.note('eng_parts'); this.level.log.began('ship:parts'); }
  join(group) {
    for (const o of this.list) { const m = (o.m = this.level.picture.piece(o.k, 'engines')); m.matrixAutoUpdate = true; m.scale.setScalar(o.k === 'wrench' ? 1.1 : 1.35); if (o.k === 'bolt') m.quaternion.setFromUnitVectors(Y, w.set(o.n.z, 0.3, -o.n.x).normalize()); else m.quaternion.setFromUnitVectors(Y, o.n); o.lie = m.quaternion.clone(); group.add(m); o.glow = new Glow(this.level.scene, undefined, { r: 0.17, k: 0.8, front: 0.12 }); o.pos.copy(o.on); if (o.in) this.#puts(o); else m.position.copy(o.on); }
  }
  #puts(o) { o.fly = null; o.pos.copy(o.bin); o.m.position.copy(o.bin); o.m.quaternion.setFromEuler(new THREE.Euler(0.3 * Math.sin(o.ph), o.ph, 0.25)); }
  #push(o) {
    const G = this.game, p = this.cat; if (o.in) return; if (!this.yes) this.take(); p.swat(); o.in = true; G.note('eng_p' + o.i); o.fly = { t: 0, a: Math.atan2(o.pos.x, o.pos.z), d: Math.hypot(o.pos.x, o.pos.z), y: o.pos.y }; o.fly.b = Math.atan2(o.bin.x, o.bin.z); o.fly.e = Math.hypot(o.bin.x, o.bin.z); o.fly.secs = 1.1 + Math.abs(o.fly.b - o.fly.a) * 1.0; G.audio.tone({ f: 1180 + 90 * o.i, t: 0.5, g: 0.05, wet: 1, a: 0.002 }); G.audio.tone({ f: 2710, t: 0.2, g: 0.02, wet: 1, a: 0.002 });
    const all = this.over; this.earn(all ? 4 : 2, all ? 'All eight' : `${this.count} of 8`, o.pos.clone()); if (!all) return this.level.log.moved('ship:parts'); G.audio.fanfare?.(); this.level.log.ended('ship:parts'); this.level.engines.tomek.thanks();
  }
  update(dt) {
    const D = this.level.drift, off = D.weight < 0.35, t = shared.uTime.value, c = D.paddler.c, fly = this.cat.host === D.paddler; for (const o of this.list) {
      if (!o.m) return; const F = o.fly; if (F) { const u = clamp((F.t += dt) / F.secs), k = smooth(0, 1, u), a = F.a + (F.b - F.a) * k, d = F.d + (F.e - F.d) * k - 1.4 * Math.sin(u * PI) * Math.min(1, Math.abs(F.b - F.a)), y = F.y + (o.bin.y - F.y) * k + 0.35 * Math.sin(u * PI); o.pos.set(Math.sin(a) * d, y, Math.cos(a) * d); o.m.position.copy(o.pos); o.m.rotateX(dt * 3.4); o.m.rotateZ(dt * 1.9); if (u >= 1) { this.#puts(o); this.#clink(o, 0.05); } }
      else if (!o.in) {
        const was = o.u; o.u = off ? damp(o.u, 1, 0.9, dt) : Math.max(0, o.u - dt * 2.6); const s = t * 0.5 + o.ph, u = o.u; o.pos.copy(o.on).addScaledVector(o.n, u * (0.62 + 0.10 * Math.sin(s))); o.pos.y += u * 0.12 * Math.sin(s * 0.7 + 1); w.set(o.n.z, 0, -o.n.x); o.pos.addScaledVector(w, u * 0.16 * Math.sin(s * 0.6)); o.m.position.copy(o.pos); if (u > 0.02) { o.m.rotateX(dt * 0.5 * u); o.m.rotateY(dt * 0.35 * u); if (!off) o.m.quaternion.slerp(o.lie, 1 - Math.exp(-9 * dt)); } else if (was > 0.02) { o.m.quaternion.copy(o.lie); o.pos.copy(o.on); this.#clink(o, 0.04); }
        if (fly && u > 0.4 && c.distanceTo(o.pos) < 0.45) this.#push(o);
      } o.glow.at(o.pos, this.yes && !o.in && this.level.engines.here, dt);
    }
  }
  #clink(o, g) { if (!this.level.engines.here) return; const A = this.game.audio; A.from?.(o.pos, () => { A.tone({ f: 940 + 70 * o.i, t: 0.16, g, wet: 1, a: 0.002 }); A.tone({ f: 2500, t: 0.07, g: g * 0.4, wet: 1, a: 0.002 }); }); }
  target(p) { const D = this.level.drift; if (p.host !== D.paddler || D.phase !== 'drift') return null; let best = null, m = 1.5; for (const o of this.list) { if (o.in || !o.m || o.u < 0.3) continue; const d = D.paddler.c.distanceTo(o.pos); if (d < m) { m = d; best = o; } } return best && { pos: best.pos, label: 'Give it a push', range: 1.8, weight: -1.2, act: () => this.#push(best) }; }
  #marks() { const L = this.level, E = L.engines; if (L.drift.phase !== 'drift') { const k = L.lead(E.knob.clone(), 'The lever in the engine room'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.3, label: k.label }]; } const l = this.list.filter((o) => !o.in), e = this.cat.pos; if (!l.length) return []; const o = l.reduce((x, y) => (y.pos.distanceToSquared(e) < x.pos.distanceToSquared(e) ? y : x)), k = L.lead(o.pos.clone(), 'One of the parts'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 0.9, label: k.label }]; }
  markers() { return this.yes && !this.over ? this.#marks().map((k) => ({ pos: new V(k.x, k.y, k.z), label: k.label })) : []; }
}
