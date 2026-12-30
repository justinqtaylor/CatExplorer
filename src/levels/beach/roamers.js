import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, TAU, wrapAngle } from '../../core/util.js';
import { makeChick } from '../../entities/babies.js';
import { makeHen } from '../../entities/animals.js';
import { makeCattleEgret, makeDonkey, makeRangeCalf, makeRangeCow, makeRooster } from '../../entities/island.js';
import { cowFriend, heed } from '../../entities/rub.js';
import { makeStray } from '../../entities/strays.js';
import { Toy } from '../toy.js';
import { STOPS } from './stops.js';
import { HERD } from './wide/course.js';
import { AT, PATHS, SEA, brineAt, cover, outAt, roadZ } from './layout.js';
import { Foals, MISSING } from './foals.js';
import { RUNWAY, runwayAt } from './island.js';

// Who lives here now that the salt is gone: donkeys, cattle, chickens and cats. Nobody owns them, and they go where they like.

const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), tmp = new V(), tmp2 = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** How loud something is from there. */
const loud = (cat, pos, near = 9) => { const d = cat.pos.distanceTo(pos); return d > Math.max(90, near * 8) ? 0 : clamp(near / (d + near * 0.4)); };

/** A rooster, as loud as `g`. */
export function cockcrow(A, g, f = 0.94 + Math.random() * 0.1) { if (g < 0.03) return; for (const [t, l, p, w] of [[0, 0.16, [560, 800], 0.7], [0.2, 0.12, [740, 790], 0.75], [0.36, 0.26, [820, 1010, 930], 0.95], [0.68, 0.95, [980, 1230, 1150, 1040, 690], 1]]) A.voice({ pitch: p.map((v) => v * f), form1: [1100, 1500, 1300], form2: [2500, 2900, 2500], t: l, g: 0.2 * w * g, vib: l > 0.5 ? 9 : 0, delay: t + 0.25 }); }

/** The land beside the roads, all over the island: every 40 m or so a place where somebody could stand and eat. */
const VERGE = []; for (const p of PATHS) { let d = 0; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / (l || 1), nz = (ax - bx) / (l || 1); for (; d < l; d += 40) { const t = d / l, s = VERGE.length % 2 ? 1 : -1, off = 6 + (VERGE.length * 7) % 9; VERGE.push([lerp(ax, bx, t) + nx * off * s, lerp(az, bz, t) + nz * off * s]); } d -= l; } }

