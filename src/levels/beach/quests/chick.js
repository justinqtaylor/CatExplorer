import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeHen } from '../../../entities/animals.js';
import { makeChick } from '../../../entities/babies.js';
import { Toy } from '../../toy.js';
import { SEA } from '../layout.js';
import { site } from '../sites.js';
import { TownKit, boxGeo } from '../town/parts.js';

// A chick sits in an empty crate that has come off a golf cart, and cries. A cat that lies down next to it wins it over, and from then on it rides on her back. Somewhere in Balfour Town is the hen it belongs to.
// Several hens there have chicks, or look as if they might. Which one it is can be seen: hers have the same black and pale down as this one, and she is the only one that does not peck, but walks up and down and calls.
// The chick hears her too, and turns its head. A hen that is not its mother chases it away, as hens do.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const CHICK_ACTIVITY = { id: 'lostchick', name: 'A chick on its own', hint: 'Somebody is cheeping by the parked golf cart in Balfour Town', cap: 16 };
/** What is remembered: it has come with her, it is home again. */
const MET = 'chick', HOME = 'chickhome';
/** Its down: 2 is black with a pale belly. The hen in the other yard looks the same as its mother, but hers are brown. */
const OURS = 2, FAMILIES = [{ at: 'hens', kinds: [OURS, OURS, OURS, OURS], lost: true }, { at: 'hens2', kinds: [3, 3, 3, 3, 3] }];
/** Where it can sit on her, the best place first: a bone, how far along her at rest, and what must not be on her head for it. */
const SEATS = [['chest', 0.045], ['hips', -0.115], ['head', 0]];
const HEAR = 85, FAR = 24;

