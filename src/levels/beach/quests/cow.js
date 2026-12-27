import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeRangeCow } from '../../../entities/island.js';
import { TownKit, rubble } from '../town/parts.js';
import { ring, wellWater } from './wells.js';
import { Quest } from './quest.js';

// In the middle of the island: a brown cow that knows the way to a well which people have forgotten. The cat does not lead her. She sits on her back, and the cow goes where she always goes.

const V = THREE.Vector3, tmp = new V(), WAY = [[-392, 1092], [-405, 1088], [-419, 1080], [-432, 1069], [-442.6, 1061.6]], WELL = { x: -446, z: 1060 }, BACK = 1.30;

export class Cow extends Quest {
  exit = 'Hop off';
  constructor(level) {
    super(level, 'cow'); const a = (this.cow = makeRangeCow(1)); Object.assign(a, { pos: new V(WAY[0][0], level.heightAt(...WAY[0]), WAY[0][1]), yaw: -2.2, v: 0, r: 0.75 }); level.scene.add(a.group); this.leg = 1; this.rest = 0; this.noise = 12; this.seat = new V(); this.free = false;
    const y = level.heightAt(WELL.x, WELL.z) - 0.05, c = level.town.mats.c, k = new TownKit(level.physics, { x: WELL.x, y, z: WELL.z, yaw: 0.4 }); ring(k, c, 0.72, 77, { high: 0.44, gap: 5 }); rubble(k, c.ruin, rng(5), 16, 0, 0, 4.2, 4.2, 0, { min: 0.08, max: 0.3 }); k.finish(level.scene); level.fade(k.group, 0, 200);
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40).rotateX(-Math.PI / 2), wellWater(level)); w.position.set(WELL.x, y + 0.16, WELL.z); level.scene.add(w); level.fade(w, 0, 200); this.well = new V(WELL.x, y + 0.44, WELL.z);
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
    a.group.visible = true; let want = 0; const there = this.leg >= WAY.length; if (on && this.t > 1.8 && !there) { const [x, z] = WAY[this.leg], l = Math.hypot(x - a.pos.x, z - a.pos.z), w = Math.atan2(x - a.pos.x, z - a.pos.z); if (l < (this.leg === WAY.length - 1 ? 0.35 : 2)) this.leg++; const off = Math.abs(wrapAngle(w - a.yaw)); a.yaw += clamp(wrapAngle(w - a.yaw), -0.75 * dt, 0.75 * dt); want = off > 1.2 ? 0.35 : 1.45; if (l < 2.5 && this.leg >= WAY.length - 1) want = Math.min(want, 0.6); } else if (there) { const w = Math.atan2(WELL.x - a.pos.x, WELL.z - a.pos.z); a.yaw = dampAngle(a.yaw, w, 1.2, dt); }
    a.v = damp(a.v, want, want > a.v ? 1.2 : 3, dt); a.sway = (a.sway || 0) + a.v * dt * 3; F.step(a, dt, 0.6); if (!on) F.block(a, p, 0.52, 1.1, [0.45, -0.1, -0.65]); a.pose(dt, a.v, { down: a.v < 0.1 && !(d < 4 && !there && !on), ears: d < 7 ? 1 : 0, yaw: !on && d < 8 ? wrapAngle(Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - a.yaw) : 0 }); if (a.hairs) a.hairs.visible = d < 18;
    if ((this.noise -= dt) < 0) { this.noise = 30 + Math.random() * 40; if (d < 60) G.audio.moo(0.9, 0.7 * smooth(60, 6, d)); }
    if (!this.done && G.state === 'play' && Math.hypot(p.pos.x - WELL.x, p.pos.z - WELL.z) < 5.2 && (!on || there)) { this.finish('A well that nobody remembers', this.well); if (on) L.later(1, () => G.audio.moo(0.9, 0.7)); }
  }
}
