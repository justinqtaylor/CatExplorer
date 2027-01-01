import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { Scene, wait } from './scene.js';
import { DO, aside, stand } from './crew.js';
import { HUG } from './figure.js';
import { DECK, where } from './plan.js';
import { place } from './furnish.js';
import { Ribbon } from './ribbon.js';
import { Notebook, NotebookPage } from './notebook.js';
import { CASE } from './words.js';

// What happened to Tern 1. The girl next to the door to the shaft asks the cat to look for her, because nobody lowers their voice in front of a cat, and writes down what she finds. What is behind it is in MYSTERY.md.
// It goes on from the last of these notes: case_call she has called, case1 she has asked, case_screw the screw is where it belongs, case_red the ribbon is caught, case_pin the man on the floor has seen it, case_list the woman at the rack has it, case_three the three questions are in the notebook.
// Nothing of it can get lost. The screw is in his hand again whenever the cat leaves it lying, and the ribbon stays in her mouth until somebody takes it.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, NOTES = ['case_call', 'case1', 'case_screw', 'case_red', 'case_pin', 'case_list', 'case_three'], Y = DECK.hold.y;
const turn = (x, y, z) => new Q().setFromEuler(new THREE.Euler(x, y, z)), v = new V(), w = new V(), a = new V(), b = new V(), c = new V(), T1 = new V(), UP = new V(0, 1, 0), X = new V(1, 0, 0);
/** Where he sits, his back against the crate, with the empty airlock in front of him, and where the fan stands beside him */
const FLOOR = { x: 6.76, z: -1.0, yaw: PI / 2 }, FAN = new V(7.20, Y + 0.05, -0.56), FAN_YAW = -PI / 2, HOLE = new V(0.0863, -0.0622, 0.0863);
/** The boxes he has brought along: they stand where there would be a corner behind him to get caught in. [x, z, turned, how high] */
const STUFF = [[6.70, -1.50, 0.25], [7.01, -1.55, -0.12], [7.30, -1.52, 0.30], [6.83, -1.53, 0.05, 0.18], [7.17, -1.53, 0.42, 0.18]];
/** The air vent in the wall next to the airlock, and the place on one of its slats where the ribbon has got caught */
const W105 = (105 * PI) / 180;
export const OUT = new V(-Math.cos(W105), 0, Math.sin(W105)), ALONG = new V(Math.sin(W105), 0, Math.cos(W105)), VENT = ALONG.clone().multiplyScalar(9.62).setY(Y + 0.46);
const SLAT = VENT.clone().addScaledVector(ALONG, 0.05).addScaledVector(OUT, 0.034).setY(VENT.y + 0.03);
/** The two hooks for the pins of the two shuttles, on the beam of the rack in front of the woman who counts */
const HOOKS = { at: new V(0.50, Y + 1.22, 11.575), yaw: PI };
const DRIVER = turn(1.2, 0.35, 0), DRIVER_AT = new V(0, -0.035, 0.075), DRIVER_TIP = new V(0, 0, 0.1).applyQuaternion(DRIVER).add(DRIVER_AT), PALM = [new V(0.012, -0.036, 0.088), turn(0, 0, PI / 2)], PINCH = [new V(0.022, -0.045, 0.135), turn(PI, 0, 0)];

const SAY = {
  call: 'Can you come here for a moment?', radio: 'This is Juno. Can the cat come to the commons for a moment? I\u2019m next to the door to the shaft.',
  one: ['Everybody stops talking when I come in, but they don\u2019t stop when it\u2019s you.', 'They all say it was nobody\u2019s fault, but when I ask what happened, they tell me to go to bed.', 'This is a brand-new notebook. I\u2019m going to write down what really happened to Tern 1.'], ask: 'Will you help me? You look around, and I\u2019ll write down what you find.',
  yes: ['Thank you. I\u2019ll leave the intercom on, so I can hear what they say to you.', 'Start with Dario, the man from the workbench. He got the shuttle ready, and he went back down there on his own.', 'He\u2019s in the cargo hold, in front of the empty airlock. He isn\u2019t fixing anything, I\u2019d hear that.'], no: ['That\u2019s all right, I\u2019ll still be here.'], back: ['There you are, and my notebook\u2019s still empty.'],
  dario: ['Oh, it\u2019s you. Sit down here with me.', 'I got Tern 1 ready this afternoon. I had her fuel hatch open, and I was taking this fan apart right next to it.', 'Now she\u2019s gone, and I\u2019ve got one screw left over.', 'If this screw\u2019s from the shuttle, then it was my fault.'], still: ['I\u2019ve still got that screw. I keep trying to work out where it goes, and I can\u2019t.'], took: 'Wait, I need that!',
  hole: 'Hang on. There\u2019s a screw missing from the foot of that fan.', fits: ['It fits, so it\u2019s from the fan!', 'It was never part of Tern 1.', 'And listen, the fan doesn\u2019t rattle anymore.', 'What\u2019s that red thing in the air vent, next to the airlock? It wasn\u2019t there a minute ago.'],
  ribbon: ['Let me see that.', 'It says Tern 1. This ribbon was tied to the safety pin in her fuel valve.', 'That pin keeps the valve shut. Without it, the valve shakes open as soon as the main engine starts, and then the engine blows up.', 'And it was in. I checked it right before I went up for the soup.', 'So somebody untied the ribbon and took the pin out after that.', 'Noor keeps the list of pins, and she\u2019s at the rack with the bags. Take the ribbon to her.'],
  noor: ['What have you got there? Let me see it.', 'The ribbon from Tern 1, so that\u2019s where it went.'], hang: ['If you take a pin out, you hang it on one of these hooks, and I write it down. That\u2019s the rule.', 'This one\u2019s from Tern 2. She isn\u2019t flying, so her pin hangs here.', 'The hook for Tern 1 is empty, and nobody\u2019s told me that they took her pin out.'], miss: ['So somebody\u2019s still got it, or they\u2019ve hidden it. I\u2019m going to look through every drawer down here.', 'Go back up to Juno, because she shouldn\u2019t be alone tonight.'],
  last: ['I heard everything, because the intercom was on the whole time.', 'The screw\u2019s from the fan, so it wasn\u2019t Dario\u2019s fault. I knew it.', 'Somebody took the pin out of Tern 1, and that\u2019s why she exploded.'], somebody: ['So it wasn\u2019t an accident. Somebody on this ship did it.'], write: ['I need a new page for this.'], turned: ['I\u2019ll turn it around, so you can see it, too.', 'When was the pin taken, where is it now, and why did somebody take it? Those are my three questions.'],
  thanks: ['I have to think about it first. You don\u2019t have to do anything right now, I\u2019ll call you.', 'Thank you. You found all of this, and I just wrote it down.', 'And his radio clicked again while you were down there, two short ones. I think he\u2019s winking.', 'Renzo knows I\u2019m still up, and he\u2019s keeping some soup warm for me.'],
};
/** What the pause menu says. It says no more than what she has heard and seen */
const FINDS = [[3, 'screw', 'The leftover screw is from the fan, so the explosion wasn\u2019t Dario\u2019s fault.'], [5, 'ribbon', 'The red ribbon was tied to the safety pin in the fuel valve of Tern 1. Without that pin, the main engine blows up. Dario checked it right before he went up for the soup, so somebody took it after that.'], [6, 'hook', 'The pin isn\u2019t on its hook at Noor\u2019s rack, and nobody has told her anything. Whoever took it still has it, or has hidden it.']];

