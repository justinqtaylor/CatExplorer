import * as THREE from 'three';
import { clamp, damp } from '../../core/util.js';
import { befriend, shins } from '../../entities/rub.js';
import { Toy } from '../toy.js';
import { V, flat, piece, plain } from './isle/base.js';
import { Chat, Stay, live, person, portrait } from './reeftoys.js';
import { BENCH, CRATE, DECK, F, MAN, TANKS, TOWEL, maskGeo } from './town/divers.js';
import { cyl } from './town/whiterooms.js';

// Salt Cay Divers, see town/divers.js: the man on the bench who would like to take her along, tanks that ring, a mouthpiece that hisses, a mask to look through, and a towel in the sun.
// `level.divers` is there for whatever is to come of it, see the end of this file.

export const DIVERS_ACTIVITY = { id: 'divers', name: 'Salt Cay Divers', hint: 'The yellow shop beside the Coral Reef Bar & Grill', cap: 18, again: true };
const tmp = new V(), HALF = Math.PI / 2;
/** Points for the first time, and the words alone after that. */
const pay = (toy, key, n, label, at) => { const G = toy.game; if (G.noted(key)) { G.hud.pop(0, label, at); return; } G.note(key); toy.earn(n, label, at); G.audio.gain(n > 2 ? 4 : 1); };

const LOOK = { who: 'diver', tone: 'brown', old: 0.35, stout: 0.95, hair: { tint: [0.03, 0.024, 0.02], cut: 0.06, side: 0.02 }, beard: [0.05, 0.04, 0.034], hat: 'cap', hatColor: 0xc9982e, top: { color: '#2ba0a4', print: '' }, bottom: { color: '#25365e', print: '' }, cut: 0.42, size: 1.14 };
const PIC = portrait('dva', { sky: '<stop offset="0" stop-color="#e9e2ba"/><stop offset=".55" stop-color="#efe8c2"/><stop offset=".56" stop-color="#2a62a8"/><stop offset=".62" stop-color="#2a62a8"/><stop offset=".63" stop-color="#e2dab0"/><stop offset="1" stop-color="#d8d0a6"/>', skin: ['#9a6a4a', '#84573b', '#5f3b27'], hair: '#1c1512', shirt: '#2ba0a4', print: '#2ba0a4', hat: 'cap', band: '#c9982e', beard: '#241a15' });
const SAY = {
  hail: 'Hello there, cat, come and sit down.',
  first: ['A visitor, how nice! Most people only come for the tanks.', ['I have a boat, and I’d love to take you out for a dive. The reef is beautiful.', 'Meow'], 'But I’ve got nothing here that lets a cat breathe under water. I’d need that first.', 'So for now all I can offer you is this bench. Hold still, I’ll scratch your ears.'],
  bye: 'You know where I am, and the door is always open.',
  again: ['The sea is flat today. You can see the bottom from the boat.', 'I saw an eagle ray this morning. It was wider than this bench is long.', 'A turtle slept under a ledge the whole time I was down there.', 'There was a nurse shark on the sand today, fast asleep.', 'A whole cloud of blue tangs went by this morning. I just waited until they were through.', 'A barracuda followed me all the way back to the boat. They’re just curious.', 'An octopus took one of my gloves today. It wouldn’t give it back.', 'There\u2019s a little wind from the east today, and it keeps the flies away.', 'I watched two angelfish for half an hour. They always swim in pairs.', 'There’s sand in everything again.'],
};