/** Common to everybody on foot: where they may go, and how they get there. */
class Folk {
  constructor(level) { this.level = level; this.ph = level.physics; this.probe = new V(); }
  /** Dry, level, open ground with nothing in the way. The banks and walls of the ponds belong to the birds. */
  open(x, z, r) {
    if ((x - 36.8) ** 2 + (z - 34.4) ** 2 < 11) return false; // the old man's place and his window: nobody stands in front of those
    if (x > 320 && x < 920 && z > 940 && z < 1680) { const r = runwayAt(x, z); if (Math.abs(r.side) < 27 && r.along > -20 && r.along < RUNWAY.len + 20) return false; } // the runway: only those stand there that belong to wide/runway.js
    const H = this.level.heightAt, h = H(x, z) - SEA; if (h < 1.84 || h > 19 || outAt(x, z) > -9 || Math.abs(H(x + 0.6, z) - H(x - 0.6, z)) > 0.4 || Math.abs(H(x, z + 0.6) - H(x, z - 0.6)) > 0.4 || brineAt(x, z) > -2.7) return false;
    if (this.ph.ground(x, z, h + SEA + 1.2).y > h + SEA + 0.12) return false; return !this.ph.resolve(this.probe.set(x, h + SEA, z), r, 1.1, 0.15);
  }
  line(a, x, z, r) { const l = Math.hypot(x - a.x, z - a.z), n = Math.ceil(l / 0.45); for (let i = 1; i <= n; i++) if (!this.open(lerp(a.x, x, i / n), lerp(a.z, z, i / n), r)) return false; return true; }
  /** Somewhere to go inside one of the zones [x0, x1, z0, z1], in a straight line from here. */
  somewhere(a, far = 9) { for (let i = 0; i < 9; i++) { const q = a.zone, x = clamp(a.pos.x + rnd(-far, far), q[0], q[1]), z = clamp(a.pos.z + rnd(-far, far), q[2], q[3]); if (Math.hypot(x - a.pos.x, z - a.pos.z) > 1.2 && this.line(a.pos, x, z, a.r)) return new V(x, 0, z); } return null; }
  /** Nobody sees it if something turns up or goes away here: it is far off, or behind her. */
  unseen(o) { const C = this.level.game.camera, look = C.getWorldDirection(tmp), x = o.x - C.position.x, z = o.z - C.position.z, d = Math.hypot(x, z); return d > 170 || (d > 45 && (x * look.x + z * look.z) / d < 0.25); }
  /**
   * There are more donkeys and cows on Salt Cay than people. Here it is always the same few: whoever she has left far behind stands beside the road again where she is going.
   * A place between `lo` and `hi` metres away from her, not in anybody's garden, not in thick scrub, and `gap` metres from all the others. Beside a road if there is one, otherwise out in the open country.
   */
  spot(r, others, gap = 60, lo = 70, hi = 210) {
    const c = this.level.cat.pos, list = [], add = (x, z, less) => { const d = Math.hypot(x - c.x, z - c.z); if (d < lo || d > hi || others.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) return; const s = d * 0.4 + less + Math.random() * 60 - ((x - c.x) * (this.dx || 0) + (z - c.z) * (this.dz || 0)) * 0.4; list.push([s, x, z]); };
    for (const [x, z] of VERGE) add(x, z, 0); for (let i = 0; i < 18; i++) { const a = rnd(0, TAU), d = rnd(lo, hi), x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (outAt(x, z) < -16 && brineAt(x, z) < -5) add(x, z, 25); }
    for (const [, bx, bz] of list.sort((a, b) => a[0] - b[0]).filter(([, x, z]) => this.unseen({ x, z })).slice(0, 7)) for (let i = 0; i < 6; i++) { const x = bx + rnd(-5, 5) * (i > 0), z = bz + rnd(-5, 5) * (i > 0); if (this.open(x, z, r) && cover(x, z, this.level.heightAt(x, z), 0)[0] < 0.35) return new V(x, this.level.heightAt(x, z), z); } return null;
  }
  /** A place beside somebody, for company, where nobody sees it turn up. */
  beside(o, r, others, lo = 4, hi = 11) { for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), d = rnd(lo, hi), x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; if (this.unseen({ x, z }) && this.open(x, z, r) && others.every((q) => Math.hypot(q.x - x, q.z - z) > 3)) return new V(x, this.level.heightAt(x, z), z); } return null; }
  /** Which way she is travelling, over the last half minute. */
  update(dt) { const c = this.level.cat.pos; this.was ||= c.clone(); const l = flat(c, this.was) || 1; if (l > 25) { this.dx = damp(this.dx || 0, (c.x - this.was.x) / l, 3, 1); this.dz = damp(this.dz || 0, (c.z - this.was.z) / l, 3, 1); this.was.copy(c); } }
  /** One step at speed a.v in the direction of a.yaw. Leans with the ground, `half` is half its length. */
  step(a, dt, half = 0.45) {
    const H = this.level.heightAt; if (a.v > 0.01) { a.pos.x += Math.sin(a.yaw) * a.v * dt; a.pos.z += Math.cos(a.yaw) * a.v * dt; if (this.ph.resolve(a.pos, a.r, 1, 0.3)) a.stuck = (a.stuck || 0) + dt; else a.stuck = 0; } a.pos.y = H(a.pos.x, a.pos.z); const s = Math.sin(a.yaw) * half, c = Math.cos(a.yaw) * half; a.lean = damp(a.lean ?? 0, -Math.atan2(H(a.pos.x + s, a.pos.z + c) - H(a.pos.x - s, a.pos.z - c), half * 2), 8, dt); a.group.position.copy(a.pos); a.group.rotation.set(a.lean, a.yaw, 0, 'YXZ');
  }
  /** Big animals do not make room for a cat: she goes round. */
  block(a, c, r, h, spots) { if (c.host || c.rub || c.lunging || c.pos.y > a.pos.y + h) return; for (const k of spots) { const x = a.pos.x + Math.sin(a.yaw) * k, z = a.pos.z + Math.cos(a.yaw) * k, d = Math.hypot(c.pos.x - x, c.pos.z - z); if (d < r && d > 0.001) { c.pos.x += ((c.pos.x - x) / d) * (r - d); c.pos.z += ((c.pos.z - z) / d) * (r - d); } } }
}

// ---- Donkeys ----

/** In and out: the breath that whistles, and the one that saws. [start, length, in or out] */
const HEEHAW = [[0, 0.34, 1], [0.36, 0.52, 0], [0.94, 0.30, 1], [1.26, 0.56, 0], [1.88, 0.26, 1], [2.16, 0.62, 0], [2.92, 0.50, 0], [3.52, 0.62, 0]];

/** The ones that go wherever she goes, besides the first five: [which coat, the coat of the foal]. Those without a foal keep somebody company. At first they all stand a long way off, and then they come, see #follow */
const MORE = [[1, 0], [3, 2], [0, 4], [4, 3], [2], [2, 1], [0], [0, 3], [4], [1, 4], [3]];

