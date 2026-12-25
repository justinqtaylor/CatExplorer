import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { makeChick } from '../../entities/babies.js';
import { makeHen } from '../../entities/animals.js';
import { makeCattleEgret, makeDonkey, makeRangeCalf, makeRangeCow, makeRooster } from '../../entities/island.js';
import { makeStray } from '../../entities/strays.js';
import { Toy } from '../toy.js';
import { SEA, roadZ, salinaAt } from './layout.js';

// Who lives here now that the salt is gone: donkeys, cattle, chickens and cats. Nobody owns them, and they go where they like.

const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), tmp = new V(), tmp2 = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** How loud something is from there. */
const loud = (cat, pos, near = 9) => { const d = cat.pos.distanceTo(pos); return d > 90 ? 0 : clamp(near / (d + near * 0.4)); };

/** Common to everybody on foot: where they may go, and how they get there. */
class Folk {
  constructor(level) { this.level = level; this.ph = level.physics; this.probe = new V(); }
  /** Dry, level, open ground with nothing in the way. The banks and walls of the ponds belong to the birds. */
  open(x, z, r) {
    const H = this.level.heightAt, h = H(x, z) - SEA; if (h < 1.84 || h > 3.6 || Math.abs(H(x + 0.6, z) - H(x - 0.6, z)) > 0.4 || Math.abs(H(x, z + 0.6) - H(x, z - 0.6)) > 0.4 || salinaAt(x, z) > -2.7) return false;
    if (this.ph.ground(x, z, h + SEA + 1.2).y > h + SEA + 0.12) return false; return !this.ph.resolve(this.probe.set(x, h + SEA, z), r, 1.1, 0.15);
  }
  line(a, x, z, r) { const l = Math.hypot(x - a.x, z - a.z), n = Math.ceil(l / 0.45); for (let i = 1; i <= n; i++) if (!this.open(lerp(a.x, x, i / n), lerp(a.z, z, i / n), r)) return false; return true; }
  /** Somewhere to go inside one of the zones [x0, x1, z0, z1], in a straight line from here. */
  somewhere(a, far = 9) { for (let i = 0; i < 9; i++) { const q = a.zone, x = clamp(a.pos.x + rnd(-far, far), q[0], q[1]), z = clamp(a.pos.z + rnd(-far, far), q[2], q[3]); if (Math.hypot(x - a.pos.x, z - a.pos.z) > 1.2 && this.line(a.pos, x, z, a.r)) return new V(x, 0, z); } return null; }
  /** One step at speed a.v in the direction of a.yaw. Leans with the ground, `half` is half its length. */
  step(a, dt, half = 0.45) {
    const H = this.level.heightAt; if (a.v > 0.01) { a.pos.x += Math.sin(a.yaw) * a.v * dt; a.pos.z += Math.cos(a.yaw) * a.v * dt; if (this.ph.resolve(a.pos, a.r, 1, 0.3)) a.stuck = (a.stuck || 0) + dt; else a.stuck = 0; } a.pos.y = H(a.pos.x, a.pos.z); const s = Math.sin(a.yaw) * half, c = Math.cos(a.yaw) * half; a.lean = damp(a.lean ?? 0, -Math.atan2(H(a.pos.x + s, a.pos.z + c) - H(a.pos.x - s, a.pos.z - c), half * 2), 8, dt); a.group.position.copy(a.pos); a.group.rotation.set(a.lean, a.yaw, 0, 'YXZ');
  }
  /** Big animals do not make room for a cat: she goes round. */
  block(a, c, r, h, spots) { if (c.host || c.lunging || c.pos.y > a.pos.y + h) return; for (const k of spots) { const x = a.pos.x + Math.sin(a.yaw) * k, z = a.pos.z + Math.cos(a.yaw) * k, d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < r && d > 0.001) { c.pos.x += ((c.pos.x - x) / d) * (r - d); c.pos.z += ((c.pos.z - z) / d) * (r - d); } } }
}

// ---- Donkeys ----

/** In and out: the breath that whistles, and the one that saws. [start, length, in or out] */
const HEEHAW = [[0, 0.34, 1], [0.36, 0.52, 0], [0.94, 0.30, 1], [1.26, 0.56, 0], [1.88, 0.26, 1], [2.16, 0.62, 0], [2.92, 0.50, 0], [3.52, 0.62, 0]];
const LANDMARKS = [[-52, 21, 'Past the White House'], [-3, 27, "Past St. John's Church"], [27, 47, 'Past the old salt shed'], [32, 25, 'Past the Brown House'], [48, 22, 'Past the little grey hut']];

