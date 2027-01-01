import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, wrapAngle, TAU } from '../../core/util.js';
import { Penguin, PENGUIN_CAMEO, PENGUIN_CAMEO_CLERK, PENGUIN_CAMEO_PLAIN } from '../../entities/penguin.js';
import { Toy } from '../toy.js';
import { CARD } from './card.js';
import { DEEP, DOOR, PILLARS, POOL, RUN, along, floor } from './cavern.js';
import { CHAT, STORY } from './french.js';
import { CRECHE, DESK, RING, STALL, TOWER, fishShape } from './grotto.js';

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), behind = ({ x, z, yaw }, d) => [x - Math.sin(yaw) * d, z - Math.cos(yaw) * d];
/** Who lives here, where they stand, and which way they face. */
const CAST = [
  { id: 'gaston', name: 'Gaston', look: 'president', at: [-52.4, -73.3], yaw: 0, base: 300 }, { id: 'odile', name: 'Odile', look: 'clerk', at: behind(DESK, 0.62), yaw: DESK.yaw, base: 420 }, { id: 'marcel', name: 'Marcel', at: behind(STALL, 0.68), yaw: STALL.yaw, base: 330 },
  { id: 'bernadette', name: 'Bernadette', at: [-43.9, -67.5], yaw: 0.75, base: 440 }, { id: 'jeanluc', name: 'Jean-Luc', at: [-65.1, -69.0], yaw: RING.yaw + Math.PI, base: 350 }, { id: 'thierry', name: 'Thierry', at: [-58.7, -68.2], yaw: 2.1, base: 370 }, { id: 'colette', name: 'Colette', at: [-57.9, -68.75], yaw: -1.0, base: 460 },
  { id: 'hugo', name: 'Hugo', at: [-53.95, -58.75], yaw: 1.9, base: 400, slides: true }, { id: 'fleur', name: 'Fleur', at: [-53.8, -57.95], yaw: 1.9, base: 480, slides: true }, { id: 'lucette', name: 'Lucette', at: [-60.4, -64.7], yaw: -1.3, base: 450, slides: true },
];
/** Things to walk round: x, z, how wide. */
const BLOCKS = [[TOWER.x, TOWER.z, 0.8], [STALL.x, STALL.z, 0.95], [DESK.x, DESK.z, 0.8], [RING.x, RING.z, 1.5], ...PILLARS.map(([x, z, r]) => [x, z, r + 0.55])];
/** Back up to the balcony from the pool. */
const UPHILL = [[-58.4, -66.1], [-61.4, -64.6], [-63.6, -64.2], [-62.9, -62.1], [-59.7, -60], [-56.6, -59.5]];
const QUEUE = [[-53.95, -58.75], [-53.8, -57.95], [-56.9, -58.5]];
/** Where they line up for a ceremony, as angles round the pool. */
const PARADE = { colette: 226, thierry: 236, hugo: 246, marcel: 257, fleur: 284, lucette: 295, jeanluc: 306, bernadette: 330 };

/** The ice run as a list of places, one every 5 cm, with the way it points and how steep it is there. */
const TRACK = (() => {
  const c = new THREE.CatmullRomCurve3([...RUN.map(([x, z]) => new V(x, 0, z)), new V(-53.7, 0, -69.0), new V(-56.1, 0, -69.5)], false, 'centripetal'), len = c.getLength(), n = Math.round(len / 0.05), P = c.getSpacedPoints(n); for (const p of P) p.y = floor(p.x, p.z);
  const ys = P.map((_, i) => { let s = 0, w = 0; for (let k = -8; k <= 8; k++) { const q = P[i + k]; if (q) { s += q.y; w++; } } return s / w; }); P.forEach((p, i) => { p.y = Math.max(p.y, ys[i]); }); return { P, len, step: len / n };
})();
const track = (s, out) => { const u = clamp(s / TRACK.step, 0, TRACK.P.length - 1.001), i = Math.floor(u), a = TRACK.P[i], b = TRACK.P[i + 1]; out.pos.lerpVectors(a, b, u - i); const c = TRACK.P[Math.min(TRACK.P.length - 1, i + 6)], d = TRACK.P[Math.max(0, i - 6)]; out.yaw = Math.atan2(c.x - d.x, c.z - d.z); out.tilt = Math.atan2(d.y - c.y, Math.hypot(c.x - d.x, c.z - d.z)); return out; };
/** Speed after dt on the run: it pulls downhill, drags a little, and always comes to rest by the far side of the pool. */
const coast = (v, s, tilt, dt) => Math.min(Math.max(v + (Math.sin(tilt) * 7.5 - 0.25 - v * 0.1) * dt, s < 13 ? 1.5 : 0), Math.sqrt(2 * 1.7 * Math.max(0, TRACK.len - s)) + 0.02);
const spot = () => ({ pos: new V(), yaw: 0, tilt: 0 });

