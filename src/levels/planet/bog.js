import * as THREE from 'three';
import { clamp, damp, rng } from '../../core/util.js';
import { R, apart, at, heightTo, noise3 } from './ball.js';
import { BOG, bogAt } from './forms.js';

// The bog in the evening: what grows on its ridges, and the pieces of moss that float on the water between them. Those give way under her, and throw her up again.

const V = THREE.Vector3, Q = THREE.Quaternion, Y = new V(0, 1, 0), v = new V(), w = new V(), q0 = new Q(), M = new THREE.Matrix4(), ONE = new V(1, 1, 1);
/** How high the moss swims: its own zero lies this far over the water. */
const SWIM = 0.015;
const high = (d) => heightTo(d.x, d.y, d.z), spot = (r) => { const a = r() * 6.283, m = BOG.r * 1.3 * Math.sqrt(r()); return at(612 + Math.cos(a) * m, -82 + Math.sin(a) * m); };

/** Lays out everything in it. `tall`: where trees stand. */
export function layBog(T, G, { moss, leaves }, tall) {
  const r = rng(77), lv = (n) => G[n].levels, clear = (d, m) => !tall.some((e) => apart(e, d) < m);
  for (const v of [0, 1, 2]) { for (const n of ['rush', 'spoon']) T.kind(n + v, [{ near: lv(`${n}${v}_leaf`)[0], far: lv(`${n}${v}_leaf`)[1], mat: leaves[n], solid: false, cast: n === 'rush' }], { reach: n === 'rush' ? 3 : 1.6 }); }
  for (let i = 0, n = 0; n < 300 && i < 9000; i++) { const d = spot(r), h = high(d); if (h < -0.16 || h > 1.5 || bogAt(d.x, d.y, d.z) < 0.35 + r() * 0.3 || noise3(d.x * 26, d.y * 26, d.z * 26 + 3) < (h < 0.35 ? -0.12 : 0.10) || !clear(d, 0.8)) continue; T.put('rush' + Math.floor(r() * 3), d, { yaw: r() * 6.283, s: 0.75 + r() * 0.6 }); n++; }
  for (let i = 0, n = 0; n < 190 && i < 9000; i++) { const d = spot(r), h = high(d); if (h < 0.22 || h > 1.5 || bogAt(d.x, d.y, d.z) < 0.5 || noise3(d.x * 30 + 5, d.y * 30, d.z * 30) < 0.06 || !clear(d, 1)) continue; T.put('spoon' + Math.floor(r() * 3), d, { yaw: r() * 6.283, s: 0.8 + r() ** 2 * 1.1 }); n++; }
  // The loose pieces: only where the water is wide enough for them
  const list = []; for (let i = 0; i < 6000 && list.length < 13; i++) { const d = spot(r), k = list.length % 2, s = 0.82 + r() * 0.36, m = (k ? 1.25 : 1.6) * s; if (high(d) > -0.55 || bogAt(d.x, d.y, d.z) < 0.7 || !clear(d, m + 1.2) || list.some((o) => apart(o.d, d) < m + o.m + 0.5)) continue; let free = true; for (let j = 0; j < 12 && free; j++) free = high(v.set(Math.sin(j * 0.5236) * m / R, 1, Math.cos(j * 0.5236) * m / R).normalize().applyQuaternion(q0.setFromUnitVectors(Y, d))) < -0.1; if (free) list.push({ d, k, s, m, yaw: r() * 6.283 }); }
  T.bog = { list, shapes: [0, 1].map((k) => [{ g: lv(`mat${k}_wood`), mat: moss }, { g: lv(`mat${k}_leaf`), mat: leaves.rush }]) };
}

