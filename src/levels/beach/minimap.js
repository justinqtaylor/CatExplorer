import * as THREE from 'three';
import { clamp, wrapAngle } from '../../core/util.js';
import { STOPS } from './stops.js';
import { COAST, ISLETS, MOLE, PONDS, RUNWAY_ENDS, SALINA, WAYS } from './truth.js';
import { BARS, WALLS } from './salt.js';
import { PLANS } from './homes.js';
import { SITES } from './sites.js';
import { PLACES, ROAD, roadZ } from './layout.js';

// The map of the island. A round one in the corner that turns with her, so that up is always where she looks, and the whole island on a sheet as long as the key is held.
// Both are drawn from the same outlines as the land itself, so everything is where it really is. Canvas x is metres inland, canvas y metres to the south.

const SHOWN = new Set(['whitehouse', 'warehouse', 'church', 'brown', 'society', 'shed', 'cottageA', 'cottageB', 'cottageC', 'cottageD', 'raker', 'hideaway', 'power', 'airport']), SMALLER = { raker: [2.9, 2.1], hideaway: [6, 3], church: [5, 10], airport: [12, 6], power: [9, 8] };
const ROOF = { roof: '#c4574a', tinRust: '#a8704f', tinOld: '#b9b3a6' }, C = { sea: '#2f8fc0', shelf: '#4db9cf', shoal: '#8adcd8', sand: '#f0e2c0', land: '#d9cf9f', salt: '#c3a9b4', wall: '#f3ecdc', road: '#fffaf0', house: '#fffdf8', line: 'rgba(70,56,38,.55)' };
/** The places with a name: what it is called, where, on which side of that point the words are (0 is on it), and how near she has to come to have been there. `big`: a whole town, `salt`: anywhere on the walls and causeways between the salt ponds. */
export const NAMES = [['Little Bluff', 572, -88, -1, 34], ['Deane\u2019s Dock', 45, -20, -1, 34], ['Brown House', 30, 20, -1, 26], ['St. John\u2019s Church', -104, 25, -1, 30], ['Salt Raker House', -535, 24, -1, 26], ['White House', -859, 21, -1, 32], ['Pirates Hideaway', -1463, 122, -1, 26], ['Power station', -1800, 116, -1, 45], ['Balfour Town', 190, 190, 1, 130, 'big'], ['Town Salina', -480, 560, 0, 0, 'salt'], ['Airport', 520, 1390, 1, 0, 'field'], ['South Creek', -2230, 640, 1, 150], ['Taylor\u2019s Hill', 648, 2150, 1, 40], ['Long Bay', 40, 1890, 1, 260], ['North East Point', 1950, 2850, -1, 170],
  // New ones go at the end: where she has been is remembered by number
  ['North Bay', 905, 215, -1, 45], ['Whale House Bay', 1000, 2460, 1, 40], ['Grey Salina', 993, 2044, 0, 260], ['Pilchard Hole Salina', -2300, 487, -1, 45], ['South Wells', -2942, 262, -1, 34]];
const DOWN = [...NAMES.entries()].sort((a, b) => b[1][1] - a[1][1]);   // from north to south, so that the names beside the west coast do not cross
const TAU = Math.PI * 2, dir = new THREE.Vector3();

const line = (p, pts, close) => { pts.forEach(([x, z], i) => (i ? p.lineTo(z, -x) : p.moveTo(z, -x))); if (close) p.closePath(); return p; }, many = (list, close) => list.reduce((p, l) => line(p, l, close), new Path2D());

