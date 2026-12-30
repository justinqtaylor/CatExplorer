import * as THREE from 'three';
import { clamp, smooth, wrapAngle } from '../../core/util.js';
import { STOPS, isOpen } from './stops.js';
import { COAST, ISLETS, MOLE, PONDS, RUNWAY_ENDS, SALINA, WAYS } from './truth.js';
import { BARS, WALLS } from './salt.js';
import { PLANS } from './homes.js';
import { SITES } from './sites.js';
import { PLACES, ROAD, roadZ } from './layout.js';
import { hornMark } from './corn/mark.js';

// The map of the island. A round one in the corner that turns with her, so that up is always where she looks, and the big one in the menu, see bigmap.js.
// Both are drawn from the same outlines as the land itself, so everything is where it really is. Canvas x is metres inland, canvas y metres to the south.

const SHOWN = new Set(['whitehouse', 'warehouse', 'church', 'brown', 'society', 'shed', 'cottageA', 'cottageB', 'cottageC', 'reefhouse', 'reefunder', 'raker', 'hideaway', 'store', 'power', 'airport', 'school', 'divers', 'willy']), SMALLER = { raker: [2.9, 2.1], reefhouse: [4.9, 3.8], reefunder: [2.8, 6.8], hideaway: [6, 3], store: [5.25, 3.25], church: [5, 10], airport: [12, 6], power: [9, 8], school: [11.9, 4.1] };
const ROOF = { tinFaded: '#c4574a', tinRust: '#a8704f', tinOld: '#bd9484' }, C = { sea: '#2f8fc0', shelf: '#4db9cf', shoal: '#8adcd8', sand: '#f0e2c0', land: '#d9cf9f', salt: '#c3a9b4', wall: '#f3ecdc', road: '#fffaf0', house: '#fffdf8', pin: '#6d3ba3', line: 'rgba(70,56,38,.55)' };
/** The places with a name: what it is called, where, on which side of that point the words are (0 is on it), and how near she has to come to have been there. `big`: a whole town, `salt`: anywhere on the walls and causeways between the salt ponds. */
export const NAMES = [['Little Bluff', 572, -88, -1, 34], ['Deane\u2019s Dock', 45, -20, -1, 34], ['Brown House', 30, 20, -1, 26], ['St. John\u2019s Church', -104, 25, -1, 30], ['Salt Raker House', -535, 24, -1, 26], ['White House', -859, 21, -1, 32], ['Pirates Hideaway', -1463, 122, -1, 26], ['Power station', -1800, 116, -1, 45], ['Balfour Town', 190, 190, 1, 130, 'big'], ['Town Salina', -480, 560, 0, 0, 'salt'], ['Airport', 520, 1390, 1, 0, 'field'], ['South Creek', -2230, 640, 1, 150], ['Taylor\u2019s Hill', 648, 2150, 1, 40], ['Long Bay', 40, 1890, 1, 260], ['North East Point', 1950, 2850, -1, 170],
  // New ones go at the end: where she has been is remembered by number
  ['North Bay', 905, 215, -1, 45], ['Whale House Bay', 1000, 2460, 1, 40], ['Grey Salina', 993, 2044, 0, 260], ['Pilchard Hole Salina', -2300, 487, -1, 45], ['South Wells', -2942, 262, -1, 34], ['The little store', -1508, 152, 1, 14], ['The school', -653, -6, -1, 22], ['Salt Cay Divers', 75.4, -1, -1, 16], ['Willy\u2019s Place', -8, -8.8, -1, 13]];
const DOWN = [...NAMES.entries()].sort((a, b) => b[1][1] - a[1][1]);   // from north to south, so that the names beside the west coast do not cross
const TAU = Math.PI * 2, dir = new THREE.Vector3();

const line = (p, pts, close) => { pts.forEach(([x, z], i) => (i ? p.lineTo(z, -x) : p.moveTo(z, -x))); if (close) p.closePath(); return p; }, many = (list, close) => list.reduce((p, l) => line(p, l, close), new Path2D());