export class Donkeys extends Toy {
  constructor(level, folk) {
    super(level, 'donkey'); this.folk = folk; this.noise = 14; this.foals = null; this.move = 2; const herds = [...STOPS.flatMap((s) => s.herd), ...HERD], more = MORE.slice(0, level.game.settings?.quality === 'low' ? 7 : 11).map(([k, foal], i) => { const x = MISSING.mom[0] - 40 + i * 9, z = MISSING.mom[1] + 14 + (i % 2) * 9; return [k, x, z, i, [x - 6, x + 6, z - 6, z + 6], foal]; }); this.list = [[0, -204, 42.6, 1.2, [-222, -186, 40, 47]], [1, -118, 41.6, -1.9, [-134, -109, 38, 44]], [3, 74, 40.8, -1.2, [66, 86, 35, 44]], [4, 46.6, 35.4, 0.6, [42, 55, 31, 41]], [2, ...MISSING.mom, 0.4, [MISSING.mom[0] - 8, MISSING.mom[0] + 8, MISSING.mom[1] - 6, MISSING.mom[1] + 6]], ...herds, ...more].map(([kind, x, z, yaw, zone, foal], i) => { const a = makeDonkey(kind); Object.assign(a, { stays: i > 4 && i < 5 + herds.length, kid: foal, pos: new V(x, level.heightAt(x, z), z), yaw, zone, v: 0, r: 0.42, state: 'graze', t: rnd(3, 12), ears: 0, bray: 0, look: 0 }); level.scene.add(a.group); return a; });
  }
  /** On to where she is going, and her foal with her, if it is not on the way somewhere itself. */
  #follow() {
    const c = this.cat, F = this.folk, all = () => [...this.list, ...(this.cattle?.all || [])].map((o) => o.pos), go = this.list.filter((o) => !o.stays), a = go.reduce((m, o) => (flat(o.pos, c.pos) > flat(m.pos, c.pos) ? o : m)); if (go.filter((o) => flat(o.pos, c.pos) > 260).length > 3) this.move = 0.25; if (flat(a.pos, c.pos) < 260 || !F.unseen(a.pos)) return; const kid = a.child, out = kid && (kid === this.foals.rider || kid.state === 'stay' || flat(kid.pos, c.pos) < 80);
    const rest = all().filter((o) => o !== a.pos), pal = !a.child && go.filter((o) => o.child && o !== a && flat(o.pos, c.pos) < 230 && !go.some((k) => k !== a && !k.child && flat(k.pos, o.pos) < 14)).sort(() => Math.random() - 0.5)[0], p = (pal && F.beside(pal.pos, a.r, rest)) || F.spot(a.r, rest, 45, 70, 235); if (!p) return; a.pos.copy(p); a.zone = [p.x - 9, p.x + 9, p.z - 7, p.z + 7]; if (kid) { kid.zone = a.zone; if (!out) this.foals.bring(kid); } a.state = 'graze'; a.t = rnd(3, 10); a.v = 0; a.yaw = rnd(0, TAU); a.to = null;
  }
  /** A foal has a high voice and gives up after the first few breaths. */
  bray(a, high = 1, n = HEEHAW.length, far = 12) { if (a.bray > 0) return; const e = HEEHAW[n - 1]; a.bray = a.called = e[0] + e[1] + 0.26; const g = loud(this.cat, a.pos, far) * (high > 1 ? 0.6 : 1), k = (0.9 + Math.random() * 0.2) * high, A = this.game.audio; if (g < 0.03) return; HEEHAW.slice(0, n).forEach(([t, l, up], i) => { const w = g * (i > 5 ? 0.6 : 1); if (up) { A.voice({ pitch: [430 * k, 690 * k, 640 * k], form1: [800, 1250, 1100], form2: [2300, 2700, 2500], t: l, g: 0.13 * w, vib: 17, delay: t }); A.hiss({ f0: 1500, f1: 2600, t: l, g: 0.05 * w, q: 2, delay: t }); } else { A.voice({ pitch: [300 * k, 285 * k, 215 * k], form1: [620, 780, 560], form2: [1450, 1300, 1050], t: l, g: 0.27 * w, vib: 31, delay: t }); A.voice({ pitch: [152 * k, 143 * k, 108 * k], form1: [500, 640, 480], form2: [1200, 1150, 950], t: l, g: 0.13 * w, vib: 29, delay: t }); } }); }
  /** Something is worth listening to: every ear on the island goes up. */
  hark(secs, from) { for (const a of [...this.list, ...(this.foals?.list || [])]) { a.hark = secs; a.harkAt = from; } }
  /** The one that is nearest to her. */
  get nearest() { const c = this.cat.pos; return this.list.reduce((m, o) => (flat(o.pos, c) < flat(m.pos, c) ? o : m)); }
  breath(at) { return HEEHAW.find(([t, l]) => at >= t && at < t + l); }
  update(dt) {
    const c = this.cat, F = this.folk, slow = c.speed < 2; F.update(dt); if ((this.move -= dt) < 0) { this.move = 1.5; this.#follow(); } if ((this.noise -= dt) < 0) { this.noise = rnd(28, 60); const by = this.list.filter((o) => flat(o.pos, c.pos) < 160), n = by.length ? by[(Math.random() * by.length) | 0] : this.nearest; if (n.state !== 'walk') { n.state = 'look'; n.t = 6; this.bray(n); } }
    for (const a of this.list) {
      const d = flat(a.pos, c.pos), near = d < 6 && Math.abs(c.pos.y - a.pos.y) < 3; a.group.visible = d < 420; if (d > 420 && a.stays && !(a.child && this.foals.away(a.child))) continue; a.t -= dt; a.bray = Math.max(0, a.bray - dt); a.hark = Math.max(0, (a.hark || 0) - dt); let reach = 0;
      const kid = a.child, away = kid && flat(kid.pos, a.pos) > 9; a.want = 0; a.down = false; a.ears = near ? 1 : a.state === 'graze' ? -0.15 : 0.2; a.look = near ? wrapAngle(toward(a.pos, c.pos) - a.yaw) : 0;
      // Her foal is off with somebody: she looks after it, and walks as far that way as she ever goes
      if (away && a.state !== 'walk' && a.miss > 0) { a.miss -= dt; if (!near) { a.ears = 1; a.look = wrapAngle(toward(a.pos, kid.pos) - a.yaw); } if (a.state === 'graze') { a.state = 'look'; a.t = rnd(3, 6); } if (a.t < 0) { const q = a.zone, x = clamp(kid.pos.x, q[0], q[1]), z = clamp(kid.pos.z, q[2], q[3]), l = Math.hypot(x - a.pos.x, z - a.pos.z), k = Math.min(1, 6 / (l || 1)); a.to = new V(a.pos.x + (x - a.pos.x) * k, 0, a.pos.z + (z - a.pos.z) * k); if (l > 1.5 && F.line(a.pos, a.to.x, a.to.z, a.r)) { a.state = 'walk'; a.t = 12; } else a.t = 5; } }
      if (d < 2.4 && c.speed > 6 && c.grounded && a.state !== 'walk') { a.ears = -1; a.state = 'walk'; const s = toward(c.pos, a.pos); a.to = F.line(a.pos, a.pos.x + Math.sin(s) * 3, a.pos.z + Math.cos(s) * 3, a.r) ? new V(a.pos.x + Math.sin(s) * 3, 0, a.pos.z + Math.cos(s) * 3) : F.somewhere(a, 5); a.t = 5; if (!a.to) a.state = 'look'; }
      if (a.state === 'walk') { const l = flat(a.pos, a.to), wait = d < 1.5 && Math.abs(wrapAngle(toward(a.pos, c.pos) - a.yaw)) < 0.7; a.goal = toward(a.pos, a.to); a.want = wait ? 0 : 0.95; if (l < 0.35 || a.t < 0 || a.stuck > 0.6) { a.state = Math.random() < 0.7 ? 'graze' : 'look'; a.t = rnd(6, 18); } }
      else if (a.state === 'graze') { a.down = !(near && d < 3.4) && a.bray <= 0 && a.hark <= 0; if (a.t < 0) { a.to = F.somewhere(a); a.state = a.to ? 'walk' : 'look'; a.t = a.to ? 16 : 3; } } else if (a.t < 0) { a.state = 'graze'; a.t = rnd(5, 14); }
      // Bends down to sniff at a cat that sits still in front of it
      const ahead = Math.abs(a.look) < 0.8; if (near && d < 1.75 && d > 0.7 && ahead && slow && c.speed < 0.3 && c.pos.y < a.pos.y + 0.6) { reach = 1; a.ears = 1; } F.block(a, c, 0.45, c.grounded ? 0.95 : 0.6, [0.34, -0.42]);
      if (a.hark > 0) { a.ears = 1; a.look = wrapAngle(toward(a.pos, a.harkAt) - a.yaw); }
      // Not a place to sit: whoever lands on this back is shrugged off to the side
      if (!c.host && !c.grounded && c.vel.y < 0 && d < 0.8) { const dx = c.pos.x - a.pos.x, dz = c.pos.z - a.pos.z, s = Math.sin(a.yaw), k = Math.cos(a.yaw), lx = dx * k - dz * s, lz = dx * s + dz * k; if (Math.abs(lx) < 0.42 && lz > -0.66 && lz < 0.46 && c.pos.y > a.pos.y + 0.68 && c.pos.y < a.pos.y + 1.35) { const o = (lx < 0 ? -1 : 1) * 2.8; c.vel.set(k * o, 3.2, -s * o); c.flung = true; c.lunging = false; c.peak = c.pos.y; a.ears = -1; a.state = 'look'; a.t = 3; this.game.audio.land(0.3); } }
      for (const o of this.list) if (o !== a) { const q = flat(o.pos, a.pos); if (q < 1.5 && q > 0) { a.pos.x += ((a.pos.x - o.pos.x) / q) * (1.5 - q) * 0.1; a.pos.z += ((a.pos.z - o.pos.z) / q) * (1.5 - q) * 0.1; } }
      a.v = damp(a.v, a.want, a.want > a.v ? 1.6 : 3.2, dt); if (a.v > 0.05 && a.goal != null) a.yaw = dampAngle(a.yaw, a.goal, 1.7, dt); F.step(a, dt);
      const far = c.pos.distanceTo(a.pos), B = a.bray > 0 ? a.called - a.bray : -1, blow = B >= 0 && this.breath(B); a.wait = (a.wait || 0) + dt; a.skip = ((a.skip || 0) + 1) % (far > 70 ? 4 : far > 38 ? 2 : 1); if (a.skip) continue;
      a.pose(a.wait, a.v, { down: a.down, ears: B >= 0 ? -0.4 : a.ears, yaw: B >= 0 ? 0 : a.look, reach, raise: B >= 0 ? 1 : a.hark > 0 ? 0.35 : 0, jaw: blow ? (blow[2] ? 0.55 : 1) : 0 }); a.wait = 0; a.detail(far);
    }
  }
}

