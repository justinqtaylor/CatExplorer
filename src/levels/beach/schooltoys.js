import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU, wrapAngle } from '../../core/util.js';
import { canvasTexture } from '../../world/textures.js';
import { Toy } from '../toy.js';
import { BELL, BOARD, DESK, DESKS, F, GLOBE, MID, TABLE, TEACHER, WORK } from './town/school.js';
import { shard } from './town/schoolroom.js';
import { makeRangeCow } from '../../entities/island.js';

// What there is to do in the school while everybody is on holiday: a picture on the blackboard that is only dots as yet, the globe, a paper airplane on the desk of the teacher, nine desks to cross without touching the floor, a frame that somebody is putting sea glass around, and the bell in the yard.
// All places are in the frame of the school, see town/school.js: x to the right seen from the road, z toward the road, and here y counts from the floor.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), HALF = Math.PI / 2;
export const SCHOOL_ACTIVITIES = [{ id: 'school', name: 'The school', hint: 'The long house with the red roof, on the sea side of the street just north of Dunscombe Point. The door is open', cap: 33, again: true }];

/** What is remembered: the picture on the blackboard is finished, and so is the frame. */
const DRAWN = 'sch0', FRAMED = 'sch1', NOSED = 'sch2';
const give = (toy, n, label, pos) => { const a = toy.activity, G = toy.game, k = Math.min(n, a.cap - a.got), at = pos || G.player.pos; if (k > 0) return G.fulfill('school', k, label, at); G.hud.pop(0, label, at); return 0; };
/** The cat, or anything else, as seen from the school. */
const inside = (k, p, out = tmp) => { const dx = p.x - k.o.x, dz = p.z - k.o.z, c = Math.cos(k.yaw), s = Math.sin(k.yaw); return out.set(dx * c - dz * s, p.y - k.o.y - F, dx * s + dz * c); };

// ---------------------------------------------------------------- the blackboard

