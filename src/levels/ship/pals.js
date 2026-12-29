import { Vector3 } from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { P, where } from './plan.js';

const a = new Vector3();

/** The buddies without weight: each floats along near her, turning slowly, until the floor has it again. Asked for with every picture, because one of them may be called while it lasts */
export function floaters(level) {
  const { game, drift, physics } = level; game.buddies.pack.forEach((b, i) => {
    if (b.job?.floats) return; if (b.cling) { b.cling(level); return; } const c = b.pos.clone().setY(b.pos.y + 0.24), v = new Vector3((Math.random() - 0.5) * 0.2, 0.25 + Math.random() * 0.15, (Math.random() - 0.5) * 0.2), R = Math.max(0.2, b.r + 0.06), ok = c.clone(), how = { pose: b.air, speed: 0, free: true, look: new Vector3(), tilt: 0, lean: 0 }, ph = i * 2.4 + 1, side = i ? -1 : 1; let t = 0, down = 0;
    b.send((dt) => {
      const p = level.cat, g = drift.floating ? (drift.phase === 'back' ? drift.weight : 0) : 1; t += dt; a.set(p.pos.x, p.pos.y + 0.3, p.pos.z).sub(c); const d = a.length(), w = game.rig.yaw; const W = level.wings?.[Math.min(i, level.wings.length - 1)]; /* a scene has a place for him, out of the picture */ if (g < 0.2 && W) { a.copy(W).sub(c); const e = a.length(); if (e > 0.12) v.addScaledVector(a.divideScalar(e), dt * clamp((e - 0.1) * 0.9, 0, 1.8)); else v.multiplyScalar(Math.exp(-dt)); } else if (g < 0.2 && t > 1.5) { if (d < 0.8) v.addScaledVector(a.divideScalar(d || 1), -dt * 1.2); else { /* to one side of her, as the camera sees it, and not in front of it */ a.x += Math.cos(w) * side * 1.25 - Math.sin(w) * 0.5; a.z -= Math.sin(w) * side * 1.25 + Math.cos(w) * 0.5; const e = a.length(); if (e > 0.35) v.addScaledVector(a.divideScalar(e), dt * clamp((e - 0.3) * 0.8, 0, 1.8)); } v.clampLength(0, Math.max(1.2, d * 0.6)); } v.multiplyScalar(Math.exp(-0.35 * dt)); v.y -= 9 * g * dt;
      let floor = false; for (let k = 0; k < 2; k++) { c.addScaledVector(v, dt / 2); physics.touch(c.x, c.y, c.z, R, (x, y, z, q) => { const s = v.x * x + v.y * y + v.z * z; c.x += x * (R - q); c.y += y * (R - q); c.z += z * (R - q); if (y > 0.7) floor = true; if (s < 0) { v.x -= x * s * 1.2; v.y -= y * s * 1.2; v.z -= z * s * 1.2; } }); if (where(c.x, c.y, c.z)) ok.copy(c); else { c.copy(ok); v.multiplyScalar(-0.3); } }
      b.pos.set(c.x, c.y - 0.24, c.z); b.yaw = dampAngle(b.yaw, Math.atan2(p.pos.x - c.x, p.pos.z - c.z), 0.8, dt); const k = (1 - g) * smooth(0, 2, t); how.tilt = Math.sin(t * 0.5 + ph) * 0.35 * k; how.lean = damp(how.lean, Math.sin(t * 0.37 + ph) * 0.3 * k, 6, dt); how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z);
      if (g > 0.3 && floor) down += dt; if (down > 0.05 || (g >= 1 && t > 3 && floor)) { b.pos.y = physics.ground(c.x, c.z, c.y).y; return null; } return how;
    }); b.job.floats = true;
  });
}

/** The floor under him has moved by dy and has taken him along. Otherwise he'd wade in it on the way up and hang in the air on the way down, because a step is only taken up over a few pictures */
function carried(b, dy) { if (b.stand.y !== null) b.stand.want += dy; if (b.Y !== undefined) b.Y += dy; }

