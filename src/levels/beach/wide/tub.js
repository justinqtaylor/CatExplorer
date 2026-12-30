import * as THREE from 'three';
import { clamp, damp, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { patch, shared } from '../../../world/materials.js';
import { TownKit, boxGeo } from '../town/parts.js';
import { V, WIND, piece, plain, rnd, ropeGeo } from '../isle/base.js';

// Water for whoever walks about beside the runway: an old bathtub on four blocks, a drum on a stand, and a tap between the two. A yellow rag on a pole shows from far off where it is.
// Everything stands in a frame of its own: x along the tub, z across it, the drum at the end where x is larger.

const HALF = Math.PI / 2, tmp = new V(), RIM = 0.555, LOW = 0.175, FULL = 0.47, SECS = 11, DRUM = 1.24, STAND = 0.50, SPOUT = 0.665, TAP = 0.655;
/** The tub from the inside of its bottom over the rim and down on the outside: [half its length, half its width, height] */
const IN = [[0.02, 0.01, 0.150], [0.30, 0.10, 0.151], [0.50, 0.18, 0.156], [0.575, 0.225, 0.172], [0.62, 0.255, 0.21], [0.655, 0.278, 0.28], [0.69, 0.300, 0.38], [0.715, 0.318, 0.47], [0.735, 0.334, 0.530], [0.752, 0.350, 0.549]];
const OUT = [[0.772, 0.370, 0.556], [0.790, 0.388, 0.549], [0.797, 0.395, 0.533], [0.790, 0.388, 0.518], [0.770, 0.368, 0.514], [0.752, 0.350, 0.508], [0.735, 0.335, 0.45], [0.705, 0.313, 0.35], [0.668, 0.288, 0.25], [0.630, 0.262, 0.18], [0.575, 0.225, 0.132], [0.48, 0.17, 0.112], [0.02, 0.01, 0.108]];
/** One turn round the tub: straight sides and round ends. */
const round = (a, l, w, out) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 2.9; return out.set(Math.sign(c) * Math.abs(c) ** e * l, 0, Math.sign(s) * Math.abs(s) ** e * w); };

