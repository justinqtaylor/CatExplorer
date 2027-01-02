import * as THREE from 'three';
import { clamp, dampAngle, smooth } from '../../core/util.js';

// What the cat does herself when one of the buddies has found something (company.js): she digs out the tin together with the pup. He has hold of the string and can't get it out alone, and every click is one stroke of her paw.

const V = THREE.Vector3;

/** Her place beside him. pal: who digs with her, in the middle of a scene. at: where she stands, over: what she digs at. need: how many strokes it takes. view: how the camera looks at the two of them, see CameraRig */
export class Dig {
  constructor(C, pal, { at, over, need = 5, view }) { Object.assign(this, { C, pal, job: pal.job, at, over, need, view: { ...view, look: view.look.clone() }, n: 0, t: 0, rest: 0, out: 0, open: false, stands: true, exit: 'Leave', clicks: 'Dig', from: new V() }); }
  get on() { return this.C.cat.host === this; }
  get done() { return this.n >= this.need; }
  /** She comes to help him */
  begin(p) { this.from.copy(p.pos); this.t = 0; this.rest = 0; this.still = false; this.pal.loose = false; /* or he would run after her as soon as she has a place of her own, see entities/follower.js */ this.C.game.audio.chirp?.(); p.attach(this); }
  /** The camera goes in close to what has come out, and then she is free again */
  shows(at, view, secs) { this.out = secs; this.clicks = null; this.view.look.copy(at); Object.assign(this.view, view); }
  control(dt, p, input, mv) {
    const { C } = this; this.t += dt; this.rest -= dt; const u = smooth(0, 0.45, this.t), d = this.from.distanceTo(this.at); p.pos.lerpVectors(this.from, this.at, u); p.yaw = dampAngle(p.yaw, Math.atan2(this.over.x - this.at.x, this.over.z - this.at.z), 10, dt); p.hostSpeed = u < 1 ? clamp(d * 2.2, 0, 2) : 0; p.pose = u < 1 || this.done ? 'stand' : 'stalk'; (p.gaze ||= new V()).copy(this.over); if (mv.mag < 0.2) this.still = true;
    if (this.done) { if (this.out > 0 && (this.out -= dt) <= 0) return false; return !(this.out > 0 && this.out < 1.2 && (input.hit('act') || input.hit('jump') || mv.mag > 0.4)); }
    if (this.t > 0.4 && this.rest <= 0 && input.hit('act')) { this.n++; if (this.done) this.clicks = null; this.rest = 0.34; p.swat(); C.game.audio.scratch(); C.dust(this.over, 4, p.yaw + Math.PI); this.struck = 0.3; }
    return !(this.t > 0.5 && (input.hit('jump') || (this.still && mv.mag > 0.4)));
  }
  released(p) { if (this.pal.job === this.job) this.pal.loose = true; p.gaze = null; p.hostSpeed = 0; p.vel.set(0, 0, 0); this.struck = 0; }
}

/** A dog that sings along: one long note, from below */
export function howl(A, hz, secs, g) {
  const c = A.ctx; if (!c || g < 0.01) return; const t = c.currentTime, out = c.createGain(), low = c.createBiquadFilter(), mouth = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 1900; mouth.type = 'peaking'; mouth.Q.value = 1.4; mouth.gain.value = 9; mouth.frequency.setValueAtTime(420, t); mouth.frequency.linearRampToValueAtTime(860, t + secs * 0.35); mouth.frequency.linearRampToValueAtTime(480, t + secs);
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.05 * g, t + 0.14); out.gain.setValueAtTime(0.05 * g, t + secs * 0.6); out.gain.linearRampToValueAtTime(0, t + secs); mouth.connect(low).connect(out); out.connect(A.master); if (A.reverb) out.connect(A.reverb);
  for (const [k, l] of [[1, 1], [2, 0.3]]) { const o = c.createOscillator(), q = c.createGain(); o.type = k === 1 ? 'sawtooth' : 'triangle'; q.gain.value = l * 0.6; o.frequency.setValueAtTime(hz * k * 0.72, t); o.frequency.exponentialRampToValueAtTime(hz * k, t + 0.28); o.frequency.setValueAtTime(hz * k, t + secs * 0.62); o.frequency.exponentialRampToValueAtTime(hz * k * 0.84, t + secs); o.connect(q).connect(mouth); o.start(t); o.stop(t + secs + 0.05); }
}
