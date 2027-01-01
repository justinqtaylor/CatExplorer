import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, wrapAngle, TAU } from '../../../core/util.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TownKit, boxGeo, rubble } from '../town/parts.js';
import { Spot, V, flat, lash, piece, plain } from '../isle/base.js';
import { SEEN } from '../afar.js';
import { SEA } from '../layout.js';
import { site } from '../sites.js';
import { board } from './painted.js';
import { BOARD, BOX, WALLS, from } from './lines.js';

// The spyglass from the lookout. It lies in a stone box beside the big salt pond, and three walls on three hills say where: on each of them there is one spot from which a white post stands exactly in front of a red beacon. That gives a line on her map, and the box is where the three lines cross.
// Sailors find a place at sea with two marks in one line, and so did the whalers who kept watch on this hill.

export const MARKS_ACTIVITY = { id: 'marks', name: 'The spyglass', hint: 'Read the old board beside the iron pots on Taylor’s Hill', cap: 18 };

const HALF = Math.PI / 2, tmp = new V(), tmp2 = new V(), LONG = 8.4, ROW = 0.23, ROWS = 4, CAP = 0.2, STEP = 0.42, EYE = 1.04, BACK = 3.4, BEACON = 5.2, NEAR = 0.0062;
const PLACE = { a: ['the wall beside the lookout on Taylor’s Hill', ''], b: ['the wall on the hill southwest of the lookout', ', on the other side of the track'], c: ['the wall on the hill northeast of the lookout', ', above the sea'] }, big = (t) => t[0].toUpperCase() + t.slice(1);
const DONE = (w) => 'wm_' + w.id;

/** A stone out of the fields: flat faces, all edges broken off, no two alike. */
function stone(R, w, h, d) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, H = [w / 2, h / 2, d / 2], e = Math.min(w, h, d) * R.range(0.14, 0.24), S = R() * 90; for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)], v = c.map((q, k) => Math.sign(q) * (Math.abs(q) > 0.3 ? H[k] : H[k] - e)), out = c.filter((q) => Math.abs(q) > 0.3).length, a = Math.abs(n.getX(i)) > 0.5 ? [v[2], v[1]] : Math.abs(n.getY(i)) > 0.5 ? [v[0], v[2]] : [v[0], v[1]]; t.setXY(i, a[0] * 0.8 + S, a[1] * 0.8 + S * 0.7);
    const j = [0, 1, 2].map((k) => noise2(v[0] * 5 + S + k * 19, v[1] * 6 + v[2] * 7 + k * 11) - 0.5), q = out === 3 ? 0.62 : out === 2 ? 0.30 : 0; for (let k = 0; k < 3; k++) v[k] += (Math.abs(c[k]) > 0.3 ? -Math.sign(c[k]) * e * q : 0) + j[k] * e * 0.62; p.setXYZ(i, ...v);
  }
  g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;
}