// ---- what they do meanwhile
/** On the floor in front of the airlock. s.palm: he looks at the screw in his hand. s.fix: seconds since he took it to put it back where it belongs. s.takes: he holds the end of the ribbon */
function floor(s, dt, n, f) {
  f.play('chair'); f.sit = 0; f.back = 0.02; f.rise = 0.09 * n + Math.sin(s.t * 0.5) * 0.012 * n; const y = f.rise * 0.8, F = s.fix; s.fast = false; s.foot('L', 0.15, 0.085 + y, 0.60, 0.12); s.foot('R', -0.13, 0.085 + y, 0.50, 0.05); s.FL.pole = PL; s.FR.pole = PR; let bow = 0.10; const free = !f.look;
  s.hand('L', a.set(0.20, 0.435 + y, 0.29), [-0.12, -0.38, 0.92], [0.15, 0.9, 0.38], [0.35, 0.3, 0.3]);
  if (F != null && F < 9.2 && n < 0.05) { // the screw, the hole, the driver
    const S = s.screw, hole = f.local(s.hole(b), T1); bow = 0.34 * smooth(0, 0.8, F) * smooth(9.2, 8.2, F); if (free) f.look = s.hole(P1); if (F < 1.0) { f.local(S, b); s.hand('R', b.add(v.set(0.02, 0.05, -0.10)), [-0.12, -0.42, 0.88], [-0.25, 0.85, 0.42], [0.5, 0.55, 0.1]); }
    else if (F < 2.6) s.tip('R', c.copy(hole).setY(hole.y + 0.035 + 0.10 * (1 - smooth(1.2, 2.3, F))), [-0.15, -0.55, 0.80], [-0.3, 0.75, 0.55], PINCH[0], [0.6, 0.62, 0.05]);
    else if (F < 7.4) { const tw = Math.sin(s.t * 5) * 0.24 * smooth(3.4, 3.7, F) * smooth(6.6, 6.3, F); s.tip('R', c.copy(hole).setY(hole.y + 0.036 + 0.12 * (1 - smooth(2.8, 3.4, F) * smooth(7.3, 6.8, F))), [0.10 + tw, -0.62, 0.74], [-0.15 - tw, 0.72, 0.6], DRIVER_TIP, [0.66, 0.6, 0]); s.hand('L', a.copy(hole).add(v.set(0.13, 0.16, -0.10)), [-0.55, -0.45, 0.65], [0.3, 0.8, 0.45], [0.5, 0.5, 0.2]); } else s.let('R');
  } else if (s.takes) { const t = s.takes, d = T1.copy(f.local(t, b)).sub(v.set(-0.16, 0.42, 0.06)).normalize(); bow = 0.22; f.point = null; s.hand('R', b.addScaledVector(d, -0.15), [d.x, d.y, d.z], [-0.35, 0.85, -0.2], [0.55, 0.62, 0.05]); if (free) f.look = t; }
  else if (s.palm && n < 0.3) { bow = 0.16; s.hand('R', a.set(-0.13, 0.455 + y, 0.36), [0.30, 0.06, 0.92], [0.12, -0.98, 0.05], [0.42, 0.35, 0.2]); if (free) f.look = f.world(P1.set(-0.10, 0.48, 0.46)); }
  else { s.hand('R', a.set(-0.19, 0.435 + y, 0.22), [0.12, -0.38, 0.92], [-0.15, 0.9, 0.38], [0.35, 0.3, 0.3]); if (free) f.look = s.t % 17 < 10 ? s.fan.position : AIRLOCK; }
  f.bow = bow * (1 - n * 0.6);
}
const PL = new V(0.35, 1, 0.3), PR = new V(-0.3, 1, 0.3), P1 = new V(), AIRLOCK = new V(7.9, Y + 0.9, -2.1);
/** At his workbench again. The fan runs, and there is nothing left to repair */
export function watches(s, dt, n, f) { if (aside(s, dt, n, f)) return; f.bow = 0.2 * (1 - n); f.rise = 0.10 * n + Math.sin(s.t * 0.6) * 0.015 * n; s.edge('L', 0.34, 0.92, 0.4); s.edge('R', -0.34, 0.92, 0.4); if (!f.look) f.look = s.t % 19 < 12 ? s.fan.position : f.world(P1.set(0, 1.6, 0.9)); stand(s, n, f); }

/** At the rack. s.kneels: she comes down to the cat. s.takes: a place to which her hand goes, s.grip: from where on she has the ribbon, s.reach: something at the rack */
function counts(s, dt, n, f) {
  const want = s.kneels && n < 0.02 ? 1 : 0; s.knee = clamp((s.knee || 0) + clamp(want - (s.knee || 0), -dt / 1.2, dt / 1.2)); const k = smooth(0, 1, s.knee), busy = s.takes || s.reach || s.grip; if (!k && !busy) { if (s.low) { s.low = false; f.sit = null; f.back = null; s.feet(false); s.FL = s.FR = null; s.let('R'); } DO.rack(s, dt, n, f); return; }
  if (!k) { if (s.low) { s.low = false; f.sit = null; f.back = null; s.feet(false); s.FL = s.FR = null; } aside(s, dt, n, f); } else { const top = f.S.hip - f.S.seat - 0.085 * (f.S.hip / 0.93) - 0.012; s.low = true; f.sit = top + (0.26 - top) * k; f.back = 0.02 - 0.06 * k; for (const [e, x] of [['L', 0.10], ['R', -0.10]]) { s.foot(e, x * (1 + 0.3 * k), 0.085 - 0.015 * k + 0.03 * Math.sin(k * PI), -0.02 - 0.34 * k, 1.6 * k); s['F' + e].pole = e === 'L' ? KL : KR; } f.play('rest'); }
  const y = k ? f.sit - (f.S.hip - f.S.seat - 0.09) : 0; f.rise = 0; s.board.position.set(0.12, 1.10 + y, 0.31); s.board.rotation.set(0.95, 0.12, 0, 'YXZ'); s.hand('L', a.set(0.19, 0.98 + y, 0.195), [-0.2, 0.55, 0.8], [0.2, -0.8, 0.55], [0.4, 0.4, 0.2]); let bow = 0.04 + 0.12 * k;
  const t = s.takes || s.reach; if (t) { f.local(t, b); const d = T1.copy(b).sub(v.set(-0.17, 1.32 + y, 0.02)), l = d.length(); d.normalize(); if (l > 0.58) bow += Math.min(0.5, (l - 0.58) * 1.6); s.hand('R', b.addScaledVector(d, -0.145), [d.x, d.y, d.z], [-0.45, 0.85, 0.1], [0.5, 0.6, 0.05]); if (!f.look) f.look = t; }
  else { s.hand('R', b.set(-0.14, 1.12 + y, 0.33), [0.42, 0.28, 0.85], [-0.55, 0.8, 0], [0.55, 0.62, 0.05]); if (!f.look) f.look = f.world(P1.set(-0.05, 1.15 + y, 0.45)); }
  f.bow = bow;
}
const KL = new V(0.2, -0.75, 1), KR = new V(-0.2, -0.75, 1);

