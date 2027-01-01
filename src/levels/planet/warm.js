import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { R, apart, at, heightTo } from './ball.js';
import { BIG, SUN } from './hours.js';
import { bedMaterial } from './stone.js';

// The last warm stone. Between the lake and the tall trees the sun has always just gone down, so some of the flat stones there have never quite cooled. Whoever wants to know which ones has to lie down on them.
// The stones say it themselves: a cold one is dark and covered with dew, a warm one is dry. Three are warm, each closer to the night than the one before. On the last one she does not stay alone.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V();
/** Where they lie (meters straight ahead from the start, and to the left), which of the three shapes, turned how far, how large. `dry`: 1, 2, 3 are the warm ones, on the way into the night. */
const STONES = [
  { at: [738.6, 8.4], n: 0, yaw: 0.5, s: 1, dry: 1 }, { at: [742.6, 18.9], n: 2, yaw: 2.1, s: 0.95, dry: 2 }, { at: [753, 10.4], n: 1, yaw: 0, s: 1.12, dry: 3 },
  { at: [736.0, 15.4], n: 1, yaw: 1.4, s: 0.9 }, { at: [740.4, 12.6], n: 2, yaw: 0.2, s: 1.05 }, { at: [743.2, 8.1], n: 1, yaw: 2.6, s: 0.8 }, { at: [747.6, 7.7], n: 0, yaw: 1.9, s: 0.92 }, { at: [750.3, 15.4], n: 2, yaw: 0.9, s: 0.9 }, { at: [747.4, 20.0], n: 0, yaw: 3.0, s: 1.05 },
], MIDDLE = at(745, 12.5), LAST = STONES[2], SIDE = 1.14, FAR = 85;

/** Puts them down. They come last of all, so that everything else on the ball stays where it is. */
export function layStones(T, shapes) {
  const mats = [bedMaterial(0), bedMaterial(1)]; for (const i of [0, 1, 2]) for (const wet of [0, 1]) { const l = shapes[`bed${i}`].levels; T.kind((wet ? 'dew' : 'dry') + i, [{ near: l[0], far: l[1], mat: mats[wet] }], { reach: 20, fine: 4 }); }
  for (const o of STONES) T.put((o.dry ? 'dry' : 'dew') + o.n, at(...o.at), { yaw: o === LAST ? toward(at(...o.at), BIG) + Math.PI / 2 : o.yaw, s: o.s, up: 0.02 });
}
/** Which way it is from a place on the ball to something in the sky, for whatever is put down there with `yaw`. */
function toward(d, to) { v.copy(to).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d).invert()); return Math.atan2(v.x, v.z); }
/** The place `m` meters from another, in the direction of something in the sky, and `side` meters to the left of that line. */
function along(d, to, m, side = 0) { const t = new V().copy(to).addScaledVector(d, -to.dot(d)).normalize(), l = new V().crossVectors(d, t); return new V().copy(d).addScaledVector(t, Math.tan(m / R)).addScaledVector(l, Math.tan(side / R)).normalize(); }