/** Fifteen penguins a very long way from home. `stage` is how well they know the cat: 0 not at all, 1 caught staring, 2 telling their story, 3 waiting for it to slide, 4 holding a ceremony, 5 it is one of them. */
export class Colony extends Toy {
  constructor(level) {
    super(level, 'penguins'); level.colony = this; this.stage = 0; this.talk = 0; this.gap = 4; this.t = 0; this.slid = 0; this.said = {}; this.met = new Set(); this.calls = 2; const env = level.cave.env, R = (this.R = rng(1840)); this.root = new THREE.Group(); level.cave.inner.add(this.root);
    const add = (o, i) => { const a = { ...o, g: new Penguin({ chick: o.chick, look: o.look, seed: i + 3, env }), x: o.at[0], z: o.at[1], v: 0, talk: 0, flap: 0, pose: 'stand', poseT: 0, home: o.at, face: o.yaw, r: o.chick ? 0.11 : 0.2, i }; a.g.group.rotation.order = 'YXZ'; a.g.group.rotation.y = a.yaw; this.root.add(a.g.group); a.y = floor(a.x, a.z); a.col = level.physics.addCylinder({ x: a.x, z: a.z, r: a.r, top: a.y + a.g.height * 0.93, bottom: a.y - 0.2, tag: 'nocam' }); this.#place(a); return a; };
    this.who = {}; this.adults = CAST.map((o, i) => (this.who[o.id] = add(o, i))); this.chicks = Array.from({ length: 5 }, (_, i) => add({ chick: true, name: 'the chick', id: 'chick' + i, base: 900 + i * 60, at: [CRECHE.x + Math.cos(i * 1.3) * (0.55 + (i % 2) * 0.5), CRECHE.z + Math.sin(i * 1.3) * (0.6 + (i % 2) * 0.5)], yaw: i * 2.1 }, i + 10)); this.all = [...this.adults, ...this.chicks];
    this.queue = [this.who.hugo, this.who.fleur]; for (const a of this.queue) a.state = 'wait'; this.who.lucette.state = 'walk'; this.who.lucette.leg = 1; this.run = 0; this.ride = new Ride(this);
    // The card, in Odile's beak, and the sardine that comes with it
    this.card = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.106, 0.004), new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.4, envMap: env })); const band = new THREE.Mesh(new THREE.BoxGeometry(0.171, 0.024, 0.0045), new THREE.MeshStandardMaterial({ color: 0x14284c, roughness: 0.4 })); band.position.y = 0.036; this.card.add(band); const o = this.who.odile.g; this.card.position.set(0, o.kind.tip[1] - o.kind.bones.head.pos[1] - 0.045, o.kind.tip[2] + 0.004); this.card.visible = false; o.b.head.add(this.card);
    this.fish = new THREE.Mesh(fishShape(0.3), level.grotto.mat.fish); this.fishAt = new V(STALL.x + Math.sin(STALL.yaw) * 1.0, 0, STALL.z + Math.cos(STALL.yaw) * 1.0); this.fishAt.y = floor(this.fishAt.x, this.fishAt.z) + 0.03; this.fish.position.copy(this.fishAt); this.fish.rotation.set(Math.PI / 2, 0, 0.7); this.fish.visible = false; this.root.add(this.fish); level.weather.when('storm', () => level.later(5, () => { if (this.near && this.stage >= 3 && this.stage !== 4 && !this.play && !this.line && !this.cat.host) this.speak(CHAT.storm[0]); }));
  }
  get near() { return this.level.cave.u > 0.93; }

  // ---- Talking ----
  /** Says one line. It stays up until it is clicked away (`next`), or until the cat has read it and walked off. */
  speak(l) {
    const a = this.who[l.who], G = this.game, S = this.play; this.talk = Math.max(1.6, G.audio.squawk(l.t, a.base, 1, true)); if (!G.audio.ctx) this.talk = 2.4; if (this.speaker) this.speaker.talk = 0; a.talk = this.talk; this.speaker = a; const last = !S || (S.i >= S.list.length && (S.list === STORY.test || S.list === STORY.after));
    const full = G.hud.say(a.name, l.t, this.talk + 2.6, { portrait: { gaston: PENGUIN_CAMEO, odile: PENGUIN_CAMEO_CLERK }[a.id] || PENGUIN_CAMEO_PLAIN, gloss: l.gloss, next: last ? 'Done' : 'Continue', leave: () => { if (this.play) this.hushed = true; else this.#shut(); } }); this.line = { full, age: 0, told: !!S }; this.gap = 5;
  }
  /** A click: first the rest of the words, then on to the next line. */
  next() { const N = this.line; if (!N) return; if (N.age < N.full) { N.age = N.full; this.game.hud.sayAll(); return; } const S = this.play; this.#shut(!!S && S.i < S.list.length && !S.hold); if (S) S.wait = 0; }
  /** Ends the line that is up. `more` leaves the box where it is, because the next one follows at once. */
  #shut(more) { this.line = null; this.talk = 0; this.gap = Math.max(this.gap, 3); if (this.speaker) this.speaker.talk = 0; this.game.audio.hushSpeech(); if (more) this.game.hud.linger(); else this.game.hud.hush(); }
  /** What a click does while somebody is talking. In the short pause between two lines it does nothing, so quick clicking never turns into a swipe. */
  prompt() { const S = this.play, a = this.speaker; if (!a || !this.near || !(this.line || (S && S.wait > 0 && this.#hears(S)))) return null; return { pos: tmp2.set(a.x, a.y + a.g.height * 0.9, a.z).clone(), act: () => this.next() }; }
  /** Is the cat where a click should do something better than small talk: the top of the run, or the sardine? */
  #spot(p) { const T = TRACK.P[0]; return (p.pos.y > T.y - 0.35 && flat(p.pos, T) < 1.5) || (this.fish.visible && flat(p.pos, this.fishAt) < 1.1); }
  /** Closes the line if the cat has wandered off. One that had not finished is said again when it comes back. */
  #line(dt, p) {
    const N = this.line, S = this.play; if (!N) return; N.age += dt; const cut = this.game.state === 'cutscene';
    if (!N.told) { if (cut || (N.age > N.full + 0.8 && this.#spot(p)) || (N.age > N.full + 2.6 && !(this.near && flat(p.pos, this.speaker) < 3.2))) this.#shut(); return; }
    if (!cut && (p.host === this.ride || this.#hears(S))) return; if (N.age < N.full) S.i--; this.#shut(); if (S.i >= S.list.length && !S.hold) this.#end();
  }
  /** Is the cat close enough to go on listening, and does it want to? Once it has begun it may stand a little further off, and the line that is up and the one after it have to agree on that. */
  #hears(S) { const here = this.near && flat(this.cat.pos, this.who.gaston) < S.reach + (S.i > 0 ? 1.5 : 0); if (!here) this.hushed = false; return here && !this.hushed; }
  #end() { const S = this.play; this.play = null; S.done?.(); }
  /** Works through a list of lines, for as long as the cat stays within `reach` of Gaston. */
  script(list, reach, done, at = {}) { if (this.line) this.#shut(); this.play = { list, reach, done, at: { ...at }, i: 0, wait: 0.3 }; }
  #script(dt) {
    const S = this.play; if (!S || this.line || (S.wait -= dt) > 0 || this.game.state !== 'play') return; const close = this.#hears(S); if (!close || this.cat.host === this.ride) return; if (S.hold && !S.hold()) return; S.hold = null;
    if (S.i >= S.list.length) { this.#end(); return; } const n = S.i++, cue = S.at[n]; this.speak(S.list[n]); delete S.at[n]; S.hold = cue?.() || null;
  }
  chat(a) { const L = CHAT[a.id]; if (!L) return; const n = (this.said[a.id] = (this.said[a.id] ?? -1) + 1); this.speak(L[n % L.length]); a.face0 = 3; }

  // ---- What there is to do ----
  markers() { return this.near ? [{ pos: tmp.set(this.who.gaston.x, this.who.gaston.y + 1, this.who.gaston.z).clone(), label: 'The penguins' }] : [{ pos: new V(DOOR.x - 4, this.level.terrain.heightAt(DOOR.x - 4, DOOR.z), DOOR.z), label: 'The hidden door' }]; }
  target(p) {
    if (this.hushed && this.play && this.near && flat(p.pos, this.who.gaston) < 2.4) return { pos: tmp2.set(this.who.gaston.x, this.who.gaston.y + 0.6, this.who.gaston.z).clone(), label: 'Go on listening', range: 2.4, weight: -1, act: () => { this.hushed = false; } };
    if (!this.near || this.stage < 1) return null; const T = TRACK.P[0]; if (p.pos.y > T.y - 0.35 && flat(p.pos, T) < 1.5) return { pos: T, label: 'Slide down on your belly', range: 1.5, weight: -1.5, act: () => this.ride.go(p) };
    if (this.fish.visible && flat(p.pos, this.fishAt) < 1.1) return { pos: this.fishAt, label: 'Eat the sardine', range: 1.1, weight: -0.6, act: () => this.#eat(p) };
    if (this.stage < 2) return null; let best = null, bd = 1.25; for (const a of this.all) { const d = flat(p.pos, a) - a.r; if (d < bd && Math.abs(a.y - p.pos.y) < 0.6 && a.state !== 'slide') { bd = d; best = a; } } if (!best) return null; const a = best; return { pos: tmp2.set(a.x, a.y + a.g.height * 0.7, a.z).clone(), label: a.chick ? 'Boop the chick' : `Rub cheeks with ${a.name}`, range: 1.4, act: () => this.greet(a, p) };
  }
  /** Cats rub cheeks, and the French kiss on both. It comes to the same thing. */
  greet(a, p) {
    p.yaw = Math.atan2(a.x - p.pos.x, a.z - p.pos.z); p.happy = Math.max(p.happy, 1.6); a.face0 = 3.5; a.flap = 0.9; this.game.audio.trill(); this.level.later(0.35, () => this.game.audio.squawk(a.chick ? 'pip' : 'oh la', a.base)); this.game.particles.hearts(tmp.set(a.x, a.y + a.g.height + 0.1, a.z), 3);
    const first = !this.met.has(a.id); this.met.add(a.id); if (first) this.earn(1, a.chick ? 'Boop' : `Bonjour, ${a.name}`, tmp); if (!a.chick && !this.play && this.stage !== 4 && !this.line) this.chat(a); if (a.chick && this.stage >= 5) a.follow = 40;
  }
  #eat(p) { const at = this.fishAt, from = p.pos.clone(), yaw = Math.atan2(at.x - from.x, at.z - from.z); let t = 0, tick = 0; p.attach({ released: () => { p.model.purr = 0; }, control: (dt) => { t += dt; p.yaw = dampAngle(p.yaw, yaw, 9, dt); const u = smooth(0, 0.35, t); p.pos.set(lerp(from.x, at.x - Math.sin(yaw) * 0.5, u), 0, lerp(from.z, at.z - Math.cos(yaw) * 0.5, u)); p.pos.y = floor(p.pos.x, p.pos.z) - 0.02; p.pose = 'stalk'; p.happy = 1; p.model.purr = 0.6; if (t > 0.5 && (tick -= dt) < 0) { tick = 0.27; this.game.audio.lap(); p.model.lookT.pitch = 0.3 + (this.dip = !this.dip) * 0.2; } this.fish.scale.setScalar(1 - 0.75 * smooth(0.6, 2.2, t)); if (t < 2.3) return true; this.fish.visible = false; this.earn(2, 'Une sardine', p.pos); this.game.particles.hearts(tmp.copy(p.pos).setY(p.pos.y + 0.7), 5); return false; } }); }

  // ---- The story ----
  /** The cat has come round the last bend. Everybody stops what they are doing. */
  #caught() {
    this.stage = 1; this.hush = 2.7; this.play = null; if (this.game.pockets.has('card')) { this.level.later(1.2, () => this.script(STORY.back, 30, () => { this.stage = 5; this.member = true; this.party = 3; this.fish.visible = true; this.earn(6, 'Welcome home', this.cat.pos); })); return; }
    this.level.later(2.5, () => this.script(STORY.halt, 30, () => { this.stage = 2; this.script(STORY.tale, 6.5, () => { this.earn(4, 'A good listener'); this.#test(); }); }));
  }
  #test() { this.stage = 3; if (this.slid) this.script(STORY.done, 30, () => this.#honour()); else this.script(STORY.test, 9, () => this.game.hud.hint('Go up the snow bank to the balcony and slide down the ice', 6)); }
  /** Called when the cat comes to rest after going all the way down. */
  down() { this.slid++; this.earn(this.slid === 1 ? 4 : 1, ['On your belly!', 'Très bien', 'Like a penguin', 'Encore!'][(this.slid - 1) % 4], this.cat.pos); for (const a of this.all) a.flap = 1.6; this.game.audio.trumpet(0.5); if (this.stage === 3) this.#honour(); }
  #honour() {
    this.stage = 4; const O = this.who.odile; this.fetch = false;
    this.script(STORY.honour, 14, () => this.#give(), { 1: () => { for (const [i, t] of [0.7, 1.3, 2.0].entries()) this.level.later(t, () => { O.pose = 'bow'; O.poseT = 0.32; this.game.audio.stamp(i === 2); }); this.level.later(2.6, () => { this.card.visible = true; this.fetch = true; }); return null; }, 3: () => { const t0 = this.t; return () => flat(O, this.cat.pos) < 1.5 || this.t - t0 > 14; } });
  }
  #give() {
    const O = this.who.odile, G = this.game; O.pose = 'bow'; O.poseT = 1.5; this.level.later(1.1, () => G.found({ icon: 'card', art: CARD, title: 'You are an honorary penguin!', text: 'Odile has made you a card. You can also slide like a penguin now: run on the snow anywhere on the mountain, and press C.', then: () => {
      this.stage = 5; this.card.visible = false; this.fetch = false; this.member = true; this.party = 6.5; G.keep('card'); G.audio.anthem(); for (const a of this.all) { a.pose = 'trumpet'; a.poseT = 3 + this.R() * 2; } const at = this.cat.pos; [[0.35, 0.6, 2.6], [2.2, 2.2, 2.2], [2.6, 0.35, 0.4]].forEach((c, i) => { for (let k = 0; k < 3; k++) this.level.later(k * 0.7 + i * 0.12, () => G.particles.sparkle(tmp.set(at.x + (i - 1) * 0.9, at.y + 1.1, at.z), 22, c, 1.6)); });
      this.earn(6, 'Honorary penguin', at); this.fish.visible = true; this.level.later(6.2, () => this.script(STORY.after, 16)); } }));
  }

  // ---- Every frame ----
  update(dt) {
    const L = this.level, C = L.cave, p = this.cat, u = C.u || 0; this.talk -= dt; if (!this.line) this.gap -= dt; this.#line(dt, p); this.#outside(dt, p, u); if (u > 0.3 && !L.found.cave && p.grounded) { L.found.cave = true; this.game.award('cave'); this.earn(4, 'A way in!'); L.journal(); this.game.hud.banner('Discovered', 'A cave in the ice', 'Somebody has swept the floor', 2.6); }
    const see = C.k > 0.15 || u > 0; if (!see) { if (L.beacon === this.flag) L.beacon = null; return; } this.t += dt; if (u >= 0.99 && this.stage === 0 && this.game.state === 'play') this.#caught(); this.hush = Math.max(0, (this.hush || 0) - dt); this.party = Math.max(0, (this.party || 0) - dt); if (u > 0.5) this.#script(dt);
    // Going down on foot turns into going down on the belly
    if (!p.host && this.near && this.stage > 0 && p.grounded && !this.ride.rest) { const r = along(p.pos.x, p.pos.z, RUN); if (r.d < 0.75 && r.u > 0.09 && r.u < 0.6) { const w = track(this.#nearest(p.pos), this.w ||= spot()); if (p.vel.x * Math.sin(w.yaw) + p.vel.z * Math.cos(w.yaw) > 0.9) this.ride.go(p, this.#nearest(p.pos)); } } this.ride.rest = Math.max(0, (this.ride.rest || 0) - dt);
    // Something for the cat to look at, and a sign over the start of the run
    const talker = this.line && this.speaker; p.gaze = talker && this.near ? tmp.set(talker.x, talker.y + talker.g.height * 0.9, talker.z).clone() : null; this.flag ||= { pos: TRACK.P[0].clone().setY(TRACK.P[0].y + 0.3), label: 'Slide from here' }; if (this.stage === 3 && !this.play && this.near && !p.host) L.beacon = this.flag; else if (L.beacon === this.flag) L.beacon = null;
    if (this.stage >= 3 && this.stage !== 4 && !this.play && !this.line && this.near && !p.host && this.gap <= 0 && !this.#spot(p)) { const a = this.adults.find((k) => flat(k, p.pos) < 1.9 && k.state !== 'slide' && this.last !== k); if (a) { this.last = a; this.chat(a); this.gap += 5; } else if (L.portal.isOpen && !this.bye && this.member && flat(this.who.gaston, p.pos) < 7) { this.bye = true; this.speak(CHAT.goodbye[0]); } else if (this.last && flat(this.last, p.pos) > 3) this.last = null; }
    this.#sliders(dt, p); for (const a of this.adults) if (!a.slides || this.stage === 4) this.#adult(a, dt, p); for (const a of this.chicks) this.#chick(a, dt, p); this.#apart(); this.#noise(dt, p, u);
    const cam = this.game.camera.position, eye = tmp.set(p.pos.x, p.pos.y + 0.42, p.pos.z), wary = this.stage === 1 || this.stage === 4;
    for (const a of this.all) {
      a.talk -= dt; a.poseT -= dt; a.flap = Math.max(0, a.flap - dt); a.face0 = Math.max(0, (a.face0 || 0) - dt); if (a.poseT <= 0 && a.pose !== 'slide') a.pose = a.rest || 'stand'; const d = flat(a, p.pos), sees = this.near && (wary || d < 4.5 || a.face0 > 0), heard = talker && talker !== a && !this.hush && flat(a, talker) < 7 && (this.stage === 4 || this.stage === 2);
      const cx = cam.x - a.x, cz = cam.z - a.z; a.g.group.visible = Math.hypot(cx, cz) > (a.pose === 'slide' ? 0.75 : 0.5) || cam.y > a.y + a.g.height + 0.35; a.g.update(dt, { speed: a.pose === 'slide' ? 0 : a.v, pose: a.pose, look: a.id === 'jeanluc' && talker === this.who.gaston && this.stage === 2 ? tmp2.set(a.x + 1, a.y, a.z - 1) : heard && Math.sin(this.t * 0.6 + a.i) > 0 ? tmp2.set(talker.x, talker.y + 0.95, talker.z) : sees ? eye : null, talk: a.talk > 0, flap: this.hush ? 0 : this.party > 0 && a.pose !== 'trumpet' ? 1 : clamp(a.flap * 1.5) }); this.#place(a);
    }
  }
  /** Nobody stands inside anybody else. */
  #apart() { const A = this.all; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.state === 'slide' || b.state === 'slide') continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3, gap = a.r + b.r + 0.07 - d; if (gap <= 0) continue; const k = Math.min(gap, 0.02) / d, w = a.chick === b.chick ? 0.5 : a.chick ? 1 : 0; a.x -= dx * k * w; a.z -= dz * k * w; b.x += dx * k * (1 - w); b.z += dz * k * (1 - w); a.y = floor(a.x, a.z); b.y = floor(b.x, b.z); } }
  /** Which way along the run a place is, in metres. */
  #nearest(q) { let b = 0, bd = 1e9; for (let i = 0; i < TRACK.P.length; i += 4) { const d = flat(TRACK.P[i], q); if (d < bd) { bd = d; b = i; } } return b * TRACK.step; }
  /** The ice is lumpy: a penguin stands on the higher side, not with one foot in it. */
  #place(a) {
    const g = a.g.group; if (a.ux === undefined || Math.abs(a.x - a.ux) + Math.abs(a.z - a.uz) > 0.02) { const q = a.r * 0.7; a.ux = a.x; a.uz = a.z; a.lift = clamp((Math.max(floor(a.x + q, a.z), floor(a.x - q, a.z), floor(a.x, a.z + q), floor(a.x, a.z - q)) - floor(a.x, a.z)) * 0.7, 0, 0.07); }
    a.rise = a.pose === 'slide' ? 0 : damp(a.rise ?? a.lift, a.lift, 9, 1 / 60); g.position.set(a.x, a.y - 0.01 + a.rise, a.z); g.rotation.y = a.yaw; g.rotation.x = damp(g.rotation.x, a.tilt || 0, 9, 1 / 60); const c = a.col; if (c) { if (Math.abs(c.x - a.x) + Math.abs(c.z - a.z) > 0.01) this.level.physics.move(c, a.x, a.z); c.t0 = a.y + (a.pose === 'slide' ? 0.3 : a.g.height * 0.93); c.b0 = a.y - 0.2; } this.level.cave.shade(a.i + 1, a.x, a.z, a.pose === 'slide' ? 0.42 : a.chick ? 0.2 : 0.33, a.chick ? 0.5 : 0.62); }

  /** Waddle towards a place, round whatever is in between. True once there. */
  #walk(a, x, z, dt, v = 0.62, stop = 0.08) {
    let dx = x - a.x, dz = z - a.z; const d = Math.hypot(dx, dz); if (d < stop) { a.v = 0; return true; } dx /= d; dz /= d; let px = dx, pz = dz;
    const push = (ox, oz, r, k) => { const ex = a.x - ox, ez = a.z - oz, e = Math.hypot(ex, ez) || 1e-3; if (e > r) return; const w = smooth(r, r * 0.55, e) * k; let tx = -ez / e, tz = ex / e; if (tx * dx + tz * dz < 0) { tx = -tx; tz = -tz; } px += (ex / e) * w + tx * w; pz += (ez / e) * w + tz * w; };
    if (d > 0.95) for (const [ox, oz, r] of BLOCKS) push(ox, oz, r + 0.4, 1.6); if (d > 0.4) { for (const b of this.all) if (b !== a) push(b.x, b.z, a.r + b.r + 0.24, 0.8); push(this.cat.pos.x, this.cat.pos.z, a.r + 0.5, 0.7); }
    const l = Math.hypot(px, pz) || 1, want = Math.atan2(px, pz); a.yaw = dampAngle(a.yaw, want, 4.2, dt); const f = Math.max(0.12, Math.cos(wrapAngle(want - a.yaw))); a.v = damp(a.v, v * f * Math.min(1, 0.35 + d * 1.3), 5, dt); a.x += (px / l) * a.v * dt; a.z += (pz / l) * a.v * dt; a.y = floor(a.x, a.z); return false;
  }
  #turn(a, yaw, dt, k = 3) { a.v = damp(a.v, 0, 8, dt); a.yaw = dampAngle(a.yaw, yaw, k, dt); }
  #adult(a, dt, p) {
    const toCat = Math.atan2(p.pos.x - a.x, p.pos.z - a.z); a.tilt = 0; if (a.pose === 'slide' && a.state !== 'slide') a.pose = 'stand'; if (a.state === 'slide') return;
    if (this.hush > 0 || this.stage === 1) { this.#turn(a, toCat, dt, 2.2); return; }
    if (this.stage === 4 || this.party > 0) {
      if (a.id === 'odile') { if (!this.fetch) { this.#turn(a, a.poseT > 0 ? a.face : toCat, dt); return; } if (flat(a, p.pos) > 1.15) this.#walk(a, p.pos.x, p.pos.z, dt, flat(a, p.pos) > 3 ? 1.65 : 1.1, 1.1); else this.#turn(a, toCat, dt, 5); return; }
      const w = PARADE[a.id]; if (w && !(a.id === 'bernadette' && this.party > 0)) { const q = (w * Math.PI) / 180; if (this.#walk(a, POOL.x + Math.cos(q) * POOL.rx * 1.27, POOL.z + Math.sin(q) * POOL.rz * 1.27, dt, 1.05, 0.25)) this.#turn(a, toCat, dt); return; } this.#turn(a, toCat, dt); return;
    }
    if (a.slides) return; const [hx, hz] = a.home; if (a.stroll === undefined) a.stroll = 8 + this.R() * 14;
    if (Math.hypot(a.x - hx, a.z - hz) > (a.away ? 0.1 : 0.45)) { a.away = true; if (this.#walk(a, hx, hz, dt)) a.away = false; return; } a.away = false;
    // Thierry and Colette talk to each other; the rest mind their own business until somebody comes near
    const mate = a.id === 'thierry' ? this.who.colette : a.id === 'colette' ? this.who.thierry : null; this.#turn(a, a.face0 > 0 || (this.stage >= 2 && a.id === 'gaston' && flat(a, p.pos) < 9) ? toCat : mate ? Math.atan2(mate.x - a.x, mate.z - a.z) : a.face + Math.sin(this.t * 0.13 + a.i) * 0.35, dt);
    if (mate && this.talk <= 0 && Math.sin(this.t * 0.5) * (a.id === 'colette' ? 1 : -1) > 0.35) a.talk = Math.max(a.talk, 0.1);
  }
  /** Three of them have found out what a cave with a slope in it is for. */
  #sliders(dt, p) {
    const catAt = this.near && p.pos.y > TRACK.P[0].y - 0.4 && flat(p.pos, TRACK.P[0]) < 2.3, taken = catAt || this.ride.on; this.run -= dt; this.polite = catAt ? (this.polite || 0) + dt : 0;
    for (const a of this.adults) {
      if (!a.slides) continue; if (a.state === 'slide') { a.sv = coast(a.sv, a.s, (this.w2 ||= spot()).tilt, dt); a.s += a.sv * dt; const w = track(a.s, this.w2); a.x = w.pos.x; a.z = w.pos.z; a.y = w.pos.y; a.yaw = w.yaw + smooth(14, TRACK.len, a.s) * (a.i % 2 ? 1.6 : -1.9); a.tilt = w.tilt; a.pose = 'slide'; a.v = 0; if (a.sv < 0.15 && a.s > 14) { a.state = 'up'; a.up = 1.4; a.tilt = 0; a.pose = 'stand'; } continue; }
      if (this.stage === 4) { const k = this.queue.indexOf(a); if (k >= 0 && this.run <= 0 && k === 0) this.#push(a); else if (k >= 0) this.#turn(a, 1.9, dt); continue; }
      if (this.hush > 0 || (this.stage === 1 && a.state !== 'up')) { this.#turn(a, Math.atan2(p.pos.x - a.x, p.pos.z - a.z), dt, 2.2); continue; } if (this.party > 0) { this.#adult(a, dt, p); a.state = 'walk'; a.leg = 0; const k = this.queue.indexOf(a); if (k >= 0) this.queue.splice(k, 1); /* it lines up again later, and must not stand in the line twice */ continue; }
      if (a.state === 'up') { a.v = 0; if ((a.up -= dt) <= 0) { a.state = 'walk'; a.leg = 0; } }
      else if (a.state === 'walk') { const [x, z] = UPHILL[a.leg]; if (this.#walk(a, x, z, dt, 0.8, 0.35) && ++a.leg >= UPHILL.length) { a.state = 'wait'; this.queue.push(a); } }
      else { const k = this.queue.indexOf(a), [x, z] = QUEUE[Math.max(0, k)]; if (this.#walk(a, x, z, dt, 0.6, 0.1)) this.#turn(a, a.face0 > 0 || taken ? Math.atan2(p.pos.x - a.x, p.pos.z - a.z) : 1.9, dt); if (k === 0 && this.run <= 0 && (!taken || this.polite > 7)) { if (flat(a, TRACK.P[0]) < 1.5) this.#push(a); } }
    }
  }
  #push(a) { this.queue.shift(); a.state = 'slide'; a.s = Math.max(0, this.#nearest(a)); a.sv = 1.2; this.run = 4.5 + this.R() * 5; this.polite = 0; const d = flat(a, this.cat.pos); if (d < 14) { this.game.audio.squawk('youpi', a.base * 1.2, 0.6); this.game.audio.hiss({ f0: 2300, f1: 1100, t: 1.4, g: 0.05 * smooth(14, 3, d), q: 0.8 }); } }
  /** Chicks mill about, nap, and go after anything with a tail. */
  #chick(a, dt, p) {
    if (this.row?.(a, dt)) return; /* row.js has it for now */ const d = flat(a, p.pos), here = this.near && p.pos.y < DEEP + 1.4; a.rest = 'stand'; a.follow = Math.max(0, (a.follow || 0) - dt); if (this.hush > 0) { this.#turn(a, Math.atan2(p.pos.x - a.x, p.pos.z - a.z), dt, 3); a.pose = 'stand'; return; }
    if (this.stage >= 3 && here && d < 2.4 && a.i % 5 < 3 && !a.follow) a.follow = 30;
    if (a.follow > 0 && here && !(p.host === this.ride)) { const gap = 0.75 + (a.i % 5) * 0.28; if (d > gap + 1.4) a.dash = true; if (d < gap + 0.5) a.dash = false; if (d > gap) { this.#walk(a, p.pos.x, p.pos.z, dt, a.dash ? 1.7 : 0.55, gap); a.pose = a.dash ? 'slide' : 'stand'; } else { this.#turn(a, Math.atan2(p.pos.x - a.x, p.pos.z - a.z), dt); a.pose = 'stand'; if (Math.random() < dt * 0.4) a.flap = 0.7; } a.goal = null; return; }
    const far = Math.hypot(a.x - CRECHE.x, a.z - CRECHE.z) > 2.6; if (far) a.goal = [a.home[0], a.home[1]]; a.pose = far ? 'slide' : 'stand'; if (!a.goal && (a.nap = (a.nap ?? this.R() * 9) - dt) < 0) { if (this.R() < 0.45) { a.nap = 9 + this.R() * 10; a.doze = a.nap; } else { const q = this.R() * TAU, r = 0.3 + this.R() * 0.9; a.goal = [CRECHE.x + Math.cos(q) * r, CRECHE.z + Math.sin(q) * r]; a.nap = 2 + this.R() * 6; } }
    if (a.goal) { if (this.#walk(a, a.goal[0], a.goal[1], dt, far ? 1.5 : 0.36, 0.12)) a.goal = null; a.doze = 0; } else { a.v = 0; a.doze = Math.max(0, (a.doze || 0) - dt); if (d < 1.8) { a.doze = 0; this.#turn(a, Math.atan2(p.pos.x - a.x, p.pos.z - a.z), dt); } if (a.doze > 0) a.pose = 'sleep'; }
  }
  /** Fifteen penguins are never quite silent, unless you have just walked in on them. */
  #noise(dt, p, u) { if (this.hush > 0 || this.stage === 1 || this.talk > -0.6) return; if (Math.random() < dt * 0.5) { const a = this.all[Math.floor(Math.random() * this.all.length)], g = smooth(22, 3, flat(a, p.pos)) * (0.35 + u * 0.4); if (a.pose !== 'sleep') { this.game.audio.squawk(['bon', 'ah oui', 'non', 'alors', 'eh oui', 'bof'][Math.floor(Math.random() * 6)], a.base, g * 0.5); a.talk = Math.max(a.talk, 0.5); } } }

  /** What can be noticed from outside: trumpets under the snow, tracks that end at nothing, and, from the one right side, a door. */
  #outside(dt, p, u) {
    if (u > 0.2 || this.game.state !== 'play') return; const d = Math.hypot(p.pos.x - DOOR.x, p.pos.z - DOOR.z), L = this.level, G = this.game; if (d > 34) { this.tracks = false; return; } if (!this.tracks && d < 28 && L.weather.amount < 0.4) { this.tracks = true; this.furrow = 0; } this.#furrow(L);
    if (d < 20 && (this.calls -= dt) < 0) { this.calls = 7 + Math.random() * 7; G.audio.trumpet(0.5 * smooth(20, 4, d) + 0.05, true); if (d < 13 && !this.heard && !L.found.cave) { this.heard = true; L.later(1.3, () => { if (!L.found.cave) G.hud.hint('Did that snowdrift just honk?', 4.5); }); } }
    const x = DOOR.x - p.pos.x, z = Math.abs(p.pos.z - DOOR.z); if (!this.seen && !L.found.cave && x > 3 && x < 15 && z < 0.6 + x * 0.15) { this.seen = true; G.hud.hint('Something blue, inside that drift, and you only see it from here', 5.5); G.audio.gain(2); }
  }
  /** Somebody goes out at night, on their belly, and it is not a fox. */
  #furrow(L) { if (this.furrow === undefined || this.furrow > 58) return; for (let n = 0; n < 20 && this.furrow <= 58; n++, this.furrow++) { const s = this.furrow * 0.2, x = DOOR.x - 3.4 - s, z = DOOR.z - 0.2 + Math.sin(s * 0.42) * 0.7 + s * s * 0.012, a = Math.atan2(-1, Math.cos(s * 0.42) * 0.29 + s * 0.024); L.trail.dent(x, z, 0.17, 0.26, a, 0.72 * smooth(58, 46, this.furrow)); if (this.furrow % 2) for (const k of [-1, 1]) L.trail.dent(x + Math.cos(a) * k * 0.27, z - Math.sin(a) * k * 0.27, 0.045, 0.1, a + k * 0.5, 0.5); } }
}

/** Going down the ice as a penguin does. */
class Ride {
  exit = 'Hop off';
  constructor(colony) { this.c = colony; this.w = spot(); this.on = false; this.view = { yaw: 0, pitch: 0.3, dist: 3.1, dip: 0, look: new V() }; }
  go(p, s = 0) { this.on = true; this.t = s > 0 ? 0.6 : 0; this.s = s; this.v = Math.max(1.4, p.speed); this.from = p.pos.clone(); this.y0 = p.yaw; this.roll = 0; this.late = s; p.attach(this); p.model.group.rotation.order = 'YXZ'; this.view.look.copy(p.pos).setY(p.pos.y + 0.5); if (!s) this.c.game.audio.trill(); }
  control(dt, p, input, mv) {
    const G = this.c.game, w = track(this.s, this.w), g = p.model.group; this.t += dt; p.happy = 1; const got = smooth(0.1, 0.55, this.t);
    if (this.t > 0.55) { this.v = coast(this.v, this.s, w.tilt, dt); this.s += this.v * dt; } const glide = smooth(14.5, TRACK.len, this.s), bend = wrapAngle(track(Math.min(TRACK.len, this.s + 0.8), this.c.w2 ||= spot()).yaw - w.yaw);
    p.pos.lerpVectors(this.from, w.pos, this.late ? smooth(0.6, 0.9, this.t) : got); p.yaw = lerp(this.y0, this.y0 + wrapAngle(w.yaw - this.y0), got) + glide * glide * 4.2; p.pose = this.t < 0.45 ? 'stalk' : 'belly'; g.rotation.x = damp(g.rotation.x, w.tilt * got, 10, dt); this.roll = damp(this.roll, clamp(-bend * this.v * 0.35, -0.4, 0.4), 6, dt); g.rotation.z = this.roll; p.hostSpeed = 0;
    this.view.yaw = w.yaw + Math.PI; this.view.look.set(p.pos.x, p.pos.y + 0.42, p.pos.z); this.view.pitch = 0.3 + glide * 0.12 + (this.c.row ? 0.24 : 0); if (this.t > 0.55 && this.v > 1.2) { if ((this.hiss = (this.hiss || 0) - dt) < 0) { this.hiss = 0.16; G.audio.hiss({ f0: 1500 + this.v * 260, f1: 1300, t: 0.26, g: 0.012 + this.v * 0.007, q: 0.9 }); } if (Math.random() < dt * 40) { const a = w.yaw + (Math.random() - 0.5) * 2.4, r = 0.8 + Math.random(); G.particles.emit({ x: p.pos.x, y: p.pos.y + 0.05, z: p.pos.z, vx: Math.sin(a) * r, vy: 0.7 + Math.random(), vz: Math.cos(a) * r, g: -6, life: 0.55, size: 0.028, r: 1, gr: 1.1, b: 1.25, a: 0.9 }); } }
    if (this.s > 13 && this.v < 0.22) { p.vel.set(0, 0, 0); this.end = true; return false; } if (this.t > 1.2 && input.hit('jump')) { p.vel.set(Math.sin(w.yaw) * this.v, 4.5, Math.cos(w.yaw) * this.v); return false; } return true;
  }
  released(p) { const g = p.model.group; g.rotation.x = g.rotation.z = 0; this.on = false; this.rest = 0.8; if (this.end) { this.end = false; this.c.down(); } }
}
