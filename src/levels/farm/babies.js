import * as THREE from 'three';
import { clamp, damp, dampAngle, TAU } from '../../core/util.js';
import { makeChick, makeLamb } from '../../entities/babies.js';
import { makeCalf } from '../../entities/cattle.js';
import { Toy } from '../toy.js';

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** Where chicks sit on the cat: a bone, and a spot on its back or head in the cat model's rest pose. */
const PERCH = [['head', 0, 0.09, 0.012], ['chest', 0.03, 0.079, 0.055], ['hips', -0.028, 0.079, -0.045], ['body', 0.03, 0.079, -0.02], ['chest', -0.032, 0.079, 0.0], ['hips', 0.024, 0.077, -0.1]];
/** Per species: size of the body, how near its nose gets to the cat, top speed, and how high it hops. */
const LAMB = { r: 0.17, nose: 0.5, run: 4.7, hop: 2.5, hx: 0.55 }, CALF = { r: 0.26, nose: 0.9, run: 3.6, hop: 1.7, hx: 0.9 };

/** Lambs, a calf and chicks. All of them stay close to their mothers, and all of them come to a cat that stands still. */
export class Babies extends Toy {
  constructor(level) {
    super(level, 'babies'); this.t = 0; this.hen = level.hens.find((h) => h.brood); this.trail = []; this.shy = 0; this.told = {}; this.race = null;
    this.chicks = PERCH.map((_, i) => { const k = makeChick(i % 3 === 2 ? 1 : 0); Object.assign(k, { i, pos: this.hen.pos.clone().add(tmp.set(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6))), vel: new V(), from: new V(), yaw: rnd(0, TAU), v: 0, state: 'mum', t: 0, wait: 0, spot: new V(), look: 0, peck: 0, flap: 0, paid: -99 }); level.scene.add(k.group); return k; });
    const F = level.flock.list, add = (a, mum, o) => { Object.assign(a, { mum, pos: mum.pos.clone().add(tmp.set(rnd(-1, 1), 0, 1)), y: 0, vy: 0, yaw: rnd(0, TAU), want: 0, v: 0, state: 'near', t: rnd(0, 4), cool: 3, side: 1, ph: rnd(0, 9), sniff: 0, next: 0, ...o }); level.scene.add(a.group); return a; };
    this.lambs = [[0, 0], [0, 1], [3, 2], [5, 0], [6, 1]].map(([m, kind], i) => add(makeLamb(kind), F[m], { K: LAMB, side: i % 2 ? 1 : -1 }));
    const cow = level.cows.find((c) => c.mum); this.calf = add(makeCalf(5), cow, { K: CALF });
  }
  markers() { return [{ pos: this.hen.pos, label: 'Chicks' }, { pos: this.calf.pos, label: 'Calf' }, ...this.lambs.map((l) => ({ pos: l.pos, label: 'Lamb' }))]; }

  update(dt) {
    const c = this.cat; this.t += dt; this.shy = Math.max(0, this.shy - dt); c.gaze = null;
    this.low = c.pos.y - this.level.heightAt(c.pos.x, c.pos.z) < 0.35 && !this.level.indoors(c.pos);
    this.still = this.game.state === 'play' && c.idle > 1.3 && c.grounded && !c.host && this.low; this.guests = 0;
    this.#chicks(dt, c); for (const l of this.lambs) this.#young(dt, l, c); this.#young(dt, this.calf, c); if (this.race && (this.race.t -= dt) < 0) this.race = null;
  }
  /** Say how it works, once, the first time the cat wanders up to each family. */
  #tell(k, text) { if (this.told[k] || this.game.state !== 'play') return; this.told[k] = true; this.game.hud.hint(text, 5); }

  // ---- Chicks ----

  /** The lizard rides there already, if it has come along: then there is only room on her head and on her hips */
  #taken(k) { return !!this.game.anole?.on && PERCH[k.i][0] !== 'head' && PERCH[k.i][3] > -0.09; }
  #perch(k, out) { const [n, x, y, z] = PERCH[k.i], b = this.cat.model.bones[n]; b.updateWorldMatrix(true, false); return b.localToWorld(out.set(x, y, z)); }
  #chicks(dt, c) {
    const H = this.hen, A = this.game.audio, ph = this.level.physics, last = this.trail[0]; if (!last || flat(last, H.pos) > 0.07) { this.trail.unshift({ x: H.pos.x, z: H.pos.z }); if (this.trail.length > 40) this.trail.pop(); }
    const cd = flat(H.pos, c.pos), calm = this.still && cd < 8.5 && !this.shy, bolt = !c.grounded || !!c.host || c.speed > 2.1 || c.swatT > 0; let on = 0, out = 0;
    if (cd < 6 && c.speed > 0.5) this.#tell('chicks', 'Stand still for a moment, and see what the chicks do.');
    for (const k of this.chicks) {
      if (k.lent) continue; // it sits on somebody else's head, see visitors.js
      k.t -= dt; let v = 0, peck = 0, flap = 0, goal = null; const near = flat(k.pos, c.pos);
      if (k.state === 'mum') {
        k.wait = calm && !this.#taken(k) ? k.wait + dt : 0; if (k.wait > 0.3 + k.i * 0.42) { k.state = 'go'; k.t = 9; A.peep(1); }
        const moving = H.v > 0.15; if (moving) { goal = this.trail[Math.min(this.trail.length - 1, Math.round((0.24 + k.i * 0.145) / 0.07))]; k.t = 0; }
        else { if (k.t < 0) { const a = rnd(0, TAU), r = rnd(0.22, 0.62); k.spot.set(H.pos.x + Math.cos(a) * r, 0, H.pos.z + Math.sin(a) * r); k.t = rnd(0.9, 3.4); k.look = rnd(-0.9, 0.9); } goal = k.spot; }
        const q = flat(goal, k.pos); v = q < 0.05 ? 0 : clamp(q * 5, 0.25, H.v > 2 || q > 2.5 ? 4.3 : 1.9); if (v > 3) flap = 1; if (!moving && q < 0.08) peck = Math.max(0, Math.sin(this.t * 7 + k.i * 2)) * (Math.sin(this.t * 0.9 + k.i * 1.7) > 0.1 ? 1 : 0);
        if (near < 0.24 && !c.host) { const d = near || 0.01; k.pos.x += ((k.pos.x - c.pos.x) / d) * (0.24 - near); k.pos.z += ((k.pos.z - c.pos.z) / d) * (0.24 - near); }
      } else if (k.state === 'go') {
        if (bolt || c.speed > 0.35 || k.t < 0 || !this.low) { k.state = 'mum'; k.wait = 0; } goal = c.pos; v = 2.1; flap = 0.35;
        if (near < 0.4) { k.state = 'hop'; k.h = 0; k.T = k.i ? 0.42 : 0.55; k.from.copy(k.pos); A.peep(1); }
      } else if (k.state === 'hop') {
        if (bolt) this.#shoo(k, c); else { k.h += dt; const u = Math.min(1, k.h / k.T); this.#perch(k, tmp); k.pos.lerpVectors(k.from, tmp, u); k.pos.y = k.from.y + (tmp.y - k.from.y) * u + Math.sin(u * Math.PI) * 0.2; flap = 1; k.yaw = dampAngle(k.yaw, c.yaw, 8, dt);
          if (u >= 1) { k.state = 'on'; k.t = rnd(1, 3); k.turn = 0; k.squash(); A.peep(1.3); if (this.t - k.paid > 25) { k.paid = this.t; this.game.particles.hearts(k.pos, 1); this.earn(1, k.i ? 'A chick!' : 'A chick on your head!', k.pos); } } }
      } else if (k.state === 'on') {
        on++; this.#perch(k, k.pos); if (k.t < 0) { k.t = rnd(0.8, 3.5); k.look = rnd(-1.1, 1.1); if (Math.random() < 0.4) k.turn = rnd(-1.4, 1.4); if (Math.random() < 0.5) A.peep(0.9); } k.yaw = dampAngle(k.yaw, c.yaw + k.turn, 4, dt); flap = c.speed > 0.4 ? 0.6 : 0;
        if (bolt) this.#shoo(k, c);
      } else { // tumbling off
        k.vel.y -= 7 * dt; k.pos.addScaledVector(k.vel, dt); flap = 1; if (k.pos.y <= this.level.heightAt(k.pos.x, k.pos.z)) { k.state = 'mum'; k.wait = 0; k.squash(); }
      }
      if (k.state === 'go' || k.state === 'hop') out++;
      if (k.state === 'mum' || k.state === 'go') {
        if (goal && v > 0) k.yaw = dampAngle(k.yaw, to(k.pos, goal), 14, dt); k.v = damp(k.v, v, 14, dt); k.pos.x += Math.sin(k.yaw) * k.v * dt; k.pos.z += Math.cos(k.yaw) * k.v * dt;
        for (const o of this.chicks) if (o !== k && o.state !== 'on') { const q = flat(o.pos, k.pos); if (q < 0.1 && q > 0) { k.pos.x += ((k.pos.x - o.pos.x) / q) * (0.1 - q) * 0.5; k.pos.z += ((k.pos.z - o.pos.z) / q) * (0.1 - q) * 0.5; } }
        const q = flat(H.pos, k.pos); if (q < 0.16 && q > 0) { k.pos.x += ((k.pos.x - H.pos.x) / q) * (0.16 - q); k.pos.z += ((k.pos.z - H.pos.z) / q) * (0.16 - q); } ph.resolve(k.pos, 0.05, 0.12, 0.12); k.pos.y = this.level.heightAt(k.pos.x, k.pos.z);
      } else k.v = damp(k.v, 0, 14, dt);
      k.peck = damp(k.peck, peck, 16, dt); k.flap = damp(k.flap, flap, 12, dt); k.lk = damp(k.lk || 0, k.v > 0.3 ? 0 : k.look, 7, dt);
      k.group.position.copy(k.pos); k.group.rotation.y = k.yaw; k.pose(dt, { v: k.v, peck: k.peck, flap: k.flap, look: k.lk, tilt: k.v > 0.3 ? 0 : Math.sin(this.t * 0.8 + k.i * 2) > 0.6 ? 0.45 : 0 }); if (near < 14 && Math.random() < dt * (k.v > 1 ? 0.5 : 0.09)) A.peep(clamp(1.1 - near / 14));
    }
    // The cat lies down to be climbed on, and the hen comes to see where everybody went
    c.nestle = this.still && on + out > 0; H.call = on + out > 1; if (on) { c.happy = Math.max(c.happy, 0.6); if (c.speed < 0.1) c.idle = Math.max(c.idle, 1.4); }
    if (on === this.chicks.length && this.t - (this.full ?? -99) > 60) { this.full = this.t; A.trill(); this.game.particles.hearts(c.pos.clone().setY(c.pos.y + 0.55), 7); this.game.award('chicks'); this.earn(4, 'Covered in chicks', c.pos); this.game.hud.hint('Creep along slowly (hold C) and they will stay on.', 5); }
  }
  #shoo(k, c) { const a = c.yaw + (PERCH[k.i][1] < 0 ? -1 : 1) * rnd(1.1, 2); k.state = 'off'; k.vel.set(Math.sin(a) * 1.3 + c.vel.x * 0.3, 1.5, Math.cos(a) * 1.3 + c.vel.z * 0.3); this.shy = 2.5; this.game.audio.peep(1.2); }

  // ---- Lambs and the calf ----

  /** What to do next, once settled beside its mother. */
  #choose(a) {
    const r = Math.random(), calf = a === this.calf; if (r < (calf ? 0.42 : 0.3)) { a.state = 'nurse'; a.t = rnd(8, 13); } else if (r < 0.62) { a.state = 'play'; a.t = rnd(2.2, 4.2); a.want = rnd(0, TAU); this.#cry(a, 0.8); }
    else if (r < 0.76 && !calf && this.t > (this.raced ?? 12) + 45) this.#startRace(); else if (r < 0.9) { a.state = 'lie'; a.t = rnd(8, 16); } else a.t = rnd(3, 7);
  }
  /** Lambs really do this: they gather, then all tear round the field together. */
  #startRace() { this.raced = this.t; const h = this.level.flock.home, a = rnd(0, TAU), d = Math.random() < 0.5 ? 1 : -1; this.race = { t: 15, pts: [0, 1, 2, 3].map((i) => ({ x: h.x + Math.cos(a + i * 1.5 * d) * 9, z: h.z + Math.sin(a + i * 1.5 * d) * 9 })) }; for (const l of this.lambs) if (['near', 'play', 'lie'].includes(l.state)) { l.state = 'race'; l.leg = 0; l.t = 15; l.off = rnd(-1, 1); } }
  #cry(a, g = 1) { const d = flat(a.pos, this.cat.pos); if (d > 26) return; g *= clamp(1.15 - d / 26); if (a === this.calf) this.game.audio.moo(1.75, g * 0.8); else this.game.audio.bleat(g); }

  #young(dt, a, c) {
    const K = a.K, M = a.mum, L = this.level, calf = a === this.calf, d = flat(c.pos, a.pos), md = flat(M.pos, a.pos), mv = M.v, sin = Math.sin(M.yaw), cos = Math.cos(M.yaw), at = (x, z) => ({ x: M.pos.x + x * cos + z * sin, z: M.pos.z - x * sin + z * cos });
    a.t -= dt; a.cool -= dt; a.next -= dt; let goal = null, v = 0, face = null, hop = 0; const s = {}, ridden = L.flock.rider === M, startled = c.speed > 5.5 && d < 3 && !c.host;
    if (d < 9 && c.speed > 0.5) calf ? this.#tell('calf', 'A calf, and it is as curious as you are. Try standing still.') : this.#tell('lambs', 'Lambs! Stand still and one may come to say hello.');
    // Come and look at a cat that is keeping still
    const free = a.state === 'near' || a.state === 'play' || a.state === 'lie'; if (free && this.still && a.cool < 0 && d < (calf ? 7 : 10) && this.guests < 2) { a.state = 'visit'; a.t = 13; a.sniff = 0; a.met = false; }
    // Or tear after one that is running
    if (free && !calf && !c.host && c.grounded && c.speed > 3.6 && d < 7 && d > 1.2 && a.cool < 0 && Math.random() < dt * 0.9) { a.state = 'chase'; a.t = rnd(3.5, 6); a.ran = 0; this.#cry(a); }
    if (a.state === 'near') {
      if (calf) { // Glued to her flank, on the side away from the cat
        if (d < 5) { const q = (c.pos.x - M.pos.x) * cos - (c.pos.z - M.pos.z) * sin; if (Math.abs(q) > 0.5) a.side = q > 0 ? -1 : 1; } goal = at(a.side * 0.92, 0.1); const q = flat(goal, a.pos); v = q < 0.12 ? 0 : clamp(mv + q * 1.6, 0.35, K.run); if (q < 0.3) face = M.yaw; if (q < 0.3 && mv < 0.1 && a.t < 0) this.#choose(a);
      } else if (md > (mv > 0.3 ? 1.1 : 2.1) || a.catch) { a.catch = md > 1.1; goal = M.pos; v = clamp(mv + (md - 0.8) * 1.3, 0.6, K.run); hop = v > 2.4 ? 1.2 : 0; if (ridden && Math.random() < dt * 0.3) this.#cry(a); } else if (a.t < 0) this.#choose(a);
      s.down = v < 0.1 && Math.sin(this.t * 0.4 + a.ph) > 0;
    } else if (a.state === 'nurse') {
      if (a.t < 0 || mv > 0.35 || ridden || startled) { a.state = 'near'; a.t = rnd(3, 8); } goal = at(a.side * K.hx, calf ? -0.18 : -0.06); const q = flat(goal, a.pos); v = q < 0.07 ? 0 : clamp(q * 2.4, 0.3, 1.8);
      if (q < 0.2) { face = to(a.pos, at(0, calf ? -0.36 : -0.17)); s.suck = q < 0.12; s.wag = q < 0.12 ? 1 : 0; M.t = Math.max(M.t, 0.5); } if (Math.random() < dt * 0.12) this.#cry(a, 0.5);
    } else if (a.state === 'play') {
      a.want += Math.sin(this.t * 2.3 + a.ph) * dt * 3.4; if (md > (calf ? 3.4 : 5.5)) a.want = dampAngle(a.want, to(a.pos, M.pos), 5, dt); v = calf ? 2.5 : 2.7; hop = K.hop; s.wag = 0.6; if (a.t < 0) { a.state = 'near'; a.t = rnd(2, 6); }
    } else if (a.state === 'race') {
      const R = this.race; if (!R || a.t < 0 || a.leg > 3) { a.state = 'near'; a.t = rnd(3, 6); } else { const p = R.pts[a.leg]; goal = { x: p.x + a.off, z: p.z + a.off }; if (flat(goal, a.pos) < 1.4) a.leg++; v = K.run + a.off * 0.4; hop = 1.5; }
    } else if (a.state === 'chase') {
      a.ran += dt; goal = { x: c.pos.x - Math.sin(c.yaw) * 1.2, z: c.pos.z - Math.cos(c.yaw) * 1.2 }; v = clamp(flat(goal, a.pos) * 2.2, 0.5, 6.6); hop = 1.6; if (a.ran > 1.6 && !a.chased && d < 4) { a.chased = true; this.game.particles.hearts(tmp.copy(a.pos).setY(a.pos.y + 0.7), 2); this.earn(3, 'A lamb wants to play', a.pos); }
      if (a.t < 0 || c.host || c.speed < 1 || flat(a.pos, L.flock.home) > 27) { a.state = 'near'; a.t = rnd(2, 5); a.cool = this.still ? 0 : 5; a.chased = false; }
    } else if (a.state === 'lie') { s.lie = true; if (a.t < 0 || md > 4.5 || mv > 1 || startled || (calf && mv > 0.3)) { a.state = 'near'; a.t = rnd(2, 6); }
    } else if (a.state === 'visit') { // Small brave steps, a stretched neck, one touch of the nose, then away with a skip
      this.guests++; const k = Math.abs(Math.cos(to(c.pos, a.pos) - c.yaw)), R = K.nose + 0.02 + k * 0.17; goal = c.pos; face = to(a.pos, c.pos); const bold = Math.sin(this.t * 1.5 + a.ph) > -0.45; v = d > R ? (d > 3 ? 1.8 : bold ? clamp((d - R) * 2, 0.25, 0.95) : 0) : 0; if (d < R - 0.1) v = -0.4;
      if (d < 4) { c.gaze = tmp.copy(a.pos).setY(a.pos.y + (calf ? 0.8 : 0.5)).clone(); s.reach = d < 1.7 ? 1 : 0.3; }
      if (d < R + 0.09) { s.wag = 0.8; a.sniff += dt; if (a.sniff > 1.1 && !a.met) { a.met = true; c.happy = Math.max(c.happy, 3); this.game.particles.hearts(tmp.lerpVectors(a.pos, c.pos, 0.55).setY(c.pos.y + 0.6), 5); this.#cry(a); this.game.audio.trill(); this.earn(calf ? 5 : 4, calf ? 'Kissed by a calf' : 'Nose to nose with a lamb', c.pos); } }
      if (a.sniff > 3.2) { a.state = 'play'; a.t = rnd(2, 3.4); a.want = a.yaw + Math.PI + rnd(-0.5, 0.5); a.cool = rnd(12, 20); } else if (!this.still || a.t < 0) { a.state = c.speed > 3 ? 'play' : 'near'; a.t = 1.6; a.want = to(c.pos, a.pos); a.cool = 2; }
    }
    // Move, on the ground or through the air
    const up = a.y > 0 || a.vy > 0; if (goal && v > 0) a.want = to(a.pos, goal); if (!up) a.v = damp(a.v, v, v > a.v ? 5 : 8, dt); if (face !== null && a.v < 0.7) a.yaw = dampAngle(a.yaw, face, 5, dt); else if (a.v > 0.06) a.yaw = dampAngle(a.yaw, a.want, calf ? 4 : 6.5, dt);
    a.pos.x += Math.sin(a.yaw) * a.v * dt; a.pos.z += Math.cos(a.yaw) * a.v * dt;
    if (up) { a.vy -= 9.5 * dt; a.y += a.vy * dt; if (a.y <= 0) { a.y = a.vy = 0; a.next = rnd(0.02, 0.3); } } else if (hop && a.next < 0) { a.next = 0.1; if (Math.random() < 0.75) { a.vy = hop * rnd(0.75, 1.1); a.y = 0.001; if (a.state === 'play' && Math.random() < 0.5) a.want += rnd(-1.6, 1.6); } }
    // Room for everybody
    const push = (o, r) => { const q = flat(o, a.pos); if (q < r && q > 1e-3) { a.pos.x += ((a.pos.x - o.x) / q) * (r - q) * 0.6; a.pos.z += ((a.pos.z - o.z) / q) * (r - q) * 0.6; } }; if (!c.host && Math.abs(c.pos.y - a.pos.y) < 0.6) push(c.pos, K.r + 0.2);
    if (!calf) { for (const o of this.lambs) if (o !== a) push(o.pos, 0.38); for (const o of L.flock.list) if (o !== M || a.state !== 'nurse') push(o.pos, 0.6); } if (L.physics.resolve(a.pos, K.r, 0.6, 0.25) && a.state === 'play') a.want += dt * 9;
    const g = L.heightAt(a.pos.x, a.pos.z), e = 0.25, fx = Math.sin(a.yaw) * e, fz = Math.cos(a.yaw) * e; a.pos.y = g; a.group.position.set(a.pos.x, g + a.y, a.pos.z); a.tip = damp(a.tip || 0, -Math.atan2(L.heightAt(a.pos.x + fx, a.pos.z + fz) - L.heightAt(a.pos.x - fx, a.pos.z - fz), 2 * e), 8, dt); a.group.rotation.set(a.tip, a.yaw, 0, 'YXZ'); s.air = a.y > 0.02; s.vy = a.vy; a.pose(dt, Math.abs(a.v), s);
  }
}
