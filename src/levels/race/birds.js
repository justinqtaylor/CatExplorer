import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, TAU, wrapAngle } from '../../core/util.js';
import { makeLeast, makePiping, makePipingChick } from '../../entities/nestbirds.js';
import { Gulls } from '../gulls.js';
import { Toy } from '../toy.js';
import { edgeAt, SEA } from './surf.js';

// The birds of Race Point: gulls that stand around and wait for somebody to forget something, least terns over the surf, and a family of piping plovers behind a string that keeps people away.

const V3 = THREE.Vector3, PI = Math.PI, tmp = new V3(), rnd = (a, b) => a + (b - a) * Math.random();

/** Where gulls like to stand: [x, meters from the water, how wide, how many] */
const ROOSTS = [[-112, 9, 3, 5], [-52, 11, 3, 4], [-20, 8, 2.5, 3], [8, 14, 3, 3]];
export const raceGulls = (level, low) => new Gulls(level, ROOSTS.flatMap(([x, s, w, n], r) => Array.from({ length: low ? Math.ceil(n / 2) : n }, (_, i) => { const gx = x + rnd(-w, w), z = level.water.zs(gx) + s + rnd(-2, 2); return { at: new V3(gx, level.heightAt(gx, z), z), r, kind: (i + r) % 5 === 4 ? 'black' : 'herring' }; })), { sea: SEA });

/** Small terns that hang in the wind over the surf, look down, and fall in */
export class Terns {
  constructor(level, low) { this.level = level; this.list = Array.from({ length: low ? 2 : 4 }, (_, i) => { const b = makeLeast(); b.group.rotation.order = 'YXZ'; b.group.scale.setScalar(0.62); level.scene.add(b.group); return { b, i, pos: new V3(40 + i * 22, 6, -236), state: 'go', t: rnd(0, 4), x: 40 + i * 22, yaw: 0 }; }); }
  update(dt) {
    const L = this.level, p = L.game.player.pos, W = L.water; for (const o of this.list) {
      o.t -= dt; const mid = clamp(p.x, -260, 300), z0 = W.zs(o.pos.x); if (o.state === 'go') { if (o.t < 0) { o.state = 'hang'; o.t = rnd(1.6, 3.2); } const aim = tmp.set(o.x, SEA + 5.5 + Math.sin(L.time * 0.5 + o.i), W.zs(o.x) - 9 - o.i * 3), d = aim.distanceTo(o.pos); if (d < 2) o.x = clamp(mid + rnd(-50, 50), -380, 500); const v = Math.min(6.5, d); aim.sub(o.pos).multiplyScalar(v / (d || 1)); (o.v ||= new V3()).lerp(aim, 1 - Math.exp(-2 * dt)); o.pos.addScaledVector(o.v, dt); if (Math.hypot(o.v.x, o.v.z) > 0.5) o.yaw = dampAngle(o.yaw, Math.atan2(o.v.x, o.v.z), 4, dt); o.b.update(dt, { fly: 1, flap: 0.8 }); o.tip = damp(o.tip || 0, 0, 5, dt); }
      else if (o.state === 'hang') { o.pos.y += Math.sin(L.time * 9) * 0.05 * dt; o.yaw = dampAngle(o.yaw, 2.2, 3, dt); o.b.update(dt, { fly: 1, flap: 1 }); o.tip = damp(o.tip || 0, -0.25, 4, dt); if (o.t < 0) { o.state = Math.random() < 0.6 ? 'fall' : 'go'; o.t = rnd(3, 7); o.vy = 0; } }
      else { o.vy += 12 * dt; o.pos.y -= o.vy * dt; o.tip = damp(o.tip || 0, 1.3, 9, dt); o.b.update(dt, { fly: 1, flap: 0 }); if (o.pos.y < SEA + 0.1) { const d = o.pos.distanceTo(p); if (d < 90) { L.game.particles.splash({ x: o.pos.x, y: SEA + 0.1, z: o.pos.z }, 14); L.game.audio.hiss({ f0: 1400, f1: 2600, t: 0.16, g: 0.03 * smooth(60, 8, d), q: 0.7 }); } o.state = 'go'; o.t = rnd(4, 9); (o.v ||= new V3()).set(0, 4, 0); } }
      o.pos.z = Math.min(o.pos.z, z0 + 30); o.b.group.position.copy(o.pos); o.b.group.rotation.set(o.tip || 0, o.yaw, 0); o.b.detail(o.pos.distanceTo(L.game.camera.position));
    }
  }
}

