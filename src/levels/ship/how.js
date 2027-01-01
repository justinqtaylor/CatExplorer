import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { wait } from './scene.js';
import { PageScene } from './page.js';
import { aside } from './crew.js';
import { DECK, deckAt, where } from './plan.js';
import { ROOMS, place } from './furnish.js';
import { Blanket } from './blanket.js';
import { HOW, around } from './drawn.js';

// "How?", the second of the girl's three questions (see when.js for the first one, why.js for the third, and MYSTERY.md for what it is all about). The cat kneads the folded blanket on top of the rack on the bridge until something hard comes out of it: the pin of Tern 1.
// Dario tells her what it held, and the girl draws a line round it and writes down the answer. How and why can be answered in any order; the girl asks for both of them at the same time.
// NOTES: the girl has called, she has been asked, the pin, what it holds, and thank you.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, NOTES = ['two_call', 'two_ask', 'how_pin', 'how_valve', 'how_done'], v = new V(), w = new V(), a = new V(), b = new V(), c = new V(), d1 = new V(), UP = new V(0, 1, 0);
const F = DECK.bridge.y, RACK = ROOMS.bridge.find((o) => o.id === 'r1'), AT = (() => { const p = place(RACK.on, 'bridge'), k = p.yaw + (RACK.turn * PI) / 180; return { x: p.x, z: p.z, yaw: k, top: F + RACK.size[1] }; })();
/** The middle of the blanket, and a place on the rack: x along it toward the window, z toward the wall */
const PAD = new V(AT.x + Math.cos(AT.yaw) * 0.52 - Math.sin(AT.yaw) * 0.02, AT.top, AT.z - Math.sin(AT.yaw) * 0.52 - Math.cos(AT.yaw) * 0.02), on = (x, y, z) => new V(PAD.x + Math.cos(AT.yaw) * x + Math.sin(AT.yaw) * z, PAD.y + y, PAD.z - Math.sin(AT.yaw) * x + Math.cos(AT.yaw) * z), ALONG = Math.atan2(Math.cos(AT.yaw), -Math.sin(AT.yaw));
const SEAT = on(-0.13, 0.095, 0), PUSHES = 10;
/** How the pin lies: in her mouth, in his hand, and on the page, with its ring to the left */
const MOUTH = [new V(0.012, -0.020, 0.112), new Q().setFromEuler(new THREE.Euler(0, 0, PI / 2)).multiply(new Q().setFromEuler(new THREE.Euler(0, PI, 0)))], GRIP = [new V(0.010, -0.050, 0.128), new Q().setFromEuler(new THREE.Euler(0.2, 0, 0.35))], FLAT = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(0, 0, -1), new V(-1, 0, 0), new V(0, 1, 0))), PAGE = [88, 166, 0.82];