export class Donkeys extends Toy {
  constructor(level, folk) {
    super(level, 'donkey'); this.folk = folk; this.rest = 0; this.noise = 14; this.list = [[0, -72, 35.2, 1.2, [-94, -61, 31, 39]], [1, -14, 38.2, -1.9, [-31, -4, 34, 39.5]], [2, 19.4, 30, 2.6, [15.5, 23.5, 13, 39]], [3, 60, 37.8, -1.2, [53, 73, 32, 41]], [4, 41, 34.6, 0.6, [36, 53, 31, 41]]].map(([kind, x, z, yaw, zone]) => { const a = makeDonkey(kind); Object.assign(a, { pos: new V(x, level.heightAt(x, z), z), yaw, zone, v: 0, r: 0.42, state: 'graze', t: rnd(3, 12), ears: 0, bray: 0, look: 0, dir: Math.sin(yaw) > 0 ? 1 : -1, back: new V() }); level.scene.add(a.group); return a; });
  }
  markers() { return this.list.map((a) => ({ pos: a.pos, label: 'Donkey' })); }
  bray(a) { if (a.bray > 0) return; a.bray = 4.4; const g = loud(this.cat, a.pos, 12), k = 0.9 + Math.random() * 0.2, A = this.game.audio; if (g < 0.03) return; HEEHAW.forEach(([t, l, up], i) => { const w = g * (i > 5 ? 0.6 : 1); if (up) { A.voice({ pitch: [430 * k, 690 * k, 640 * k], form1: [800, 1250, 1100], form2: [2300, 2700, 2500], t: l, g: 0.13 * w, vib: 17, delay: t }); A.hiss({ f0: 1500, f1: 2600, t: l, g: 0.05 * w, q: 2, delay: t }); } else { A.voice({ pitch: [300 * k, 285 * k, 215 * k], form1: [620, 780, 560], form2: [1450, 1300, 1050], t: l, g: 0.27 * w, vib: 31, delay: t }); A.voice({ pitch: [152 * k, 143 * k, 108 * k], form1: [500, 640, 480], form2: [1200, 1150, 950], t: l, g: 0.13 * w, vib: 29, delay: t }); } }); }
  /** Something is worth listening to: every ear on the island goes up. */
  hark(secs, from) { for (const a of this.list) { a.hark = secs; a.harkAt = from; } }
  target(p) { if (p.host || this.rest > 0) return null; let best = null, bd = 2.7; for (const a of this.list) { const d = p.pos.distanceTo(a.back); if (d < bd) { bd = d; best = a; } } return best && p.pos.y < best.back.y - 0.25 ? { pos: best.back.clone(), track: best, label: 'Leap onto the donkey', range: 2.7, pounce: true, weight: 0.5 } : null; }
  mount(a) { this.rider = a; this.t = this.paid = 0; this.stop = 0; this.next = rnd(9, 15); this.seen = new Set(); a.dir = Math.sin(a.yaw) >= 0 ? 1 : -1; if (a.pos.x > 52) a.dir = -1; if (a.pos.x < -84) a.dir = 1; this.cat.attach(this); this.game.audio.land(0.5); a.ears = 1; this.game.hud.hint('It knows the way. Press Space to hop off.', 4.5); this.earn(4, 'Up on a donkey', a.back); }
  control(dt, p, input) {
    const a = this.rider, still = a.v < 0.15; this.t += dt; p.pos.copy(a.back); p.yaw = dampAngle(p.yaw, a.yaw, 6, dt); p.pose = this.t < 0.35 ? 'stalk' : still && this.stop > 1 ? 'sit' : 'loaf'; p.hostSpeed = 0; p.happy = 1;
    if (this.t > 0.5 && input.hit('jump')) { const s = p.yaw + (input.move.x > 0.3 ? -1.2 : input.move.x < -0.3 ? 1.2 : 0); p.vel.set(Math.sin(s) * 3.4, 5.6, Math.cos(s) * 3.4); return false; } return true;
  }
  released() { const a = this.rider; this.rider = null; this.rest = 1.2; if (a) { a.state = 'look'; a.t = 4; a.ears = 1; } }
  /** Where a donkey with a cat on its back goes: along Victoria Street, with stops of its own. */
  #ride(a, dt) {
    const x = a.pos.x; this.next -= dt; if (this.stop > 0) { this.stop -= dt; a.down = this.stop > 0.8 && this.mood === 'eat'; a.want = 0; a.ears = this.mood === 'look' ? 1 : 0.2; if (this.mood !== 'look') a.look = 0; } else {
      a.down = false; a.want = 1.75; a.look = 0; a.ears = 0.45; if (x > 67) a.dir = -1; if (x < -95) a.dir = 1; const ax = x + a.dir * 4; a.goal = toward(a.pos, tmp.set(ax, 0, roadZ(ax) + 0.7));
      for (const [lx, lz, text] of LANDMARKS) if (!this.seen.has(text) && Math.abs(x - lx) < 1.2 && Math.abs(a.pos.z - roadZ(x)) < 3) { this.seen.add(text); this.stop = 2.6; this.mood = 'look'; a.look = wrapAngle(toward(a.pos, tmp.set(lx, 0, lz)) - a.yaw); this.earn(4, text, a.back); }
      if (this.next < 0) { this.next = rnd(13, 22); this.mood = Math.random() < 0.45 ? 'bray' : 'eat'; this.stop = this.mood === 'bray' ? 4.6 : rnd(3, 4.6); if (this.mood === 'bray') this.bray(a); else a.look = 0; }
    }
    if (this.t - this.paid > 15 && a.v > 1) { this.paid = this.t; this.earn(1, 'Clip, clop', a.back); }
    const beat = Math.floor((a.beat || 0) * 4); if (beat !== this.hoof && a.v > 0.4) { this.hoof = beat; this.game.audio.tone({ f: 260 + (beat % 2) * 40, f1: 130, t: 0.045, g: 0.035, type: 'triangle' }); }
  }
  update(dt) {
    const c = this.cat, F = this.folk, slow = c.speed < 2; this.rest = Math.max(0, this.rest - dt); if ((this.noise -= dt) < 0) { this.noise = rnd(28, 60); const n = this.list[(Math.random() * 5) | 0]; if (n !== this.rider && n.state !== 'walk') { n.state = 'look'; n.t = 6; this.bray(n); } }
    for (const a of this.list) {
      const d = flat(a.pos, c.pos), near = d < 6 && Math.abs(c.pos.y - a.pos.y) < 3; a.t -= dt; a.bray = Math.max(0, a.bray - dt); a.hark = Math.max(0, (a.hark || 0) - dt); let reach = 0;
      if (a === this.rider) this.#ride(a, dt); else {
        a.want = 0; a.down = false; a.ears = near ? 1 : a.state === 'graze' ? -0.15 : 0.2; a.look = near ? wrapAngle(toward(a.pos, c.pos) - a.yaw) : 0;
        if (d < 2.4 && c.speed > 6 && c.grounded && a.state !== 'walk') { a.ears = -1; a.state = 'walk'; const s = toward(c.pos, a.pos); a.to = F.line(a.pos, a.pos.x + Math.sin(s) * 3, a.pos.z + Math.cos(s) * 3, a.r) ? new V(a.pos.x + Math.sin(s) * 3, 0, a.pos.z + Math.cos(s) * 3) : F.somewhere(a, 5); a.t = 5; if (!a.to) a.state = 'look'; }
        if (a.state === 'walk') { const l = flat(a.pos, a.to), wait = d < 1.5 && Math.abs(wrapAngle(toward(a.pos, c.pos) - a.yaw)) < 0.7; a.goal = toward(a.pos, a.to); a.want = wait ? 0 : 0.95; if (l < 0.35 || a.t < 0 || a.stuck > 0.6) { a.state = Math.random() < 0.7 ? 'graze' : 'look'; a.t = rnd(6, 18); } }
        else if (a.state === 'graze') { a.down = !(near && d < 3.4) && a.bray <= 0 && a.hark <= 0; if (a.t < 0) { a.to = F.somewhere(a); a.state = a.to ? 'walk' : 'look'; a.t = a.to ? 16 : 3; } } else if (a.t < 0) { a.state = 'graze'; a.t = rnd(5, 14); }
        // Bends down to sniff at a cat that sits still in front of it
        const ahead = Math.abs(a.look) < 0.8; if (near && d < 1.75 && d > 0.7 && ahead && slow && c.speed < 0.3 && c.pos.y < a.pos.y + 0.6) { reach = 1; a.ears = 1; } F.block(a, c, 0.45, c.grounded ? 0.95 : 0.6, [0.34, -0.42]);
        if (a.hark > 0) { a.ears = 1; a.look = wrapAngle(toward(a.pos, a.harkAt) - a.yaw); }
        // Land on its back
        if (!c.host && !c.grounded && c.vel.y < 0 && !this.rest && d < 0.8) { const dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z, s = Math.sin(a.yaw), k = Math.cos(a.yaw), lx = dx * k - dz * s, lz = dx * s + dz * k; if (Math.abs(lx) < 0.42 && lz > -0.66 && lz < 0.46 && c.pos.y > a.pos.y + 0.68 && c.pos.y < a.pos.y + 1.35) this.mount(a); }
      }
      for (const o of this.list) if (o !== a) { const q = flat(o.pos, a.pos); if (q < 1.5 && q > 0) { a.pos.x += ((a.pos.x - o.pos.x) / q) * (1.5 - q) * 0.1; a.pos.z += ((a.pos.z - o.pos.z) / q) * (1.5 - q) * 0.1; } }
      a.v = damp(a.v, a.want, a.want > a.v ? 1.6 : 3.2, dt); if (a.v > 0.05 && a.goal != null) a.yaw = dampAngle(a.yaw, a.goal, a === this.rider ? 1.3 : 1.7, dt); F.step(a, dt);
      const s = Math.sin(a.yaw), k = Math.cos(a.yaw); a.back.set(a.pos.x - s * 0.13, a.pos.y + 1.055 + (a.b.body.position.y - 0.86) + Math.sin(a.lean) * 0.13, a.pos.z - k * 0.13);
      const far = c.pos.distanceTo(a.pos), B = a.bray > 0 ? 4.4 - a.bray : -1, blow = B < 0 ? null : HEEHAW.find(([t, l]) => B >= t && B < t + l); a.wait = (a.wait || 0) + dt; a.skip = ((a.skip || 0) + 1) % (far > 70 ? 4 : far > 38 ? 2 : 1); if (a.skip) continue;
      a.pose(a.wait, a.v, { down: a.down, ears: B >= 0 ? -0.4 : a.ears, yaw: B >= 0 ? 0 : a.look, reach, raise: B >= 0 ? 1 : a.hark > 0 ? 0.35 : 0, jaw: blow ? (blow[2] ? 0.55 : 1) : 0 }); a.wait = 0; a.detail(far);
    }
  }
}