/** The girl with her notebook. Where it lies: on her knees, on the floor beside her, or turned round in front of the cat (`at`). She writes with a pencil */
const POSE = { knees: [new V(0, 0.427, 0.226), turn(-0.70, 0, 0).multiply(turn(0, PI, 0))], side: [new V(-0.44, 0.012, 0.26), turn(0, PI + 0.45, 0)], show: [new V(-0.10, 0.010, 0.67), new Q()] };
function writes(s, dt, n, f) {
  const free = !f.look, B = s.note; DO.juno(s, dt, n, f); if (!B) return; const G = B.group, at = s.at_, want = n > 0.05 ? 'knees' : s.puts || 'side'; if (s.at_ !== want) { s.at_ = want; (s.fromP ||= new V()).copy(G.position); (s.fromQ ||= new Q()).copy(G.quaternion); s.lie = at ? 0 : 1; } s.lie = Math.min(1, s.lie + dt / 1.1); const k = smooth(0, 1, s.lie), [p, q] = POSE[want]; T1.copy(p); if (want === 'knees') { T1.x += f.side; T1.y += f.rise; T1.z += f.back - 0.05; if (s.lay < 0.98) T1.y -= 0.016; /* under the big book */ }
  G.position.lerpVectors(s.fromP, T1, k); G.position.y += Math.sin(k * PI) * 0.09; G.quaternion.slerpQuaternions(s.fromQ, q, k); const mine = want === 'knees' && k > 0.9 && s.lay > 0.9 && n < 0.05 && !s.pet, moves = k < 1 || want === 'show';
  f.hugs = mine ? 'book' : null; if (mine !== !!s.pens) { s.pens = mine; if (mine) f.pen(s.pen ||= s.thing('pencil')); else if (f.held.R?.mesh === s.pen) f.drop('R'); }
  const onto = (x, z, up = 0, out = b) => out.set(x, 0.006 + up, z).applyQuaternion(G.quaternion).add(G.position); if (mine) {
    f.bow = 0.24; const wr = B.busy, idle = s.talks || s.word > 0 || s.gaze > 0; s.on = damp(s.on || 0, wr || (!idle && s.t % 11 < 6.5) ? 1 : 0, 5, dt); const r = Math.floor(s.t / 11) % 3, u = (s.t * 0.5) % 1; if (wr) onto(B.pen.x, B.pen.z, B.pen.y - 0.004); else onto(-0.10 + 0.075 * u, 0.048 + r * 0.012 + Math.sin(s.t * 15) * 0.0022 * s.on, 0.018 * (1 - s.on) + (u > 0.94 || u < 0.06 ? 0.008 : 0)); s.fast = wr; s.scribe(b.clone(), N_.set(0, 1, 0).applyQuaternion(G.quaternion).toArray(), N_.set(-0.62, 0, -0.78).applyQuaternion(G.quaternion).toArray()); s.hand('L', onto(HUG.book.at[0] - EDGE, HUG.book.at[2] + 0.004, HUG.book.at[1] - 0.006 - UNDER, c), N_.set(...HUG.book.z).applyQuaternion(G.quaternion).toArray(), N_.set(...HUG.book.y).applyQuaternion(G.quaternion).toArray(), [0.3, 0.3, 0.3]); if (free || wr) f.look = f.world(onto(wr ? B.pen.x : -0.05, wr ? B.pen.z : 0.02, 0, P2)); s.fast = false;
  } else if (moves && k < 1) { f.bow = 0.18 + 0.34 * (want === 'show' || s.wasShow ? 1 : 0.3) * Math.sin(k * PI); onto(0, 0.09, 0, c); const d = Math.min(1, 0.52 / Math.max(0.01, Math.hypot(c.x, c.z))); s.hand('R', b.set(c.x * d - 0.09, Math.max(0.07, c.y + 0.03), c.z * d - 0.05), [0.15, -0.3, 0.92], [0, 0.92, 0.3], [0.4, 0.5, 0.2]); if (want !== 'side') s.hand('L', c.set(c.x * d + 0.11, Math.max(0.07, c.y + 0.03), c.z * d - 0.05), [-0.15, -0.3, 0.92], [0, 0.92, 0.3], [0.4, 0.5, 0.2]); }
  s.wasShow = want === 'show';
}
const P2 = new V(), N_ = new V(), EDGE = 0.151, UNDER = 0.004; // of the notebook: how far its cover goes out, and down below the page

