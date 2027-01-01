import * as THREE from 'three';
import { dampAngle, smooth } from '../../../core/util.js';
import { makeLizard } from '../../../entities/shore.js';
import { photo } from '../../../photo/state.js';
import { site } from '../sites.js';
import { Quest } from './quest.js';

// Two that need nothing built: the gun that has stood on Little Bluff all along, and the lookout on Taylor's Hill.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random();

/** She sits on the barrel and feels about inside it, and the third time it goes off. */
export class Gun extends Quest {
  exit = 'Stop';
  constructor(level) {
    super(level, 'gun'); const s = site('cannon'), y = level.heightAt(s.x, s.z); const [h, up, z] = photo.on ? [1.08, 1.27, 0.35] : [1.28, 1.42, 0]; this.mouth = new V(s.x, y + h, s.z - 1.45 - z); this.seat = new V(s.x, y + up, s.z - 1.1 - z); this.rest = 0;   // the one in Photo is lower and longer
    this.view = { yaw: Math.PI - 1.05, pitch: 0.08, dist: 2.5, look: new V(s.x, y + h + 0.07, s.z - 1.55 - z) };
  }
  markers() { return this.done ? [] : [{ pos: this.mouth, label: 'The old gun' }]; }
  target(p) { return this.done || this.rest > 0 || p.pos.distanceTo(this.mouth) > 2.7 ? null : { pos: this.mouth, label: 'Reach into the barrel', range: 2.7, weight: -0.1, act: () => this.#climb(p) }; }
  #climb(p) { this.from = p.pos.clone(); this.t = 0; this.n = 0; this.reach = 0.2; this.boom = 0; p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t), A = this.game.audio, H = this.game.hud; p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.45; p.yaw = dampAngle(p.yaw, Math.PI, u < 1 ? 8 : 12, dt); p.pose = u < 1 ? 'rise' : 'stalk'; p.hostSpeed = 0; if (u < 1) return true;
    if (this.boom) { if ((this.boom -= dt) > 0) return true; this.#fire(p); return false; }
    this.reach -= dt; this.want = input.hit('act') ? 0.7 : (this.want || 0) - dt; if ((this.n ? this.want > 0 : true) && this.reach < 0) {   // a click a little too early still counts
      this.reach = 0.7; this.want = 0; this.n++; p.model.startSwat(); A.hiss({ f0: 900, f1: 420, t: 0.22, g: 0.12, q: 1.6, delay: 0.12, wet: 1 });
      if (this.n === 1) { for (let i = 0; i < 5; i++) A.hiss({ f0: 3400, f1: 2600, t: 0.03, g: 0.05, q: 4, delay: 0.5 + i * 0.07 + Math.random() * 0.03, wet: 1 }); H.hint('Something moved in there. Click to reach in again', 60); }
      if (this.n === 2) { for (let i = 0; i < 12; i++) A.hiss({ f0: 3800, f1: 2400, t: 0.03, g: 0.03 + i * 0.006, q: 4, delay: 0.45 + i * 0.055, wet: 1 }); H.hint('It is coming nearer, so once more', 60); }
      if (this.n === 3) { this.boom = 0.34; H.hint('', 0.01); }
    }
    return !(mv.mag > 0.5 || input.hit('jump')) || this.#down(p);
  }
  #down(p) { p.vel.set(1.6, 2.6, -0.6); return false; }
  released() { this.rest = 0.8; if (this.n < 3) this.game.hud.hint('', 0.01); }
  #fire(p) {
    this.game.buddies.noise(1); const A = this.game.audio, P = this.game.particles, z = (this.liz = makeLizard(0)); A.tone({ f: 132, f1: 46, t: 0.32, g: 0.34, type: 'triangle', wet: 1 }); A.hiss({ f0: 700, f1: 180, t: 0.4, g: 0.26, q: 0.6, wet: 1 });
    P.burst(34, this.mouth, () => { const v = rnd(0.6, 5); return { vx: rnd(-0.5, 0.5) * v * 0.35, vy: rnd(-0.15, 0.4) * v * 0.35, vz: -v, g: -0.6, drag: 2.4, life: rnd(0.8, 1.8), size: rnd(0.05, 0.16), grow: 0.35, r: 0.62, gr: 0.54, b: 0.43, a: 0.55 }; });
    z.pos = this.mouth.clone(); z.v = new V(rnd(-0.5, 0.5), 2.7, -4.4); z.yaw = Math.PI; z.t = 0; z.down = false; z.group.scale.setScalar(1.35); this.level.scene.add(z.group); p.vel.set(0, 4.6, 2.6); p.happy = 0; A.trill(); this.finish('It was still loaded', this.mouth);
  }
  update(dt) {
    this.rest -= dt; if (!this.cat.host) this.greet(8.5, 'The barrel opens toward the sea, so go round to the front of it'); const z = this.liz; if (!z) return; z.t += dt; if (!z.down) { z.v.y -= 10 * dt; z.pos.addScaledVector(z.v, dt); const g = this.level.physics.ground(z.pos.x, z.pos.z, z.pos.y + 0.3).y; if (z.pos.y <= g) { z.pos.y = g; z.down = true; z.t = 0; z.go = Math.PI + (Math.random() < 0.5 ? 1.1 : -1.1); this.game.particles.dust(z.pos, 6, [0.7, 0.66, 0.56]); } z.pose(dt, { v: 2, curl: 0 }); z.group.rotation.set(-0.35 + z.t * 0.5, z.yaw, 0, 'YXZ'); }
    else { const v = z.t < 0.7 ? 0 : 3.6; if (v) { z.yaw = dampAngle(z.yaw, z.go + Math.sin(z.t * 3) * 0.4, 8, dt); z.pos.x += Math.sin(z.yaw) * v * dt; z.pos.z += Math.cos(z.yaw) * v * dt; } z.pos.y = this.level.physics.ground(z.pos.x, z.pos.z, z.pos.y + 0.4).y; z.pose(dt, { v, curl: v ? 0.2 : 1, look: v ? 0 : Math.sin(z.t * 14) * 0.8 }); z.group.rotation.set(0, z.yaw, 0); if (z.t > 4.5) { this.level.scene.remove(z.group); this.liz = null; return; } }
    z.group.position.copy(z.pos);
  }
}

/** The iron pot on Taylor's Hill, see Lookout in far.js: done when a whale has been seen from it. */
export class Whale extends Quest {
  constructor(level) { super(level, 'look'); }
  update() { const L = this.level.lookout; if (!this.done && L?.paid === 3) this.finish('There she blows', tmp.copy(L.pos)); }
}
