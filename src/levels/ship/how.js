import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { wait } from './scene.js';
import { PageScene } from './page.js';
import { DECK, deckAt, where } from './plan.js';
import { ROOMS, place } from './furnish.js';
import { Blanket } from './blanket.js';
import { HOW, around } from './drawn.js';

// "Where?", the second of the girl's three questions (see when.js for the first one, why.js for the third, and MYSTERY.md for what it is all about). The cat kneads the folded blanket on top of the rack on the bridge until something hard comes out of it: the pin of Tern 1.
// She brings it to the girl together with the sheet from the machine, which comes out next to it on the same deck (why.js). Dario says over the intercom what it held, and the girl draws a line round it and writes down the answer.
// NOTES: two for the beginning, the pin, one that is only there for older saves, and thank you.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, NOTES = ['two_call', 'two_ask', 'how_pin', 'how_valve', 'how_done'], v = new V(), w = new V(), UP = new V(0, 1, 0);
const F = DECK.bridge.y, RACK = ROOMS.bridge.find((o) => o.id === 'r1'), AT = (() => { const p = place(RACK.on, 'bridge'), k = p.yaw + (RACK.turn * PI) / 180; return { x: p.x, z: p.z, yaw: k, top: F + RACK.size[1] }; })();
/** The middle of the blanket, and a place on the rack: x along it toward the window, z toward the wall */
const PAD = new V(AT.x + Math.cos(AT.yaw) * 0.52 - Math.sin(AT.yaw) * 0.02, AT.top, AT.z - Math.sin(AT.yaw) * 0.52 - Math.cos(AT.yaw) * 0.02), on = (x, y, z) => new V(PAD.x + Math.cos(AT.yaw) * x + Math.sin(AT.yaw) * z, PAD.y + y, PAD.z - Math.sin(AT.yaw) * x + Math.cos(AT.yaw) * z), ALONG = Math.atan2(Math.cos(AT.yaw), -Math.sin(AT.yaw));
const SEAT = on(-0.13, 0.095, 0), PUSHES = 10;
/** How the pin lies: in her mouth, and on the page, with its ring to the left */
const MOUTH = [new V(0.012, -0.020, 0.112), new Q().setFromEuler(new THREE.Euler(0, 0, PI / 2)).multiply(new Q().setFromEuler(new THREE.Euler(0, PI, 0)))], FLAT = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 0, -1), new V(-1, 0, 0), new V(0, 1, 0))), PAGE = [88, 166, 0.82];

const SAY = {
  warm: [['captain', 'She\u2019s found the only warm place up here.'], ['captain', 'Emil? Did you hear me?'], ['watch', 'Yes, captain, I see her.']],
  last: ['That\u2019s the pin! There\u2019s still a thread of the red ribbon on it. Put it down here.'], valve: ['You\u2019ve got it? Then whoever took it might not even have wanted her to explode.', 'A shuttle checks herself before she leaves, but she only checks if the valve\u2019s shut, not if the pin\u2019s in. Most people don\u2019t know that.', 'And Matti didn\u2019t need the main engine until he was almost home and had to brake. Maybe somebody only wanted Tern 1 to stay here.'],
  thanks: ['It was up there on the bridge the whole time, where nobody ever looks.'], one_: 'There\u2019s one question left.',
  all: ['That\u2019s all three questions. I\u2019m going to read the whole thing once more, and then I\u2019ll give it to the captain.', 'The radio\u2019s clicking again. It always starts when Matti\u2019s World comes around to our side.'],
};
export const ALL = SAY.all, ONE = SAY.one_;
/** What the pause menu says */
const FINDS = [[3, 'pin', 'The pin of Tern 1 was in a folded blanket, on top of the rack on the bridge. A thread of the red ribbon is still on it.'], [5, 'valve', 'Matti didn\u2019t need the main engine until he was almost home and had to brake. That\u2019s when it blew up. Maybe whoever took the pin thought that the shuttle would notice, and stay here.']];

