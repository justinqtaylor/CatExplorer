import * as THREE from 'three';
import { clamp, dampAngle, damp, lerp, smooth, wrapAngle, TAU } from '../../core/util.js';
import { makeFishlet } from '../../entities/shore.js';
import { makeHeron } from '../../entities/waders.js';
import { Toy } from '../toy.js';
import { EDGES, NODES, POND, SEA, WALL, roadZ, salinaAt } from './layout.js';
import { flat } from './toys.js';

// What there is to do in the salt ponds: walk the network of walls without getting a paw wet, and creep up on the egrets and herons that fish there.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random();

/** The walls. Every junction reached on dry paws pays a little more than the one before it. One step into the brine, and the walk is over. */
export class Ponds extends Toy {
  constructor(level) { super(level, 'ponds'); this.walk = null; this.land = 0; this.told = 0; }
  markers() { const p = this.cat.pos, l = NODES.map((n) => ({ n, d: Math.hypot(n.x - p.x, n.z - p.z) })).filter((q) => q.d > 2 && q.d < 160).sort((a, b) => a.d - b.d).slice(0, 4); return l.map(({ n }) => ({ pos: new V(n.x, SEA + WALL + 0.2, n.z), label: 'Pond wall' })); }
  /** Where she stands: on a wall, in the water, on the bank at the far side, on the causeway, or on ordinary land. */
  where(p) { if (salinaAt(p.pos.x, p.pos.z) < -0.6) return p.pos.z - roadZ(p.pos.x) > 120 ? 'bank' : 'land'; if (p.surface?.tag === 'wall') return 'wall'; if (p.pos.y < SEA + POND - 0.02) return 'wet'; return p.surface ? 'dry' : 'cause'; }
  #fresh(side) { return { side, seen: new Set(), n: 0, d: 0, last: this.cat.pos.clone(), paid: false }; }
  update(dt) {
    const p = this.cat, S = this.game.state === 'play' && !p.host; if (!S || p.pos.z < 34 || !p.grounded) return; const at = (this.at = this.where(p)), W = this.walk;
    if (at === 'wet') { if (W && W.n > 1 && this.told++ < 2) this.game.hud.hint(this.told === 1 ? 'One wet paw, so back to the beginning' : 'That was wet, so start again from any wall', 3); this.walk = null; this.side = null; return; }
    // Which side she set out from: the town, or the far bank
    if (at === 'land') { this.side = 'town'; if ((this.land += dt) > 1) this.walk = null; return; } this.land = 0;
    if (at === 'bank') { if (W && W.side === 'town' && W.d > 40 && !W.paid) { W.paid = true; this.earn(6, 'All the way across, on dry paws', p.pos); this.game.audio.gain(6); p.happy = 3; this.game.award?.('ponds'); } this.side = 'bank'; if (W && (this.rest = (this.rest || 0) + dt) > 1.5) { this.walk = null; this.rest = 0; } return; } this.rest = 0;
    if (at === 'cause') { this.side ||= 'town'; if (W) W.last.copy(p.pos); return; } if (at !== 'wall') return;
    const w = W || (this.walk = this.#fresh(this.side)), step = flat(w.last, p.pos); if (step > 0.2) { if (step < 4) w.d += step; w.last.copy(p.pos); }
    for (const n of NODES) if (!w.seen.has(n.id) && Math.hypot(n.x - p.pos.x, n.z - p.pos.z) < 0.95) { w.seen.add(n.id); if (++w.n > 1) { const k = Math.min(3, 1 + Math.floor((w.n - 1) / 3)); this.earn(k, ['Dry paws', 'Still dry', 'Dry as a bone'][k - 1], p.pos); this.game.audio.tone({ f: 520 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, w.n - 2)] / 12), t: 0.22, g: 0.05, type: 'triangle', wet: 1 }); } }
  }
}

