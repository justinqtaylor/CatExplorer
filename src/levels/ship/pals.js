import { Vector3 } from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { P, where } from './plan.js';

const a = new Vector3();

/** The buddies without weight: each floats along near her, turning slowly, until the floor has it again. Asked for with every picture, because one of them may be called while it lasts */
export function floaters(level) {
  const { game, drift, physics } = level; game.buddies.pack.forEach((b, i) => {
    if (b.job?.floats) return; if (b.cling) { b.cling(level); return; } const c = b.pos.clone().setY(b.pos.y + 0.24), v = new Vector3((Math.random() - 0.5) * 0.2, 0.25 + Math.random() * 0.15, (Math.random() - 0.5) * 0.2), R = Math.max(0.2, b.r + 0.06), ok = c.clone(), how = { pose: b.air, speed: 0, free: true, look: new Vector3(), tilt: 0, lean: 0 }, ph = i * 2.4 + 1, side = i ? -1 : 1; let t = 0, down = 0;
    b.send((dt) => {
      const p = level.cat, g = drift.floating ? (drift.phase === 'back' ? drift.weight : 0) : 1; t += dt; a.set(p.pos.x, p.pos.y + 0.3, p.pos.z).sub(c); const d = a.length(), w = game.rig.yaw; if (g < 0.2 && t > 1.5) { if (d < 0.8) v.addScaledVector(a.divideScalar(d || 1), -dt * 1.2); else { /* to one side of her, as the camera sees it, and not in front of it */ a.x += Math.cos(w) * side * 1.25 - Math.sin(w) * 0.5; a.z -= Math.sin(w) * side * 1.25 + Math.cos(w) * 0.5; const e = a.length(); if (e > 0.35) v.addScaledVector(a.divideScalar(e), dt * clamp((e - 0.3) * 0.8, 0, 1.8)); } v.clampLength(0, Math.max(1.2, d * 0.6)); } v.multiplyScalar(Math.exp(-0.35 * dt)); v.y -= 9 * g * dt;
      let floor = false; for (let k = 0; k < 2; k++) { c.addScaledVector(v, dt / 2); physics.touch(c.x, c.y, c.z, R, (x, y, z, q) => { const s = v.x * x + v.y * y + v.z * z; c.x += x * (R - q); c.y += y * (R - q); c.z += z * (R - q); if (y > 0.7) floor = true; if (s < 0) { v.x -= x * s * 1.2; v.y -= y * s * 1.2; v.z -= z * s * 1.2; } }); if (where(c.x, c.y, c.z)) ok.copy(c); else { c.copy(ok); v.multiplyScalar(-0.3); } }
      b.pos.set(c.x, c.y - 0.24, c.z); b.yaw = dampAngle(b.yaw, Math.atan2(p.pos.x - c.x, p.pos.z - c.z), 0.8, dt); const k = (1 - g) * smooth(0, 2, t); how.tilt = Math.sin(t * 0.5 + ph) * 0.35 * k; how.lean = damp(how.lean, Math.sin(t * 0.37 + ph) * 0.3 * k, 6, dt); how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z);
      if (g > 0.3 && floor) down += dt; if (down > 0.05 || (g >= 1 && t > 3 && floor)) { b.pos.y = physics.ground(c.x, c.z, c.y).y; return null; } return how;
    }); b.job.floats = true;
  });
}

/** The buddies in the lift: whoever is near when she sets off steps in beside her and rides along */
export function riders(level, lift) {
  const { game } = level, L = P.lift, mid = (L.z0 + L.z1) / 2; game.buddies.pack.forEach((b, i) => {
    if (b.pos.distanceTo(level.cat.pos) > 4 || Math.abs(b.pos.y - lift.y) > 1) return; const how = { speed: 0, look: new Vector3() }, from = b.pos.clone(), x = (level.cat.pos.x > 0 ? -1 : 1) * (L.hx - 0.24), z = mid + (i ? 0.36 : -0.3), way = Math.hypot(from.x - x, from.z - z); let t = 0;
    b.send((dt) => { const p = level.cat, u = clamp((t += dt * 3.2) / Math.max(way, 0.3)); if (u >= 1 && !lift.to) return null; b.pos.set(from.x + (x - from.x) * u, lift.y, from.z + (z - from.z) * u); b.yaw = dampAngle(b.yaw, u < 1 ? Math.atan2(x - from.x, z - from.z) : Math.atan2(L.hx + 1 - x, mid - z), 8, dt); how.speed = u < 1 ? 3.2 : 0; how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z); return how; });
  });
}

/** While the cat sits with somebody and has to be seen: the buddies go to the far side of the two, sit down there and watch, for as long as on() is true. spots: a place for each; by: a place they go round by, so that nobody walks through between the two */
export function watchers(level, spots, by, on) {
  level.game.buddies.pack.forEach((b, i) => {
    if (b.pos.distanceTo(level.cat.pos) > 6 || Math.abs(b.pos.y - level.cat.pos.y) > 0.8) return; const end = spots[Math.min(i, spots.length - 1)], how = { speed: 0, look: new Vector3() }, flat = (q) => Math.hypot(q.x - b.pos.x, q.z - b.pos.z), way = [by, end]; let k = flat(end) < flat(by) ? 1 : 0, lost = 0, still = 0;
    b.send((dt) => { if (!on()) return null; const p = level.cat, q = way[k]; how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z); how.pose = 'stand'; if (q) { const d = flat(q); if (d < (k ? 0.08 : 0.4) || lost > 0.8) { k++; lost = 0; } else { how.speed = clamp(d * 2.4, 0.5, 2.8); lost = b.walk(q, how.speed, dt) ? 0 : lost + dt; } return how; } still += dt; how.speed = 0; b.yaw = dampAngle(b.yaw, Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z), 3, dt); if (still > 0.8) how.pose = 'sit'; return how; });
  });
}