/** One of the walls: stones without mortar, two rows deep, and flat ones on top. One end goes down in steps. In its own frame +z looks along the line and +x is to the left. */
function wall(level, w, seed) {
  const H = level.heightAt, y = H(w.x, w.z), k = new TownKit(level.physics, { x: w.x, y, z: w.z, yaw: w.yaw }), { c } = level.town.mats, R = rng(seed), g = (x, z = 0) => { const p = k.world(x, 0, z); return H(p.x, p.z) - y; }, way = Math.sign(w.mid), foot = w.mid + (way * LONG) / 2, end = w.mid - (way * LONG) / 2, low = (x) => Math.min(g(x, -0.3), g(x, 0.3), g(x)), mat = () => { const r = R(); return r < 0.45 ? c.ruin : r < 0.8 ? c.coral : c.ruinPale; };
  const row = (r, z, d, h, lo, hi) => { const len = Math.abs(foot - end) - r * STEP; for (let s = R() * -0.2; s < len - 0.06;) { const q = Math.min(R.range(lo, hi), len - s + 0.05), x = end + way * (s + q / 2); s += q; k.add(mat(), stone(R, q - 0.012, h, d + R.range(-0.03, 0.03)), x, low(x) + r * ROW + h / 2 - (r ? 0 : 0.03), z + R.range(-0.015, 0.015), R.range(-0.03, 0.03), R.range(-0.05, 0.05), R.range(-0.025, 0.025)); } };
  for (let r = 0; r < ROWS; r++) for (const z of [-0.155, 0.155]) row(r, z, 0.32, ROW + 0.014, 0.24, 0.5); row(ROWS, 0, 0.66, CAP, 0.34, 0.62);
  const n = Math.round(LONG / 0.42); for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n) * LONG, x = end + way * s, r = Math.min(ROWS, Math.floor((LONG - s) / STEP)), top = low(x) + (r === ROWS ? ROWS * ROW + CAP : (r + 1) * ROW); k.solid(LONG / n, 0.62, x, 0, top, low(x) - 0.5); }
  rubble(k, c.coral, R, 16, w.mid, 0, LONG + 1.2, 2.2, g, { min: 0.08, max: 0.26 }); k.finish(level.scene); level.fade(k.group, 0, 330);
  const a = end + way * 0.3, b = foot - way * (ROWS * STEP + 0.3); return { ...w, k, y, lo: Math.min(a, b), hi: Math.max(a, b), top: (x) => y + low(x) + ROWS * ROW + CAP };
}
/** What stands in front of it: the white post, as high as it has to be, and the red beacon on its three legs. */
function ahead(level, w, seed) {
  const { c, paint } = level.town.mats, H = level.heightAt, R = rng(seed), eye = w.top(0) + EYE, [bx, bz] = from(w, w.far), by = H(bx, bz), [px, pz] = from(w, w.post), py = H(px, pz), high = lerp(eye, by + BEACON + 0.25, w.post / w.far) - py;
  const P = new TownKit(level.physics, { x: px, y: py, z: pz, yaw: w.yaw }), white = paint(0xf1eee4, 0.2); P.add(white, boxGeo(0.21, high + 0.5, 0.21, 1, true), 0, (high - 0.5) / 2, 0); P.add(white, new THREE.ConeGeometry(0.175, 0.1, 4).rotateY(Math.PI / 4), 0, high + 0.05, 0); rubble(P, c.coral, R, 22, 0, 0, 0.9, 0.9, 0.02, { min: 0.12, max: 0.3 }); P.cylinder(0, 0, 0.13, high, -0.5); P.finish(level.scene); level.fade(P.group, 0, 420);
  const B = new TownKit(level.physics, { x: bx, y: by, z: bz, yaw: w.yaw + Math.PI }), red = [paint(0xb02c20, 0.45), paint(0xa32a1f, 0.8), paint(0xb93a2a, 0.35)], lo = BEACON - 1.75, hi = BEACON + 1.75, W = 4.8, g = (x, z) => { const p = B.world(x, 0, z); return H(p.x, p.z) - by; }, n = 13, h = (hi - lo) / n;
  for (let i = 0; i < n; i++) { const y = lo + (i + 0.5) * h, l = W * (1 - (i + 0.5) / n) + 0.16; B.add(red[Math.floor(R() * 3)], boxGeo(l + R.range(-0.05, 0.05), h - 0.028, 0.03, 1, true), R.range(-0.02, 0.02), y, 0.09 + R.range(-0.006, 0.006), 0, 0, R.range(-0.006, 0.006)); }
  for (const s of [-1, 1]) { B.beam(c.weathered, [s * 1.62, g(s * 1.62, 0) - 0.4, 0], [s * 0.06, hi + 0.1, 0], 0.13, 0.13); B.cylinder(s * 1.55, 0, 0.14, 1.4, -0.5, 'nocam'); } B.beam(c.weathered, [0, g(0, -2.4) - 0.4, -2.4], [0, hi - 0.5, -0.1], 0.13, 0.13); B.cylinder(0, -2.2, 0.14, 1.2, -0.5, 'nocam'); B.beam(c.grey, [-1.35, 1.5, 0.02], [1.35, 1.5, 0.02], 0.05, 0.12); B.beam(c.grey, [-1.25, lo + 0.1, -0.02], [1.25, lo + 0.1, -0.02], 0.05, 0.12);
  for (const [x, z] of [[-1.6, 0], [1.6, 0], [0, -2.4]]) rubble(B, c.coral, R, 12, x, z, 0.8, 0.8, g, { min: 0.14, max: 0.36 }); B.finish(level.scene); level.fade(B.group, 0, 760); return { post: new V(px, py + high, pz), beacon: new V(bx, by + BEACON, bz) };
}

