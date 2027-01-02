import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { LONG, fan, makeAnole, nod } from '../../entities/anole.js';
import { crawl, feel, rear } from '../climb.js';
import { GLASS } from './toys.js';

// The other lizards of Salt Cay. Every wall belongs to an old male, and he lets nobody past. They settle that the way anoles do: each goes up and down on his arms and opens his throat fan, and the one who does it longer may stay.
// So M, which shows the fan everywhere else as well, is what counts here. After two of them the other one makes himself flat and runs off, and nobody is hurt.
// On three walls he sits beside a piece of sea glass that a storm has driven into a crack between stones or boards. It goes with the rest of the glass, and two of these are the colors the sea hardly ever brings.

const V = THREE.Vector3, UP = new V(0, 1, 0), X = new V(), Z = new V(), a = new V(), tmp = new V(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
/** How near he lets somebody come before he shows himself, and how near at all. How far from the last one the next one lives, in meters */
const SEES = 1.7, BARS = 0.5, APART = 12, SCALE = 1.15;

export class Rival {
  constructor(level) { this.level = level; this.game = level.game; this.body = makeAnole(); const g = (this.group = this.body.group); g.scale.setScalar(SCALE); g.visible = false; g.userData.noWall = true; level.scene.add(g); this.s = { p: new V(), n: new V() }; this.f = new V(0, 1, 0); this.q = new THREE.Quaternion(); this.won = []; this.h = {}; this.state = null; }
  /** Does one live here? He sits a little way above the place where the other one begins, or beside the glass */
  start(c) {
    const W = c.walls, H = c.home, k = c.finds.find((o) => o.glass && !o.taken && o.pos.distanceTo(H.p) < 7); this.state = null; if (!k && this.won.some((w) => w.distanceTo(H.p) < APART)) return; a.crossVectors(H.n, UP).normalize(); let best = null;
    for (let i = 0; i < 24 && !best; i++) { const at = k ? tmp.copy(k.pos).addScaledVector(k.n, 0.3).addScaledVector(a, (i % 2 ? 1 : -1) * (0.22 + i * 0.02)).addScaledVector(UP, -0.12) : tmp.copy(H.p).addScaledVector(H.n, 0.4).addScaledVector(a, (Math.random() - 0.5) * 2.4).addScaledVector(UP, 1 + Math.random() * 1.3), n = k ? k.n : H.n, f = feel(W, at.clone(), n.clone().negate(), 0.9); if (f && f.n.dot(n) > 0.8) best = f; }
    if (!best) return; this.s.p.copy(best.p); this.s.n.copy(best.n); this.f.copy(UP); this.state = 'sits'; this.t = 0; this.shown = 0; this.ours = 0; this.nodT = -1; this.wait = 0; this.v = 0; this.turn = Math.random() - 0.5; this.group.visible = true;
  }
  bars(c, p) { if (this.state !== 'sits' && this.state !== 'shows') return false; const d = p.distanceTo(this.s.p); if (d > BARS || d > c.s.p.distanceTo(this.s.p)) return false; this.cross = 0.6; return true; }
  over() { if (this.state) this.group.visible = false; this.state = null; }

  each(c, dt) {
    if (!this.state) return; const S = this.s, h = this.h, G = this.game, A = G.anole, d = c.s.p.distanceTo(S.p); this.t += dt; this.cross = Math.max(0, (this.cross || 0) - dt); Object.assign(h, { v: 0, cling: 1, look: 0, tilt: 0.1, nod: 0, fan: 0, flat: 0, bend: 0, curl: 0, gape: this.cross > 0 ? 0.7 : 0, doze: false, dark: 0 }); let to = null;
    if (this.state === 'sits' || this.state === 'shows') {
      if (d < SEES) { to = tmp.subVectors(c.s.p, S.p); to.addScaledVector(S.n, -to.dot(S.n)).normalize(); if (this.state === 'sits') { this.state = 'shows'; this.wait = 0.4; if (!G.noted('cl_m')) G.hud.hint('This is his wall. Press M to open the fan', 5); } }
      if (this.nodT >= 0) { if ((this.nodT += dt) > LONG) { this.nodT = -1; this.wait = 2.6; } h.nod = nod(this.nodT); h.fan = fan(this.nodT); } else if (this.state === 'shows' && d < SEES * 1.3 && (this.wait -= dt) < 0 && A.nodT < 0) this.nodT = 0;
      // The other one has shown his to the end, from near enough, and because he was told to
      this.told = G.input.hit('meow') ? 5 : Math.max(0, (this.told || 0) - dt); if (A.nodT > 0 && this.told > 0 && d < SEES * 1.3) this.last = A.nodT; else if (this.last > LONG * 0.8 && d < SEES * 1.3) { this.last = 0; this.ours++; G.note('cl_m'); if (this.ours > 1) { this.state = 'yields'; this.t = 0; } else { this.nodT = 0; } } else this.last = 0;
    } else if (this.state === 'yields') { h.flat = smooth(0, 0.5, this.t); h.dark = 0.9 * h.flat; h.look = 0.6; if (this.t > 1.2) { this.state = 'goes'; this.t = 0; this.won.push(S.p.clone()); const n = this.won.length; if (!G.noted('cl_r' + n) && n < 4) { G.note('cl_r' + n); G.treat(2, 'He makes room', S.p); } a.subVectors(S.p, c.s.p); a.addScaledVector(S.n, -a.dot(S.n)).normalize().addScaledVector(UP, 0.8); this.f.copy(a.addScaledVector(S.n, -a.dot(S.n)).normalize()); } }
    else if (this.state === 'goes') {
      h.dark = 0.8; this.v = damp(this.v, 2.4, 6, dt); h.v = this.v; const k = crawl(c.walls, S, this.f.clone(), this.v * dt); if (k) { this.f.applyQuaternion(q.setFromUnitVectors(S.n, k.n)); S.p.copy(k.p); S.n.copy(k.n); } else if (this.t > 0.4) this.f.applyAxisAngle(S.n, 0.5); if (this.t > 2.4) { this.group.visible = false; this.state = null; return; }
    }
    if (to && this.state !== 'yields') { const w = 1 - Math.exp(-5 * dt); this.f.lerp(to, w).normalize(); h.v = clamp(this.f.angleTo(to) * 0.5, 0, 0.3); }
    Z.copy(this.f).addScaledVector(S.n, -this.f.dot(S.n)).normalize(); X.crossVectors(S.n, Z); q.setFromRotationMatrix(m4.makeBasis(X, S.n, Z)); this.q.slerp(q, 1 - Math.exp(-12 * dt)); this.group.position.copy(S.p); this.group.quaternion.copy(this.q); rear(this.group, S.n, this.nodT); this.body.pose(dt, h);
  }
}

/** Pieces of sea glass high up on old walls: [id of the color, x, y, z, and the way the wall looks there] */
const STUCK = [['aqua', 60, 24.55, 21.54, 0, -1], ['blue', -535, 24.1, 26.12, 0, 1], ['red', -846.5, 24.15, 29.64, 0, 1]]; // behind the small museum next to the Brown House, beside the door of the Salt Raker House, on the ruin in front of the White House
export function wallGlass(level) {
  const G = level.game; return STUCK.map(([color, x, y, z, nx, nz], i) => {
    const glass = () => level.glass, g = GLASS.find((o) => o.id === color); return {
      id: 'wg' + i, at: [x, y, z], n: new V(nx, 0, nz), glass: true, low: -0.016, gone: () => G.noted('cl_g' + i), label: `Pick up the ${g.name.toLowerCase()} glass`, make: () => { const m = new THREE.Mesh(glass().shapes[i % 5], g.mat); m.scale.setScalar(0.05); m.castShadow = true; m.rotation.set(Math.PI / 2, Math.atan2(nx, nz), 0, 'YXZ'); return m; },
      got: (p, m) => { const q = { g, m, s: 0.06, low: 0, pos: p.front(new V(), 0.3).clone() }; G.note('cl_g' + i); glass().list.push(q); glass().take(q, p); },
    };
  });
}
