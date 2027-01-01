import * as THREE from 'three';
import { dampAngle } from '../../core/util.js';

/** While somebody in Provincetown talks with her, the cat sits still and looks up.
    That way W and S go through the answers; a step to the side, or a jump, and she has had enough. */
export class Listen {
  constructor(level, tell) { this.level = level; this.tell = tell; this.who = new THREE.Vector3(); this.exit = 'Leave'; }
  get cat() { return this.level.game.player; }
  get held() { return this.cat.host === this; }
  /** What the talk may listen to: the keys, but only while she sits there */
  get input() { return this.held ? this.level.game.input : null; }
  /** pos: who is talking; view: where the camera goes, or nothing to leave it where it is */
  hold(pos, view) { const p = this.cat; if (!this.tell.on || p.host || !p.grounded) return; this.who.copy(pos); this.view = view; this.t = 0; this.calm = false; p.attach(this); }
  control(dt, p, input, mv) {
    const T = this.tell, quiz = !!T.on?.quiz, side = Math.abs(input.move.x) > 0.5 && Math.abs(input.move.y) < 0.5; this.t += dt; p.hostSpeed = 0; p.pose = this.t < 0.4 ? 'stand' : 'sit'; p.yaw = dampAngle(p.yaw, Math.atan2(this.who.x - p.pos.x, this.who.z - p.pos.z), 6, dt); if (!p.grounded) p.pose = 'stand';
    if (this.t > 0.2 && input.hit('act')) T.click(); if (this.t > 0.3 && (input.hit('jump') || (this.calm && mv.mag > 0.5 && (!quiz || side)))) T.stop(); if (quiz) this.calm = mv.mag < 0.2; else if (mv.mag < 0.2) this.calm = true; return !!T.on;
  }
  released(p) { p.hostSpeed = 0; if (this.tell.on) this.tell.stop(); }
}
