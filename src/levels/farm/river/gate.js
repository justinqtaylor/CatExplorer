import * as THREE from 'three';
import { Kit, boxGeo } from '../../../world/kit.js';
import { clamp, damp, dampAngle, noise2, smooth } from '../../../core/util.js';
import { detail } from '../../../world/materials.js';
import { buildWalls } from '../build.js';
import { FAR, Thing } from './thing.js';

// The old field gate at the top of the path: flat iron bars between two round whitewashed pillars, and what is left of the wall on both sides. It hangs a little crooked, so it always swings back to where it stands half open.

const V = THREE.Vector3, tmp = new V();
/** The middle of the gateway, and which way the path runs through it. */
const AT = [104.2, -6.73], WAY = [0.838, -0.546];
/** How wide it is, how high the top bar is, half as thick as the top bar. */
const WIDE = 2.56, HIGH = 1.14, BAR = 0.042;
/** The angles, 0 is shut: where it stands by itself, and how far it opens. Where she sits, from the hinge. */
const REST = 1.05, OPEN = 2.05, SEAT = 1.72;
/** How much lower it gets with every meter from the hinge. It is an old gate. */
const SAG = 0.032;

export class Gate extends Thing {
  exit = 'Hop down';
  constructor(level) {
    super(level, 'gate', ...AT); const { M, physics, scene } = level, H = level.heightAt, [ux, uz] = WAY, vx = -uz, vz = ux, half = WIDE / 2 + 0.44, post = (s) => [AT[0] + vx * half * s, AT[1] + vz * half * s], hinge = post(1);
    // The pillars, built round and by hand, and the walls that lead up to them
    for (const s of [-1, 1]) { const [x, z] = post(s), y = Math.min(H(x, z), H(x + 0.3, z), H(x - 0.3, z)), k = new Kit(physics, { x, y, z, yaw: s }); k.add(M.plaster, pillar(s * 7 + 20), 0, -0.3, 0); k.cylinder(0, 0, 0.36, 1.6, -0.3); k.finish(scene); }
    buildWalls(level, M, [-1, 1].map((s) => { const [x, z] = post(s), at = (d, o) => [x + vx * s * d + ux * o, z + vz * s * d + uz * o]; return [at(0.42, 0), at(3.6, 0.15), at(s < 0 ? 6.6 : 5.4, s < 0 ? -0.7 : 0.9)]; }), 9);
    // The gate itself turns round its hinge, so it is level, as high as the highest ground it swings over
    this.shut = Math.atan2(-vx, -vz); this.a = REST; this.w = 0; this.x0 = hinge[0] - vx * 0.38; this.z0 = hinge[1] - vz * 0.38; let y = -99; for (let a = 0; a <= OPEN; a += 0.2) for (let r = 0; r <= WIDE; r += 0.4) { const q = this.shut - a; y = Math.max(y, H(this.x0 + Math.sin(q) * r, this.z0 + Math.cos(q) * r)); } this.y0 = y;
    const k = new Kit(null, { x: this.x0, y, z: this.z0 }), I = detail(new THREE.MeshStandardMaterial({ color: 0x587880, roughness: 0.8 }), { scale: 2.2, amount: 0.75, relief: 1.6 }), L = WIDE, flat = (h, w, t, z0, z1) => k.add(I, boxGeo(t, w, z1 - z0), 0, h, (z0 + z1) / 2), up = (z, y0, y1, w, t) => k.add(I, boxGeo(t, y1 - y0, w), 0, (y0 + y1) / 2, z);
    k.add(I, boxGeo(BAR * 2, 0.02, L), 0, HIGH - 0.01, L / 2); flat(HIGH - 0.035, 0.05, 0.014, 0, L); for (const h of [0.17, 0.37, 0.59, 0.83]) flat(h, 0.042, 0.012, 0, L); k.add(I, new THREE.CylinderGeometry(0.026, 0.026, HIGH + 0.02, 10), 0, HIGH / 2 + 0.05, 0); up(L - 0.02, 0.12, HIGH - 0.02, 0.045, 0.03); for (const f of [0.34, 0.67]) up(L * f, 0.15, HIGH - 0.03, 0.036, 0.012);
    for (const [a, b] of [[[0.013, 0.17, L * 0.985], [0.013, HIGH - 0.05, L * 0.52]], [[0.013, 0.17, 0.04], [0.013, HIGH - 0.05, L * 0.50]]]) k.beam(I, a, b, 0.01, 0.036);
    for (const h of [0.26, 0.98]) { k.add(M.black, new THREE.TorusGeometry(0.034, 0.012, 6, 14), 0, h, 0, Math.PI / 2); k.beam(M.black, [0, h, -0.03], [0, h, -0.2], 0.02); } k.add(M.black, boxGeo(0.016, 0.03, 0.2), 0.02, 0.86, L + 0.02);
    k.finish(scene); this.g = k.group; this.g.rotation.set(SAG, 0, 0, 'YXZ'); this.g.traverse((m) => { m.userData.noWall = true; });
    this.col = physics.addBox({ x: this.x, z: this.z, hx: BAR, hz: L / 2, top: [y + HIGH, y + HIGH - SAG * L], bottom: y - 0.4, tag: 'nocam' }); this.pos = new V(); this.r = SEAT; this.went = 0; this.rest = 0; this.creak = 0; this.#place();
  }
  /** Where the top bar is, `r` from the hinge. */
  seat(r, out) { const q = this.shut - this.a; return out.set(this.x0 + Math.sin(q) * r, this.y0 + HIGH - SAG * r, this.z0 + Math.cos(q) * r); }
  #place() { const q = (this.g.rotation.y = this.shut - this.a), c = this.col; c.cos = Math.cos(q); c.sin = Math.sin(q); this.level.physics.move(c, this.x0 + c.sin * WIDE / 2, this.z0 + c.cos * WIDE / 2); }
  markers() { return [{ pos: this.seat(WIDE / 2, new V()), label: 'Field gate' }]; }
  /** Along it and beside it, in meters. */
  #along(p) { const x = p.x - this.x0, z = p.z - this.z0, { sin: s, cos: c } = this.col; return [x * s + z * c, x * c - z * s]; }
  target(p) {
    if (p.host || !p.grounded || this.rest > 0 || this.off > 6) return null; const [r, d] = this.#along(p.pos); if (Math.hypot(r - clamp(r, 0.3, WIDE - 0.2), d) > 1.7 || p.pos.y > this.y0 + HIGH + 0.6) return null;
    return { pos: this.seat(clamp(r, 0.5, WIDE - 0.4), new V()), label: 'Jump on the gate', range: 2, weight: -0.3, act: () => this.#on(p, 0) };
  }
  /** Up, and the push of the jump sets it going. */
  #on(p, push) {
    const [r, d] = this.#along(p.pos), side = push || (Math.abs(d) > 0.05 ? d : 1); this.r = clamp(r, 0.5, WIDE - 0.4); this.from = p.pos.clone(); this.t = 0; this.way = Math.cos(p.yaw - this.g.rotation.y) >= 0 ? 0 : Math.PI; this.hop = this.seat(this.r, tmp).y - p.pos.y > 0.2; this.kick = side > 0 ? 1.25 : -1.25; this.went = 0; p.attach(this); if (this.hop) this.game.audio.jump();
  }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.42, t); if (was < 0.4 && t >= 0.4) { this.w += this.kick; this.#sound(1); }
    // Leaning to one side pushes it that way
    if (t > 0.4) { const q = this.shut - this.a; this.w -= (mv.x * Math.cos(q) - mv.z * Math.sin(q)) * mv.mag * 2.6 * dt; this.went += Math.abs(this.w) * dt; if (this.went > 0.9) this.#paid(p); }
    this.r = damp(this.r, SEAT, 1.2, dt); this.seat(this.r, this.pos); p.pos.lerpVectors(this.from, this.pos, u); if (this.hop) p.pos.y += Math.sin(u * Math.PI) * 0.22; p.yaw = dampAngle(p.yaw, this.shut - this.a + this.way, t < 0.4 ? 14 : 30, dt); p.pose = t < 0.36 ? 'rise' : 'stand'; p.hostSpeed = 0; p.happy = 1; this.stands = t > 0.4;
    if (t > 0.5 && (input.hit('jump') || input.hit('act') || input.hit('stalk'))) { const v = -this.w * this.r, q = this.shut - this.a, a = Math.abs(mv.mag) > 0.2 ? Math.atan2(mv.x, mv.z) : q + (v < 0 ? -1 : 1) * Math.PI / 2; p.yaw = a; p.vel.set(Math.sin(a) * 2.8, input.hit('jump') ? 5 : 2.6, Math.cos(a) * 2.8); this.game.audio.jump(); return false; } return true;
  }
  released() { this.rest = 0.6; this.stands = false; }
  #paid(p) { if (!this.once) { this.once = true; this.pay(1, 'Riding the gate', p.pos); } else if (this.went > 3.6 && !this.twice) { this.twice = true; this.pay(2, 'Back and forth', p.pos); } }
  #sound(k) { const A = this.game.audio; A.from(this.g.position, () => { if (k > 1) { A.tone({ f: 310, f1: 290, t: 0.22, g: 0.05, type: 'triangle', wet: 1 }); A.hiss({ f0: 2400, f1: 900, t: 0.05, g: 0.08 }); } else A.voice({ pitch: [210, 330 + Math.random() * 60, 260], form1: [900, 1300, 1000], form2: [2400, 2900, 2500], t: 0.55, g: 0.035 }); }); }

  update(dt) {
    if (this.rest > 0) this.rest -= dt; const p = this.cat, on = p.host === this; if (!on && this.off > FAR) return;
    // Coming down on the top bar: she stays there
    if (!p.host && this.rest <= 0 && this.off < 4) {
      const [r, d] = this.#along(p.pos), top = this.y0 + HIGH, over = r > 0.2 && r < WIDE - 0.1, dy = p.pos.y - top; if (over && Math.abs(d) < 0.42 && dy > -0.32 && dy < 0.36 && (p.surface === this.col || (!p.grounded && p.vel.y <= 0))) this.#on(p, p.vel.x * this.col.cos - p.vel.z * this.col.sin > 0 ? -1 : 1);
      // Pushing against it with her head opens it. It never pushes back
      else if (r > 0 && r < WIDE + 0.15 && Math.abs(d) < 0.3 && dy < -0.3) { const m = this.game.input.move, s = Math.sign(d), f = -s * Math.sin(p.yaw - this.g.rotation.y); if (this.w * s < 0) this.w = damp(this.w, 0, 14, dt); if (Math.hypot(m.x, m.y) > 0.1 && f > 0.25) this.w += s * f * (0.5 + r / WIDE) * 3.4 * dt; }
    }
    this.w += (-(this.a - REST) * 1.25 - this.w * (on ? 0.1 : 0.55)) * dt; if (!on && Math.abs(this.w) < 0.004 && Math.abs(this.a - REST) < 0.01) { this.w = 0; return; }
    const a = this.a; this.a += this.w * dt; if (this.a < 0.02 || this.a > OPEN) { this.a = clamp(this.a, 0.02, OPEN); if (Math.abs(this.w) > 0.35 && this.off < 25) this.#sound(2); this.w *= -0.45; } this.#place();
    this.creak += Math.abs(this.a - a); if (this.creak > 1.15 && this.off < 25) { this.creak = 0; this.#sound(1); }
  }
}

/** A round pillar, 1.55 m high and never quite even, with a low dome on it that sheds the rain. */
function pillar(seed) {
  const P = [[0.385, 0], [0.37, 0.35], [0.36, 0.8], [0.352, 1.3], [0.35, 1.6], [0.352, 1.66], [0.395, 1.675], [0.405, 1.7], [0.395, 1.735], [0.33, 1.79], [0.22, 1.845], [0.1, 1.88], [0.001, 1.89]].map((p) => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(P, 36), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), n = (noise2(Math.cos(a) * 1.6 + seed, y * 2.1 + Math.sin(a) * 1.6 + 40) - 0.5) * 0.055, k = 1 + n / 0.36; p.setXYZ(i, x * k, y + (y > 1.6 ? n * 0.3 : 0), z * k); i % P.length > 6 ? uv.setXY(i, x * 0.5, z * 0.5) : uv.setXY(i, uv.getX(i) * 1.2, y * 0.5); } g.computeVertexNormals();
  { const n = g.attributes.normal, m = P.length; for (let j = 0; j < m; j++) { const a = j, b = 36 * m + j, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const q of [a, b]) n.setXYZ(q, x / l, y / l, z / l); } } return g;
}