/** Brass in three draws, each thinner than the one before, and brown leather round the thickest part. It lies along z, and she looks in where z is less than 0. */
function glass(level) {
  const g = new THREE.Group(), brass = new THREE.MeshStandardMaterial({ color: 0xb98d3e, metalness: 0.92, roughness: 0.3, envMap: level.env, envMapIntensity: 1.1 }), skin = plain(0x4a2a17, 0.62, { envMap: level.env, envMapIntensity: 0.4 }), turn = (q, mat, n = 40) => piece(new THREE.LatheGeometry(q.map((v) => new THREE.Vector2(...v)), n).rotateX(HALF), mat, g);
  const ring = (r, z, l = 0.014) => [[r - 0.004, z], [r, z + 0.002], [r + 0.002, z + l / 2], [r, z + l - 0.002], [r - 0.004, z + l]]; turn([[0.0335, 0.07], [0.0345, 0.072], [0.0345, 0.288], [0.0335, 0.29]], skin);
  turn([[0.031, 0.055], ...ring(0.037, 0.056, 0.016), [0.034, 0.072]], brass); turn([[0.034, 0.284], ...ring(0.0375, 0.285, 0.03), [0.034, 0.316], [0.031, 0.312], [0.030, 0.296], [0.0005, 0.296]], brass); turn([[0.0285, -0.075], [0.0285, 0.062]], brass); turn([[0.0285, -0.074], ...ring(0.0315, -0.082, 0.012), [0.0285, -0.069]], brass); turn([[0.0235, -0.2], [0.0235, -0.07]], brass);
  turn([[0.0235, -0.198], ...ring(0.0265, -0.207, 0.011), [0.0235, -0.195]], brass); turn([[0.0185, -0.30], [0.0185, -0.195]], brass); turn([[0.0185, -0.296], [0.0225, -0.303], [0.0255, -0.314], [0.0255, -0.319], [0.021, -0.321], [0.008, -0.312], [0.0005, -0.312]].reverse(), brass); return g;
}
/** The box: four slabs in the sand, and a flat stone on top that can be pushed. */
function chest(level) {
  const y = level.heightAt(BOX.x, BOX.z), yaw = -0.7, k = new TownKit(level.physics, { x: BOX.x, y, z: BOX.z, yaw }), { c } = level.town.mats, R = rng(77), W = 0.53, D = 0.31, T = 0.11, H = 0.3; for (const s of [-1, 1]) { k.add(s > 0 ? c.ruin : c.coral, stone(R, W * 2 + T, H + 0.2, T), 0, (H - 0.2) / 2, s * D); k.solid(W * 2 + T, T, 0, s * D, H, -0.3); k.add(c.ruin, stone(R, T, H + 0.18, D * 2 - T + 0.02), s * W, (H - 0.2) / 2, 0); k.solid(T, D * 2, s * W, 0, H, -0.3); }
  k.add(c.ruinPale, stone(R, W * 2, 0.06, D * 2), 0, 0.02, 0); k.solid(W * 2, D * 2, 0, 0, 0.05, -0.3); rubble(k, c.coral, R, 14, 0, 0, 2.6, 2.0, 0, { min: 0.07, max: 0.2 }); k.finish(level.scene); level.fade(k.group, 0, 260);
  const lid = new TownKit(null, { x: BOX.x, y: y + H + 0.045, z: BOX.z, yaw }); lid.add(c.ruin, stone(R, W * 2 + 0.24, 0.1, D * 2 + 0.2)); lid.finish(level.scene); level.fade(lid.group, 0, 260); const shut = level.physics.loose(() => k.solid(W * 2 + 0.24, D * 2 + 0.2, 0, 0, H + 0.09, H - 0.02)); return { k, y, yaw, H, D, W, lid: lid.group, shut, at: new V(BOX.x, y + H, BOX.z) };
}
/** Old sailcloth in the box, with folds in it. */
function rag() { const g = new THREE.PlaneGeometry(0.88, 0.44, 44, 24).rotateX(-HALF), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = smooth(0.13, 0.21, Math.abs(z)) * 0.07 + smooth(0.36, 0.44, Math.abs(x)) * 0.05; p.setY(i, e + 0.02 * noise2(x * 13 + z * 5, z * 9 + 4) + 0.012 * noise2(x * 31, z * 25 + 9)); } g.computeVertexNormals(); return g; }