/** A hen with her chicks, in a yard that they have scratched bare. The one who is looking for somebody never stands still for long. */
class Family {
  constructor(level, { at, kinds, lost }) {
    const S = site(at); this.level = level; this.at = new V(S.x, level.heightAt(S.x, S.z), S.z); this.r = S.hw - 0.6; this.lost = !!lost; const h = (this.hen = Object.assign(makeHen(2), { pos: this.at.clone(), yaw: rnd(0, TAU), want: 0, v: 0, t: 1, state: 'peck', ph: rnd(0, 9), call: 4, tall: 0, sit: 0, side: 1 })); level.scene.add(h.group);
    this.chicks = kinds.map((k, i) => this.#add(makeChick(k), i, new V(S.x + Math.cos(i * 1.7) * 0.4, 0, S.z + Math.sin(i * 1.7) * 0.4))); this.probe = new V();
  }
  #add(k, i, at) { Object.assign(k, { pos: at, yaw: rnd(0, TAU), v: 0, ph: i * 2.1, off: this.#off(i) }); this.level.scene.add(k.group); return k; }
  #off(i) { return [((i % 3) - 1) * 0.24 + (i > 2 ? 0.12 : 0), -0.33 - (i > 2 ? 0.2 : 0) - (i % 2) * 0.07]; }
  /** One more, or rather: all of them again. */
  take(k) { k.off = this.#off(this.chicks.length); k.v = 0; k.ph = 3; this.chicks.push(k); this.lost = false; }
  free(x, z, r) { const ph = this.level.physics, y = this.level.heightAt(x, z); return ph.ground(x, z, y + 1).y < y + 0.08 && !ph.resolve(this.probe.set(x, y, z), r, 0.5, 0.12); }
  #goal() { const h = this.hen; for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), r = this.r * Math.sqrt(Math.random()), x = this.at.x + Math.cos(a) * r, z = this.at.z + Math.sin(a) * r; if (flat(h.pos, { x, z }) > (this.lost ? 1.8 : 1) && this.free(x, z, 0.16)) return { x, z }; } return this.at; }
  /** `cat`: whether she is afraid of the cat. `come`: her own chick, while it runs to her. */
  update(dt, p, { cat = true, come = null } = {}) {
    const L = this.level, h = this.hen, d = flat(p.pos, h.pos), near = d < 80; h.group.visible = near; for (const k of this.chicks) k.group.visible = d < 48; if (!near) return; h.t -= dt; let goal = 0, neck = 0, turn = 0, jab = 0;
    if (cat && !p.host && Math.abs(p.pos.y - h.pos.y) < 1.2 && ((d < 2.6 && p.speed > 4.6) || d < 0.55) && h.state !== 'flee') { h.state = 'flee'; h.t = rnd(0.8, 1.5); h.want = toward(p.pos, h.pos) + rnd(-0.5, 0.5); L.game.audio.cluck(); }
    if (come) { h.state = 'wait'; h.want = toward(h.pos, come.pos); goal = 0; const c = flat(h.pos, come.pos); neck = c > 0.8 ? -0.25 : 0.35; if (c > 1.6) goal = 0.9; h.yaw = dampAngle(h.yaw, h.want, 6, dt); }
    else if (h.state === 'wait') { h.state = 'peck'; h.t = 3; }
    else if (h.state === 'flee') { goal = 3.4; if (h.t < 0) { h.state = 'peck'; h.t = 1; } }
    else if (h.state === 'walk') { goal = this.lost ? 1.05 : 0.5; h.want = toward(h.pos, h.to); if (flat(h.pos, h.to) < 0.2 || h.t < 0) { h.state = this.lost ? 'look' : 'peck'; h.t = this.lost ? rnd(1.2, 2.6) : rnd(3, 8); h.side = Math.random() < 0.5 ? -1 : 1; } neck = this.lost ? -0.12 : 0; }
    else if (h.state === 'look') { neck = -0.32; turn = Math.sin(h.t * 2.1) * 1.0 * h.side; if (h.t < 0) { h.state = 'walk'; h.to = this.#goal(); h.t = 8; } }
    else { jab = Math.max(0, Math.sin(h.ph * 1.7)) * 1.5; if (this.lost) { h.state = 'look'; h.t = 1; } else if (h.t < 0) { h.state = 'walk'; h.to = this.#goal(); h.t = 9; } }
    h.v = damp(h.v, goal, 8, dt); if (h.v > 0.05) h.yaw = dampAngle(h.yaw, h.want, h.state === 'flee' ? 10 : 5, dt); h.pos.x += Math.sin(h.yaw) * h.v * dt; h.pos.z += Math.cos(h.yaw) * h.v * dt; if (L.physics.resolve(h.pos, 0.15, 0.5, 0.12) && h.state !== 'wait') { h.want += dt * 6; if (h.state === 'walk') h.t = Math.min(h.t, 0.4); } h.pos.y = L.heightAt(h.pos.x, h.pos.z); h.group.position.copy(h.pos); h.group.rotation.y = h.yaw;
    h.ph += dt * (3 + h.v * 9); h.tall = damp(h.tall, neck, 6, dt); h.turn = damp(h.turn || 0, turn, 6, dt); h.sit = damp(h.sit, come && flat(h.pos, come.pos) < 0.6 ? 1 : 0, 2.5, dt); const b = h.bones, w = Math.min(1, h.v * 1.5); b.l.rotation.x = Math.sin(h.ph * 2) * 0.6 * w; b.r.rotation.x = -b.l.rotation.x; b.body.rotation.x = jab * 0.35 + Math.min(0, h.tall) * 0.3; b.body.position.y = 0.2 - h.sit * 0.07; b.neck.rotation.set(jab * 0.75 + Math.sin(h.ph * 4) * 0.12 * w + h.tall, h.turn, 0, 'YXZ');
    // She calls: a few quick notes, the last one long. The others do not
    if (this.lost && !come && L.game.state === 'play' && (h.call -= dt) < 0) { h.call = rnd(4.5, 8); if (d < HEAR) { const A = L.game.audio, g = 0.25 + smooth(HEAR, 6, d); A.from(h.pos, () => { for (let i = 0; i < 5; i++) A.tone({ f: 540 + i * 25 + rnd(-20, 20), f1: i === 4 ? 420 : 330, t: i === 4 ? 0.3 : 0.07, g: 0.04 * g, type: 'square', delay: i * 0.15 }); }); this.called = L.time; } }
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), calm = h.v < 0.1 && !this.lost; if (d < 48) this.chicks.forEach((k, i) => {
      if (k.away) return; if (calm) { if ((k.next = (k.next ?? 0) - dt) < 0) { k.next = rnd(1.5, 5); const a = rnd(0, TAU), r = rnd(0.25, 0.7); k.spot = { x: h.pos.x + Math.cos(a) * r, z: h.pos.z + Math.sin(a) * r }; } tmp.set(k.spot?.x ?? h.pos.x, 0, k.spot?.z ?? h.pos.z); } else { k.next = 0; tmp.set(h.pos.x + k.off[0] * c + k.off[1] * s, 0, h.pos.z - k.off[0] * s + k.off[1] * c); }
      const l = flat(k.pos, tmp); k.v = damp(k.v, l > 0.08 ? Math.min(4, 0.25 + l * 2.8) : 0, 10, dt); if (k.v > 0.06) { k.yaw = dampAngle(k.yaw, toward(k.pos, tmp), 9, dt); k.pos.x += Math.sin(k.yaw) * k.v * dt; k.pos.z += Math.cos(k.yaw) * k.v * dt; }
      for (const o of [h, ...this.chicks]) { if (o === k || o.away) continue; const q = flat(k.pos, o.pos), m = o === h ? 0.15 : 0.1; if (q < m && q > 1e-3) { k.pos.x += ((k.pos.x - o.pos.x) / q) * (m - q) * 0.4; k.pos.z += ((k.pos.z - o.pos.z) / q) * (m - q) * 0.4; } } if (!p.host) { const q = flat(k.pos, p.pos); if (q < 0.24 && q > 1e-3) { k.pos.x += ((k.pos.x - p.pos.x) / q) * (0.24 - q); k.pos.z += ((k.pos.z - p.pos.z) / q) * (0.24 - q); } }
      k.pos.y = L.heightAt(k.pos.x, k.pos.z); k.ph += dt; k.group.position.copy(k.pos); k.group.rotation.y = k.yaw; k.pose(dt, { v: k.v, peck: k.v < 0.1 && Math.sin(k.ph * 0.9 + i) > 0.2 ? Math.max(0, Math.sin(k.ph * 9)) : 0, flap: smooth(1.8, 3.2, k.v), look: k.v < 0.1 ? Math.sin(k.ph * 0.7 + i) * 0.5 : 0 });
    }); if (d < 14 && Math.random() < dt * 0.3) L.game.audio.peep(clamp(1.1 - d / 14) * 0.7);
  }
}

/** The crate: thin slats round a frame, lying on its side with the open end to the beach, and some straw in it. In front of it lies a black feather with a white edge. */
function crate(level, S, y) {
  const { c } = level.town.mats, k = new TownKit(level.physics, { x: S.x, y, z: S.z, yaw: S.yaw }), R = rng(31), w = 0.52, h = 0.34, d = 0.4, j = () => (R() - 0.5) * 0.012, m = () => (R() < 0.5 ? c.pine : c.ply);
  for (const s of [-1, 1]) for (const v of [0.02, h - 0.02]) k.add(c.brown, boxGeo(0.03, 0.03, d, 1, true), s * (w / 2 - 0.022), v, 0); for (const [n, a] of [[4, 0], [4, 1]]) for (let i = 0; i < n; i++) if (!(a && i === 2)) k.add(m(), boxGeo(w / n - 0.012, 0.011, d + 0.01, 1, true), -w / 2 + (i + 0.5) * (w / n) + j(), a ? h + 0.004 : 0.006, j(), 0, 0, j());
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add(m(), boxGeo(0.011, h / 3 - 0.016, d + 0.01, 1, true), s * (w / 2 + 0.004), (i + 0.5) * (h / 3), j(), j()); for (let i = 0; i < 3; i++) k.add(m(), boxGeo(w, h / 3 - 0.018, 0.011, 1, true), j(), (i + 0.5) * (h / 3), -d / 2 - 0.002, 0, 0, j());
  const straw = level.town.mats.paint(0xc9a558, 0.85), pale = level.town.mats.paint(0xdcc27e, 0.85); for (let i = 0; i < 130; i++) { const l = 0.05 + R() * 0.1, a = R() * TAU, x = (R() - 0.5) * (w - 0.1), z = (R() - 0.55) * (d - 0.04) + (R() < 0.25 ? 0.16 : 0); k.add(i % 3 ? straw : pale, new THREE.BoxGeometry(l, 0.002, 0.0035), x, 0.016 + R() * 0.02 * (z < d / 2 ? 1 : 0.2) - (z > d / 2 ? 0.012 : 0), z, (R() - 0.5) * 0.3, a, (R() - 0.5) * 0.3); }
  k.solid(w, 0.02, 0, -d / 2, h, 0, 0, 'nocam'); for (const s of [-1, 1]) k.solid(0.02, d, s * w / 2, 0, h, 0, 0, 'nocam'); k.solid(w, d, 0, 0, h + 0.012, h - 0.03, 0, 'nocam'); k.finish(level.scene); level.fade(k.group, 0, 90);
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d'), leaf = (e) => { g.beginPath(); g.moveTo(32, 122); g.bezierCurveTo(4 + e, 96, 2 + e, 34, 32, 4 + e); g.bezierCurveTo(62 - e, 34, 60 - e, 96, 32, 122); g.fill(); }; g.fillStyle = '#e9e4d6'; leaf(0); g.fillStyle = '#1b1817'; leaf(9); g.strokeStyle = '#8d8472'; g.lineWidth = 2; g.beginPath(); g.moveTo(32, 128); g.lineTo(32, 14); g.stroke(); for (let i = 0; i < 26; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.3)'; g.lineWidth = 1; const q = 18 + i * 4; g.beginPath(); g.moveTo(32, q + 6); g.lineTo(i % 3 ? 8 : 56, q - 6); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const fg = new THREE.PlaneGeometry(0.034, 0.07, 4, 6), P = fg.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.006 * Math.cos(P.getY(i) * 30) - 30 * P.getX(i) ** 2 * 0.3); fg.computeVertexNormals(); const f = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 })); const q = k.world(0.17, 0.012, 0.36); f.position.set(q.x, level.heightAt(q.x, q.z) + 0.008, q.z); f.rotation.set(-1.45, 0, 0.9); f.castShadow = f.receiveShadow = true; level.scene.add(f); level.fade(f, 0, 30); return k;
}

/** The one that has to find its mother, and everything that belongs to it. */
export class LostChick extends Toy {
  exit = 'Climb out';
  constructor(level) {
    super(level, 'lostchick'); const S = site('crate'), y = level.heightAt(S.x, S.z); this.k = crate(level, S, y); this.nest = this.k.world(0.03, 0.022, -0.09); this.mouth = this.k.world(0.02, 0, 0.27); this.bed = this.k.world(0.56, 0, 0.6); this.bed.y = level.heightAt(this.bed.x, this.bed.z); this.yaw = S.yaw; this.view = { yaw: S.yaw - 0.5, pitch: 0.26, dist: 1.75, look: this.k.world(0.2, 0.2, 0.3) };
    this.families = FAMILIES.map((f) => new Family(level, f)); this.mum = this.families[0]; const k = (this.c = Object.assign(makeChick(OURS), { pos: this.nest.clone(), vel: new V(), from: new V(), yaw: S.yaw + 0.3, v: 0, ph: 0, look: 0, tilt: 0, turn: 0, flap: 0, lean: 0, t: 0, away: true })); level.scene.add(k.group); this.shy = 0; this.cry = 1; this.seen = new Map(); this.tried = new Set(['street', 1].filter((k) => this.game.noted('chickno' + k))); this.fits = new Map(); this.was = new V(1e9, 0, 0); this.rest = 0; this.next = 0;
    this.state = this.game.noted(HOME) ? 'home' : this.game.noted(MET) ? 'ride' : 'crate'; if (this.state === 'home') { k.away = false; k.pos.copy(this.mum.at); this.mum.take(k); }
    level.log.add({ id: 'lostchick', act: 'lostchick', title: 'A lost chick', from: 'The crate by the parked golf cart', about: 'It sat all alone in an empty crate that had come off a cart. It is much too small for that. Somewhere there is a hen who is looking for it.', begun: () => this.game.noted(MET), done: () => this.game.noted(HOME), next: () => (this.state === 'wait' ? 'It could not keep up. Go back for it' : 'Take it to the hens in town, and look closely at the chicks they have'), marks: () => this.#marks() });
  }
  /** Where the hens are that it has not been shown to yet, the nearest first. If it has been left behind, then that place comes before everything else. */
  #marks() {
    if (this.state === 'wait') return [{ x: this.c.pos.x, z: this.c.pos.z, label: 'The chick' }]; const p = this.cat.pos, l = [{ x: 71, z: 38, r: 30, id: 'street' }, ...this.families.map((f, i) => ({ x: f.at.x + [14, -16][i], z: f.at.z + [-17, 13][i], r: 45, id: i }))].filter((m) => !this.tried.has(m.id)); const d = (m) => Math.hypot(m.x - p.x, m.z - p.z) * (m.id === this.lead ? 0.7 : 1); l.sort((a, b) => d(a) - d(b)); this.lead = l[0]?.id; return l.map(({ x, z, r }) => ({ x, z, r, label: 'Hens' }));
  }
  get free() { return this.state === 'crate'; }
  markers() {
    if (this.state === 'home') return []; if (this.free || this.state === 'wait') return [{ pos: this.c.pos, label: 'A chick' }];
    const m = this.#marks()[0]; return m ? [{ pos: (this.where ||= new V()).set(m.x, this.level.heightAt(m.x, m.z) + 0.7, m.z), label: 'Hens. One of them may be its mother' }] : [];
  }
  target(p) { return this.free && this.shy <= 0 && this.rest <= 0 && !p.host && p.grounded && Math.abs(p.pos.y - this.bed.y) < 0.5 && flat(p.pos, this.mouth) < 1.5 ? { pos: this.nest, label: 'Lie down next to it', range: 1.8, act: () => { this.from = p.pos.clone(); this.t = 0; this.c.t = 0; this.step = 0; p.attach(this); } } : null; }

  // ---- In the crate ----
  /** She lies down with her side to the crate. It takes a few steps, stops, looks, and takes a few more. */
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.8, t), c = this.c; tmp.copy(this.bed); p.pos.lerpVectors(this.from, tmp, u); p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.3).y; p.hostSpeed = u < 1 ? 0.9 : 0; p.yaw = dampAngle(p.yaw, u < 0.6 ? toward(this.from, this.bed) : this.yaw - Math.PI / 2 - 0.12, 5, dt); p.pose = u < 1 ? 'walk' : t < 1.3 ? 'stand' : 'loaf'; p.happy = 1; p.gaze = c.pos; p.model.purr = damp(p.model.purr || 0, t > 2 ? 1 : 0, 2, dt);
    const go = mv.mag > 0.4 || input.hit('jump') || input.hit('act'); if (t < 0.9 || !go) return true; if (this.step < 9) { this.rest = 0.5; return false; } return false;
  }
  released(p) { p.model.purr = 0; p.gaze = null; if (this.state === 'crate') { this.shy = 1.6; this.game.audio.peep(1); } }
  #crate(dt, p) {
    const c = this.c, A = this.game.audio, d = flat(p.pos, this.mouth), host = p.host === this, live = this.game.state === 'play'; this.shy = Math.max(0, this.shy - dt); if (live && !host && d < 5 && !p.host && (p.speed > 5 ? d < 4.5 : !p.grounded && d < 1.8)) { if (this.shy <= 0) A.peep(1); this.shy = 2.2; if (!this.told && d < 3.4) { this.told = true; this.game.hud.hint('A chick is sitting in that crate. That was too fast for it. Keep still for a moment', 5.5); } }
    let to = this.nest, v = 0, look = 0, tilt = 0; if (host && this.t > 1.8) {
      // Out it comes, bit by bit, up to her, and then up on her
      const way = [this.k.world(0.02, 0.02, 0.08), this.k.world(-0.04, 0, 0.33), this.k.world(0.1, 0, 0.46)]; if (this.step < 3) { to = way[this.step]; if (flat(c.pos, to) < 0.04) { if ((c.t += dt) > [0.9, 1.5, 1.8][this.step]) { this.step++; c.t = 0; A.peep(0.6 + 0.2 * this.step); if (this.step === 3) { this.step = 9; this.#won(p); return; } } look = Math.sin(this.t * 2.2) * 0.7; tilt = 0.35; } else v = 0.75; }
    } else if (this.shy > 0) { to = tmp2.copy(this.nest).add(tmp.copy(this.nest).sub(this.mouth).multiplyScalar(0.22)).setY(this.nest.y); v = 1.6; this.step = 0; } else { this.step = 0; v = 0.7; look = d < 9 ? clamp(wrapAngle(toward(c.pos, p.pos) - c.yaw), -1, 1) : Math.sin(this.level.time * 0.7) * 0.6; }
    const l = flat(c.pos, to); if (l > 0.03) { c.v = damp(c.v, Math.min(v, l * 6), 12, dt); c.yaw = dampAngle(c.yaw, toward(c.pos, to), 10, dt); const s = Math.min(l, c.v * dt); c.pos.x += ((to.x - c.pos.x) / l) * s; c.pos.z += ((to.z - c.pos.z) / l) * s; } else { c.v = damp(c.v, 0, 12, dt); c.yaw = dampAngle(c.yaw, host && this.t > 1.8 ? toward(c.pos, p.pos) : this.yaw + 0.25, 4, dt); }
    const inside = flat(c.pos, this.nest) < 0.3; c.pos.y = damp(c.pos.y, inside ? this.nest.y : this.level.heightAt(c.pos.x, c.pos.z), 14, dt); this.#draw(dt, { v: c.v, look: c.v > 0.2 ? 0 : look, tilt, flap: this.shy > 1.9 ? 0.8 : 0 }, this.shy > 0 ? 0.02 : 0);
    // It cries as lost chicks do, loud and falling, until somebody is there
    if (live) A.hark(host ? 0 : smooth(16, 32, d));
    if (live && this.shy <= 0 && !host && (this.cry -= dt) < 0) { this.cry = rnd(0.9, 2.2); const g = smooth(42, 3, d); if (g > 0.02) { A.from(c.pos, () => { for (let i = 0; i < 3; i++) A.tone({ f: 4300 + rnd(-150, 150), f1: 3000, t: 0.13, g: 0.03 * g, a: 0.012, delay: i * 0.24, wet: 1 }); }); if (!this.heard && d < 13) { this.heard = true; this.game.hud.hint('Somebody very small is crying, close to the golf cart', 5); } } }
  }
  #won(p) { const G = this.game, c = this.c; G.note(MET); this.state = 'hop'; c.t = 0; c.from.copy(c.pos); G.audio.peep(1.2); this.earn(4, 'It has stopped crying', c.pos); G.particles.hearts(tmp.copy(c.pos).setY(c.pos.y + 0.3), 3); p.happy = 3; this.level.later(1.4, () => { if (!this.game.noted(HOME)) this.level.log.began('lostchick'); }); this.level.later(4.4, () => { if (p.host === this) G.hud.hint('It would like to stay up there. Get up when you are ready', 5); }); }

  // ---- With her ----
  /** A place on her back that nobody has taken: a bag or a small friend may be there already. Measured once on each cat. */
  #seat(p, out) {
    const m = p.model, B = m.bones; let F = this.fits.get(m); if (!F) { const f = m.real?.field, R = m.real?.bones, top = (z) => { let y = f ? 0.5 : 0.392; if (f) while (y > 0.25 && f(0, y, z) > 0) y -= 0.001; return y; }; F = SEATS.map(([b, z]) => (b === 'head' ? new V(0, 0.083, 0.008) : new V(0, top(z) - (R?.[b].pos[1] ?? 0.3) + 0.004, z - (R?.[b].pos[2] ?? (b === 'chest' ? 0.04 : -0.1))))); this.fits.set(m, F); }
    const G = this.game, others = G.buddies.all.map((k) => G[k]?.group).filter((g) => g?.visible && g.position.distanceTo(p.pos) < 0.9); for (let i = 0; i < SEATS.length; i++) { const [b] = SEATS[i]; if (b === 'head' && (m.worn.hat || m.worn.straw)) continue; B[b].updateWorldMatrix(true, false); out.copy(F[i]).applyMatrix4(B[b].matrixWorld); if (others.every((g) => g.position.distanceTo(out) > 0.2)) { this.on = i; const e = B[b].matrixWorld.elements; this.slope = b === 'head' ? 0 : Math.atan2(e[9], Math.hypot(e[8], e[10])); return true; } } return false;
  }
  /** Sea, brine or a puddle: it does not go in there. */
  #wet(x, y, z) { return y < SEA + 0.05 + (this.level.tide?.y || 0) || this.level.soak?.depth?.({ pos: tmp2.set(x, y, z) }) > 0.02; }
  /** A step on foot. Returns whether it got on. */
  #walk(q, v, dt) {
    const c = this.c, P = c.pos, d = flat(P, q), ph = this.level.physics, x = P.x, z = P.z; c.v = damp(c.v, v, 10, dt); if (d < 0.01 || c.v < 0.03) return true; c.yaw = dampAngle(c.yaw, toward(P, q), 11, dt); const s = Math.min(c.v * dt, d); P.x += Math.sin(c.yaw) * s; P.z += Math.cos(c.yaw) * s; ph.resolve(P, 0.05, 0.13, 0.18); const g = ph.ground(P.x, P.z, P.y + 0.24).y; if (P.y - g > 0.7 || this.#wet(P.x, g, P.z)) { P.x = x; P.z = z; c.v = 0; return false; } P.y = damp(P.y, g, 18, dt); return d - flat(P, q) > s * 0.25;
  }
  #draw(dt, s, low = 0) { const c = this.c; if (this.state !== 'ride') c.lean = damp(c.lean, 0, 12, dt); c.ph += dt; c.group.visible = true; c.group.position.copy(c.pos); c.group.position.y -= low; c.group.rotation.set(-c.lean, c.yaw, 0, 'YXZ'); c.flap = damp(c.flap, s.flap || 0, 12, dt); c.lk = damp(c.lk || 0, s.look || 0, 7, dt); c.pose(dt, { v: s.v || 0, peck: s.peck || 0, flap: c.flap, look: c.lk, tilt: s.tilt || 0 }); }
  #off(p, hard) { const c = this.c, a = p.yaw + (Math.random() < 0.5 ? 1 : -1) * rnd(1.2, 1.9); this.state = 'air'; c.vel.set(Math.sin(a) * 1.1 + p.vel.x * 0.25, 1.4, Math.cos(a) * 1.1 + p.vel.z * 0.25); this.game.audio.peep(1.2); if (hard && !this.fell) { this.fell = true; this.game.hud.hint('It has tumbled off. Wait for it, and it climbs back up', 5); } }

  #ride(dt, p) {
    const c = this.c, G = this.game; if (!this.#seat(p, tmp)) { this.#off(p); return; } if (p.lastLanding?.drop > 3.2) { c.pos.copy(tmp); this.#off(p, true); return; }
    if (this.guest !== undefined && ((this.guest -= dt) < 0 || p.speed > 1.2)) { this.#off(p); return; }
    c.pos.copy(tmp); c.v = 0; if ((c.t -= dt) < 0) { c.t = rnd(1, 4); c.look = rnd(-1, 1); c.turn = Math.random() < 0.3 ? rnd(-1.2, 1.2) : 0; if (Math.random() < 0.35) G.audio.peep(0.6); } let look = c.look, turn = p.speed > 2 ? 0 : c.turn, tilt = Math.sin(this.level.time * 0.8) > 0.6 ? 0.35 : 0; const run = smooth(3, 8, p.speed);
    // It has heard her before anybody else has
    const M = this.mum, h = M.hen.pos; if (this.guest === undefined) G.audio.hark(smooth(HEAR * 0.8, HEAR * 1.1, flat(p.pos, h))); if (this.guest === undefined && M.called !== undefined && this.level.time - M.called < 2.4 && flat(p.pos, h) < HEAR) { const a = wrapAngle(toward(c.pos, h) - p.yaw); turn = clamp(a, -1.5, 1.5); look = clamp(a - turn, -1, 1); tilt = 0; if (this.answer !== M.called && this.level.time - M.called > 0.9) { this.answer = M.called; G.audio.peep(1.2); c.squash(); if ((this.heard2 = (this.heard2 || 0) + 1) < 3) G.hud.hint('It has heard somebody. Go where it is looking', 5); } }
    c.yaw = p.yaw + (c.tn = damp(c.tn || 0, turn, 5, dt)); c.lean = damp(c.lean, clamp(this.slope * 0.75, -0.3, 0.7) * Math.cos(c.yaw - p.yaw), 8, dt); this.#draw(dt, { flap: p.grounded || p.host ? run * 0.25 : 0.9, look: look * (1 - run), tilt }, 0.02 + Math.max(0, this.slope) * 0.012); c.group.visible = p.model.group.visible;
    if (this.guest === undefined) this.#hens(p);
  }
  #foot(dt, p) {
    const c = this.c, d = flat(c.pos, p.pos), up = Math.abs(p.pos.y - c.pos.y); if (d > FAR || (up > 3 && d > 4)) { this.state = 'wait'; this.level.log.moved('lostchick'); return; } const calm = p.speed < 0.8 && p.grounded && !p.host; this.stuck = this.#walk(p.pos, d > 0.42 ? clamp(d * 2.6, 0.5, 4.3) : 0, dt) || d < 0.6 ? 0 : (this.stuck || 0) + dt; c.t += dt;
    this.#draw(dt, { v: c.v, flap: smooth(2.4, 3.6, c.v), look: c.v < 0.2 ? clamp(wrapAngle(toward(c.pos, p.pos) - c.yaw), -1, 1) : 0 }); if ((this.cry -= dt) < 0) { this.cry = rnd(0.8, 2); this.game.audio.peep(smooth(16, 1, d)); }
    if (((d < 0.62 && up < 0.5) || (calm && this.stuck > 0.8 && d < 2.6)) && (calm || p.host) && this.#seat(p, tmp)) { this.state = 'hop'; c.t = 0; c.from.copy(c.pos); this.game.audio.peep(1); }
  }
  /** It has been left behind: it sits where it is, and cries. */
  #wait(dt, p) { const c = this.c, d = flat(c.pos, p.pos); c.v = 0; this.game.audio.hark(smooth(36, 60, d)); c.group.visible = d < 60; if (d < 8 && !p.host && Math.abs(p.pos.y - c.pos.y) < 2) { this.state = 'foot'; return; } this.#draw(dt, { look: Math.sin(this.level.time * 0.7) * 0.7 }, 0.012); c.group.visible = d < 60; if ((this.cry -= dt) < 0) { this.cry = rnd(1.2, 2.6); const g = smooth(60, 4, d); if (g > 0.02) this.game.audio.from(c.pos, () => { for (let i = 0; i < 3; i++) this.game.audio.tone({ f: 4300, f1: 3000, t: 0.13, g: 0.03 * g, a: 0.012, delay: i * 0.24, wet: 1 }); }); } }
  #hop(dt, p) { const c = this.c, u = Math.min(1, (c.t += dt) / 0.55); if (!this.#seat(p, tmp)) { this.state = 'foot'; return; } c.pos.lerpVectors(c.from, tmp, u); c.pos.y += Math.sin(u * Math.PI) * 0.22; c.yaw = dampAngle(c.yaw, u < 0.6 ? toward(c.from, tmp) : p.yaw, 9, dt); this.#draw(dt, { flap: 1 }); if (u >= 1) { this.state = 'ride'; c.t = 1; c.tn = wrapAngle(c.yaw - p.yaw); c.turn = 0; c.squash(); this.game.audio.peep(1); if (this.guest !== undefined && this.guest > 5) this.game.particles.hearts(tmp.copy(c.pos).setY(c.pos.y + 0.2), 2); } }
  #air(dt) { const c = this.c, ph = this.level.physics; c.vel.y -= 5 * dt; c.pos.addScaledVector(c.vel, dt); ph.resolve(c.pos, 0.05, 0.13, 0.05); const g = Math.max(ph.ground(c.pos.x, c.pos.z, c.pos.y + 0.3).y, SEA + (this.level.tide?.y || 0)); c.yaw = dampAngle(c.yaw, Math.atan2(c.vel.x, c.vel.z), 6, dt); this.#draw(dt, { flap: 1 }); if (c.pos.y <= g && c.vel.y < 0) { c.pos.y = g; c.squash(); c.v = 0.5; this.stuck = 0; this.cry = 0.6; if (this.guest !== undefined) { this.guest = undefined; this.state = 'home'; c.away = false; } else this.state = 'foot'; } }

  // ---- Hens ----
  /** All the hens of the island that there are at the moment, wherever they live. */
  get hens() { if (!this.all) { this.all = []; for (const t of this.level.toys) if (t !== this) for (const h of [...(Array.isArray(t.hens) ? t.hens : []), t.hen, ...(Array.isArray(t.birds) ? t.birds.slice(1) : [])]) if (h?.bones?.neck && h.pos && h.group && !this.all.some((o) => o.h === h)) this.all.push({ h, id: t.id === 'rooster' ? 'street' : t.id }); this.families.forEach((f, i) => i && this.all.push({ h: f.hen, id: i })); } return this.all; }
  /** She is standing next to a hen. If it is the right one, that is the end of the story. Otherwise it goes over and asks. */
  #hens(p) {
    if (!this.tip && p.speed > 0.4 && this.hens.some((o) => o.h.group.visible && !this.tried.has(o.id) && flat(p.pos, o.h.pos) < 4.5)) { this.tip = true; this.game.hud.hint('Keep still beside a hen, and the chick will go and ask her', 5); }
    const M = this.mum, h = M.hen; if (!p.host && flat(p.pos, h.pos) < 5 && Math.abs(p.pos.y - h.pos.y) < 1.2 && p.speed < 6) { this.#home(p); return; }
    if (p.host || !p.grounded || p.speed > 0.9 || this.level.time < this.next) return; let best = null, bd = 3; for (const o of this.hens) { if (this.tried.has(o.id)) continue; const d = flat(p.pos, o.h.pos); if (o.h.group.visible && d < bd && Math.abs(p.pos.y - o.h.pos.y) < 0.6 && o.h.v < 1.2 && this.level.time - (this.seen.get(o.h) ?? -99) > 25) { bd = d; best = o; } } if (!best) return;
    this.state = 'ask'; this.with = best; this.t = 0; this.beat = 0; this.seen.set(best.h, this.level.time); const c = this.c, a = toward(p.pos, best.h.pos); c.vel.set(Math.sin(a) * 1.2, 1.2, Math.cos(a) * 1.2); this.game.audio.peep(1.2);
  }
  /** It hops down, runs up to her and cheeps. She looks at it, and that was a mistake. The hen belongs to somebody else, who has already moved her this frame: here she is only turned a little further. */
  #ask(dt, p) {
    const c = this.c, h = this.with.h, d = flat(c.pos, h.pos), G = this.game; this.t += dt; const back = () => { this.state = 'foot'; this.scared = 1.4; this.next = this.level.time + 3; };
    if (this.beat === 0) { c.vel.y -= 5 * dt; c.pos.addScaledVector(c.vel, dt); const g = this.level.physics.ground(c.pos.x, c.pos.z, c.pos.y + 0.3).y; if (c.pos.y <= g) { c.pos.y = g; this.beat = 1; c.v = 0.6; } this.#draw(dt, { flap: 1 }); return; }
    if (this.beat === 1) { if (this.t > 6 || h.v > 2.2 || flat(p.pos, c.pos) > 5) return back(); this.#walk(h.pos, d > 0.5 ? 1.5 : 0, dt); this.#draw(dt, { v: c.v, flap: 0.2 }); if (d < 0.52) { this.beat = 2; this.t = 0; G.audio.peep(1.4); } return; }
    // Face to face
    h.v = 0; const w = smooth(0, 0.3, this.t), t = this.t, to = toward(h.pos, c.pos), peck = Math.sin(clamp((t - 1.15) / 0.32) * Math.PI), out = smooth(2.1, 1.6, t) * w; h.group.rotation.y = h.group.rotation.y + wrapAngle(to - h.group.rotation.y) * out; h.group.position.x += Math.sin(to) * 0.16 * peck; h.group.position.z += Math.cos(to) * 0.16 * peck; const b = h.bones; b.neck.rotation.x = lerp(b.neck.rotation.x, lerp(-0.4, 0.85, peck), out); b.body.rotation.x = lerp(b.body.rotation.x, peck * 0.4, out); b.l.rotation.x *= 1 - out; b.r.rotation.x *= 1 - out;
    if (t < 1.3) { c.v = 0; c.yaw = dampAngle(c.yaw, toward(c.pos, h.pos), 8, dt); this.#draw(dt, { look: 0, tilt: Math.sin(t * 5) * 0.3 }); if (t > 1.05 && this.beat === 2) { this.beat = 3; this.tried.add(this.with.id); if (['street', 1].includes(this.with.id)) G.note('chickno' + this.with.id); this.level.later(0.8, () => G.hud.hint(this.tried.size > 1 ? 'Not hers either. There must be more hens somewhere' : 'That is not its mother, and nobody here has lost one. Try the hens in another place', 5)); for (let i = 0; i < 4; i++) G.audio.tone({ f: 880 - i * 60, f1: 420, t: 0.08, g: 0.06, type: 'square', delay: i * 0.09 }); } return; }
    if (this.beat === 3) { this.beat = 4; c.squash(); G.audio.peep(1.6); G.particles.dust(c.pos, 2); } this.#walk(p.pos, flat(c.pos, p.pos) > 0.4 ? 3.6 : 0, dt); this.#draw(dt, { v: c.v, flap: 1 }); if (t > 2.2) back();
  }
  #home(p) { const c = this.c; this.state = 'home0'; this.t = 0; c.away = true; if (this.state && c.pos.y > this.level.heightAt(c.pos.x, c.pos.z) + 0.15) { const a = toward(p.pos, this.mum.hen.pos); c.vel.set(Math.sin(a) * 1.5, 1.5, Math.cos(a) * 1.5); this.beat = 0; } else this.beat = 1; this.game.audio.peep(1.6); }
  /** Down it jumps and runs, and she comes to meet it. */
  #back(dt, p) {
    const c = this.c, G = this.game, h = this.mum.hen, d = flat(c.pos, h.pos); this.t += dt; if (this.beat === 0) { c.vel.y -= 5 * dt; c.pos.addScaledVector(c.vel, dt); const g = this.level.physics.ground(c.pos.x, c.pos.z, c.pos.y + 0.3).y; if (c.pos.y <= g) { c.pos.y = g; this.beat = 1; } this.#draw(dt, { flap: 1 }); return; }
    if (this.beat === 1) { this.#walk(h.pos, d > 0.2 ? clamp(d * 3, 1, 3.2) : 0, dt); this.#draw(dt, { v: c.v, flap: d > 0.6 ? 1 : 0 }); if (Math.random() < dt * 4) G.audio.peep(1.2); if (d < 0.24 || this.t > 9) { this.beat = 2; this.t = 0; for (let i = 0; i < 4; i++) G.audio.tone({ f: 420 + rnd(-20, 20), f1: 300, t: 0.12, g: 0.035, type: 'triangle', delay: i * 0.2 }); } return; }
    c.v = 0; c.yaw = dampAngle(c.yaw, toward(c.pos, h.pos), 5, dt); this.#draw(dt, { tilt: Math.sin(this.t * 4) * 0.3 }, 0.01 * smooth(0.3, 1, this.t)); if (this.t < 1.6) return;
    this.state = 'home'; c.away = false; this.mum.take(c); G.note(HOME); this.earn(12, 'Back where it belongs', h.pos); G.award('lostchick'); this.level.log.ended('lostchick'); G.audio.gain(6); G.particles.hearts(tmp.copy(h.pos).setY(h.pos.y + 0.6), 5); p.happy = 4; this.again = this.level.time + 50;
  }

  update(dt) {
    const p = this.cat, G = this.game, c = this.c; if (!p.model || ['title', 'choose', 'loading'].includes(G.state)) { c.group.visible = this.free; if (this.free) this.#draw(0.001, {}); this.families.forEach((f) => f.update(dt, p)); return; } this.rest -= dt;
    // Somewhere else all of a sudden: it has come along, if it was close to her
    const jump = this.was.x < 1e8 && flat(this.was, p.pos) > 12; if (jump && ['foot', 'hop', 'air', 'ask'].includes(this.state) && this.guest === undefined && flat(this.was, c.pos) < 14) { this.state = 'ride'; c.t = 1; } this.was.copy(p.pos);
    const reunion = this.state === 'home0'; this.families.forEach((f, i) => f.update(dt, p, { cat: i || !['ride', 'home0'].includes(this.state), come: !i && reunion ? c : null }));
    // The chicks of a hen it is asking make room for it
    if (this.state === 'ask' || this.state === 'home0') for (const f of this.families) for (const k of f.chicks) { const q = flat(k.pos, c.pos); if (q < 0.15 && q > 1e-3) { k.pos.x += ((k.pos.x - c.pos.x) / q) * (0.15 - q); k.pos.z += ((k.pos.z - c.pos.z) / q) * (0.15 - q); } }
    switch (this.state) { case 'crate': c.group.visible = flat(p.pos, this.nest) < 60; if (c.group.visible) this.#crate(dt, p); break; case 'ride': this.#ride(dt, p); break; case 'hop': this.#hop(dt, p); break; case 'air': this.#air(dt); break; case 'foot': this.#foot(dt, p); break; case 'wait': this.#wait(dt, p); break; case 'ask': this.#ask(dt, p); break; case 'home0': this.#back(dt, p); break; case 'home': this.#visit(p); }
  }
  /** Later on, when she comes by and sits down for a while, it still knows her. */
  #visit(p) { const c = this.c, T = this.level.time; if (T < (this.again ?? 8) || p.host || p.idle < 1.6 || flat(p.pos, c.pos) > 3.2 || Math.abs(p.pos.y - c.pos.y) > 0.5 || this.game.state !== 'play') return; this.again = T + 60; this.guest = 7; this.state = 'foot'; c.away = true; c.t = 0; this.stuck = 0; this.cry = 0.2; }
}