const SAY = {
  call: 'I know what to do next. Can you come here?', radio: 'This is Juno. I know what to do next. Can the cat come to the commons?',
  one: ['There are two questions left: how, and why.', 'Noor\u2019s looked through all nine drawers, and the pin isn\u2019t in the cargo hold.', 'Whoever took it flew right back up to the bridge. So I think that\u2019s where the pin is.', 'When I play hide-and-seek on the bridge, the man on watch always says nobody ever looks on top of the rack.', 'And I\u2019ve got no idea about why. Maybe I\u2019ll think of something while I\u2019m writing.', 'There\u2019s one more thing. Ruth\u2019s on the sofa next to the round window, she\u2019s the one with the gray hair. She\u2019s reading her daughter\u2019s letter again, all by herself.'], back: ['There\u2019s the rack on the bridge, and there\u2019s Ruth on the sofa.'],
  ask: 'Will you look on top of the rack for me? And will you sit with Ruth for a while?', yes: ['Thank you. It doesn\u2019t matter which one you do first.', 'It\u2019s the tall rack with the instruments. You can climb up the two lockers next to it, like stairs.'], no: ['Okay, I\u2019ll keep writing.'],
  warm: [['captain', 'She\u2019s found the only warm place up here.'], ['captain', 'Emil? Did you hear me?'], ['watch', 'Yes, captain, I see her.']],
  what: ['What have you got there? Let me see.'], pin: ['That\u2019s the pin of Tern 1. There\u2019s still a thread of the red ribbon on it.', 'Where did she find it? Juno, can you hear me?'], there: 'On the bridge! It was on top of the rack, in the blanket.',
  valve: ['On the bridge.', 'Then let me explain it to both of you. The pin keeps the main engine\u2019s fuel valve locked. Without it, the valve shakes open as soon as that engine starts.', 'The planet\u2019s so close that a shuttle flies almost the whole way on her small thrusters. The main engine only runs for a few seconds on the way home, because she has to brake hard before she gets to us.', 'We all learn that a shuttle checks herself, and that she won\u2019t leave if something\u2019s wrong. But she only checks if the valve\u2019s closed. And it was closed.', 'Most people don\u2019t know that. Maybe whoever did this thought the shuttle wouldn\u2019t leave at all.', 'Take the pin up to Juno. She needs it more than we do down here.'],
  last: ['Show me.'], read: ['So this is the pin, and it\u2019s heavier than I thought.', 'I\u2019ll draw a line around it, like Matti did with you.'], keep: ['I heard what Dario said. The valve was closed, so the shuttle didn\u2019t notice that the pin was missing.', 'And the whole time, the pin was up there on the rack, where nobody ever looks.'],
  thanks: ['Now I know how.', 'I\u2019ll keep the pin here, between the pages. Thank you for carrying it all the way down here.'], one_: 'There\u2019s one question left.',
  all: ['That\u2019s all three questions, when, how, and why.', 'I\u2019m going to read the whole thing once more, from the beginning. Then I\u2019ll give it to the captain.', 'The radio\u2019s clicking again. It always starts when his small light comes around to our side.', 'You don\u2019t have to stay. Renzo looks in on me every ten minutes.'],
};
export const ALL = SAY.all, ONE = SAY.one_;
/** What the pause menu says */
const FINDS = [[3, 'pin', 'The pin of Tern 1 was in a folded blanket, on top of the rack on the bridge. A thread of the red ribbon is still on it.'], [4, 'valve', 'The pin locks the main engine\u2019s fuel valve. Matti didn\u2019t need that engine until he was almost home and had to brake. When a shuttle checks herself, she doesn\u2019t notice that the pin is missing.']];

/** Dario comes down to the cat. s.takes: a place to which his hand goes, s.grip: he looks at what he holds. Everything else as before (`was`) */
const comes = (was) => (s, dt, n, f) => {
  const want = s.kneels && n < 0.02 ? 1 : 0; s.knee = clamp((s.knee || 0) + clamp(want - (s.knee || 0), -dt / 1.2, dt / 1.2)); const k = smooth(0, 1, s.knee); if (!k) { if (s.low) { s.low = false; f.sit = f.back = null; s.feet(false); s.FL = s.FR = null; s.let('L'); s.let('R'); } if (s.grip) { aside(s, dt, n, f); holds(s, f, 0); } else was(s, dt, n, f); return; }
  const top = f.S.hip - f.S.seat - 0.085 * (f.S.hip / 0.93) - 0.012; s.low = true; f.sit = top + (0.26 - top) * k; f.back = 0.02 - 0.06 * k; for (const [e, x] of [['L', 0.10], ['R', -0.10]]) { s.foot(e, x * (1 + 0.3 * k), 0.085 - 0.015 * k + 0.03 * Math.sin(k * PI), -0.02 - 0.34 * k, 1.6 * k); s['F' + e].pole = e === 'L' ? KL : KR; } f.play('rest'); const y = f.sit - (f.S.hip - f.S.seat - 0.09); let bow = 0.03 + 0.14 * k; f.rise = 0;
  s.hand('L', a.set(0.15, 0.93 + y, 0.25 + 0.03 * k), [-0.1, -0.35, 0.93], [0.1, 0.92, 0.35], [0.35, 0.3, 0.3]); if (s.takes) { f.local(s.takes, b); const d = d1.copy(b).sub(v.set(-0.17, 1.32 + y, 0.02)), l = d.length(); d.normalize(); if (l > 0.58) bow += Math.min(0.55, (l - 0.58) * 1.6); s.hand('R', b.addScaledVector(d, -0.145), [d.x, d.y, d.z], [-0.45, 0.85, 0.1], [0.5, 0.6, 0.05]); if (!f.look) f.look = s.takes; } else if (s.grip) holds(s, f, y); else s.hand('R', b.set(-0.15, 0.93 + y, 0.28), [0.1, -0.35, 0.93], [-0.1, 0.92, 0.35], [0.35, 0.3, 0.3]); f.bow = bow;
};
const KL = new V(0.2, -0.75, 1), KR = new V(-0.2, -0.75, 1);
function holds(s, f, y) { s.hand('R', b.set(-0.10, 1.16 + y, 0.36), [0.42, 0.20, 0.88], [-0.45, 0.88, 0.1], [0.55, 0.62, 0.05]); if (s.studies || !f.look) f.look = f.world(c.set(-0.03, 1.12 + y, 0.48)); }