/** The birds: kind, the middle of the part of the ponds it likes, how far it goes from there, how close a walking cat may come, what one calls it. */
const BIRDS = [
  { kind: 'great', at: [-846, 86], r: 30, shy: 4.6, name: 'A great egret, up close' }, { kind: 'snowy', at: [-790, 110], r: 26, shy: 3.6, name: 'A snowy egret, up close' }, { kind: 'reddish', at: [-70, 90], r: 34, shy: 4.6, name: 'A reddish egret, up close' },
  { kind: 'blue', at: [-560, 110], r: 34, shy: 7, name: 'A great blue heron, up close' }, { kind: 'great', at: [20, 86], r: 34, shy: 4.6, name: 'A great egret, up close' }, { kind: 'snowy', at: [-330, 90], r: 34, shy: 3.6, name: 'A snowy egret, up close' }, { kind: 'blue', at: [-700, 330], r: 40, shy: 7, name: 'A great blue heron, up close' },
];

/**
 * One stands like a post and strikes, one stirs the mud with a yellow foot, one dances after its fish, and the big one wants to be alone.
 * They watch the cat, step aside when she walks, and are gone when she runs. Creeping gets her within a paw's length.
 */
export class Waders extends Toy {
  constructor(level) {
    super(level, 'waders'); const H = level.terrain.heightAt, ph = level.physics; this.fish = null; this.spots = [];
    // Places to stand: on a wall, or in the water a step away from one, so that somebody on the wall can come close
    for (const e of EDGES) for (const [x0, z0, x1, z1] of e.parts) { if (!BIRDS.some(({ at: [a, b], r }) => Math.hypot(x0 - a, z0 - b) < r + 30 || Math.hypot(x1 - a, z1 - b) < r + 30)) continue; const l = Math.hypot(x1 - x0, z1 - z0); if (l < 3) continue; for (let d = 1.6; d < l - 1.4; d += 3.4) { const t = d / l, x = lerp(x0, x1, t), z = lerp(z0, z1, t), nx = -(z1 - z0) / l, nz = (x1 - x0) / l; this.spots.push({ x, z, wall: true, a: Math.atan2(nx, nz) }); for (const s of [-1.25, 1.25]) { const X = x + nx * s, Z = z + nz * s; if (H(X, Z) < SEA + POND - 0.09 && salinaAt(X, Z) > 0.8 && !ph.ground(X, Z, SEA + 3).col) this.spots.push({ x: X, z: Z, wall: false, y: H(X, Z), a: Math.atan2(nx * s, nz * s) }); } } }
    const near = (h, l) => l.reduce((a, b) => (Math.hypot(b.x - h.B.at[0], b.z - h.B.at[1]) < Math.hypot(a.x - h.B.at[0], a.z - h.B.at[1]) ? b : a));
    this.list = BIRDS.map((B, i) => { const h = makeHeron(B.kind); Object.assign(h, { B, i, pos: new V(), yaw: rnd(0, TAU), v: 0, state: 'fish', t: rnd(2, 5), act: 'wait', paid: false, close: 0 }); level.scene.add(h.group); return h; }); for (const h of this.list) { let s = this.#spot(h, true); if (!s) { const l = this.spots.filter((q) => !q.wall && this.#wades(h, q)); s = near(h, l.length ? l : this.spots); h.B = { ...h.B, at: [s.x, s.z] }; } h.spot = s; h.pos.set(s.x, this.#floor(s.x, s.z), s.z); h.group.position.copy(h.pos); }
    const f = (this.small = makeFishlet(1)); f.group.scale.setScalar(1.3); f.group.visible = false; level.scene.add(f.group);
  }
  #floor(x, z) { return this.level.physics.ground(x, z, SEA + 2.6).y; }
  /** Not so deep that it would have to swim. */
  #wades(h, s) { return s.wall || s.y > SEA + POND - 0.34 * h.size; }
  #spot(h, first) { const [cx, cz] = h.B.at, p = this.cat?.pos, ok = this.spots.filter((s) => Math.hypot(s.x - cx, s.z - cz) < h.B.r && (first ? !s.wall : true) && this.#wades(h, s) && (h.B.kind !== 'reddish' || !s.wall) && (first || !p || Math.hypot(s.x - p.x, s.z - p.z) > 13) && (!h.spot || Math.hypot(s.x - h.pos.x, s.z - h.pos.z) > 8) && this.list?.every((o) => o === h || !o.spot || Math.hypot(o.spot.x - s.x, o.spot.z - s.z) > 7) !== false); return ok[Math.floor(Math.random() * ok.length)]; }
  markers() { return this.list.filter((h) => h.state !== 'fly').map((h) => ({ pos: tmp.copy(h.pos).setY(h.pos.y + 0.6 * h.size).clone(), label: 'A bird, fishing' })); }
  target(p) { return this.fish && this.fish.t > 0 && !this.fish.off && flat(p.pos, this.fish.pos) < 1.3 && Math.abs(p.pos.y - this.fish.pos.y) < 0.8 ? { pos: this.fish.pos, label: 'Bat it back into the water', range: 1.4, weight: -0.5, act: () => this.#save(p) } : null; }
  /** Back over the edge with it, and it is gone. */
  #save(p) { const f = this.fish; p.yaw = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); p.swat(); f.off = -0.12; this.earn(5, 'Back in the water', f.pos); p.happy = 3; this.game.audio.trill(); }
  /** A dry, unfriendly croak. */
  croak(h, g = 1) { const k = 1.15 / h.size, A = this.game.audio, d = flat(this.cat.pos, h.pos), v = 0.16 * g * smooth(45, 5, d); if (v > 0.005) for (const t of [0, 0.32]) A.voice({ pitch: [190 * k, 165 * k, 130 * k], form1: [620, 700, 480], form2: [1500, 1400, 1200], t: 0.26, g: v * (t ? 0.7 : 1), vib: 30, delay: t }); }
  #fly(h, scared) {
    const s = this.#spot(h); if (!s) return; const d = Math.hypot(s.x - h.pos.x, s.z - h.pos.z); Object.assign(h, { state: 'fly', t: 0, T: 1.2 + d / (6.2 / Math.sqrt(h.size)), from: h.pos.clone(), to: new V(s.x, this.#floor(s.x, s.z), s.z), spot: s, high: clamp(d * 0.13, 1.8, 4.6), paid: false, yaw0: h.yaw }); if (scared) { this.croak(h); this.game.audio.rustle(0.16 * smooth(25, 4, flat(this.cat.pos, h.pos)));
      // Caught with its breakfast in its bill, it lets go of it
      if (h.catch > 0) this.#drop(h); } this.#take(h, false);
  }
  /** The small fish in the bill of a bird that has just caught it. */
  #take(h, on) { h.catch = on ? 7 : 0; if (on && !this.fish) { const g = this.small.group; if (g.parent !== h.bones.head) { h.bones.head.add(g); } g.visible = true; g.position.set(-0.010, -0.012, 0.114); g.rotation.set(0, Math.PI / 2, 0); g.scale.setScalar(0.85 / h.size); this.holder = h; } else if (!on && this.holder === h) { this.holder = null; if (!this.fish) this.small.group.visible = false; } }
  #drop(h) {
    if (this.holder !== h) return; const g = this.small.group, near = EDGES.flatMap((e) => e.parts).map(([a, b, c, d]) => { const l2 = (c - a) ** 2 + (d - b) ** 2, t = clamp(((h.pos.x - a) * (c - a) + (h.pos.z - b) * (d - b)) / l2, 0.04, 0.96); return { x: lerp(a, c, t), z: lerp(b, d, t) }; }).sort((a, b) => Math.hypot(a.x - h.pos.x, a.z - h.pos.z) - Math.hypot(b.x - h.pos.x, b.z - h.pos.z))[0];
    this.level.scene.add(g); g.scale.setScalar(1.1); h.bones.head.getWorldPosition(tmp); this.fish = { from: tmp.clone(), pos: new V(near.x, this.#floor(near.x, near.z) + 0.025, near.z), t: 24, u: 0, yaw: rnd(0, TAU) }; this.holder = null;
  }
  #bill(h, out) { return h.bones.head.localToWorld(out.set(0, -0.004, 0.155)); }
  update(dt) {
    const p = this.cat, L = this.level, A = this.game.audio; if (p.pos.z < 8) { if ((this.skip = (this.skip || 0) + 1) % 3) return; dt *= 3; } const T = L.time, busy = this.fish;
    // Creeping down off a wall is still creeping, although her feet leave the ground for a moment
    this.hush = p.stalking ? 0.7 : p.lunging ? 0 : Math.max(0, (this.hush || 0) - dt);
    for (const h of this.list) {
      const B = h.B, d = flat(h.pos, p.pos), far = d > 70, to = wrapAngle(Math.atan2(p.pos.x - h.pos.x, p.pos.z - h.pos.z) - h.yaw); h.t -= h.state === 'fly' ? -dt : dt; if (h.catch > 0 && (h.catch -= dt) <= 0) this.#take(h, false);
      if (h.state === 'fly') {
        const u = clamp((h.t - 0.25) / h.T), k = smooth(0, 1, u), x = lerp(h.from.x, h.to.x, k), z = lerp(h.from.z, h.to.z, k), dx = h.to.x - h.from.x, dz = h.to.z - h.from.z, aim = Math.atan2(dx, dz); h.yaw = dampAngle(h.yaw, aim, 5, dt); const y = lerp(h.from.y, h.to.y, k) + h.high * Math.sin(Math.min(1, u) * Math.PI) ** 0.75; h.pos.set(x, y, z); const air = smooth(0, 0.08, u) * smooth(1, 0.90, u); h.group.position.copy(h.pos); h.group.rotation.set(0, h.yaw, wrapAngle(aim - h.yaw) * -0.35, 'YXZ');
        if (!far) h.pose(dt, { v: 0, neck: u < 0.08 || u > 0.9 ? 'tall' : 'fly', wings: u > 0 && u < 0.99 ? 1 : 0, beat: u > 0 && u < 0.93 ? 1 : 0, raise: 0.5, fly: air }); if (u >= 1) { Object.assign(h, { state: 'fish', act: 'wait', t: rnd(2, 4), v: 0, stay: h.spot.wall ? rnd(12, 26) : rnd(45, 100) }); h.pos.copy(h.to); if (!h.spot.wall) L.salina?.drop(h.pos.x, h.pos.z, 1.2); } continue;
      }
      // How she comes decides what it does. Creeping: it goes on fishing. Walking: it takes a few steps away. Running, or splashing about: off
      const quiet = p.stalking || this.hush > 0 || p.speed < 0.3, dy = Math.abs(p.pos.y - h.pos.y) < 1.6, ride = p.host && !p.host.free, seen = d < 22 && !ride, off = !ride && dy && ((p.speed > 5.5 && d < B.shy * 1.7) || (!quiet && L.soak.heavy > 0 && d < B.shy * 1.1) || (p.lunging && d < 3.4) || (!quiet && d < B.shy * 0.45) || (p.stalking && p.speed > 0.2 && d < 0.75));
      if (off) { this.#fly(h, true); continue; } if (h.paid ? (h.leave -= dt) < 0 : (h.stay = (h.stay ?? rnd(20, 60)) - dt) < 0 && d > 6 && !(h.catch > 0)) { this.#fly(h, false); continue; }
      if (d < 1.9 && quiet && dy && !h.paid && p.grounded && !p.host && (h.close = (h.close || 0) + dt) > 0.35) { h.paid = true; h.leave = 2.6; this.earn(5, B.name, tmp.copy(h.pos).setY(h.pos.y + 0.8 * h.size)); p.happy = 2; h.act = 'watch'; h.t = 2; } if (d > 2) h.close = 0;
      let v = 0, aim = h.yaw, neck = 'rest', quick = 5, stir = 0, open = 0, raise = 0, look = 0; const kind = B.kind;
      if (seen && !quiet && d < B.shy && h.act !== 'watch') { h.act = 'step'; h.t = 1.4; h.side = Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z); }
      if (h.act === 'watch' || h.act === 'step') { neck = 'tall'; look = clamp(to, -1.2, 1.2); if (h.act === 'step') { aim = h.side; v = 0.55; } if (h.t < 0) { h.act = 'wait'; h.t = rnd(1, 2); } }
      else if (kind === 'reddish') {
        // Runs, turns on the spot, throws its wings up for shade, stabs
        if (h.act === 'wait') { neck = 'peer'; if (h.t < 0) { h.act = 'dance'; h.t = rnd(5, 8); h.turn = 0; } } else if (h.act === 'dance') { h.turn -= dt; if (h.turn < 0) { h.turn = rnd(0.35, 1.1); const [cx, cz] = [h.spot.x, h.spot.z], out = Math.hypot(h.pos.x - cx, h.pos.z - cz) > 2.6; h.run = Math.random() < 0.3 ? 0 : rnd(1.6, 2.7); h.aim = out ? Math.atan2(cx - h.pos.x, cz - h.pos.z) + rnd(-0.6, 0.6) : h.yaw + rnd(-2.4, 2.4); h.up = Math.random() < 0.65; } v = h.run || 0; aim = h.aim; open = h.up ? 1 : 0; raise = h.up ? (v ? 0.55 : 0.85) : 0; neck = 'peer'; if (h.t < 0) { h.act = 'strike'; h.t = 0.55; h.hit = false; } }
        else if (h.act === 'strike') { neck = h.t > 0.28 ? 'strike' : 'peer'; quick = 22; open = 1; raise = 0.8; }
      } else if (kind === 'snowy') { if (h.act === 'wait') { neck = 'peer'; if (h.t < 0) { h.act = 'stir'; h.t = rnd(2, 3.6); } } else if (h.act === 'stir') { neck = 'peer'; stir = 1; if (h.t < 0) { h.act = 'strike'; h.t = 0.5; h.hit = false; } } else if (h.act === 'walk') { neck = 'peer'; v = 0.5; aim = h.aim; if (h.t < 0) { h.act = 'wait'; h.t = rnd(0.5, 1.4); } } }
      else { const slow = kind === 'blue' ? 1.7 : 1; if (h.act === 'wait') { neck = kind === 'blue' ? 'hunch' : Math.sin(T * 0.13 + h.i * 2) > 0.2 ? 'tall' : 'rest'; if (h.t < 0) { h.act = 'aim'; h.t = rnd(2.5, 4.5) * slow; } } else if (h.act === 'aim') { neck = 'peer'; quick = 1.6; if (h.t < 0) { h.act = 'strike'; h.t = 0.5; h.hit = false; } } else if (h.act === 'walk') { neck = 'tall'; v = 0.32; aim = h.aim; if (h.t < 0) { h.act = 'wait'; h.t = rnd(3, 7) * slow; } } }
      if (h.act === 'strike') { if (h.spot.wall && kind !== 'reddish') { h.act = 'walk'; h.t = 1; h.aim = h.yaw; } else { neck = h.t > 0.26 ? 'strike' : 'peer'; quick = 20; if (!h.hit && h.t < 0.34) { h.hit = true; if (d < 40) { this.#bill(h, tmp); tmp.y = SEA + POND; L.salina?.drop(tmp.x, tmp.z, 1.6); this.game.particles.splash(tmp, 5); if (d < 18) A.hiss({ f0: 1600, f1: 3000, t: 0.08, g: 0.05 * smooth(18, 3, d), q: 0.8 }); } if (!busy && !this.holder && Math.random() < (kind === 'snowy' ? 0.75 : 0.45)) this.#take(h, true); } if (h.t < 0) { h.act = h.catch > 0 || kind === 'reddish' ? 'wait' : 'walk'; h.t = h.catch > 0 ? rnd(3, 5) : rnd(0.8, 1.8); h.aim = Math.hypot(h.pos.x - h.spot.x, h.pos.z - h.spot.z) > 0.9 ? Math.atan2(h.spot.x - h.pos.x, h.spot.z - h.pos.z) : h.yaw + rnd(-1.3, 1.3); } } }
      if (h.catch > 0) { neck = 'tall'; quick = 4; } if (seen && d < 9 && !look && h.act !== 'strike' && h.act !== 'aim') look = clamp(to, -1.1, 1.1) * smooth(9, 5, d); if (p.host || far) look = 0;
      // Steps stay in the water, or on the wall
      h.v = damp(h.v, v, 6, dt); if (v > 0.02) { h.yaw = dampAngle(h.yaw, aim, kind === 'reddish' ? 7 : 3, dt); const x = h.pos.x + Math.sin(h.yaw) * h.v * dt, z = h.pos.z + Math.cos(h.yaw) * h.v * dt, g = this.#floor(x, z), ok = h.spot.wall ? g > SEA + WALL - 0.25 && g < SEA + WALL + 0.2 : g < SEA + POND - 0.05 && salinaAt(x, z) > 0.5; const nose = h.spot.wall ? ok : ok && this.#floor(x + Math.sin(h.yaw) * 0.3, z + Math.cos(h.yaw) * 0.3) < SEA + POND; if (nose) { h.pos.x = x; h.pos.z = z; } else { h.v = 0; h.aim = h.side = h.yaw + 2.2 + rnd(-0.5, 0.5); } if (!h.spot.wall && !far && Math.random() < dt * h.v * 5) { L.salina?.drop(h.pos.x, h.pos.z, 0.5 + h.v * 0.3); if (h.v > 1.2) this.game.particles.splash(tmp.copy(h.pos).setY(SEA + POND), 2); } }
      if (stir && Math.random() < dt * 3) L.salina?.drop(h.pos.x + Math.sin(h.yaw) * 0.1, h.pos.z + Math.cos(h.yaw) * 0.1, 0.8);
      h.pos.y = damp(h.pos.y, this.#floor(h.pos.x, h.pos.z), 14, dt); h.group.position.copy(h.pos); h.group.rotation.set(0, h.yaw, 0); if (!far) h.pose(dt, { v: h.v, neck, quick, stir, yaw: look, wings: open, raise });
    }
    const f = this.fish; if (f) { const g = this.small.group; f.u = Math.min(1, f.u + dt * 2.4); g.position.lerpVectors(f.from, f.pos, f.u); g.position.y += Math.sin(f.u * Math.PI) * 0.25; if (f.u >= 1) f.t -= dt; const flop = f.u >= 1 ? Math.max(0, Math.sin(T * 21)) * Math.max(0, Math.sin(T * 2.3)) : 0; g.position.y += flop * 0.05; g.rotation.set(0, f.yaw + flop * 0.8, Math.PI / 2 - flop, 'YXZ'); this.small.bones.tail.rotation.y = flop * 0.9; if (f.t < 5 && f.off === undefined) f.off = 0; /* nobody has helped it, so it gets there by itself */
      if (f.off !== undefined && (f.off += dt) > 0) { const u = f.off / 0.5, dx = f.from.x - f.pos.x, dz = f.from.z - f.pos.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1.1, l) / l; g.position.set(f.pos.x + dx * k * u, lerp(f.pos.y, SEA + POND, u) + 1.6 * u * (1 - u), f.pos.z + dz * k * u); g.rotation.set(u * 5, Math.atan2(dx, dz), 0, 'YXZ'); this.small.bones.tail.rotation.y = Math.sin(T * 40) * 0.8; if (u >= 1) { L.salina?.drop(g.position.x, g.position.z, 1.4); this.game.particles.splash(tmp.copy(g.position).setY(SEA + POND), 10); A.hiss({ f0: 1300, f1: 3200, t: 0.10, g: 0.10 * smooth(18, 2, flat(p.pos, f.pos)), q: 0.7 }); f.t = -1; } }
      if (f.t < 0) { this.fish = null; g.visible = false; } }
  }
}