// ---- Cattle and the egrets that go with them ----

class Cattle {
  constructor(level, folk) {
    this.level = level; this.folk = folk; const zone = [-95, -63, 7, 36]; this.list = [[makeRangeCow(0), -72, 25, 0.9], [makeRangeCow(1), -84, 19, 2.4], [makeRangeCalf(), -73.5, 22, 1.6]].map(([a, x, z, yaw], i) => { Object.assign(a, { pos: new V(x, level.heightAt(x, z), z), yaw, zone, v: 0, r: i === 2 ? 0.45 : 0.75, state: 'graze', t: rnd(4, 14), calf: i === 2 }); level.scene.add(a.group); return a; });
    this.birds = [[0, 1], [1, 0]].map(([cow, up]) => { const e = makeCattleEgret(); Object.assign(e, { cow: this.list[cow], up: !!up, side: cow ? -1 : 1, pos: new V(), yaw: 0, fly: 0, from: new V(), at: new V(), t: rnd(8, 20), v: 0, peck: 0 }); level.scene.add(e.group); this.#place(e, e.pos); return e; }); this.noise = 20;
  }
  /** Where a bird wants to be: on the back of its cow, or in the grass beside her head. */
  #place(e, out) { const a = e.cow, s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = e.up ? 0 : 1.15 * e.side, z = e.up ? -0.28 : 1.0; out.set(a.pos.x + x * c + z * s, 0, a.pos.z - x * s + z * c); out.y = e.up ? a.pos.y + 1.335 : this.level.heightAt(out.x, out.z); return out; }
  update(dt) {
    const c = this.level.cat, F = this.folk; if ((this.noise -= dt) < 0) { this.noise = rnd(35, 80); const a = this.list[(Math.random() * 3) | 0], g = loud(c, a.pos); if (g > 0.05) this.level.game.audio.moo(a.calf ? 1.7 : 0.95, g); a.state = 'look'; a.t = 4; }
    for (const a of this.list) {
      const d = flat(a.pos, c.pos), near = d < 7; a.t -= dt; let want = 0, reach = 0; if (a.state === 'walk') { want = a.calf ? 1.05 : 0.75; a.goal = toward(a.pos, a.to); if (flat(a.pos, a.to) < 0.5 || a.t < 0 || a.stuck > 0.6) { a.state = Math.random() < 0.75 ? 'graze' : 'look'; a.t = rnd(9, 26); } if (d < 2 && Math.abs(wrapAngle(toward(a.pos, c.pos) - a.yaw)) < 0.7) want = 0; }
      else if (a.t < 0) { if (a.calf) { const m = this.list[0], q = rnd(0, TAU); a.to = new V(m.pos.x + Math.sin(q) * 2.4, 0, m.pos.z + Math.cos(q) * 2.4); if (!F.line(a.pos, a.to.x, a.to.z, a.r)) a.to = null; } else a.to = F.somewhere(a, 8); a.state = a.to ? 'walk' : 'graze'; a.t = a.to ? 18 : 5; }
      if (a.calf && near && d < 1.9 && c.speed < 0.4) reach = 1; F.block(a, c, a.calf ? 0.34 : 0.52, a.calf ? 0.7 : 1.1, a.calf ? [0.22, -0.26] : [0.45, -0.1, -0.65]); for (const o of this.list) if (o !== a) { const q = flat(o.pos, a.pos), m = a.calf || o.calf ? 1.5 : 2.4; if (q < m && q > 0) { a.pos.x += ((a.pos.x - o.pos.x) / q) * (m - q) * 0.08; a.pos.z += ((a.pos.z - o.pos.z) / q) * (m - q) * 0.08; } }
      a.v = damp(a.v, want, want > a.v ? 1.4 : 3, dt); if (a.v > 0.05) a.yaw = dampAngle(a.yaw, a.goal, 1.2, dt); F.step(a, dt, a.calf ? 0.3 : 0.6); const far = c.pos.distanceTo(a.pos); a.wait = (a.wait || 0) + dt; a.skip = ((a.skip || 0) + 1) % (far > 70 ? 4 : far > 38 ? 2 : 1); if (a.skip) continue; a.pose(a.wait, a.v, { down: a.state === 'graze' && !(near && d < 4), ears: near ? 1 : 0, yaw: near ? wrapAngle(toward(a.pos, c.pos) - a.yaw) : 0, reach }); a.wait = 0;
    }
    for (const e of this.birds) {
      const far = c.pos.distanceTo(e.pos); e.t -= dt; if (!e.fly && ((far < 2.6 && c.speed > 2.4) || (far < 1.3) || (e.t < 0 && Math.random() < 0.5))) { e.fly = 0.001; e.from.copy(e.pos); if (!e.up || Math.random() < 0.6) e.up = !e.up; if (!e.up) e.side *= -1; if (this.birds.some((o) => o !== e && o.up && e.up && o.cow === e.cow)) e.cow = this.list[e.cow === this.list[0] ? 1 : 0]; e.t = rnd(14, 34); } if (e.t < 0) e.t = rnd(6, 14);
      this.#place(e, tmp); let s; if (e.fly) { const l = e.from.distanceTo(tmp); e.fly = Math.min(1, e.fly + dt / (0.9 + l * 0.17)); const k = smooth(0, 1, e.fly); tmp2.copy(e.pos); e.pos.lerpVectors(e.from, tmp, k); e.pos.y += Math.sin(k * Math.PI) * (0.9 + l * 0.12); if (l > 0.3) e.yaw = dampAngle(e.yaw, toward(tmp2, e.pos), 8, dt); s = { v: 0, neck: 'fly', wings: 1, beat: 1, fly: smooth(0, 0.15, e.fly) * smooth(1, 0.82, e.fly) }; if (e.fly >= 1) e.fly = 0; }
      else if (e.up) { e.pos.copy(tmp); e.yaw = dampAngle(e.yaw, e.cow.yaw + 0.5 * e.side, 3, dt); s = { v: 0, neck: Math.sin(this.level.time * 0.3 + e.side) > 0.3 ? 'tall' : 'hunch', yaw: Math.sin(this.level.time * 0.4) * 0.6 }; }
      else { const l = flat(e.pos, tmp); if (l > 0.5) e.go = true; if (l < 0.12) e.go = false; e.v = damp(e.v, e.go ? 0.45 + l * 0.35 : 0, 5, dt); if (e.go) e.yaw = dampAngle(e.yaw, toward(e.pos, tmp), 5, dt); e.pos.x += Math.sin(e.yaw) * e.v * dt; e.pos.z += Math.cos(e.yaw) * e.v * dt; e.pos.y = this.level.heightAt(e.pos.x, e.pos.z); e.peck -= dt; if (e.peck < -0.35) e.peck = rnd(1.5, 5); s = { v: e.v, neck: e.go ? 'rest' : e.peck < 0 ? 'strike' : e.peck < 0.8 ? 'peer' : 'tall', quick: e.peck < 0 ? 16 : 5 }; }
      e.group.position.copy(e.pos); e.group.rotation.y = e.yaw; e.group.visible = far < 95; if (e.group.visible) e.pose(dt, s);
    }
  }
}

// ---- Chickens ----

/** Five hens, three chicks, and a rooster who has never stepped aside for anybody. */
export class Chickens extends Toy {
  constructor(level, folk) {
    super(level, 'rooster'); this.folk = folk; const H = (x, z) => new V(x, level.heightAt(x, z), z), zone = [52, 67, 30.6, 34.5]; this.hens = Array.from({ length: 5 }, (_, i) => { const h = makeHen([0, 2, 0, 1, 2][i]), x = 56 + i * 2.1, z = 32 + (i % 2) * 1.4; Object.assign(h, { pos: H(x, z), yaw: i * 1.7, want: i, v: 0, t: i * 0.7, state: 'peck', ph: i, zone, r: 0.16 }); level.scene.add(h.group); return h; });
    this.chicks = Array.from({ length: 3 }, (_, i) => { const k = makeChick(i % 2), at = this.hens[0].pos; Object.assign(k, { pos: new V(at.x + 0.3 * (i - 1), at.y, at.z - 0.4), yaw: 0, v: 0, off: [(i - 1) * 0.26, -0.34 - (i % 2) * 0.16], ph: i }); level.scene.add(k.group); return k; });
    // The wall in front of the last house, seen from the road, and the ground below it
    const r = (this.rooster = makeRooster()), top = (x, z) => { let y = -1, b = z; for (let q = z - 0.6; q <= z + 0.6; q += 0.05) { const g = level.physics.ground(x, q, SEA + 3.9).y; if (g > y + 0.001) { y = g; b = q; } } return new V(x, y, b + 0.12); }; this.posts = [top(61.5, 29.7), H(61.8, 31.4)]; Object.assign(r, { pos: this.posts[0].clone(), yaw: 0.2, at: 0, t: 40, crow: 0, hop: 0, next: 6, stare: 0, rest: 0, v: 0 }); level.scene.add(r.group);
  }
  markers() { return [{ pos: this.rooster.pos, label: 'Rooster' }]; }
  crow() { const r = this.rooster, g = loud(this.cat, r.pos, 14); r.crow = 2.1; if (g < 0.03) return; const A = this.game.audio, f = 0.94 + Math.random() * 0.1; for (const [t, l, p, w] of [[0, 0.16, [560, 800], 0.7], [0.2, 0.12, [740, 790], 0.75], [0.36, 0.26, [820, 1010, 930], 0.95], [0.68, 0.95, [980, 1230, 1150, 1040, 690], 1]]) A.voice({ pitch: p.map((v) => v * f), form1: [1100, 1500, 1300], form2: [2500, 2900, 2500], t: l, g: 0.2 * w * g, vib: l > 0.5 ? 9 : 0, delay: t + 0.25 }); }
  update(dt) {
    const c = this.cat, F = this.folk, A = this.game.audio, H = this.level.heightAt;
    for (const h of this.hens) {
      h.t -= dt; const d = flat(c.pos, h.pos), low = Math.abs(c.pos.y - h.pos.y) < 1.2; if (low && ((d < 2.8 && c.speed > 4.6) || d < 0.6) && h.state !== 'flee' && c.pos.distanceTo(h.pos) < 4) { h.state = 'flee'; h.t = rnd(0.9, 1.7); h.want = toward(c.pos, h.pos) + rnd(-0.6, 0.6); if (Math.random() < 0.7) A.cluck(); this.game.particles.dust(h.pos, 3); }
      if (h.state === 'flee') { h.goal = 4.3; if (h.t < 0) { h.state = 'peck'; h.t = rnd(1, 4); } } else if (h.state === 'walk') { h.goal = 0.6; if (h.t < 0 || h.stuck > 0.3) { h.state = 'peck'; h.t = rnd(2, 6); } } else { h.goal = 0; if (h.t < 0) { const q = F.somewhere(h, 3.4); if (q) { h.want = toward(h.pos, q); h.t = flat(h.pos, q) / 0.6; h.state = 'walk'; } else { h.want = toward(h.pos, tmp.set(60, 0, 32.4)); h.t = 1.5; h.state = 'walk'; } } }
      h.v = damp(h.v, h.goal, 9, dt); if (h.v > 0.05) h.yaw = dampAngle(h.yaw, h.want, h.state === 'flee' ? 10 : 5, dt); h.ph += dt * (3 + h.v * 9); F.step(h, dt, 0.1); const far = c.pos.distanceTo(h.pos); h.group.visible = far < 70; const b = h.bones, w = Math.min(1, h.v), jab = h.state === 'peck' ? Math.max(0, Math.sin(h.ph * 1.7)) * 1.5 : 0; b.l.rotation.x = Math.sin(h.ph * 2) * 0.6 * w; b.r.rotation.x = -b.l.rotation.x; b.body.rotation.x = jab * 0.35; b.neck.rotation.x = jab * 0.75 + Math.sin(h.ph * 4) * 0.12 * w;
    }
    const m = this.hens[0], s = Math.sin(m.yaw), k = Math.cos(m.yaw); for (const q of this.chicks) { tmp.set(m.pos.x + q.off[0] * k + q.off[1] * s, 0, m.pos.z - q.off[0] * s + q.off[1] * k); const l = flat(q.pos, tmp); q.v = damp(q.v, l > 0.12 ? Math.min(4.6, 0.3 + l * 3) : 0, 10, dt); if (q.v > 0.06) { q.yaw = dampAngle(q.yaw, toward(q.pos, tmp), 9, dt); q.pos.x += Math.sin(q.yaw) * q.v * dt; q.pos.z += Math.cos(q.yaw) * q.v * dt; } q.pos.y = H(q.pos.x, q.pos.z); q.group.position.copy(q.pos); q.group.rotation.y = q.yaw; q.ph += dt; q.pose(dt, { v: q.v, peck: q.v < 0.1 && Math.sin(q.ph * 0.9) > 0.4 ? Math.max(0, Math.sin(q.ph * 9)) : 0, flap: smooth(2, 4, q.v) }); q.group.visible = m.group.visible && c.pos.distanceTo(q.pos) < 40; }
    this.#rooster(dt, c);
  }
  /** Look him in the eye, close up, for three seconds. He will not be the one to leave. */
  #rooster(dt, c) {
    const r = this.rooster, d = c.pos.distanceTo(r.pos); r.t -= dt; r.next -= dt; r.rest -= dt; r.crow = Math.max(0, r.crow - dt); const face = Math.abs(wrapAngle(toward(c.pos, r.pos) - c.yaw)) < 1.0, bold = d < 2.1 && !c.host; let flap = 0, walk = 0;
    if (r.hop) { r.hop = Math.min(1, r.hop + dt / 0.75); r.pos.lerpVectors(this.posts[1 - r.at], this.posts[r.at], r.hop); r.pos.y += Math.sin(r.hop * Math.PI) * 0.55; flap = 1; r.yaw = dampAngle(r.yaw, toward(this.posts[1 - r.at], this.posts[r.at]), 8, dt); if (r.hop >= 1) { r.hop = 0; r.next = Math.min(r.next, 2); } }
    else { if (r.t < 0 && !bold) { r.at = 1 - r.at; r.hop = 0.001; r.t = r.at ? rnd(18, 30) : rnd(45, 80); } r.yaw = dampAngle(r.yaw, bold ? toward(r.pos, c.pos) : r.at ? Math.sin(this.level.time * 0.21) * 2 : 0.25 + Math.sin(this.level.time * 0.17) * 0.8, bold ? 7 : 1.5, dt); }
    if (bold && face && c.speed < 1 && r.rest <= 0 && !r.hop) { r.stare += dt; flap = Math.max(flap, smooth(1.2, 2.4, r.stare) * (0.5 + 0.5 * Math.sin(r.stare * 6))); if (r.stare > 3) { r.stare = 0; r.rest = 14; r.next = 20; this.crow(); this.earn(5, 'He was here first', r.pos); } } else r.stare = Math.max(0, r.stare - dt * 2);
    if (r.next < 0 && !r.hop) { r.next = rnd(16, 38); this.crow(); } r.group.position.copy(r.pos); r.group.rotation.y = r.yaw; r.group.visible = d < 80; r.pose(dt, { v: walk, crow: r.crow > 0 && r.crow < 1.95 ? 1 : 0, peck: r.at === 1 && !bold && !r.crow && Math.sin(this.level.time * 0.8) > 0.2, flap: Math.max(flap, r.crow > 1.95 ? 1 : 0) });
  }
}

// ---- The island cats ----

/** Where each one lies in the daytime, how it sits there, and the way it leaves when somebody runs at it. Heights come from what is there. */
const HOMES = [
  { at: [-58.35, 30.3, -1.9], pose: 'loaf', way: [[-60.4, 29.4], [-61.2, 20], [-64, 12], [-67.5, 9]] },
  { at: [-10, 32.2, 0.35], pose: 'sleep', way: [[-14.6, 32.2], [-14.82, 30.6], [-14.82, 20.5]] },
  { at: [33.6, 31.0, 0.7], pose: 'sit', way: [[27.6, 34.0], [26.1, 33.7], [24.8, 33.0]] },
  { at: [12, 40, 2.9], pose: 'loaf', way: [[12, 35.4], [11.6, 33.2], [12, 32.2], [14.6, 32.2], [14.82, 27]] },
];
export class Strays extends Toy {
  constructor(level, folk) {
    super(level, 'strays'); this.folk = folk; const g = (x, z) => new V(x, level.physics.ground(x, z, SEA + 4.6).y, z), kerb = (x, z) => { let b = z, y = -9; for (let q = z - 1.4; q <= z + 1.4; q += 0.05) { const h = level.physics.ground(x, q, SEA + 3.2).y; if (h > y + 0.004) { y = h; b = q; } } return b + 0.14; };
    this.list = HOMES.map((h, i) => { const m = makeStray(i, this.game.settings?.quality === 'low' ? 0 : 7), z = i === 3 ? kerb(h.at[0], roadZ(h.at[0]) + 3) : h.at[1], home = g(h.at[0], z); m.skylight?.(level.env, 1); level.scene.add(m.group); return { m, h, home, pos: home.clone(), yaw: h.at[2], way: h.way.map(([x, y]) => g(x, y)), state: 'rest', t: 0, calm: 0, fear: 0, v: 0, met: 0, again: 0, pose: h.pose }; });
  }
  markers() { return this.list.map((a) => ({ pos: a.pos, label: a.met ? 'A cat you have met' : 'A cat' })); }
  /** One step along a straight line; jumps where the ground does. Returns true on arrival. */
  #go(a, to, v, dt) {
    if (!a.leg || a.leg.to !== to) { const f = a.pos.clone(), l = flat(f, to), up = Math.abs(to.y - f.y) > 0.28; a.leg = { to, f, l, up, t: 0, T: up ? Math.max(0.38, l / Math.max(v, 3.4)) : 0 }; } const g = a.leg; a.yaw = dampAngle(a.yaw, toward(g.f, to), 11, dt);
    if (g.up) { g.t += dt; const k = Math.min(1, g.t / g.T); a.pos.lerpVectors(g.f, to, k); a.pos.y += Math.sin(k * Math.PI) * (0.18 + Math.max(0, to.y - g.f.y) * 0.32); a.pose = k < 0.55 ? 'rise' : 'fall'; a.air = true; a.v = v; if (k >= 1) { a.leg = null; a.air = false; return true; } return false; }
    a.air = false; a.v = damp(a.v, v, 7, dt); const l = flat(a.pos, to), s = Math.min(l, a.v * dt); if (l > 0.001) { a.pos.x += ((to.x - a.pos.x) / l) * s; a.pos.z += ((to.z - a.pos.z) / l) * s; } a.pos.y = this.level.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.34).y; a.pose = v > 3 ? 'run' : 'walk'; if (l - s < 0.05) { a.leg = null; return true; } return false;
  }
  /** Is there a way from here to there without a wall in between? Same height, or down first. */
  #path(a, c) {
    const P = this.level.physics, d = flat(a.pos, c.pos), dir = toward(a.pos, c.pos), out = []; let from = a.pos; if (Math.abs(c.pos.y - a.pos.y) > 0.3) { const k = Math.min(d * 0.55, 1.2), x = a.pos.x + Math.sin(dir) * k, z = a.pos.z + Math.cos(dir) * k, y = P.ground(x, z, a.pos.y + 0.1).y; if (Math.abs(y - c.pos.y) > 0.3) return null; from = new V(x, y, z); out.push(from); }
    for (let k = 0.2; k < flat(from, c.pos) - 0.3; k += 0.2) { const x = from.x + Math.sin(dir) * k, z = from.z + Math.cos(dir) * k; if (Math.abs(P.ground(x, z, from.y + 0.34).y - from.y) > 0.3 || P.resolve(tmp.set(x, from.y + 0.02, z), 0.12, 0.4, 0.32)) return null; } return out;
  }
  #leave(a, fast) { a.state = 'flee'; a.fast = fast; a.i = 0; a.leg = null; a.calm = 0; if (fast) { this.game.audio.hiss({ f0: 3600, f1: 2400, t: 0.3, g: 0.07, q: 0.8 }); this.game.particles.dust(a.pos, 4); } }
  update(dt) {
    const c = this.cat;
    for (const a of this.list) {
      const d = c.pos.distanceTo(a.pos), m = a.m, to = toward(a.pos, c.pos); m.group.visible = d < 75; if (d > 75) continue; a.t += dt; a.again = Math.max(0, a.again - dt); let speed = 0, look = 0, pitch = 0, shut = false; a.air = false;
      // Fright: running close by, or walking right up to it. It goes away again slowly
      const rush = c.host ? 0 : (d < 4.6 && c.speed > 5.2 ? 2.6 : 0) + (d < 2.3 && c.speed > 2.6 ? 1.5 : 0); a.fear = clamp(a.fear + (rush - 0.35) * dt, 0, 1.2); const still = c.speed < 0.35 && c.grounded && !c.host && d < 3.4 && Math.abs(c.pos.y - a.pos.y) < 1.7; a.calm = still ? a.calm + dt : Math.max(0, a.calm - dt * 2);
      if (d < 8) { look = clamp(wrapAngle(to - a.yaw), -1.1, 1.1); pitch = clamp((c.pos.y - a.pos.y) * 0.25, -0.4, 0.4); }
      if (a.state === 'rest') { a.pose = d < 6 ? (a.h.pose === 'sit' ? 'sit' : 'loaf') : a.h.pose; if (d < 4) a.yaw = dampAngle(a.yaw, a.yaw + clamp(look, -0.5, 0.5), 0.6, dt); if (a.fear >= 1) this.#leave(a, true); else if (a.calm > 0.9 && !a.again) { a.state = 'blink'; a.t = 0; } }
      else if (a.state === 'blink') { a.pose = 'sit'; a.yaw = dampAngle(a.yaw, to, 2.5, dt); shut = (a.t > 0.8 && a.t < 1.9) || (a.t > 2.5 && a.t < 3.3); if (a.fear >= 1) this.#leave(a, true); else if (a.t > 3.6) { a.legs = this.#path(a, c); a.state = a.legs ? 'come' : 'wait'; a.i = 0; a.t = 0; a.leg = null; } if (!still && a.t > 1.2 && d > 4) a.state = 'rest'; }
      else if (a.state === 'wait') { a.pose = 'sit'; a.yaw = dampAngle(a.yaw, to, 2.5, dt); if (a.fear >= 1) this.#leave(a, true); else if (d < 1.15 && still) { a.state = 'touch'; a.t = 0; } else if (d > 5 || a.t > 14) { a.state = 'rest'; a.again = 6; } }
      else if (a.state === 'come') {
        if (a.fear >= 1) this.#leave(a, true); else if (a.i < a.legs.length) { if (this.#go(a, a.legs[a.i], 1.6, dt)) a.i++; speed = a.v; } else {
          const n = m.noseWorld(tmp), q = c.model.noseWorld(tmp2), l = Math.hypot(n.x - q.x, n.z - q.z), room = flat(a.pos, c.pos); if (still) c.yaw = dampAngle(c.yaw, toward(c.pos, a.pos), 2.2, dt); a.yaw = dampAngle(a.yaw, to, 5, dt); const go = l > 0.07 && room > 0.62; a.v = damp(a.v, go ? 0.75 * smooth(0.02, 0.35, l) + 0.12 : 0, 6, dt); a.pos.x += Math.sin(a.yaw) * a.v * dt; a.pos.z += Math.cos(a.yaw) * a.v * dt; a.pos.y = this.level.physics.ground(a.pos.x, a.pos.z, a.pos.y + 0.34).y; speed = a.v; a.pose = a.v > 0.1 ? 'walk' : 'stand'; if (!go) { a.state = 'touch'; a.t = 0; } if (!still && d > 3.6 || a.t > 9) { a.state = 'home'; a.i = 0; a.leg = null; a.again = 5; }
        }
      } else if (a.state === 'touch') { a.v = 0; a.pose = 'stand'; if (d > 1.6) { a.state = 'sit'; a.t = 0; } if (still) c.yaw = dampAngle(c.yaw, toward(c.pos, a.pos), 3, dt); a.yaw = dampAngle(a.yaw, to, 5, dt); shut = a.t > 0.5 && a.t < 1.5; if (a.t > 0.9 && !a.done) { a.done = true; const first = !a.met++; this.earn(first ? 5 : 2, first ? 'Nose to nose' : 'Hello again', c.pos); this.game.audio.trill(); this.game.particles.hearts?.(m.noseWorld(tmp).setY(tmp.y + 0.2), 2); c.happy = 2; } if (a.t > 1.7) { a.state = 'sit'; a.t = 0; } }
      else if (a.state === 'sit') { a.done = false; a.pose = 'sit'; m.purr = 1; if (a.fear >= 1) this.#leave(a, true); else if ((d > 3 && a.t > 2) || a.t > 16) { a.state = 'home'; a.i = 0; a.leg = null; a.again = 45; m.purr = 0; } }
      else if (a.state === 'flee') { if (this.#go(a, a.way[a.i], a.air ? 5 : 6.6, dt)) { a.i++; if (a.i >= a.way.length) { a.state = 'away'; a.t = 0; a.fear = 0; } } speed = a.v; }
      else if (a.state === 'away') { a.v = 0; a.pose = a.t > 6 ? 'loaf' : 'sit'; if (a.t > 14 && d > 9) { a.state = 'home'; a.i = a.way.length - 2; a.back = true; a.leg = null; } if (d < 2.4 && a.t > 3) a.t = 3; }
      else if (a.state === 'home') { // Back the way it came
        const goal = a.back && a.i >= 0 ? a.way[a.i] : a.home; if (this.#go(a, goal, 1.5, dt)) { if (goal === a.home) { a.state = 'rest'; a.back = false; a.v = 0; a.turn = a.h.at[2]; } else a.i--; } speed = a.v; if (a.fear >= 1) a.fear = 0.9; }
      if (a.state === 'rest' && a.turn != null) { a.yaw = dampAngle(a.yaw, a.turn, 4, dt); if (Math.abs(wrapAngle(a.yaw - a.turn)) < 0.05) a.turn = null; }
      // Two cats do not stand inside each other
      if (!c.host && d < 0.42 && a.state !== 'touch' && a.state !== 'come') { const q = flat(a.pos, c.pos) || 1; if (Math.abs(c.pos.y - a.pos.y) < 0.4) { c.pos.x += ((c.pos.x - a.pos.x) / q) * (0.42 - d); c.pos.z += ((c.pos.z - a.pos.z) / q) * (0.42 - d); } }
      m.lookT.yaw = a.state === 'flee' || a.state === 'home' ? 0 : look; m.lookT.pitch = pitch; if (shut) m.eyesClosed = damp(m.eyesClosed, 1.35, 9, dt); m.group.position.copy(a.pos); m.group.rotation.y = a.yaw; m.detail(d); a.wait = (a.wait || 0) + dt; a.skip = ((a.skip || 0) + 1) % (d > 35 ? 3 : 1); if (!a.skip) { m.update(a.wait, { pose: a.pose, speed, grounded: !a.air, happy: a.state === 'touch' || a.state === 'sit' }); a.wait = 0; }
    }
  }
}

/** Everybody. The toys among them are updated by the level, the rest here. */
export function buildRoamers(level) {
  const folk = new Folk(level), donkeys = new Donkeys(level, folk), chickens = new Chickens(level, folk), strays = new Strays(level, folk), cattle = new Cattle(level, folk); return { donkeys, cattle, chickens, strays, toys: [donkeys, strays, chickens], update(dt) { cattle.update(dt); } };
}
