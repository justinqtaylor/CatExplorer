import * as THREE from 'three';
import { clamp, damp, lerp, rng, smooth, TAU } from '../../core/util.js';
import { air, makeSnowfall } from './snow.js';
import { halo } from '../farm/cottage.js';
import { DOOR } from './cavern.js';

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), C = (r, g, b) => new THREE.Color(r, g, b);

/** What the mountain does, over and over. Seconds. */
export const PHASES = [['clear', 185], ['warning', 20], ['storm', 38], ['clearing', 15]];

const FAIR = { fog: C(0.62, 0.76, 0.93), mist: C(0.80, 0.88, 1.0), dens: 0.0005, sun: 4.1, hemi: 0.22, env: 0.82 }, FOUL = { fog: C(0.40, 0.475, 0.59), mist: C(0.40, 0.475, 0.59), dens: 0.056, sun: 0.1, hemi: 1.25, env: 0.34 };

/** Turns the weather, and everything that hangs on it: light, fog, falling snow, wind. `amount` is 0 on a fine day and 1 in a whiteout. */
export class Weather {
  constructor(level) {
    this.level = level; this.i = 0; this.t = 0; this.amount = 0; this.wind = 0; this.round = 0; this.held = true; this.on = {};
    this.count = 24000; this.snow = makeSnowfall(this.count); level.scene.add(this.snow);
  }
  get phase() { return PHASES[this.i][0]; }
  /** Seconds left in this phase. */
  get left() { return PHASES[this.i][1] - this.t; }
  /** Call `f` when a phase begins. */
  when(phase, f) { (this.on[phase] ||= []).push(f); }
  next() { this.i = (this.i + 1) % PHASES.length; this.t = 0; if (this.i === 0) this.round++; (this.on[this.phase] || []).forEach((f) => f()); }
  update(dt) {
    if (!this.held) { this.t += dt; if (this.left <= 0) this.next(); }
    const u = clamp(this.t / PHASES[this.i][1]), want = { clear: 0, warning: 0.34 * smooth(0, 0.9, u), storm: 1, clearing: 0 }[this.phase], L = this.level, s = L.scene;
    this.amount = damp(this.amount, want, this.phase === 'storm' ? 0.5 : 0.32, dt); const a = this.amount, k = smooth(0, 1, a), gusts = 0.75 + 0.25 * Math.sin(L.time * 0.9) + 0.15 * Math.sin(L.time * 2.7); this.wind = damp(this.wind, { clear: 0, warning: 0.45, storm: 1, clearing: 0.2 }[this.phase], 0.4, dt);
    air.uStorm.value = k; air.uFog.value.lerpColors(FAIR.fog, FOUL.fog, k); air.uMist.value.lerpColors(FAIR.mist, FOUL.mist, k); s.fog.color.copy(air.uFog.value); s.fog.density = FAIR.dens * (FOUL.dens / FAIR.dens) ** smooth(0.12, 1, a);
    L.sun.intensity = lerp(FAIR.sun, FOUL.sun, smooth(0, 0.7, a)); L.hemi.intensity = lerp(FAIR.hemi, FOUL.hemi, k); s.environmentIntensity = lerp(FAIR.env, FOUL.env, k);
    // On a fine day a few crystals still glitter in the air
    air.uFall.value = lerp(0.035, 1, smooth(0.05, 0.9, a)); const W = this.wind * gusts, g = air.uGust.value; g.x += (0.25 + W * 9.5) * dt; g.y -= (0.42 + a * 2.6) * dt; g.z += (0.1 + W * 4.2) * dt; for (const q of 'xyz') g[q] %= 20 * 50;
  }
}