export class Inquiry extends Scene {
  constructor(level) {
    super(level, 'case'); const G = this.game, L = level, C = (this.crew = level.crew); this.jar = true; this.n = NOTES.reduce((m, k, i) => (G.noted(k) ? i + 1 : m), 0); this.age = 0; this.free_ = null;
    // What belongs to it and is there from the first day
    const vent = (this.vent = L.picture.piece('vent', 'hold')); vent.matrixAutoUpdate = true; vent.position.copy(VENT); vent.rotation.y = Math.atan2(OUT.x, OUT.z); L.scene.add(vent); const H = (this.hooks = L.picture.piece('hooks', 'hold')); H.matrixAutoUpdate = true; H.position.copy(HOOKS.at); H.rotation.y = HOOKS.yaw; H.add(this.#names()); L.scene.add(H); H.updateMatrixWorld(true); const pin = L.picture.piece('pin', 'hold'); pin.matrixAutoUpdate = true; pin.position.set(0.085, -0.061, 0.030); H.add(pin);
    this.two = new Ribbon(L, 'TERN 2'); this.two.wide.set(1, 0, 0); this.two.hold([[0, (o) => H.localToWorld(o.set(0.106, -0.012, 0.031))]]); this.two.put(H.localToWorld(new V(0.106, -0.012, 0.031))); for (let i = 0; i < 60; i++) this.two.update(1 / 60);
    this.red = new Ribbon(L, 'TERN 1'); this.balls = ['chest', 'neck', 'head'].map((k, i) => Object.assign(new V(), { bone: k, r: [0.125, 0.085, 0.06][i] })); this.glow = new Glow(L.scene, GOLD, { r: 0.26 }); this.glow2 = new Glow(L.scene, GOLD, { r: 0.24, k: 0.55, front: 0.1 }); this.glow3 = new Glow(L.scene, GOLD, { r: 0.24, k: 0.6, front: 0.06 });
    const S = C.bench; this.screw = { m: S.thing('screw'), at: 'none', pos: new V(), v: new V(), yaw: 0, spin: 0, roll: 0, up: 0 }; S.hole = (o) => S.fan.localToWorld(o.copy(HOLE)); S.screw = this.screw.pos; this.legs = L.physics.addCylinder({ x: 0, z: 0, r: 0.16, bottom: Y, top: Y + 0.42, tag: 'nocam', moves: true }); this.fanWall = L.physics.addCylinder({ x: FAN.x, z: FAN.z, r: 0.13, bottom: Y, top: Y + 0.11, tag: 'nocam', moves: true }); this.stuff = L.physics.addBox({ x: 6.98, z: -1.52, hx: 0.46, hz: 0.17, yaw: 0.12, bottom: Y, top: Y + 0.36, tag: 'nocam' }); this.legs.on = this.fanWall.on = this.stuff.on = false; this.bench = { pos: S.fan.position.clone(), turn: S.fan.rotation.y };
    C.juno.note = this.book = new Notebook(L, C.juno.f.S.solid); C.juno.f.group.add(this.book.group); this.book.group.visible = false; this.page = new NotebookPage(() => { const Q = [L.when, L.how, L.why]; return { now: this.seeks, finds: [...FINDS.filter((k) => this.n >= k[0]).map(([, icon, text]) => ({ icon, text })), ...Q.flatMap((q) => q?.finds || [])], asked: this.n > 6 ? Q.map((q) => q?.answer || '') : null }; }); this.book.more = () => [L.when, L.how, L.why].flatMap((q) => q?.inks || []); if (this.n > 1) L.pages = [...(L.pages || []), this.page];
    L.log.add({ id: 'ship:case', main: true, get title() { return G.noted('case1') ? 'What happened to Tern\u00a01' : 'A question from Juno'; }, from: 'Juno', act: 'case', get about() { return G.noted('case1') && G.noted('mat_home') ? 'Somebody had taken the pin out of Tern 1. Juno wrote down everything the cat found out, and it all led to three questions: when the pin was taken, where it was, and why. Matti\u2019s back on board now.' : G.noted('case1') ? 'Tern 1 is lost, and nobody knows where Matti is. His radio still clicks now and then, always twice. Juno wants to know what happened, so she\u2019s writing down whatever the cat finds out. Her notebook has a page of its own here in the menu.' : 'Juno wants to ask the cat something.'; }, begun: () => this.n > 0, done: () => this.n > 6, next: () => this.#next(), marks: () => this.#marks() });
  }
  /** What is written on the plate with the two hooks */
  #names() { const e = document.createElement('canvas'); e.width = 512; e.height = 64; const x = e.getContext('2d'); x.fillStyle = '#15130f'; x.font = '700 42px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TERN 1', 256 - 121, 34); x.fillText('TERN 2', 256 + 121, 34); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.045), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(0, 0.088, 0.0036); m.userData.noWall = true; m.renderOrder = 2; return m; }

  // ---- where it has got to
  /** What she is looking for now, for the page in the menu: one sentence, or one for each of the two questions that are open at the same time */
  get seeks() {
    const L = this.level, n = this.n, W = L.when, h = L.how, y = L.why; if (n < 7) return ['', '', this.out ? 'Where does the leftover screw go? The fan\u2019s on the floor next to Dario, in front of the empty airlock in the cargo hold.' : 'What happened down in the cargo hold? Dario\u2019s sitting on the floor there, in front of the empty airlock.', 'What\u2019s fluttering in the air vent? It\u2019s in the wall next to the empty airlock, in the cargo hold.', 'Where does the red ribbon come from? Dario might know. He\u2019s sitting in front of the empty airlock, in the cargo hold.', 'Where\u2019s the pin of Tern 1? Noor counts everything, so she might know. She\u2019s at the rack with the bags, in the cargo hold.', 'Noor doesn\u2019t have the pin. Go and tell Juno, who\u2019s sitting next to the door to the shaft, in the commons.'][n] || '';
    if (L.table?.n) return L.table.seeks; if (W.n < 9) return W.seeks; if (!h.n) return 'The first question is answered. Juno\u2019s thinking about what to do next, and then she\u2019ll call.'; const l = [h.seeks && y.n ? `Where: ${h.seeks}` : h.seeks, y.seeks && `Why: ${y.seeks}`].filter(Boolean); return l.length ? l : 'All three questions are answered. Juno\u2019s reading through her notebook once more, and then she\u2019ll give it to the captain.';
  }
  /** Does the girl wait for her? Then one does not lie down beside her with the book */
  get wants() { return this.n === 1 || this.n === 6; }
  /** Is the ribbon in her mouth? */
  get has() { return this.n === 4 || (this.n === 5 && !this.hung); }
  get out() { return this.screw.at === 'out'; }
  /** From where the camera is nobody can see into the hold */
  get unseen() { return this.game.camera.position.y > 9.4; }
  get near() { const q = this.cat.pos; return Math.abs(q.y - Y) < 3 && Math.hypot(q.x, q.z) > 3.6; }
  #mark(k, points, label, pos, word) { if (this.n >= k) return; this.n = k; this.game.note(NOTES[k - 1]); if (points) this.earn(points, label, pos); this.#calm(); if (k < 7) this.level.log.moved('ship:case'); if (word) { this.level.later(1.2, () => this.game.hud.notice({ icon: 'quest', small: 'Juno has written it down', big: word, gain: 4 })); } this.#lines(); if (k < 7) this.book.fill(k); }
  /** What they say now and then, as long as the case has got this far */
  #lines() { for (const k in CASE) { const l = CASE[k].filter((q) => q[0] <= this.n).at(-1); if (!l || this.crew[k].late === l[1]) continue; this.crew[k].late = l[1]; this.crew[k].last = l[1].last ?? null; } }
  /** The level has just begun: everybody and everything in its place */
  start() { const n = this.n; this.hung = n > 5; this.#tie(true); if (!n) return; this.#roles(); if (n > 1 && n < 6) this.#sits(); else if (n > 5) this.#stands(); if (n > 2) this.#fixed(); }
  #roles() { const C = this.crew; C.juno.role = writes; C.rack.role = counts; this.#lines(); this.book.fill(this.n); this.book.group.visible = true; }
  #sits() {
    const S = this.crew.bench, f = S.f; if (S.role === floor) return; const d = f.held.R; if (d) { this.driver = d; f.drop('R'); } f.sit = 0; S.put(FLOOR.x, FLOOR.z, FLOOR.yaw, 'hold', floor); f.play('chair', true); f.done = false; S.fan.position.copy(FAN); S.fan.rotation.set(0, FAN_YAW, 0); S.fan.updateMatrixWorld(true); const m = this.driver?.mesh; if (m) { this.level.scene.add(m); m.position.set(FAN.x + 0.02, Y + 0.014, FAN.z + 0.24); m.rotation.set(0, 1.2, 0); } this.legs.on = this.fanWall.on = this.stuff.on = true; if (!this.boxes) this.boxes = STUFF.map(([x, z, w, y = 0]) => { const m = S.thing('carton'); m.position.set(x, Y + 0.09 + y, z); m.userData.y = m.position.y; m.rotation.y = w; this.level.scene.add(m); return m; }); for (const m of this.boxes) m.visible = true; f.world(v.set(0, 0, 0.44)); this.level.physics.move(this.legs, v.x, v.z); if (this.n === 2) this.#gives();
  }
  /** At his bench again, with the fan */
  #stands() { const S = this.crew.bench, f = S.f, h = this.home ||= { ...place([-1, 11.28, 1.15], 'hold') }; f.sit = null; f.back = null; S.FL = S.FR = null; S.feet(false); S.put(h.x, h.z, h.yaw, 'hold', watches); f.play('rest', true); f.drop('R'); S.fan.position.copy(this.bench.pos); S.fan.rotation.set(0, this.bench.turn, 0); S.fan.updateMatrixWorld(true); const m = this.driver?.mesh; if (m) { this.level.scene.add(m); m.position.copy(f.world(v.set(-0.24, 0.934, 0.52))); m.rotation.set(0, f.yaw + 1.9, 0); } this.legs.on = this.fanWall.on = this.stuff.on = false; for (const m of this.boxes || []) m.visible = false; }
  /** The screw lies in his hand */
  #gives() { const S = this.crew.bench, K = this.screw; K.at = 'hand'; S.palm = true; S.f.hold('R', K.m, ...PALM); }
  #fixed() { const K = this.screw, S = this.crew.bench; if (S.f.held.R?.mesh === K.m) S.f.drop('R'); K.at = 'fan'; S.palm = false; S.fan.add(K.m); K.m.position.copy(HOLE); K.m.rotation.set(0, 0.4, 0); this.runs = this.runs ?? 1; }
  /** Who has the ribbon */
  #tie(now) {
    const R = this.red, n = this.n, t = now ? 0 : 0.25; R.wind = null; R.floor = -99; R.balls = null; if (n < 4) { R.size = now && n === 3 ? 1 : 0.02; R.floor = Y; R.wind = (o, t_, u, out) => this.#wind(t_, u, out); R.wide.copy(ALONG); R.hold([[0, (o) => o.copy(SLAT)]]); if (now || !this.tied) R.put(SLAT, w.copy(OUT).setY(0.1)); }
    else if (this.has) { R.size = 1; R.balls = this.balls; R.hold([4, 5, 6].map((i) => [i, (o) => this.#mouth(o, (i - 5) * 0.026)]), t); if (now) R.put(this.#mouth(new V(), 0)); } else { const H = this.hooks; R.wide.set(0, 0, 1); R.hold([[3, (o) => H.localToWorld(o.set(-0.085, 0.0095, 0.030))]], t); if (now) R.put(H.localToWorld(new V(-0.085, 0.01, 0.030))); } this.tied = true;
  }
  /** Between the thumb and the fingers of a right hand */
  #fingers(s) { const f = s.f, i = f.S.b.R_Hand; return (o) => f.world(o.copy(PINCHED).applyQuaternion(q1.fromArray(f.G, i * 4).multiply(f.S.arm.R.palm)).add(w.fromArray(f.H, i * 3))); }
  #mouth(o, x) { const h = this.cat.model.bones.head; h.updateWorldMatrix(true, false); return h.localToWorld(o.set(x, -0.016, 0.108)); }
  /** The air that comes out of the vent. It blows the ribbon now to one side and now to the other */
  #wind(t, u, out) { const s = Math.sin(t * 0.9) * 0.85 + Math.sin(t * 2.3 + 1) * 0.3 + Math.sin(t * 13 - u * 9) * 0.45, k = 3.6 - 1.3 * u; return out.copy(OUT).multiplyScalar(k).addScaledVector(ALONG, s * k * 0.55).setY(0.5 + 0.9 * Math.sin(t * 1.7) + 0.9 * Math.sin(t * 11 - u * 11)); }

  // ---- the page of the log
  /** Which step the page is at. As long as he is busy with the fan, everybody looks at him */
  get step() { return this.free_ ? 2 : this.n; }
  get where() { return ['', 'Juno, next to the door to the shaft', this.out ? 'The screw' : 'Dario, in front of the empty airlock', 'Something red, at the air vent next to the airlock', 'Dario, in front of the empty airlock', 'Noor, at the rack with the bags', 'Juno, next to the door to the shaft'][this.step]; }
  #next() {
    if (this.on) return `Listen to ${this.soul.name}`; if (this.level.drift.floating) return 'Wait until the engines are back on, because nobody can sit down while everything\u2019s floating'; if (this.free_) return 'Wait a moment, Dario\u2019s noticed something'; return ['', 'Sit down with Juno. She\u2019s sitting on the floor next to the door to the shaft, in the commons', this.out ? 'Bat the screw over to the fan, on the floor next to Dario' : 'Sit down with Dario. He\u2019s sitting on the floor of the cargo hold, in front of the empty airlock', 'Something red is fluttering in the air vent in the wall, next to the empty airlock. Catch it',
      'Show Dario the ribbon. He\u2019s sitting on the floor in front of the empty airlock', 'Take the ribbon to Noor. She\u2019s at the rack with the bags, in the cargo hold', 'Go back to Juno. She\u2019s sitting next to the door to the shaft, in the commons'][this.n];
  }
  #spot() { const C = this.crew, up = (s, y) => v.copy(s.f.pos).setY(s.floor + y).clone(); return { 1: () => up(C.juno, 0.9), 2: () => (this.out ? this.screw.pos.clone() : up(C.bench, 1.15)), 3: () => VENT.clone().setY(VENT.y + 0.3), 4: () => up(C.bench, 1.15), 5: () => up(C.rack, 1.9), 6: () => up(C.juno, 0.9) }[this.step]?.(); }
  #marks() { const at = this.on ? null : this.#spot(); if (!at) return []; const k = this.level.lead(at, this.where); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.4, label: k.label }]; }
  markers() { const at = this.n && this.n < 7 && !this.on ? this.#spot() : null; if (!at) return []; const k = this.level.lead(at, this.where); return k.label === this.level.beacon?.label ? [] : [k]; }

  // ---- what she can do
  target(p) {
    const L = this.level, n = this.n; if (!n || n > 6 || p.host || L.farewell?.on || L.farewell?.tale || L.dinner.has || this.rest > 0 || L.drift.floating) return null; const C = this.crew, off = (s) => (Math.abs(p.pos.y - s.floor) < 0.6 ? Math.hypot(s.f.pos.x - p.pos.x, s.f.pos.z - p.pos.z) : 99), way = L.drift.phase === 'way', to = (s, y, label, range, act) => (way && off(s) < range ? { pos: v.copy(s.f.pos).setY(s.floor + y).clone(), label, range: range + 0.2, weight: -2.5, act } : null);
    if (n === 1 || n === 6) return to(C.juno, 0.4, 'Sit down with Juno', 2.9, () => this.#with(p, 'juno', n < 2 ? this.#asks(p) : this.#last(p)));
    if (n === 2 && this.out) { const S = this.screw.pos, d = Math.hypot(S.x - p.pos.x, S.z - p.pos.z); return d < 1.0 && Math.abs(p.pos.y - Y) < 0.5 ? { pos: S.clone().setY(Y + 0.1), label: 'Bat the screw', range: 1.2, weight: -3, act: () => this.#bat(p) } : null; }
    if (n === 2 && this.screw.at === 'hand') return to(C.bench, 0.6, this.told ? 'Take the screw out of his hand' : 'Sit down with Dario', this.told ? 1.6 : 2.2, () => this.#with(p, 'bench', this.#screws(p)));
    if (n === 3 && !this.free_) { const d = Math.hypot(VENT.x - p.pos.x, VENT.z - p.pos.z); return d < 2.1 && Math.abs(p.pos.y - Y) < 0.7 && !p.lunging ? { pos: this.red.end, label: 'Catch the ribbon', range: 2.4, weight: -3, pounce: d > 0.85, act: () => { p.yaw = Math.atan2(VENT.x - p.pos.x, VENT.z - p.pos.z); p.swat(); } } : null; }
    if (n === 4) return to(C.bench, 0.6, 'Show Dario the ribbon', 2.2, () => this.#with(p, 'bench', this.#shows(p))); if (n === 5 && !this.hung) return to(C.rack, 0.7, 'Show Noor the ribbon', 2.0, () => this.#with(p, 'rack', this.#gives2(p))); return null;
  }
  /** Where she sits with each of them, and from where one looks at the two */
  #with(p, who, tale) {
    const s = this.crew[who], f = s.f, at = (x, z) => f.world(new V(x, 0, z)); if (who === 'juno') { this.begin(p, s, tale, { seat: at(0.42, 1.14), by: [at(0.9, 1.3), at(-0.9, 1.3)], watch: [at(-1.0, 1.5), at(-0.2, 2.35)], shot: this.#side(s, 1.38, 0.17, 2.9, 0.20, 0.55, 0.30) }); this.crew.part(at(0.42, 1.14)); }
    else if (who === 'bench') this.begin(p, s, tale, { seat: at(0.30, 1.16), by: [at(-0.75, 1.15), at(1.0, 0.9), at(-1.1, 0.3)], watch: [at(1.1, 1.0), at(0.9, 1.7)], shot: this.#side(s, -1.32, 0.20, 2.9, 0.0, 0.55, 0.30) }); // no way past the fan
    else { const z = p.pos.z < f.pos.z ? 9.72 : p.pos.z; this.begin(p, s, tale, { seat: new V(f.pos.x + 0.12, Y, Math.min(z, 9.72)), by: [new V(-0.4, Y, 9.9), new V(2.4, Y, 9.9)], watch: [new V(2.5, Y, 9.5), new V(3.3, Y, 10.1)], shot: { yaw: -PI + 1.0, pitch: 0.12, dist: 3.4, at: new V(1.05, Y + 0.95, 10.55) } }); s.turns = 60; }
  }
  /** From the side: how far round from the front, how steep, how far away, and what is in the middle, in the frame of whoever talks */
  #side(s, turned, pitch, dist, x, z, y) { return { yaw: s.f.yaw + turned, pitch, dist, at: s.f.world(new V(x, y, z)) }; }
  #heard(t) { const G = this.game; if (t === SAY.yes[1]) G.note('met_bench'); if (t === SAY.ribbon.at(-1)) G.note('met_rack'); }

  // ---- the girl asks
  *#asks(p) {
    const s = this.soul, G = this.game; yield* this.walk(p); yield wait(0.3); let go = false; const L = this.asked ? SAY.back : SAY.one; if (!this.asked) { yield this.say(L.slice(0, 2)); s.puts = 'knees'; this.asked = true; yield wait(0.6); yield this.say([L[2], this.#ask(() => { go = true; })], (t) => this.#heard(t)); } else { s.puts = 'knees'; yield this.say([...L, this.#ask(() => { go = true; })], (t) => this.#heard(t)); } if (!go) return;
    this.idle = true; yield wait(0.2);
  }
  #ask(then) { return { ask: SAY.ask, answers: [{ label: 'Help her', then: () => { then(); this.#mark(2); this.level.log.follow('ship:case'); this.#open(); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }; }
  /** From now on her notebook is a page of the menu, and he sits where she has heard him */
  #open() { const L = this.level; if (!L.pages.includes(this.page)) L.pages.push(this.page); this.#sits(); }

  // ---- the man in front of the airlock
  *#screws(p) {
    const s = this.soul; if (!this.told) { yield* this.walk(p); yield wait(0.3); yield this.say(SAY.dario, (t) => { if (t === SAY.dario[1]) this.eyes = s.fan.position; else this.eyes = t === SAY.dario[2] ? s.f.world(new V(-0.1, 0.48, 0.46)) : null; }); this.told = true; } else { yield* this.walk(p); if (!(this.asks = (this.asks || 0) + 1) || this.asks % 2) yield this.say(SAY.still); }
    this.eyes = s.f.world(new V(-0.10, 0.48, 0.46)); yield this.choose('Take the screw'); p.swat(); yield wait(0.16); this.#flies(p); yield wait(0.9);
  }
  /** Out of his hand, past his knee, and it rolls to where there is room on all sides */
  #flies(p) { const S = this.crew.bench, K = this.screw, m = K.m; S.f.group.updateMatrixWorld(true); m.getWorldPosition(K.pos); S.f.drop('R'); S.palm = false; this.level.scene.add(m); K.at = 'out'; K.v.set(-0.98, 1.7, 1.18); K.spin = 9; K.yaw = 0; K.gone = 0; this.#calm(); this.game.audio.scratch?.(); this.#clink(0.5); this.level.later(1.7, () => { if (this.out && !this.on && this.crew.free) this.crew.remark('bench', SAY.took, true); }); this.level.log.moved('ship:case'); }
  /** With every step of it the engines give her some time for the next one */
  #calm() { const D = this.level.drift; if (D.phase === 'way') D.t = Math.min(D.t, D.wait - 45); }
  #clink(k) { const A = this.game.audio; for (const [f, t] of [[2350, 0.10], [3700, 0.05]]) A.tone({ f: f * (0.97 + Math.random() * 0.06), t, g: 0.05 * k, wet: 1, a: 0.002 }); }
  /** Where she hits it to: away from her, and a little toward the fan. When the fan is near, not past it */
  #bat(p) {
    const K = this.screw; p.swat(); p.yaw = Math.atan2(K.pos.x - p.pos.x, K.pos.z - p.pos.z); this.level.later(0.09, () => { if (!this.out) return; const dx = K.pos.x - p.pos.x, dz = K.pos.z - p.pos.z, fx = FAN.x - K.pos.x, fz = FAN.z - K.pos.z, d = Math.hypot(fx, fz), way = Math.atan2(dx, dz), to = Math.atan2(fx, fz), e = wrapAngle(to - way), y = way + clamp(e, -0.95, 0.95), sure = Math.abs(e) < 1.1, u = sure ? Math.min(2.9, Math.sqrt(2 * 1.5 * d) * 1.12 + 0.2) : 2.2; K.v.set(Math.sin(y) * u, 0.45, Math.cos(y) * u); K.spin = (Math.random() - 0.5) * 22; this.#clink(0.7); });
  }
  /** The screw on the floor: it slides and turns, comes back from whatever it hits, and never gets far. Without weight it hangs in the air over its place */
  #slides(dt) {
    const K = this.screw, L = this.level, p = this.cat, fly = L.drift.floating; if (K.at !== 'out') return; K.up = damp(K.up, fly ? 1 : 0, fly ? 0.8 : 5, dt); const far = Math.hypot(p.pos.x - K.pos.x, p.pos.z - K.pos.z); K.gone = !this.near || far > 8.5 ? K.gone + dt : 0; if (K.gone > 1.2) return this.#gives();
    const dx = K.pos.x - p.pos.x, dz = K.pos.z - p.pos.z, d = Math.hypot(dx, dz), run = p.vel.x * dx + p.vel.z * dz; if (!fly && !p.host && d < 0.24 && run > 0.05 && Math.abs(p.pos.y - Y) < 0.2) { const k = (run / d) * 0.95; if (K.v.x * dx + K.v.z * dz < k * d) { K.v.x = (dx / d) * k; K.v.z = (dz / d) * k; K.spin += (Math.random() - 0.5) * 8; this.#clink(0.25); } }
    const ex = K.pos.x - FAN.x, ez = K.pos.z - FAN.z, e = Math.hypot(ex, ez); if (e > 3.1) { const k = (e - 3.1) * 7 * dt; K.v.x -= (ex / e) * k; K.v.z -= (ez / e) * k; } if (K.pos.z < -1.35) K.v.z += (-1.35 - K.pos.z) * 9 * dt; /* not into the corner behind him */ const n = 2, h = dt / n; for (let i = 0; i < n; i++) {
      K.v.y -= 9.8 * h; K.pos.addScaledVector(K.v, h); const low = Y + 0.0135; if (K.pos.y < low) { if (K.v.y < -0.5) this.#clink(Math.min(1, -K.v.y * 0.3)); K.pos.y = low; K.v.y = K.v.y < -0.6 ? -K.v.y * 0.32 : 0; } const on = K.pos.y < low + 0.004, u = Math.hypot(K.v.x, K.v.z); if (on && u > 0) { const k = Math.max(0, u - 1.5 * h) / u; K.v.x *= k; K.v.z *= k; K.spin *= Math.exp(-1.6 * h); }
      L.physics.touch(K.pos.x, K.pos.y + 0.03, K.pos.z, 0.035, (x, y, z, q, c) => { if (y > 0.7 || c === this.fanWall || c === this.legs /* under his knees there is room */) return; K.pos.x += x * (0.035 - q); K.pos.z += z * (0.035 - q); const s = K.v.x * x + K.v.z * z; if (s < 0) { K.v.x -= x * s * 1.5; K.v.z -= z * s * 1.5; if (s < -0.3) this.#clink(0.4); } }); if (where(K.pos.x, Y + 0.3, K.pos.z) !== 'hold') { K.pos.x -= K.v.x * h; K.pos.z -= K.v.z * h; K.v.x *= -0.4; K.v.z *= -0.4; }
    }
    const u = Math.hypot(K.v.x, K.v.z), t = L.time; K.yaw += K.spin * dt; K.roll += u * dt * 30; if (u > 0.35 && K.pos.y < Y + 0.03 && (K.tick = (K.tick || 0) - u * dt) < 0) { K.tick = 0.16; this.game.audio.tone({ f: 2900 + Math.random() * 500, t: 0.03, g: 0.012, a: 0.001 }); } K.m.position.copy(K.pos).setY(K.pos.y + K.up * (0.22 + 0.04 * Math.sin(t * 0.7))); K.m.quaternion.setFromAxisAngle(UP, K.yaw).multiply(q1.setFromAxisAngle(X, PI / 2 + K.up * Math.sin(t * 0.5) * 0.7)).multiply(q2.setFromAxisAngle(UP, K.roll)); if (!fly && e < 0.50 && L.drift.phase !== 'back' && !p.host) this.#finds();
  }
  /** It has come to rest at the fan, and he sees the hole. All of this goes on by itself: she can stay and watch, or not */
  #finds() { const S = this.crew.bench, K = this.screw; K.at = 'held'; K.v.set(0, 0, 0); S.fix = 0; this.free_ = this.#fits(); this.now2 = null; this.crew.next = null; this.level.log.moved('ship:case'); }
  *#fits() {
    const S = this.crew.bench, f = S.f, K = this.screw, m = K.m, after = (t) => () => S.fix > t; yield this.#line('bench', SAY.hole, 0.1); yield after(1.0); f.hold('R', m, ...PINCH); yield after(2.55); f.drop('R'); S.fan.add(m); m.position.copy(HOLE); m.position.y += 0.03; m.rotation.set(0, 0, 0); K.at = 'fan'; if (this.driver) f.hold('R', this.driver.mesh, DRIVER_AT, DRIVER);
    let tick = 0; yield (dt) => { const k = smooth(3.4, 6.4, S.fix); m.position.y = HOLE.y + 0.03 * (1 - k); m.rotation.y = k * 26; if (S.fix > 3.4 && (tick -= dt) < 0) { tick = 0.62; this.game.audio.hiss({ f0: 2300, f1: 1700, t: 0.12, g: 0.02, q: 3 }); } return S.fix > 6.5; }; this.#mark(3, 5, 'A screw that fits', S.hole(new V()), 'The screw is from the fan');
    yield after(7.4); const d = f.held.R?.mesh; if (d) { f.drop('R'); this.level.scene.add(d); d.position.set(FAN.x + 0.02, Y + 0.014, FAN.z + 0.24); d.rotation.set(0, 1.2, 0); } this.runs = 1; this.level.sound.tap(); for (const t of SAY.fits.slice(0, 3)) yield this.#line('bench', t); S.look3 = 6; yield this.#line('bench', SAY.fits[3]); yield wait(0.5);
  }
  /** Somebody says something while she is on her own feet. It waits until nobody else is talking, but not for ever */
  #line(who, text, gap = 0.6) { const s = this.crew[who]; let t = -1, late = 0; return (dt) => { if (t < 0) { if ((late += dt) < 5 && (this.game.hud.open || this.crew.list.some((k) => k.word > 0))) return false; if (!this.near) return true; t = s.say(text) + gap; s.gaze = t; this.crew.quiet = t + 3; } return (t -= dt) < 0; }; }

  /** As long as she stands still and does nothing, the view comes round to him by itself, slowly, and in the end to what he has seen */
  #turns(dt) { const R = this.game.rig, p = this.cat; if (!this.free_ || !R || p.host || !this.near || !(R.idle > 0.9) || p.speed > 0.1 || this.level.drift.floating) { this.eased = 0; return; } const S = this.crew.bench, q = S.look3 > 0 ? VENT : S.fan.position, k = (this.eased = damp(this.eased || 0, 1, 1, dt)); R.yaw = dampAngle(R.yaw, Math.atan2(p.pos.x - q.x, p.pos.z - q.z), 1.6 * k, dt); R.pitch = damp(R.pitch, 0.26, 1.2 * k, dt); }

  // ---- the ribbon
  /** With a leap or with her paw, as soon as she is near enough to it */
  #catch() {
    const p = this.cat; if (this.n !== 3 || this.free_ || p.host || !(p.lunging || p.swatT > 0) || Math.hypot(VENT.x - p.pos.x, VENT.z - p.pos.z) > 1.0 || p.pos.y > VENT.y + 0.5) return;
    this.game.audio.rustle?.(0.12); this.#mark(4, 3, 'A red ribbon', this.red.end.clone()); this.#tie(); this.game.audio.trill(); this.level.log.follow('ship:case');
  }
  *#shows(p) {
    const s = this.soul, R = this.red, end = new V(); yield* this.walk(p); yield wait(0.2); s.takes = end.copy(R.end); let k = 0; yield (dt) => { k += dt; s.takes.lerp(this.#mouth(v, 0).lerp(s.f.world(w.set(-0.02, 0.44, 0.60)), 0.62), 1 - Math.exp(-4 * dt)); return k > 0.8; }; const mouth = R.pins.map(([i, , f]) => [i, f]); R.hold([...mouth, [R.last - 1, this.#fingers(s)]], 0.3); this.eyes = s.takes;
    yield this.say(SAY.ribbon.slice(0, 1)); yield wait(0.3); yield this.say(SAY.ribbon.slice(1, 5), (t) => { this.eyes = t === SAY.ribbon[1] || t === SAY.ribbon[2] ? s.takes : null; }); R.hold(mouth); s.takes = null; this.eyes = null; yield this.say(SAY.ribbon.slice(5), (t) => this.#heard(t)); this.#mark(5, 3, 'Somebody took the pin', w.copy(s.f.pos).setY(Y + 0.8), 'The ribbon belongs to a pin'); this.idle = true;
  }

  // ---- the woman who counts
  *#gives2(p) {
    const s = this.soul, f = s.f, R = this.red, H = this.hooks; yield* this.walk(p); yield () => !s.spin || Math.abs(wrapAngle(Math.atan2(p.pos.x - f.pos.x, p.pos.z - f.pos.z) - f.yaw)) < 0.25; yield this.say(SAY.noor.slice(0, 1)); this.look({ at: new V(1.05, Y + 0.55, 10.2), dist: 2.7, pitch: 0.14 }); s.kneels = true; yield () => s.knee > 0.95; const t = (s.takes = this.#mouth(new V(), 0)); let k = 0; yield (dt) => { this.#mouth(t, -0.03); return (k += dt) > 0.8; };
    // From her mouth into the hand, and up with her
    s.grip = true; this.hand = true; R.balls = null; R.wide.set(1, 0, 0); R.hold([[3, this.#fingers(s)]], 0.3); this.game.audio.rustle?.(0.06); yield wait(0.35); s.takes = null; yield wait(0.4); yield this.say(SAY.noor.slice(1)); s.kneels = false; this.look({ at: new V(0.95, Y + 1.0, 10.75), dist: 3.1, pitch: 0.10 }); yield () => !(s.knee > 0);
    s.turns = 0; yield () => Math.abs(wrapAngle(s.home.yaw - f.yaw)) < 0.12; this.look({ at: new V(0.86, Y + 1.12, 11.1), dist: 2.2, pitch: 0.06, yaw: -PI + 0.62 }); const hook = H.localToWorld(new V(-0.085, 0.03, 0.05)); s.reach = f.world(new V(-0.2, 1.3, 0.35)); this.eyes = hook; k = 0; yield (dt) => { s.reach.lerp(hook, 1 - Math.exp(-3.4 * dt)); return (k += dt) > 1.1; };
    this.hung = true; this.hand = false; this.#tie(); this.level.sound.tap(); this.#mark(6, 4, 'An empty hook', hook, 'One pin is missing'); yield wait(0.5); s.grip = false; const two = H.localToWorld(new V(0.085, 0.0, 0.05)); yield this.say(SAY.hang, (q) => { s.reach = q === SAY.hang[1] ? two : hook; }); s.reach = null; s.turns = 60; this.eyes = null; this.look({ yaw: -PI + 1.0, pitch: 0.12, dist: 3.4, at: new V(1.05, Y + 0.95, 10.55) }); yield wait(0.8); yield this.say(SAY.miss); this.idle = true;
  }

  // ---- three questions
  *#last(p) {
    const s = this.soul, G = this.game, B = this.book; yield* this.walk(p); s.puts = 'knees'; yield wait(0.4); yield this.say(SAY.last); yield wait(0.9); yield this.say(SAY.somebody); yield wait(1.6); yield this.say(SAY.write); const f = s.f; this.look({ at: f.world(new V(0.02, 0.44, 0.24)), dist: 1.5, pitch: 0.42, yaw: s.home.yaw + 1.05 }); G.audio.rustle?.(0.08); yield wait(0.9);
    for (const i of [0, 1, 2]) { B.write(i); yield () => !B.busy; yield wait(0.7); } yield wait(0.3); this.eyes = f.world(new V(-0.10, 0.02, 0.67)); this.look({ at: f.world(new V(-0.03, 0.03, 0.79)), dist: 0.98, pitch: 1.05, yaw: f.yaw - 0.06 }); s.puts = 'show'; G.audio.rustle?.(0.06); yield wait(1.2); yield this.say(SAY.turned); yield wait(0.5);
    this.eyes = null; this.look(this.#side(s, 1.38, 0.17, 2.9, 0.20, 0.55, 0.30)); yield this.say(SAY.thanks); this.#over(); s.puts = 'knees'; this.idle = true; yield () => false;
  }
  /** The thank-you ends it. If she has gone before that, the girl calls it after her */
  #over() { if (this.n > 6) return; this.#mark(7, 5, 'Three questions', w.copy(this.crew.juno.f.pos).setY(this.crew.juno.floor + 0.7)); this.book.fill(7); this.level.log.ended('ship:case'); }

  /** She has got up. What was half done is as it was before */
  left() {
    const C = this.crew, S = C.bench, N = C.rack; S.takes = null; if (this.n === 4 || (this.n === 5 && !this.hung)) this.#tie(); if (this.hand) { this.hand = false; this.#tie(); } N.kneels = false; N.takes = N.reach = null; N.grip = false; N.turns = Math.min(N.turns || 0, 1.5); C.juno.puts = 'knees'; const B = this.book; if (B.busy || (this.n === 6 && B.n === 6)) { B.n = -1; B.fill(this.n); }
  }
  /** She calls: through the room, or over the loudspeaker if the cat is on another deck */
  #calls() {
    const L = this.level, G = this.game, C = this.crew, J = C.juno, q = this.cat.pos, here = Math.abs(q.y - J.floor) < 2 && Math.hypot(q.x - J.f.pos.x, q.z - J.f.pos.z) < 12; this.n = 1; G.note('case_call'); this.#roles(); J.gaze = 5; if (here) C.quiet = J.say(SAY.call) + 4; else { L.sound.speaker(); L.later(0.7, () => { const t = Math.max(1.6, G.audio.murmur(SAY.radio, J.P.voice, true)); G.hud.say('Juno, over the loudspeaker', SAY.radio, t + 2.6, { portrait: C.faces.juno }); C.quiet = t + 4; }); }
    L.activities.push(CARD()); L.log.all = null; L.log.began('ship:case'); L.log.follow('ship:case');
  }
  update(dt) {
    super.update(dt); const L = this.level, G = this.game, C = this.crew, S = C.bench, J = C.juno, D = L.drift, n = this.n, F = L.farewell, play = G.state === 'play';
    if (!n && play) { const ok = F?.over && !F.on && !F.tale && !F.night && G.noted('fare5') && !this.cat.host && !L.dinner.has && C.free && D.phase === 'way'; this.age = ok ? this.age + dt : 0; if (this.age > 3.5) this.#calls(); }
    if (n) { if (S.role === floor) { const up = 1 - D.weight, m = this.driver?.mesh; S.fan.position.y = FAN.y + up * (0.10 + 0.02 * Math.sin(L.time * 0.6)); S.fan.rotation.x = up * 0.12; if (m?.parent === L.scene) m.position.y = Y + 0.014 + up * (0.16 + 0.03 * Math.sin(L.time * 0.5)); this.boxes.forEach((o, i) => { o.position.y = o.userData.y + up * (0.07 + 0.025 * Math.sin(L.time * 0.55 + i * 2)) * (i > 2 ? 2 : 1); o.rotation.z = up * 0.1 * Math.sin(L.time * 0.4 + i); }); }
      // he goes back to his bench when nobody looks, and the girl has her notebook on her knees unless the cat lies beside her
      if (n > 5 && S.role === floor && this.unseen) this.#stands(); if (!L.case.some((q) => q?.on)) J.puts = n > 1 && this.cat.host?.id !== 'juno' ? 'knees' : 'side'; if (S.look3 > 0) { S.look3 -= dt; S.f.look = null; S.sees = VENT; } else if (S.sees === VENT) S.sees = null;
    }
    if (S.fix != null) { S.fix += dt; if (S.fix > 10) S.fix = null; } if (this.free_ && play && !(this.cat.host && !this.cat.host.holds && this.cat.host !== D.paddler) && (!this.now2 || this.now2(dt))) { const k = this.free_.next(); if (k.done) this.free_ = this.now2 = null; else this.now2 = k.value; } this.#slides(dt); this.#turns(dt); this.#catch(); this.book.update(dt);
    // The fan, once it runs
    if (this.runs) { this.speed = damp(this.speed || 0, 1, 0.8, dt); S.rotor.rotation.y += this.speed * 17 * dt; if (this.near && play && (this.hum = (this.hum || 0) - dt) < 0) { this.hum = 0.5; const d = S.fan.position.distanceTo(this.cat.pos); if (d < 6) G.audio.hiss({ f0: 420, t: 0.7, g: 0.010 * this.speed * smooth(6, 1, d), q: 1.2 }); } }
    // The ribbons, as long as one can see them
    const R = this.red, B = this.cat.model.bones; if (R.balls && B) for (const o of this.balls) { B[o.bone].getWorldPosition(o); } if (this.has && !this.hand) R.wide.set(Math.sin(this.cat.yaw), 0, Math.cos(this.cat.yaw)); const see = this.near, D1 = this.has ? D.weight : 1; R.m.visible = (see && n > 2) || this.has; if (n === 3 && R.size < 1) { this.blown = (this.blown || 0) + (see ? dt : 0); R.size = clamp((this.blown - 1.5) / 1.6, 0.02, 1); if (R.size === 1 || this.blown > 1.5 && this.blown - dt <= 1.5) G.audio.rustle?.(0.04); } /* the air blows it out between the slats */ this.two.m.visible = see; if (R.m.visible) R.update(dt, D1 * (D.floating ? D.weight : 1)); if (see && (this.cat.pos.z > 6.5 || this.on)) this.two.update(dt, D.weight);
    const p = this.cat.pos, alone = !this.on && !this.cat.host; this.glow.at(v.copy(this.screw.m.position), this.out && alone, dt); this.glow2.at(FAN, this.out && alone, dt); this.glow3.at(v.copy(R.end).lerp(SLAT, 0.4), n === 3 && !this.free_ && alone && see, dt);
  }
}
const q1 = new Q(), q2 = new Q(), PINCHED = new V(0.03, -0.045, 0.115);
/** In the list of what there is to do, as soon as she has been asked */
export const CARD = () => ({ id: 'case', name: 'What happened to Tern 1', hint: 'Juno\u2019s sitting in the commons, on the floor next to the door to the shaft', cap: 20, got: 0 });