/** The floating pieces: they rise and sink like something soft on water, and lean toward whoever stands on them. */
export class Mats {
  constructor(level) {
    this.level = level; this.group = new THREE.Group(); this.group.visible = false; level.globe.add(this.group); const { list, shapes } = level.things.bog; this.middle = new V(...BOG.d); this.t = 0; this.row = 0; this.last = null; this.throw = null;
    this.all = list.map((o, i) => ({ ...o, i, y: 0, v: 0, ax: 0, az: 0, turn: new Q().setFromUnitVectors(Y, o.d).multiply(new Q().setFromAxisAngle(Y, o.yaw)), p: o.d.clone().multiplyScalar(R + SWIM), q: new Q() })); for (const m of this.all) m.q.copy(m.turn);
    this.sets = [0, 1].flatMap((k) => { const L = this.all.filter((m) => m.k === k), T = level.things.later('mat' + k, shapes[k][0].g[0], null, L.map(({ p, q, s }) => ({ p, q, s }))); L.forEach((m, i) => { m.thing = T[i]; T[i].foot = 'soft'; T[i].mat = m; }); return shapes[k].flatMap(({ g, mat }) => g.map((o, far) => { const c = new THREE.BufferGeometry(); for (const n in o.attributes) c.setAttribute(n, o.attributes[n]); c.setIndex(o.index); c.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(L.length * 2), 2)); const m = new THREE.InstancedMesh(c, mat, L.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return { m, far: !!far, L }; })); });
    this.#draw(0);
  }
  /** Those closer than `near` meters with all their triangles. */
  #draw(near) { for (const { m, far, L } of this.sets) { let n = 0; const S = m.geometry.attributes.shade; for (const o of L) if (apart(o.d, this.level.top) > near === far) { S.setXY(n, ...o.thing.shade); m.setMatrixAt(n++, o.thing.matrix); } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = S.needsUpdate = true; } }
  /** Says 'up' when one has thrown her higher than she had jumped. */
  update(dt, p) {
    const L = this.level, F = L.frame, far = apart(L.top, this.middle), low = L.things.low; this.group.visible = far < 125 && !L.cavern.in; if (far > 75 || dt <= 0) return null; let said = null; for (const s of this.sets) s.m.castShadow = !low;
    const on = !p.host && p.grounded ? p.surface?.mat : null, hit = p.lastLanding; if (hit && hit !== this.last && hit.col?.mat && !p.host) said = this.#land(hit.col.mat, hit.v, p); this.last = hit;
    this.t += dt; for (const m of this.all) { const rest = 0.010 * Math.sin(this.t * 0.7 + m.i * 2.1); let tx = 0, tz = 0, goal = rest; if (m === on) { m.thing.in(F.ball(p.pos.x, p.pos.y, p.pos.z, w), v).multiplyScalar(m.thing.s); const k = 0.055 / m.m; tx = clamp(v.z * k, -0.06, 0.06); tz = clamp(-v.x * k, -0.06, 0.06); goal -= 0.050 / m.s; }
      const n = Math.ceil(dt / 0.012), h = dt / n; for (let j = 0; j < n; j++) { m.v += ((goal - m.y) * 95 - m.v * 5.2) * h; m.y = clamp(m.y + m.v * h, -0.17, 0.12); } m.ax = damp(m.ax, tx + 0.006 * Math.sin(this.t * 0.5 + m.i), 5, dt); m.az = damp(m.az, tz + 0.006 * Math.cos(this.t * 0.43 + m.i), 5, dt);
      m.p.copy(m.d).multiplyScalar(R + SWIM + m.y); m.q.copy(m.turn).multiply(q0.set(m.ax / 2, 0, m.az / 2, 1).normalize()); m.thing.move(m.p, m.q); }
    this.#draw(low ? 4 : 13); this.#up(dt, p); return said;
  }
  #land(m, speed, p) {
    const A = this.level.game.audio, k = clamp(speed / 10); m.v -= 0.5 + speed * 0.13; if (speed < 2.5) return null; for (const [t, g] of [[0, 1], [0.35, 0.5]]) setTimeout(() => this.level.ground?.ripple(p.pos.x + (Math.random() - 0.5) * g, p.pos.z + (Math.random() - 0.5) * g), t * 1000);
    A.tone({ f: 78, f1: 52, t: 0.30, g: 0.17 * k, a: 0.01 }); A.hiss({ f0: 520, f1: 240, t: 0.22, g: 0.12 * k, q: 0.8 }); if (speed > 6) this.level.game.particles.splash({ x: p.pos.x, y: p.pos.y - 0.1, z: p.pos.z }, Math.round(4 * k)); this.throw = { m, t: 0, v: speed }; return this.row > 0 && speed > 9 ? 'up' : null;
  }
  /** Down, and then up again. If she jumps just then it takes her higher each time, otherwise she only hops. */
  #up(dt, p) {
    const T = this.throw; if (!T) return; T.t += dt; if (p.host || T.t > 0.5) { this.throw = null; this.row = 0; return; }
    if (!p.grounded && p.vel.y > 5) { p.vel.y = Math.min(13, Math.max(p.vel.y, T.v * 1.06 + 2.2)); T.m.v += 1.4; this.row++; this.throw = null; this.level.game.audio.tone({ f: 110, f1: 190, t: 0.22, g: 0.09, a: 0.02 }); return; }
    if (p.grounded && T.t > 0.17 && p.surface?.mat === T.m) { const up = T.v * 0.42; if (up > 1.5) { p.vel.y = up; p.grounded = false; p.peak = p.pos.y; T.m.v += 0.7; } this.throw = null; }
  }
}