export class MiniMap {
  constructor(level) {
    this.level = level; this.game = level.game; this.t = 0; this.at = { x: 1e9, z: 0, a: 0, y: 0 };
    this.land = many([COAST, ...ISLETS], true); this.shore = line(new Path2D(), COAST, true); this.salt = many([SALINA, ...PONDS.filter((p) => p.id !== 'runway').map((p) => p.p)], true);
    this.dams = many(WALLS); this.banks = new Map(); for (const { half, p } of BARS) this.banks.set(half, line(this.banks.get(half) || new Path2D(), p));
    const street = []; for (let x = ROAD.x0; x <= ROAD.x1; x += 12) street.push([x, roadZ(x)]); this.roads = many([street, ...Object.values(WAYS).filter((w) => w.road).map((w) => w.p)]); this.tracks = many(Object.values(WAYS).filter((w) => !w.road).map((w) => w.p)); this.runway = line(new Path2D(), RUNWAY_ENDS); this.mole = line(new Path2D(), MOLE); this.dock = line(new Path2D(), [[PLACES.dock.x, PLACES.dock.z0], [PLACES.dock.x, PLACES.dock.z1]]);
    this.houses = new Map(); for (const s of SITES) { const home = s.plan != null; if (!home && !SHOWN.has(s.id)) continue; const [w, d] = home ? [s.w, s.d] : SMALLER[s.id] || [s.hw * 0.8, s.hd * 0.8], c = Math.cos(s.yaw), n = Math.sin(s.yaw), col = ROOF[home ? PLANS[s.plan].roof : s.id === 'brown' ? 'tinRust' : ''] || C.house; if (!this.houses.has(col)) this.houses.set(col, new Path2D()); line(this.houses.get(col), [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [s.x + u * c + v * n, s.z - u * n + v * c]), true); }
    this.box = [1e9, -1e9, 1e9, -1e9]; for (const [x, z] of COAST) { const b = this.box; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); }
    const hud = document.getElementById('hud'); this.small = document.createElement('div'); this.small.id = 'minimap'; this.small.innerHTML = '<canvas aria-hidden="true"></canvas>'; this.sheet = document.createElement('div'); this.sheet.id = 'sheet'; this.sheet.className = 'frame'; this.sheet.hidden = true; this.sheet.innerHTML = '<canvas role="img" aria-label="Map of Salt Cay"></canvas>'; hud.append(this.small, this.sheet);
    this.key = document.createElement('div'); this.key.innerHTML = '<kbd>B</kbd>Map of the island'; document.getElementById('keys').lastElementChild?.before(this.key);
  }
  /** Draws the island round (x, z), k pixels to the metre, turned by a. */
  #draw(g, w, h, x, z, k, a) {
    const px = 1 / k, fill = (c, p) => { g.fillStyle = c; g.fill(p, 'evenodd'); }, stroke = (c, wide, p) => { g.strokeStyle = c; g.lineWidth = wide; g.stroke(p); };
    g.save(); g.fillStyle = C.sea; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(-a); g.scale(k, k); g.translate(-z, x); g.lineJoin = g.lineCap = 'round';
    stroke(C.shelf, 300, this.shore); stroke(C.shoal, 90, this.shore); fill(C.land, this.land); g.save(); g.clip(this.land); stroke(C.sand, 44, this.shore); g.restore();
    fill(C.salt, this.salt); for (const [half, p] of this.banks) stroke(C.land, half * 2, p); stroke(C.wall, Math.max(1.3, 0.7 * px), this.dams); stroke('#a59a86', Math.max(5, 1.5 * px), this.mole); stroke('#a59a86', Math.max(4, 1.5 * px), this.dock);
    stroke(C.sand, Math.max(2, 0.8 * px), this.tracks); stroke(C.line, Math.max(4.6, 2.2 * px) + 1.4 * px, this.roads); stroke(C.road, Math.max(4.6, 2.2 * px), this.roads); g.lineCap = 'butt'; stroke('#8c8880', 22, this.runway); for (const [c, p] of this.houses) { fill(c, p); if (k > 0.5) stroke(C.line, 0.9 * px, p); } g.restore();
  }
  /** Where she is, pointing where she goes, `a` from the top. */
  #cat(g, x, y, a, s) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.quadraticCurveTo(0, s * 0.32, -s * 0.72, s * 0.8); g.closePath(); g.fillStyle = '#e4572e'; g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.26; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
  /** The way out, or with `ask` something that somebody would like to know: that one has a red heart, because places she has been to are gold as well. */
  #gold(g, x, y, r, ask) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#ffd25a'; g.strokeStyle = '#7a4a10'; g.lineWidth = r * 0.35; g.stroke(); g.fill(); if (ask) { g.beginPath(); g.arc(x, y, r * 0.48, 0, TAU); g.fillStyle = '#b8391f'; g.fill(); } }
  #fit(c, w, h) { const r = Math.min(3, devicePixelRatio || 1) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1), W = Math.round(w * r), H = Math.round(h * r); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.style.width = w + 'px'; c.style.height = h + 'px'; return r; }
  update(dt) {
    const G = this.game, p = G.player, on = G.settings.map !== false && !this.open; if (this.small.hidden === on) { this.small.hidden = !on; this.at.x = 1e9; } this.t += dt; if (!on || this.t < 1 / 30) return;
    // Up is where the camera looks
    G.camera.getWorldDirection(dir); const a = Math.atan2(dir.z, dir.x), q = p.host?.view?.pos || p.pos, o = this.at, far = clamp((p.speed || 0) - 7, 0, 12) / 12; this.wide = (this.wide ?? 1) + (1 + far * 0.9 - (this.wide ?? 1)) * Math.min(1, this.t * 1.2); if (Math.hypot(q.x - o.x, q.z - o.z) < 0.15 && Math.abs(wrapAngle(a - o.a)) < 0.008 && Math.abs(wrapAngle(p.yaw - o.y)) < 0.03 && o.b === this.level.beacon) return;
    this.t = 0; o.x = q.x; o.z = q.z; o.a = a; o.y = p.yaw; o.b = this.level.beacon; const S = 172, c = this.small.firstChild, r = this.#fit(c, S, S), g = c.getContext('2d'), M = S * r, k = (M / 230) / this.wide, R = M / 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, M, M); g.save(); g.beginPath(); g.arc(R, R, R - 3 * r, 0, TAU); g.clip(); this.#draw(g, M, M, q.x, q.z, k, a); g.restore();
    g.beginPath(); g.arc(R, R, R - 3 * r, 0, TAU); g.strokeStyle = 'rgba(38,28,16,.85)'; g.lineWidth = 5 * r; g.stroke(); g.strokeStyle = '#e2b45a'; g.lineWidth = 2 * r; g.stroke();
    // The way out, once it is open, also when it is further than the edge
    const b = this.level.beacon; if (b) { const dx = (b.pos.z - q.z) * k, dy = -(b.pos.x - q.x) * k, cs = Math.cos(-a), sn = Math.sin(-a), l = Math.hypot(dx, dy), m = Math.min(1, (R - 12 * r) / Math.max(l, 1)); this.#gold(g, R + (dx * cs - dy * sn) * m, R + (dx * sn + dy * cs) * m, 5.5 * r, b.quest); }
    const nx = R + Math.sin(-a) * (R - 13 * r), ny = R - Math.cos(-a) * (R - 13 * r); g.beginPath(); g.arc(nx, ny, 9 * r, 0, TAU); g.fillStyle = 'rgba(38,28,16,.85)'; g.fill(); g.fillStyle = '#fff3cf'; g.font = `600 ${12 * r}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 0.5 * r);
    this.#cat(g, R, R, Math.PI / 2 - p.yaw - a, 9 * r);
  }
  /** The whole island, north at the top. */
  show(on) {
    if (on === !!this.open) return; this.open = on; this.sheet.hidden = !on; this.sheet.parentNode.classList.toggle('mapped', on); if (!on) return;
    const ui = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1, [x0, x1, z0, z1] = this.box, W0 = z1 - z0 + 1650, H0 = x1 - x0 + 330, h = Math.min(innerHeight / ui - 74, ((innerWidth / ui - 74) * H0) / W0), w = (h * W0) / H0, c = this.sheet.firstChild, r = this.#fit(c, Math.round(w), Math.round(h)), g = c.getContext('2d'), M = c.width, N = c.height, k = M / W0, cz = (z0 + z1) / 2 - 220, cx = (x0 + x1) / 2, p = this.game.player, to = (x, z) => [M / 2 + (z - cz) * k, N / 2 - (x - cx) * k];
    g.setTransform(1, 0, 0, 1, 0, 0); this.#draw(g, M, N, cx, cz, k, 0); g.textBaseline = 'middle'; g.lineJoin = 'round'; const f = Math.max(11, Math.min(17, h / 46)) * r, say = (t, x, y, size, align = 'center', style = 'italic') => { g.font = `${style} ${size}px "Palatino Linotype", Palatino, Georgia, serif`; g.textAlign = align; g.strokeStyle = 'rgba(255,250,236,.85)'; g.lineWidth = size * 0.26; g.strokeText(t, x, y); g.fillStyle = '#3a2412'; g.fillText(t, x, y); };
    let last = -1e9; const been = this.level.been; for (const [i, [t, x, z, side, , kind]] of DOWN) { let [X, Y] = to(x, z); const big = kind === 'big', out = side < 0 ? 22 * r : 10 * r; const dot = [X, Y]; if (side < 0 && z < 500) { const y = Y; Y = Math.max(Y, last + f * 1.25); last = Y; g.beginPath(); g.moveTo(X, y); g.lineTo(X - out + 3 * r, Y); g.strokeStyle = 'rgba(58,36,18,.7)'; g.lineWidth = r; g.stroke(); } if (side) { g.beginPath(); g.arc(...dot, 4.2 * r, 0, TAU); g.fillStyle = been?.has(i) ? '#ffd25a' : 'rgba(255,250,236,.75)'; g.strokeStyle = '#3a2412'; g.lineWidth = 1.5 * r; g.fill(); g.stroke(); } else { const w = f * (t.length * 0.25 + 0.6); g.beginPath(); g.arc(X - w, Y, 4.2 * r, 0, TAU); g.fillStyle = been?.has(i) ? '#ffd25a' : 'rgba(255,250,236,.75)'; g.strokeStyle = '#3a2412'; g.lineWidth = 1.5 * r; g.fill(); g.stroke(); } say(t, X + side * out, Y, f * (big ? 1.25 : 1), side < 0 ? 'right' : side > 0 ? 'left' : 'center', big ? '600' : 'italic'); }
    say('Salt Cay', f * 1.6, f * 2.4, f * 2.4, 'left', '600'); say('Turks and Caicos Islands', f * 1.65, f * 4.3, f, 'left'); const km = 500 * k, sy = N - f * 1.5, sx = M - f * 1.6; g.strokeStyle = '#3a2412'; g.lineWidth = 1.6 * r; g.beginPath(); g.moveTo(sx - km, sy - 5 * r); g.lineTo(sx - km, sy); g.lineTo(sx, sy); g.lineTo(sx, sy - 5 * r); g.stroke(); say('500 meters', sx - km / 2, sy - f * 0.95, f * 0.85); say('Map data: OpenStreetMap contributors', f * 1.6, N - f * 1.3, f * 0.72, 'left', 'normal');
    const [ax, ay] = [M - f * 2.4, f * 3.4]; g.beginPath(); g.moveTo(ax, ay - f * 1.5); g.lineTo(ax + f * 0.5, ay + f * 0.3); g.lineTo(ax, ay); g.lineTo(ax - f * 0.5, ay + f * 0.3); g.closePath(); g.fillStyle = '#3a2412'; g.fill(); say('N', ax, ay + f * 1.1, f * 1.1, 'center', '600');
    for (const q of STOPS) { const [X, Y] = to(q.x, q.z); this.#ears(g, X + 18 * r, Y + (q.id === 'north' ? 10 : 0) * r, 8.5 * r); } const b = this.level.beacon; for (const q of this.level.quests?.list || []) if (this.level.quests.open(q)) this.#gold(g, ...to(q.x, q.z), 7 * r, true); if (b && !b.quest) this.#gold(g, ...to(b.pos.x, b.pos.z), 6 * r); this.#cat(g, ...to(p.pos.x, p.pos.z), Math.PI / 2 - p.yaw, 11 * r);
  }
  /** The shape of the island as a small picture, with a dot at (x, z). */
  icon(x, z) { const [x0, x1, z0, z1] = this.box, k = 56 / (x1 - x0), at = (q) => `${((q[1] - z0) * k + 3).toFixed(1)} ${((x1 - q[0]) * k + 3).toFixed(1)}`, pts = COAST.filter((_, i) => i % Math.ceil(COAST.length / 160) === 0); return `<svg viewBox="0 0 ${Math.ceil((z1 - z0) * k + 6)} 62" aria-hidden="true"><path d="M${pts.map(at).join('L')}Z" fill="#d9cf9d" stroke="#6fd0d8" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round"/><circle cx="${at([x, z]).split(' ')[0]}" cy="${at([x, z]).split(' ')[1]}" r="4.6" fill="#e4572e" stroke="#fffaf0" stroke-width="1.8"/></svg>`; }
  /** Where donkeys wait: a head with long ears. */
  #ears(g, x, y, s) { g.save(); g.translate(x, y); g.fillStyle = '#6b4a30'; g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.5; for (const paint of [() => g.stroke(), () => g.fill()]) { for (const e of [-1, 1]) { g.beginPath(); g.ellipse(e * s * 0.52, -s * 0.95, s * 0.24, s * 0.78, e * 0.3, 0, TAU); paint(); } g.beginPath(); g.ellipse(0, s * 0.2, s * 0.6, s * 0.9, 0, 0, TAU); paint(); } g.fillStyle = '#d9c7ae'; g.beginPath(); g.ellipse(0, s * 0.72, s * 0.42, s * 0.34, 0, 0, TAU); g.fill(); g.restore(); }
  dispose() { this.small.remove(); this.sheet.remove(); this.key.remove(); }
}
