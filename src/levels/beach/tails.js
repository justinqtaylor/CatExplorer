import * as THREE from 'three';
import { DOWN, Humpback, TAILS, tailOn } from '../../entities/humpback.js';
import { clamp, lerp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { SEA } from './layout.js';

// For a cat that has been on the whale watch in Provincetown and has learned to tell the whales there by their tails: from the iron pot on Taylor's Hill she sees one of them again, with a calf. That is how it really is. The humpbacks that feed off Cape Cod in summer swim to the warm water round these islands in winter and have their calves there, and some of them have been recognized off Salt Cay by their tails.
// Nothing in the game points to it. Which whale it is stays the same for everybody: the one with the keyhole.

const V = THREE.Vector3, a = new V(), b = new V(), F = new THREE.Frustum(), M4 = new THREE.Matrix4(), rnd = (x, y) => x + (y - x) * Math.random(), WHO = 'keyhole', CALF = 0.4;
/** The tail as she saw it, for the card */
function picture() { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 640; c.height = 300; const s = g.createLinearGradient(0, 0, 0, 300); s.addColorStop(0, '#bfe0ee'); s.addColorStop(0.7, '#7fb9d2'); s.addColorStop(0.71, '#2f8fa6'); s.addColorStop(1, '#1d6f8b'); g.fillStyle = s; g.fillRect(0, 0, 640, 300); tailOn(g, WHO, 90, 14, 460, 205); g.fillStyle = '#1b1f24'; g.beginPath(); g.moveTo(283, 190); g.quadraticCurveTo(300, 225, 292, 262); g.lineTo(350, 262); g.quadraticCurveTo(340, 225, 357, 190); g.fill(); g.fillStyle = 'rgba(245,250,250,.85)'; for (let i = 0; i < 46; i++) { g.beginPath(); g.ellipse(320 + (Math.random() - 0.5) * 150, 258 + Math.random() * 14, 5 + Math.random() * 16, 2 + Math.random() * 4, 0, 0, 7); g.fill(); } return c.toDataURL('image/jpeg', 0.9); }

export class Tails extends Toy {
  /** wind(a, b): the name of the direction from one place to another */
  constructor(level, wind) { super(level, 'lookout'); this.wind = wind; this.on = false; this.at = new V(); this.look = new V(); this.fov = 17; level.toys.push(this); }
  get seen() { return this.game.past.has('calf'); }
  /** Both are made while she climbs into the pot, so that nothing stops later */
  #make() { if (this.big) return; this.big = new Humpback().be(WHO); this.calf = new Humpback().be('calf'); for (const w of [this.big, this.calf]) { w.lay((m, o) => { o[0] = -m; o[1] = -30; }); this.level.scene.add(w.mesh); } }
  /** She has sat down and looks at the water. Says whether they come today: always until she has recognized the tail, and later every other time */
  begin(p) { if (this.seen && Math.random() < 0.5) return false; this.#make(); const w = this.at; if (!this.level.afar.place(w, 120, -5)) return false; this.p = p; this.out = Math.atan2(w.x - p.pos.x, w.z - p.pos.z); this.level.afar.hold(90); this.#rise(); return true; }
  end() { if (!this.on) return; this.on = false; this.big.mesh.visible = this.calf.mesh.visible = false; }
  #rise() {
    const e = Math.random() < 0.5 ? 1 : -1, turn = (t) => this.out + e * 1.15 * (1 - smooth(5, 10.6, t)), pace = (t) => 1.9 * (1 - 0.75 * smooth(9.6, 11.2, t)); let x = 0, z = 0; for (let t = 0; t < 12; t += 0.05) { x += Math.sin(turn(t)) * pace(t) * 0.05; z += Math.cos(turn(t)) * pace(t) * 0.05; }
    const w = this.big; w.turn = turn; w.pace = pace; w.at.set(this.at.x - x + Math.sin(this.out) * 12.5, SEA, this.at.z - z + Math.cos(this.out) * 12.5); w.flap[0] = w.flap[1] = 0; w.mesh.visible = true; Object.assign(this, { on: true, t: 0, kind: 'rise', blew: 0, puff: 0, saw: 0, side: e, splash: 0 }); this.look.copy(w.at);
  }
  #blow(q, k) { this.game.particles.burst(Math.round(20 * k + 6), q, () => ({ vx: rnd(-0.5, 0.5) * k, vy: rnd(3, 8) * k, vz: rnd(-0.5, 0.5) * k, g: -4.2 * k, drag: 0.9, life: rnd(1.4, 2.6), size: rnd(0.6, 1.3) * k, grow: 0.7 * k, r: 0.97, gr: 0.98, b: 1, a: 0.42 })); }
  #white(n, q, wide, up, size) { this.game.particles.burst(n, q, () => { const s = rnd(0, 6.283), v = rnd(0.1, 1) * wide; return { x: q.x + Math.sin(s) * v * 0.5, z: q.z + Math.cos(s) * v * 0.5, vx: Math.sin(s) * v, vy: rnd(0.2, 1) * up, vz: Math.cos(s) * v, g: -9, drag: 0.25, life: rnd(0.8, 2), size: size * rnd(0.5, 1.3), grow: size * 0.35, r: 0.96, gr: 0.98, b: 1, a: 0.62 }; }); }
  #sees(q) { const G = this.game, c = G.camera; if (G.state !== 'play') return false; F.setFromProjectionMatrix(M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); return F.containsPoint(q); }
  /** Where the picture turns: from the point it looks past, exactly onto them, and closer when the tail comes up */
  aim(view) { const L = view.look, q = this.look, r = Math.hypot(q.x - L.x, q.z - L.z); view.yaw = Math.atan2(q.x - L.x, q.z - L.z) + Math.PI; view.pitch = Math.atan2(L.y - q.y, r); view.dip = 0.12; view.fov = this.zoom(r); }
  /** So that a tail of four and a half meters takes up a good part of the picture, however far out they are */
  zoom(r) { const near = (wide) => clamp((2 * Math.atan(wide / 2 / r) * 180) / Math.PI, 1, 25); return this.kind === 'jump' ? near(12) : lerp(near(24), near(9.5), smooth(DOWN - 3.5, DOWN + 1.5, this.t)); }
  update(dt) {
    if (!this.on || dt <= 0) return; const t = (this.t += dt), G = this.game, sea = SEA + this.level.tide.y, w = this.big, c = this.calf;
    if (this.kind === 'rise') {
      w.yaw = w.turn(t); w.at.x += Math.sin(w.yaw) * w.pace(t) * dt; w.at.z += Math.cos(w.yaw) * w.pace(t) * dt; w.at.y = sea; const { i, u, d } = w.surface(t); w.point(1.9, a);
      if (i >= this.blew && u > 0.42 && d < 0) { if (!this.blew) { if (!this.seen) G.hud.hint(`Two spouts, a big one and a small one, out to the ${this.wind(this.p.pos, w.at)}`, 6); } this.blew++; this.#blow(a.setY(sea + 0.5), 1); }
      // The calf keeps beside her and is a moment behind her with everything. It can't lift its tail yet
      const q = w.yaw + this.side * 1.57; c.yaw = w.yaw; c.at.set(w.at.x - Math.sin(w.yaw) * 7.5 + Math.sin(q) * 3.2, sea + 0.1, w.at.z - Math.cos(w.yaw) * 7.5 + Math.cos(q) * 3.2); const s = c.surface(t - 0.55, false); c.small(CALF); c.mesh.visible = t < 12.5; if (s.i >= this.puff && s.u > 0.42 && t < DOWN) { this.puff++; c.point(1.9, a); a.sub(c.at).multiplyScalar(CALF).add(c.at); this.#blow(a.setY(sea + 0.3), 0.45); }
      const k = smooth(0.8, 2.2, d); w.point(3, a); this.look.set(lerp(a.x, w.tip.x, k), sea + lerp(0.6, 1.4, k), lerp(a.z, w.tip.z, k)); if (d > 2.4 && d < 5.4 && this.#sees(b.copy(w.tip).setY(w.tip.y + 0.8))) this.saw += dt;
      if (d > 2 && d < 5.6 && Math.random() < dt * 45) { const o = rnd(-1, 1) * 2; G.particles.emit({ x: w.tip.x + Math.cos(w.yaw) * o, y: w.tip.y + rnd(0.3, 1.1), z: w.tip.z - Math.sin(w.yaw) * o, vx: 0, vy: 0, vz: 0, g: -9, life: 0.9, size: rnd(0.06, 0.14), r: 0.95, gr: 0.98, b: 1, a: 0.7 }); }
      if (d > 7.4) { w.mesh.visible = false; if (this.saw < 0.5) this.#to('wait'); else if (this.seen) this.#to('pause'); else this.#know(); }
    } else if (this.kind === 'wait') { if (t > 4) { if (this.level.afar.place(this.at, 120, -5)) { this.out = Math.atan2(this.at.x - this.p.pos.x, this.at.z - this.p.pos.z); this.#rise(); } else this.t = 0; } } else if (this.kind === 'pause') { if (t > 2.2) this.#leap(); } else if (this.kind === 'jump') this.#jump(dt, sea); else if (t > 6) this.end();
  }
  #to(kind) { this.kind = kind; this.t = 0; }
  #know() {
    const G = this.game, act = this.level.activities.find((k) => k.id === 'lookout'); G.past.add('calf'); this.#to('pause'); this.left = 2; if (act && act.got < act.cap) this.earn(8, TAILS[WHO].name, this.p.pos); G.audio.gain(6); this.p.happy = 5;
    G.found({ icon: 'whales', title: TAILS[WHO].name, text: 'You know that tail from the whale watch. Cape Cod is fourteen hundred miles north of here, and Keyhole came all this way to have a calf.', art: `<img class="pass" alt="" src="${picture()}">`, read: 'A whale\u2019s tail with a black keyhole in the middle.' });
  }
  /** And then the calf tries it by itself, twice */
  #leap() { const c = this.calf, o = this.side * 1.2; c.yaw = this.out + Math.PI / 2 + (o > 0 ? 0 : Math.PI); c.at.set(this.at.x + Math.cos(this.out) * -o * 3, SEA, this.at.z + Math.sin(this.out) * o * 3); this.y = -8; this.v = 13.5; this.splash = 0; this.#to('jump'); c.mesh.visible = true; if (!(this.left > 0)) this.left = 1; this.left--; }
  #jump(dt, sea) {
    const c = this.calf, t = this.t; this.v -= 9.8 * dt * (this.y > -3 ? 1 : 0.3); this.y += this.v * dt; c.at.x += Math.sin(c.yaw) * 1.4 * dt; c.at.z += Math.cos(c.yaw) * 1.4 * dt; c.at.y = sea; const r = lerp(1.2, -0.15, smooth(0.7, 2.6, t)), y = this.y; c.roll = 2.3 * smooth(0.3, 2.8, t); c.flap[0] = lerp(0.1, 1.1, smooth(0.5, 1.1, t)) + 0.25 * Math.sin(t * 6); c.flap[1] = c.flap[0] - 0.25; c.bend = -0.3 + 0.5 * Math.sin(t * 2.4); c.curl = 0; c.lay((m, o) => { const q = 5.2 - m; o[0] = q * Math.cos(r) - 0.01 * q * q * Math.sin(r); o[1] = y + q * Math.sin(r) + 0.01 * q * q * Math.cos(r) * (r > 0 ? 1 : -1); }); c.small(CALF);
    this.look.set(c.at.x, sea + clamp(y * CALF, 0.5, 3), c.at.z); if (y > -4 && !this.splash) { this.splash = 1; this.#white(50, a.copy(c.at).setY(sea + 0.3), 2.6, 6, 0.7); } if (this.v < 0 && y < 1 && this.splash < 2) { this.splash = 2; this.#white(120, a.copy(c.at).setY(sea + 0.3), 4.5, 8, 0.9); const f = this.level.afar.foam; f.position.set(c.at.x, sea + 0.05, c.at.z); f.scale.set(4, 1, 4); f.material.uniforms.uA.value = 0.9; f.visible = true; const A = this.game.audio, l = c.at.distanceTo(this.p.pos); this.level.later(l / 340, () => A.hiss({ f0: 420, f1: 160, t: 1, g: 0.07, q: 0.5, type: 'lowpass', wet: 1 })); }
    if (this.v < 0 && y < -8) { c.mesh.visible = false; c.flap[0] = c.flap[1] = 0; if (this.left > 0) this.#to('pause'); else this.#to('bye'); }
  }
}