export class Warm extends Toy {
  exit = ['Space', 'Get up']; stands = true;
  constructor(level) {
    super(level, 'warm'); const G = this.game; this.done = G.noted('warm'); this.begun = this.done || this.activity.got > 0; this.rest = this.colds = 0; this.felt = new Set(); this.s = null; this.stones = STONES.map((o) => ({ ...o, d: at(...o.at) })); this.last = this.stones[2]; this.pair = null;
    level.log.add({ id: 'planet:warm', title: 'The last warm stone', from: 'The flat stones past the lake', act: 'warm', about: 'Between the lake and the tall trees it\u2019s always early evening, and some of the flat stones are still warm. The last warm one is the one closest to the night.', begun: () => this.begun, done: () => this.done, next: () => (this.s === this.last ? 'Stay a while' : this.felt.size ? 'Find the last dry stone, the one closest to the night, and lie down on it' : 'Lie down on the flat stones and find one that is still warm'), marks: () => { const p = this.#mark(); return [{ x: p.x, y: p.y, z: p.z, near: 11, label: 'The flat stones' }]; } });
    // Whoever has lain here with her before lives near the stone from now on
    if (this.done) for (const [a, side] of [[level.herd.list[6], 1], [level.herd.list[7], -1]]) level.herd.settle(a, along(this.last.d, BIG, side * 0.4 - 0.6, side * 5.5));
  }
  #mark() { return this.level.compass.place(MIDDLE, 1.6, 'warm', w); }
  markers() { return [{ pos: this.#mark().clone(), label: 'The flat stones' }]; }
  /** Where she lies on a stone, on the ball. Looked up when it is needed, for only then its place is known well enough. */
  #top(s) { if (s.top) return s.top; const F = this.level.frame, p = F.here(v.copy(s.d).multiplyScalar(R + heightTo(s.d.x, s.d.y, s.d.z)), v), y = this.level.physics.ground(p.x, p.z, p.y + 1.2).y; return F.ball(p.x, y, p.z, (s.top = new V())); }
  target(p) { if (p.host || this.rest > 0 || !p.grounded || apart(this.level.top, MIDDLE) > 24) return null; let best = null, bd = 1.55; for (const s of this.stones) { const d = apart(this.level.top, s.d); if (d < bd) { bd = d; best = s; } } if (!best) return null; const pos = this.level.frame.here(this.#top(best), new V()); pos.y += 0.25; return { pos, label: 'Lie down', range: 2, act: () => this.lie(best) }; }

  lie(s) { const p = this.cat, F = this.level.frame; this.#begin(true); this.s = s; this.t = this.with = 0; this.told = 0; this.made = false; this.from = F.ball(p.pos.x, p.pos.y, p.pos.z, new V()); this.#top(s); this.high = Math.max(0.10, s.top.length() - this.from.length()); p.attach(this); if (s === this.last) { this.way = this.#yaw(s.d, BIG); this.#bring(); } else this.way = p.yaw; }
  #yaw(d, to) { const F = this.level.frame; F.hereWay(to, w); return Math.atan2(w.x, w.z); }
  control(dt, p, input, mv) {
    const F = this.level.frame, G = this.game, s = this.s, t = (this.t += dt), k = smooth(0, 0.45, t), warm = !!s.dry; u.lerpVectors(this.from, s.top, k); F.here(u, p.pos); p.pos.y += Math.sin(k * Math.PI) * this.high * 0.9; p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; p.yaw = dampAngle(p.yaw, this.way, 4, dt);
    p.pose = t < 0.45 ? (this.high > 0.12 ? 'rise' : 'walk') : t < 0.75 ? 'stand' : s === this.last && this.with > 2 ? 'sleep' : 'loaf'; p.model.purr = damp(p.model.purr || 0, warm && t > 1.6 ? 1 : 0, 1.6, dt); if (warm && t > 1.6) p.happy = 1;
    if (t > 0.6 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act'))) return this.#up(p, mv);
    if (!warm) { if (t > 2.3) { this.colds++; G.hud.hint(this.colds === 1 ? 'It\u2019s cold, and wet with dew. A warm stone would be dry' : 'This one\u2019s cold too, so look for a stone without dew', 5); return this.#up(p, mv); } return true; }
    if (t > 2.4 && !this.felt.has(s.dry)) { this.felt.add(s.dry); if (!this.done) { if (s === this.last) { this.earn(6, 'The last warm one', p.pos); G.hud.hint('This is the last warm one, and the next ones are all cold', 5); } else { this.earn(5, 'Still warm', p.pos); G.hud.hint(this.felt.has(3 - s.dry) ? 'Warm. One more must be left, closest to the night' : 'Warm and dry. There may be another one, closer to the night', 5); } } }
    if (s === this.last) this.#together(dt); return true;
  }
  /** Down from it again: a step ahead, or where she wants to go */
  #up(p, mv) { const a = mv.mag > 0.1 ? Math.atan2(mv.x, mv.z) : p.yaw, go = this.t > 2.3 && mv.mag <= 0.1 && !this.s.dry ? 0 : 1; p.vel.set(Math.sin(a) * 1.6 * go, go ? 1.9 : 0.6, Math.cos(a) * 1.6 * go); return false; }
  released(p) { p.model.purr = 0; this.rest = 0.9; this.leftT = 0; this.s = null; }

  /** One comes out of the evening and one out of the night, to both sides of the stone. If some are near already, for example the one she came on, it is those. */
  #bring() {
    const H = this.level.herd, d = this.last.d, near = H.list.filter((a) => !a.mother && !a.child && apart(H.spot(a, 0).normalize(), d) < FAR).sort((a, b) => apart(H.spot(a, 0).normalize(), d) - apart(H.spot(b, 0).normalize(), d)); let [a, b] = this.pair || [near[0] || H.list[6], null]; if (!b) { b = near[1] || (a === H.list[7] ? H.list[6] : H.list[7]); /* each from its own side */ const x = (o) => H.spot(o, 0).normalize().dot(SUN); if (near.includes(a) && near.includes(b) ? x(a) < x(b) : a === H.list[7]) [a, b] = [b, a]; } this.pair = [a, b];
    for (const [o, s, sky] of [[a, 1, SUN], [b, -1, BIG]]) { if (o === H.rider) continue; if (apart(H.spot(o, 0).normalize(), d) > FAR) H.bring(o, (i) => (sky === SUN ? at(690 - (i % 5) * 2, ((i * 7) % 5) / 2 - 1) /* along the gravel bar, for the salt does not carry it */ : along(d, sky, 68 + (i % 5) * 2, s * 4 + ((i * 7) % 11) - 5)), d); H.send(o, along(d, BIG, s * -0.10, s * SIDE), along(d, BIG, s * 30, s * SIDE)); }
  }
  /** The buddies make room for the two large ones: around the stone to its night side, where they sit down and watch her until she gets up. The pup is small enough to sit on the stone with her. */
  #room() {
    const F = this.level.frame, d = this.last.d, on = () => this.s === this.last && this.cat.host === this, spot = (m, side) => { const q = along(d, BIG, m, side).multiplyScalar(R), o = F.here(q, new V()); o.y = this.level.heightAt(o.x, o.z); return o; }; this.level.game.buddies.pack.forEach((b) => {
      if (b.pos.distanceTo(this.cat.pos) > 6) return; const way = b === this.game.pup ? [spot(-0.75, 0.62), spot(0.02, 0.37)] : [spot(0, -1.2), spot(1.0, -0.95), spot(1.22, -0.72)], last = way.length - 1, how = { speed: 0, look: new V() }, off = (q) => Math.hypot(q.x - b.pos.x, q.z - b.pos.z); let k = 0, lost = 0, still = 0; while (k < last && off(way[k + 1]) < off(way[k])) k++;
      b.send((dt) => { if (!on()) return null; const c = this.cat.pos, q = way[k]; how.look.set(c.x, c.y + 0.3, c.z); how.pose = 'stand'; if (q) { const m = off(q); if (m < (k < last ? 0.3 : 0.06) || lost > 0.8) { k++; lost = 0; } else { how.speed = clamp(m * 2.4, 0.6, 2.4); lost = b.walk(q, how.speed, dt) ? 0 : lost + dt; } return how; } how.speed = 0; b.yaw = dampAngle(b.yaw, Math.atan2(c.x - b.pos.x, c.z - b.pos.z), 3, dt); if ((still += dt) > 0.8) how.pose = still > 24 ? 'sleep' : 'sit'; how.lying = how.pose === 'sleep'; return how; });
    });
  }
  /** Until both lie beside her. Then the quest is done, and she can stay as long as she likes. */
  #together(dt) {
    const G = this.game, [a, b] = this.pair, lies = (o) => o.called?.lies && o.w.lie > 0.97; if (this.t > 8 && !this.told && !this.done) { this.told = 1; G.hud.hint('Somebody\u2019s coming, so stay a while', 5); } if (!this.made && this.pair.some((o) => apart(this.level.herd.spot(o, 0).normalize(), this.last.d) < 16)) { this.made = true; this.#room(); } if (!lies(a) || !lies(b)) return; this.with += dt;
    if (this.with > 1.2 && !this.done) { this.done = true; this.level.log.ended('planet:warm'); /* before the last points, or the log forgets which one she was following */ const k = this.activity; this.earn(Math.max(8, k.cap - k.got), 'Warm on all sides', this.cat.pos); G.note('warm'); G.hud.hint('They like this stone as well. From now on there\u2019s a place for you between them', 7); }
  }
  /** The view for the last stone: first toward the evening, where the first one comes from, and then along the three of them toward the planet with the ring. Whoever moves the mouse looks around as always. */
  get view() {
    if (this.s !== this.last || this.t < 3) return null; const p = this.cat.pos, S = (this.shot ||= { look: new V() }), came = this.pair.every((o) => o.called?.lies) || this.t > 26; S.look.set(p.x, p.y + (came ? 0.52 : 0.5), p.z); if (came) Object.assign(S, { yaw: this.way + Math.PI - 0.22, pitch: 0.16, dist: 3.5, dip: 0 }); else Object.assign(S, { yaw: this.#yaw(this.last.d, SUN) + Math.PI + 0.2, pitch: 0.10, dist: 3.1, dip: 0 }); return S;
  }

  /** The first time she is near, or lies down on one */
  #begin(quiet) { if (this.begun) return; this.begun = true; this.level.log.began('planet:warm'); if (!quiet) this.game.hud.hint('Some of these flat stones are still warm. Lie down on one to find out', 6); }
  update(dt) {
    this.rest = Math.max(0, this.rest - dt); const near = apart(this.level.top, MIDDLE); if (near < 75 !== !!this.bare) { this.bare = near < 75; this.level.meadow.clear(this.bare ? this.stones.map((s) => [s.d.clone().multiplyScalar(R + heightTo(s.d.x, s.d.y, s.d.z)), 0.60 * s.s]) : null); } if (!this.begun && near < 15) this.#begin(false);
    // She has got up: they stay for a while, and then go about what they do near the stone
    if (this.pair && !this.s && (this.leftT += dt) > 5) { for (const o of this.pair) this.level.herd.dismiss(o, lerp(15, 40, Math.random())); this.pair = null; }
  }
}
