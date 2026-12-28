import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { Portal } from '../../world/portal.js';
import { DECK, P, TEST, deckAt, where } from './plan.js';
import { ARRIVAL } from './words.js';

// How she gets on board, and where the portal at the end is.
// The first time she comes out of a portal in the middle of the cargo hold. It closes behind her, and after a second and a half she goes where the player wants. The two who work there have heard it: they turn round, and what they say to each other is all the explanation there is, whatever the cat does in the meantime.

/** Where it stands, which way she walks out of it, and from where one looks at her: both people, the small boat and the way to the lift are in that picture */
const AT = new THREE.Vector3(4.33, DECK.hold.y, 6.4), WAY = 0.35, VIEW = -2.05 + Math.PI, SIZE = 1.9, PACE = 1.25;

export class Arrival {
  constructor(level) {
    this.level = level; this.game = level.game; const G = this.game, up = () => level.portal; this.t = -1; this.stands = true; this.wait = 0; this.n = 0; this.over = TEST === 'in';
    this.gate = new Portal(G, level.scene, { pos: AT, yaw: WAY, w: SIZE, h: SIZE, ice: true }); this.gate.beam.removeFromParent(); this.gate.light.removeFromParent();
    // Where to begin, for whoever has just come in, and at the end the way out
    const rests = () => level.drift.phase !== 'way', five = () => deckAt(level.cat.pos.y + 0.3).key === 'commons', past = () => deckAt(level.cat.pos.y + 0.3).key === 'bridge', inside = () => Math.hypot(level.cat.pos.x, level.cat.pos.z) < P.shaft.in, mark = () => { const there = inside() && (five() || level.drift.floating), k = level.lead(level.window, '').pos; return [there ? { x: 0, y: DECK.commons.y + 1, z: P.shaft.in, near: 1, label: 'The commons' } : { x: k.x, y: k.y, z: k.z, near: 1.5, label: inside() ? 'The lift' : 'This way to the lift' }]; };
    level.log.add({ watch: true, first: true, id: 'ship:up', title: 'Upstairs', from: 'The two people in the cargo hold', about: 'Two people work in the cargo hold. Most of the others are in the commons, three decks further up, and nobody there knows yet that there is a cat on board.', begun: () => G.noted('up'), done: () => G.noted('been_up'), next: () => (inside() ? (five() ? 'Go along the gallery and through the open hatch' : rests() ? 'The lift stands still while the engines rest. The commons are further up the shaft, on the deck with the 5' : past() ? 'Ride down to the commons' : 'Get into the lift and ride up') : past() ? 'Take the lift down to the commons' : 'Go through the open hatch with the sign "Lift \u00b7 Shaft" over it, and take the lift'), marks: mark });
    const high = () => where(level.cat.pos.x, level.cat.pos.y + 0.3, level.cat.pos.z, 0.2) === 'bridge'; level.log.add({ watch: true, id: 'ship:portal', title: 'The big window', from: 'The bridge', about: 'She has had everything a cat could want from a ship. The big window on the bridge is a portal now. It stays open, and there is no hurry.', begun: () => !!up()?.isOpen, done: () => G.noted('through'), next: () => (high() ? 'Jump onto the ledge with the orange cushions under the big window, and walk into the pane in the middle' : rests() ? 'The bridge is at the top of the shaft, on the deck with the 7' : `${inside() ? '' : 'Go through the open hatch to the lift. '}Ride up as far as it goes. The big window is on the bridge, right in front of you`) }); // it needs no mark of its own, because an open portal always has one
    // Nobody in the commons can keep a cat to themselves, and one person on board does not know yet. It is in the list from then on, but at first she only follows it if she wants to (see update)
    level.log.add({ watch: true, quiet: true, id: 'ship:bridge', title: 'The captain does not know yet', from: 'The people in the commons', about: 'The people in the commons know by now that there is a cat on board. The captain does not. She is on the bridge, all the way up, where the lift ends.', begun: () => G.noted('bridge'), done: () => G.noted('bridge') && G.noted('cr_captain'), next: () => (high() ? 'She sits in the chair in front of the big window' : rests() ? 'The bridge is at the top of the shaft, on the deck with the 7' : 'Take the lift up to the bridge'), marks: () => { const k = level.lead(new THREE.Vector3(0, DECK.bridge.y + 1.3, 6.75), 'The captain, on the bridge'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.8, label: k.label }]; } });
  }
  /** Out of the portal, a few steps by herself. Whoever is in a hurry may go sooner */
  control(dt, p, input, mv) {
    const t = this.t, s = Math.sin(WAY), c = Math.cos(WAY); p.pos.x += s * PACE * dt; p.pos.z += c * PACE * dt; p.yaw = WAY; p.pose = 'walk'; p.hostSpeed = PACE; if (t < 1.45 && !(t > 0.9 && mv.mag > 0.4)) return true; p.vel.set(s * PACE, 0, c * PACE); return false;
  }
  released(p) { p.hostSpeed = 0; }
  #begin(p) {
    const G = this.game, R = G.rig; this.t = 0; p.pos.copy(AT).addScaledVector(new THREE.Vector3(Math.sin(WAY), 0, Math.cos(WAY)), -0.1); p.yaw = WAY; p.sync(0); p.attach(this); R.snap(p); R.yaw = VIEW; this.gate.isOpen = this.gate.disc.visible = true; G.audio.portal(); this.wait = 4.4; this.level.crew.quiet = 12; /* nobody talks about a dog before there has been a word about the cat */ // first the name of the ship, which stands in the middle of the picture for four seconds
  }
  update(dt) {
    const { game: G, level } = this, p = level.cat; if (G.state === 'complete') { this.#through(dt, p); return; } if (G.state !== 'play') return; if (this.back) { this.back = false; if (level.drift.phase === 'drift' && !p.host) level.drift.paddler.begin(p); } const at = where(p.pos.x, p.pos.y + 0.3, p.pos.z);
    if (at === 'commons' && !G.noted('been_up')) G.note('been_up');
    // Later, once she has seen a good part of the commons and follows nothing else, the way to the captain is marked. Once, because she may not want it
    if (G.fulfillment >= 60 && G.noted('bridge') && !G.noted('led')) { if (G.noted('cr_captain')) G.note('led'); else if (!level.log.followed && !p.host && !G.hud.open) { G.note('led'); level.log.follow('ship:bridge'); } }
    if (this.over) return; if (this.t < 0) { if (G.noted('arrived') || G.fulfillment || G.noted('been_up')) { this.#end(); return; } this.#begin(p); }
    const t = (this.t += dt), D = this.gate; D.t += dt; D.amount = 1 - smooth(1.9, 3.6, t); D.mat.uniforms.uA.value = D.amount; if (t > 3.6) D.isOpen = D.disc.visible = false; else if (Math.random() < dt * 40 * D.amount) { const a = Math.random() * 6.3, r = (SIZE / 2) * D.amount; G.particles.emit({ x: AT.x + Math.cos(a) * r * Math.cos(WAY), y: D.center.y + Math.sin(a) * r, z: AT.z - Math.cos(a) * r * Math.sin(WAY), vx: Math.sin(WAY) * 0.4, vy: -0.2, vz: Math.cos(WAY) * 0.4, life: 1.1, size: 0.09, r: 0.7, gr: 1.2, b: 2.4, spin: 2 }); }
    this.#talk(dt, t, at);
  }
  /** They have heard something behind them. One after the other, and then it is over; if she has gone, they stop */
  #talk(dt, t, at) {
    const { crew } = this.level, { rack, bench } = crew, two = [rack, bench], G = this.game; if (t > 0.35 && !this.heard) { this.heard = true; for (const s of two) { Object.assign(s, { met: true, said: 1, owes: 0, awe: 1, gaze: 30, turns: 30 }); G.note('cr_' + s.who); } }
    if ((this.wait -= dt) > 0) return; const x = at !== 'shaft' && deckAt(this.level.cat.pos.y + 0.3).key === 'hold' && ARRIVAL[this.n]; if (x && (G.hud.open || this.level.drift.floating)) return; if (this.n > 1) G.note('up');
    if (!x) { this.#end(); for (const s of two) { s.turns = Math.min(s.turns, 3.5); s.gaze = Math.min(s.gaze, 5); } crew.quiet = 12; return; } this.n++; const [who, text] = x; this.wait = crew[who].say(text) + 1.7; crew.quiet = this.wait + 6;
  }
  /** Whoever goes away before that comes out of the portal once more the next time */
  #end() { this.over = true; this.game.note('arrived'); this.game.note('up'); }
  /** While the last page is on the screen: she stands in front of the window, so that whoever stays on board is on board */
  #through(dt, p) { const G = this.game; if (!G.noted('through')) { G.note('through'); this.left = 0.9; } if (this.left > 0 && (this.left -= dt) <= 0) { if (p.host) p.release(); p.pos.set(0, DECK.bridge.y, 10.35); p.yaw = 0; p.vel.set(0, 0, 0); p.grounded = true; p.sync(0); G.rig.snap(p); this.level.last.copy(p.pos); this.back = true; } }
}
