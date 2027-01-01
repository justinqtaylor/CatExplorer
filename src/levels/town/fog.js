import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { PAST } from './light.js';
import { along } from './street.js';
import { Past } from './past.js';

// Fog. Now and then it comes in from the harbor and up Commercial Street, so thick that one sees nothing for a moment. When it thins again it is a morning in October 1937: whatever is only there today has gone (level.now), and what was there then has come (past.js). It goes the same way.
// It comes by itself when she has been outdoors for a while, and whenever somebody pulls the rope of the old fog bell beside the beach. The same rope sends it away again.

const V3 = THREE.Vector3, DAY = 0.0013, THEN = 0.034, WALL = 0.34, FIRST = 260, EACH = 420, STAY = 200, MOST = 900, GRAY = new THREE.Color(0.30, 0.335, 0.365), WHITE = new THREE.Color(0.55, 0.59, 0.62);
/** Where it lies: Commercial Street from the church to the wharf with the lanes beside it, the square in front of Town Hall, and the beach by the wharf */
const LINE = Array.from({ length: 25 }, (_, i) => along(i + 4)), BEACH = [205, 322, -160, -42];
const off = (p) => { let d = 1e9; for (const q of LINE) d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z)); const b = Math.max(BEACH[0] - p.x, p.x - BEACH[1], BEACH[2] - p.z, p.z - BEACH[3], 0); return Math.min(Math.max(0, d - 42), b); };

export class Fog extends Toy {
  constructor(level) {
    super(level, 'fog'); level.activities.push({ id: 'fog', name: 'When the fog comes in', hint: 'An old bell hangs at the beach beside the wharf. Fog comes in from the harbor now and then', cap: 37, got: 0 });
    this.k = 0; this.to = 0; this.past = false; this.wait = FIRST; this.left = 0; this.out = 0; this.horn = 0; this.day = level.fogColor.clone(); this.density = DAY; const scene = level.scene;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 16), new THREE.MeshBasicMaterial({ color: GRAY, side: THREE.BackSide, transparent: true, opacity: 0, fog: false, depthWrite: false })); this.dome.renderOrder = 6; this.dome.visible = false; this.dome.frustumCulled = false; this.dome.userData.noWall = true; scene.add(this.dome);
    this.then = new Past(level, this); level.toys.push(this);
  }
  /** Everything of today that stands in the scene, and the toys of today: put away, or back again */
  #swap(past) {
    const L = this.level, N = L.now; if (this.past === past) return; this.past = past; this.game.hud.hush();
    if (past) { for (const t of L.toys) t.tell?.stop?.(); this.kept = { toys: L.toys, seen: N.objs.map((o) => o.visible), on: N.cols.map((c) => c.on) }; for (const o of N.objs) o.visible = false; for (const c of N.cols) c.on = false; L.toys = [this, ...this.then.toys]; } else { const K = this.kept; N.objs.forEach((o, i) => { o.visible = K.seen[i]; }); N.cols.forEach((c, i) => { c.on = K.on[i]; }); L.toys = K.toys; this.kept = null; }
    this.then.show(past); this.game.note(past ? 'fg_was' : 'fg_back');
  }
  /** Is this a good moment? Never on a ride, in a talk or asleep, and only where the fog lies */
  get free() { const p = this.cat, G = this.game; return !p.host && G.state === 'play' && !G.hud.open && !this.level.indoors(p.pos) && off(p.pos) < 4; }
  call() { if (this.to) return; this.then.ready(); this.to = 1; this.left = STAY; this.out = 0; this.horn = 0.2; }
  lift() { this.to = 0; this.wait = EACH; }
  /** Somebody is busy with something of that day: it stays a little longer */
  stay(secs = 100) { this.left = Math.max(this.left, secs); }
  blow(dt) {
    this.then.swingBell(dt);
    const G = this.game, L = this.level, p = this.cat, A = G.audio; if (G.state !== 'play') dt = Math.min(dt, 0.05);
    if (!this.to && this.k <= 0) { if (this.free) this.wait -= dt; if (this.wait < 14 && this.wait + dt >= 14) this.#blare(0.5); if (this.wait <= 0) this.call(); }
    if (this.to) { this.age = (this.age || 0) + dt; this.left -= dt; this.out = off(p.pos) > 3 || L.indoors(p.pos) ? this.out + dt : 0; if (!p.host && ((this.left < 0 && !G.hud.open) || this.out > 1.5 || this.age > MOST)) this.lift(); } else this.age = 0;
    // In: 0 … .62 it gets thicker, at .62 the day changes, and up to 1 it thins. Out: back the same way
    const was = this.k, held = this.k < 0.62 !== was < 0.62 && p.host; this.k = clamp(this.k + (this.to ? 1 : -1) * (dt / 14)); if (p.host && was < 0.62 !== this.k < 0.62) this.k = was; void held; if (this.past !== this.k >= 0.62) this.#swap(this.k >= 0.62);
    if ((this.horn -= dt) < 0 && this.k > 0) { this.horn = 24 + Math.random() * 14; this.#blare(0.35 + 0.65 * this.k); }
    const k = this.k; if (k <= 0 && was <= 0) return; const ln = Math.log, u = smooth(0, 0.58, k), v = smooth(0.66, 1, k), D = Math.exp(k < 0.62 ? ln(DAY) + (ln(WALL) - ln(DAY)) * u : ln(WALL) + (ln(THEN) - ln(WALL)) * v); this.density = D; PAST.k.value = smooth(0.34, 0.6, k); L.sun.intensity = (this.sun ||= L.sun.intensity) * (1 - 0.95 * PAST.k.value);
    const c = L.fogColor, f = L.scene.fog; c.copy(this.day).lerp(WHITE, smooth(0, 0.45, k)).lerp(GRAY, smooth(0.66, 1, k)); f.color.copy(c); f.density = D; if (!this.thick) { this.thick = []; L.scene.traverse((o) => { const U = o.material?.uniforms; if (U?.uFogD) this.thick.push([U.uFogD, U.uFog, U.uFog?.value !== c && U.uFog.value.clone()]); }); } for (const [d, q, own] of this.thick) { d.value = D; if (own) q.value.copy(own).lerp(c, smooth(0, 0.3, k)); }
    if (L.air) L.air.haze = D > DAY * 1.5 ? D : 0; this.dome.visible = k > 0.02; this.dome.material.opacity = smooth(0.02, 0.5, k); this.dome.material.color.copy(c); this.dome.position.copy(G.camera.position); if (this.past) this.then.move(dt);
  }
  /** The horn at Long Point, over the water */
  #blare(g) { const A = this.game.audio; for (const [f, v] of [[96, 0.15], [192, 0.06], [288, 0.028]]) { A.tone({ f, f1: f * 0.99, t: 2.3, g: v * g, a: 0.25, type: 'triangle', wet: 1 }); A.tone({ f: f * 0.79, f1: f * 0.78, t: 1.5, g: v * g, a: 0.1, type: 'triangle', wet: 1, delay: 2.5 }); } }
  see(cam) { this.then.see(cam); }
  target(p) { return this.then.bell.target(p); }
  markers() { return this.then.bell.markers(); }
}
void damp; void V3;