export class MiniMap {
  constructor(level) {
    this.level = level; this.game = level.game; this.t = 0; this.at = { x: 1e9, z: 0, a: 0, y: 0 };
    this.land = many([COAST, ...ISLETS], true); this.shore = line(new Path2D(), COAST, true); this.salt = many([SALINA, ...PONDS.filter((p) => p.id !== 'runway').map((p) => p.p)], true);
    this.dams = many(WALLS); this.banks = new Map(); for (const { half, p } of BARS) this.banks.set(half, line(this.banks.get(half) || new Path2D(), p));
    const street = []; for (let x = ROAD.x0; x <= ROAD.x1; x += 12) street.push([x, roadZ(x)]); this.roads = many([street, ...Object.values(WAYS).filter((w) => w.road).map((w) => w.p)]); this.tracks = many(Object.values(WAYS).filter((w) => !w.road).map((w) => w.p)); this.runway = line(new Path2D(), RUNWAY_ENDS); this.mole = line(new Path2D(), MOLE); this.dock = line(new Path2D(), [[PLACES.dock.x, PLACES.dock.z0], [PLACES.dock.x, PLACES.dock.z1]]);
    this.houses = new Map(); for (const s of SITES) { const home = s.plan != null; if (!home && !SHOWN.has(s.id)) continue; const [w, d] = home ? [s.w, s.d] : SMALLER[s.id] || [s.hw * 0.8, s.hd * 0.8], c = Math.cos(s.yaw), n = Math.sin(s.yaw), col = ROOF[home ? PLANS[s.plan].roof : { brown: 'tinRust', school: 'tinFaded' }[s.id]] || C.house; if (!this.houses.has(col)) this.houses.set(col, new Path2D()); line(this.houses.get(col), [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [s.x + u * c + v * n, s.z - u * n + v * c]), true); }
    this.box = [1e9, -1e9, 1e9, -1e9]; for (const [x, z] of COAST) { const b = this.box; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); }
    this.small = document.createElement('div'); this.small.id = 'minimap'; this.small.innerHTML = '<canvas aria-hidden="true"></canvas><i aria-hidden="true" hidden></i>'; document.getElementById('hud').append(this.small);
  }
  /** Draws the island round (x, z), k pixels to the metre, turned by a. `r`: how many of them make one on the page. */
  #draw(g, w, h, x, z, k, a, r) {
    const px = r / k, fill = (c, p) => { g.fillStyle = c; g.fill(p, 'evenodd'); }, stroke = (c, wide, p) => { g.strokeStyle = c; g.lineWidth = wide; g.stroke(p); };
    g.save(); g.fillStyle = C.sea; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(-a); g.scale(k, k); g.translate(-z, x); g.lineJoin = g.lineCap = 'round';
    stroke(C.shelf, 300, this.shore); stroke(C.shoal, 90, this.shore); fill(C.land, this.land); g.save(); g.clip(this.land); stroke(C.sand, 44, this.shore); g.restore();
    fill(C.salt, this.salt); for (const [half, p] of this.banks) stroke(C.land, half * 2, p); stroke(C.wall, Math.max(1.3, 0.7 * px), this.dams); stroke('#a59a86', Math.max(5, 1.5 * px), this.mole); stroke('#a59a86', Math.max(4, 1.5 * px), this.dock);
    stroke(C.sand, Math.max(2, 0.8 * px), this.tracks); stroke(C.line, Math.max(4.6, 2.2 * px) + 1.4 * px, this.roads); stroke(C.road, Math.max(4.6, 2.2 * px), this.roads); g.lineCap = 'butt'; stroke('#8c8880', 22, this.runway); for (const [c, p] of this.houses) { fill(c, p); if (k > 0.5 * r) stroke(C.line, 0.9 * px, p); } const pool = this.level.pool; if (pool) fill('#46bcd6', (this.basin ||= line(new Path2D(), pool.outline, true)));
    // The long round, while she is at it, see wide/round.js
    const way = this.level.course; if (way) { const p = (this.course ||= line(new Path2D(), way, true)); stroke('rgba(255,250,236,.8)', Math.max(2, 4.4 * px), p); g.setLineDash([7 * px, 5 * px]); stroke('#2f6ea8', Math.max(1, 2.2 * px), p); g.setLineDash([]); }
    // The lines she has found from the three walls, see wide/marks.js
    const found = this.level.bearings; if (found?.length) { g.lineCap = 'round'; const p = new Path2D(); for (const l of found) line(p, l); stroke('rgba(255,250,236,.85)', Math.max(2, 5 * px), p); g.setLineDash([9 * px, 7 * px]); stroke('#b8391f', Math.max(1, 2.4 * px), p); g.setLineDash([]); } g.restore();
  }
  /** Somebody on the island who could still go along with her, or nothing: { pos, label } */
  get #buddy() { return this.level.toys.find((t) => t.buddy)?.markers()[0]; }
  /** The baby donkeys she could ride. Not the one that is lost, somebody is looking for that one, and not the one she is sitting on. */
  get #foals() { const F = this.level.town?.folk?.foals; return F ? F.list.filter((a) => a !== F.lost && a !== F.rider) : []; }
  /** Where she is, pointing where she goes, `a` from the top. */
  #cat(g, x, y, a, s) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.quadraticCurveTo(0, s * 0.32, -s * 0.72, s * 0.8); g.closePath(); g.fillStyle = '#e4572e'; g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.26; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
  /** The way out, or with `ask` something that somebody would like to know: that one has a red heart, because places she has been to are gold as well. */
  #gold(g, x, y, r, ask) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#ffd25a'; g.strokeStyle = '#7a4a10'; g.lineWidth = r * 0.35; g.stroke(); g.fill(); if (ask) { g.beginPath(); g.arc(x, y, r * 0.48, 0, TAU); g.fillStyle = '#b8391f'; g.fill(); } }
  /** Where she wants to go herself, see aim.js: a pin that stands on the place. `rim`: only its head, for the edge of the small map. */
  #pin(g, x, y, s, rim) { g.save(); g.translate(x, y); g.lineJoin = 'round'; g.beginPath(); if (rim) g.arc(0, 0, s, 0, TAU); else { g.arc(0, -s * 2.1, s, Math.PI * 0.86, Math.PI * 0.14); g.lineTo(0, 0); g.closePath(); } g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.62; g.stroke(); g.fillStyle = C.pin; g.fill(); g.beginPath(); g.arc(0, rim ? 0 : -s * 2.1, s * 0.36, 0, TAU); g.fillStyle = '#fffaf0'; g.fill(); g.restore(); }
  #fit(c, w, h) { const r = Math.min(3, devicePixelRatio || 1) * (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui')) || 1), W = Math.round(w * r), H = Math.round(h * r); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.style.width = w + 'px'; c.style.height = h + 'px'; return r; }
  update(dt) {
    const G = this.game, p = G.player, on = G.settings.map !== false; if (this.small.hidden === on) { this.small.hidden = !on; this.at.x = 1e9; } this.t += dt; if (!on || this.t < 1 / 30) return; const B = this.#buddy;
    // Up is where the camera looks
    G.camera.getWorldDirection(dir); const a = Math.atan2(dir.z, dir.x), q = p.host?.view?.pos || p.pos, o = this.at, far = clamp((p.speed || 0) - 7, 0, 12) / 12; this.wide = (this.wide ?? 1) + (1 + far * 0.9 - (this.wide ?? 1)) * Math.min(1, this.t * 1.2); if (Math.hypot(q.x - o.x, q.z - o.z) < 0.15 && Math.abs(wrapAngle(a - o.a)) < 0.008 && Math.abs(wrapAngle(p.yaw - o.y)) < 0.03 && o.b === this.level.beacon && o.s === this.level.aim.spot && !!B === o.pal && !(this.t > 0.2 && this.#foals.length)) return;
    this.t = 0; o.x = q.x; o.z = q.z; o.a = a; o.y = p.yaw; o.b = this.level.beacon; o.s = this.level.aim.spot; o.pal = !!B; const S = 172, c = this.small.firstChild, r = this.#fit(c, S, S), g = c.getContext('2d'), M = S * r, k = (M / 230) / this.wide, R = M / 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, M, M); g.save(); g.beginPath(); g.arc(R, R, R - 3 * r, 0, TAU); g.clip(); this.#draw(g, M, M, q.x, q.z, k, a, r); g.restore();
    g.beginPath(); g.arc(R, R, R - 3 * r, 0, TAU); g.strokeStyle = 'rgba(38,28,16,.85)'; g.lineWidth = 5 * r; g.stroke(); g.strokeStyle = '#e2b45a'; g.lineWidth = 2 * r; g.stroke();
    // The way out, once it is open, and whoever could go along with her: at the edge as long as that is far away, and further in where the N is
    const nx = R + Math.sin(-a) * (R - 13 * r), ny = R - Math.cos(-a) * (R - 13 * r), put = (to, rim) => { const dx = (to.z - q.z) * k, dy = -(to.x - q.x) * k, cs = Math.cos(-a), sn = Math.sin(-a), l = Math.max(1, Math.hypot(dx, dy)), X = (dx * cs - dy * sn) / l, Y = (dx * sn + dy * cs) / l, at = Math.min(l, R - rim * r), off = Math.hypot(R + X * at - nx, R + Y * at - ny) / r, m = at - 24 * r * smooth(24, 9, off); return [R + X * m, R + Y * m]; };
    // Baby donkeys as small dots. If none is on the map, the nearest one shows at the edge, on the side where it is
    const near = this.#foals.map((f) => [Math.hypot(f.pos.x - q.x, f.pos.z - q.z), f.pos]).sort((u, v) => u[0] - v[0]), foal = (x, y, s) => { g.beginPath(); g.arc(x, y, s, 0, TAU); g.fillStyle = '#7a4a26'; g.strokeStyle = '#fffaf0'; g.lineWidth = 1.5 * r; g.fill(); g.stroke(); }; for (const [i, [d, at]] of near.entries()) if (d * k < R - 9 * r) foal(...put(at, 9), 3.4 * r); else if (!i && d < 700) foal(...put(at, 9), 2.7 * r);
    const horn = this.level.corn?.mark; if (horn) hornMark(g, ...put(horn, 12), 4.6 * r); // see corn/, nothing before it is hers
    const b = this.level.beacon; if (b && b.quest !== 'spot') this.#gold(g, ...put(b.pos, 12), 5.5 * r, b.quest); const own = this.level.aim.spot; if (own) this.#pin(g, ...put(own, 12), 5.5 * r, true); const e = this.small.lastChild; e.hidden = !B; if (B) { const [X, Y] = put(B.pos, 11); e.style.left = X / r + 'px'; e.style.top = Y / r + 'px'; }
    g.beginPath(); g.arc(nx, ny, 9 * r, 0, TAU); g.fillStyle = 'rgba(38,28,16,.85)'; g.fill(); g.fillStyle = '#fff3cf'; g.font = `600 ${12 * r}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 0.5 * r);
    this.#cat(g, R, R, Math.PI / 2 - p.yaw - a, 9 * r);
  }
  /** Where the middle of the island is, how wide and how high it is with the sea around it, in metres, and how far one can look about. */
  get whole() { const [x0, x1, z0, z1] = this.box; return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 - 260, w: z1 - z0 + 1500, h: x1 - x0 + 420, box: this.box }; }
  /** The big map on `c`, w by h: `v` = { x, z, k } is what is in the middle of it and how many pixels a metre takes, north is at the top. `hot`: the stop or the quest that is pointed at.
   *  Returns what can be pointed at: [{ x, y, stop }, { x, y, quest }, { x, y, place }, { x, y, own }]. */
  paint(c, w, h, v, hot) {
    const r = this.#fit(c, w, h), g = c.getContext('2d'), M = c.width, N = c.height, k = v.k * (M / w), L = this.level, p = this.game.player, to = (x, z) => [M / 2 + (z - v.z) * k, N / 2 - (x - v.x) * k], spots = [], seen = (X, Y, m = 40) => X > -m * r && X < M + m * r && Y > -m * r && Y < N + m * r;
    g.setTransform(1, 0, 0, 1, 0, 0); this.#draw(g, M, N, v.x, v.z, k, 0, r); g.textBaseline = 'middle'; g.lineJoin = 'round'; const f = clamp(h / 40, 14, 19) * r, say = (t, x, y, size, align = 'center', style = 'italic') => { g.font = `${style} ${size}px "Palatino Linotype", Palatino, Georgia, serif`; g.textAlign = align; g.strokeStyle = 'rgba(255,250,236,.85)'; g.lineWidth = size * 0.26; g.strokeText(t, x, y); g.fillStyle = '#3a2412'; g.fillText(t, x, y); }, dot = (x, y, been) => { g.beginPath(); g.arc(x, y, 4.2 * r, 0, TAU); g.fillStyle = been ? '#ffd25a' : 'rgba(255,250,236,.75)'; g.strokeStyle = '#3a2412'; g.lineWidth = 1.5 * r; g.fill(); g.stroke(); };
    let last = -1e9; for (const [i, [t, x, z, side, , kind]] of DOWN) {
      const [X, y] = to(x, z), big = kind === 'big', out = side < 0 ? 22 * r : 10 * r; let Y = y; if (side < 0 && z < 500) { if (y < -f) continue; Y = Math.max(y, last + f * 1.25); last = Y; if (Y - y > 2 * r || v.k < 0.2) { g.beginPath(); g.moveTo(X, y); g.lineTo(X - out + 3 * r, Y); g.strokeStyle = 'rgba(58,36,18,.7)'; g.lineWidth = r; g.stroke(); } } if (!seen(X, y, 300)) continue;
      const px = side ? X : X - f * (t.length * 0.25 + 0.6), pl = NAMES[i]; if (hot === pl) this.#ring(g, px, y, 11 * r); dot(px, y, L.been?.has(i)); spots.push({ x: px / r, y: y / r, place: pl }); say(t, X + side * out, Y, f * (big ? 1.25 : 1), side < 0 ? 'right' : side > 0 ? 'left' : 'center', big ? '600' : 'italic');
    }
    // The title makes room as soon as she looks closer
    const far = clamp((0.16 - v.k) / 0.04); if (far > 0) { g.globalAlpha = far; say('Salt Cay', f * 1.6, f * 2.2, f * 2.2, 'left', '600'); say('Turks and Caicos Islands', f * 1.65, f * 4, f, 'left'); g.globalAlpha = 1; }
    const long = [1000, 500, 200, 100, 50, 20].find((m) => m * v.k < 130) || 20, km = long * k, sx = f * 1.6, sy = N - f * 2.5; g.strokeStyle = '#3a2412'; g.lineWidth = 1.6 * r; g.beginPath(); g.moveTo(sx, sy - 5 * r); g.lineTo(sx, sy); g.lineTo(sx + km, sy); g.lineTo(sx + km, sy - 5 * r); g.stroke(); say(`${long} meters`, sx, sy - f, f * 0.85, 'left'); say('Map data: OpenStreetMap contributors', sx, N - f * 1.1, f * 0.72, 'left', 'normal');
    const [ax, ay] = [M - f * 2, f * 2.6]; g.beginPath(); g.moveTo(ax, ay - f * 1.5); g.lineTo(ax + f * 0.5, ay + f * 0.3); g.lineTo(ax, ay); g.lineTo(ax - f * 0.5, ay + f * 0.3); g.closePath(); g.fillStyle = '#3a2412'; g.fill(); say('N', ax, ay + f * 1.1, f * 1.1, 'center', '600');
    for (const s of STOPS) { if (!isOpen(s, this.game)) continue; const [X0, Y0] = to(s.x, s.z), X = X0 + (s.side ?? 1) * 18 * r, Y = Y0 + (s.down || 0) * r; if (!seen(X, Y)) continue; if (s.hidden && v.k > 0.16) say(s.name, X + 14 * r, Y, f, 'left'); if (hot === s) this.#ring(g, X, Y, 19 * r); this.#ears(g, X, Y, (hot === s ? 11 : 8.5) * r); spots.push({ x: X / r, y: Y / r, stop: s }); }
    const horn = L.corn?.mark; if (horn) { const [X, Y] = to(horn.x, horn.z); if (seen(X, Y, 200)) { hornMark(g, X, Y, 6 * r); say('The donkeycorn', X + 13 * r, Y, f, 'left'); } }
    // What somebody has asked her for: a heart where it is, or a circle to search in
    const mine = L.log.followed, list = [...new Set([...L.log.active, mine, L.log.shown])].filter(Boolean).flatMap((q) => L.log.marks(q).map((m) => ({ ...m, q }))).sort((a, b) => (a.q === mine) - (b.q === mine));
    for (const m of list) {
      const [X, Y] = to(m.x, m.z), on = m.q === mine || hot === m.q; if (m.r) { const R = Math.max(m.r * k, 11 * r); if (!seen(X, Y, R / r)) continue; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fillStyle = on ? 'rgba(255,196,60,.42)' : 'rgba(255,210,90,.2)'; g.strokeStyle = on ? '#b8391f' : 'rgba(122,74,16,.75)'; g.lineWidth = (on ? 2.4 : 1.4) * r; g.fill(); g.stroke(); }
      if (!seen(X, Y)) continue; if (!m.r || !on) this.#gold(g, X, Y, (on ? 8.5 : 6.5) * r, true); spots.push({ x: X / r, y: Y / r, quest: m.q });
    }
    const pal = this.#buddy; if (pal) { const [X, Y] = to(pal.pos.x, pal.pos.z); if (seen(X, Y)) { const R = 30 * r, s = g.createRadialGradient(X, Y, 0, X, Y, R); s.addColorStop(0, 'rgba(214,255,120,.95)'); s.addColorStop(0.35, 'rgba(150,240,70,.6)'); s.addColorStop(1, 'rgba(120,230,60,0)'); g.fillStyle = s; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill(); g.beginPath(); g.arc(X, Y, 7 * r, 0, TAU); g.fillStyle = '#d8ff7a'; g.strokeStyle = '#2f5a12'; g.lineWidth = 2.2 * r; g.fill(); g.stroke(); say('Might come along with you', X + 13 * r, Y - f * 1.05, f * 0.9, 'left'); const q = L.log.get('o_anole'); if (q && !spots.some((k) => k.quest === q)) spots.push({ x: X / r, y: Y / r, quest: q }); } }
    const own = L.aim.spot; if (own) { // the straight way there, and the pin
      const from = p.host?.view?.pos || p.pos, [X, Y] = to(own.x, own.z), [U, W] = to(from.x, from.z); g.save(); g.setLineDash([7 * r, 6 * r]); g.lineCap = 'round'; for (const [c, wide] of [['rgba(255,250,236,.9)', 5], [C.pin, 2.4]]) { g.strokeStyle = c; g.lineWidth = wide * r; g.beginPath(); g.moveTo(U, W); g.lineTo(X, Y); g.stroke(); } g.restore();
      if (hot === own) this.#ring(g, X, Y - 15 * r, 18 * r); this.#pin(g, X, Y, 8 * r); spots.push({ x: X / r, y: Y / r - 15, own });
    }
    const b = L.beacon; if (b && !b.quest) this.#gold(g, ...to(b.pos.x, b.pos.z), 7 * r); const at = p.host?.view?.pos || p.pos, [X, Y] = to(at.x, at.z); this.#ring(g, X, Y, 18 * r); this.#cat(g, X, Y, Math.PI / 2 - p.yaw, 11 * r); g.font = `600 ${f}px Georgia, serif`; const wide = g.measureText('You are here').width + 16 * r; g.beginPath(); g.roundRect(X + 15 * r, Y + 8 * r, wide, f * 1.7, f); g.fillStyle = '#e4572e'; g.fill(); g.fillStyle = '#fffaf0'; g.textAlign = 'left'; g.fillText('You are here', X + 23 * r, Y + 8 * r + f * 0.88); return spots;
  }
  #ring(g, x, y, s) { g.beginPath(); g.arc(x, y, s, 0, TAU); g.fillStyle = 'rgba(255,250,236,.35)'; g.strokeStyle = '#e4572e'; g.lineWidth = s * 0.13; g.fill(); g.stroke(); }
  /** Where donkeys wait: a head with long ears. */
  #ears(g, x, y, s) { g.save(); g.translate(x, y); g.fillStyle = '#6b4a30'; g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.5; for (const paint of [() => g.stroke(), () => g.fill()]) { for (const e of [-1, 1]) { g.beginPath(); g.ellipse(e * s * 0.52, -s * 0.95, s * 0.24, s * 0.78, e * 0.3, 0, TAU); paint(); } g.beginPath(); g.ellipse(0, s * 0.2, s * 0.6, s * 0.9, 0, 0, TAU); paint(); } g.fillStyle = '#d9c7ae'; g.beginPath(); g.ellipse(0, s * 0.72, s * 0.42, s * 0.34, 0, 0, TAU); g.fill(); g.restore(); }
  dispose() { this.small.remove(); }
}