/** The man on the bench. She sits beside him, he says what he has to say, a click at a time, and scratches her. */
class Diver extends Stay {
  exit = 'Hop down';
  constructor(level, S) {
    super(level, 'divers', S, MAN + 0.62, BENCH.z, BENCH.seat); this.spot = this.w(MAN + 0.62, BENCH.seat + 0.002, BENCH.z + 0.03); this.man = person(level, S, LOOK, MAN, BENCH.z - 0.05, 0.12, BENCH.seat); S.k.cylinder(MAN, BENCH.z, 0.19, BENCH.seat + 0.75, DECK, 'nocam'); this.chat = new Chat(this.game, 'The man from the dive shop', 112, PIC, this.man); this.pat = [new V(), new V()]; this.pet = 0; this.last = -1; this.left = []; befriend(this, shins(this.man.g, this.spot.y - BENCH.seat + DECK), { known: () => this.game.noted('divers') });
    this.cam = { yaw: S.at.yaw - 0.3, pitch: 0.12, dist: 2.25, look: this.w(MAN + 0.34, BENCH.seat + 0.3, BENCH.z + 0.1) }; this.marks = [{ pos: this.man.head, label: 'The man from the dive shop' }];
  }
  markers() { return this.marks; }
  target(p) { return this.rest > 0 || !p.grounded || p.model.held || flat(p.pos, this.spot) > 1.55 || Math.abs(p.pos.y - this.spot.y) > 1 ? null : { pos: this.man.head, label: this.game.noted('divers') ? 'Sit down beside him' : 'Sit down and say hello', range: 2.6, act: () => { const f = this.level.divers.ready; if (typeof f !== 'function' || f() === false) this.#own(); } }; }
  /** What he says by himself. */
  #own() {
    const G = this.game, rub = () => { this.pet = 2.7; return 2.8; }; if (!G.noted('divers')) { const [a, b, c, d] = SAY.first; this.say([a, b, c, () => { G.note('divers'); return 0; }, d, rub, () => { pay(this, 'div0', 4, 'A friend at the dive shop', this.man.head); this.cat.happy = 3; return 0.7; }, SAY.bye]); return; }
    // Every line once before one comes again, and never the same twice in a row
    if (!this.left.length) this.left = SAY.again.map((_, i) => i).filter((i) => i !== this.last).sort(() => Math.random() - 0.5); this.last = this.left.pop(); this.say([SAY.again[this.last], () => { if (!G.noted('div0')) pay(this, 'div0', 4, 'A friend at the dive shop', this.man.head); return rub(); }]);
  }
  /** Starts a talk: she hops up beside him, he says the lines (see Chat in reeftoys.js), and `then` is called when all of it has been said and she is free again. False if she is busy or more than 5 m away. */
  say(lines, then) { const p = this.cat; if (p.host ? p.host !== this : flat(p.pos, this.spot) > 5) return false; if (p.host !== this) { this.go(p, this.spot, this.R.at.yaw - 0.42, 'sit'); this.view = this.cam; } this.over = this.done = false; this.then = then; this.chat.start(lines, () => { this.over = this.done = true; }); return true; }
  control(dt, p, input, mv) {
    const there = this.settle(p, dt); p.gaze = this.man.head; if (!there) return true; p.happy = Math.max(p.happy, 1); p.model.purr = damp(p.model.purr || 0, this.pet > 0 ? 1 : 0, 3, dt); if (this.t > 0.7) { this.chat.update(dt); if (input.hit('act')) this.chat.click(); } return !(this.over || this.leaving(input, mv));
  }
  released(p) { super.released(p); this.chat.stop(); this.pet = 0; p.model.purr = 0; if (this.done) this.due = this.then; this.done = false; this.then = null; }
  update(dt) {
    this.rest -= dt; this.pet = Math.max(0, this.pet - dt); const p = this.cat, m = this.man, d = this.far, on = p.host === this, G = this.game; if (this.due && !on) { const f = this.due; this.due = null; f(); } /* not in released(): there the player is about to forget her host, also a new one */ this.chat.gone(dt, d); m.see = d < 8 ? tmp.copy(p.pos).setY(p.pos.y + 0.36) : null; m.mood = this.pet > 0 && on ? 'pet' : 'sit';
    if (m.mood === 'pet') { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); this.pat[0].set(p.pos.x + s * 0.13, p.pos.y + 0.41, p.pos.z + c * 0.13); this.pat[1].set(p.pos.x - s * 0.02, p.pos.y + 0.3, p.pos.z - c * 0.02); m.pat = this.pat; if (this.pet < 2 && !this.heart) { this.heart = true; G.particles.hearts(tmp.copy(p.pos).setY(p.pos.y + 0.6), 3); } } else { m.pat = null; this.heart = false; } live(m, dt, d);
    if (d < 5.5 && !this.hailed && !(this.level.quiet > 1.4) /* the name of the place first */ && G.state === 'play' && !p.host && !G.noted('divers') && !G.hud.open) { this.hailed = true; this.chat.call(SAY.hail); }
  }
}

/** A tap with the paw, and the tank rings. How it sounds depends on how much air is left in it. */
const NOTES = [523.3, 587.3, 659.3, 784, 880];
class Tanks extends Toy {
  constructor(level, S) { super(level, 'divers'); this.S = S; this.list = [...TANKS, CRATE.tank].map(([x, z, a], i) => ({ i, a, note: (i * 3 + (i > 14 ? 1 : 0)) % 5, pos: S.k.world(x, F + 0.5, z), foot: S.k.world(x, F, z), t: 9 })); this.heard = new Set(); this.o = new THREE.Object3D(); this.mark = [{ pos: S.k.world(-2.6, F + 0.75, 0.95), label: 'Air tanks' }]; }
  markers() { return this.mark; }
  target(p) {
    if (p.host || !p.grounded || !this.S.tanks) return null; const q = this.mark[0].pos; if (flat(p.pos, q) > 6 || Math.abs(p.pos.y - this.list[0].foot.y) > 0.3) return null; const x = p.pos.x + Math.sin(p.yaw) * 0.34, z = p.pos.z + Math.cos(p.yaw) * 0.34; let best = null, bd = 0.36; for (const t of this.list) { const d = Math.hypot(t.pos.x - x, t.pos.z - z); if (d < bd) { bd = d; best = t; } }
    return best && { pos: best.pos, label: 'Tap the tank', range: 1.2, act: () => this.#tap(p, best) };
  }
  #tap(p, t) {
    const G = this.game, f = NOTES[t.note]; p.swat(); this.level.later(0.11, () => { t.t = 0; for (const [m, g, l] of [[1, 0.075, 2.4], [2.74, 0.03, 1.3], [5.35, 0.014, 0.6], [0.5, 0.02, 1.6]]) G.audio.tone({ f: f * m, f1: f * m * 0.998, t: l, g, a: 0.002, wet: 0.8 }); G.audio.hiss({ f0: 2600, t: 0.025, g: 0.07 }); this.heard.add(t.note); tmp.copy(t.pos).setY(t.foot.y + 0.85); if (!G.noted('div1')) pay(this, 'div1', 2, 'It rings', tmp); else if (this.heard.size === NOTES.length && !G.noted('div2')) pay(this, 'div2', 3, 'Five different notes', tmp); else G.particles.sparkle(tmp, 3, [1.8, 2.1, 2.4], 0.25); });
  }
  update(dt) { const m = this.S.tanks; if (!m) return; for (const t of this.list) { if (t.t > 1.2) continue; t.t += dt; const k = t.t > 1.2 ? 0 : 0.016 * Math.exp(-3.6 * t.t), o = this.o; o.position.copy(t.foot); this.S.k.group.worldToLocal(o.position); o.position.y += 0.004; o.rotation.set(k * Math.sin(t.t * 61), t.a, k * Math.cos(t.t * 53)); o.updateMatrix(); m.setMatrixAt(t.i, o.matrix); m.instanceMatrix.needsUpdate = true; } }
}

/** The mouthpiece on the crate. Whoever presses the button in the middle lets the air out. */
class Mouthpiece extends Toy {
  constructor(level, S) {
    super(level, 'divers'); this.S = S; const g = (this.g = new THREE.Group()), black = plain(0x1b1c1f, 0.5), gray = plain(0x5f6468, 0.35, { metalness: 0.4 }), blue = plain(0x2a62a8, 0.45); piece(cyl(0.038, 0.034, 22, 0.034), black, g, 0, 0.017, 0); piece(cyl(0.029, 0.007, 22, 0.026), gray, g, 0, 0.037, 0); piece(cyl(0.013, 0.006, 16), blue, g, 0, 0.0425, 0); piece(new THREE.CapsuleGeometry(0.013, 0.05, 4, 10).rotateZ(HALF).scale(1, 0.8, 1), black, g, 0, 0.014, 0.036); piece(new THREE.CapsuleGeometry(0.012, 0.026, 4, 10).rotateX(HALF), black, g, -0.028, 0.017, -0.02);
    this.at = S.k.world(CRATE.x + 0.02, F + CRATE.h + 0.002, CRATE.z + 0.075); g.position.copy(this.at); g.rotation.y = S.at.yaw + 0.4; level.scene.add(g); this.top = this.at.clone().setY(this.at.y + 0.05); this.t = 9; this.mark = [{ pos: this.top, label: 'A mouthpiece' }]; level.fades.push({ m: g, x: this.at.x, z: this.at.z, r: 0, from: 0, to: 48 });
  }
  markers() { return this.mark; }
  target(p) { return p.host || !p.grounded || this.t < 1.3 || flat(p.pos, this.at) > 0.95 || Math.abs(p.pos.y - this.at.y) > 0.6 ? null : { pos: this.top, label: 'Press the button', range: 1.5, act: () => this.#press(p) }; }
  #press(p) {
    const G = this.game, A = G.audio; p.swat(); this.level.later(0.12, () => { this.t = 0; A.hiss({ f0: 4600, f1: 3300, q: 0.5, t: 1.0, g: 0.24, wet: 0.3 }); A.hiss({ f0: 1300, f1: 700, q: 0.7, t: 0.7, g: 0.1 }); G.particles.dust(this.top, 7, [0.85, 0.9, 0.95]); if (p.grounded && !p.host) { const a = Math.atan2(p.pos.x - this.at.x, p.pos.z - this.at.z); p.vel.set(Math.sin(a) * 1.7, 3.1, Math.cos(a) * 1.7); p.grounded = false; } this.level.later(0.55, () => pay(this, 'div3', 3, 'A lot of air in there', this.top)); });
  }
  update(dt) { if (this.t > 1.2) return; this.t += dt; const k = this.t > 1.1 ? 0 : (1 - this.t / 1.1) * 0.006, g = this.g; g.position.set(this.at.x + (Math.random() - 0.5) * k, this.at.y + Math.random() * k, this.at.z + (Math.random() - 0.5) * k); }
}

/** What one sees of the world with a mask on: two windows in black rubber, and everything a little blue. */
function rim() {
  const e = document.createElement('div'); e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'position:fixed;inset:0;opacity:0;transition:opacity .35s;pointer-events:none'; const eye = (s) => `M${s * 6} -27 C${s * 30} -40 ${s * 74} -40 ${s * 86} -24 C${s * 95} -8 ${s * 88} 26 ${s * 66} 36 C${s * 44} 44 ${s * 26} 34 ${s * 17} 14 C${s * 13} 4 ${s * 4} -6 ${s * 6} -27Z`;
  e.innerHTML = `<svg width="100%" height="100%" viewBox="-100 -56 200 112" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="dvg" x2="0" y2="1"><stop offset="0" stop-color="#bfe9f2" stop-opacity=".20"/><stop offset=".5" stop-color="#4fb0c4" stop-opacity=".12"/><stop offset="1" stop-color="#2a7f9c" stop-opacity=".20"/></linearGradient><radialGradient id="dvr"><stop offset=".55" stop-color="#2b3036"/><stop offset="1" stop-color="#0c0e11"/></radialGradient></defs><path fill="url(#dvg)" d="${eye(1)}${eye(-1)}"/><path fill="url(#dvr)" fill-rule="evenodd" d="M-140 -90H140V90H-140Z${eye(1)}${eye(-1)}"/><g fill="none" stroke-linejoin="round"><path stroke="#2a62a8" stroke-width="2.6" d="${eye(1)}${eye(-1)}"/><path stroke="#0a0c0f" stroke-width=".9" d="${eye(1)}${eye(-1)}"/></g><path fill="#fff" opacity=".07" d="M22 -35L40 -37L24 20L18 12ZM-66 -36L-52 -37L-72 30L-80 20Z"/></svg>`;
  const h = document.getElementById('hud'); h.parentNode.insertBefore(e, h); return e;
}
/** The mask that somebody left on the picnic table. */
class Mask extends Stay {
  exit = 'Take it off';
  constructor(level, S) {
    const T = S.tables[0], c = Math.cos(T.ry), s = Math.sin(T.ry), at = (u, v, y = 0) => new V(T.x + u * c + v * s, T.y + y, T.z - u * s + v * c); super(level, 'divers', S, T.u, T.v, T.y - S.at.y); this.spot = at(-0.25, 0.06, 0.002); this.lie = at(-0.56, -0.02, 0.045); this.dir = Math.atan2(-0.62, -0.78);
    const g = (this.g = new THREE.Group()), G = maskGeo(); piece(G.frame, plain(0x2a62a8, 0.42), g); for (const e of G.glass) piece(e, new THREE.MeshStandardMaterial({ color: 0xa9d3dc, roughness: 0.05, transparent: true, opacity: 0.35, envMap: level.env }), g); piece(G.skirt, plain(0x202327, 0.6, { side: THREE.DoubleSide }), g); const strap = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.084, 0, -0.01], [0.09, -0.015, -0.08], [0.03, -0.03, -0.15], [-0.05, -0.03, -0.14], [-0.09, -0.012, -0.07], [-0.084, 0, -0.01]].map((q) => new V(...q))), 30, 0.005, 6); piece(strap, plain(0x202327, 0.7), g); g.position.copy(this.lie); g.rotation.set(-1.15, this.dir + 2.4, 0, 'YXZ'); level.scene.add(g); level.fades.push({ m: g, x: T.x, z: T.z, r: 0, from: 0, to: 60 });
    this.marks = [{ pos: this.lie, label: 'A diving mask' }];
  }
  markers() { return this.marks; }
  target(p) { return this.rest > 0 || !p.grounded || p.model.held || flat(p.pos, this.lie) > 1.8 || Math.abs(p.pos.y - this.lie.y) > 1.1 ? null : { pos: this.lie, label: 'Look through the mask', range: 2.4, act: () => { this.go(p, this.spot, this.dir, 'sit'); this.paid = false; this.ended = false; this.view = { yaw: this.dir + Math.PI, pitch: 0.02, dist: 0.12, fov: 52, look: new V(this.spot.x + Math.sin(this.dir) * 0.16, this.spot.y + 0.5, this.spot.z + Math.cos(this.dir) * 0.16) }; } }; }
  control(dt, p, input, mv) {
    const there = this.settle(p, dt), r = this.game.rig, v = this.view, t = this.t; if (!there) return true; if (!this.rim && t > 0.45) { this.rim = rim(); requestAnimationFrame(() => { if (this.rim) this.rim.style.opacity = 1; }); this.g.children.forEach((m) => { m.visible = false; }); this.game.audio.rustle(0.08); }
    if (t > 1.5) { v.yaw = r.yaw; v.pitch = r.pitch = clamp(r.pitch, -0.5, 0.6); p.yaw = r.yaw + Math.PI; } if (t > 1.9 && !this.paid) { this.paid = true; pay(this, 'div4', 3, 'So that is how they see it', tmp.set(this.spot.x + Math.sin(p.yaw) * 2, this.spot.y + 0.7, this.spot.z + Math.cos(p.yaw) * 2)); } return !(this.leaving(input, mv) || (t > 1.2 && input.hit('act')));
  }
  released(p) { super.released(p); const e = this.rim; this.rim = null; if (e) { e.style.opacity = 0; setTimeout(() => e.remove(), 400); } this.g.children.forEach((m) => { m.visible = true; }); }
  update(dt) { this.rest -= dt; }
}