/** The place behind the string: [x from, to, meters from the water from, to] */
export const YARD = [-292, -262, 17, 36];
/** Two old ones and three chicks. They run down to the wet sand, pick, and run back up in front of every wave. A cat that lies still gets to see them from near */
export class Plovers extends Toy {
  constructor(level) { super(level, 'plovers'); level.activities.push({ id: 'plovers', name: 'The smallest birds on the beach', hint: 'Far to the west, past the string with the signs. They run in front of the waves. Sit still, and don\u2019t go in', cap: 8, got: 0 }); const W = level.water; this.list = [0, 1, 2, 3, 4].map((i) => { const old = i < 2, b = old ? makePiping() : makePipingChick(), x = -277 + i * 1.3; b.group.scale.multiplyScalar(1.25); level.scene.add(b.group); return { b, i, old, x, s: 12 + i, yaw: 0, t: rnd(0, 2), run: 0, pos: new V3(x, 0, W.zs(x) + 12) }; }); this.calm = 0; }
  markers() { const W = this.level.water; return [{ pos: new V3(-277, 2.4, W.zs(-277) + 15), label: 'Small birds' }]; }
  #peep(o) { const d = o.pos.distanceTo(this.cat.pos), k = 0.03 * smooth(40, 4, d), A = this.game.audio; if (k > 0.002) { A.tone({ f: o.old ? 2150 : 3100, f1: o.old ? 1750 : 3300, t: o.old ? 0.2 : 0.05, g: k * (o.old ? 1 : 0.5), a: 0.02, wet: 1, bus: A.air }); if (o.old) A.tone({ f: 1750, f1: 1600, t: 0.24, g: k, a: 0.02, delay: 0.24, wet: 1, bus: A.air }); } }
  update(dt) {
    const L = this.level, p = this.cat, W = L.water, T = L.time, far = Math.abs(p.pos.x + 277) > 150, s0 = L.shore(p.pos.x, p.pos.z), inside = p.pos.x > YARD[0] && p.pos.x < YARD[1] && s0 > YARD[2] && s0 < YARD[3], still = p.speed < 0.25 && !p.host; this.calm = still && !inside ? this.calm + dt : Math.max(0, this.calm - dt * 2); let near = 99;
    for (const o of this.list) {
      o.b.group.visible = !far; if (far) continue; const d = o.pos.distanceTo(p.pos); near = Math.min(near, d); const scare = !still && d < (o.old ? 4 : 5), { e, way } = edgeAt(o.x, T); o.t -= dt; let vx = 0, vs = 0;
      if (scare) { const a = Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z); vx = Math.sin(a) * 2.4; vs = Math.cos(a) * 2.4; o.t = 0.4; if (!o.cried || T - o.cried > 2) { o.cried = T; this.#peep(o); } } else if (o.s < e + 0.9 && way > 0) { vs = 2.2; o.t = 0.3; } else { if (o.t < 0) { const r = Math.random(); o.t = rnd(0.4, 1.4); o.do = r < 0.55 ? 'run' : r < 0.85 ? 'pick' : 'look'; const mum = this.list[0], hx = o.i ? mum.x + rnd(-2, 2) : -277 + rnd(-9, 9), hs = clamp(e + rnd(1, 4), 2, 13); o.gx = hx - o.x; o.gs = hs - o.s; if (Math.random() < 0.04) this.#peep(o); } if (o.do === 'run') { const l = Math.hypot(o.gx, o.gs) || 1, v = o.old ? 1.1 : 0.9; vx = (o.gx / l) * v; vs = (o.gs / l) * v; } }
      o.x = clamp(o.x + vx * dt, -300, -250); o.s = clamp(o.s + vs * dt, 0.8, 34); const v = Math.hypot(vx, vs), z = W.zs(o.x) + o.s / W.tilt(o.x); o.pos.set(o.x, L.heightAt(o.x, z), z); if (v > 0.1) o.yaw = dampAngle(o.yaw, Math.atan2(vx, vs), 12, dt); o.b.group.position.copy(o.pos); o.b.group.rotation.set(0, o.yaw, 0); o.b.update(dt, { v: v * 0.55, nod: o.do === 'pick' && v < 0.1 ? 0.9 * Math.max(0, Math.sin(T * 7 + o.i)) : 0, look: o.do === 'look' ? Math.sin(T * 2 + o.i) * 0.9 : 0 }); o.b.detail(o.pos.distanceTo(this.game.camera.position));
    }
    const G = this.game; if (!far && this.calm > 5 && near < 11 && !G.noted('pl_seen')) { G.note('pl_seen'); this.earn(4, 'Small birds', p.pos); } if (!far && this.calm > 12 && near < 6 && !G.noted('pl_near')) { G.note('pl_near'); this.earn(4, 'They ran right past you', p.pos); } if (inside && !this.warned) { this.warned = true; G.hud.hint('The string is there for the birds. Their nests are in the sand', 5); }
  }
}