/** White enamel over iron. It is chipped at the rim, and where it is chipped the rust has run down. */
function tub() {
  const N = 132, rows = [], P = [], C = [], I = [], all = [...IN, ...OUT]; for (let i = 0; i < all.length - 1; i++) { const n = Math.max(1, Math.round(Math.hypot(all[i + 1][0] - all[i][0], all[i + 1][2] - all[i][2]) / 0.022)); for (let j = 0; j < n; j++) rows.push([...all[i].map((v, k) => lerp(v, all[i + 1][k], j / n)), i + j / n]); } rows.push([...all.at(-1), all.length - 1]);
  for (const [l, w, y, at] of rows) for (let j = 0; j <= N; j++) {
    const a = (j / N) * TAU, q = round(a, l, w, tmp), out = at > IN.length - 0.5, flat = smooth(0.24, 0.17, y), u = Math.cos(a) * 3.1, v = Math.sin(a) * 3.1, big = noise2(q.x * 3 + 5, q.z * 3 + y * 3 + 5), fine = lerp(noise2(u * 9 + y * 5, v * 9 + 40), noise2(q.x * 34 + 9, q.z * 34 + 9), flat), run = noise2(u * 8.5 + 3, v * 8.5 + 17 + y * 0.8); P.push(q.x, y, q.z);
    const rim = smooth(0.030, 0.004, Math.abs(y - 0.548)), chip = smooth(0.60, 0.68, noise2(u * 5 + 11, v * 5 + y * 40)) * rim, streak = smooth(0.70, 0.84, run) * smooth(0.10, 0.5, y) * (0.35 + 0.65 * smooth(0.45, 0.6, noise2(u * 2.2 + 30, v * 2.2))) * (out ? 0.62 : 0.42), foot = out ? smooth(0.17, 0.11, y) * 0.5 : flat * 0.62 * smooth(0.40, 0.66, noise2(q.x * 7 + 3, q.z * 7 + 21) + (fine - 0.5) * 0.3), drain = out ? 0 : smooth(0.13, 0.03, Math.hypot(q.x, q.z)) * 0.8, rust = clamp(Math.max(chip, streak * (0.6 + fine * 0.6), foot * (0.5 + fine), drain * (0.6 + fine * 0.6))), dirt = 0.86 + 0.14 * big - (out ? smooth(0.32, 0.1, y) * 0.22 : smooth(0.52, 0.44, y) * 0.10);
    const e = [0.80 * dirt, 0.775 * dirt, 0.70 * dirt], r = [0.23 + fine * 0.12, 0.088 + fine * 0.05, 0.034]; for (let k = 0; k < 3; k++) C.push(lerp(e[k], r[k], rust));
  }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const M = g.attributes.normal; for (let i = 0; i < rows.length; i++) { const a = i * (N + 1), b = a + N; for (const k of ['X', 'Y', 'Z']) { const v = M['get' + k](a) + M['get' + k](b); M['set' + k](a, v); M['set' + k](b, v); } } g.normalizeNormals(); return g;
}
/** A steel drum that was green. The paint has gone chalky in the sun, and it rusts at both ribs, at the rims and from the ground up. */
function drum(prof, H) {
  const N = 96, rows = []; for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], n = Math.max(1, Math.round(Math.hypot(r1 - r0, y1 - y0) / 0.02)); for (let j = 0; j < n; j++) rows.push([lerp(r0, r1, j / n), lerp(y0, y1, j / n)]); } rows.push(prof.at(-1));
  const g = new THREE.LatheGeometry(rows.map((q) => new THREE.Vector2(...q)), N), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), u = x * 11, v = z * 11, big = noise2(u * 0.6 + 4, v * 0.6 + y * 5), mid = noise2(u * 2 + 9, v * 2 + y * 17), fine = noise2(u * 7 + 2, v * 7 + y * 60), run = noise2(u * 3.4 + 5, v * 3.4 + 40 + y * 1.4), edge = Math.max(...[H / 3, (2 * H) / 3].map((h) => smooth(0.030, 0.006, Math.abs(y - h)) * 0.7 + smooth(0.16, 0, h - y) * (h > y ? 1 : 0) * smooth(0.56, 0.72, run) * 0.6), smooth(0.022, 0.006, y), smooth(H - 0.022, H - 0.004, y)), top = y > H - 0.022 && Math.hypot(x, z) < 0.275 ? 0.45 : 0;
    const rust = clamp(smooth(0.42, 0.62, mid * 0.62 + fine * 0.2 + edge * 0.34 + smooth(0.26, 0.0, y) * 0.42 + top * 0.5)), k = 0.82 + 0.3 * big + (fine - 0.5) * 0.12, e = [0.185 * k, 0.270 * k, 0.190 * k], chalk = 0.35 + 0.35 * smooth(0.3, 0.8, big) + top, w = [0.36, 0.42, 0.34], b = [0.155 + fine * 0.10, 0.060 + fine * 0.045, 0.027 + fine * 0.012]; for (let j = 0; j < 3; j++) C.push(lerp(lerp(e[j], w[j], clamp(chalk) * 0.6), b[j], rust));
  } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
/** What is in it. It is clear, and the sky moves on it. Rings go out from up to three places. */
function water(env, U) {
  const N = 72, M = 14, P = [], I = []; for (let i = 0; i <= M; i++) for (let j = 0; j < N; j++) { const q = round((j / N) * TAU, i / M, i / M, tmp); P.push(q.x, 0, q.z); } for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N); I.push(a, b, a + N, b, b + N, a + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0x2c5a50, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.34, envMap: env, envMapIntensity: 2.2, depthWrite: false });
  return new THREE.Mesh(g, patch(m, { key: 'tubwater', uniforms: { ...U, uTime: shared.uTime }, vertHead: 'varying vec3 vW;', vert: { begin_vertex: 'vW = (modelMatrix*vec4(position, 1.)).xyz;' }, fragHead: 'varying vec3 vW; uniform float uTime, uStir; uniform vec3 uRing[3];',
    frag: { normal_fragment_begin: `{ vec2 p = vW.xz*9., d = vec2(cos(p.x*1.7+p.y*.6+uTime*1.9)*1.7 + cos(p.x*.8-p.y*2.1-uTime*2.6)*.8, cos(p.x*1.7+p.y*.6+uTime*1.9)*.6 - cos(p.x*.8-p.y*2.1-uTime*2.6)*2.1)*(.010+.05*uStir);
      for (int i = 0; i < 3; i++) { vec2 q = vW.xz-uRing[i].xy; float l = max(length(q), .004), t = uRing[i].z; d += q/l*cos((l-t*.34)*92.)*exp(-abs(l-t*.30)*16.)*.30*max(0., 1.-t*.75); }
      normal = normalize(normal + (viewMatrix*vec4(-d.x, 0., -d.y, 0.)).xyz); }` } }));
}

