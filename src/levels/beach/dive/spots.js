import * as THREE from 'three';
import { Toy } from '../../toy.js';
import { outAt, PLACES, SEA } from '../layout.js';
import { seaward } from '../island.js';
import { pace } from './pace.js';

// Where she can go under by herself, once the man with the dive boat has shown her how (trip.js). This toy is only there for a cat that has the air for it (levels/beach/index.js), so nobody else ever sees a word of it. The world below is in dive.js. Its files begin to come when she gets near one of the places.

const v = new THREE.Vector3();
export class Spots extends Toy {
  constructor(level) {
    super(level, 'dplane'); const D = PLACES.dock; this.list = [
      // The end of the dock, where it is deep, and the steps on its side
      { at: new THREE.Vector3(D.x, SEA + 2.05, D.z1 + 1.1), reach: 2.6, back: [D.x, D.z1 + 2.2, 0] },
      { at: new THREE.Vector3(D.x - 2.4, SEA + 0.9, D.z0 - 3.4), reach: 2.3, back: [D.x - 0.9, D.z0 - 2.2, 0] },
      // The water's edge in front of the town, wherever the tide has put it
      { x0: -60, x1: 70, at: new THREE.Vector3(5, SEA, -30), reach: 2 },
    ];
  }
  #place(p) { const { x, z } = p.pos; for (const s of this.list) { if (s.x0 !== undefined) { if (x < s.x0 || x > s.x1) continue; const o = outAt(x, z); if (o < -20 || o > 160) continue; const y = SEA + this.level.tide.y, [a, b] = seaward(x, z), L = this.level; if (p.pos.y - y > 0.5 || y - p.pos.y > 0.2 || y - L.heightAt(x + a * 2.2, z + b * 2.2) < 0.06) continue; s.back = [x, z, p.yaw + Math.PI]; return s; } if (p.pos.distanceTo(s.at) < s.reach) return s; } return null; }
  target(p) { if (this.busy || this.off || p.host || !this.game.noted('trip')) return null; const s = this.#place(p); return s ? { pos: v.copy(p.pos).addScaledVector(DOWN, 0.1), label: 'Go under', range: s.reach, act: () => this.go(s), weight: 0.4 } : null; }
  markers() { return this.game.noted('trip') ? [{ pos: this.list[0].at, label: 'Go under' }] : []; }
  update() { const p = this.cat.pos; if (!this.game.noted('trip') || !this.list.some((s) => s.at.distanceTo(p) < 45)) return; pace.frame(this.level.time); if (!this.asked) { this.asked = true; import('./dive.js').then((m) => m.fetchDive()).catch(() => { this.asked = false; }); } }
  /** While the world below is being made she waits in the bubble, and the picture is dark blue. */
  control() { return true; }
  async go(s) {
    const G = this.game, p = this.cat; if (this.busy) return; this.busy = true; p.attach(this); this.exit = []; G.hud.fade(true, '#0a3c56'); G.audio.splash(); G.particles.splash(p.pos, 50);
    try { const [{ Dive }] = await Promise.all([import('./dive.js'), new Promise((ok) => setTimeout(ok, 450))]); pace.hurry(); this.dive = this.level.dive ||= new Dive(this.level); await this.dive.build(); if (G.state !== 'play' && G.state !== 'pause') throw new Error('gone'); this.dive.out = () => this.dive.leave(() => this.#ashore(s)); this.dive.enter(); }
    catch (e) { console.warn('The water stays shut:', e); this.off = true; if (p.host === this) p.release(); }
    pace.hurry(false); G.hud.fade(false, '#0a3c56'); this.busy = false;
  }
  /** Back where she went in, wet. */
  #ashore(s) { const G = this.game, p = this.cat, [x, z, yaw] = s.back; if (p.host) p.host = null; p.model.paddle = 0; p.spawn({ x, z, yaw }); p.wet = 3; G.rig.snap(p); this.level.see(G.camera.position); G.hud.fade(false, '#dff4fb'); G.audio.splash(); }
}
const DOWN = new THREE.Vector3(0, -1, 0);
