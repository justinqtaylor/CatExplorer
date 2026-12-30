import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, smooth, TAU } from '../../core/util.js';
import { makeHermit } from '../../entities/shore.js';
import { Toy } from '../toy.js';
import { photo } from '../../photo/state.js';

const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** In the shade of the casuarinas behind the beach by the church. */
const AT = { x: -98, z: 6.8 }, MANY = 14, SIZE = 1.75;
/** How many to bat, and how many seconds there are for it. */
export const NEED = 10, SECS = 25;

/** A coconut that somebody has split. This is what they have all come for. */
function coconut() {
  const g = new THREE.Group(), husk = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), meat = new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.55 });
  for (const [x, z, a, tilt] of [[-0.09, 0.02, 0.4, 0.28], [0.13, -0.05, 2.6, -0.42]]) {
    const o = new THREE.SphereGeometry(0.115, 30, 14, 0, TAU, Math.PI / 2, Math.PI / 2), p = o.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const n = noise2(p.getX(i) * 60 + 9, p.getZ(i) * 60 + p.getY(i) * 22 + 9); p.setY(i, p.getY(i) * 0.82); c.set([0.26, 0.15, 0.075].map((v) => v * (0.55 + n * 0.9)), i * 3); } o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.computeVertexNormals();
    const h = new THREE.Group(), rim = new THREE.Mesh(new THREE.RingGeometry(0.094, 0.115, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a5d34, roughness: 0.95 })), inner = new THREE.Mesh(new THREE.SphereGeometry(0.096, 26, 12, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.72, 1), meat); inner.material.side = THREE.BackSide; h.add(new THREE.Mesh(o, husk), rim, inner); h.position.set(x, 0.088, z); h.rotation.set(tilt, a, tilt * 0.6, 'YXZ'); h.traverse((m) => { m.castShadow = m.receiveShadow = true; }); g.add(h);
  } return g;
}

/**
 * Hermit crabs round a coconut. Whoever is out of the shell can be batted; as a shell it is only a shell. They come out one here, one there, and not for long,
 * some only to look, and less long when a cat stands next to them. The first one starts the clock: ten before it runs out.
 * `at`, `many`, `wide`: another crowd somewhere else, and how far it spreads along x and z. `size`: how big each one is. Without `game` there is no coconut and no clock, but a cat that lies still among them is something to climb over.
 */