/** The buddies and the lift. Asked for with every picture from the moment a button is pressed until it stands again. Whoever is near comes in through the gate, which waits for that (`late`), and rides along beside her. Whoever is too far away stays where he is, looks up after her, and comes running when she is there. And if it leaves without her, nobody is left in it */
export function riders(level, lift) {
  const { game } = level, L = P.lift, mid = (L.z0 + L.z1) / 2, cat = level.cat, hers = lift.aboard(cat.pos);
  // Not with her in the car: there's no room behind her in there to turn up in. He comes when she has stepped out
  const later = (b) => { if (b.lags) return; b.lags = b.far = true; const f = () => { if (b.on && (lift.to || lift.aboard(cat.pos))) { b.gone = Math.max(b.gone, 0.6); level.later(0.3, f); } else { b.lags = false; b.gone = 0.2; } }; f(); };
  const all = game.buddies.all.map((k) => game[k]).filter((b) => b?.on && b.trail); all.forEach((b) => {
    if (b.job?.rides || b.job?.floats) return; if (!b.group.visible && b.gone > 0) { if (hers && !b.job) later(b); return; } const within = (o) => lift.aboard({ x: o.x, y: o.pos.y, z: o.z }), inside = within(b), mate = all.find((o) => o !== b), how = { speed: 0, look: new Vector3() }, looks = () => { how.look.set(cat.pos.x, cat.pos.y + 0.38, cat.pos.z); return how; };
    if (!inside && !hers) return; if (!inside && (lift.v || b.pos.distanceTo(cat.pos) > 4 || Math.abs(b.pos.y - lift.y) > 1)) { b.send(() => { if (lift.to) return looks(); later(b); if (b.unseen(b.pos)) b.group.visible = false; return null; }); b.gone = 0; b.job.rides = true; return; }
    const out = !hers && !lift.v, dx = b.x - cat.pos.x, past = hers && (inside && Math.abs(dx) > 0.25 ? dx < 0 : cat.pos.x > 0), free = cat.pos.z > mid ? -1 : 1, turn = (o) => Math.hypot(o.x - L.hx, o.z - mid) * (within(o) ? -1 : 1), mine = turn(b); // the lowest goes first: whoever is furthest in, or else nearest to the gate
    /* a place for each. If they're behind her, whoever is in first takes the one that's further round */ const seat = mate?.job?.seat ? -mate.job.seat : !mate ? free : past ? (mine < turn(mate) ? -free : free) : b === game.kevin ? free : mate === game.kevin ? -free : b.z < mate.z ? -1 : 1, x = out ? L.hx + 0.6 : (past ? -1 : 1) * (L.hx - (b === game.kevin ? 0.45 : 0.26)), /* he's the long one */ z = out ? mid : mid + seat * 0.36, way = [{ x: b.x, z: b.z }], round = L.z1 + 0.3, before = b.x > 0 && b.x < L.hx + 0.3 && b.z > L.z0 && b.z < L.z1; /* round the cage, not through the wire */ if (!inside && !before) { if (b.x < -L.hx && b.z < round) way.push({ x: -L.hx - 0.3, z: round }); if (b.x < L.hx + 0.2) way.push({ x: L.hx + 0.35, z: round }); } if ((!inside && !before) || out) way.push({ x: L.hx + (inside ? -0.2 : 0.3), z: mid }); if (past && !(inside && dx < 0)) for (const q of [0.5, -0.3]) way.push({ x: q, z: mid + free * 0.42 }); /* along the wall, not through her */ way.push({ x, z }); let k = 1, u = 0, floor = lift.y;
    /* one after the other */ const rest = () => way.reduce((s, q, j) => s + (j < k ? 0 : Math.hypot(q.x - way[j - 1].x, q.z - way[j - 1].z)), -u), behind = () => mate?.job?.rest?.() > 0.05 && mate.job.turn < mine && mate.pos.distanceTo(b.pos) < 0.8;
    b.send((dt) => {
      carried(b, lift.y - floor); floor = lift.y; let go = 3.2 * dt; const wait = behind(); while (!wait && k < way.length) { const p = way[k - 1], q = way[k], l = Math.hypot(q.x - p.x, q.z - p.z); u = Math.min(l, u + go); const e = l > 0 ? u / l : 1; b.pos.set(p.x + (q.x - p.x) * e, lift.y, p.z + (q.z - p.z) * e); if (l > 0.05) b.yaw = dampAngle(b.yaw, Math.atan2(q.x - p.x, q.z - p.z), 12, dt); go = 0; if (u < l) break; k++; u = 0; }
      if (k < way.length) { how.speed = wait ? 0 : 3.2; lift.late = level.time + 0.1; return looks(); } if (out || !lift.to) return null; b.pos.y = lift.y; b.yaw = dampAngle(b.yaw, Math.atan2(L.hx + 1 - x, mid - z), 8, dt); how.speed = 0; return looks();
    }); b.gone = 0; b.job.rides = true; b.job.rest = rest; b.job.turn = mine; if (!out) b.job.seat = seat;
  });
}

/** While the cat sits with somebody and has to be seen: the buddies go to the far side of the two, sit down there and watch, for as long as on() is true. spots: a place for each; by: a place they go round by, so that nobody walks through between the two */
export function watchers(level, spots, by, on) {
  level.game.buddies.pack.forEach((b, i) => {
    if (b.pos.distanceTo(level.cat.pos) > 6 || Math.abs(b.pos.y - level.cat.pos.y) > 0.8) return; const end = spots[Math.min(i, spots.length - 1)], how = { speed: 0, look: new Vector3() }, flat = (q) => Math.hypot(q.x - b.pos.x, q.z - b.pos.z), way = [by, end]; let k = flat(end) < flat(by) ? 1 : 0, lost = 0, still = 0;
    b.send((dt) => { if (!on()) return null; const p = level.cat, q = way[k]; how.look.set(p.pos.x, p.pos.y + 0.38, p.pos.z); how.pose = 'stand'; if (q) { const d = flat(q); if (d < (k ? 0.08 : 0.4) || lost > 0.8) { k++; lost = 0; } else { how.speed = clamp(d * 2.4, 0.5, 2.8); lost = b.walk(q, how.speed, dt) ? 0 : lost + dt; } return how; } still += dt; how.speed = 0; b.yaw = dampAngle(b.yaw, Math.atan2(p.pos.x - b.pos.x, p.pos.z - b.pos.z), 3, dt); if (still > 0.8) how.pose = 'sit'; return how; });
  });
}
