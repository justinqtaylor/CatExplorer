import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { Portal } from '../../world/portal.js';
import { DECK, P, TEST, deckAt, where } from './plan.js';
import { ARRIVAL } from './words.js';

// How she gets on board, and where the portal at the end is.
// The first time she comes out of a portal in the middle of the cargo hold. It closes behind her, and after a second and a half she goes where the player wants. The two who work there have heard it: they turn round, and what they say to each other is all the explanation there is, whatever the cat does in the meantime.

/** Where it stands, which way she walks out of it, and from where one looks at her: both people, the small boat and the way to the lift are in that picture */
const AT = new THREE.Vector3(4.33, DECK.hold.y, 6.4), WAY = 0.35, VIEW = -2.05 + Math.PI, SIZE = 1.9, PACE = 1.25;

/** Whom she has to know before the story goes on, and where they are */
const KNOWN = [['juno', ', next to the door to the shaft'], ['matti', ', at the low table in the commons'], ['captain', ', on the bridge']];

export class Arrival {
  constructor(level) {
    this.level = level; this.game = level.game; const G = this.game; this.t = -1; this.stands = true; this.wait = 0; this.n = 0; this.over = TEST === 'in';
    this.gate = new Portal(G, level.scene, { pos: AT, yaw: WAY, w: SIZE, h: SIZE, ice: true }); this.gate.beam.removeFromParent(); this.gate.light.removeFromParent();
    // Where to begin, for whoever has just come in
    const rests = () => level.drift.phase !== 'way', five = () => deckAt(level.cat.pos.y + 0.3).key === 'commons', past = () => deckAt(level.cat.pos.y + 0.3).key === 'bridge', inside = () => Math.hypot(level.cat.pos.x, level.cat.pos.z) < P.shaft.in, mark = () => { const there = inside() && (five() || level.drift.floating), k = level.lead(level.window, '').pos; return [there ? { x: 0, y: DECK.commons.y + 1, z: P.shaft.in, near: 1, label: 'The commons' } : { x: k.x, y: k.y, z: k.z, near: 1.5, label: inside() ? 'The lift' : 'This way to the lift' }]; };
    level.log.add({ watch: true, main: true, first: true, id: 'ship:up', title: 'Go up to the commons', from: 'The two people in the cargo hold', about: 'Two people are working in the cargo hold. Most of the others are in the commons, three decks up, and they don\u2019t know yet that there\u2019s a cat on board.', begun: () => G.noted('up'), done: () => G.noted('bridge') || G.noted('fare1') || G.noted('farewell'), next: () => (G.noted('been_up') && where(level.cat.pos.x, level.cat.pos.y + 0.3, level.cat.pos.z, 0.2) === 'commons' ? 'Go up to the people in the commons, they\u2019ll tell you more' : inside() ? (five() ? 'Go along the gallery and through the open hatch' : rests() ? 'The lift doesn\u2019t run while the engines rest. The commons are further up the shaft, on the deck marked 5' : past() ? 'Ride down to the commons' : 'Get into the lift and ride up') : past() ? 'Take the lift down to the commons' : 'Go through the open hatch with the sign "Lift \u00b7 Shaft" over it, and take the lift'), marks: mark });
    // Between two parts of the story there is a little time, until the girl calls. So that one knows that it goes on, also after coming back to the ship
    const has = (k) => G.noted(k); level.log.add({ main: true, first: true, id: 'ship:soon', title: 'Juno\u2019s notes', from: 'Juno', get about() { return has('how_done') && has('why_done') ? 'All three questions have an answer. Juno\u2019s reading through her notes once more, and then she\u2019ll give them to the captain.' : has('when_done') ? 'Juno knows when the pin was taken. Now she\u2019s thinking about the other two questions.' : has('case_three') ? 'Somebody took the pin out of Tern 1, and that\u2019s why she exploded. Juno wants to know when it was taken, where it is now, and why.' : 'Tern 1 is gone, but nobody has found her escape pod, and Matti\u2019s radio clicks now and then. Nobody knows yet what happened.'; }, begun: () => has('farewell') && !has('tab_call') && ((has('how_done') && has('why_done')) || (has('when_done') ? !has('two_call') : has('case_three') ? !has('when_call') : !has('case_call'))), done: () => false, next: () => (has('fare5') ? 'Juno\u2019s about to call you over the loudspeaker. Until then you can go wherever you like' : 'The captain\u2019s about to speak to everybody'), marks: () => [] });
    const high = () => where(level.cat.pos.x, level.cat.pos.y + 0.3, level.cat.pos.z, 0.2) === 'bridge';
    // The way to the farewell: three people have to know her first (farewell.js, `ready`). Whoever she has met is ticked off, and the way to the next one is marked
    const C = level.crew, get = (id) => level.log.get(id), who = () => { const T = KNOWN.filter(([k]) => !level.knows(k)).map((k) => k[0]); return high() && T.includes('captain') ? 'captain' : T[0]; }, id = { juno: 'ship:juno', matti: 'ship:matti', captain: 'ship:hold' };
    level.log.add({ watch: true, main: true, first: true, id: 'ship:bridge', title: 'Meet the crew', from: 'The people in the commons', about: 'There\u2019s a cat on board, and nobody knows what to do about it. Three people should get to know her: the girl with the book, the man who\u2019s building the little ship, and the captain, who hasn\u2019t even heard about her yet.', begun: () => G.noted('bridge'), done: () => KNOWN.every(([k]) => level.knows(k)) || G.noted('fare1') || G.noted('farewell'),
      count: () => [KNOWN.filter(([k]) => level.knows(k)).length, 3], list: () => KNOWN.map(([k, t]) => ({ text: `${C[k].name}${t}`, done: level.knows(k) })), next: () => { const k = who(); if (!k) return ''; if (k !== 'captain' || get(id[k]).begun()) return get(id[k]).next(); return high() ? 'Go up to the captain. She\u2019s in the chair in front of the big window' : rests() ? 'The bridge is at the top of the shaft, on the deck marked 7. The captain\u2019s up there' : 'Take the lift up to the bridge and introduce yourself to the captain'; },
      marks: () => { const k = who(); if (!k) return []; if (k !== 'captain' || get(id[k]).begun()) return get(id[k]).marks(); const m = level.lead(new THREE.Vector3(0, DECK.bridge.y + 1.3, 6.75), 'The captain, on the bridge'); return [{ x: m.pos.x, y: m.pos.y, z: m.pos.z, near: 1.8, label: m.label }]; } });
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
    const { game: G, level } = this, p = level.cat; if (G.state !== 'play') return; const at = where(p.pos.x, p.pos.y + 0.3, p.pos.z);
    if (at === 'commons' && !G.noted('been_up')) G.note('been_up');
    if (this.over) return; if (level.out?.home || level.out?.mode === 'home') { this.over = true; return; } if (this.t < 0) { if (G.noted('arrived') || G.fulfillment || G.noted('been_up')) { this.#end(); return; } this.#begin(p); }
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
}