/** The towel at the other end of the bench. */
export class Nap extends Stay {
  exit = 'Get up';
  constructor(level, S) { super(level, 'divers', S, TOWEL, BENCH.z, BENCH.seat); this.spot = this.w(TOWEL + 0.06, BENCH.seat + 0.018, BENCH.z + 0.02); this.view = { yaw: S.at.yaw + 0.5, pitch: 0.2, dist: 2.2, look: this.w(TOWEL - 0.35, BENCH.seat + 0.25, BENCH.z + 0.05) }; this.marks = [{ pos: this.spot.clone().setY(this.spot.y + 0.1), label: 'A towel' }]; }
  markers() { return this.marks; }
  target(p) { return this.rest > 0 || !p.grounded || p.model.held || flat(p.pos, this.spot) > 1.1 || Math.abs(p.pos.y - this.spot.y) > 0.9 ? null : { pos: this.marks[0].pos, label: 'Lie down on the towel', range: 1.9, act: () => { this.go(p, this.spot, this.R.at.yaw - HALF - 0.08, 'loaf'); this.paid = false; } }; }
  control(dt, p, input, mv) { const there = this.settle(p, dt); if (!there) return true; const t = this.t; p.pose = t < 4 ? 'loaf' : 'sleep'; p.happy = Math.max(p.happy, 1); p.model.purr = damp(p.model.purr || 0, t > 1.4 ? 1 : 0, 2, dt); if (t > 2.8 && !this.paid) { this.paid = true; pay(this, 'div5', 3, 'Warm from the sun', tmp.copy(p.pos).setY(p.pos.y + 0.4)); } return !(this.leaving(input, mv) || (t > 1.2 && input.hit('act'))); }
  released(p) { super.released(p); p.model.purr = 0; }
  update(dt) { this.rest -= dt; }
}

/**
 * All of it. `level.divers`: { at: where the man sits, seat: where she sits beside him, say(lines, then): he talks to her, see Diver.say, ready: a function that is called instead of his own talk when she sits down with him; if it gives back false he says what he always says }
 */
export function diverToys(level, S) {
  const him = new Diver(level, S); level.divers = { at: S.k.world(MAN, BENCH.seat, BENCH.z), head: him.man.head, seat: him.spot, say: (lines, then) => him.say(lines, then), ready: undefined }; return [him, new Nap(level, S), new Tanks(level, S), new Mouthpiece(level, S), new Mask(level, S)];
}