export class Tub {
  /** at: the middle of it on the ground, yaw: which way its long side runs. open: has the tap been opened? */
  constructor(level, at, yaw, open) {
    this.level = level; this.at = at; this.yaw = yaw; const { c } = level.town.mats, k = (this.k = new TownKit(level.physics, { x: at.x, y: at.y, z: at.z, yaw })), Q = rng(41), g = (this.g = new THREE.Group()); g.position.copy(at); g.rotation.y = yaw; level.scene.add(g); const low = (x, z) => { const p = k.world(x, 0, z); return level.heightAt(p.x, p.z) - at.y; };
    for (const x of [-0.47, 0.47]) for (const z of [-0.17, 0.17]) k.add(c.ruinPale, boxGeo(0.21 + Q.range(-0.02, 0.02), 0.20, 0.13, 1, true), x, -0.004, z, 0, Q.range(-0.2, 0.2)); const T = piece(tub(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, envMap: level.env, envMapIntensity: 0.7 }), g); T.name = 'tub';
    // The stand: four legs, two planks across, a brace on each side
    const D = DRUM, s = 0.235; for (const x of [-s, s]) for (const z of [-s, s]) k.add(c.weathered, boxGeo(0.075, STAND + 0.16, 0.075, 1, true), D + x, (STAND - 0.05 - 0.16) / 2, z, 0, Q.range(-0.05, 0.05)); for (let i = 0; i < 5; i++) k.add(i % 2 ? c.grey : c.weathered, boxGeo(0.116, 0.032, 0.66, 1, true), D - 0.25 + i * 0.125, STAND - 0.016, Q.range(-0.012, 0.012), 0, Q.range(-0.012, 0.012));
    for (const z of [-s - 0.045, s + 0.045]) k.beam(c.grey, [D - s, 0.10, z], [D + s, STAND - 0.09, z], 0.022, 0.07); for (const x of [-s - 0.045, s + 0.045]) k.beam(c.weathered, [D + x, STAND - 0.085, -s - 0.03], [D + x, STAND - 0.085, s + 0.03], 0.022, 0.085);
    // The drum: 55 gallons once, green once. Two ribs, a rim at both ends, and a cap in the lid
    const R = 0.292, H = 0.88, prof = [[0.02, 0.018], [R - 0.012, 0.018], [R - 0.008, 0], [R + 0.004, 0], [R + 0.006, 0.02], [R, 0.03]]; for (const y of [H / 3, (2 * H) / 3]) for (let i = 0; i <= 8; i++) prof.push([R + 0.011 * Math.sin((i / 8) * Math.PI), y - 0.022 + i * 0.0055]); prof.push([R, H - 0.03], [R + 0.006, H - 0.02], [R + 0.004, H], [R - 0.008, H], [R - 0.012, H - 0.02], [0.02, H - 0.02]);
    piece(drum(prof, H), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMap: level.env, envMapIntensity: 0.5 }), g, D, STAND, 0); k.add(c.rust, new THREE.CylinderGeometry(0.032, 0.034, 0.018, 22), D + 0.13, STAND + H - 0.010, 0.12);
    // The pipe and the tap. The lever stands on top of it: across the pipe it is shut
    const metal = c.rust; k.add(metal, new THREE.CylinderGeometry(0.017, 0.017, D - R - SPOUT, 18).rotateZ(HALF), (D - R + SPOUT) / 2, TAP, 0); k.add(metal, new THREE.CylinderGeometry(0.030, 0.030, 0.022, 6).rotateZ(HALF), D - R - 0.012, TAP, 0); k.add(metal, new THREE.CylinderGeometry(0.025, 0.025, 0.058, 18).rotateZ(HALF), 0.765, TAP, 0); k.add(metal, new THREE.CylinderGeometry(0.013, 0.013, 0.05, 14), 0.765, TAP + 0.035, 0); k.add(metal, new THREE.SphereGeometry(0.0175, 18, 12), SPOUT, TAP, 0); k.add(metal, new THREE.CylinderGeometry(0.0165, 0.0185, 0.05, 18), SPOUT, TAP - 0.027, 0);
    const L = (this.lever = new THREE.Group()); L.position.set(0.765, TAP + 0.062, 0); const red = plain(0xa5281e, 0.5, { envMap: level.env }); piece(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 18), red, L); piece(boxGeo(0.018, 0.007, 0.115).translate(0, 0.006, -0.055), red, L); piece(new THREE.SphereGeometry(0.0125, 16, 10).scale(1, 0.7, 1.3), red, L, 0, 0.007, -0.112); g.add(L);
    // A pole with a rag, lashed to the stand
    const px = D + s + 0.085, pz = s, top = 4.6; k.add(c.pine, new THREE.CylinderGeometry(0.021, 0.029, top + 0.3, 16), px, top / 2 - 0.15, pz); k.add(c.rope, ropeGeo(Array.from({ length: 73 }, (_, i) => { const a = (i / 12) * TAU; return [Math.sin(a) * 0.036, 0.30 + i * 0.0013, Math.cos(a) * 0.036]; }), 0.0058, { side: 6 }), px, 0.05, pz);
    const F = new THREE.PlaneGeometry(1.5, 0.86, 30, 10).translate(0.75, 0, 0), f = F.attributes.position; for (let j = 0; j < f.count; j++) { const x = f.getX(j) / 1.5; f.setY(j, f.getY(j) * (1 - 0.18 * x) - 0.06 * x * Math.sin(f.getY(j) * 14 + 1)); } this.rag = piece(F, plain(0xf0b41c, 0.92, { side: THREE.DoubleSide, emissive: 0x4a3204 }), g, px, top - 0.46, pz); this.rag.rotation.y = Math.atan2(-WIND.z, WIND.x) - yaw; this.cloth = F.attributes.position.array.slice();
    k.finish(level.scene); level.fade(k.group, 0, 420); level.fade(g, 0, 420);
    // What she can stand on: the rim all round, the drum, and the bottom as long as it is dry
    const solid = (...a) => { const b = k.solid(...a); if (b) b.foot = 'hard'; return b; }; this.floor = solid(1.30, 0.56, 0, 0, 0.155, -0.1, 0, 'nocam'); for (const z of [-0.352, 0.352]) solid(1.44, 0.07, 0, z, RIM, 0.05, 0, 'nocam'); for (const x of [-0.755, 0.755]) solid(0.07, 0.56, x, 0, RIM, 0.05, 0, 'nocam'); k.cylinder(D, 0, 0.31, STAND + H, STAND, 'nocam'); solid(0.62, 0.62, D, 0, STAND, 0, 0, 'nocam'); this.top = this.floor?.t1;
    this.U = { uRing: { value: [new THREE.Vector3(0, 0, 9), new THREE.Vector3(0, 0, 9), new THREE.Vector3(0, 0, 9)] }, uStir: { value: 0 } }; this.water = water(level.env, this.U); this.water.renderOrder = 2; this.water.receiveShadow = true; g.add(this.water); this.jet = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0060, 1, 12, 6, true).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xcfe6e6, roughness: 0.05, transparent: true, opacity: 0.55, envMap: level.env, envMapIntensity: 1.4, depthWrite: false })); this.jet.position.set(SPOUT, TAP - 0.05, 0); this.jet.renderOrder = 3; g.add(this.jet);
    this.n = 0; this.turn = open ? 1 : 0; this.fill = open ? 1 : 0; this.t = 99; this.handle = new V(); g.updateMatrixWorld(true); L.getWorldPosition(this.handle); this.#level();
  }
  get full() { return this.fill >= 1; }
  /** A place in its own frame, in the world. */
  world(x, y, z, out) { return this.g.localToWorld(out.set(x, y, z)); }
  open() { if (this.turn) return; this.turn = 1; this.t = 0; const A = this.level.game.audio; A.creak(); A.tone({ f: 900, f1: 700, t: 0.08, g: 0.06, type: 'triangle' }); }
  ring(x, z) { const r = this.U.uRing.value[this.n++ % 3]; r.set(x, z, 0); }
  /** How high the water stands: the shape of the tub at that height. */
  #level() {
    const y = lerp(LOW, FULL, this.fill), w = this.water; w.visible = this.fill > 0.012; this.y = y; let i = 0; while (i < IN.length - 2 && IN[i + 1][2] < y) i++; const t = clamp((y - IN[i][2]) / (IN[i + 1][2] - IN[i][2])); w.position.y = y; w.scale.set(lerp(IN[i][0], IN[i + 1][0], t), 1, lerp(IN[i][1], IN[i + 1][1], t)); if (this.floor) { this.floor.t0 = this.floor.t1 = this.at.y + Math.max(0.155, this.fill > 0.012 ? y - 0.05 : 0); }
  }
  update(dt, far) {
    const L = this.level, A = L.game.audio, T = L.time; if (far < 420) this.#flutter(T);
    if (this.turn && this.t < 99) {
      this.t += dt; this.lever.rotation.y = damp(this.lever.rotation.y, HALF, 9, dt); const run = this.t > 0.5 && this.fill < 1; if (run) { this.fill = Math.min(1, this.fill + dt / SECS); this.#level(); this.U.uStir.value = damp(this.U.uStir.value, 1, 4, dt); if ((this.drop = (this.drop || 0) - dt) < 0 && far < 40) { this.drop = 0.10; const k = smooth(34, 3, far), p = this.world(SPOUT + rnd(-0.02, 0.02), this.y + 0.01, rnd(-0.02, 0.02), tmp); if (this.fill > 0.02) this.ring(p.x, p.z); L.game.particles.burst(3, p, () => ({ vx: rnd(-0.5, 0.5), vy: rnd(0.4, 1.1), vz: rnd(-0.5, 0.5), g: -9.8, life: rnd(0.16, 0.3), size: rnd(0.012, 0.026), r: 0.86, gr: 0.94, b: 0.97, a: 0.7 })); const h = 1 - this.fill; A.hiss({ f0: 1500 + h * 500, f1: 1100 + h * 300, t: 0.2, g: 0.055 * k, q: 0.8 }); A.tone({ f: 330 + 420 * this.fill + rnd(-40, 40), f1: 260 + 420 * this.fill, t: 0.1, g: 0.022 * k }); } }
      if (this.fill >= 1 && this.t < 90) { this.t = Math.max(this.t, 80); if (this.t > 82) this.t = 99; }
    } else this.U.uStir.value = damp(this.U.uStir.value, 0.12, 0.8, dt);
    if (this.t === 99 && this.turn) this.lever.rotation.y = HALF; const flow = this.turn && this.t > 0.5 && this.t < 82, j = this.jet, w = flow ? (this.fill < 1 ? 1 : clamp((82 - this.t) / 2)) : 0; j.visible = w > 0.01; if (j.visible) { const l = Math.max(0.01, TAP - 0.05 - Math.max(this.y, 0.16)); j.scale.set((0.9 + 0.12 * Math.sin(T * 31)) * w ** 0.5, l, (0.9 + 0.12 * Math.sin(T * 27 + 1)) * w ** 0.5); }
    for (const r of this.U.uRing.value) if (r.z < 9) r.z += dt;
  }
  #flutter(T) { const P = this.rag.geometry.attributes.position, o = this.cloth, n = 1.5; for (let i = 0; i < P.count; i++) { const x = o[i * 3], y = o[i * 3 + 1], u = x / n; P.setXYZ(i, x * (0.965 + 0.02 * Math.sin(T * 2.3)), y - u * u * (0.18 + 0.08 * Math.sin(T * 1.7)) + 0.012 * u * Math.sin(T * 9 - u * 6), (0.15 * Math.sin(T * 6.6 - u * 7.5 + y * 2) + 0.05 * Math.sin(T * 12.7 - u * 13 + y * 5)) * u ** 0.8); } P.needsUpdate = true; if ((this.tick = (this.tick || 0) + 1) % 2) this.rag.geometry.computeVertexNormals(); }
}