/** The cat's warmth, and what happens when it runs out. */
export class Warmth {
  constructor(level) { this.level = level; this.v = 1; this.show = 0; this.told = false; this.lantern = halo(level, new V(0, -99, 0), 1.5); this.lantern.visible = false; this.core = halo(level, new V(0, -99, 0), 0.35); this.core.visible = false; this.rescues = 0; this.exposed = this.leak = this.lost = 0; frostPicture(); }
  /** How sheltered a place is: 1 by the stove, in a nook or with a rock overhead, a bit under a tree or beside a rock, 0 in the open. */
  shelter(p) {
    const L = this.level; if (L.warm.on(p) || L.under?.k || L.hut.inside(p) > 0.4 || L.cave.k > 0.4 || L.nooks.some((n) => Math.hypot(p.x - n.x, p.z - n.z) < n.r && Math.abs(p.y - n.y) < 1.4)) return 1; const rock = L.physics.lee(p.x, p.y, p.z); if (rock > 1) return 1; let s = rock ? 0.55 : 0; for (const t of L.lowTrees) { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < t.skirt) s = Math.max(s, 0.55); } return s;
  }
  /** The nearest place to hide, for the marker. */
  #nearest(p) {
    const L = this.level, list = [{ pos: L.hut.doorAt.clone().setY(L.hut.doorAt.y + 1.2), label: 'The hut' }, ...L.nooks.map((n) => ({ pos: new V(n.x, n.y + 1, n.z), label: n.name })), ...L.lowTrees.map((t) => ({ pos: tmp2.set(t.x, t.y + 1.4, t.z), label: 'Under a spruce', far: 1.5, t })), ...L.lees.map((q) => ({ pos: new V(q.x, q.y + 1, q.z), label: q.name, far: q.name === 'Behind a rock' ? 1.3 : 1 }))]; if (L.found.cave) list.push({ pos: new V(DOOR.x, L.heightAt(DOOR.x, DOOR.z) + 1, DOOR.z), label: 'The penguins' });
    let best = null, bd = Infinity; for (const k of list) { const d = Math.hypot(k.t ? k.t.x - p.x : k.pos.x - p.x, k.t ? k.t.z - p.z : k.pos.z - p.z) * (k.far || 1); if (d < bd) { bd = d; best = k; } } return best.t ? { pos: new V(best.t.x, best.t.y + 1.4, best.t.z), label: best.label } : best;
  }
  /** Out in the storm the fun goes out of everything: points blow away until the cat finds shelter. */
  #blow(dt, out, s, cold) {
    const L = this.level, G = L.game, p = G.player; this.exposed = out ? this.exposed + dt : 0; const now = this.exposed > 3 && G.fulfillment > 0 && G.fulfillment < G.goal; G.hud.losing(now);
    if (now) { if (!this.warned) { this.warned = true; G.hud.hint('The storm is blowing your fulfillment away! Get to shelter', 5); } this.leak += dt * 0.6; if (this.leak >= 1) { this.leak -= 1; const n = G.drain(1); this.lost += n; if (n) G.audio.tone({ f: 392, f1: 311, t: 0.3, g: 0.035, type: 'triangle', wet: 1 }); } }
    if (out && this.exposed > 1.5) { if ((this.lookT = (this.lookT || 0) - dt) < 0) { this.lookT = 0.5; if (L.beacon) { if (L.beacon === this.mark) L.beacon = this.mark = this.#nearest(p.pos); } else L.beacon = this.mark = this.#nearest(p.pos); } } else if (this.mark) { if (L.beacon === this.mark) L.beacon = null; this.mark = null; this.lookT = 0; }
    if (this.lost > 0 && !out) { if (s > 0 || !cold) G.hud.hint(`${s > 0 ? 'Out of the wind at last' : 'The storm is over'}. It took ${this.lost} point${this.lost > 1 ? 's' : ''}, but you can win them back`, 4.5); this.lost = 0; }
  }
  update(dt) {
    const L = this.level, p = L.game.player, h = L.game.hud, playing = L.game.state === 'play'; if (this.busy || p.host === this) return;
    const s = (this.safe = this.shelter(p.pos)), cold = L.weather.amount > 0.6 ? L.weather.amount : 0;
    if (playing) this.v = clamp(this.v + dt * (s >= 1 ? 0.16 : s > 0 ? 0.03 : cold ? -cold / 27 : 0.07)); if (cold && s === 0 && this.v < 0.97) this.show = 2; else this.show -= dt;
    h.warmth(this.show > 0 || this.v < 0.8 ? this.v : null); p.model.cold = smooth(0.6, 0.1, this.v);
    if (cold && s < 1 && this.v < 0.72 && !this.told) { this.told = true; h.hint(L.hut.o && L.found.hut ? 'Cold paws! Get back to the stove, or in under a rock or a spruce' : 'Cold paws! Go to the hut, where the light is, or get in under a rock or a spruce', 5); }
    if (playing) this.#blow(dt, cold > 0 && s === 0, s, cold); if (this.v <= 0 && playing && !p.host && p.grounded) this.#collapse(p);
  }
  #collapse(p) { const L = this.level; this.exposed = 0; L.game.hud.losing(false); if (this.mark) { if (L.beacon === this.mark) L.beacon = null; this.mark = null; } this.t = 0; this.step = 0; this.rescues++; this.from = p.pos.clone(); p.attach(this); L.game.hud.warmth(0); L.game.hud.hint('', 0.1); const d = tmp.copy(L.hut.doorAt).sub(p.pos).setY(0).normalize(); this.dir = d.clone(); this.view = { yaw: Math.atan2(-d.x, -d.z), pitch: 0.2, dist: 2.9, dip: 0.55, look: this.from.clone().setY(this.from.y + 0.45) }; }
  /** Collapsed in the snow: a lantern comes through the white, then the cat wakes up beside the stove. */
  control(dt, p, input, mv) {
    const L = this.level, G = L.game, H = L.hut, t = (this.t += dt); p.happy = 0;
    if (this.step < 2) {
      p.pose = t < 0.5 ? 'stand' : t < 1.6 ? 'loaf' : 'sleep'; const u = smooth(0.8, 4.4, t), d = lerp(17, 0.9, u), w = Math.abs(Math.sin(t * 4.2)) * 0.1 * (1 - smooth(4, 4.4, t)); tmp.copy(this.from).addScaledVector(this.dir, d); tmp.y = L.heightAt(tmp.x, tmp.z) + 0.95 + w;
      for (const o of [this.lantern, this.core]) { o.visible = t > 0.8; o.position.copy(tmp); o.material.opacity = smooth(0.8, 2, t); } L.lampAt.lantern.copy(tmp); L.carry = smooth(1.5, 4, t);
      if (this.step === 0 && t > 3.3) { this.step = 1; L.urs.rescue(); } if (t > 4.9 && !this.faded) { this.faded = true; G.hud.fade(true, '#dfe9f5'); }
      if (t > 6.2) { this.step = 2; this.faded = false; this.lantern.visible = this.core.visible = false; L.carry = 0; p.pos.copy(H.bench); p.yaw = H.yaw + 0.5; this.bed = H.bench.clone(); this.v = 0.35; this.view = { yaw: H.yaw + 0.55, pitch: 0.24, dist: 1.9, dip: 0.45, look: H.bench.clone().setY(H.bench.y + 0.3) }; G.rig.yaw = this.view.yaw; G.rig.pitch = 0.2; G.rig.focus.copy(this.view.look); L.urs.wrap(); L.found.hut = true; G.hud.fade(false, '#dfe9f5'); G.hud.banner('Carried in from the storm', 'Warm again', 'Wrapped in a scarf that is much too big', 2.6); }
      return true;
    }
    p.pos.copy(this.bed); p.pose = t < 9 ? 'sleep' : 'loaf'; this.v = clamp(this.v + dt * 0.12); G.hud.warmth(this.v < 1 ? this.v : null); p.model.cold = 0; p.model.purr = damp(p.model.purr || 0, 0.8, 1, dt); if (this.step === 2 && t > 7.6) { this.step = 3; L.urs.awake(); }
    if (t > 8.5 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { const a = H.yaw; p.yaw = a; p.vel.set(Math.sin(a) * 2.2, 3, Math.cos(a) * 2.2); return false; } return true;
  }
  released(p) { p.model.purr = 0; }
}

/** Ice ferns creeping in from the edges of the window, drawn once and faded in as the cat gets cold. */
function frostPicture() {
  const c = document.createElement('canvas'), W = (c.width = 960), H = (c.height = 540), g = c.getContext('2d'), R = rng(77); g.lineCap = 'round';
  const fern = (x, y, a, l, w, k) => { let n = Math.ceil(l / 7); for (let i = 0; i < n; i++) { const u = i / n, nx = x + Math.cos(a) * 7, ny = y + Math.sin(a) * 7; g.strokeStyle = `rgba(240,248,255,${0.5 * (1 - u * 0.75)})`; g.lineWidth = w * (1 - u * 0.8); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (k && i % 2) for (const s of [-1, 1]) fern(nx, ny, a + s * 0.95, l * 0.42 * (1 - u) + 5, w * 0.6, k - 1); x = nx; y = ny; a += R.range(-0.1, 0.1); } };
  for (let i = 0; i < 54; i++) { const s = R() * 2 * (W + H), side = s < W ? 0 : s < W + H ? 1 : s < 2 * W + H ? 2 : 3, x = side === 0 ? s : side === 1 ? W : side === 2 ? s - W - H : 0, y = side === 0 ? 0 : side === 1 ? s - W : side === 2 ? H : s - 2 * W - H; fern(x, y, [Math.PI / 2, Math.PI, -Math.PI / 2, 0][side] + R.range(-0.6, 0.6), R.range(50, 150), 2.4, 2); }
  document.getElementById('frost').style.backgroundImage = `url(${c.toDataURL()}), radial-gradient(ellipse at center, transparent 48%, rgba(214, 232, 255, .5) 88%, rgba(235, 244, 255, .88))`;
}