export class Hermits extends Toy {
  constructor(level, { id = 'hermits', at = AT, many = MANY, wide = [1.15, 1], game = true, size = () => SIZE * rnd(0.85, 1.12) } = {}) {
    super(level, id); const H = level.heightAt; this.at = new V(at.x, H(at.x, at.z), at.z); this.wide = wide; this.plays = game; this.knocks = 0; this.last = -99; this.n = 0; this.left = 0; this.on = false; this.rest = 0; this.next = 0; this.wins = 0; this.near = false; if (game) { this.nut = coconut(); this.nut.position.copy(this.at); level.scene.add(this.nut); photo.things?.pieces(level, 'half', this.nut, [this.nut.children]); }
    this.list = Array.from({ length: many }, (_, i) => { const a = (i / many) * TAU + rnd(-0.15, 0.15), r = 0.42 + (i % 3) * 0.75 + rnd(-0.1, 0.1), c = makeHermit(i % 4), [x, z] = this.#place(a, r); c.group.scale.setScalar(size(i)); c.group.rotation.order = 'YXZ'; level.scene.add(c.group); return Object.assign(c, { pos: new V(x, H(x, z), z), v: new V(), yaw: rnd(0, TAU), state: 'out', t: rnd(2, 9), seen: 0, nerve: rnd(0.5, 0.9), roll: 0, spin: 0, go: 0, goal: null, hop: 0 }); });
  }
  #place(a, r) { return [this.at.x + Math.cos(a) * r * this.wide[0], this.at.z + Math.sin(a) * r * this.wide[1]]; }
  markers() { return [{ pos: this.at, label: 'Hermit crabs' }]; }
  /** The nearest one that is out, a little sooner if it is in front of her. */
  target(p) {
    let best = null, bs = 2.3; for (const c of this.list) { if (c.state !== 'out' || c.out < 0.35 || Math.abs(c.pos.y - p.pos.y) > 0.7) continue; const dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z, d = Math.hypot(dx, dz), s = d * (1.35 - 0.35 * ((dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d || 1))); if (s < bs) { bs = s; best = c; } }
    if (!best) return null; const far = flat(best.pos, p.pos) > 0.8; return { pos: best.pos, label: 'Bat the hermit crab', range: 2.6, pounce: far, weight: -0.3, act: () => { p.yaw = Math.atan2(best.pos.x - p.pos.x, best.pos.z - p.pos.z); p.swat(); } };
  }
  #tick(k = 1, f = 1700) { const A = this.game.audio, d = flat(this.cat.pos, this.at), g = clamp(1.2 - d / 14) * k; if (g > 0.02) A.tone({ f: f * rnd(0.9, 1.15), f1: f * 0.7, t: 0.03, g: 0.05 * g, type: 'triangle' }); }
  #in(c, secs) { c.state = 'in'; c.t = secs; c.goal = null; this.#tick(); }
  #out(c, secs) { c.state = 'out'; c.t = secs; c.seen = 0; c.nerve = rnd(0.2, 0.5); }
  /** A paw has caught one outside: it is a shell again before it lands. */
  #bat(c, p) {
    const G = this.game, A = G.audio, a = Math.atan2(c.pos.x - p.pos.x, c.pos.z - p.pos.z) + rnd(-0.5, 0.5), away = smooth(1.3, 2.4, flat(c.pos, this.at)), v = rnd(1.5, 2.3) * lerp(1, 0.45, away); c.state = 'fly'; c.t = 0; c.goal = null; c.v.set(Math.sin(a) * v, rnd(1.5, 2.1), Math.cos(a) * v); c.spin = rnd(7, 12) * (Math.random() < 0.5 ? -1 : 1); c.pos.y += 0.02; A.tone({ f: 520, f1: 380, t: 0.05, g: 0.13, type: 'triangle' }); A.hiss({ f0: 2600, f1: 1400, t: 0.05, g: 0.08, q: 1.2 }); G.particles.sparkle(tmp.copy(c.pos).setY(c.pos.y + 0.12), 7, [2.2, 1.7, 1.1], 0.5);
    if (!this.plays) { if (++this.knocks < 4) this.earn(1, 'Click', c.pos); return; } if (!this.on) { if (this.rest > 0) return; this.on = true; this.n = 0; this.left = SECS; this.gone = 0; } this.n++; A.tone({ f: 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 24][Math.min(9, this.n - 1)] / 12), t: 0.22, g: 0.07, type: 'triangle', wet: 1 }); if (this.n >= NEED) this.#end(true);
  }
  #end(won) {
    const G = this.game, n = this.n, left = Math.ceil(this.left); this.on = false; this.rest = won ? 5 : 3; G.hud.timer(null); for (const c of this.list) if (c.state !== 'fly') this.#in(c, rnd(1.5, 4)); if (won) { this.wins++; G.award('hermits'); G.audio.gain(4); G.particles.sparkle(tmp.copy(this.cat.pos).setY(this.cat.pos.y + 0.5), 24); this.cat.happy = 3; this.earn([10, 8, 6][Math.min(2, this.wins - 1)], `Ten hermit crabs, ${left} second${left === 1 ? '' : 's'} left`, this.at); return; }
    if (this.gone < 2) { if (n >= 6) this.earn(2, `${n} hermit crabs`, this.at); G.hud.hint(`Time is up, that was ${n} of ${NEED}. Give them a moment, then try again`, 4); }
  }
  update(dt) {
    const p = this.cat, G = this.game, L = this.level, d0 = flat(p.pos, this.at), seen = d0 < 60; if (this.nut) this.nut.visible = seen; for (const c of this.list) c.group.visible = seen; this.rest = Math.max(0, this.rest - dt); if (!seen) { if (this.on) this.#end(false); return; }
    const live = G.state === 'play', here = live && !p.host && d0 < 4.6; this.next -= dt; if (this.on) { this.left -= dt; this.gone = here ? 0 : this.gone + dt; G.hud.timer(clamp(this.left / SECS), Math.ceil(this.left), `Hermit crabs: ${this.n} of ${NEED}`); if (this.left <= 0 || this.gone > 4) this.#end(false); }
    // A cat arrives: click, click, click, and there are only shells
    if (here && !this.near && d0 < 3.6) { this.near = true; this.list.forEach((c, i) => { if (c.state === 'out') { c.t = Math.min(c.t, rnd(0, p.stalking ? 1.6 : 0.5)); } }); this.next = rnd(1, 1.6); } if (!here && d0 > 6.5) this.near = false;
    const still = !this.plays && !p.host && d0 < 1.9 && p.speed < 0.2 && p.idle > 2; this.#visit(still, p); const busy = this.near && !still, hard = this.on ? this.n / NEED : 0, out = this.list.filter((c) => c.state === 'out').length; if (busy && out < 2 && this.next < 0 && !this.rest) { const l = this.list.filter((c) => c.state === 'in' && c.t < 0 && flat(c.pos, p.pos) > 1.1 && flat(c.pos, this.at) < 3.4), c = l[Math.floor(Math.random() * l.length)]; if (c) { const peep = Math.random() < 0.28; this.#out(c, peep ? rnd(0.3, 0.45) : rnd(1.05, 1.8) * lerp(1.15, 0.8, hard)); this.next = peep ? rnd(0.4, 0.8) : rnd(1.1, 1.9); } }
    // One swing, one crab
    const swing = p.lunging || p.swatT > 0; if (!swing) this.hit = this.knock = false; else if (!this.hit && !p.host) { let best = null, bd = 0.5, shell = null; p.front(tmp, 0.22); for (const c of this.list) { if (c.state === 'fly' || Math.abs(c.pos.y - p.pos.y) > 0.6) continue; const d = flat(c.pos, tmp); if (c.state === 'out' && c.out > 0.3) { if (d < bd) { bd = d; best = c; } } else if (d < 0.26) shell = c; } if (best) { this.hit = true; this.#bat(best, p); } else if (shell && !this.knock) { this.knock = true; shell.hop = 1; shell.t = Math.max(shell.t, 1.4); G.audio.tone({ f: 330, f1: 250, t: 0.07, g: 0.1, type: 'triangle' }); } }
    for (const c of this.list) this.#crab(c, dt, p, busy);
  }
  /** Somebody who lies still long enough is only a hill in the way: the next one walks straight over her front paws. */
  #visit(still, p) {
    const c = this.guest; if (!still) { if (c) { c.over = null; this.guest = null; } return; } if (c) { if (c.state !== 'out') { c.over = null; this.guest = null; } else if (!c.goal) { const q = c.over.shift(); if (q) c.goal = q; else { c.over = this.guest = null; c.go = 0; this.last = this.level.time; if ((this.walked = (this.walked || 0) + 1) < 4) this.earn(2, 'Straight over your paws', c.pos); } } else c.t = 5; return; }
    if (p.idle < 3.5 || this.level.time - this.last < 9) return; const l = this.list.filter((k) => k.state === 'out' && k.out > 0.6 && flat(k.pos, p.pos) < 2.4).sort((a, b) => flat(a.pos, p.pos) - flat(b.pos, p.pos))[0]; if (!l) return; const s = Math.sin(p.yaw), k = Math.cos(p.yaw), side = (l.pos.x - p.pos.x) * k - (l.pos.z - p.pos.z) * s < 0 ? -1 : 1, at = (u, f) => ({ x: p.pos.x + u * k + f * s, z: p.pos.z - u * s + f * k }); this.guest = l; l.over = [at(side * 0.26, 0.3), at(-side * 0.26, 0.27)]; l.goal = null; l.t = 9;
  }
  /** How high a crab stands on her paws. */
  #paw(c, p) { if (!c.over) return 0; const dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z, s = Math.sin(p.yaw), k = Math.cos(p.yaw), u = dx * k - dz * s; return Math.abs(dx * s + dz * k - 0.285) < 0.12 ? 0.05 * smooth(0.13, 0.05, Math.abs(u)) : 0; }
  #crab(c, dt, p, busy) {
    const ph = this.level.physics, d = flat(c.pos, p.pos); c.t -= dt; let v = 0;
    if (c.state === 'fly') {
      c.v.y -= 12 * dt; c.pos.addScaledVector(c.v, dt); ph.resolve(c.pos, 0.08, 0.1, 0.08); const g = ph.ground(c.pos.x, c.pos.z, c.pos.y + 0.3).y; c.roll += c.spin * dt; if (c.pos.y <= g) { c.pos.y = g; if (c.v.y < -0.7) { c.v.y *= -0.32; this.#tick(1.6, 900); } else c.v.y = 0; const k = Math.exp(-4.2 * dt); c.v.x *= k; c.v.z *= k; c.spin *= k; }
      if (c.t < -0.5 && Math.hypot(c.v.x, c.v.z) < 0.12 && c.pos.y <= g + 0.01) this.#in(c, rnd(2.2, 4));
    } else {
      c.roll = damp(c.roll % TAU, Math.abs(c.roll % TAU) > Math.PI ? Math.sign(c.roll) * TAU : 0, c.state === 'out' ? 9 : 1.5, dt); c.hop = Math.max(0, c.hop - dt * 3);
      if (c.state === 'out') {
        // It walks to the coconut, or once round it. A cat right next to it is noticed soon, a creeping one later
        if (busy) { const close = !p.host && d < (p.lunging ? 1.9 : 1); c.seen = Math.max(0, c.seen + (close ? dt * (p.stalking ? 0.5 : 1) : -dt)); if (c.t < 0 || c.seen > c.nerve) this.#in(c, rnd(0.7, 2)); }
        if (!c.over && (c.go -= dt) < 0) { c.go = rnd(1.2, 4); const a = rnd(0, TAU), r = rnd(0.32, 2.3); const [x, z] = this.#place(a, r); c.goal = Math.random() < 0.75 || busy || flat(c.pos, this.at) > 2.5 ? { x, z } : null; }
        if (c.goal && c.out > 0.6) { const l = flat(c.goal, c.pos); if (l < (c.over ? 0.04 : 0.08)) c.goal = null; else { v = flat(c.pos, this.at) > 2.7 ? 0.42 : 0.2; c.yaw = dampAngle(c.yaw, Math.atan2(c.goal.x - c.pos.x, c.goal.z - c.pos.z), 4, dt); c.pos.x += Math.sin(c.yaw) * v * dt; c.pos.z += Math.cos(c.yaw) * v * dt; if (this.nut && flat(c.pos, this.at) < 0.27) { c.goal = null; const a = Math.atan2(c.pos.x - this.at.x, c.pos.z - this.at.z); c.pos.x = this.at.x + Math.sin(a) * 0.27; c.pos.z = this.at.z + Math.cos(a) * 0.27; } } }
      } else if (c.t < 0 && !this.rest && (!busy || flat(c.pos, this.at) >= 3.4)) this.#out(c, rnd(5, 12)); c.up = damp(c.up || 0, this.#paw(c, p), 9, dt); if (!this.plays && !c.over) for (const o of this.list) { const a = c.pos.x - o.pos.x, b = c.pos.z - o.pos.z, l = Math.hypot(a, b); if (o !== c && l < 0.17 && l > 0.001) { c.pos.x += (a / l) * (0.17 - l) * 0.12; c.pos.z += (b / l) * (0.17 - l) * 0.12; } } c.pos.y = ph.ground(c.pos.x, c.pos.z, c.pos.y + 0.3).y;
    }
    c.pose(dt, v, c.state === 'out' ? 1 : 0); const g = c.group; g.position.copy(c.pos); if (c.state === 'fly') g.position.y += 0.03; else g.position.y += c.up || 0; g.position.y += Math.sin(c.hop * Math.PI) * 0.03; g.rotation.set(Math.sin(c.roll) * 0.25, c.yaw + (c.state === 'fly' ? c.roll * 0.6 : 0), c.roll + Math.sin(c.hop * 12) * 0.25 * c.hop);
  }
}
