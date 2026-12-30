import * as THREE from 'three';
import { clamp, smooth, wrapAngle } from '../../core/util.js';
import { Guest } from '../corn/away.js';
import { Runner } from '../corn/run.js';
import { patch } from './tries.js';
import { ARCH } from './place.js';

// The donkeycorn at the Christmas market. The lanes are narrow and full of people, so it walks and trots here, and Space is only a small hop. It goes round everybody, under no roof and behind no counter.
// It stays where she gets off, unless it is in the way there: then it goes a few steps to where people can get past it. It also steps aside when it stands between her and something that she is playing with.

const V = THREE.Vector3, q = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Where it waits when she arrives: x, z, yaw. */
const WAIT = [58.2, -15, Math.PI + 0.35];
/** Its body from above: circles along it. How far ahead of its middle, and how wide. */
const ALONG = [0.52, 0.02, -0.46], WIDE = 0.27;
/** The same for what it bumps into. The last one is its head, which would be in the wall otherwise, or in somebody's coat. */
const SHAPE = [[0, 0.29], [0.40, 0.22], [-0.33, 0.23], [0.74, 0.17, 0.95]];
/** The lane that the sled goes down, see tries.js. */
const LANE = 56.62, DOWN = -26.4;

class Lanes extends Runner {
  constructor(level) { super(level); this.hurdle = 0.4; this.easy = 3.9; this.full = 5.6; this.steep = 1; this.head = 4.6; this.step = 0.18; this.low = true; this.shape = SHAPE; this.zones = []; this.told = -1; }
  /** How far inside the edge of the place, less than 0 outside. */
  rim(x, z) { const E = this.level.edge; let inn = false, best = 1e9; for (let i = 0, j = E.length - 1; i < E.length; j = i++) { const [ax, az] = E[j], [bx, bz] = E[i], dx = bx - ax, dz = bz - az; if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inn = !inn; const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) best = d; } return inn ? best : -best; }
  slope(x, z) { const e = 0.3, h = this.level.heightAt; return Math.hypot(h(x + e, z) - h(x - e, z), h(x, z + e) - h(x, z - e)) / (2 * e); }
  within(x, z, pad = 0) { return this.rim(x, z) > pad * 0.25; }
  back(a, x, z) { return !this.within(a.pos.x, a.pos.z, 2) && this.rim(x, z) > this.rim(a.pos.x, a.pos.z); }
  past(x, z, d) { return -this.rim(x, z) > d; }
  /** On nothing that is higher than the snow. */
  high() { return 0.2; }
  /** Not into gaps where it would get stuck. The visitors' map knows how much room there is. */
  may(a, x, z, swim) { const W = this.level.visitors.ways, r = W.room(x, z), pushed = x === a.pos.x && z === a.pos.z; return (pushed || r > 0.3 || r > W.room(a.pos.x, a.pos.z)) && super.may(a, x, z, swim); }
  /** With a hop as well: not onto a crate or a counter. */
  flies(a, x, z) { const on = (X, Z, pad) => this.level.physics.ground(X, Z, a.pos.y + 1, pad).y - this.level.heightAt(X, Z) > 0.25; return super.flies(a, x, z) && this.level.visitors.ways.room(x, z) > 0.2 && !on(x, z, 0) && (!on(x, z, 0.12) || on(a.pos.x, a.pos.z, 0.12)); }
  /** A wall does not push it under a roof either, or to where it has no business. Then it stays where it was: go() takes back whatever is that far. */
  fit(a) { const P = a.pos, x = P.x, z = P.z, no = this.shuns(x, z), low = (X, Z) => this.level.physics.ceiling(X, Z, P.y + 1.05) <= P.y + this.head, hit = super.fit(a); if (hit && ((low(P.x, P.z) && !low(x, z)) || this.shuns(P.x, P.z) > Math.max(no, 0.01))) P.x += 9; return hit; }
  /** Where it has no business: under the tower, close to those who sleep, on the merry-go-round, at the hut with the honey, at the table with the dog, and among the children as long as they play. */
  keep() {
    const L = this.level, t = Math.floor(L.time * 4); if (t === this.told) return this.zones; this.told = t; const Z = (this.zones = [[ARCH.x, ARCH.z, 2.8], [L.friend.at.x, L.friend.at.z, 1.3], [L.cheese.bed.x, L.cheese.bed.z, 1.4], [L.under.mid.x, L.under.mid.z, L.under.won ? 1.5 : 2.8]]), M = L.world.mark.merry, S = L.south;
    if (M) Z.push([M.x, M.z, 3.9]); if (S?.kids?.game_) Z.push([S.kids.mid.x, S.kids.mid.z, 4.2]); return Z;
  }
  shuns(x, z) {
    let no = 0; for (const [a, b, r] of this.keep()) no = Math.max(no, r - Math.hypot(x - a, z - b)); const T = this.level.tomb, dx = x - T.m.x, dz = z - T.m.z; return Math.max(no, Math.min(T.hut.w + 0.7 - Math.abs(dx * T.cos - dz * T.sin), T.hut.d + 1 - Math.abs(dx * T.sin + dz * T.cos)));
  }
  /** At a walk where somebody is close in front of it. */
  limit(P) {
    const C = this.level.corn, a = C.a, s = Math.sin(a.yaw), c = Math.cos(a.yaw); let top = 9; for (const o of this.level.visitors.near(a, 3)) { const dx = o.pos.x - P.x, dz = o.pos.z - P.z, f = dx * s + dz * c, u = Math.abs(dx * c - dz * s); if (f > 0.2 && u < 1.3) top = Math.min(top, (u < 0.75 ? 1.1 : 2.2) + Math.max(0, f - 1.1) * 2.2); } return top;
  }
  /** It never leaps out of anywhere here. */
  leave(a) { a.stuck = true; }
}

