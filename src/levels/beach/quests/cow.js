import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeRangeCow } from '../../../entities/island.js';
import { TownKit, rubble } from '../town/parts.js';
import { Well, ring } from './well.js';
import { Quest } from './quest.js';

// In the middle of the island: a brown cow that knows the way to a well which people have forgotten. The cat does not lead her. She sits on her back, and the cow goes where she always goes.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), WAY = [[-392, 1092], [-405, 1088], [-419, 1080], [-432, 1069], [-442.6, 1061.6]], WELL = { x: -446, z: 1060 }, SIDE = Math.atan2(3.4, 1.6), BACK = 1.30;
// The last steps: her front feet stand at the stones where the rim is low, and from there she reaches the water. The cat has a low place of her own
WAY.push([WELL.x + Math.sin(SIDE) * 1.62, WELL.z + Math.cos(SIDE) * 1.62]);

export class Cow extends Quest {
  exit = 'Hop off';
  constructor(level) {
    super(level, 'cow'); const a = (this.cow = makeRangeCow(1)); Object.assign(a, { pos: new V(WAY[0][0], level.heightAt(...WAY[0]), WAY[0][1]), yaw: -2.2, v: 0, r: 0.75 }); level.scene.add(a.group); this.leg = 1; this.rest = 0; this.noise = 12; this.seat = new V(); this.free = false;
    const y = level.heightAt(WELL.x, WELL.z) - 0.05, c = level.town.mats.c, k = new TownKit(level.physics, { x: WELL.x, y, z: WELL.z, yaw: 0.4 }); ring(k, c, 0.72, 77, { high: 0.46, gaps: [SIDE - 0.4, SIDE + 2.4 - 0.4], low: 0.27 }); rubble(k, c.ruin, rng(5), 16, 0, 0, 4.2, 4.2, 0, { min: 0.08, max: 0.3 }); k.finish(level.scene); level.fade(k.group, 0, 200);
    const deck = new THREE.Group(), w = (this.water = new Well(level, deck, { x: WELL.x, y: y + 0.19, z: WELL.z, r: 0.72, rim: 0.26, gaps: [SIDE, SIDE + 2.4], seed: 0 })); level.scene.add(deck); level.fade(deck, 0, 200); w.taken = (g) => g === SIDE && this.leg >= WAY.length - 1; w.company = () => this.sips > 0; this.sips = 0; this.thirst = 0; this.muzzle = new V(); this.well = new V(WELL.x, y + 0.44, WELL.z);
  }
  markers() { return this.done ? [] : [{ pos: tmp.copy(this.cow.pos).setY(this.cow.pos.y + 1.5).clone(), label: 'A brown cow' }]; }
  #back(out) { const a = this.cow, s = Math.sin(a.yaw), c = Math.cos(a.yaw); return out.set(a.pos.x - s * 0.18, a.pos.y + BACK + Math.sin((a.sway || 0) * 2) * 0.012, a.pos.z - c * 0.18); }
  target(p) { return this.rest > 0 || p.pos.distanceTo(this.#back(this.seat)) > 2.4 ? null : { pos: this.seat, label: 'Hop on her back', range: 2.4, weight: 0.3, act: () => this.#mount(p) }; }
  #mount(p) { this.from = p.pos.clone(); this.t = 0; p.attach(this); this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const a = this.cow, t = (this.t += dt), u = smooth(0, 0.6, t); this.#back(this.seat); p.pos.lerpVectors(this.from, this.seat, u); if (u < 1) p.pos.y += Math.sin(u * Math.PI) * 0.4; p.yaw = dampAngle(p.yaw, a.yaw, u < 1 ? 7 : 6, dt); p.pose = t < 0.6 ? 'rise' : t < 1.3 ? 'stand' : this.leg < WAY.length && t < 9 ? 'sit' : 'loaf'; p.hostSpeed = 0; p.speed = a.v; if (t > 2 && !this.told) { this.told = true; this.game.hud.hint(this.leg < WAY.length ? 'She knows where she wants to go. Space to hop down' : 'Space to hop down', 5); }
    if (t > 0.9 && (mv.mag > 0.6 || input.hit('jump') || input.hit('act'))) { const y = mv.mag > 0.3 ? Math.atan2(mv.x, mv.z) : a.yaw + 1.5; p.yaw = y; p.vel.set(Math.sin(y) * 3, 3.2, Math.cos(y) * 3); return false; } return true;
  }
  released(p) { this.rest = 0.6; p.model.purr = 0; }
  update(dt) {
    const a = this.cow, p = this.cat, L = this.level, F = L.town.folk.cattle.folk, on = p.host === this, d = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z), G = this.game; this.rest -= dt; if (d > 260) { if (!this.done && this.leg > 1 && d > 300) { this.leg = 1; a.pos.set(WAY[0][0], 0, WAY[0][1]); a.v = 0; F.step(a, 0.001, 0.6); } a.group.visible = false; if (this.done && this.leg < WAY.length) { this.leg = WAY.length; a.pos.set(WAY.at(-1)[0], 0, WAY.at(-1)[1]); a.yaw = -2.3; F.step(a, 0.001, 0.6); } return; }
    a.group.visible = true; let want = 0; const there = this.leg >= WAY.length; if (on && this.t > 1.8 && !there) { const [x, z] = WAY[this.leg], l = Math.hypot(x - a.pos.x, z - a.pos.z), w = Math.atan2(x - a.pos.x, z - a.pos.z); if (l < (this.leg === WAY.length - 1 ? 0.12 : 2)) this.leg++; const off = Math.abs(wrapAngle(w - a.yaw)); a.yaw += clamp(wrapAngle(w - a.yaw), -0.75 * dt, 0.75 * dt); want = off > 1.2 ? 0.35 : 1.45; if (l < 2.5 && this.leg >= WAY.length - 1) want = Math.min(want, l < 0.7 ? 0.35 : 0.6); } else if (there) { const w = Math.atan2(WELL.x - a.pos.x, WELL.z - a.pos.z); a.yaw = dampAngle(a.yaw, w, 1.2, dt); a.pos.x = damp(a.pos.x, WAY.at(-1)[0], 1.5, dt); a.pos.z = damp(a.pos.z, WAY.at(-1)[1], 1.5, dt); }
    a.v = damp(a.v, want, want > a.v ? 1.2 : 3, dt); a.sway = (a.sway || 0) + a.v * dt * 3; F.step(a, dt, 0.6); if (!on) F.block(a, p, 0.52, 1.1, [0.45, -0.1, -0.65]); a.pose(dt, a.v, { down: there ? this.#drinks(a, dt, d) : a.v < 0.1 && !(d < 4 && !on), ears: d < 7 ? 1 : 0, yaw: !on && d < 8 && !there ? wrapAngle(Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - a.yaw) : 0 }); if (a.hairs) a.hairs.visible = d < 18; if (there) this.#reach(a, dt, d);
    if ((this.noise -= dt) < 0) { this.noise = 30 + Math.random() * 40; if (d < 60) G.audio.moo(0.9, 0.7 * smooth(60, 6, d)); }
    /* the cow has brought her, or she has found it by herself and stands at its rim: walking past in the scrub is not enough */
    if (!this.done && G.state === 'play') { const w = Math.hypot(p.pos.x - WELL.x, p.pos.z - WELL.z); this.stood = !on && w < 2 && p.speed < 1 ? (this.stood || 0) + dt : 0; if (on ? there && w < 5.2 : this.stood > 0.8) { this.finish('A well that nobody remembers', this.well); if (on) L.later(1, () => G.audio.moo(0.9, 0.7)); } }
  }
  /** She drinks for a while, lifts her head, looks about her, and drinks again. */
  #drinks(a, dt) { if (a.v > 0.1) return false; const t = (this.thirst += dt) % 17; return t > 0.8 && t < 11.5; }
  /** Her neck, stretched out further than for grass, and what her mouth does to the water. */
  #reach(a, dt, d) {
    const b = a.b, g = smooth(0, 1, a.graze || 0), A = this.game.audio, t = this.thirst; b.neck.rotation.x = lerp(b.neck.rotation.x, 1.12 + Math.sin(t * 4.2) * 0.012, g); b.neck2.rotation.x = lerp(b.neck2.rotation.x, 0.10, g); b.head.rotation.x = lerp(b.head.rotation.x, -0.40 + Math.sin(t * 4.2) * 0.02, g); b.neck.rotation.y *= 1 - g; b.neck2.rotation.y *= 1 - g; b.head.rotation.y *= 1 - g;
    const M = this.muzzle.set(a.pos.x + Math.sin(a.yaw) * 1.12, this.water.y, a.pos.z + Math.cos(a.yaw) * 1.12), wet = g > 0.93; this.sips = wet ? 2 : Math.max(0, this.sips - dt); if (g > 0.4 && d < 30) this.water.head(1, tmp.copy(M).add(tmp2.set(Math.sin(a.yaw) * -0.14, 0.18 + (1 - g) * 0.9, Math.cos(a.yaw) * -0.14)), 0.15); else this.water.head(1); if (d > 30) return;
    if (wet && (this.gulp = (this.gulp || 0) - dt) < 0) { this.gulp = 0.75; this.water.ring(M.x, M.z, 0.16); const k = smooth(14, 2, d); if (k > 0) { A.hiss({ f0: 420, f1: 720, t: 0.28, g: 0.06 * k, q: 1.6 }); A.tone({ f: 170, f1: 120, t: 0.10, g: 0.05 * k, delay: 0.32 }); } }
    // Drops run off her chin when the head comes up
    if (!wet && this.sips > 0 && g < 0.9 && (this.drop = (this.drop || 0) - dt) < 0) { this.drop = 0.22; const x = M.x + (Math.random() - 0.5) * 0.08, z = M.z + (Math.random() - 0.5) * 0.08; this.game.particles.burst(1, tmp.set(x, this.water.y + 0.2 + (1 - g) * 0.8, z), () => ({ vx: 0, vy: 0, vz: 0, g: -9, life: 0.35, size: 0.03, r: 0.85, gr: 0.92, b: 0.97, a: 0.8 })); this.level.later(0.3, () => this.water.ring(x, z, 0.12)); }
  }
}