/** A whale, in metres on the board: from the left, from below. */
const DOTS = [[1.8, 0.24], [1.86, 0.36], [1.98, 0.44], [2.14, 0.48], [2.32, 0.47], [2.48, 0.42], [2.62, 0.35], [2.74, 0.31], [2.85, 0.36], [2.88, 0.46], [2.78, 0.55], [2.96, 0.52], [3.13, 0.57], [3.05, 0.44], [2.96, 0.33], [2.87, 0.22], [2.7, 0.14], [2.48, 0.09], [2.22, 0.07], [1.98, 0.1], [1.84, 0.16]], EACH = 4, HALTS = Math.floor(DOTS.length / EACH);
class Chalk extends Toy {
  exit = 'Hop off';
  constructor(level, S) {
    super(level, 'school'); this.S = S; this.k = S.k; this.cv = S.chalk.image; this.g = this.cv.getContext('2d'); this.u = this.cv.width / (2 * BOARD.half); this.done = 0; this.t = 0; this.pos = this.k.world(BOARD.x + 0.05, F + BOARD.y + 0.32, BOARD.half - 2.46); this.view = { yaw: this.k.yaw + HALF - 0.42, pitch: 0.12, dist: 2.1, look: this.k.world(BOARD.x + 0.2, F + BOARD.y + 0.2, BOARD.half - 2.35) };
    this.stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.055, 8), new THREE.MeshStandardMaterial({ color: 0xf6f4ec, roughness: 0.95 })); this.stick.visible = false; level.scene.add(this.stick); this.#board(); S.chalk.needsUpdate = true;
  }
  /** Where a point of the board is: u from the left, v from below. */
  #at(u, v, out = 0.03) { return this.k.world(BOARD.x + out, F + BOARD.y + v, BOARD.half - u); }
  #px(u, v) { return [u * this.u, this.cv.height - v * this.u]; }
  /** A stroke of chalk is never quite even. */
  #line(p, w = 7, color = '#f1efe6') { const { g } = this, R = rng(p.length * 7 + (p[0][0] * 90 | 0)); g.lineCap = g.lineJoin = 'round'; for (let s = 0; s < 3; s++) { g.strokeStyle = color; g.globalAlpha = s ? 0.4 : 0.62; g.lineWidth = w * (s ? 0.45 : 1); g.beginPath(); p.forEach(([u, v], i) => { const [x, y] = this.#px(u, v), a = x + (s ? R.range(-2, 2) : 0), b = y + (s ? R.range(-2, 2) : 0); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); } g.globalAlpha = 1; }
  #board() {
    const { g, cv } = this, w = cv.width, h = cv.height, R = rng(9); g.fillStyle = '#26382f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, a = R.range(80, 260), q = g.createRadialGradient(x, y, 0, x, y, a); q.addColorStop(0, `rgba(210,220,205,${R() * 0.05})`); q.addColorStop(1, 'rgba(210,220,205,0)'); g.save(); g.translate(x, y); g.scale(1, 0.4); g.translate(-x, -y); g.fillStyle = q; g.fillRect(x - a, y - a, 2 * a, 2 * a); g.restore(); }
    const say = (text, u, v, size, color = '#f1efe6', turn = -0.02) => { const [x, y] = this.#px(u, v); g.save(); g.translate(x, y); g.rotate(turn); g.font = `${size}px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`; g.textAlign = 'center'; for (let i = 0; i < 2; i++) { g.globalAlpha = i ? 0.35 : 0.85; g.fillStyle = color; g.fillText(text, i * 1.5, i); } g.restore(); g.globalAlpha = 1; };
    say('Merry Christmas', 0.82, 0.83, 62); say('See you in January', 0.82, 0.55, 46, '#f0d98a'); say('Join the dots', 2.45, 0.86, 50, '#a9d6e6', 0.015); this.#line([[0.35, 0.42], [1.3, 0.44]], 5, '#e79a8c');
    { const t = [[0.62, 0.12], [0.72, 0.2], [0.67, 0.2], [0.77, 0.28], [0.73, 0.28], [0.82, 0.37], [0.91, 0.28], [0.87, 0.28], [0.97, 0.2], [0.92, 0.2], [1.02, 0.12], [0.62, 0.12]]; this.#line(t, 6, '#9fd3a4'); this.#line([[0.82, 0.12], [0.82, 0.05]], 9, '#d8b07e'); }
    g.textAlign = 'center'; g.font = '600 21px Georgia, serif'; DOTS.forEach(([u, v], i) => { const [x, y] = this.#px(u, v), a = DOTS[(i + DOTS.length - 1) % DOTS.length], b = DOTS[(i + 1) % DOTS.length]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny); nx /= l; ny /= l; g.fillStyle = '#f6f4ec'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.fillStyle = '#c9cfc4'; g.fillText(String(i + 1), x + nx * 21, y - ny * 21 + 7); });
    if (this.game.noted(DRAWN)) { this.done = HALTS; this.#line([...DOTS, DOTS[0]]); this.#rest(); }
  }
  /** What the dots do not show: an eye, a mouth, and what it blows. */
  #rest() { const [x, y] = this.#px(1.98, 0.29); this.g.fillStyle = '#f1efe6'; this.g.beginPath(); this.g.arc(x, y, 6, 0, TAU); this.g.fill(); this.#line([[1.83, 0.2], [1.93, 0.19], [2.03, 0.215]], 5); this.#line([[2.3, 0.2], [2.38, 0.12], [2.47, 0.14], [2.42, 0.21]], 5); for (const s of [-1, 1]) this.#line([[2.14, 0.51], [2.14 + s * 0.015, 0.62], [2.14 + s * 0.06, 0.69], [2.14 + s * 0.12, 0.66]], 6, '#a9d6e6'); }
  markers() { return this.S.inside.ready && this.done < HALTS ? [{ pos: this.pos, label: 'The blackboard' }] : []; }
  target(p) { if (p.host || this.done >= HALTS || !p.grounded || !this.S.inside.ready) return null; const c = inside(this.k, p.pos); return c.x < BOARD.x + 1.15 && Math.abs(c.z) < BOARD.half + 0.3 && c.y < 0.35 && c.y > -0.1 ? { pos: this.pos, label: 'Join the dots', range: 2.6, weight: -0.3, act: () => this.#on(p) } : null; }
  #on(p) { this.from = p.pos.clone(); this.t = 0; this.go = 0; this.end = 0; this.at = this.done * EACH; this.asked = true; p.attach(this); this.game.hud.hint('Click to draw on to the next dots', 5); }
  /** The tip of the chalk, a: how many dots it has passed. */
  #tip(a) { const n = DOTS.length, i = Math.floor(a), p = DOTS[i % n], q = DOTS[(i + 1) % n], f = a - i; return [lerp(p[0], q[0], f), lerp(p[1], q[1], f)]; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), A = this.game.audio, last = this.done === HALTS - 1 ? DOTS.length : (this.done + 1) * EACH; if ((this.asked || (t > 0.5 && input.hit('act'))) && !this.go && !this.end) { this.go = 1; this.asked = false; }
    if (this.go && t > 0.45) {
      const was = this.at; this.at = Math.min(last, was + dt * 4.2); const a = this.#tip(was), b = this.#tip(this.at), P = [a]; if (Math.floor(this.at) > Math.floor(was)) { P.push(DOTS[Math.floor(this.at) % DOTS.length]); A.tone({ f: 620 + 26 * Math.floor(this.at), t: 0.05, g: 0.03, type: 'triangle' }); } P.push(b); this.#line(P); this.S.chalk.needsUpdate = true; if ((this.noise = (this.noise || 0) - dt) < 0) { this.noise = 0.11; A.hiss({ f0: 2300 + Math.random() * 900, f1: 3000, t: 0.1, g: 0.045, q: 3 }); const [u, v] = b; this.game.particles.burst(2, this.#at(u, v), () => { const q = this.#at(u, v, 0.05); return { x: q.x, y: q.y, z: q.z, vx: 0.1, vy: -0.1, vz: 0, g: -1.2, drag: 1, life: 0.5, size: 0.012, r: 0.95, gr: 0.95, b: 0.92, a: 0.7 }; }); }
      if (this.at >= last) { this.go = 0; this.done++; if (this.done === HALTS) { this.end = t; this.#rest(); this.S.chalk.needsUpdate = true; this.game.note(DRAWN); give(this, 5, 'A whale', this.pos); A.gain(4); this.game.particles.sparkle(tmp.copy(this.pos), 14); } else this.game.hud.pop(0, `${this.at} of ${DOTS.length}`, this.pos); }
    }
    const [u, v] = this.#tip(this.at), s = smooth(0, 0.4, t), z = clamp(BOARD.half - u, -BOARD.half + 0.25, BOARD.half - 0.25); this.z = t < 0.05 ? z : damp(this.z, z, 7, dt); const to = this.k.world(BOARD.x + 0.36, F + BOARD.step, this.z, tmp2); p.pos.lerpVectors(this.from, to, s); p.yaw = dampAngle(p.yaw, this.k.yaw - HALF, 10, dt); p.pose = s < 1 ? 'walk' : this.go ? 'scratch' : 'rise'; if (s >= 1 && !this.go) p.pose = 'scratch'; p.grounded = true; p.happy = 1; p.hostSpeed = 0;
    this.stick.visible = s >= 1 && !this.end; this.stick.position.copy(this.#at(u, v, 0.045)); this.stick.rotation.set(0.5, 0, HALF - 0.5);
    if ((this.end && t > this.end + 1.6) || (t > 0.5 && (input.hit('jump') || mv.mag > 0.5))) { p.vel.set(Math.sin(this.k.yaw + HALF) * 1.8, 1.4, Math.cos(this.k.yaw + HALF) * 1.8); return false; } return true;
  }
  released() { this.stick.visible = false; if (this.go) { /* half a stroke: it goes on from there */ this.go = 0; } }
}

// ---------------------------------------------------------------- the globe

/** The land, rough, by longitude and latitude. */
const LANDS = [['North America', '#d9a441', [[-168, 66], [-156, 71], [-141, 70], [-128, 70], [-115, 68], [-108, 68], [-95, 72], [-94, 68], [-86, 68], [-82, 66], [-87, 64], [-94, 60], [-92, 57], [-82, 55], [-80, 51], [-79, 54], [-77, 60], [-73, 62], [-65, 59], [-61, 55], [-56, 52], [-60, 50], [-66, 50], [-65, 48], [-61, 46], [-66, 44], [-70, 43], [-71, 41], [-74, 40], [-76, 36], [-81, 31], [-80, 26], [-82, 28], [-84, 30], [-90, 29], [-95, 29], [-97, 26], [-97, 21], [-94, 18], [-91, 19], [-90, 21], [-87, 21], [-88, 16], [-83, 15], [-83, 11], [-80, 9], [-77, 8], [-80, 7], [-83, 8], [-86, 11], [-92, 14], [-97, 16], [-105, 20], [-109, 26], [-113, 31], [-114, 30], [-110, 23], [-115, 28], [-118, 34], [-123, 38], [-124, 44], [-124, 48], [-130, 54], [-137, 59], [-146, 60], [-152, 59], [-160, 55], [-158, 58], [-162, 60], [-165, 62], [-161, 64]]],
  ['Greenland', '#eef1ec', [[-73, 78], [-60, 82], [-35, 83], [-18, 80], [-20, 74], [-24, 70], [-35, 66], [-43, 60], [-50, 62], [-54, 68], [-56, 74], [-68, 76]]], ['South America', '#7fa850', [[-77, 8], [-72, 12], [-62, 11], [-52, 5], [-50, 0], [-44, -2], [-35, -6], [-35, -9], [-39, -14], [-41, -22], [-48, -26], [-53, -33], [-57, -36], [-62, -39], [-65, -43], [-67, -50], [-69, -54], [-74, -52], [-75, -46], [-73, -38], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 1]]],
  ['Africa', '#c9763f', [[-6, 36], [10, 37], [11, 34], [20, 31], [32, 31], [35, 28], [37, 21], [43, 12], [51, 12], [49, 6], [41, -2], [40, -11], [35, -20], [33, -27], [27, -34], [19, -35], [15, -27], [12, -18], [13, -9], [9, 0], [9, 4], [4, 6], [-5, 5], [-9, 5], [-15, 11], [-17, 15], [-16, 22], [-10, 30]]], ['Madagascar', '#c9763f', [[49, -12], [50, -16], [47, -25], [44, -23], [44, -17]]],
  ['Asia', '#d8c25c', [[-9, 37], [-9, 43], [-2, 43], [-1, 46], [-4, 48], [2, 51], [8, 54], [8, 57], [11, 56], [11, 54], [20, 55], [24, 59], [30, 60], [22, 61], [25, 65], [18, 60], [16, 56], [11, 59], [5, 59], [6, 62], [14, 68], [25, 71], [40, 67], [33, 66], [44, 66], [55, 68], [68, 69], [73, 72], [80, 73], [104, 78], [113, 74], [130, 71], [140, 73], [160, 70], [180, 69], [178, 64], [163, 60], [162, 56], [156, 51], [156, 57], [163, 62], [150, 59], [142, 59], [135, 54], [141, 52], [138, 46], [131, 43], [127, 39], [129, 36], [126, 34], [126, 38], [121, 39], [122, 37], [119, 35], [122, 31], [120, 26], [115, 22], [108, 21], [106, 18], [109, 12], [105, 9], [102, 13], [100, 13], [100, 8], [104, 1], [101, 3], [98, 9], [97, 16], [94, 16], [91, 22], [87, 21], [80, 15], [80, 11], [77, 8], [73, 17], [72, 21], [67, 24], [57, 26], [52, 27], [48, 30], [51, 25], [56, 25], [59, 22], [52, 16], [43, 13], [39, 21], [35, 28], [36, 36], [28, 36], [26, 40], [30, 41], [41, 41], [37, 46], [31, 46], [28, 42], [26, 40], [23, 37], [19, 42], [13, 45], [18, 40], [16, 38], [12, 42], [8, 44], [3, 43], [0, 39], [-5, 36]]],
  ['Britain', '#c98aa0', [[-5, 50], [1, 51], [0, 53], [-2, 56], [-3, 58], [-6, 57], [-3, 54], [-5, 52]]], ['Ireland', '#c98aa0', [[-10, 52], [-6, 52], [-6, 55], [-10, 54]]], ['Iceland', '#c98aa0', [[-24, 65], [-14, 65], [-18, 63]]], ['Japan', '#d8c25c', [[130, 32], [135, 34], [140, 36], [141, 41], [145, 44], [141, 45], [139, 38], [133, 35]]], ['Indonesia', '#d8c25c', [[95, 5], [104, -2], [106, -6], [114, -8], [105, -7], [100, 0]]], ['Borneo', '#d8c25c', [[109, 1], [117, 7], [119, 5], [116, -4], [110, -3]]], ['the Philippines', '#d8c25c', [[121, 18], [122, 14], [126, 8], [122, 8], [120, 15]]], ['New Guinea', '#a9b85a', [[131, -1], [141, -3], [150, -10], [142, -9], [138, -8], [133, -4]]],
  ['Australia', '#d98a5b', [[114, -22], [122, -18], [130, -12], [136, -12], [140, -17], [142, -11], [146, -19], [153, -26], [150, -37], [144, -38], [138, -34], [131, -31], [124, -33], [115, -34]]], ['Tasmania', '#d98a5b', [[145, -41], [148, -41], [147, -43]]], ['New Zealand', '#d98a5b', [[173, -35], [178, -38], [174, -41], [167, -46], [172, -41]]], ['Cuba', '#7fa850', [[-85, 22], [-75, 20], [-77, 21], [-82, 23]]], ['Hispaniola', '#7fa850', [[-74, 18], [-68, 18], [-70, 20], [-73, 20]]], ['North America', '#d9a441', [[-90, 73], [-80, 73], [-62, 66], [-66, 62], [-78, 65]]], ['North America', '#d9a441', [[-120, 75], [-90, 80], [-65, 82], [-85, 76], [-105, 73]]], ['Antarctica', '#eef1ec', [[-180, -78], [-150, -76], [-100, -73], [-65, -65], [-60, -74], [-20, -72], [30, -69], [90, -66], [140, -66], [170, -72], [180, -78], [180, -90], [-180, -90]]]];
const HERE = [-71.21, 21.33], within = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const seaAt = (o, a) => (a > 70 ? 'The Arctic Ocean' : a < -60 ? 'The Southern Ocean' : o > 28 && o < (a > -5 ? 98 : 118) && a < 26 ? 'The Indian Ocean' : o > (a > 10 ? -97 : -70) && o < 25 ? 'The Atlantic Ocean' : 'The Pacific Ocean');
const whereIs = (o, a) => { const l = LANDS.find((q) => within(o, a, q[2])); if (!l) return seaAt(o, a); if (l[0] === 'Asia' && o < 45 && a > (o < 27 ? 35 : 41.5)) return 'Europe'; return l[0][0].toUpperCase() + l[0].slice(1); };
class Globe extends Toy {
  constructor(level, S) { super(level, 'school'); this.S = S; this.k = S.k; this.pos = this.k.world(TABLE.x, F + TABLE.h + GLOBE.y, TABLE.z); this.w = 0; this.seen = new Set(); this.stops = 0; this.tick = 0; this.#draw(S.earth); }
  #draw(tex) {
    const cv = tex.image, g = cv.getContext('2d'), w = cv.width, h = cv.height, X = (o) => ((o + 180) / 360) * w, Y = (a) => ((90 - a) / 180) * h; g.fillStyle = '#3f86ad'; g.fillRect(0, 0, w, h); g.lineWidth = 1; g.strokeStyle = 'rgba(235,245,250,.28)'; for (let o = -180; o <= 180; o += 30) { g.beginPath(); g.moveTo(X(o), 0); g.lineTo(X(o), h); g.stroke(); } for (let a = -60; a <= 60; a += 30) { g.beginPath(); g.moveTo(0, Y(a)); g.lineTo(w, Y(a)); g.stroke(); }
    g.lineJoin = 'round'; for (const [, c, p] of LANDS) { g.beginPath(); p.forEach(([o, a], i) => (i ? g.lineTo(X(o), Y(a)) : g.moveTo(X(o), Y(a)))); g.closePath(); g.lineWidth = 5; g.strokeStyle = 'rgba(205,232,240,.55)'; g.stroke(); g.fillStyle = c; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(70,55,35,.7)'; g.stroke(); } g.beginPath(); LANDS[5][2].forEach(([o, a], i) => (i ? g.lineTo(X(o), Y(a)) : g.moveTo(X(o), Y(a)))); g.closePath(); g.save(); g.clip(); g.fillStyle = '#b98bb5'; g.fillRect(X(-12), Y(73), X(45) - X(-12), Y(41.5) - Y(73)); g.fillRect(X(-12), Y(42), X(27) - X(-12), Y(35) - Y(42)); g.restore();
    g.fillStyle = '#d42a20'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(HERE[0]), Y(HERE[1]), 6, 0, TAU); g.fill(); g.stroke(); tex.needsUpdate = true;
  }
  markers() { return [{ pos: this.pos, label: 'A globe' }]; }
  target(p) { if (p.host || !p.grounded || !this.S.globe) return null; const c = inside(this.k, p.pos), d = Math.hypot(c.x - TABLE.x, c.z - TABLE.z); return c.y > 0.25 && c.y < 0.75 && d < 1.0 ? { pos: this.pos, label: Math.abs(this.w) > 0.6 ? 'Stop the globe' : 'Spin the globe', range: 1.4, weight: -0.2, act: () => this.#bat(p) } : null; }
  /** How far the ball has to turn for a place to look at her. */
  #turnFor(o, p) { const m = this.S.globe, d = m.parent.worldToLocal(tmp.copy(p.pos).setY(p.pos.y + 0.3)); return Math.atan2(d.x, d.z) - Math.atan2(-Math.cos((o + 180) * (Math.PI / 180)), Math.sin((o + 180) * (Math.PI / 180))); }
  #bat(p) {
    const m = this.S.globe, A = this.game.audio; p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); if (Math.abs(this.w) <= 0.6) { const c = inside(this.k, p.pos); this.w = (Math.cos(p.yaw - this.k.yaw) * (c.x - TABLE.x) > 0 ? 1 : -1) * 9.5; this.aim = null; A.hiss({ f0: 700, f1: 1500, t: 0.3, g: 0.07 }); if (!this.told) { this.told = true; this.game.hud.hint('Click again to stop it', 3.5); } return; }
    // After a few places it comes to rest at the one with the red dot
    A.thud(); if (this.stops >= 4 && !this.home) { const s = Math.sign(this.w), t = (((s * (this.#turnFor(HERE[0], p) - m.rotation.y)) % TAU) + TAU) % TAU; this.aim = m.rotation.y + s * (t < 1.5 ? t + TAU : t); this.w = 0; return; } this.w = 0; this.stops++;
    m.updateWorldMatrix(true, false); const d = m.worldToLocal(tmp.copy(p.pos).setY(p.pos.y + 0.36)).normalize(), a = (Math.asin(clamp(d.y, -1, 1)) * 180) / Math.PI, o = ((((Math.atan2(d.z, -d.x) * 180) / Math.PI + 360) % 360) - 180), name = Math.hypot(o - HERE[0], a - HERE[1]) < 5 ? 'Salt Cay' : whereIs(o, a), fresh = !this.seen.has(name) && this.seen.size < 3; this.seen.add(name); if (fresh) give(this, 1, name, this.pos); else this.game.hud.pop(0, name, this.pos);
  }
  update(dt) {
    const m = this.S.globe; if (!m || (!this.w && this.aim == null)) return; const was = m.rotation.y; if (this.aim != null) { m.rotation.y = damp(was, this.aim, 3.2, dt); if (Math.abs(m.rotation.y - this.aim) < 0.01) { m.rotation.y = wrapAngle(this.aim); this.aim = null; this.home = true; this.stops = 0; give(this, 3, 'Salt Cay', this.pos); this.game.hud.hint('The red dot is this island', 4); this.game.particles.sparkle(tmp.copy(this.pos).setY(this.pos.y + 0.1), 10); this.game.audio.gain(3); } } else { this.w *= Math.exp(-0.32 * dt); m.rotation.y += this.w * dt; if (Math.abs(this.w) < 0.25) this.w = 0; }
    if ((this.tick -= Math.abs(m.rotation.y - was)) < 0) { this.tick = 0.9; this.game.audio.tone({ f: 1500, f1: 1100, t: 0.018, g: 0.018 * clamp(3 / (1 + this.cat.pos.distanceTo(this.pos))), type: 'triangle' }); }
  }
}

// ---------------------------------------------------------------- the paper airplane

/** A dart folded from a page of an exercise book, its nose toward +z, l long. */
const dart = (l) => { const w = l * 0.36, h = l * 0.2, y = l * 0.07, P = [[0, 0, l / 2], [-w, y, -l / 2], [-0.004, y * 0.8, -l / 2], [0, 0, l / 2], [0.004, y * 0.8, -l / 2], [w, y, -l / 2], [0, 0, l / 2], [-0.004, y * 0.8, -l / 2], [0, -h, -l / 2], [0, 0, l / 2], [0, -h, -l / 2], [0.004, y * 0.8, -l / 2]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap(([x, yy, z]) => [0.5 + x / l + yy * 3, 0.5 + z / l]), 2)); g.computeVertexNormals(); return g; };
const ROOM = { x0: BOARD.x + 0.35, x1: MID - 0.45, z0: -3.4, z1: 3.4 }, LONG = 0.27;
class Airplane extends Toy {
  constructor(level, S) {
    super(level, 'school'); this.S = S; this.k = S.k; const page = canvasTexture(128, 128, (g) => { g.fillStyle = '#f7f4e8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#a9c3dc'; g.lineWidth = 1.5; for (let i = 6; i < 128; i += 11) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); } g.strokeStyle = '#d98f8a'; g.beginPath(); g.moveTo(0, 26); g.lineTo(128, 26); g.stroke(); });
    this.m = new THREE.Mesh(dart(LONG), new THREE.MeshStandardMaterial({ map: page, roughness: 0.9, side: THREE.DoubleSide, envMap: level.env, envMapIntensity: 0.45 })); this.m.castShadow = this.m.receiveShadow = true; this.m.rotation.order = 'YXZ'; this.pos = this.m.position; level.scene.add(this.m); level.fades.push({ m: this.m, x: S.mid.x, z: S.mid.z, r: 0, from: 0, to: 48 }); this.v = new V(); this.t = 0; this.flights = 0; this.#home(); S.inside.then(() => { const c = [BOARD.x + 1.7, 1.0, 0.5]; this.m.material.color.setScalar(S.inside.bright(c[0], F + c[1], c[2], 0, 1, 0)); });
  }
  #home() { this.pos.copy(this.k.world(TEACHER.x + 0.02, F + TEACHER.h + LONG * 0.2, TEACHER.z - 0.42)); this.m.rotation.set(0, this.k.yaw + HALF + 0.35, 0.18); this.state = 'desk'; this.flights = 0; }
  markers() { return this.S.inside.ready ? [{ pos: this.pos, label: 'A paper airplane' }] : []; }
  target(p) { if (p.host || !this.S.inside.ready) return null; const d = p.pos.distanceTo(this.pos); return this.state === 'air' ? (d < 2.7 && d > 0.3 ? { pos: this.pos, label: 'Catch it', range: 2.7, pounce: true, weight: -0.6 } : null) : p.grounded && d < 1.25 && Math.abs(p.pos.y - this.pos.y) < 0.8 ? { pos: this.pos, label: 'Bat the paper airplane', range: 1.3, weight: -0.35, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.wait = 0.12; } } : null; }
  #throw(p) { let a = p.yaw; const c = inside(this.k, this.pos); /* with a good stretch of room in front of it */ const free = (q) => { const r = q - this.k.yaw, x = c.x + Math.sin(r) * 3, z = c.z + Math.cos(r) * 3; return Math.max(0, ROOM.x0 - x, x - ROOM.x1) + Math.max(0, ROOM.z0 - z, z - ROOM.z1) + Math.abs(wrapAngle(q - p.yaw)) * 0.35; }; let best = 9; for (let i = 0; i < 16; i++) { const q = p.yaw + (i / 16) * TAU, f = free(q); if (f < best) { best = f; a = q; } } this.a = a; this.turn = 0; this.s = 3.9; this.vy = c.y < 0.4 ? 3.3 : 2.1; this.state = 'air'; this.t = 0; this.pos.y += 0.05; this.game.audio.swipe(); this.flights++; }
  update(dt) {
    const p = this.cat, d = p.pos.distanceTo(this.pos); if (this.wait && (this.wait -= dt) <= 0) { this.wait = 0; this.#throw(p); return; } if (this.state !== 'air') { if (this.state === 'floor' && d > 30) this.#home(); return; }
    this.t += dt; const m = this.m, c = inside(this.k, this.pos), r = this.a - this.k.yaw, look = 1.5 + this.s * 0.25, ax = c.x + Math.sin(r) * look, az = c.z + Math.cos(r) * look, out = Math.max(0, ROOM.x0 - ax, ax - ROOM.x1) + Math.max(0, ROOM.z0 - az, az - ROOM.z1);
    // It rises, slows down, dips and glides on. In front of a wall it turns toward the middle of the room
    this.vy = this.t < 0.45 ? this.vy - 4.2 * dt : damp(this.vy, -0.34 + 0.3 * Math.sin(this.t * 2.4), 2.6, dt); this.s = damp(this.s, 2.35 - this.vy * 0.5, 0.9, dt); const mid = Math.atan2((ROOM.x0 + ROOM.x1) / 2 - c.x, -c.z) + this.k.yaw; this.turn = damp(this.turn, out > 0 ? Math.sign(wrapAngle(mid - this.a)) * 2.7 : Math.sin(this.t * 1.3) * 0.35, out > 0 ? 7 : 2, dt); this.a += this.turn * dt; this.pos.x += Math.sin(this.a) * this.s * dt; this.pos.z += Math.cos(this.a) * this.s * dt; this.pos.y += this.vy * dt;
    { const q = inside(this.k, this.pos), x = clamp(q.x, ROOM.x0, ROOM.x1), z = clamp(q.z, ROOM.z0, ROOM.z1); if (x !== q.x || z !== q.z) { const w = this.k.world(x, 0, z); this.pos.x = w.x; this.pos.z = w.z; } } m.rotation.set(-clamp(this.vy * 0.22, -0.5, 0.5), this.a, -this.turn * 0.24);
    if (this.t > 0.15 && (p.lunging || p.swatT > 0 || !p.grounded) && p.front(tmp2).distanceTo(this.pos) < 0.5) { this.state = 'floor'; this.#land(true); this.caught = true; give(this, this.got ? 0 : 4, 'Caught it', this.pos); this.got = true; this.game.particles.sparkle(this.pos, 8); this.game.audio.gain(2); return; }
    const y = this.level.physics.ground(this.pos.x, this.pos.z, this.pos.y + 0.1).y; if (this.pos.y < y + LONG * 0.2) { this.pos.y = y + LONG * 0.2; this.state = 'floor'; this.#land(false); if (!this.down) { this.down = true; give(this, 1, 'A long way', this.pos); } }
  }
  #land(caught) { if (caught) this.pos.y = this.level.physics.ground(this.pos.x, this.pos.z, this.pos.y).y + LONG * 0.2; this.m.rotation.set(0, this.a, 0.2); this.game.audio.hiss({ f0: 1900, f1: 900, t: 0.14, g: 0.05 }); }
}

// ---------------------------------------------------------------- from desk to desk

class Desks extends Toy {
  constructor(level, S) { super(level, 'school'); this.S = S; this.k = S.k; this.on = new Set(); this.pos = this.k.world(DESKS[4][0], F + DESK.top, DESKS[4][1]); }
  markers() { return this.S.inside.ready ? [{ pos: this.pos, label: 'Nine desks' }] : []; }
  update() {
    const p = this.cat; if (p.host || !p.grounded || !this.S.inside.ready) return; const c = inside(this.k, p.pos); if (Math.abs(c.x) > 13 || Math.abs(c.z) > 5) { this.on.clear(); return; } if (c.y < 0.12) { if (this.on.size > 1 && this.on.size < 9) this.game.hud.pop(0, `${this.on.size} of 9`, p.pos); this.on.clear(); return; }
    if (Math.abs(c.y - DESK.top) > 0.06) return; const i = DESKS.findIndex(([x, z]) => Math.abs(c.x - x) < DESK.d / 2 + 0.14 && Math.abs(c.z - z) < DESK.w / 2 + 0.14); if (i < 0 || this.on.has(i)) return; this.on.add(i); const n = this.on.size, A = this.game.audio; if (n > 1) A.tone({ f: 330 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][n - 1] / 12), t: 0.25, g: 0.07, type: 'triangle', wet: 0.4 });
    if (n === 2 && !this.told) { this.told = true; this.game.hud.hint('All nine desks, without touching the floor', 4.5); } if (n === 9) { give(this, 6, 'All nine desks', p.pos); A.gain(4); this.game.particles.sparkle(tmp.copy(p.pos).setY(p.pos.y + 0.4), 16); } else if (n > 1) this.game.hud.pop(0, `${n} of 9`, p.pos);
  }
}

// ---------------------------------------------------------------- the frame with the sea glass

/** On the cardboard beside the heap: how large the frame is, where it lies there and how it is turned, where she lies, how many pieces go all the way around it, and how many of them are missing */
const FRAME = { w: 0.17, h: 0.22, x: -0.33, z: -0.07, yaw: 0.62 }, SPOT = { x: -0.03, z: -0.5, y: 0.062 }, PIECES = 30, OPEN = 8, GLASS = [0x1f5a36, 0x2f7f4a, 0x4b9a5e, 0x16402c, 0xdfe9e2];
/** What somebody has drawn for it: a cat on a wall, the sea, and the sun. She has the colors of the cat that is looking at it. */
function drawing(who) {
  return canvasTexture(192, 256, (g, w, h) => {
    const R = rng(23), fur = who === 'tabby' ? ['#aaa59c', '#55504b', '#55504b'] : ['#f4efe4', '#d9822f', '#3a2c26'], scrawl = (color, n, at, wide = 5) => { g.strokeStyle = color; g.lineWidth = wide; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const [x, y, a, b] = at(R(), i / n); g.globalAlpha = R.range(0.45, 0.85); g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); } g.globalAlpha = 1; };
    g.fillStyle = '#fbf9f1'; g.fillRect(0, 0, w, h); scrawl('#8fcbe6', 60, (q, t) => [q * w, 8 + t * 92, q * w + 34, 4 + t * 92]); scrawl('#2f8fc0', 46, (q, t) => [q * w - 10, 104 + t * 44, q * w + 36, 106 + t * 44]); scrawl('#cfc4a8', 46, (q, t) => [q * w - 10, 196 + t * 58, q * w + 30, 194 + t * 58], 6);
    g.fillStyle = '#f2c230'; g.beginPath(); g.arc(150, 40, 19, 0, TAU); g.fill(); scrawl('#f2c230', 12, (q, t) => { const a = t * TAU; return [150 + Math.cos(a) * 24, 40 + Math.sin(a) * 24, 150 + Math.cos(a) * 36, 40 + Math.sin(a) * 36]; }, 4);
    const oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); g.strokeStyle = '#2b2420'; g.lineWidth = 3; g.stroke(); }; g.strokeStyle = '#2b2420'; g.lineCap = 'round'; g.lineWidth = 13; g.beginPath(); g.moveTo(122, 184); g.quadraticCurveTo(172, 188, 158, 134); g.stroke(); g.strokeStyle = fur[1]; g.lineWidth = 8; g.stroke(); oval(92, 162, 32, 40, fur[0]);
    if (who === 'tabby') scrawl(fur[1], 7, (q, t) => [68 + t * 4, 136 + t * 52, 116 - t * 4, 132 + t * 52], 4); else { g.fillStyle = fur[1]; g.beginPath(); g.ellipse(106, 150, 14, 19, 0.3, 0, TAU); g.fill(); g.fillStyle = fur[2]; g.beginPath(); g.ellipse(78, 178, 13, 15, 0, 0, TAU); g.fill(); }
    for (const s of [-1, 1]) { g.fillStyle = fur[s < 0 ? 1 : 2]; g.strokeStyle = '#2b2420'; g.lineWidth = 3; g.beginPath(); g.moveTo(92 + s * 29, 92); g.lineTo(92 + s * 27, 62); g.lineTo(92 + s * 8, 80); g.closePath(); g.fill(); g.stroke(); oval(92 + s * 14, 199, 10, 7, fur[0]); } oval(92, 100, 31, 26, fur[0]); if (who !== 'tabby') { g.fillStyle = fur[1]; g.beginPath(); g.ellipse(78, 90, 13, 11, 0, 0, TAU); g.fill(); g.fillStyle = fur[2]; g.beginPath(); g.ellipse(108, 88, 11, 9, 0, 0, TAU); g.fill(); } else scrawl(fur[1], 3, (q, t) => [82 + t * 30, 76, 82 + t * 30, 86], 4);
    g.fillStyle = '#4f9a3c'; for (const s of [-1, 1]) { g.beginPath(); g.arc(92 + s * 12, 98, 5.5, 0, TAU); g.fill(); } g.fillStyle = '#1b1512'; for (const s of [-1, 1]) { g.beginPath(); g.arc(92 + s * 12, 98, 2.6, 0, TAU); g.fill(); } g.fillStyle = '#d9788a'; g.beginPath(); g.moveTo(87, 107); g.lineTo(97, 107); g.lineTo(92, 112); g.fill(); g.strokeStyle = '#2b2420'; g.lineWidth = 2; for (const s of [-1, 1]) for (const v of [-3, 3]) { g.beginPath(); g.moveTo(92 + s * 16, 109 + v * 0.4); g.lineTo(92 + s * 44, 107 + v * 2); g.stroke(); }
  });
}
class Framed extends Toy {
  exit = 'Get up';
  constructor(level, S) {
    super(level, 'school'); this.S = S; this.k = S.k; const R = rng(31), G = this.game, k = this.k, all = (this.all = new THREE.Group()), std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, envMap: level.env, envMapIntensity: 0.45, ...o }); all.position.copy(k.world(WORK.x, F + 0.008, WORK.z)); all.rotation.y = k.yaw + WORK.yaw; level.scene.add(all); level.fades.push({ m: all, x: S.mid.x, z: S.mid.z, r: 0, from: 0, to: 48 });
    this.pos = this.#world(FRAME.x, 0.04, FRAME.z); this.n = G.noted(FRAMED) ? PIECES : PIECES - OPEN; this.t = 0; const lie = new THREE.Group(); lie.position.set(FRAME.x, 0, FRAME.z); lie.rotation.y = Math.PI + FRAME.yaw; all.add(lie); /* its lower edge is toward the mat, where whoever works on it lies */
    const back = new THREE.Mesh(new THREE.BoxGeometry(FRAME.w, 0.006, FRAME.h).translate(0, 0.003, 0), std({ color: 0xe9ecea, roughness: 0.4 })), page = new THREE.Mesh(new THREE.PlaneGeometry(FRAME.w - 0.03, FRAME.h - 0.03).rotateX(-HALF).translate(0, 0.0068, 0), std({ map: drawing(G.who) })); lie.add(back, page); const glass = std({ roughness: 0.42, envMapIntensity: 0.8 }); this.g = new THREE.InstancedMesh(shard(R, 0.0125), glass, PIECES); all.add(this.g); this.looks = [back.material, page.material, glass].map((m) => [m, m.color.clone()]);
    // The places for the glass: up one side, across, down the other side and back. The last ones of them are still empty, and their pieces lie at the edge of the heap
    const { w, h } = FRAME, l = 2 * (w + h), c = new THREE.Color(), cs = Math.cos(lie.rotation.y), sn = Math.sin(lie.rotation.y); this.list = Array.from({ length: PIECES }, (_, i) => { let q = (i / PIECES) * l, u, v; if (q < h) { u = -w / 2; v = h / 2 - q; } else if ((q -= h) < w) { u = -w / 2 + q; v = -h / 2; } else if ((q -= w) < h) { u = w / 2; v = q - h / 2; } else { u = w / 2 - (q - h); v = h / 2; } u *= 0.94; v *= 0.95; const j = i - (PIECES - OPEN), a = 2.9 + (j / OPEN) * 1.9, r = 0.1 + 0.045 * R(), size = R.range(0.85, 1.2); this.g.setColorAt(i, c.setHex(GLASS[i % 3 === 1 ? (R() * 4) | 0 : 4])); return { to: new V(FRAME.x + u * cs + v * sn, 0.011, FRAME.z - u * sn + v * cs), yaw: R() * TAU, size: new V(size, size, size), from: new V(Math.cos(a) * r, 0.022, Math.sin(a) * r), turn: R() * TAU }; });
    this.list.forEach((o, i) => this.#lay(i, i < this.n ? 1 : 0)); this.g.instanceColor.needsUpdate = true; for (const m of [back, page, this.g]) { m.receiveShadow = true; m.castShadow = m !== page; } this.g.frustumCulled = false;
    S.inside.then(() => { const b = S.inside.bright(WORK.x - 0.3, F + 0.05, WORK.z, 0, 1, 0); for (const [m, o] of this.looks) m.color.copy(o).multiplyScalar(b); });
    const yaw = k.yaw + WORK.yaw; const from = yaw + Math.PI + 0.8, high = 0.9, up = 0.18; this.view = { yaw: from, pitch: high, dist: 0.38, look: this.#world(FRAME.x + 0.07, 0.02, FRAME.z - 0.03).add(tmp.set(Math.sin(from) * Math.cos(high), Math.sin(high), Math.cos(from) * Math.cos(high)).multiplyScalar(up)) }; /* what it looks at has to be clear of the floor, or the floor counts as in the way */
  }
  /** Where a place on the cardboard is in the world */
  #world(x, y, z, out = new V()) { const c = Math.cos(WORK.yaw), s = Math.sin(WORK.yaw); return out.copy(this.k.world(WORK.x + x * c + z * s, F + y, WORK.z - x * s + z * c)); }
  /** Piece number i, on its way from the heap (0) to the frame (1): it slides, turns, and hops over the edge. */
  #lay(i, t) { const o = this.list[i], e = t * (2 - t); tmp.lerpVectors(o.from, o.to, e); tmp.y += 0.03 * Math.sin(Math.PI * smooth(0.55, 1, t)); at.compose(tmp, turned.setFromEuler(angles.set(0, lerp(o.turn, o.yaw + 5, e), 0)), o.size); this.g.setMatrixAt(i, at); this.g.instanceMatrix.needsUpdate = true; }
  get done() { return this.n >= PIECES; }
  markers() { return this.S.inside.ready && !this.done ? [{ pos: this.pos, label: 'Sea glass on the floor' }] : []; }
  target(p) { if (p.host || this.rest > 0 || !p.grounded || !this.S.inside.ready || this.done) return null; const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); return d < 0.95 && Math.abs(p.pos.y - this.pos.y) < 0.3 ? { pos: this.pos, label: 'Finish the frame', range: 1.2, weight: -0.2, act: () => this.#on(p) } : null; }
  #on(p) { this.from = p.pos.clone(); this.t = 0; this.fly = null; p.attach(this); this.game.hud.hint('Click to push a piece of glass over to the frame', 5); }
  #tink(k) { const A = this.game.audio; for (const [m, g, t] of [[1, 1, 0.22], [2.7, 0.5, 0.12], [4.3, 0.25, 0.07]]) A.tone({ f: (2100 + 120 * k) * m, f1: 2080 * m, t, g: 0.03 * g, wet: 0.3, a: 0.001 }); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), s = smooth(0, 0.4, t), A = this.game.audio, yaw = this.k.yaw + WORK.yaw; p.pos.lerpVectors(this.from, this.#world(SPOT.x, SPOT.y, SPOT.z, tmp2), s); p.pose = s < 1 ? 'walk' : 'stalk'; p.hostSpeed = s < 1 ? 0.8 : 0; p.grounded = true; p.happy = 1; const f = this.fly, o = f && this.list[f.i]; p.yaw = dampAngle(p.yaw, yaw + (o && f.t < 0.3 ? -0.05 : -0.28), 8, dt);
    if (!f && !this.done && t > 0.5 && input.hit('act')) { this.fly = { i: this.n, t: -0.12 }; p.swat(); }
    if (f) { const was = f.t; f.t += dt; if (was < 0 && f.t >= 0) A.hiss({ f0: 2600, f1: 1500, t: 0.28, g: 0.03, q: 2 }); if (f.t > 0) this.#lay(f.i, Math.min(1, f.t / 0.5)); if (f.t >= 0.5) { this.fly = null; this.n++; this.#fits(p); } }
    if ((this.over && t > this.over + 3.2) || (t > 0.5 && (input.hit('jump') || mv.mag > 0.5))) { const a = mv.mag > 0.1 ? Math.atan2(mv.x, mv.z) : yaw + Math.PI; p.vel.set(Math.sin(a) * 1.6, 1.5, Math.cos(a) * 1.6); return false; } return true;
  }
  /** Two pieces are worth one point, and the last one three. */
  #fits(p) {
    const k = this.n - (PIECES - OPEN), G = this.game, up = tmp2.copy(this.pos).setY(this.pos.y + 0.12); this.#tink(k); if (!this.done) { if (k % 2 || k > 6) G.hud.pop(0, `${k} of ${OPEN}`, up); else give(this, 1, `${k} of ${OPEN}`, up); return; }
    this.over = this.t; G.note(FRAMED); give(this, 3, 'The frame is finished', up); G.audio.gain(4); p.model.purr = 1; this.level.later(1.2, () => G.hud.hint('A cat on a wall by the sea. Whoever drew her will find it in January, all finished', 6));
  }
  released(p) { p.model.purr = 0; this.rest = 0.6; if (this.fly) { this.#lay(this.fly.i, 0); this.fly = null; } this.over = 0; }
  update(dt) { if (this.rest > 0) this.rest -= dt; }
}
const at = new THREE.Matrix4(), turned = new THREE.Quaternion(), angles = new THREE.Euler();

// ---------------------------------------------------------------- the cow

/** Seen from the school: where she grazes in the yard, her way to the door, how she stands there, and the place in the doorway where a cat can reach her nose. */
const YARD = [[-9, 13], [-4.5, 17], [-14, 15.5]], TO_DOOR = [[-5.2, 7.4], [-1.86, 5.62]], STANDS = 2.1, LOOKS_IN = [-0.62, 4.02];
/** A black cow with a white star lives in the yard. When she hears that somebody is in the school, she comes to the door and looks in. */
class Visitor extends Toy {
  exit = 'Step back';
  constructor(level, S) {
    super(level, 'school'); const k = (this.k = S.k), a = (this.cow = makeRangeCow(2)), put = ([x, z]) => { const p = k.world(x, 0, z); return new V(p.x, level.heightAt(p.x, p.z), p.z); }; this.S = S; this.yard = YARD.map(put); this.door = TO_DOOR.map(put); Object.assign(a, { pos: this.yard[0].clone(), yaw: k.yaw + 2.2, v: 0, r: 0.7, up: 0 }); level.scene.add(a.group);
    this.way = []; this.there = false; this.t = 25; this.stay = this.gone = this.dip = 0; this.wait = 0; this.noise = 9; this.muzzle = new V(); this.spot = k.world(LOOKS_IN[0], F, LOOKS_IN[1]).clone(); this.view = { yaw: k.yaw + 2.55, pitch: 0.12, dist: 1.9, look: k.world(-0.8, F + 0.72, 4.3).clone(), fov: 50 };
  }
  get nose() { return this.cat.host === this; }
  target(p) { return this.there && !this.way.length && !p.host && p.grounded && !(this.rest > 0) && p.pos.distanceTo(this.spot) < 1.5 ? { pos: this.muzzle, label: 'Nose to nose', range: 2, act: () => { this.from = p.pos.clone(); this.t0 = 0; this.met = false; p.attach(this); } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t0 += dt), s = smooth(0, 0.7, t), M = this.muzzle; p.pos.lerpVectors(this.from, this.spot, s); p.pos.y = lerp(this.from.y, this.spot.y, smooth(0, 0.35, t)); p.yaw = dampAngle(p.yaw, Math.atan2(M.x - p.pos.x, M.z - p.pos.z), 7, dt); p.pose = s < 1 ? 'walk' : 'stand'; p.hostSpeed = s < 1 ? 1.1 : 0; p.grounded = true; p.happy = 1; (p.gaze ||= new V()).copy(M);
    if (!this.met && t > 1.9) { this.met = true; const G = this.game, first = !G.noted(NOSED); G.note(NOSED); G.particles.hearts(tmp.copy(M).setY(M.y + 0.15), 4); G.audio.trill(); this.level.later(0.7, () => G.audio.moo(0.92, 0.45)); if (first) { give(this, 3, 'Nose to nose', M); this.level.later(1.4, () => G.hud.hint('She only wanted to know who was in there', 5)); } }
    if (t > 4.4 || (t > 0.8 && (input.hit('jump') || mv.mag > 0.5))) { const a = mv.mag > 0.1 ? Math.atan2(mv.x, mv.z) : this.k.yaw + Math.PI; p.vel.set(Math.sin(a) * 1.4, 1, Math.cos(a) * 1.4); return false; } return true;
  }
  released(p) { p.gaze = null; this.rest = 2; }
  update(dt) {
    const L = this.level, F0 = L.town.folk?.cattle?.folk, a = this.cow, p = this.cat, d = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z); if (this.rest > 0) this.rest -= dt; a.group.visible = d < 120; if (!F0) return; if (d > 120) { if (this.there || this.way.length) { this.there = false; this.way = []; a.pos.copy(this.yard[0]); a.v = 0; } return; }
    const q = inside(this.k, p.pos), indoors = Math.abs(q.x) < 11.6 && Math.abs(q.z) < 4 && q.y > -0.4 && q.y < 3; if (indoors) { this.stay += dt; this.gone = 0; } else { this.gone += dt; if (this.gone > 5) this.stay = 0; } this.t -= dt; this.wait -= dt;
    if (!this.there) { if (this.stay > 5 && this.wait < 0) { this.there = true; this.looked = 0; this.way = [...this.door]; } else if (!this.way.length && this.t < 0) { this.way = [this.yard[(Math.random() * 3) | 0]]; this.t = 30 + Math.random() * 40; } } else if (!this.way.length) { this.looked += dt; if (!this.nose && ((this.gone > 16 && d > 3) || this.looked > 75)) { this.there = false; this.wait = 40; this.way = [this.door[0], this.yard[(Math.random() * 3) | 0]]; this.t = 60; } }
    // Walking: she turns slowly, and she waits for a cat who stands in front of her
    let want = 0; const to = this.way[0]; if (to) { const l = Math.hypot(to.x - a.pos.x, to.z - a.pos.z), w = Math.atan2(to.x - a.pos.x, to.z - a.pos.z), off = wrapAngle(w - a.yaw), last = this.way.length === 1; if (l < (last ? 0.16 : 1.1)) { this.way.shift(); if (!this.way.length && this.there) { this.noise = 1.2; } } else { a.yaw += clamp(off, -0.9 * dt, 0.9 * dt); want = Math.abs(off) > 0.9 ? 0.25 : last ? clamp(l * 0.8, 0.25, 0.95) : 0.95; if (d < 1.9 && Math.abs(wrapAngle(Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - a.yaw)) < 0.8) want = 0; } } else if (this.there) a.yaw = dampAngle(a.yaw, this.k.yaw + STANDS, 1.4, dt);
    a.v = damp(a.v, want, want > a.v ? 1.4 : 3, dt); F0.step(a, dt, 0.6); { /* the concrete before the door is higher than the ground */ const s = Math.sin(a.yaw) * 0.5, c = Math.cos(a.yaw) * 0.5, H = (k) => L.physics.ground(a.pos.x + s * k, a.pos.z + c * k, a.pos.y + 0.45).y; a.up = damp(a.up, clamp((H(1) + H(-1)) / 2 - a.pos.y, 0, 0.4), 6, dt); a.pos.y += a.up; a.group.position.y = a.pos.y; } F0.block(a, p, 0.5, 1.1, [0.45, -0.1, -0.65]);
    const at = this.there && !this.way.length, turn = wrapAngle(Math.atan2(p.pos.x - a.pos.x, p.pos.z - a.pos.z) - a.yaw); a.pose(dt, a.v, { down: !at && a.v < 0.1 && d > 3.5, ears: at || d < 7 ? 1 : 0, yaw: at ? clamp(indoors || d < 5 ? turn : 0.7, -0.4, 1) : d < 8 && a.v < 0.1 ? turn : 0 }); if (a.hairs) a.hairs.visible = d < 18; this.#meet(a, p, dt);
    if ((this.noise -= dt) < 0) { this.noise = at ? 20 + Math.random() * 15 : 35 + Math.random() * 50; if (d < 45) this.game.audio.moo(0.92, 0.6 * smooth(48, 5, d)); }
  }
  /** Her neck, so that her nose comes down to the one of the cat. After the pose. */
  #meet(a, p, dt) { const b = a.b, M = this.muzzle; if (!this.nose) this.dip = damp(this.dip, 0, 3, dt); b.neck.rotation.x += this.dip; b.head.rotation.x -= this.dip * 0.55; b.head.updateWorldMatrix(true, false); b.head.localToWorld(M.set(0, -0.17, 0.33)); if (this.nose && this.t0 > 0.5) { p.model.noseWorld(tmp2); this.dip = clamp(this.dip + clamp(M.y - tmp2.y - 0.02, -0.3, 0.3) * 2.6 * dt, -0.3, 0.9); } }
}

// ---------------------------------------------------------------- the bell

class SchoolBell extends Toy {
  constructor(level, S) { super(level, 'school'); this.S = S; this.b = S.bell; this.end = this.b.end.clone(); this.a = this.w = 0; this.n = 0; }
  markers() { return [{ pos: this.end, label: 'The school bell' }]; }
  target(p) { return p.host || !p.grounded || p.pos.distanceTo(this.end) > 1.45 ? null : { pos: this.end, label: 'Ring the school bell', range: 1.5, weight: -0.1, act: () => { p.yaw = Math.atan2(this.end.x - p.pos.x, this.end.z - p.pos.z); p.swat(); this.hit = 0.13; } }; }
  #ring(k) { const A = this.game.audio, g = clamp(12 / (this.cat.pos.distanceTo(this.b.at) + 6)) * k; for (const [m, a, t] of [[1, 1, 1.7], [2.01, 0.55, 1.1], [2.76, 0.4, 0.8], [4.1, 0.24, 0.5], [5.4, 0.16, 0.35]]) A.tone({ f: 1120 * m, f1: 1118 * m, t, g: 0.055 * a * g, wet: 0.8, a: 0.002 }); }
  update(dt) {
    if (this.hit && (this.hit -= dt) <= 0) { this.hit = 0; this.w += (Math.cos(this.cat.yaw - this.b.group.rotation.y) > 0 ? -1 : 1) * 4.6; const first = !this.n++; if (first) { give(this, 2, 'Ding, ding', this.end); this.level.later(2.2, () => this.game.hud.hint('Nobody comes, because it is the holidays', 4)); } this.level.town.folk.donkeys?.hark?.(4, this.b.at); }
    if (Math.abs(this.a) < 0.002 && Math.abs(this.w) < 0.01) return; const was = this.w; this.w += (-this.a * 34 - this.w * 0.85) * dt; this.a = clamp(this.a + this.w * dt, -0.75, 0.75); this.b.group.rotation.x = this.a; if (was * this.w < 0 && Math.abs(this.a) > 0.13) this.#ring(clamp(Math.abs(this.a) * 1.8)); const l = this.b.at.y - this.b.end.y; this.end.set(this.b.at.x + Math.sin(this.b.group.rotation.y) * -Math.sin(this.a) * l, this.b.at.y - Math.cos(this.a) * l, this.b.at.z - Math.cos(this.b.group.rotation.y) * Math.sin(this.a) * l);
  }
}

export const schoolToys = (level, S) => (S ? [new Chalk(level, S), new Globe(level, S), new Airplane(level, S), new Desks(level, S), new Framed(level, S), new Visitor(level, S), new SchoolBell(level, S)] : []);
