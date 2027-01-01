import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU } from '../../core/util.js';
import { patch, shared, GLSL_BUMP } from '../../world/materials.js';
import { Anemone, chiton, conchGeo, makeFishlet, makeHermit, starfish } from '../../entities/shore.js';
import { skin } from '../../entities/animals.js';
import { Toy } from '../toy.js';
import { PLACES, POOLS, RUN, SEA, clear, edgeAt, outAt, profile, sandy } from './layout.js';
import { coastAt, seaward } from './island.js';
import { BIG, isBig } from './sea.js';
import { sandMaterial } from './ground.js';
import { photo } from '../../photo/state.js';
import { paint } from './nature.js';

// Things to play with that hold still, more or less: sea glass between the waves, humps in the sand, rock pools, the hammock. And the buoy, which only rings.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random();
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Sand flying about. */
export const spray = (P, pos, n, power = 1, dir = null, wet = 0) => P.burst(n, pos, () => { const a = dir === null ? rnd(0, TAU) : dir + rnd(-0.5, 0.5), v = rnd(0.5, 2.4) * power, k = rnd(0.8, 1.15) * (1 - wet * 0.3); return { vx: Math.sin(a) * v, vy: rnd(0.8, 2.8) * power, vz: Math.cos(a) * v, g: -9, drag: 0.8, life: rnd(0.4, 0.8), size: rnd(0.025, 0.07), r: 0.80 * k, gr: 0.74 * k, b: 0.62 * k, a: 0.95 }; });

/** Sea glass: colour, points, how often near the top of the run and how often down where the next wave breaks. Blue and red come by patience, see `draw`. */
export const GLASS = [
  { id: 'white', name: 'White', hex: 0xbfd6cd, pts: 1, up: 40, low: 26 }, { id: 'brown', name: 'Brown', hex: 0x7a4316, pts: 1, up: 28, low: 20 }, { id: 'green', name: 'Green', hex: 0x2f7d49, pts: 1, up: 28, low: 20 },
  { id: 'aqua', name: 'Aqua', hex: 0x62b3ae, pts: 1, up: 4, low: 24 }, { id: 'blue', name: 'Blue', hex: 0x1c3fa6, pts: 2, from: 0.02, step: 0.022 }, { id: 'red', name: 'Red', hex: 0xa81c20, pts: 3, from: 0.006, step: 0.009 },
];
/** How far above the tide the biggest wave does not reach any more. */
export const DRY = RUN * BIG + 0.05;
/** The beach below the school, see sites.js. Nowhere else does the sea leave as much glass. 1 in the middle of it, 0 elsewhere. */
export const schoolBeach = (x, z) => (z < 0 && x > -790 && x < -520 ? Math.exp(-(((x + 655) / 58) ** 2)) : 0);
/** Glass that has been lying on the sand for a while: the side of a square of beach, how far off a square is filled, and how far off a piece is there to be seen. */
const CELL = 20, FILL = 56, SHOW = 38;

/**
 * Every wave leaves a few pieces of glass in the wet sand, the best ones furthest down, and one of the next waves takes them away again.
 * She only has to run over a piece and it is hers. What costs something is standing too far down when the water comes.
 */