export default class Corn extends Guest {
  constructor(level) {
    super(level, new Lanes(level), { lum: 0.3 }); this.body = ALONG.map(() => ({ pos: new V(), yaw: 0, v: 0, on: true, state: 'go' })); this.face = new V(); this.dark = patch(1, 1, 0.68); this.dark.geometry = new THREE.PlaneGeometry(0.95, 1.95, 6, 12).rotateX(-Math.PI / 2); this.dark.frustumCulled = false; level.scene.add(this.dark); this.look = 0.4; this.far = 0; this.glow.u.uLum.value = 2.2; this.glow.from = [9, 24]; // among so many lamps it has to be brighter, and behind the next hut she has lost it already
    for (const c of this.solid) c.soft = true; // the map of the visitors does not know about it, they see it for themselves
  }
  place() { return WAIT; }
  grazes = false;
  get dim() { return this.level.tomb.below ? 0 : 1; }

  // ---- In nobody's way
  /** Does it leave room there for everybody to get past? On a small piece of the visitors' map: what hangs together without it still has to hang together with it. */
  leaves(x, z, yaw) {
    const W = this.level.visitors.ways, N = 33, h = N >> 1, s = W.s, i0 = Math.round((x - W.x0) / s) - h, j0 = Math.round((z - W.z0) / s) - h, sn = Math.sin(yaw), cs = Math.cos(yaw), M = (this.map ||= { free: new Uint8Array(N * N), part: new Int16Array(N * N), all: new Uint8Array(N * N), todo: new Int16Array(N * N) }), { free, part, all, todo } = M; for (const k of [free, part, all]) k.fill(0);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const I = i0 + i, J = j0 + j; if (I < 0 || J < 0 || I >= W.nx || J >= W.nz || W.near[J * W.nx + I] < 0.3) continue; const X = W.x0 + I * s - x, Z = W.z0 + J * s - z, o = j * N + i; free[o] = 1; for (const k of ALONG) if (Math.hypot(X - sn * k, Z - cs * k) < WIDE + 0.3) free[o] = 2; }
    // From one square over all that hang together with it, those under the donkeycorn (2) only if `over` is 2
    const fill = (from, mark, over, id) => { let n = 1; todo[0] = from; mark[from] = id; for (let m = 0; m < n; m++) { const o = todo[m], i = o % N; for (const p of [i ? o - 1 : -1, i < N - 1 ? o + 1 : -1, o - N, o + N]) if (p >= 0 && p < N * N && free[p] && free[p] <= over && !mark[p]) { mark[p] = id; todo[n++] = p; } } return n; }, big = [false];
    for (let o = 0; o < N * N; o++) if (free[o] === 1 && !part[o]) big[big.length] = fill(o, part, 1, big.length) > 8; for (let o = 0; o < N * N; o++) if (free[o] && !all[o]) { const n = fill(o, all, 2, 1); let one = 0; for (let k = 0; k < n; k++) { const p = part[todo[k]]; if (!big[p] || p === one) continue; if (one) return false; one = p; } } return true;
  }
  /** Where the visitors stop, and the places from which she plays with something. */
  get seats() { return this.seats_ && this.seats_.n === this.level.every.length ? this.seats_ : (this.seats_ = Object.assign(this.level.every.map((t) => t.seat).filter((s) => s?.isVector3 && (s.x || s.z)), { n: this.level.every.length })); }
  near(x, z, yaw, p) { let d = 1e9; for (const k of ALONG) d = Math.min(d, Math.hypot(x + Math.sin(yaw) * k - p.x, z + Math.cos(yaw) * k - p.z)); return d; }
  /** Is it in the way there? more: how much more room it wants, in metres. */
  bad(x, z, yaw, more = 0) { const S = this.level.tries.find((t) => t.block); return this.runner.shuns(x, z) > 0 || (!S.home && Math.abs(x - LANE) < 1 && z > DOWN && z < S.pos.z + 1.4) || this.seats.some((s) => this.near(x, z, yaw, s) < 0.95 + more) || !this.leaves(x, z, yaw); }
  /** Does it stand between the camera and what she is doing, or where she sits? */
  hides() { const p = this.cat, h = p.host, G = this.game, a = this.a; if (!h || h.chase || G.state !== 'play') return false; if (Math.abs(p.pos.y - a.pos.y) < 1.4 && this.near(a.pos.x, a.pos.z, a.yaw, p.pos) < 0.75) return true; const T = h.view?.look; if (!T?.isVector3) return false; const C = G.camera.position; for (let k = 0; k < 1; k += 0.1) { q.lerpVectors(C, T, k); if (q.y < a.pos.y + 1.9 && this.near(a.pos.x, a.pos.z, a.yaw, q) < 0.65) return true; } return false; }
  /** The nearest place where it is in nobody's way, and the way there, over the visitors' map. */
  find() {
    const L = this.level, W = L.visitors.ways, a = this.a, R = this.runner, from = W.at(a.pos.x, a.pos.z); if (from < 0) return null; const back = new Map([[from, -1]]), dist = new Map([[from, 0]]), list = [from], at = (o) => [W.x0 + (o % W.nx) * W.s, W.z0 + Math.floor(o / W.nx) * W.s], hid = this.hides(), no0 = R.shuns(a.pos.x, a.pos.z);
    for (let m = 0, tries = 0; m < list.length && tries < 90; m++) {
      const o = list[m], d = dist.get(o), [x, z] = at(o); if (d > 14) break; if (d > (hid ? 1.4 : 0.4) && W.near[o] > 0.75 && (o % W.nx) % 2 === 0 && Math.floor(o / W.nx) % 2 === 0) {
        const p = back.get(o), [px, pz] = at(p), way = Math.atan2(x - px, z - pz); if (R.good(x, z, true) && !L.visitors.goals.some((g) => Math.hypot(g.x - x, g.z - z) < 0.9) && (!hid || Math.hypot(x - this.cat.pos.x, z - this.cat.pos.z) > 2.6)) { tries++; for (const w of [0, 0.8, -0.8, 1.6]) if (!this.bad(x, z, way + w, 0.2)) { const path = []; for (let k = o; k >= 0; k = back.get(k)) path.push(at(k)); return { path: path.reverse(), i: 0, yaw: way + w, t: 0, near: 1e9, wait: 0 }; } } }
      for (const [k, w] of [[1, 1], [-1, 1], [W.nx, 1], [-W.nx, 1], [W.nx + 1, 1.414], [W.nx - 1, 1.414], [1 - W.nx, 1.414], [-1 - W.nx, 1.414]]) { const n = o + k; if (dist.has(n) || n < W.nx || n >= W.near.length - W.nx || (W.near[n] < 0.3 && d > 1)) continue; const [X, Z] = at(n), no = R.shuns(X, Z); if (no > 0 && no >= no0) continue; dist.set(n, d + w * W.s); back.set(n, o); list.push(n); }
    } return null;
  }
  wants(a, dt, d) {
    if (this.level.tomb.below || this.game.state !== 'play') return null; let g = this.go_; if (!g) { if ((this.look -= dt) > 0) return null; this.look = 0.4; const now = this.fresh; this.fresh = false; if (!(now ? this.bad(a.pos.x, a.pos.z, a.yaw) : this.runner.shuns(a.pos.x, a.pos.z) > 0) && !this.hides()) { if (now) this.far = 0; return null; } g = this.go_ = this.find(); this.look = g ? 0.4 : 3; if (!g) return null; }
    const P = g.path, last = P[P.length - 1], left = Math.hypot(last[0] - a.pos.x, last[1] - a.pos.z); g.t += dt; if (left < 0.35) { if (Math.abs(wrapAngle(g.yaw - a.yaw)) < 0.12 || g.t > 20) { this.go_ = null; this.fresh = ++this.far < 3; /* looks once more */ return null; } return [g.yaw, 0]; }
    while (g.i < P.length - 1 && Math.hypot(P[g.i][0] - a.pos.x, P[g.i][1] - a.pos.z) < 0.7) g.i++; if (left < g.near - 0.3) { g.near = left; g.wait = 0; } else if ((g.wait += dt) > 4) { this.go_ = null; this.fresh = true; this.look = 1; if (++this.far > 2 && this.unseen(a.pos) && this.unseen(q.set(last[0], a.pos.y, last[1]))) { a.yaw = g.yaw; this.stand(last[0], last[1]); this.far = 0; this.fresh = false; } return null; }
    const t = P[g.i]; return [Math.atan2(t[0] - a.pos.x, t[1] - a.pos.z), Math.min(left < 1.2 ? 1 : this.runner.shuns(a.pos.x, a.pos.z) > 0 ? 3.4 : 1.7, this.runner.limit(a.pos))];
  }
  /** Can nobody see that place right now? */
  unseen(p) { const c = this.game.camera; if (Math.hypot(p.x - c.position.x, p.z - c.position.z) > 30) return true; const o = new V(p.x, p.y + 0.8, p.z).applyMatrix4(c.matrixWorldInverse), h = -o.z * Math.tan((c.fov * Math.PI) / 360); return o.z > 1.5 || Math.abs(o.x) > h * c.aspect + 1.6; }
  ride() { this.go_ = null; super.ride(); }
  released(p) { super.released(p); this.fresh = true; this.look = 0.9; this.far = 0; }

  // ---- What others see of it
  /** Whoever stands or walks close by looks at it for a while. */
  eyed(p, dt) { const d = flat(p.pos, this.a.pos); if (d > 12) p.awe = 0; if (d > 4.2 || !this.a.group.visible || (p.awe = (p.awe || 0) + dt) > 6 + (p.row % 5)) return null; return this.face; }
  /** Nobody walks through it. r: how much room somebody needs. */
  part(P, r) { if (!this.a.group.visible) return; for (const b of this.body) { const dx = P.x - b.pos.x, dz = P.z - b.pos.z, d = Math.hypot(dx, dz), w = r + 0.24; if (d < w && d > 1e-3) { P.x += (dx / d) * (w - d); P.z += (dz / d) * (w - d); } } }
  update(dt) {
    super.update(dt); const a = this.a, L = this.level, s = Math.sin(a.yaw), c = Math.cos(a.yaw); this.body.forEach((b, i) => { b.pos.set(a.pos.x + s * ALONG[i], a.pos.y, a.pos.z + c * ALONG[i]); b.yaw = a.yaw; b.v = a.v; }); if (a.b.head) a.b.head.getWorldPosition(this.face);
    this.#under(a, s, c);
  }
  /** The dark on the ground below it. It lies on the snow, however that goes up and down. */
  #under(a, s, c) {
    const D = this.dark, P = D.geometry.attributes.position, snow = this.level.world.snowAt; if (!(D.visible = a.group.visible) || (D.x === a.pos.x && D.z === a.pos.z && D.yaw === a.yaw)) return; D.x = a.pos.x; D.z = a.pos.z; D.yaw = a.yaw; D.position.set(a.pos.x, 0, a.pos.z); D.rotation.y = a.yaw;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, snow(a.pos.x + c * x + s * z, a.pos.z - s * x + c * z) + 0.02); } P.needsUpdate = true;
  }
  /** It stands in the way of the lamps too. */
  shade(b) { const a = this.a, C = this.game.camera.position; if (!a.group.visible || flat(C, a.pos) > 16) return; const s = Math.sin(a.yaw), c = Math.cos(a.yaw); for (const [k, y, r] of [[0.24, 0.92, 0.23], [-0.26, 0.9, 0.24]]) b.add(a.pos.x + s * k, a.h + y, a.pos.z + c * k, r); }
  puff(at, n) { if (this.level.footing(at) === 'snow') super.puff(at, n); }
  /** On the stones its hooves ring, in the snow they leave prints. */
  step(a, x, z, g, back) {
    const A = this.game.audio; if (this.level.footing({ x, z }) === 'snow') { A.hiss({ f0: 900 + Math.random() * 300, f1: 380, t: 0.09, g: 0.06 * g, q: 0.7 }); A.tone({ f: 96, f1: 50, t: 0.06, g: 0.05 * g }); this.level.prints.add(x, z, a.yaw, 0.058, 1, 1); return; }
    const f = back ? 610 : 720; A.tone({ f: f + Math.random() * 90, f1: f * 0.55, t: 0.05, g: 0.05 * g, type: 'triangle', wet: 0.3 }); A.hiss({ f0: 2100, t: 0.018, g: 0.035 * g, q: 2 }); A.tone({ f: 170, f1: 90, t: 0.05, g: 0.05 * g });
  }
}