// ---- Cattle and the egrets that go with them ----

class Cattle {
  /** x0, z0: where the herd is at first. who: its animals, 0 and 1 are cows, 2 is a calf. A cow comes first: the calves stay with her. */
  constructor(level, folk, [x0, z0], who) {
    this.level = level; this.folk = folk; const zone = [x0 - 16, x0 + 16, z0 - 14, z0 + 10]; this.move = 3; this.calm = 0; this.list = who.map((k, i) => { const a = k === 2 ? makeRangeCalf() : makeRangeCow(k), [dx, dz, yaw] = [[0, 0, 0.9], [-9, -5, 2.4], [-1.5, -3, 1.6], [2, -3.5, 0.3]][i], x = x0 + dx, z = z0 + dz; Object.assign(a, { pos: new V(x, level.heightAt(x, z), z), yaw, zone, v: 0, r: k === 2 ? 0.45 : 0.75, state: 'graze', t: rnd(4, 14), calf: k === 2, cool: 0, kiss: 0 }); level.scene.add(a.group); return a; }); this.all = this.list; const cows = this.list.filter((a) => !a.calf);
    this.birds = cows.map((_, i) => [i, 1 - i]).map(([cow, up]) => { const e = makeCattleEgret(); Object.assign(e, { cow: cows[cow], up: !!up, side: cow ? -1 : 1, pos: new V(), yaw: 0, fly: 0, from: new V(), at: new V(), t: rnd(8, 20), v: 0, peck: 0 }); level.scene.add(e.group); this.#place(e, e.pos); return e; }); this.noise = 20;
  }
  /** The herd goes on with her as well. */
  #follow() {
    const F = this.folk, c = this.level.cat, m = this.list[0]; if (flat(m.pos, c.pos) < 300 || this.list.some((a) => !F.unseen(a.pos) || flat(a.pos, c.pos) < 90)) return; const p = F.spot(0.75, [...this.donkeys.list, ...this.all.filter((o) => !this.list.includes(o))].map((o) => o.pos), 45, 90, 240); if (!p) return; const zone = [p.x - 16, p.x + 16, p.z - 12, p.z + 12], all = [p]; for (const [i, a] of this.list.entries()) { let q = p; for (let k = 0; i && k < 24; k++) { const w = rnd(0, TAU), d = a.calf ? rnd(2.2, 4) : rnd(4, 11), x = p.x + Math.sin(w) * d, z = p.z + Math.cos(w) * d; if (F.open(x, z, a.r) && all.every((o) => Math.hypot(o.x - x, o.z - z) > 2.2)) { q = new V(x, this.level.heightAt(x, z), z); break; } } all.push(q); a.pos.copy(q); a.zone = zone; a.state = 'graze'; a.t = rnd(3, 12); a.v = 0; a.yaw = rnd(0, TAU); a.to = null; }
    for (const e of this.birds) { e.fly = 0; this.#place(e, e.pos); }
  }
  /** Where a bird wants to be: on the back of its cow, or in the grass beside her head. */
  #place(e, out) { const a = e.cow, s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = e.up ? 0 : 1.15 * e.side, z = e.up ? -0.28 : 1.0; out.set(a.pos.x + x * c + z * s, 0, a.pos.z - x * s + z * c); out.y = e.up ? a.pos.y + 1.335 : this.level.heightAt(out.x, out.z); return out; }
  /** Its neck, so that the muzzle comes to where her nose is, and how far apart the two still are. After its pose. */
  #meet(a, dt) {
    const on = a.state === 'visit' && a.reach > 0; if (!on && !(Math.abs(a.dip || 0) > 0.01)) return; const b = a.b, c = this.level.cat; if (!on) a.dip = damp(a.dip, 0, 3, dt); b.neck.rotation.x += a.dip || 0; b.head.rotation.x -= (a.dip || 0) * 0.6; if (!on) return;
    b.head.updateWorldMatrix(true, false); b.head.localToWorld(tmp.set(0, b.neck2 ? -0.15 : -0.05, 0.28)); c.model.noseWorld(tmp2); const s = Math.sin(a.yaw), k = Math.cos(a.yaw), up = tmp.y - tmp2.y; a.gap = (tmp2.x - tmp.x) * s + (tmp2.z - tmp.z) * k; a.off = Math.abs(up); a.dip = clamp((a.dip || 0) + up * 3 * dt, -0.9, 0.9);
  }
  /** A calf wants to know what sits there so quietly: small brave steps, a stretched neck, one touch of the nose, and back to its mother with a skip. Is it busy with that? */
  #visit(a, d, dt) {
    const c = this.level.cat, G = this.level.game, S = this.calves; a.cool -= dt; if (d < 9 && c.speed > 0.5 && !c.host && G.state === 'play') S.tell();
    if (a.state !== 'visit') { if (c.rub || this.calm < 1.2 || a.cool > 0 || d > 7.5 || a.skips || Math.abs(c.pos.y - a.pos.y) > 0.8 || this.all.some((o) => o.state === 'visit')) return false; a.state = 'visit'; a.t = 16; a.kiss = 0; a.met = false; }
    const close = d < 1.9, brave = Math.sin(this.level.time * 1.5) > -0.45; if (!close || a.gap == null) a.gap = 1; a.goal = toward(a.pos, c.pos); a.want = !close ? (d > 3 ? 1.15 : brave ? 0.7 : 0) : a.gap > 0.03 && brave ? clamp(a.gap * 1.6, 0.14, 0.6) : 0; a.reach = close ? 1 : 0; if (d < 4) { c.gaze = tmp.set(a.pos.x + Math.sin(a.yaw) * 0.55, a.pos.y + 0.95, a.pos.z + Math.cos(a.yaw) * 0.55).clone(); c.yaw = dampAngle(c.yaw, toward(c.pos, a.pos), 2.4, dt); }
    if (close && a.gap < -0.03) { a.pos.x -= Math.sin(a.yaw) * 0.22 * dt; a.pos.z -= Math.cos(a.yaw) * 0.22 * dt; }
    if (close && a.gap < 0.06 && a.off < 0.08) { a.kiss += dt; if (a.kiss > 1.1 && !a.met) { a.met = true; S.met(a, c); } }
    const over = a.kiss > 3.4, left = this.calm === 0 || a.t < 0 || a.stuck > 0.6; if (!over && !left) return true;
    a.gap = null; a.cool = over ? rnd(14, 24) : 4; const m = this.list[0], q = rnd(0, TAU); a.to = new V(m.pos.x + Math.sin(q) * 2.4, 0, m.pos.z + Math.cos(q) * 2.4); a.skips = over || c.speed > 3; a.state = 'walk'; a.t = 14; return false;
  }
  update(dt) {
    const c = this.level.cat, F = this.folk; if ((this.move -= dt) < 0) { this.move = 2; this.#follow(); } if ((this.noise -= dt) < 0) { this.noise = rnd(35, 80); const a = this.list[(Math.random() * this.list.length) | 0], g = loud(c, a.pos); if (g > 0.05) this.level.game.audio.moo(a.calf ? 1.7 : 0.95, g); if (a.state !== 'visit') { a.state = 'look'; a.t = 4; } }
    this.calm = c.speed < 0.3 && c.grounded && !c.host ? this.calm + dt : 0;
    for (const a of this.list) {
      const d = flat(a.pos, c.pos), near = d < 7; a.t -= dt; let want = 0, reach = 0; if (a.calf && this.#visit(a, d, dt)) { want = a.want; reach = a.reach; } else if (a.state === 'walk') { want = a.calf ? (a.skips ? 2.3 : 1.05) : 0.75; a.goal = toward(a.pos, a.to); if (flat(a.pos, a.to) < 0.5 || a.t < 0 || a.stuck > 0.6) { a.state = Math.random() < 0.75 ? 'graze' : 'look'; a.t = rnd(9, 26); a.skips = false; } if (d < 2 && !a.skips && Math.abs(wrapAngle(toward(a.pos, c.pos) - a.yaw)) < 0.7) want = 0; }
      else if (a.t < 0) { if (a.calf) { const m = this.list[0], q = rnd(0, TAU); a.to = new V(m.pos.x + Math.sin(q) * 2.4, 0, m.pos.z + Math.cos(q) * 2.4); if (!F.line(a.pos, a.to.x, a.to.z, a.r)) a.to = null; } else a.to = F.somewhere(a, 8); a.state = a.to ? 'walk' : 'graze'; a.t = a.to ? 18 : 5; }
      if (a.calf && near && d < 1.9 && c.speed < 0.4) reach = 1; F.block(a, c, a.calf ? 0.34 : 0.52, a.calf ? 0.7 : 1.1, a.calf ? [0.22, -0.26] : [0.45, -0.1, -0.65]); for (const o of this.list) if (o !== a) { const q = flat(o.pos, a.pos), m = a.calf || o.calf ? 1.5 : 2.4; if (q < m && q > 0) { a.pos.x += ((a.pos.x - o.pos.x) / q) * (m - q) * 0.08; a.pos.z += ((a.pos.z - o.pos.z) / q) * (m - q) * 0.08; } }
      a.v = damp(a.v, want, want > a.v ? 1.4 : 3, dt); if (a.v > 0.05 || a.state === 'visit') a.yaw = dampAngle(a.yaw, a.goal, a.state === 'visit' || a.skips ? 3 : 1.2, dt); F.step(a, dt, a.calf ? 0.3 : 0.6); const far = c.pos.distanceTo(a.pos); a.wait = (a.wait || 0) + dt; a.skip = ((a.skip || 0) + 1) % (far > 70 ? 4 : far > 38 ? 2 : 1); if (a.skip) continue; a.pose(a.wait, a.v, { down: a.state === 'graze' && !(near && d < 4), ears: near ? 1 : 0, yaw: near ? wrapAngle(toward(a.pos, c.pos) - a.yaw) : 0, reach }); if (a.calf) this.#meet(a, a.wait); else heed(a, a.wait, c); a.wait = 0; if (a.hairs) a.hairs.visible = far < 18;
    }
    for (const e of this.birds) {
      const far = c.pos.distanceTo(e.pos); e.t -= dt; if (!e.fly && !e.lead && ((far < 2.6 && c.speed > 2.4) || (far < 1.3) || (e.t < 0 && Math.random() < 0.5))) { e.fly = 0.001; e.from.copy(e.pos); if (!e.up || Math.random() < 0.6) e.up = !e.up; if (!e.up) e.side *= -1; if (this.birds.some((o) => o !== e && o.up && e.up && o.cow === e.cow)) e.cow = this.list.find((o) => !o.calf && o !== e.cow) || e.cow; e.t = rnd(14, 34); } if (e.t < 0) e.t = rnd(6, 14);
      /* what it goes for in the grass, or whoever it walks with, see open/heels.js */ const prey = !e.fly && !e.up && e.prey; if (e.lead) e.lead(tmp); else this.#place(e, tmp); if (e.lead && !e.fly && flat(e.pos, tmp) > 3.4) { e.fly = 0.001; e.from.copy(e.pos); } if (prey) tmp.copy(prey.pos); let s; if (e.fly) { const l = e.from.distanceTo(tmp); e.fly = Math.min(1, e.fly + dt / (0.9 + l * 0.17)); const k = smooth(0, 1, e.fly); tmp2.copy(e.pos); e.pos.lerpVectors(e.from, tmp, k); e.pos.y += Math.sin(k * Math.PI) * (0.9 + l * 0.12); if (l > 0.3) e.yaw = dampAngle(e.yaw, toward(tmp2, e.pos), 8, dt); s = { v: 0, neck: 'fly', wings: 1, beat: 1, fly: smooth(0, 0.15, e.fly) * smooth(1, 0.82, e.fly) }; if (e.fly >= 1) e.fly = 0; }
      else if (e.up) { e.pos.copy(tmp); e.yaw = dampAngle(e.yaw, e.cow.yaw + 0.5 * e.side, 3, dt); s = { v: 0, neck: Math.sin(this.level.time * 0.3 + e.side) > 0.3 ? 'tall' : 'hunch', yaw: Math.sin(this.level.time * 0.4) * 0.6 }; }
      else { const l = Math.max(0, flat(e.pos, tmp) - (prey ? 0.34 : 0)); if (l > (prey ? 0.1 : 0.5)) e.go = true; if (l < (prey ? 0.05 : 0.12)) e.go = false; if (prey && l < 0.1) { if (e.peck > 0) e.peck = 0; else if (e.peck < -0.22) { prey.eaten = true; e.prey = null; e.peck = 1.6; } } e.v = damp(e.v, e.go ? Math.min(2, 0.45 + l * (prey || e.lead ? 0.9 : 0.35)) : 0, 5, dt); if (e.go) e.yaw = dampAngle(e.yaw, toward(e.pos, tmp), 5, dt); e.pos.x += Math.sin(e.yaw) * e.v * dt; e.pos.z += Math.cos(e.yaw) * e.v * dt; e.pos.y = this.level.heightAt(e.pos.x, e.pos.z); e.peck -= dt; if (e.peck < -0.35) e.peck = rnd(1.5, 5); s = { v: e.v, neck: e.go ? 'rest' : e.peck < 0 ? 'strike' : e.peck < 0.8 ? 'peer' : 'tall', quick: e.peck < 0 ? 16 : 5 }; }
      e.group.position.copy(e.pos); e.group.rotation.y = e.yaw; e.group.visible = far < 95; if (e.group.visible) e.pose(dt, s);
    }
  }
}

export const CALF_ACTIVITY = { id: 'calf', name: 'Calves', hint: 'There are calves with the cattle, out along the roads, and they are curious. Stand still near one', cap: 18, again: true };
class Calves extends Toy {
  constructor(level, herds) { super(level, 'calf'); this.herds = herds; for (const h of herds) h.calves = this; }
  get list() { return this.herds.flatMap((h) => h.list.filter((a) => a.calf)); }
  markers() { return this.list.map((a) => ({ pos: a.pos, label: 'Calf' })); }
  tell() { const G = this.game; if (this.told || G.noted('calves')) return; this.told = true; G.note('calves'); G.hud.hint('A calf, and it is as curious as you are. Try standing still', 5); }
  met(a, c) { const G = this.game, k = 'calf' + this.list.indexOf(a), first = !G.noted(k); if (first) G.note(k); c.happy = Math.max(c.happy, 3); G.particles.hearts(tmp.lerpVectors(a.pos, c.pos, 0.6).setY(c.pos.y + 0.6), 5); G.audio.moo(1.7, 0.6); G.audio.trill(); this.earn(first ? 5 : 2, first ? 'Nose to nose with a calf' : 'A calf that knows you', c.pos); }
}

// ---- Chickens ----

/** Five hens, three chicks, and a rooster who has never stepped aside for anybody. */
export class Chickens extends Toy {
  constructor(level, folk) {
    super(level, 'rooster'); this.folk = folk; const H = (x, z) => new V(x, level.heightAt(x, z), z), zone = [64, 79, 33.6, 37]; this.hens = Array.from({ length: 5 }, (_, i) => { const h = makeHen([0, 2, 0, 1, 2][i]), x = 66 + i * 2.4, z = 34.4 + (i % 2) * 1.4; Object.assign(h, { pos: H(x, z), yaw: i * 1.7, want: i, v: 0, t: i * 0.7, state: 'peck', ph: i, zone, r: 0.16 }); level.scene.add(h.group); return h; });
    this.chicks = Array.from({ length: 3 }, (_, i) => { const k = makeChick(i % 2), at = this.hens[0].pos; Object.assign(k, { pos: new V(at.x + 0.3 * (i - 1), at.y, at.z - 0.4), yaw: 0, v: 0, off: [(i - 1) * 0.26, -0.34 - (i % 2) * 0.16], ph: i }); level.scene.add(k.group); return k; });
    // The front step of the shingle house, in the shade, and the ground in front of it
    const r = (this.rooster = makeRooster()); this.posts = [new V(60.4, level.physics.ground(60.4, 26.92, SEA + 3.4).y, 26.92), H(61.5, 28.4)]; Object.assign(r, { pos: this.posts[0].clone(), yaw: 0.2, at: 0, t: 40, crow: 0, hop: 0, next: 6, stare: 0, rest: 0, v: 0 }); level.scene.add(r.group);
  }
  markers() { return [{ pos: this.rooster.pos, label: 'Rooster' }]; }
  /** For the dog, see kevinBuddy.js: who is about, and what happens when he comes running */
  groundBirds() { return this.hens.filter((h) => h.state !== 'flee').map((h) => ({ pos: h.pos, shoo: (from) => { h.state = 'flee'; h.t = rnd(1.1, 1.8); h.want = toward(from, h.pos) + rnd(-0.6, 0.6); this.game.audio.cluck(); this.game.particles.dust(h.pos, 3); } })); }
  crow() { const r = this.rooster; r.crow = 2.1; cockcrow(this.game.audio, loud(this.cat, r.pos, 14)); }
  update(dt) {
    const c = this.cat, F = this.folk, A = this.game.audio, H = this.level.heightAt;
    for (const h of this.hens) {
      h.t -= dt; const d = flat(c.pos, h.pos), low = Math.abs(c.pos.y - h.pos.y) < 1.2; if (low && ((d < 2.8 && c.speed > 4.6) || d < 0.6) && h.state !== 'flee' && c.pos.distanceTo(h.pos) < 4) { h.state = 'flee'; h.t = rnd(0.9, 1.7); h.want = toward(c.pos, h.pos) + rnd(-0.6, 0.6); if (Math.random() < 0.7) A.cluck(); this.game.particles.dust(h.pos, 3); }
      if (h.state === 'flee') { h.goal = 4.3; if (h.t < 0) { h.state = 'peck'; h.t = rnd(1, 4); } } else if (h.state === 'walk') { h.goal = 0.6; if (h.t < 0 || h.stuck > 0.3) { h.state = 'peck'; h.t = rnd(2, 6); } } else { h.goal = 0; if (h.t < 0) { const q = F.somewhere(h, 3.4); if (q) { h.want = toward(h.pos, q); h.t = flat(h.pos, q) / 0.6; h.state = 'walk'; } else { h.want = toward(h.pos, tmp.set(71, 0, 35.2)); h.t = 1.5; h.state = 'walk'; } } }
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
  { off: AT.white, at: [-57.4, 29.75, -0.5], pose: 'loaf', way: [[-60.4, 29.4], [-61.2, 20], [-64, 12], [-67.5, 9]] },
  { off: AT.church, at: [-10, 32.2, 0.35], pose: 'sleep', way: [[-14.6, 32.2], [-14.82, 30.6], [-14.82, 20.5]] },
  { off: AT.brown, at: [33.6, 31.0, 0.7], pose: 'sit', way: [[27.6, 34.0], [26.1, 33.7], [24.8, 33.0]] },
  { off: AT.church, at: [12, 40, 1.5], pose: 'loaf', way: [[12, 35.4], [11.6, 33.2], [12, 32.2], [14.6, 32.2], [14.82, 27]] },
];
export class Strays extends Toy {
  constructor(level, folk) {
    super(level, 'strays'); this.folk = folk; const g = (x, z) => new V(x, level.physics.ground(x, z, SEA + 4.6).y, z), kerb = (x, z) => { let b = z, y = -9; for (let q = z - 1.4; q <= z + 1.4; q += 0.05) { const h = level.physics.ground(x, q, SEA + 3.2).y; if (h > y + 0.004) { y = h; b = q; } } return b + 0.14; };
    this.list = HOMES.map(({ off: [ox, oz], at: [ax, az, turn], way, pose }) => ({ at: [ax + ox, az + oz, turn], pose, way: way.map(([x, z]) => [x + ox, z + oz]) })).map((h, i) => { const m = makeStray(i, this.game.settings?.quality === 'low' ? 0 : 7), z = i === 3 ? kerb(h.at[0], roadZ(h.at[0]) + 3) : h.at[1], home = g(h.at[0], z); m.skylight?.(level.env, 1); level.scene.add(m.group); return { m, h, home, pos: home.clone(), yaw: h.at[2], way: h.way.map(([x, y]) => g(x, y)), state: 'rest', t: 0, calm: 0, fear: 0, v: 0, met: 0, again: 0, pose: h.pose }; });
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
  const folk = new Folk(level), donkeys = new Donkeys(level, folk), chickens = new Chickens(level, folk), strays = new Strays(level, folk), cattle = new Cattle(level, folk, [-352, 24], [0, 1, 2]), more = new Cattle(level, folk, [MISSING.mom[0] + 90, MISSING.mom[1] + 20], [1, 2, 2]), foals = new Foals(level, folk, donkeys), calves = new Calves(level, [cattle, more]); donkeys.foals = foals; foals.cattle = donkeys.cattle = cattle; more.donkeys = cattle.donkeys = donkeys; cattle.all = more.all = [...cattle.list, ...more.list]; (level.friends ||= []).push(...cattle.all.filter((a) => !a.calf).map((a) => cowFriend(a, () => a.state !== 'walk' && a.v < 0.05 && !cattle.all.some((o) => o.state === 'visit'), () => { a.state = 'look'; a.t = Math.max(a.t, 2.5); }))); return { donkeys, foals, cattle, calves, chickens, strays, toys: [foals, strays, chickens, calves], update(dt) { donkeys.update(dt); cattle.update(dt); more.update(dt); } };
}