export class How extends PageScene {
  constructor(level) {
    super(level, 'how'); const G = this.game, L = level; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.n = { 1: 2, 3: 4 }[this.n] ?? this.n; /* steps that are not there any more */
    this.blanket = new Blanket(L, PAD, AT.yaw); this.glow = new Glow(L.scene, GOLD, { r: 0.24, k: 0.55, front: 0.1 }); this.glow2 = new Glow(L.scene, GOLD, { r: 0.13, k: 0.22, front: 0.02 });
    // The pin has the light of the deck it is on, so there is one for each. What is left of the ribbon hangs on its ring
    const M = (this.pin = new THREE.Group()), red = new THREE.MeshStandardMaterial({ color: 0x9c130d, roughness: 0.9, envMapIntensity: 0.6 }); this.kinds = Object.fromEntries(['bridge', 'hold', 'commons'].map((k) => { const m = L.picture.piece('pin', k); m.matrixAutoUpdate = true; M.add(m); return [k, m]; })); for (const [x, y, z, r] of [[0.030, -0.030, 0.010, 0.0013], [0.022, -0.042, -0.006, 0.0011], [0.036, -0.018, -0.002, 0.0010]]) { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(0.020, 0.052, 0.004), new V(0.024, 0.046, 0.007), new V(0.020 + x * 0.6, 0.046 + y * 0.35, 0.004 + z), new V(0.020 + x, 0.046 + y, z)]), 12, r, 5), red); t.userData.noWall = true; M.add(t); } const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 10, 8).scale(1, 0.8, 1.2), red); knot.position.set(0.021, 0.050, 0.004); knot.userData.noWall = true; M.add(knot); M.visible = false;
    // The blanket is somebody like the others, only that it does not say anything
    this.cloth = { who: 'blanket', name: '', P: {}, f: { pos: PAD.clone() }, floor: AT.top + 0.095, eyes: on(0.25, 0.10, 0), gaze: 0, word: 0 };
    const W = this; L.log.add({ id: 'ship:how', main: true, title: 'Where is the pin?', from: 'Juno', act: 'how', get about() { return W.answer || 'Somebody took the pin out of Tern 1 and flew back up to the bridge with it. Juno thinks it\u2019s still up there.'; }, begun: () => this.n > 0, done: () => this.n > 4, next: () => this.#next(), marks: () => this.#marks() });
  }
  get finds() { return FINDS.filter((k) => this.n >= k[0]).map(([, icon, text]) => ({ icon, text })); }
  get answer() { return this.n > 4 ? 'On the bridge, in the blanket on top of the rack. Somebody hid it up there after they took it out of Tern 1.' : ''; }
  /** What is written in the notebook */
  get inks() { return this.n > 4 ? [...this.#round(), ...HOW()] : []; }
  /** What the girl is looking for now, in one sentence, for the page in the menu */
  get seeks() { return { 2: 'Where\u2019s the pin of Tern 1? Nobody ever looks on top of the tall rack with the instruments, on the bridge.', 4: 'Take the pin to Juno. She\u2019s sitting next to the door to the shaft, in the commons.' }[this.n] || ''; }
  get wants() { return this.n === 4; }
  /** Is the pin in her mouth? */
  get has() { return this.n === 4 && !this.laid; }
  start() { if (this.has) this.#holds(); }
  /** The girl has asked for it (why.js) */
  begins() { if (this.n) return; this.n = 2; const L = this.level; for (const k of NOTES.slice(0, 2)) this.game.note(k); L.activities.push(CARD()); L.log.all = null; L.log.began('ship:how'); L.why.says(); }
  #step(k, points, label, pos, word) { if (this.steps(NOTES, 'ship:how', k, points, label, pos, word)) this.level.why.says(); }
  /** The line round it, with its ring to the left */
  #round() { const [x, y, k] = PAGE; return around(0, 0, 47 * k, 121 * k).map((l) => l.map(([p, q]) => [x + q + 1.2 * Math.sin(p), y - p])); }

  // ---- the page of the log
  #next() {
    if (this.on) return this.soul === this.cloth || this.soul.deck === 'bridge' ? 'Knead the blanket: one paw, and then the other' : `Listen to ${this.soul.name}`; if (this.level.drift.floating && this.n !== 2) return 'Wait until the engines are back on';
    return { 2: 'Look on top of the tall rack with the instruments, on the bridge. You can climb up the two lockers next to it, like stairs', 4: 'Take the pin to Juno. She\u2019s sitting next to the door to the shaft, in the commons' }[this.n];
  }
  #spot() { const J = this.crew.juno; return { 2: () => [on(0.1, 0.35, 0), 'The blanket on top of the rack, on the bridge'], 4: () => [J.f.pos.clone().setY(J.floor + 0.9), 'Juno, next to the door to the shaft'] }[this.n]?.(); }
  #marks() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return [{ x: q.pos.x, y: q.pos.y, z: q.pos.z, near: this.n === 2 ? 0.7 : 1.4, label: q.label }]; }
  markers() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return q.label === this.level.beacon?.label ? [] : [q]; }

  // ---- what she can do
  target(p) {
    const n = this.n, J = this.crew.juno; if (!n || n > 4 || !this.idles(p)) return null;
    if (n === 2) return p.pos.y > AT.top - 0.2 && Math.hypot(p.pos.x - PAD.x, p.pos.z - PAD.z) < 1.5 ? { pos: on(0.1, 0.1, 0), label: 'Knead the blanket', range: 1.7, weight: -2.9, act: () => this.#cloth(p) } : null;
    return Math.hypot(J.f.pos.x - p.pos.x, J.f.pos.z - p.pos.z) < 2.9 && Math.abs(p.pos.y - J.floor) < 0.6 ? { pos: v.copy(J.f.pos).setY(J.floor + 0.4).clone(), label: this.level.why.has ? 'Show Juno what you\u2019ve found' : 'Show Juno the pin', range: 3.1, weight: -2.9, act: () => this.with(p, this.#last(p)) } : null;
  }

  // ---- on top of the rack
  #cloth(p) { const s = this.cloth; this.level.why.parks(on(-0.72, 0.004, 0.02), new Q().setFromAxisAngle(UP, AT.yaw + 0.3).multiply(new Q().setFromEuler(new THREE.Euler(-PI / 2, 0, 0)))); this.begin(p, s, this.#kneads(p), { seat: SEAT, watch: [on(-0.98, 0, 0.04), on(-1.46, 0, 0.02)], past: on(-0.30, 0, -0.22), shot: { yaw: ALONG + 1.02, pitch: 0.40, dist: 1.55, at: on(0.10, 0.25, 0) } }); this.toward = ALONG; this.eyes = on(0.32, 0.06, 0); }
  *#kneads(p) {
    const B = this.blanket, M = p.model, A = this.game.audio, C = this.crew, G = this.game; yield* this.walk(p); if (!B.lump) B.lump = { x: 0.10, z: 0.03, h: 0, tx: 0.10, tz: 0.03, th: 0.013 }; this.posed = 'stand'; yield wait(0.35); G.hud.hint('One paw, and then the other, slowly', 5); let last = 9, done = this.kneaded || 0; const E = C.watch, look = p.pos.clone().setY(p.pos.y + 0.25);
    const push = (dt, input) => {
      last += dt; M.purr = damp(M.purr || 0, done > 0 && last < 2.4 ? clamp(done / 5) : 0, 1.6, dt); M.press = 0.045; M.palm = 0.205; this.posed = last < 1.1 ? 'stalk' : 'stand'; if (G.state === 'play') G.hud.prompt('Knead'); this.idle = last > 9; if (last < 0.24 || !input.hit('act')) return false;
      // Whoever takes it slowly gets there with fewer of them
      const k = last > 0.42 ? 1 : 0.55; last = 0; M.startSwat(); const x = 0.055 + Math.random() * 0.03, z = -M.swatSide * (0.030 + Math.random() * 0.012); this.level.later(0.12, () => { if (!this.on) return; B.press(x, z); A.hiss({ f0: 420, f1: 210, t: 0.16, g: 0.085, q: 1 }); A.tone({ f: 96, f1: 66, t: 0.10, g: 0.05 }); done = this.kneaded = done + k; const u = clamp(done / PUSHES), l = B.lump; l.tx = 0.10 + 0.20 * u; l.tz = 0.03 - 0.03 * u + 0.012 * Math.sin(done * 2.4); l.th = 0.013 + 0.012 * u; if (done > 2) A.tone({ f: 1750 + Math.random() * 200, t: 0.03, g: 0.008 * u, a: 0.001 }); /* there is something hard in it */ }); return true;
    };
    while (done < PUSHES) {
      yield push; yield (dt) => { last += dt; return last > 0.14; };
      // The two at the consoles. One of them says something, and the other one looks
      if (done > 4.5 && !this.seen && C.captain && E) { this.seen = true; this.base = SEAT.y; E.heeds = look; this.glance = 9; yield wait(0.5); M.press = M.palm = null; this.posed = 'stand'; this.look({ at: new V(-4.75, F + 2.40, 6.72), yaw: -PI / 2 + 0.10, pitch: 0.38, dist: 2.0 }); yield wait(1.1); yield this.talk(SAY.warm); G.note('met_watch'); for (const s of [C.captain, E]) { s.talks = false; s.word = 0; } this.soul = this.cloth; yield wait(1.5); this.look({ yaw: ALONG + 1.02, pitch: 0.40, dist: 1.55, at: on(0.10, 0.25, 0) }); yield wait(1.1); last = 9; }
    }
    M.press = M.palm = null; this.posed = 'stand'; yield wait(0.35); // and there it comes
    const N = this.pin, from = on(0.31, 0.050, 0), to = on(0.50, 0.0215, -0.02), q0 = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(on(0, 0, 1).sub(PAD), on(1, 0, 0).sub(PAD), new V(0, 1, 0))), q1 = new Q().setFromAxisAngle(UP, 0.35).multiply(q0); this.#light('bridge'); this.level.scene.add(N); N.scale.setScalar(1); N.visible = true; N.position.copy(from); N.quaternion.copy(q0); let t = 0; B.lump.tx = 0.36; B.lump.th = 0; this.look({ at: on(0.46, 0.17, -0.03), dist: 0.40, pitch: 0.80 }); this.eyes = to.clone();
    yield (dt) => { const was = t; t += dt; const u = smooth(0, 0.75, t); N.position.lerpVectors(from, to, u); N.quaternion.slerpQuaternions(q0, q1, u); if (t > 0.42 && was <= 0.42) for (const [f, g] of [[2150, 0.05], [3300, 0.03]]) A.tone({ f, t: 0.16, g, wet: 1, a: 0.002 }); return t > 1.2; };
    yield this.choose('Take the pin'); p.swat(); this.level.sound.tap(); yield wait(0.18); this.#step(4, 2, 'Something hard in the blanket', to.clone(), 'The pin was on the bridge'); this.game.note('how_pin'); this.#holds(); if (this.level.why.n === 3) this.level.log.follow('ship:why'); /* that one is up here as well */ A.trill(); this.idle = true; yield wait(0.8);
  }

  // ---- the pin
  /** On the long table, or in her mouth on the way there (table.js) */
  lends(mouth) { const M = this.pin; if (mouth) this.#holds(); else { this.level.scene.add(M); M.scale.setScalar(1); M.visible = true; } this.#light('commons'); return FLAT; }
  #light(deck) { for (const k in this.kinds) this.kinds[k].visible = k === deck; }
  #holds() { const h = this.cat.model.bones?.head, M = this.pin; if (!h) return; this.laid = false; h.add(M); M.position.copy(MOUTH[0]); M.quaternion.copy(MOUTH[1]); M.scale.setScalar(0.92); M.visible = true; }


  // ---- how
  *#last(p) {
    const s = this.crew.juno, B = this.book, M = this.pin, [x, y, k] = PAGE, other = this.level.why.n > 6; yield* this.walk(p); if (B.n < 0) { B.n = -1; B.fill(7); } yield this.say(SAY.last); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 92, 150, 0.62)); yield wait(1.2); this.eyes = this.spot(x, y, new V()); yield this.choose('Put the pin down'); this.laid = true; yield* this.lays(M, x, y, { up: 0.0125, turn: FLAT, size: k }); this.level.sound.tap(); yield wait(0.4);
    yield this.over('bench', SAY.valve); s.puts = 'knees'; this.eyes = null; this.look({ ...this.lap(s), dist: 1.25 }); yield wait(0.7); B.writes(this.#round()); yield this.written(); yield wait(0.4); M.visible = false; this.level.sound.tap(); this.game.audio.rustle?.(0.05); yield wait(0.3); B.writes(HOW()); yield this.written(); yield wait(0.4); s.puts = 'show'; this.game.audio.rustle?.(0.05); this.look(this.open(s, 212, 116, 0.42)); yield this.reads(2.4);
    s.puts = 'knees'; this.look(this.both(s)); yield wait(0.5); yield this.say([...SAY.thanks, ...(other || this.level.why.has ? [] : [SAY.one_])]); this.#step(5, 2, 'Where the pin was', s.f.world(new V(0, 0.8, 0.3)), other ? 'All three answers' : 'One question is left'); this.level.log.ended('ship:how'); if (other) { yield wait(0.4); yield this.say(SAY.all); } if ((this.then = this.level.why.has)) return; /* and the sheet right after it */ this.idle = true; yield () => false;
  }

  /** She has got up. What was half done is as it was before */
  left(p) {
    const J = this.crew.juno, E = this.crew.watch, n = this.n; this.clears(); if (this.soul === this.cloth) this.level.why.parks(); p.model.purr = 0; p.model.press = p.model.palm = null;
    if (n === 4) this.#holds(); else if (n < 3) this.pin.visible = false; if (n === 2 && this.kneaded >= PUSHES) this.kneaded = PUSHES - 3; J.puts = 'knees'; if (n > 1 && (this.soul === J)) { this.book.n = -1; this.book.fill(7); } if (E?.heeds) this.glance = 2.5;
  }

  update(dt) {
    super.update(dt); const L = this.level, D = L.drift, p = this.cat, E = this.crew.watch;
    if (this.then && !p.host) { L.why.target(p)?.act(); this.then = false; }
    this.paws(dt); const deck = deckAt(p.pos.y + 0.3), up = where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'bridge'; this.blanket.m.visible = deck?.key === 'bridge' || deck?.key === 'garden'; if (up) this.blanket.update(dt, this.on || (p.pos.y > AT.top && !D.floating)); if (this.has || this.laid) this.#light(this.on && this.soul === this.cloth ? 'bridge' : { hold: 'hold', bridge: 'bridge' }[deck?.key] || 'commons');
    if (this.glance > 0 && !(this.on && this.soul !== this.cloth && this.soul.deck === 'bridge') && (this.glance -= dt) <= 0 && E) E.heeds = null; this.glow.at(w.copy(on(0.05, 0.12, 0)), this.n === 2 && !this.on && up, dt); this.glow2.at(w.copy(this.pin.position), this.n === 2 && this.on && this.pin.visible, dt);
  }
}
/** In the list of what there is to do, as soon as she has been asked */
export const CARD = () => ({ id: 'how', name: 'Where?', hint: 'Juno\u2019s sitting in the commons, on the floor next to the door to the shaft', cap: 4, got: 0 });