/** What the board shows, for the card. */
const CARD = `<svg class="pass" viewBox="0 0 480 270" role="img" aria-label="Three low walls on three hills. In front of each stands a white post, and further away a red beacon. Three lines run over them and cross at a box beside a pond."><rect width="480" height="270" rx="6" fill="#a98a5e"/><g stroke="#7d6340" stroke-width="2" opacity=".55"><path d="M0 68H480M0 136H480M0 203H480"/></g><path d="M290 22c60-14 130-6 164 24 18 24-20 46-70 44-34 0-54 14-90 4-40-12-44-60-4-72z" fill="#8fa9b4" stroke="#33505c" stroke-width="3"/>
<g stroke="#b3261b" stroke-width="3.5" stroke-dasharray="9 7" fill="none"><path d="M92 214L352 100M88 74L404 126M420 226L306 86"/></g>${[[92, 214, -24], [88, 74, 9], [420, 226, 232]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-9" y="-26" width="13" height="52" rx="3" fill="#e6dcc6" stroke="#3a2a18" stroke-width="3"/><path d="M-9-9h13M-9 9h13" stroke="#3a2a18" stroke-width="2"/><circle cx="40" r="6" fill="#fffdf4" stroke="#3a2a18" stroke-width="3"/></g>`).join('')}
${[[226, 156], [214, 95], [377, 173]].map(([x, y]) => `<path d="M${x} ${y - 17}l16 27h-32z" fill="#b3261b" stroke="#3a2a18" stroke-width="3" stroke-linejoin="round"/>`).join('')}<g transform="translate(332 111)"><rect x="-17" y="-11" width="34" height="22" rx="2" fill="#e6dcc6" stroke="#3a2a18" stroke-width="3.5"/><path d="M-17-3h34" stroke="#3a2a18" stroke-width="2.5"/></g></svg>`;

/** What one sees through it: a round picture, and black around it. */
function tube() {
  const e = document.createElement('div'), hole = 'M0 -47A47 47 0 0 1 0 47A47 47 0 0 1 0 -47Z'; e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'position:fixed;inset:0;opacity:0;transition:opacity .2s;pointer-events:none'; e.innerHTML = `<svg width="100%" height="100%" viewBox="-100 -56 200 112" preserveAspectRatio="xMidYMid meet"><defs><radialGradient id="spy" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="47"><stop offset=".72" stop-color="#0a0806" stop-opacity="0"/><stop offset=".93" stop-color="#0a0806" stop-opacity=".45"/><stop offset="1" stop-color="#0a0806" stop-opacity=".95"/></radialGradient></defs><path fill="url(#spy)" d="${hole}"/><path fill="#060504" fill-rule="evenodd" d="M-900 -900H900V900H-900Z${hole}"/><circle r="47.6" fill="none" stroke="#5d4522" stroke-width="1.1"/></svg>`;
  const h = document.getElementById('hud'); h.parentNode.insertBefore(e, h); return e;
}

export class Marks extends Spot {
  constructor(level) {
    super(level, 'marks', BOARD.x, BOARD.z); this.on = null; this.dark = 0; const { c } = level.town.mats;
    this.walls = WALLS.map((w, i) => { const q = wall(level, w, 300 + i * 7); return Object.assign(q, ahead(level, q, 500 + i * 7), { mark: new V(w.x, q.top(0) + 0.3, w.z) }); });
    const B = (this.plank = new TownKit(level.physics, { x: this.at.x, y: this.at.y, z: this.at.z, yaw: BOARD.yaw })); for (const s of [-1, 1]) { B.add(c.weathered, boxGeo(0.085, 1.35, 0.075, 1, true), s * 0.44, 0.42, -0.05, 0, 0, s * 0.02); B.cylinder(s * 0.44, -0.05, 0.07, 1.05, -0.3, 'nocam'); } for (let i = 0; i < 4; i++) B.add(i % 2 ? c.grey : c.weathered, boxGeo(1.18 + (i % 3) * 0.02, 0.168, 0.026, 1, true), (i % 2) * 0.012, 0.42 + i * 0.172, 0, 0, 0, (i - 1.5) * 0.003); B.solid(1.2, 0.1, 0, 0, 1.03, 0.3, 0, 'nocam'); B.finish(level.scene); board(B.group, 'lookout', 1.12, 0.66, 0, 0.678, 0.0145); level.fade(B.group, 0, 150);
    this.box = chest(level); this.push = this.has || this.set ? 3 : 0; this.slid = this.push; this.lidAt = this.box.lid.position.clone(); this.g = glass(level); this.cloth = piece(rag(), plain(0x8d8468, 0.95, { side: THREE.DoubleSide }), level.scene, this.box.at.x, this.box.y + 0.065, this.box.at.z); this.cloth.rotation.y = this.box.yaw; level.fade(this.cloth, 0, 60); level.scene.add(this.g); if (this.push) level.physics.drop(this.box.shut);
    this.#fork(); this.#lay(); this.#lid(0); this.#draw(); this.#quest();
  }
  get begun() { return this.game.noted('wm_on'); } get has() { return this.game.noted('wm_box'); } get set() { return this.game.noted('wm_set'); } get over() { return this.game.noted('wm_done'); }
  get left() { return this.walls.filter((w) => !this.game.noted(DONE(w))); }

  /** Two forked sticks on the wall of the lookout, where the spyglass used to lie, and a flat stone to sit on behind them. */
  #fork() {
    const S = site('lookout'), L = this.level, { c, cloth } = L.town.mats, y = L.heightAt(S.x, S.z), k = new TownKit(L.physics, { x: S.x, y, z: S.z, yaw: S.yaw }), X = 2.2, Z = 2.3, p = k.world(X, 0, Z), top = Math.max(L.physics.ground(p.x, p.z, y + 2).y - y, 0.3), R = rng(5), s = k.world(X, 0, Z - 0.92), sy = L.heightAt(s.x, s.z) - y; this.seaward = S.yaw; const at = (this.rest0 = top + 0.27);
    for (const z of [-0.13, 0.16]) { k.beam(c.weathered, [X, top - 0.25, Z + z], [X, at - 0.075, Z + z], 0.036, 0.036); for (const q of [-1, 1]) k.beam(c.weathered, [X, at - 0.09, Z + z], [X + q * 0.062, at + 0.035, Z + z], 0.026, 0.026); }
    k.add(c.ruinPale, stone(R, 0.62, 0.3, 0.5), X, sy + 0.09, Z - 0.92); k.solid(0.6, 0.48, X, Z - 0.92, sy + 0.24, sy - 0.3); k.finish(L.scene); L.fade(k.group, 0, 160); const rope = piece(lash(0.02, 0.006, 4), plain(0x9c8458, 0.95), L.scene); rope.position.copy(k.world(X, at - 0.12, Z - 0.13)); rope.rotation.y = S.yaw; L.fade(rope, 0, 60);
    this.stand = k.world(X, at, Z + 0.02); this.seat = k.world(X, sy + 0.24, Z - 0.92);
  }
  /** Where the spyglass is now: in the box, with her, or on the two sticks. */
  #lay() { const g = this.g, b = this.box; g.visible = !this.has || this.set; if (this.set) { g.position.copy(this.stand); g.rotation.set(0, this.seaward, 0, 'YXZ'); } else { g.position.set(b.at.x, b.y + 0.135, b.at.z); g.rotation.set(0, b.yaw + HALF + 0.12, 0, 'YXZ'); } }
  /** The stone on the box goes sideways with every push, tips over the edge with the third, and then leans against the box. */
  #lid(dt) { const b = this.box; this.slid = dt ? damp(this.slid, this.push, 7, dt) : this.push; const u = Math.min(this.slid, 2) * 0.17, f = smooth(2, 3, this.slid), g = b.lid, k = this.away || 1; g.position.copy(b.k.world(0, b.H + 0.045 - f * 0.17, k * (u + f * 0.24))); g.rotation.set(k * f * 1.02, b.yaw, 0, 'YXZ'); }
  /** The lines on both of her maps, see minimap.js. */
  #draw() { const all = this.has ? [] : this.walls.filter((w) => this.game.noted(DONE(w))); this.level.bearings = all.map((w) => [[w.x, w.z], from(w, w.to + 110)]); const m = this.level.chart; if (m) m.at.x = 1e9; }

  #quest() {
    const G = this.game, L = this.level; L.log.add({ watch: true, id: 'b_marks', act: 'marks', title: 'The spyglass from the lookout', from: 'An old board on Taylor’s Hill', about: 'The spyglass is in a stone box. Three walls show where the box is: on each of them, find the spot where the white post is in front of the red beacon. Every time you get a line on your map, and the box is where the lines cross.', offer: () => this.greeted && !this.begun, take: () => this.#begin(), begun: () => this.begun, done: () => this.over,
      count: () => [this.has ? 3 : 3 - this.left.length, 3], list: () => [...this.walls.map((w) => ({ text: big(PLACE[w.id].join('')), done: G.noted(DONE(w)) })), { text: 'The stone box beside the pond, where the lines cross', done: this.has }, { text: 'Bring the spyglass back to the lookout and look through it', done: this.over }],
      next: () => { const w = this.#next(); return this.set ? 'Look through the spyglass at the lookout, and watch the water' : this.has ? 'Put the spyglass back on the two forked sticks beside the iron pots, at the lookout on Taylor’s Hill' : w ? `Walk along ${PLACE[w.id][0]} until the white post is in front of the red beacon` : 'Go to where the three lines cross on your map. The box is there, on the sand beside the pond'; },
      marks: () => (this.has ? [{ x: this.stand.x, z: this.stand.z, near: 3, label: 'The lookout' }] : this.left.length ? this.#by().map((w) => ({ x: w.x, z: w.z, near: 5, label: 'A low wall' })) : [{ x: BOX.x, z: BOX.z, near: 3, label: 'Where the lines cross' }]) });
  }
  #by() { const p = this.cat.pos; return this.left.sort((a, b) => flat(a, p) - flat(b, p)); }
  #next() { return this.#by()[0]; }
  #begin() { const G = this.game; if (this.begun) return; G.note('wm_on'); this.level.log.moved('b_marks'); }
  markers() { const L = [{ pos: this.at.clone().setY(this.at.y + 0.9), label: 'An old board' }]; for (const w of this.walls) L.push({ pos: w.mark, label: 'A low wall' }); if (this.begun) L.push(this.has ? { pos: this.stand, label: 'Two forked sticks' } : { pos: this.box.at, label: 'A stone box' }); return L; }

  // ---- What she can do ----
  target(p) {
    if (p.host || !p.grounded) return null; const G = this.game, d = flat(p.pos, this.at); if (d < 2.6) return { pos: tmp.copy(this.at).setY(this.at.y + 0.8).clone(), label: 'Read the board', range: 2.8, act: () => this.#read() };
    const b = this.box; if (!this.has && flat(p.pos, b.at) < 1.9 && Math.abs(p.pos.y - b.y) < 0.8) return this.push < 3 ? { pos: b.at, label: 'Push the stone', range: 2.1, act: () => this.#shove(p) } : this.slid > 2.8 ? { pos: this.g.position, label: 'Take the spyglass', range: 2.1, act: () => this.#take(p) } : null;
    if (flat(p.pos, this.stand) < 1.7 && Math.abs(p.pos.y - this.seat.y) < 1.2) { if (this.set) return this.rest > 0 ? null : { pos: this.stand, label: 'Look through the spyglass', range: 1.8, weight: 0.1, act: () => this.#look(p) }; if (this.has) return { pos: this.stand, label: 'Put the spyglass on the sticks', range: 1.8, weight: 0.3, act: () => this.#put(p) }; }
    if (this.rest > 0) return null; for (const w of this.walls) { const u = this.#side(w, p.pos), z = tmp2.z; if (Math.abs(z) > 2.2 || u < w.lo - 1 || u > w.hi + 1) continue; const x = clamp(u, w.lo, w.hi); return { pos: w.k.world(x, w.top(x) - w.y + 0.25, 0), label: 'Walk along the wall', range: 3.2, act: () => this.#mount(p, w, x) }; } return null;
  }
  /** How far to the left of the right spot she is, and in tmp2.z how far in front of the wall. */
  #side(w, q) { const x = q.x - w.x, z = q.z - w.z, s = Math.sin(w.yaw), c = Math.cos(w.yaw); tmp2.z = x * s + z * c; return x * c - z * s; }
  #read() {
    const G = this.game, first = !this.begun; this.greeted = true; G.found({ icon: 'spyglass', title: 'The spyglass from this lookout', text: 'It is in a stone box. To find the box, go to the three walls on the three hills. On each wall, stand where the white post is in front of the red beacon. The box is where the three lines cross.', art: CARD, then: () => { this.#begin(); if (this.has || !first) return; this.level.later(0.8, () => G.hud.hint('The first wall is right behind this board. The other two are on your map (B)', 7)); } });
  }
  #shove(p) {
    const G = this.game, b = this.box; this.#begin(); p.yaw = Math.atan2(b.at.x - p.pos.x, b.at.z - p.pos.z); p.swat(); if (!this.push) { const x = p.pos.x - b.at.x, z = p.pos.z - b.at.z; this.away = x * Math.sin(b.yaw) + z * Math.cos(b.yaw) > 0 ? -1 : 1; } /* away from her */ this.push++; this.level.later(0.1, () => { G.audio.hiss({ f0: 420, f1: 240, t: 0.55, g: 0.26, q: 0.7 }); G.audio.hiss({ f0: 1500, f1: 900, t: 0.4, g: 0.05, q: 1.2 }); G.particles.dust(tmp.copy(b.at), 5); });
    if (this.push === 3) { this.level.physics.drop(b.shut); this.level.later(0.42, () => { G.audio.thud(); G.particles.dust(b.k.world(0, 0.05, 0.5 * this.away), 9); }); }
  }
  #take(p) {
    const G = this.game, L = this.level; p.swat(); G.note('wm_box'); L.log.moved('b_marks'); this.#lay(); this.#draw(); this.earn(4, 'A spyglass', this.box.at); G.audio.gain(5); G.particles.sparkle(tmp.copy(this.box.at), 20, [2.4, 1.9, 1], 0.5);
    L.later(0.7, () => G.found({ icon: 'spyglass', title: 'The spyglass', text: 'Brass and leather, and still clear when you look through it. It belongs on the two forked sticks beside the iron pots, at the lookout on Taylor’s Hill.' }));
  }
  #put(p) { const G = this.game; p.swat(); G.note('wm_set'); this.level.log.moved('b_marks'); this.level.later(0.12, () => { this.#lay(); G.audio.tone({ f: 1900, f1: 1840, t: 0.25, g: 0.05 }); G.audio.hiss({ f0: 900, t: 0.06, g: 0.1 }); G.particles.sparkle(this.stand, 12, [2.4, 1.9, 1], 0.35); }); this.rest = 0.7; }

  // ---- On a wall ----
  #mount(p, w, x) { const near = w.hi > -w.lo ? 1.7 : -1.7; /* never right on the spot: she has to look for it */ if (Math.abs(x) < 1.3 && !this.game.noted(DONE(w))) x = Math.sign(x) * near > 0 || (x < 0 ? -w.lo : w.hi) < 1.7 ? near : -near; this.on = w; this.u = x; this.t = 0; this.v = 0; this.hit = 0; this.lost = 0; this.held = 0; this.start = p.pos.clone(); this.exit = 'Jump down'; const e = w.beacon, a = w.k.world(x, 0, 0); this.view = { yaw: Math.atan2(e.x - a.x, e.z - a.z) + Math.PI, pitch: 0, dist: BACK, fov: 18, dip: 0.28, look: new V(a.x, w.top(x) + EYE, a.z) }; p.attach(this); this.game.audio.jump(); this.#begin(); }
  #look(p) { this.on = 'glass'; this.t = 0; this.start = p.pos.clone(); this.exit = 'Step back'; this.blew = 0; this.near = 0; this.view = { yaw: this.seaward + Math.PI, pitch: 0.01, dist: 0.12, fov: 50, dip: 0.12, look: new V() }; p.attach(this); }
  control(dt, p, input, mv) { return this.on === 'glass' ? this.#watch(dt, p, input, mv) : this.#walk(dt, p, input, mv); }
  #walk(dt, p, input, mv) {
    const w = this.on, G = this.game, r = G.rig, t = (this.t += dt), done = G.noted(DONE(w)), s = Math.sin(w.yaw), c = Math.cos(w.yaw), side = mv.x * c - mv.z * s, fore = mv.x * s + mv.z * c, up = smooth(0, 0.45, t), slow = done ? 1 : lerp(0.42, 1, smooth(0.35, 1.5, Math.abs(this.u))); input.lookX *= 0.25; input.lookY *= 0.25;
    let want = t > 0.5 && !this.hit && Math.abs(side) > 0.25 ? Math.sign(side) * 1.9 * slow : 0; if (!want && !done && !this.hit && t > 0.6 && Math.abs(this.u) < 0.3) { want = clamp(-this.u * 4, -0.5, 0.5); if (Math.abs(this.u) < 0.01) want = 0; } this.v = damp(this.v, want, 11, dt); this.u = clamp(this.u + this.v * dt, w.lo, w.hi); if (this.u === w.lo || this.u === w.hi) this.v = 0;
    w.k.world(this.u, 0, 0); const at = w.k.world(this.u, w.top(this.u) - w.y, 0), g = this.level.physics.ground(at.x, at.z, at.y + 0.25).y; at.y = Math.abs(g - at.y) < 0.2 ? g : at.y; if (up < 1) { p.pos.lerpVectors(this.start, at, up); p.pos.y += Math.sin(up * Math.PI) * 0.4; } else p.pos.set(at.x, damp(p.pos.y, at.y, 14, dt), at.z);
    const go = Math.abs(this.v) > 0.12; p.yaw = dampAngle(p.yaw, go ? w.yaw + Math.sign(this.v) * HALF : w.yaw, go ? 9 : 5, dt); p.pose = up < 1 ? 'rise' : go ? 'walk' : this.still > 0.6 ? 'sit' : 'stand'; this.still = go ? 0 : (this.still || 0) + dt; p.hostSpeed = p.speed = Math.abs(this.v); p.grounded = true;
    // The view goes along with her, always toward the beacon, so that the post in front of it moves from one side to the other
    const V0 = this.view, e = w.beacon, L = V0.look; L.set(p.pos.x, w.top(this.u) + EYE, p.pos.z); const dx = e.x - L.x, dz = e.z - L.z; V0.yaw = Math.atan2(dx, dz) + Math.PI; V0.pitch = Math.atan2(L.y - e.y, Math.hypot(dx, dz)); V0.fov = this.hit && t - this.hit < 1.7 ? 11 : 18; if (t < 0.9) { r.yaw = dampAngle(r.yaw, V0.yaw, 7, dt); r.pitch = damp(r.pitch, V0.pitch, 7, dt); } else { r.yaw = V0.yaw + clamp(wrapAngle(r.yaw - V0.yaw), -0.5, 0.5); r.pitch = clamp(r.pitch, -0.2, 0.3); }
    if (t > 0.7 && !this.said && !done) { this.said = true; G.hud.hint('Walk along the wall until the white post is in front of the red beacon', 6); }
    if (!done && !this.hit) this.#aim(dt, w, go); if (this.hit && t - this.hit > 1.7 && !this.told) { this.told = true; this.#after(w); }
    this.held = Math.abs(fore) > 0.6 && t > 0.8 ? this.held + dt : 0; if (t > 0.5 && (input.hit('jump') || input.hit('act') || this.held > 0.25)) { const k = this.held && fore < 0 ? -1 : 1; p.yaw = w.yaw + (k > 0 ? 0 : Math.PI); p.vel.set(Math.sin(p.yaw) * 2.6, 2.4, Math.cos(p.yaw) * 2.6); return false; } return true;
  }
  /** Is the post in front of the beacon, seen from where the camera really is? Then it has to stay there for a moment. */
  #aim(dt, w, go) {
    const c = this.game.camera.position, a = wrapAngle(Math.atan2(w.post.x - c.x, w.post.z - c.z) - Math.atan2(w.beacon.x - c.x, w.beacon.z - c.z)), G = this.game; this.fit = Math.abs(a) < NEAR && Math.abs(this.u) < 0.4 && this.t > 1 && !go ? (this.fit || 0) + dt : 0; this.lost += dt; if (this.lost > 13) { this.lost = 0; G.hud.hint(this.u > 0 ? 'The right spot is further to the right' : 'The right spot is further to the left', 5); }
    if (this.fit < 0.45) return; this.hit = this.t; this.told = false; this.fit = 0; G.note(DONE(w)); this.level.log.moved('b_marks'); this.#draw(); const n = 3 - this.left.length; [0, 7, 12].forEach((k, i) => G.audio.tone({ f: 392 * 2 ** ((k + n * 2) / 12), t: 0.9, g: 0.07, delay: i * 0.12, wet: 1, type: 'triangle' })); this.earn(3, ['The first line', 'The second line', 'The third line'][n - 1], tmp.copy(this.cat.pos).setY(this.cat.pos.y + 0.4)); this.cat.happy = 2;
  }
  #after() { const G = this.game, n = this.left.length; if (this.has) return; G.hud.hint(n === 2 ? 'There is a line on your map now (B). Two more walls' : n === 1 ? 'The second line is on your map (B). One more wall' : 'All three lines are on your map (B). The box is where they cross, on the sand beside the pond', 8); }

  // ---- Through the spyglass ----
  #watch(dt, p, input, mv) {
    const G = this.game, t = (this.t += dt), r = G.rig, V0 = this.view, W = this.level.afar.whale, u = smooth(0, 0.5, t), base = this.seaward; input.lookX *= 0.2; input.lookY *= 0.2; p.pos.lerpVectors(this.start, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.2; p.pose = u < 1 ? 'rise' : 'sit'; p.hostSpeed = p.speed = 0; p.grounded = true;
    const want = base + Math.PI, up = t > 1.6 && (W.state === 'blow' || W.state === 'jump') && r.idle > 0.5, far = flat(W, p.pos); if (up) { r.yaw = dampAngle(r.yaw, Math.atan2(W.x - p.pos.x, W.z - p.pos.z) + Math.PI, 0.9, dt); r.pitch = damp(r.pitch, Math.atan2(this.stand.y - SEA - 4, far), 0.9, dt); } /* the view follows the whale, as long as she does not turn it herself */ if (t < 1.1) { r.yaw = dampAngle(r.yaw, want, 6, dt); r.pitch = damp(r.pitch, 0.012, 6, dt); } else { r.yaw = want + clamp(wrapAngle(r.yaw - want), -0.75, 0.75); r.pitch = clamp(r.pitch, -0.04, 0.12); } V0.yaw = r.yaw; V0.pitch = r.pitch; const a = wrapAngle(r.yaw - want), y = base + (t < 1.1 ? 0 : a); this.g.rotation.y = damp(this.g.rotation.y, y, 12, dt); p.yaw = dampAngle(p.yaw, base + a * 0.6, 8, dt); V0.look.set(this.stand.x + Math.sin(y) * 0.5, this.stand.y + 0.03, this.stand.z + Math.cos(y) * 0.5); this.near = damp(this.near, up ? 1 : 0, 1.1, dt); V0.fov = t > 0.45 ? lerp(8.5, 5.2, this.near) : 50;
    if (t > 0.1 && !this.tube) { this.tube = tube(); requestAnimationFrame(() => { if (this.tube) this.tube.style.opacity = 1; }); G.audio.hiss({ f0: 1500, f1: 2400, t: 0.14, g: 0.05, q: 2 }); } if (t > 0.12) this.g.visible = false;
    if (t > 1.6 && !this.called) { this.called = true; this.level.afar.call(); if (!this.over) G.hud.hint('Watch the water, because there are whales out there', 5); } if (this.called && W.state === 'blow' && W.blew > this.blew) { if (!this.blew && !this.over) G.hud.hint('A spout! Keep watching', 4); this.blew = W.blew; } if (W.state === 'jump' && W.seen > SEEN && !this.saw) { this.saw = true; this.level.later(2.6, () => this.#end()); } if (W.state === 'down') this.blew = 0;
    if (t > 1.2 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) { const s = base + Math.PI + 0.35; p.vel.set(Math.sin(s) * 1.8, 2.6, Math.cos(s) * 1.8); return false; } return true;
  }
  #end() { const G = this.game; if (this.over) return; G.note('wm_done'); this.level.log.ended?.('b_marks'); this.earn(5, 'The lookout has its spyglass back', this.stand); G.audio.gain(8); this.level.later(2.2, () => G.hud.hint('The spyglass stays here. You can look through it whenever you like', 6)); }

  released(p) { this.on = null; this.view = null; this.rest = 0.5; this.said = false; this.saw = false; p.hostSpeed = 0; const e = this.tube; this.tube = null; if (e) { e.style.opacity = 0; setTimeout(() => e.remove(), 400); } if (this.called) { this.called = false; this.level.afar.call(false); } this.#lay(); }
  update(dt) { this.rest -= dt; if (!this.begun) this.greet(15, 'There is an old board beside the iron pots', 5); if (Math.abs(this.slid - this.push) > 0.002) this.#lid(dt); }
}