export class How extends PageScene {
  constructor(level) {
    super(level, 'how'); const G = this.game, L = level; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.age = 0; this.gone = 0;
    this.blanket = new Blanket(L, PAD, AT.yaw); this.glow = new Glow(L.scene, GOLD, { r: 0.24, k: 0.55, front: 0.1 }); this.glow2 = new Glow(L.scene, GOLD, { r: 0.13, k: 0.22, front: 0.02 });
    // The pin has the light of the deck it is on, so there is one for each. What is left of the ribbon hangs on its ring
    const M = (this.pin = new THREE.Group()), red = new THREE.MeshStandardMaterial({ color: 0x9c130d, roughness: 0.9, envMapIntensity: 0.6 }); this.kinds = Object.fromEntries(['bridge', 'hold', 'commons'].map((k) => { const m = L.picture.piece('pin', k); m.matrixAutoUpdate = true; M.add(m); return [k, m]; })); for (const [x, y, z, r] of [[0.030, -0.030, 0.010, 0.0013], [0.022, -0.042, -0.006, 0.0011], [0.036, -0.018, -0.002, 0.0010]]) { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V(0.020, 0.052, 0.004), new V(0.024, 0.046, 0.007), new V(0.020 + x * 0.6, 0.046 + y * 0.35, 0.004 + z), new V(0.020 + x, 0.046 + y, z)]), 12, r, 5), red); t.userData.noWall = true; M.add(t); } const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 10, 8).scale(1, 0.8, 1.2), red); knot.position.set(0.021, 0.050, 0.004); knot.userData.noWall = true; M.add(knot); M.visible = false;
    // The blanket is somebody like the others, only that it does not say anything
    this.cloth = { who: 'blanket', name: '', P: {}, f: { pos: PAD.clone() }, floor: AT.top + 0.095, eyes: on(0.25, 0.10, 0), gaze: 0, word: 0 };
    const W = this; L.log.add({ id: 'ship:how', main: true, get title() { return G.noted('two_ask') ? 'How did it happen?' : 'Two questions are left'; }, from: 'Juno', act: 'how', get about() { return W.answer || (G.noted('two_ask') ? 'Somebody took the pin of Tern 1 up to the bridge. Juno wants to know where it is, and what happens to a shuttle without it.' : 'Juno knows what to do next.'); }, begun: () => this.n > 0, done: () => this.n > 4, next: () => this.#next(), marks: () => this.#marks() });
  }
  get finds() { return FINDS.filter((k) => this.n >= k[0]).map(([, icon, text]) => ({ icon, text })); }
  get answer() { return this.n > 4 ? 'Somebody took the pin out of the shuttle\u2019s fuel valve and hid it on the bridge. Nobody could notice anything until the shuttle had to brake on her way home.' : ''; }
  /** What is written in the notebook */
  get inks() { return this.n > 4 ? [...this.#round(), ...HOW()] : []; }
  /** What the girl is looking for now, in one sentence, for the page in the menu */
  get seeks() { return ['', 'Juno knows what to do next. She\u2019s sitting next to the door to the shaft, in the commons.', 'Where\u2019s the pin of Tern 1? Nobody ever looks on top of the tall rack with the instruments, on the bridge.', 'What is the pin for? Dario knows, and he\u2019s at the workbench in the cargo hold.', 'Take the pin to Juno. She\u2019s sitting next to the door to the shaft, in the commons.', ''][this.n]; }
  get wants() { return this.n === 1 || this.n === 4; }
  /** Is the pin in her mouth? */
  get has() { return (this.n === 3 || this.n === 4) && !this.laid; }
  start() { if (this.has) this.#holds(); }
  #step(k, points, label, pos, word) { if (this.steps(NOTES, 'ship:how', k, points, label, pos, word)) this.level.why.says(); }
  /** The line round it, with its ring to the left */
  #round() { const [x, y, k] = PAGE; return around(0, 0, 47 * k, 121 * k).map((l) => l.map(([p, q]) => [x + q + 1.2 * Math.sin(p), y - p])); }

  // ---- the page of the log
  #next() {
    if (this.on) return this.soul === this.cloth || this.soul.deck === 'bridge' ? 'Knead the blanket: one paw, and then the other' : `Listen to ${this.soul.name}`; if (this.level.drift.floating && this.n !== 2) return 'Wait until the engines are back on';
    return ['', 'Sit down with Juno. She\u2019s sitting on the floor next to the door to the shaft, in the commons', 'Look on top of the tall rack with the instruments, on the bridge. You can climb up the two lockers next to it, like stairs', 'Show Dario the pin. He\u2019s at the workbench in the cargo hold', 'Take the pin to Juno. She\u2019s sitting next to the door to the shaft, in the commons'][this.n];
  }
  #spot() { const J = this.crew.juno, S = this.crew.bench; return { 1: () => [J.f.pos.clone().setY(J.floor + 0.9), 'Juno, next to the door to the shaft'], 2: () => [on(0.1, 0.35, 0), 'The blanket on top of the rack, on the bridge'], 3: () => [S.f.pos.clone().setY(S.floor + 1.9), 'Dario, at the workbench in the cargo hold'], 4: () => [J.f.pos.clone().setY(J.floor + 0.9), 'Juno, next to the door to the shaft'] }[this.n]?.(); }
  #marks() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return [{ x: q.pos.x, y: q.pos.y, z: q.pos.z, near: this.n === 2 ? 0.7 : 1.4, label: q.label }]; }
  markers() { const k = this.on ? null : this.#spot(); if (!k) return []; const q = this.level.lead(...k); return q.label === this.level.beacon?.label ? [] : [q]; }

  // ---- what she can do
  target(p) {
    const n = this.n; if (!n || n > 4 || !this.idles(p)) return null; const to = (s, y, label, range, act) => { const d = Math.hypot(s.f.pos.x - p.pos.x, s.f.pos.z - p.pos.z); return d < range && Math.abs(p.pos.y - s.floor) < 0.6 ? { pos: v.copy(s.f.pos).setY(s.floor + y).clone(), label, range: range + 0.2, weight: -2.9, act } : null; };
    if (n === 2) return p.pos.y > AT.top - 0.2 && Math.hypot(p.pos.x - PAD.x, p.pos.z - PAD.z) < 1.5 ? { pos: on(0.1, 0.1, 0), label: 'Knead the blanket', range: 1.7, weight: -2.9, act: () => this.#cloth(p) } : null;
    if (n === 3) return to(this.crew.bench, 0.7, 'Show Dario the pin', 2.2, () => this.#dario(p)); return to(this.crew.juno, 0.4, n === 4 ? 'Show Juno the pin' : 'Sit down with Juno', 2.9, () => this.with(p, n === 4 ? this.#last(p) : this.#asks(p)));
  }

  // ---- the girl asks for two things at once
  *#asks(p) {
    let go = false; const W = this.level.why; yield* this.walk(p); yield wait(0.3); yield this.say([...(this.asked ? SAY.back : SAY.one), { ask: SAY.ask, answers: [{ label: 'Help her', then: () => { go = true; this.#step(2); W.begins(); this.level.log.follow('ship:how'); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }], (t) => { if (t.includes('Ruth')) this.game.note('met_walk2'); }); this.asked = true; if (!go) return; this.idle = true; yield wait(0.2);
  }

  // ---- on top of the rack
  #cloth(p) { const s = this.cloth; this.begin(p, s, this.#kneads(p), { seat: SEAT, watch: [on(-0.98, 0, 0.04), on(-1.46, 0, 0.02)], past: on(-0.30, 0, -0.22), shot: { yaw: ALONG + 1.02, pitch: 0.40, dist: 1.55, at: on(0.10, 0.25, 0) } }); this.toward = ALONG; this.eyes = on(0.32, 0.06, 0); }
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
    yield this.choose('Take the pin'); p.swat(); this.level.sound.tap(); yield wait(0.18); this.#step(3, 2, 'Something hard in the blanket', to.clone(), 'The pin was on the bridge'); this.#holds(); A.trill(); this.idle = true; yield wait(0.8);
  }

  // ---- the pin
  /** On the long table, or in her mouth on the way there (table.js) */
  lends(mouth) { const M = this.pin; if (mouth) this.#holds(); else { this.level.scene.add(M); M.scale.setScalar(1); M.visible = true; } this.#light('commons'); return FLAT; }
  #light(deck) { for (const k in this.kinds) this.kinds[k].visible = k === deck; }
  #holds() { const h = this.cat.model.bones?.head, M = this.pin; if (!h) return; this.laid = this.hand = false; h.add(M); M.position.copy(MOUTH[0]); M.quaternion.copy(MOUTH[1]); M.scale.setScalar(0.92); M.visible = true; }
  #mouth(o) { const h = this.cat.model.bones.head; h.updateWorldMatrix(true, false); return h.localToWorld(o.set(-0.03, -0.018, 0.112)); }

  // ---- what it holds
  /** He stands with his back to her at first, so everything is measured from his place at the bench */
  #dario(p) { const S = this.crew.bench, h = S.home, at = (x, z) => new V(x, 0, z).applyAxisAngle(UP, h.yaw).add(h.pos).setY(S.floor); this.over = 0; if (this.was === undefined) { this.was = S.role; S.role = comes(S.role || aside); } this.begin(p, S, this.#shows(p), { seat: at(0.25, -1.12), by: [at(1.2, -1.2), at(-1.0, -0.9)], watch: [at(-0.55, -0.88), at(0.3, -2.1)], shot: { yaw: h.yaw + PI - 0.95, pitch: 0.13, dist: 3.3, at: at(0.05, -0.45).setY(S.floor + 0.85) } }); S.turns = 90; }
  *#shows(p) {
    const s = this.soul, f = s.f, M = this.pin, J = this.crew.juno, h = s.home, at = (x, z, y) => new V(x, 0, z).applyAxisAngle(UP, h.yaw).add(h.pos).setY(s.floor + y); yield* this.walk(p); yield () => !s.spin || Math.abs(wrapAngle(Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z) - f.yaw)) < 0.25; yield this.say(SAY.what); s.kneels = true; this.look({ at: at(0.10, -0.50, 0.58), dist: 2.5, pitch: 0.14 }); yield () => s.knee > 0.95; const t = (s.takes = this.#mouth(new V())); let k = 0; yield (dt) => { this.#mouth(t); return (k += dt) > 0.8; };
    f.hold('R', M, ...GRIP); M.scale.setScalar(1); this.hand = true; s.grip = s.studies = true; s.takes = null; this.level.sound.tap(); yield wait(0.35); this.look({ at: M.getWorldPosition(new V()).setY(s.floor + 0.66), dist: 1.05, pitch: 0.24 }); yield wait(0.9); yield this.say(SAY.pin); s.studies = false; this.look({ at: at(0.10, -0.50, 0.58), dist: 2.5, pitch: 0.14 }); yield this.say([SAY.there], null, { who: () => 'Juno, over the intercom', voice: J.P.voice, face: () => this.crew.faces.juno }); s.studies = true; yield wait(1.6); yield this.say(SAY.valve.slice(0, 1)); yield wait(1.2); s.studies = false; yield this.say(SAY.valve.slice(1, 5)); this.#step(4, 1, 'What the pin is for', f.pos.clone().setY(s.floor + 0.8), 'Without the pin'); yield wait(0.2); yield this.say(SAY.valve.slice(5)); s.takes = this.#mouth(new V()); s.grip = false; yield wait(0.75); f.drop('R'); this.#holds(); this.level.sound.tap(); s.takes = null; yield wait(0.3); s.kneels = false; this.idle = true; yield () => !(s.knee > 0);
  }

  // ---- how
  *#last(p) {
    const s = this.crew.juno, B = this.book, M = this.pin, [x, y, k] = PAGE, other = this.level.why.n > 6; yield* this.walk(p); if (B.n < 0) { B.n = -1; B.fill(7); } yield this.say(SAY.last); s.puts = 'show'; this.game.audio.rustle?.(0.06); this.look(this.open(s, 92, 150, 0.62)); yield wait(1.2); this.eyes = this.spot(x, y, new V()); yield this.choose('Put the pin down'); this.laid = true; yield* this.lays(M, x, y, { up: 0.0125, turn: FLAT, size: k }); this.level.sound.tap(); yield wait(0.4);
    yield this.say(SAY.read); s.puts = 'knees'; this.eyes = null; this.look({ ...this.lap(s), dist: 1.25 }); yield wait(1.5); B.writes(this.#round()); yield () => !B.busy; yield wait(0.4); M.visible = false; this.level.sound.tap(); this.game.audio.rustle?.(0.05); yield wait(0.3); this.look(this.both(s)); yield this.say(SAY.keep); this.look(this.lap(s)); yield wait(0.9); B.writes(HOW()); yield () => !B.busy; yield wait(0.4); s.puts = 'show'; this.game.audio.rustle?.(0.05); this.look(this.open(s, 212, 116, 0.42)); yield wait(3.2);
    s.puts = 'knees'; this.look(this.both(s)); yield wait(0.5); yield this.say([...SAY.thanks, ...(other ? [] : [SAY.one_])]); this.#step(5, 1, 'How', s.f.world(new V(0, 0.8, 0.3)), other ? 'All three answers' : 'One question is left'); this.level.log.ended('ship:how'); if (other) { yield wait(0.4); yield this.say(SAY.all); } this.idle = true; yield () => false;
  }

  /** She has got up. What was half done is as it was before */
  left(p) {
    const S = this.crew.bench, J = this.crew.juno, E = this.crew.watch, n = this.n; this.clears(); p.model.purr = 0; p.model.press = p.model.palm = null; if (this.was !== undefined) { S.kneels = S.grip = S.studies = false; S.takes = null; S.turns = Math.min(S.turns || 0, 1.5); if (this.hand) S.f.drop('R'); this.over = 2; }
    if (n === 3 || n === 4) this.#holds(); else if (n < 3) this.pin.visible = false; if (n === 2 && this.kneaded >= PUSHES) this.kneaded = PUSHES - 3; J.puts = 'knees'; if (n > 1 && (this.soul === J)) { this.book.n = -1; this.book.fill(7); } if (E?.heeds) this.glance = 2.5;
  }
  #calls() { this.n = 1; this.game.note(NOTES[0]); this.level.why.says(); const L = this.level, J = this.crew.juno, q = this.cat.pos; L.when.air.push(Math.abs(q.y - J.floor) < 2 && Math.hypot(q.x, q.z) > 3.7 ? SAY.call : SAY.radio); L.activities.push(CARD()); L.log.all = null; L.log.began('ship:how'); if (!L.log.followed) L.log.follow('ship:how'); }
  update(dt) {
    super.update(dt); const L = this.level, D = L.drift, p = this.cat, S = this.crew.bench, E = this.crew.watch, play = this.game.state === 'play';
    if (!this.n && play && L.when.n > 8 && !L.when.on) { const ok = !p.host && !L.dinner.has && !L.lint?.has && this.crew.free && D.phase === 'way' && D.left > 20; this.age += ok ? dt : 0; if (this.age > 15) this.#calls(); }
    this.paws(dt); const deck = deckAt(p.pos.y + 0.3), up = where(p.pos.x, p.pos.y + 0.3, p.pos.z, 0.2) === 'bridge'; this.blanket.m.visible = deck?.key === 'bridge' || deck?.key === 'garden'; if (up) this.blanket.update(dt, this.on || (p.pos.y > AT.top && !D.floating)); if (this.has || this.laid) this.#light(this.on && this.soul === this.cloth ? 'bridge' : { hold: 'hold', bridge: 'bridge' }[deck?.key] || 'commons');
    if (this.over > 0 && S.role && (this.over -= dt) <= 0) { if (S.knee > 0) this.over = 0.2; else { S.role = this.was; this.was = undefined; this.over = 0; } } if (this.glance > 0 && !(this.on && this.soul !== this.cloth && this.soul.deck === 'bridge') && (this.glance -= dt) <= 0 && E) E.heeds = null; this.glow.at(w.copy(on(0.05, 0.12, 0)), this.n === 2 && !this.on && up, dt); this.glow2.at(w.copy(this.pin.position), this.n === 2 && this.on && this.pin.visible, dt);
  }
}
/** In the list of what there is to do, as soon as she has been asked */
export const CARD = () => ({ id: 'how', name: 'How?', hint: 'Juno\u2019s sitting in the commons, on the floor next to the door to the shaft', cap: 4, got: 0 });