export class SeaGlass extends Toy {
  constructor(level) {
    super(level, 'glass'); this.list = []; this.cells = new Map(); this.lying = []; this.look = 0; this.got = {}; this.kept = []; this.dry = { blue: 0, red: 0 };
    // Frosted by the sand: a pale, matt skin with fine pits, and light that gets through where the piece is thin
    const mat = (hex) => patch(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78, envMapIntensity: 0.8 }), { key: 'seaglass', uniforms: { uNoise: shared.uNoise }, vertHead: 'varying vec3 vG;', vert: { begin_vertex: 'vG = position;' }, fragHead: 'varying vec3 vG; uniform sampler2D uNoise; float gThin;',
      frag: { color_fragment: 'vec4 gn = texture2D(uNoise, vG.xz*.33 + vG.y*.21), gf = texture2D(uNoise, vG.xz*1.7 + vG.y); gThin = smoothstep(.35, 1.05, length(vG.xz)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.84,.83), .12 + .10*smoothstep(.2,.8,gn.g) + .05*gf.b); diffuseColor.rgb *= .92 + .14*gn.r;', emissivemap_fragment: 'totalEmissiveRadiance += diffuseColor.rgb*(.10 + .45*gThin);' } });
    // Bits of bottles: flat, three to five corners, a little bent, every edge worn round
    this.shapes = [[3, 1.12, 0.80, 0.30], [4, 1.05, 0.74, 0.34], [5, 0.98, 0.86, 0.27], [4, 0.82, 0.96, 0.38], [3, 0.90, 1.06, 0.32]].map(([n, a, c, h], k) => { const g = new THREE.IcosahedronGeometry(1, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, z), w = Math.atan2(z, x) + k * 1.3 + 0.35 * Math.sin(Math.atan2(z, x) + k * 2), s = TAU / n, m = ((w % s) + s) % s - s / 2, r = lerp(1, Math.cos(s / 2) / Math.cos(m) * 1.18, 0.42), e = l ** 0.55 / Math.max(l, 1e-4); p.setXYZ(i, x * e * r * a, Math.sign(y) * Math.abs(y) ** 0.62 * h + 0.10 * (x * x - 0.4) + 0.05 * (noise2(x * 2 + k * 7 + 9, z * 2 + 9) - 0.5), z * e * r * c); } g.computeVertexNormals(); return g; });
    for (const g of GLASS) { g.mat = mat(g.hex); this.got[g.id] = 0; }
    // The flat stone where she keeps them, a row for every colour
    const { x, z } = PLACES.stone, y = level.terrain.heightAt(x, z), s = new THREE.BoxGeometry(1.34, 0.30, 0.86, 26, 5, 18), p = s.attributes.position; for (let i = 0; i < p.count; i++) { let X = p.getX(i) / 0.67, Z = p.getZ(i) / 0.43; const Y = p.getY(i) / 0.15, m = Math.max(Math.abs(X), Math.abs(Z)), l = Math.hypot(X, Z) || 1, k = lerp(1, m / l, 0.62) * (0.90 + 0.16 * noise2(X * 2 + 5, Z * 2 + 5)) * (1 + 0.08 * smooth(0.6, -1, Y)); X *= k; Z *= k; p.setXYZ(i, X * 0.67, Y * 0.15 + (Y > 0.9 ? (noise2(X * 5, Z * 5) - 0.5) * 0.016 - smooth(0.80, 1, m) * 0.035 : 0), Z * 0.43); } s.computeVertexNormals();
    const slab = new THREE.Mesh(s, level.stone); slab.position.set(x, y + 0.07, z); slab.rotation.y = this.yaw = 0.35; slab.castShadow = slab.receiveShadow = true; level.scene.add(slab); level.physics.addBox({ x, z, hx: 0.6, hz: 0.38, yaw: this.yaw, top: y + 0.21, bottom: y - 0.3, tag: 'nocam' }).foot = 'hard'; this.stone = new V(x, y + 0.217, z);
  }
  /** Can the sea put something down here? Only on open sand: no rocks, no dock, no walls. */
  ok(x, z, h) { return Math.abs(this.level.terrain.heightAt(x, z) - SEA - h) < 0.2 && sandy(x, z) && POOLS.every(([a, b, r]) => Math.hypot(a - x, b - z) > r * 1.9) && !this.level.rocks?.some((r) => Math.hypot(r.x - x, r.z - z) < r.s * 1.5) && this.level.physics.ground(x, z, 1e4).col === null; }
  /** One piece on the sand, ready to be seen. */
  #piece(g, x, y, z, s) { const m = new THREE.Mesh(this.shapes[Math.floor(rnd(0, 5))], g.mat); m.scale.setScalar(s); m.position.set(x, y + s * 0.18, z); m.rotation.set(rnd(-0.3, 0.3), rnd(0, TAU), rnd(-0.3, 0.3)); m.castShadow = m.receiveShadow = true; return m; }
  /** A square of beach: the glass older tides have left on it, a piece here and there, close together below the school. It stays where it is until she takes it. */
  #strew(i, j) {
    const out = [], x0 = i * CELL, z0 = j * CELL, k = schoolBeach(x0 + CELL / 2, z0 + CELL / 2), want = CELL * CELL * (0.0075 * (0.4 + 1.2 * Math.random()) + 0.05 * k), n = Math.floor(want + Math.random());
    for (let c = 0; c < n; c++) {
      const x = x0 + Math.random() * CELL, z = z0 + Math.random() * CELL, u = outAt(x, z); if (u < -6 || u > 27 || Math.random() < (u > 7 ? 0.8 : u > 1 ? 0.45 : 0)) continue; const h = profile(u); if (!this.ok(x, z, h) || out.some((q) => flat(q.pos, { x, z }) < 1.1)) continue;
      let r = Math.random(); const g = r < 0.004 + 0.012 * k ? GLASS[5] : r < 0.018 + 0.05 * k ? GLASS[4] : null; r = Math.random(); const y = this.level.terrain.heightAt(x, z);
      out.push({ g: g || GLASS[r < 0.36 ? 0 : r < 0.62 ? 1 : r < 0.87 ? 2 : 3], s: rnd(0.062, 0.084), low: 0, h: y - SEA, pos: new V(x, y + 0.05, z), glint: rnd(0, 1.5), lies: true });
    }
    return out;
  }
  /** Fills the squares round the cat, and forgets those far behind her: by the time she is back there the sea has brought more. */
  #beach(p) {
    const T = this.level.time, a = Math.floor((p.pos.x - FILL) / CELL), b = Math.floor((p.pos.x + FILL) / CELL), c = Math.floor((p.pos.z - FILL) / CELL), d = Math.floor((p.pos.z + FILL) / CELL); if (Math.abs(outAt(p.pos.x, p.pos.z)) < 100) for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = i + ',' + j; let q = this.cells.get(k); if (!q) { const u = outAt((i + 0.5) * CELL, (j + 0.5) * CELL); this.cells.set(k, (q = { list: u > -20 && u < 44 ? this.#strew(i, j) : [], x: (i + 0.5) * CELL, z: (j + 0.5) * CELL })); } q.t = T; }
    this.lying.length = 0; for (const [k, q] of this.cells) { const far = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (far > 160 && T - q.t > 240) { this.cells.delete(k); continue; } if (far > SHOW + CELL && !q.on) continue; q.on = false; for (const o of q.list) { const near = flat(o.pos, p.pos) < SHOW; if (near) { o.m ||= this.#piece(o.g, o.pos.x, o.pos.y - 0.05, o.pos.z, o.s); if (!o.m.parent) this.level.scene.add(o.m); q.on = true; this.lying.push(o); } else if (o.m?.parent) o.m.removeFromParent(); } }
  }
  /** What the sea has brought this time. `low`: 0 at the top of the run, 1 at the lowest edge. */
  draw(low, luck = Math.random) {
    if (low > 0.45) for (const g of [GLASS[5], GLASS[4]]) { if (this.list.some((q) => q.g === g)) continue; if (luck() < g.from + g.step * this.dry[g.id]) return g; }
    const W = low > 0.45 ? 'low' : 'up'; let r = luck() * GLASS.reduce((s, g) => s + (g[W] || 0), 0); for (const g of GLASS) if ((r -= g[W] || 0) < 0) return g; return GLASS[0];
  }
  #wave(b) {
    const T = this.level.tide, p = this.cat, more = schoolBeach(p.pos.x, p.pos.z), n = 4 + Math.floor(Math.random() * 2 + more * 2.5) + (isBig(b.k) ? 2 : 0); for (let i = 0; i < n && this.list.length < 18 + more * 8; i++) for (let k = 0; k < 14; k++) {
      const want = i ? Math.random() : 0.9, h = lerp(T.y + RUN * b.size * 0.8, T.y - 0.02, want), [x, z] = coastAt(p.pos.x + rnd(-12, 12), p.pos.z + rnd(-12, 12), edgeAt(h)); if (!this.ok(x, z, h) || this.list.some((q) => flat(q.pos, { x, z }) < 1.3)) continue;
      const g = this.draw(want), y = this.level.terrain.heightAt(x, z), s = rnd(0.062, 0.080), m = this.#piece(g, x, y, z, s); this.level.scene.add(m); this.list.push({ g, m, s, sea: seaward(x, z), low: want, h: y - SEA, pos: new V(x, y + 0.05, z), k: T.beat(x).k + (T.beat(x).g > 0.9 ? 1 : 0), t: 0, stay: Math.random() < 0.5 ? 2 : 1, glint: rnd(0, 0.5) }); break;
    }
  }
  #off(q) { this.level.scene.remove(q.m); if (!q.lies) return void this.list.splice(this.list.indexOf(q), 1); const l = this.cells.get(Math.floor(q.pos.x / CELL) + ',' + Math.floor(q.pos.z / CELL))?.list; l?.splice(l.indexOf(q), 1); this.lying.splice(this.lying.indexOf(q), 1); }
  /** How deep the water stands over a piece at this moment. */
  #under(q) { return this.level.tide.surf(q.pos.x, q.pos.z, q.h) - q.h; }
  markers() { const T = this.level.tide, l = [...this.list, ...this.lying].filter((q) => flat(q.pos, this.cat.pos) < 40 && !(q.lies && this.#under(q) > 0.12)).sort((a, b) => flat(a.pos, this.cat.pos) - flat(b.pos, this.cat.pos)).slice(0, 9).map((q) => ({ pos: q.pos, label: 'Something shiny' })); if (l.length) return l; const [x, z] = coastAt(this.cat.pos.x, this.cat.pos.z, T.edge); return [{ pos: new V(x, SEA + T.y + 0.3, z), label: 'The edge of the waves' }]; }
  target(p) { let best = null, bd = 2.1; for (const l of [this.list, this.lying]) for (const q of l) { if (q.gone) continue; const d = flat(p.pos, q.pos); if (d < bd && Math.abs(p.pos.y - q.pos.y) < 0.7) { bd = d; best = q; } } return best && { pos: best.pos, label: `Pick up the ${best.g.name.toLowerCase()} glass`, range: 2.1, weight: -0.4, pounce: true }; }
  /** Where on the stone the n-th piece of a colour lies. */
  slot(k, n) { const lx = -0.43 + k * 0.172, lz = -0.25 + (n % 7) * 0.083, up = Math.floor(n / 7), c = Math.cos(this.yaw), s = Math.sin(this.yaw), j = (n * 0.37 + k * 0.21) % 1; const X = lx + (j - 0.5) * 0.03 + up * 0.03, Z = lz + up * 0.035; return new V(this.stone.x + X * c + Z * s, this.stone.y + 0.016 + up * 0.036, this.stone.z - X * s + Z * c); }
  /** Hers, from this moment on. */
  take(q, p) {
    if (q.gone) return; const g = q.g, G = this.game, A = G.audio, a = this.activity; this.#off(q); this.got[g.id]++; this.#lay(); if (!p.model.held) { q.m.scale.setScalar(Math.min(q.s, 0.058) * 0.92); p.model.bones.head.add(q.m); q.m.position.set(0, -0.016, 0.132); q.m.rotation.set(0.2, 0, 0); this.mouth = { q, t: 0.5 }; } else this.#lay(q);
    A.tone({ f: 2100, f1: 2500, t: 0.09, g: 0.05, type: 'triangle', wet: 1 }); A.tone({ f: 3150, t: 0.12, g: 0.03, delay: 0.05, wet: 1 }); A.drip(1.2); G.particles.splash(tmp.copy(q.pos), 5); G.particles.sparkle(tmp.copy(q.pos).setY(q.pos.y + 0.15), 12, [1.6, 2.0, 2.2], 0.6);
    if (q.low > 0.45) for (const id of ['blue', 'red']) this.dry[id] = g.id === id ? 0 : this.dry[id] + 1; if (this.level.mosaic?.add(g.id) && a.got >= a.cap) a.told = true; this.earn(g.pts, `${g.name} sea glass${g.id === 'red' ? '. Hardly anybody finds that' : ''}`, tmp.setY(tmp.y + 0.2)); p.happy = 2; if (g.pts > 1) A.trill();
    if (!this.shown) { this.shown = true; this.level.later(1.4, () => G.hud.hint('It goes on the flat stone by the beach', 4)); }
    if (GLASS.every((o) => this.got[o.id])) this.level.later(0.8, () => G.award?.('glass'));
    if (g.id === 'blue' && !this.sent && !G.pockets?.has('glass')) this.sent = true, this.level.later(0.7, () => G.found({ icon: 'glass', title: 'Blue sea glass!', text: 'A piece of an old bottle that the sea has rubbed smooth. This one goes home with you.', then: () => G.keep('glass') }));
  }
  /** Onto the stone with a piece, or with the one that is still in her mouth. */
  #lay(q = this.mouth?.q) { if (!q) return; if (q === this.mouth?.q) this.mouth = null; q.m.removeFromParent(); const k = GLASS.indexOf(q.g), n = this.kept.filter((o) => o.g === q.g).length; if (n > 20) return; q.m.position.copy(this.slot(k, n)); q.m.scale.setScalar(Math.min(q.s, 0.056) * 0.86); q.m.rotation.set(0, n * 1.9 + k, 0); this.level.scene.add(q.m); this.kept.push(q); }
  /** Somebody has come and taken the glass from the stone. See mosaic.js. */
  clear() { this.#lay(); for (const q of this.kept) q.m.removeFromParent(); this.kept = []; }
  update(dt) {
    const L = this.level, p = this.cat, T = L.tide, b = T.beat(p.pos.x), off = T.edge - outAt(p.pos.x, p.pos.z); if (this.mouth && ((this.mouth.t -= dt) < 0 || p.model.held)) this.#lay();
    // At the top of its run a wave lets go of what it carries
    if (this.k !== b.k) { this.k = b.k; this.laid = false; this.warned = false; } if (!this.laid && b.g > 0.28) { this.laid = true; if (b.g < 0.6 && this.game.state === 'play' && off > -8 && off < 42 && !L.sheltered(p.pos.x, p.pos.z)) this.#wave(b); }
    // A big one growls before it comes
    if (!this.warned && b.g > 0.55 && isBig(b.k + 1) && off < 30) { this.warned = true; this.game.audio.hiss({ f0: 130, f1: 240, t: 2.6, g: 0.16 * smooth(30, 5, off), q: 0.7, type: 'lowpass' }); }
    if ((this.look -= dt) < 0) { this.look = 0.4; this.#beach(p); }
    for (const q of [...this.lying]) { const d = flat(q.pos, p.pos); if ((q.glint -= dt) < 0) { q.glint = rnd(0.9, 2.2); if (d < 30 && this.#under(q) < 0.04) this.#glint(q, d); } if (d < 1.2 && this.#mine(q, d, p)) this.take(q, p); }
    for (const q of [...this.list]) {
      q.t += dt; const w = this.#under(q), bq = T.beat(q.pos.x), d = flat(q.pos, p.pos); if (q.gone) { q.gone += dt; q.m.position.x += q.sea[0] * dt * 1.5; q.m.position.z += q.sea[1] * dt * 1.5; q.m.scale.setScalar(q.s * Math.max(0.01, 1 - q.gone * 2.2)); if (q.gone > 0.42) this.#off(q); continue; }
      // One of the next two waves takes it, or, if the tide has left it behind, the dry sand hides it
      if (bq.k > q.k && w > 0.055) { q.k = bq.k; q.stay--; } if (!q.stay || (q.h > T.y + DRY && q.t > 9) || q.t > 40 || d > 60) { q.gone = 0.001; continue; }
      if ((q.glint -= dt) < 0) { q.glint = rnd(0.45, 1.0); if (d < 28 && w < 0.04) this.#glint(q, d); }
      if (this.#mine(q, d, p)) this.take(q, p);
    }
  }
  #glint(q, d) { this.game.particles.emit({ x: q.pos.x, y: q.pos.y + 0.045, z: q.pos.z, life: 0.5, size: 0.13 + Math.min(d, 16) * 0.010, r: 2.0, gr: 2.1, b: 2.1, a: 1, shape: 2, spin: 1.5 }); }
  /** Is she running over it? */
  #mine(q, d, p) { return !p.host && this.game.state === 'play' && Math.abs(p.pos.y - q.pos.y) < 0.6 && Math.min(d, flat(p.front(tmp, 0.25), q.pos)) < 0.5; }
}

const HALF = Math.PI / 2, ball = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h), at = (g, x, y, z) => g.translate(x, y, z);
/** A sea bean: a hard brown heart from a vine in the rain forest that has drifted here over the sea. */
const bean = () => { const g = new THREE.SphereGeometry(0.058, 30, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), n = 1 - 0.34 * Math.exp(-((Math.abs(a) - Math.PI) ** 2) * 9) * 0.8; p.setXYZ(i, p.getX(i) * n * 1.08, p.getY(i) * 0.48, p.getZ(i) * n); } g.computeVertexNormals(); return paint(g, 0x4a1c0c, (i) => 0.85 + 0.3 * noise2(i * 0.3, i * 0.11)); };
/** The neck of an old bottle with its stopper, frosted by the sea. */
const neck = () => paint(mergeGeometries([new THREE.LatheGeometry([[0.0, -0.075], [0.040, -0.070], [0.046, -0.050], [0.026, -0.015], [0.020, 0.030], [0.028, 0.034], [0.029, 0.046], [0.020, 0.050], [0.014, 0.052], [0.016, 0.062], [0.030, 0.072], [0.030, 0.082], [0.0, 0.092]].map((q) => new THREE.Vector2(...q)), 28)]).rotateX(HALF), 0x5fae9c, (i) => 0.9 + 0.2 * noise2(i * 0.2, 4));
/** What lies in the sand. `keep`: the first one of these goes with her, see core/pockets.js. */
const FINDS = [
  { name: 'A queen conch shell', keep: 'conch', r: 0.075, mat: 1, make: () => [conchGeo(6, { size: 0.24 })] },
  { name: 'A sea bean that has come a long way', keep: 'bean', r: 0.045, make: () => [bean()] },
  { name: 'The neck of an old bottle', keep: 'neck', r: 0.040, make: () => [neck()] },
  { name: 'Somebody lives in this one', r: 0.03, crab: 1, make: () => null },
  { name: 'A clam, and it squirts!', r: 0.05, squirt: 1, make: () => [1, -1].map((s) => { const g = new THREE.SphereGeometry(0.07, 24, 10, 0, TAU, 0, HALF).scale(1.15, 0.55 * s, 0.9); if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); } return paint(at(g, 0, s * 0.004, 0), 0xe2d9c6, (i, q) => 0.65 + 0.5 * Math.abs(Math.sin(Math.hypot(q.getX(i), q.getZ(i) + 0.03) * 85))); }) },
  { name: 'A sand dollar, all in one piece', keep: 'dollar', r: 0.02, make: () => { const g = new THREE.CylinderGeometry(0.056, 0.060, 0.013, 40, 2), p = g.attributes.position; return [paint(g, 0xd9cdb6, (i) => { const a = Math.atan2(p.getX(i), p.getZ(i)), d = Math.hypot(p.getX(i), p.getZ(i)); return p.getY(i) > 0 && d < 0.05 ? 1 - 0.35 * Math.max(0, Math.cos(a * 5)) ** 6 : 0.95; })]; } },
];

/** Small humps in the sand with something sticking out of them. Dig, and it is yours, for as long as a cat owns anything. */
export class Dig extends Toy {
  exit = 'Stop';
  constructor(level) {
    super(level, 'dig'); this.list = []; this.loose = []; this.bag = []; this.sand = sandMaterial(true); this.mat = skin({ roughness: 0.5 }); this.shell = skin({ roughness: 0.42, side: THREE.DoubleSide }); this.parts = FINDS.map((f) => { const l = f.make(); return l && (l.length > 1 ? mergeGeometries(l) : l[0]); }); this.t = 0; this.next = 25;
    for (let i = 0; i < 3; i++) this.#random(1.4, 2.45, () => true, PLACES.spawn); level.tide.when('low', () => { for (let i = 0; i < 4; i++) this.#flats(); this.bar = 2; });
  }
  /** The next thing out of the bag: each one comes once before anything comes twice. */
  #draw() { if (!this.bag.length) { this.bag = FINDS.map((_, i) => i); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } } return this.bag.pop(); }
  put(x, z, low = false) {
    const H = this.level.terrain.heightAt, k = this.#draw(), y = H(x, z), R = 0.36, pos = [], ix = [], seed = x * 3.1 + z; for (let j = 0; j <= 8; j++) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, d = (j / 8) * R * (0.85 + 0.3 * noise2(Math.cos(a) + seed, Math.sin(a))), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; pos.push(X, H(X, Z) - 0.012 + 0.125 * (1 - (j / 8) ** 2) ** 1.5 * (0.85 + 0.3 * noise2(X * 9, Z * 9)), Z); if (j < 8) { const p = j * 24 + i, q = j * 24 + ((i + 1) % 24); ix.push(p, q, p + 24, q, q + 24, p + 24); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.sand); m.castShadow = m.receiveShadow = true; const crab = FINDS[k].crab ? makeHermit() : null, it = crab ? crab.group : new THREE.Mesh(this.parts[k], FINDS[k].mat ? this.shell : this.mat); crab?.pose(0.016, 0); it.castShadow = true; it.position.set(x, y + 0.095, z); it.rotation.set(-0.7, rnd(0, TAU), 0.5, 'YXZ'); this.level.scene.add(m, it); this.list.push({ x, z, y, low, k, m, it, crab, pos: new V(x, y + 0.1, z), t: 0 });
  }
  /** Somewhere on the beach near her, in sand between these two heights. */
  #random(lo, hi, ok, c = this.cat.pos) { if (Math.abs(outAt(c.x, c.z)) > 90) return; for (let i = 0; i < 60; i++) { const x = c.x + rnd(-42, 42), z = c.z + rnd(-42, 42), u = outAt(x, z), h = profile(u); if (u < -14 || h < lo || h > hi || !clear(x, z, 0.8) || !sandy(x, z, 0.8) || this.level.physics.ground(x, z, 1e4).col || this.list.some((q) => flat(q, { x, z }) < 5) || !ok({ x, z })) continue; return this.put(x, z, h < 1.1); } }
  #flats() { this.#random(-0.85, 0.2, (q) => flat(q, this.cat.pos) > 5); }
  #drop(q) { this.level.scene.remove(q.m); q.m.geometry.dispose(); this.list.splice(this.list.indexOf(q), 1); }
  markers() { return this.list.map((q) => ({ pos: q.pos, label: 'Something in the sand' })); }
  target(p) { let best = null, bd = 1.25; for (const q of this.list) { const d = p.pos.distanceTo(q.pos); if (d < bd) { bd = d; best = q; } } return best && p.grounded ? { pos: best.pos, label: 'Dig it up', range: 1.25, act: () => this.start(best, p) } : null; }
  start(q, p) { this.q = q; this.t = 0; this.paws = 0; this.from = p.pos.clone(); const a = Math.atan2(q.x - p.pos.x, q.z - p.pos.z); this.yaw = a; this.to = new V(q.x - Math.sin(a) * 0.36, 0, q.z - Math.cos(a) * 0.36); this.to.y = this.level.terrain.heightAt(this.to.x, this.to.z); p.attach(this); }
  control(dt, p, input) {
    const q = this.q, t = (this.t += dt), u = smooth(0, 0.25, t); p.pos.lerpVectors(this.from, this.to, u); p.yaw = dampAngle(p.yaw, this.yaw, 12, dt); p.pose = 'stalk'; p.hostSpeed = 0; p.grounded = true;
    if (t > 0.25 && (this.paws -= dt) < 0) { this.paws = 0.17; p.model.startSwat(); this.game.audio.hiss({ f0: 1500 + Math.random() * 900, f1: 700, t: 0.12, g: 0.10, q: 0.7 }); spray(this.game.particles, tmp.set(p.pos.x + Math.sin(p.yaw) * 0.1, p.pos.y + 0.06, p.pos.z + Math.cos(p.yaw) * 0.1), 9, 0.9, p.yaw + Math.PI, q.low ? 1 : 0); this.level.prints.dent(q.x + rnd(-0.05, 0.05), q.z + rnd(-0.05, 0.05), 0.17, 0.17, 0, clamp(t / 1.6)); }
    const k = smooth(0.3, 1.6, t); q.m.position.y = -0.10 * k; q.it.rotation.z = 0.5 + Math.sin(t * 40) * 0.12; if (t < 1.65) return !(t > 0.4 && input.hit('jump')); this.#found(q, p); return false;
  }
  #found(q, p) {
    const F = FINDS[q.k], P = this.game.particles, a = this.yaw + rnd(0.7, 1.2) * (Math.random() < 0.5 ? 1 : -1); this.#drop(q); this.loose.push({ m: q.it, F, crab: q.crab, walk: q.crab ? 1.6 : 0, pos: new V(q.x, q.y + 0.12, q.z), v: new V(Math.sin(a) * 1.1, 2.6, Math.cos(a) * 1.1), t: 90, yaw: q.it.rotation.y }); spray(P, tmp.set(q.x, q.y + 0.05, q.z), 14, 1, null, q.low ? 1 : 0); P.sparkle(tmp.setY(q.y + 0.3), 14); this.earn(5, F.name, tmp); p.happy = 2; this.game.audio.trill();
    if (F.keep && !this.game.pockets.has(F.keep)) { this.game.keep(F.keep); this.loose.at(-1).t = 2.6; }
    if (F.squirt) this.level.later(0.55, () => { p.model.noseWorld(tmp2); P.burst(26, tmp.set(q.x, q.y + 0.1, q.z), () => ({ vx: (tmp2.x - tmp.x) * rnd(1.4, 2.2) + rnd(-0.3, 0.3), vy: rnd(2.2, 3.2), vz: (tmp2.z - tmp.z) * rnd(1.4, 2.2) + rnd(-0.3, 0.3), g: -9, life: 0.6, size: rnd(0.02, 0.05), r: 0.85, gr: 0.93, b: 0.97, a: 0.85 })); this.game.audio.hiss({ f0: 2600, f1: 1200, t: 0.35, g: 0.14, q: 0.9 }); p.wet = Math.max(p.wet, 0.8); });
    if (this.loose.length > 7) this.level.scene.remove(this.loose.shift().m);
  }
  update(dt) {
    const L = this.level, p = this.cat, T = L.tide; if ((this.next -= dt) < 0) { this.next = 8; for (const q of [...this.list]) if (flat(q, p.pos) > 120 && p.host !== this) { L.scene.remove(q.it); this.#drop(q); } if (this.bar && T.phase === 'low' && flat(PLACES.bar, p.pos) < 70) for (; this.bar; this.bar--) this.put(PLACES.bar.x + rnd(3, 6) * (this.bar * 2 - 3), PLACES.bar.z + rnd(-2, 2), true); if (T.phase === 'low' && this.list.filter((q) => q.low).length < 3) this.#flats(); if (this.list.filter((q) => !q.low).length < 3) this.#random(1.4, 2.45, (q) => flat(q, p.pos) > 9); }
    // The sea takes back what nobody has dug up
    for (const q of [...this.list]) if (q.low && T.y + RUN * 0.4 > q.y - SEA && !(p.host === this && this.q === q)) { L.scene.remove(q.it); this.#drop(q); }
    for (const o of this.loose) {
      if (o.crab) { this.#stroll(o, dt); continue; } const w = L.tide.surf(o.pos.x, o.pos.z, L.heightAt(o.pos.x, o.pos.z) - SEA) + SEA; if (o.pos.y < w - 0.03) { o.t = Math.min(o.t, 4); o.pos.y = damp(o.pos.y, w, 6, dt); } o.t -= dt; if (o.t < 1) o.m.scale.setScalar(Math.max(0.01, o.t)); if (o.t < 0) { L.scene.remove(o.m); continue; }
      // A paw or a passing cat sends it on its way
      const d = flat(o.pos, p.pos); if (!p.host && p.pos.y < o.pos.y + 0.3 && ((p.swatT > 0 && !o.hit && p.front(tmp).distanceTo(o.pos) < 0.6) || (d < 0.24 && p.speed > 0.6 && o.v.lengthSq() < 0.5))) { const f = p.swatT > 0 ? 3.4 : p.speed * 0.8; o.v.set(Math.sin(p.yaw + rnd(-0.3, 0.3)) * f, p.swatT > 0 ? 2.2 : 0.8, Math.cos(p.yaw + rnd(-0.3, 0.3)) * f); o.hit = p.swatT > 0; } if (p.swatT <= 0) o.hit = false;
      if (o.v.lengthSq() < 1e-4 && !o.air) continue; o.v.y -= 11 * dt; o.pos.addScaledVector(o.v, dt); L.physics.resolve(o.pos, o.F.r, 0.1, 0.06); const g = L.physics.ground(o.pos.x, o.pos.z, o.pos.y + 0.2).y + o.F.r * 0.45; o.air = true; if (o.pos.y <= g) { o.pos.y = g; const s = 5; o.v.x = damp(o.v.x, 0, s, dt); o.v.z = damp(o.v.z, 0, s, dt); if (o.v.y < -0.8) { o.v.y *= -0.35; } else { o.v.y = 0; if (Math.hypot(o.v.x, o.v.z) < 0.05) { o.v.set(0, 0, 0); o.air = false; } } }
      const sp = Math.hypot(o.v.x, o.v.z); o.m.position.copy(o.pos); o.m.rotation.set(damp(o.m.rotation.x, 0, 7, dt), o.m.rotation.y + sp * dt, damp(o.m.rotation.z, 0, 7, dt), 'YXZ');
    }
    if (this.loose.some((o) => o.t < 0)) this.loose = this.loose.filter((o) => o.t >= 0);
  }
  /** The hermit crab lands on its feet, waits until all is quiet, and walks off. A paw close by, and it is only a shell again. */
  #stroll(o, dt) {
    const p = this.cat, L = this.level, g = L.physics.ground(o.pos.x, o.pos.z, o.pos.y + 0.3).y; if (o.pos.y > g + 0.002 || o.v.y > 0) { o.v.y -= 11 * dt; o.pos.addScaledVector(o.v, dt); if (o.pos.y <= g) { o.pos.y = g; o.v.set(0, 0, 0); } } else o.pos.y = g;
    const d = flat(o.pos, p.pos), T = L.tide; if ((d < 0.8 && p.speed > 0.6) || (p.swatT > 0 && d < 1)) o.walk = 1.3; o.walk -= dt; o.t -= dt; const go = o.walk < 0 && o.v.y === 0, v = go ? 0.16 : 0; if (go) { const [sx, sz] = seaward(o.pos.x, o.pos.z), k = outAt(o.pos.x, o.pos.z) > -8 ? 1.6 : 0.6, dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx / l - sx * k, dz / l - sz * k) + Math.sin(o.t * 0.9) * 0.6; o.yaw = dampAngle(o.yaw, a, 2, dt); o.pos.x += Math.sin(o.yaw) * v * dt; o.pos.z += Math.cos(o.yaw) * v * dt; L.physics.resolve(o.pos, 0.06, 0.1, 0.05); }
    o.crab.pose(dt, v); o.m.position.copy(o.pos); if (o.t > 40) o.t = 40; if (SEA + T.y > o.pos.y) o.t = Math.min(o.t, 1); if (o.t < 1) o.m.scale.setScalar(Math.max(0.01, o.t)); o.m.rotation.set(0, o.yaw, 0); if (o.t < 0) L.scene.remove(o.m);
  }
}

/** Water that stayed behind. Clear, still, and full of things that would rather not be touched. */
export class Pools extends Toy {
  constructor(level) {
    super(level, 'pools'); this.cool = 0; this.n = 0; this.gone = 1; const S = level.scene, R = rng(31), H = level.terrain.heightAt;
    this.mat = patch(new THREE.MeshStandardMaterial({ color: 0x2b8f92, transparent: true, opacity: 0.22, roughness: 0.04, envMapIntensity: 1.5, depthWrite: false }), { key: 'pool', uniforms: { uNoise: shared.uNoise, uTime: shared.uTime }, vertHead: 'varying vec3 vW;', vert: { begin_vertex: 'vW = position;' }, fragHead: `varying vec3 vW; uniform sampler2D uNoise; uniform float uTime; ${GLSL_BUMP}`, frag: { normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, (texture2D(uNoise, vW.xz*.9 + uTime*.012).g + texture2D(uNoise, vW.zx*1.7 - uTime*.017).r)*.006);' } });
    this.list = level.pools.map((q, i) => {
      const edge = (a) => { let d = 0.1; while (d < q.r && Math.max(q.floor(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d), H(q.x + Math.cos(a) * d, q.z + Math.sin(a) * d)) < q.y - 0.10) d += 0.04; return d; }, spot = (a, k) => { const d = edge(a) * k, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; return new V(x, Math.max(q.floor(x, z), H(x, z)), z); }, g = new THREE.CircleGeometry(1, 48).rotateX(-HALF), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const a = Math.atan2(P.getZ(k), P.getX(k)), d = k ? edge(a) + 0.13 : 0; P.setXYZ(k, q.x + Math.cos(a) * d, q.y, q.z + Math.sin(a) * d); } const w = new THREE.Mesh(g, this.mat); w.renderOrder = 2; S.add(w); const o = { q, w, edge, fish: [], soft: [], pos: new V(q.x, q.y, q.z) };
      if (i % 2 === 0) for (let k = 0; k < 3; k++) { const f = makeFishlet(0); Object.assign(f, { a: R() * TAU, dir: k === 1 ? -1 : 1, v: 0.5, t: 0, in: 0.42 + k * 0.1, pos: new V() }); f.group.scale.setScalar(0.85 + R() * 0.45); S.add(f.group); o.fish.push(f); }
      // A blenny sits on the bottom and looks at you, until it sits somewhere else
      { const f = makeFishlet(1); Object.assign(f, { blenny: 1, t: 0, u: 1, pos: spot(i * 2 + 0.6, 0.74), yaw: R() * TAU }); f.spots = [0.6, 1.9, 3.3, 4.8].map((a) => spot(a + i * 2, 0.62 + R() * 0.2)); f.from = f.pos.clone(); f.to = f.pos.clone(); f.group.scale.setScalar(1.15); S.add(f.group); o.fish.push(f); }
      for (let k = 0; k < 4; k++) { const a = i * 1.7 + k * 1.55 + 0.5, c = new THREE.Mesh(chiton(), (this.starM ||= skin({ roughness: 0.7 }))), at3 = spot(a, 1.0 + R() * 0.12); c.position.copy(at3).setY(at3.y + 0.002); c.rotation.set(Math.sin(a) * -0.45, R() * TAU, Math.cos(a) * 0.45); c.scale.setScalar(1.1 + R() * 0.6); c.receiveShadow = true; S.add(c); if (k === 0) o.chit = c.position; }
      for (let k = 0; k < (i % 2 ? 3 : 1); k++) { const an = new Anemone((i + k) % 2); an.pos = spot(k * 2.2 + i, 0.86); an.group.position.copy(an.pos); an.group.scale.setScalar(1.25 + R() * 0.5); an.shut = 0; S.add(an.group); o.soft.push(an); }
      for (let k = 0; k < 2; k++) { const st = new THREE.Mesh(starfish((i + k) % 2), (this.starM ||= skin({ roughness: 0.7 }))), at2 = spot(i * 1.3 + 1.2 + k * 3, 1.02); st.position.copy(at2); st.rotation.set(R() * 0.3, R() * TAU, R() * 0.3); st.scale.setScalar(0.8 + R() * 0.5); st.receiveShadow = true; S.add(st); } return o;
    });
  }
  /** True while the sea has let go of the pools. */
  get out() { return this.level.tide.y < -0.62; }
  markers() { return this.out ? this.list.map((o) => ({ pos: o.pos, label: 'Rock pool' })) : []; }
  target(p) {
    if (!this.out) return null; let best = null, bd = 9; for (const o of this.list) { if (flat(p.pos, o.pos) > o.q.r + 1.4 || p.pos.y < o.q.y - 0.12) continue; for (const f of o.fish) if (f.t <= 0) { const d = flat(p.pos, f.pos); if (d < Math.min(1.35, bd)) { bd = d; best = { pos: f.pos, label: f.blenny ? 'Pat the little fish' : 'Dip a paw in', act: () => this.dip(o, f) }; } } for (const s of o.soft) if (!s.shut) { const d = flat(p.pos, s.pos); if (d < Math.min(1.2, bd)) { bd = d; best = { pos: s.pos, label: 'Touch the flower', act: () => this.touch(o, s) }; } } if (!o.pried && o.chit) { const d = flat(p.pos, o.chit); if (d < Math.min(0.9, bd)) { bd = d; best = { pos: o.chit, label: 'Paw at the shell', act: () => this.pry(o) }; } } } return best && { ...best, range: 1.5, weight: -0.1 };
  }
  #reach(o, at2) { const p = this.cat; p.yaw = Math.atan2(at2.x - p.pos.x, at2.z - p.pos.z); p.swat(); tmp.set(at2.x, o.q.y + 0.02, at2.z); this.game.particles.splash(tmp, 12); this.game.audio.hiss({ f0: 1300, f1: 3400, t: 0.16, g: 0.16, q: 0.6 }); this.game.audio.drip(1.6); }
  pry(o) { if (this.cool > 0) return; this.cool = 0.6; o.pried = true; this.#reach(o, o.chit); this.game.audio.scratch(); this.earn(2, 'It will not come off', tmp); }
  dip(o, f) { if (this.cool > 0) return; this.cool = 0.6; this.#reach(o, f.pos); f.t = 5; if (f.blenny) this.#hop(f); else { f.v = 3.4; f.dir *= -1; } for (const k of o.fish) if (!k.blenny) k.v = Math.max(k.v, 2.4); this.earn(3, ['So close', 'It felt like fish', 'Slippery'][this.n++ % 3], tmp); }
  #hop(f) { f.from.copy(f.pos); let n = f.spots[Math.floor(Math.random() * 4)]; if (n.distanceTo(f.pos) < 0.2) n = f.spots[(f.spots.indexOf(n) + 1) % 4]; f.to.copy(n); f.u = 0; }
  touch(o, s) { if (this.cool > 0) return; this.cool = 0.6; this.#reach(o, s.pos); s.want = 0; s.shut = 8; this.earn(3, ['It shut!', 'Not a flower', 'Soft, and then not'][this.n++ % 3], tmp); }
  update(dt) {
    const p = this.cat, L = this.level, T = L.tide; this.cool -= dt; for (const o of this.list) {
      const q = o.q, d = flat(p.pos, o.pos), sea = SEA + T.y; o.w.visible = sea < q.y + 0.02; if (d > 45) { for (const f of o.fish) f.group.visible = false; continue; }
      for (const f of o.fish) { f.group.visible = true; f.t -= dt;
        if (f.blenny) { if (f.u >= 1 && d < 2.2 && p.speed > 2.5 && Math.random() < dt * 3) this.#hop(f); f.u = Math.min(1, f.u + dt * 3.2); f.pos.lerpVectors(f.from, f.to, smooth(0, 1, f.u)); if (f.u < 1) f.yaw = dampAngle(f.yaw, Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z), 14, dt); else f.yaw = dampAngle(f.yaw, Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z), d < 2.5 ? 1.5 : 0, dt); f.group.position.copy(f.pos).setY(Math.min(q.y - 0.02, f.pos.y + 0.022 + Math.sin(f.u * Math.PI) * 0.06)); f.group.rotation.set(-0.12 * (f.u >= 1 ? 1 : 0), f.yaw, 0, 'YXZ'); f.bones.tail.rotation.y = f.u < 1 ? Math.sin(L.time * 40) * 0.7 : 0.25; continue; } f.v = damp(f.v, d < 1.6 && p.speed > 2 ? 1.4 : 0.42, 1.2, dt); f.a += f.dir * f.v * dt * 1.7; const r = o.edge(f.a) * f.in, x = q.x + Math.cos(f.a) * r, z = q.z + Math.sin(f.a) * r; f.r = damp(f.r ?? r, r, 3, dt); f.pos.set(q.x + Math.cos(f.a) * f.r, q.y, q.z + Math.sin(f.a) * f.r); f.group.position.set(f.pos.x, q.y - 0.105 + Math.sin(L.time * 1.3 + f.dir) * 0.02, f.pos.z); f.group.rotation.set(0, Math.atan2(-Math.sin(f.a) * f.dir, Math.cos(f.a) * f.dir), 0); f.bones.tail.rotation.y = Math.sin(L.time * (6 + f.v * 9) + f.dir) * 0.5; }
      if (d < 16) for (const s of o.soft) { if (s.shut && (s.shut -= dt) <= 0) { s.shut = 0; s.want = 1; } s.update(dt); }
      // In up to the belly? No. Straight out again, on the side she came from
      if (this.out && !p.host && p.grounded && d < q.r && p.pos.y < q.y - 0.13 && Math.max(q.floor(p.pos.x, p.pos.z), 0) < q.y - 0.12) { const a = this.last && d > 0.05 ? Math.atan2(this.last.x - p.pos.x, this.last.z - p.pos.z) : p.yaw + Math.PI; p.vel.set(Math.sin(a) * 4.2, 6.2, Math.cos(a) * 4.2); p.grounded = false; p.flung = true; p.peak = p.pos.y; p.wet = 0.8; this.game.audio.splash(); this.game.particles.splash(tmp.copy(p.pos).setY(q.y), 24); this.level.later(0.2, () => this.game.audio.meow(0.8)); if (!this.told) { this.told = true; this.game.hud.hint('That was deeper than it looked', 3); } } else if (d < q.r + 2 && d > 0.3 && p.grounded && p.pos.y > q.y - 0.02) (this.last ||= new V()).copy(p.pos);
    }
  }
}

/** A hammock between two casuarinas by the Brown House. Getting in is the hard part. */
export class Hammock extends Toy {
  exit = 'Climb out';
  constructor(level) {
    super(level, 'hammock'); const [ax, az] = PLACES.hammock.a, [bx, bz] = PLACES.hammock.b, H = level.terrain.heightAt, g = (this.g = new THREE.Group()), A = new V(ax, H(ax, az) + 1.38, az), B = new V(bx, H(bx, bz) + 1.38, bz), len = A.distanceTo(B); this.mid = A.clone().lerp(B, 0.5); this.axis = Math.atan2(B.x - A.x, B.z - A.z); this.sag = 0.80; g.position.copy(this.mid); g.rotation.order = 'YXZ'; g.rotation.y = this.axis - HALF; g.rotation.z = Math.asin((B.y - A.y) / len) * 1; level.scene.add(g);
    // The cloth: gathered at both ends, wide and deep in the middle. Local x runs from tree to tree
    const N = 40, W = 10, L = 1.45, pos = [], uv = [], ix = [], y = (x) => -this.sag * (1 - (x / L) ** 2) ** 0.9 - 0.10, half = (x) => 0.05 + 0.43 * smooth(1, 0.45, Math.abs(x) / L); for (let i = 0; i <= N; i++) for (let j = 0; j <= W; j++) { const x = lerp(-L, L, i / N), s = (j / W) * 2 - 1, k = half(x); pos.push(x, y(x) + s * s * k * 0.52 + (noise2(x * 3, s * 2) - 0.5) * 0.015, s * k); uv.push(i / N * 1.75, j / W); if (i < N && j < W) { const a = i * (W + 1) + j, b = a + W + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); c.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); c.setIndex(ix); c.computeVertexNormals(); const cloth = new THREE.Mesh(c, level.M.stripe), cords = []; for (const s of [-1, 1]) { const end = new V(s * len / 2, 0, 0), knot = new V(s * (L + 0.42), -0.045, 0); cords.push(new THREE.TubeGeometry(new THREE.LineCurve3(end, knot), 4, 0.014, 6)); for (let k = 0; k < 7; k++) cords.push(new THREE.TubeGeometry(new THREE.LineCurve3(knot, new V(s * L * 0.985, y(L * 0.985) + 0.01, ((k - 3) / 3) * 0.052)), 2, 0.005, 5)); cords.push(new THREE.TorusGeometry(0.21, 0.018, 7, 22).rotateX(HALF).translate(s * len / 2, 0, 0)); } const rope = new THREE.Mesh(mergeGeometries(cords), level.M.rope); for (const m of [cloth, rope]) { m.castShadow = m.receiveShadow = true; g.add(m); }
    for (let k = 0; k < 2; k++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.11, 60, 1), new THREE.MeshStandardMaterial({ color: 0xf4e6cb, side: THREE.DoubleSide, roughness: 1 })), q = f.geometry.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), h = half(x), down = q.getY(i) < 0; q.setXYZ(i, x, y(x) + h * 0.52 - (down ? 0.09 + 0.02 * (Math.round((x + 0.85) / 1.7 * 60) % 2) : 0), (k ? -1 : 1) * (h + 0.004)); } f.geometry.computeVertexNormals(); g.add(f); }
    this.th = 0; this.om = 0; this.seat = this.mid.clone().setY(this.mid.y - this.sag); this.t = 0; this.drift = 0;
  }
  markers() { return [{ pos: this.seat, label: 'Hammock' }]; }
  target(p) { return flat(p.pos, this.mid) < 1.8 ? { pos: this.seat, label: 'Hop in', range: 2.2, weight: 0.1, act: () => { this.t = 0; this.n = 0; this.from = p.pos.clone(); this.side = Math.sign((p.pos.x - this.mid.x) * Math.cos(this.axis) - (p.pos.z - this.mid.z) * Math.sin(this.axis)) || 1; this.way = Math.cos(p.yaw - this.axis) >= 0 ? this.axis : this.axis + Math.PI; p.attach(this); this.game.audio.jump(); this.game.hud.hint('A and D to swing. Space to get out', 3.5); } } : null; }
  /** Where the cat lies: hangs below the line between the trees, out to the side by the swing. */
  #seat(out) { const s = Math.sin(this.th), c = Math.cos(this.th), r = this.sag + 0.06; return out.set(this.mid.x + Math.cos(this.axis) * s * r, this.mid.y - c * r, this.mid.z - Math.sin(this.axis) * s * r); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t); this.#seat(tmp); p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.55; p.yaw = dampAngle(p.yaw, this.way, 7, dt); p.pose = t < 0.5 ? 'rise' : t < 6 ? 'loaf' : 'sleep'; p.happy = 1; p.hostSpeed = 0; p.grounded = true; if (t > 0.48 && !this.in) { this.in = true; this.om -= this.side * 1.5; this.game.audio.creak(); } p.model.purr = damp(p.model.purr || 0, t > 1.5 ? 1 : 0, 2, dt); p.model.group.rotation.z = (this.way === this.axis ? 1 : -1) * this.th * u * 0.8;
    // Pushing at the right moment makes it go higher
    if (t > 0.6 && mv.mag > 0.1) this.om += clamp(mv.x * Math.cos(this.axis) - mv.z * Math.sin(this.axis), -1, 1) * 1.5 * dt * (Math.abs(this.th) < 0.8 ? 1 : 0); const n = Math.floor((t - 0.6) / 2.2); if (n > this.n) { this.n = n; this.earn(2, Math.abs(this.om) + Math.abs(this.th) * 2 > 1.5 ? ['Whee', 'Higher'][n % 2] : ['Swinging', 'This is the life', 'Zzz'][n % 3], p.pos); }
    if (t > 0.9 && (input.hit('jump') || input.hit('act'))) { const a = this.axis + HALF; p.vel.set(Math.sin(a) * 2.6 * -this.face(), 4.4, Math.cos(a) * 2.6 * -this.face()); p.yaw = a + (this.face() > 0 ? Math.PI : 0); return false; } return true;
  }
  /** Out on the side that looks to the sea. */
  face() { return Math.cos(this.axis + HALF) < 0 ? -1 : 1; }
  released(p) { p.model.purr = 0; p.model.group.rotation.z = 0; this.in = false; }
  update(dt) { const h = Math.min(dt, 0.033); this.drift += dt; this.om += (-Math.sin(this.th) * 6.2 - this.om * (this.cat.host === this ? 0.22 : 0.55) + Math.sin(this.drift * 0.7) * 0.05 + (this.cat.host === this ? Math.sign(this.om || 1) * 0.10 : 0)) * h; this.th = clamp(this.th + this.om * h, -1.05, 1.05); this.g.rotation.x = this.th; if (this.cat.host === this && this.last * this.om < 0 && Math.abs(this.th) > 0.12) this.game.audio.hiss({ f0: 420, f1: 300, t: 0.3, g: 0.035, q: 3 }); this.last = this.om; }
}

/** A buoy that the tide puts down on the sandbar and picks up again. When its bell starts, the sea is on its way. */
export class Buoy {
  constructor(level) {
    this.level = level; this.game = level.game; const M = level.M, g = (this.g = new THREE.Group()), add = (geo, m, x, y, z, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; }; this.x = PLACES.bar.x; this.z = PLACES.bar.z; const paintM = M.coral.clone(); paintM.color.set(0xd0402c); add(new THREE.CylinderGeometry(0.62, 0.55, 0.42, 30), paintM, 0, 0, 0); add(new THREE.CylinderGeometry(0.64, 0.64, 0.06, 30), M.cream, 0, 0.2, 0); add(new THREE.CylinderGeometry(0.55, 0.12, 0.36, 30), paintM, 0, -0.38, 0); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, l = 1.25, q = add(new THREE.CylinderGeometry(0.024, 0.028, l, 7), paintM, Math.cos(a) * 0.30, 0.80, Math.sin(a) * 0.30); q.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(-Math.cos(a) * 0.27, l, -Math.sin(a) * 0.27).normalize()); } for (const [y, r] of [[0.62, 0.335], [1.0, 0.25]]) add(new THREE.TorusGeometry(r, 0.016, 6, 26).rotateX(HALF), M.cream, 0, y, 0); add(new THREE.CylinderGeometry(0.16, 0.18, 0.10, 18), M.cream, 0, 1.45, 0); add(new THREE.SphereGeometry(0.085, 16, 10), M.yellow, 0, 1.55, 0);
    const pts = [[0, 0.24], [0.05, 0.235], [0.075, 0.2], [0.085, 0.1], [0.11, 0.03], [0.145, 0]].map((q) => new THREE.Vector2(...q)); this.bell = new THREE.Group(); this.bell.position.y = 1.22; const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 26).translate(0, -0.24, 0), Object.assign(M.chrome.clone(), { side: THREE.DoubleSide })); b.material.color.set(0xc99a4a); b.material.roughness = 0.35; b.castShadow = true; this.bell.add(b); g.add(this.bell); photo.things?.pieces(level, 'buoy', g, [g, this.bell], (T) => { this.bell.position.y = T.hang; }); g.position.set(this.x, SEA, this.z); level.scene.add(g); this.tilt = 1; this.t = 0; this.next = 2; this.col = level.physics.addCylinder({ x: this.x, z: this.z, r: 0.66, top: SEA + 0.35, bottom: SEA - 3 }); this.ground = level.terrain.heightAt(this.x, this.z);
  }
  ring(g) { const A = this.game.audio, d = flat(this.g.position, this.cat ? this.cat.pos : this.game.player.pos), k = g * smooth(120, 6, d); if (k > 0.01) [[1, 1, 2.6], [2.02, 0.55, 1.8], [2.74, 0.35, 1.2], [4.1, 0.2, 0.7]].forEach(([m, a, t]) => A.tone({ f: 392 * m, f1: 391 * m, t, g: 0.05 * a * k, wet: 1, a: 0.003, bus: A.air })); this.swing = 1; }
  update(dt) {
    this.t += dt; const L = this.level, T = L.tide, h = this.ground - SEA, w = T.surf(this.x, this.z, h), deep = w - h, up = smooth(0.18, 0.62, deep); this.tilt = damp(this.tilt, 1 - up, 1.5, dt); const t = this.t, sway = up * (0.09 + 0.10 * smooth(0.1, 0.5, deep) * 0.5); this.y = damp(this.y ?? 0, Math.max(h + lerp(0.50, 0.30, this.tilt), w + 0.12), 4, dt); this.g.position.y = SEA + this.y; this.g.rotation.set(this.tilt * 1.12 + Math.sin(t * 0.9) * sway, 0.6, this.tilt * 0.2 + Math.sin(t * 1.17 + 1) * sway); this.swing = damp(this.swing || 0, 0, 0.8, dt); this.bell.rotation.x = -this.g.rotation.x * 0.8 + Math.sin(t * 5) * 0.35 * this.swing; this.col.on = this.tilt > 0.6; this.col.t0 = this.ground + 0.62;
    if (up > 0.25 && L.tide.phase === 'in' && (this.next -= dt) < 0) { this.next = rnd(2.2, 4.2); this.ring(rnd(0.5, 1)); }
  }
}
