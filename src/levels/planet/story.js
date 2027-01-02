import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../core/util.js';
import { CAT_SCALE } from '../../entities/catModel.js';
import { Portal } from '../../world/portal.js';
import { medal } from '../ship/cameos.js';
import { Telling } from '../ship/talk.js';
import { Radio } from '../space/radio.js';
import { Toy } from '../toy.js';
import { lit } from './air.js';
import { R, apart, at } from './ball.js';
import { Hush } from './hush.js';
import { Matti } from './matti.js';
import { GLSL_SKIN, skin } from './skin.js';

// The end of the story of Level 5 (MYSTERY.md, part 6): the unfinished map, the pencil on the stone where it ends, the name, and the portal, which opens on that stone and nowhere else.
// The nine places are the ones in things.places. Whoever drew them did it from far away, through a pane of glass, and put a question mark at each. Juno has the map in front of her and crosses the question marks out.

const V = THREE.Vector3, v = new V(), w = new V();
/** What he wrote next to each place, and what Juno says when it is crossed out */
const GUESS = {
  arch: ['A bridge', 'He wrote \u201ca bridge?\u201d But nobody built that, it\u2019s just rock with a hole in it.'],
  peak: ['The highest place', 'He wrote \u201cthe highest place?\u201d and underlined it twice, and he was right.'],
  stones: ['Seven of something', 'He counted seven of something, but he couldn\u2019t tell what they were. They\u2019re stones, and there really are seven!'],
  lake: ['A shadow', 'He thought this was a shadow, but it\u2019s water!'],
  trees: ['Trees', 'He wrote \u201ctrees?\u201d Are they trees?'],
  steps: ['Stairs', 'He wrote \u201cstairs?\u201d and rubbed it out again, but you can still read it. He was right.'],
  balance: ['One rock or two', 'He couldn\u2019t tell if that\u2019s one rock or two. It\u2019s two, and one\u2019s lying on top of the other!'],
  round: ['Something asleep', 'He wrote \u201casleep?\u201d They\u2019re only round stones, but I\u2019d have thought so too.'],
  needle: ['Something very thin', 'He only ever saw its shadow. He used that to work out how tall it must be.'],
};
/** What the card says about the two things that have no card of their own, and what it says once she's on an animal */
const MORE = { ride: 'Ride one of the large animals, and keep straight ahead', places: 'Go and see the other places on his map' }, RIDING = 'Keep straight ahead, until you\u2019re back where you got on';
/** Straight ahead one stays dry only near the line on which the shuttle, the lake and the stones lie. So the card leads to an animal that isn't farther from it than this */
const STRIP = 50;
/** So many of the nine have to be crossed out before the last card says where the map ends */
const ENOUGH = 5;
const SAID = {
  on: [['Captain Okoro', 'There you are, we can hear you again.'], ['Juno', 'Matti\u2019s radio is clicking all the time now, and it\u2019s louder than before! I think it\u2019s coming from the highest point.'], ['Juno', 'I\u2019ve got Matti\u2019s map here, too. There are nine places on it, and a question mark next to every one.'], ['Juno', 'You don\u2019t have to say anything, because I can see where you are. When you get to one of them, I\u2019ll cross out the question mark.']],
  home: [['Captain Okoro', 'There you are, we can hear you again.'], ['Matti', 'I\u2019ve got my map in front of me. You don\u2019t have to say anything, I can see where you are.']],
  enough: [['Juno', 'That\u2019s five. He drew a thin line from each of them, and they all meet at the highest point.'], ['Noor', 'When he\u2019s finished a map he always puts his pencil down on it, right where it ends.']],
  have: [['Juno', 'You\u2019ve still got his pencil!']],
  lost: [['Juno', 'But his pencil isn\u2019t here. It\u2019s still out there, over the roof of the bridge.'], ['Captain Okoro', 'You can come and get it, that stone isn\u2019t going anywhere.']],
  name: [['Matti', 'So that\u2019s the end of my map, and now this world needs a name of its own.'], ['Matti', 'I can\u2019t write Matti\u2019s World on my own map.'], ['Juno', 'You wrote something down, next to the nebula that looks like a cat. It\u2019s very small.'], ['Matti', 'I know, so read it out.'], ['Juno', 'It says: Ask the cat.']],
  last: [['Matti', 'Write that down.']], light: [['Matti', 'That\u2019s the light I saw when I flew past! I wanted to tell all of you about it.']],
  back: [['Juno', 'You can come back, you know, because the door doesn\u2019t close.']],
  ask: [['Juno', 'Do you think somebody\u2019s waiting for you on the other side?']],
  ride: [['Ines', 'Matti said he could walk around it before breakfast. He was right!']],
  two: [['Dario', 'Noor wants to know if there\u2019s room for two chairs down there.'], ['Noor', 'That was him, and he wants to know.']],
};
const VOICE = { 'Captain Okoro': 172, Juno: 262, Matti: 132 }, HORN = medal('#4a5560', '<path d="M34 50h10l14-12v36L44 62H34z" fill="#efe6d0"/><path d="M65 46c4 5 4 15 0 20M72 40c7 9 7 23 0 32" stroke="#efe6d0" stroke-width="4" fill="none" stroke-linecap="round"/>');
/** On the stone, from its middle: +z is the side from which one comes up. Where the pencil lies, and how near she has to be to have a part in the talk */
const REST = [0.36, 0.46], NEAR = 5.5, ID = 'planet:map', STAY = [0, 0, 2.5];
/** How far in front of her the thing in her mouth touches the ground when she bends down, how thick the pencil is, and how she bends down: her front goes low on bent legs, her back stays up, and her nose goes to the ground. The order of the numbers is the one of the poses in catModel.js */
const REACH = 0.385, THICK = 0.0072, BEND = [0.207, -0.03, 0.31, -0.06, 0, 1.01, -0.80, 0.25, 0.12, 0.02, 0.165, 0, 0.02, -0.185, 0], UP = new V(0, 1, 0);
/** The hollows: how many, how far they reach, how long, wide and deep each of them is */
const WORN = 8, FROM = 1.30, LONG = 0.125, WIDE = 0.105, DEEP = 0.44;

export class Story extends Toy {
  constructor(level, make) {
    super(level, 'places'); const G = this.game, T = level.things, L = level; this.radio = new Radio(level); this.tell = new Telling(level); this.hush = new Hush(level); this.places = T.places.filter((p) => GUESS[p.id]); this.peak = T.places.find((p) => p.id === 'peak').d; this.t = this.rest = this.still = 0; this.heard = G.noted('map_heard'); this.end = G.noted('map_name') && !G.noted('map_paid') ? { t: 9, step: 1 } : null; /* the page was closed right after she had answered */
    // Everything that belongs to the stone hangs in a group of its own, in which y is up and the ground is flat, as world/portal.js expects it
    const up = this.peak, z = at(345, 0).addScaledVector(up, -at(345, 0).dot(up)).normalize(), x = new V().crossVectors(up, z); this.ahead = z; L.frame.put(up); const high = (a, b) => L.physics.ground(L.frame.here(v.copy(up).multiplyScalar(R).addScaledVector(x, a).addScaledVector(z, b), v).x, v.z, 1e4).y; const g = (this.group = new THREE.Group()), y0 = high(0, 0); this.mid = up.clone().multiplyScalar(R + y0); g.matrix.makeBasis(x, up, z).setPosition(this.mid); g.matrixAutoUpdate = false; g.name = 'stone'; this.top = (a, b) => high(a, b) - y0; g.add(this.#worn(up, x, z));
    this.pencil = make('pencil'); this.pencil.traverse((o) => { o.castShadow = o.isMesh; }); this.#shape(); this.#lay(); this.pencil.visible = this.down; g.add(this.pencil); this.horn = HORN; this.matti = new Matti(level, this, make, this.top); this.top = null;
    const P = (this.portal = new Portal(G, g, { pos: new V(0, 0.02, 0), yaw: 0, w: 2.3, h: 2.8, ice: true })); P.beam.position.y -= 0.55; P.beam.scale.set(0.7, 1, 0.7); /* the stone is a little round, and it stays on it */ P.light.removeFromParent(); /* one lamp more, and every shader would have to be translated again */ this.gate = P.pos.clone(); Object.defineProperty(P, 'elsewhere', { get: () => (this.open ? '' : this.n < ENOUGH ? 'The portal waits until his map is finished' : 'The portal waits at the highest point, until his map is finished') }); L.portal = P; L.globe.add(g);
    L.log.add({ id: ID, get title() { return G.noted('map_name') ? 'The finished map' : 'An unfinished map'; }, from: 'Matti', act: 'places', main: true, first: true, about: 'Matti drew nine places from far away, through the glass, and put a question mark next to each of them. Juno has the map in front of her. She crosses them out, one after the other.', begun: () => G.noted('map_on'), done: () => this.open && L.portal.isOpen, count: () => (this.open ? [Math.floor(G.fulfillment), G.goal] : this.n >= ENOUGH ? null : [this.n, ENOUGH]), next: () => this.#next(), marks: () => this.#marks() });
  }
  get n() { return this.places.reduce((n, p) => n + (this.been(p) ? 1 : 0), 0); }
  been(p) { return this.game.noted('map_' + p.id); }
  get has() { return this.game.noted('o_pencil'); }
  get down() { return this.game.noted('map_pencil'); }
  /** The map is finished, and the last sentence has been said */
  get open() { return this.game.noted('map_name') && !this.end; }
  /** From the moment she bends down until the last sentence has been said, nothing else is shown or heard. If she walks away in between, it is over at once */
  get grave() { const p = this.cat; return p.host === this || !!this.end || (this.down && !p.host && this.near && !this.game.noted('map_name')); }
  /** Under the mountain she isn't at the top of it. */
  get near() { return !this.level.cavern.k && apart(this.level.top, this.peak) < NEAR; }
/** How the stone is shaped where the pencil lies: how high, how steep and how round */
  #shape() { const [a, b] = REST, q = 0.09, t = this.top, h = t(a, b), l = t(a - q, b), r = t(a + q, b), f = t(a, b + q), n = t(a, b - q); this.laid = new V(a, h, b); this.bed = { x: (r - l) / (2 * q), z: (f - n) / (2 * q), xx: (l + r - 2 * h) / (2 * q * q), zz: (f + n - 2 * h) / (2 * q * q), xz: (t(a + q, b + q) + t(a - q, b - q) - t(a + q, b - q) - t(a - q, b + q)) / (4 * q * q) }; }
  /** It lies along (x, z), as steep as the stone there, and touches it: neither in the air nor in the stone */
  #lie(x, z) { const B = this.bed, up = B.x * x + B.z * z, round = B.xx * x * x + B.zz * z * z + B.xz * x * z; return { pos: this.laid.clone().setY(this.laid.y + THICK * Math.hypot(1, up) + Math.max(0, round) * 0.0087), turn: new THREE.Quaternion().setFromUnitVectors(UP, v.set(x, up, z).normalize()) }; }
  #lay(L = this.#lie(-0.814, 0.581)) { this.pencil.position.copy(L.pos); this.pencil.quaternion.copy(L.turn); this.pencil.scale.setScalar(1); }

  // ---- The card in the log, and the marks ----
  #next() {
    const G = this.game; if (this.open) return this.#more(); if (G.noted('map_name')) return 'Stay by the stone for a moment'; if (this.down) return this.heard ? 'It needs a name, so go to the flat stone and answer' : 'Go to the flat stone and listen to the radio';
    if (this.n < ENOUGH) { const p = this.#closest(); return `The nearest one is marked \u201c${GUESS[p.id][0].toLowerCase()}?\u201d`; }
    if (!this.has && this.#onTheWay) return 'Matti\u2019s map ends on the flat stone at the highest point, and his pencil belongs there. It\u2019s still drifting beside the ship. There\u2019s more of his map on the way back to Tern 2'; return this.has ? (this.matti.known ? 'Put his pencil down on the flat stone at the highest point' : 'Go up to the flat stone at the highest point. That\u2019s where the clicks are coming from, too') : 'Matti\u2019s map ends on the flat stone at the highest point, and his pencil belongs there. It\u2019s still drifting beside the ship, over the roof of the bridge, near the masts. It\u2019s white, with a brass ring and a small red eraser, and it glows a little';
  }
  /** The map is finished, but the meter isn't full: what else there is to do */
  #more() { this.#look(); const k = this.left, all = 'The portal opens on the flat stone as soon as the meter is full'; return !k ? all : `${!k.id ? 'There\u2019s more to do on the ship. Climb into Tern 2 and fly up' : k.quest ? k.quest.next() : k.id === 'ride' && this.level.herd.rider ? RIDING : MORE[k.id]}. ${all}`; }
  /** The nearest thing she hasn't done yet, and it stays that one until it's done: a card that changes on the way helps nobody. After that, something can be done again if that is enough to fill the meter. If not, there's still the ship */
  #look() {
    const L = this.level, G = this.game, need = G.goal - G.fulfillment; if (!this.open || need <= 0) { this.left = null; return; } const all = L.activities.filter((a) => a.got < a.cap).map((a) => ({ id: a.id, a, quest: L.log.list.find((q) => q.act === a.id && q.id !== ID) })), fresh = all.filter(({ a, quest }) => (quest ? !quest.done() : a.id !== 'ride' || !G.noted('map_lap'))), list = fresh.length ? fresh : all.reduce((n, { a }) => n + (a.cap - a.got) * L.worth, 0) >= need ? all : []; if (this.left?.id && list.some((k) => k.id === this.left.id)) return;
    const far = (k) => this.#where(k.id)?.pos.distanceTo(this.cat.pos) ?? 1e4; this.left = list.sort((a, b) => far(a) - far(b))[0] || {};
  }
  /** The nearest mark of this activity. On an animal it's the place where she got on, but only from the far side on: before that she'd turn around */
  #where(id) {
    const p = this.cat.pos, L = this.level, H = L.herd; let best = null, bd = 1e9; if (id === 'ride' && H.rider) return H.far ? { pos: L.compass.place(H.begin, 1.6, 'lap', new V()), label: 'Where you got on' } : null;
    for (const m of (id === 'ride' ? H.list.filter((a) => !a.mother && Math.abs(Math.asin(H.spot(a, 0).normalize().x)) * R < STRIP).map((a) => L.lead(H.spot(a, 1.7), 'An animal to ride', a)) : L.toys.find((t) => t.id === id)?.markers()) || []) { const d = m.pos.distanceTo(p); if (d < bd) { bd = d; best = m; } } return best;
  }
  #closest() { const L = this.level.top; return this.places.filter((p) => !this.been(p)).sort((a, b) => apart(a.d, L) - apart(b.d, L))[0]; }
  /** From the far side both ways back to the shuttle are equally long, and one of them is empty. So the mark leads past what is still open on his map, as long as every place brings her nearer to the shuttle */
  get #onTheWay() { const L = this.level, T = L.landing.top, far = apart(L.top, T) + 15; return this.places.filter((p) => !this.been(p) && p.id !== 'peak' && apart(p.d, T) < far).sort((a, b) => apart(a.d, L.top) - apart(b.d, L.top))[0]; }
  #tern() { return { pos: this.level.compass.at(this.level.landing.top, 'tern', new V()), label: 'Tern 2' }; }
  #stone(label) { return { pos: this.level.compass.place(this.peak, 1.6, 'stone', new V()), label }; }
  #marks() { const k = this.open && this.left, on = k?.id && this.#where(k.id); if (k?.id && !on) return []; const m = on || (k ? this.#tern() : this.open || this.down || (this.n >= ENOUGH && this.has) ? this.#stone('The flat stone') : this.n >= ENOUGH ? (this.#onTheWay ? this.#mark(this.#onTheWay) : this.#tern()) : this.#mark(this.#closest())); return [{ x: m.pos.x, y: m.pos.y, z: m.pos.z, near: 7, label: m.label }]; }
  #mark(p) { return { pos: this.level.compass.place(p.d, p.high, p.id, new V()), label: this.been(p) ? p.name : GUESS[p.id][0] + '?' }; }
  markers() { const left = this.places.filter((p) => !this.been(p)), end = this.n >= ENOUGH && !this.open ? [this.#stone('The flat stone')] : []; return [...(left.length ? left : this.places).filter((p) => !end.length || p.id !== 'peak').map((p) => this.#mark(p)), ...end]; }

  /** She is there: a stroke with a pencil, far away, and one sentence */
  #cross(p) {
    const G = this.game, A = G.audio, had = this.n; G.note('map_' + p.id); [0, 0.16].forEach((delay) => A.hiss({ f0: 3400, f1: 2300, t: 0.13, g: 0.035, q: 1.6, delay })); this.earn(3, p.name, this.cat.pos); this.radio.say(0.5, ['Juno', GUESS[p.id][1]]);
    if (had < ENOUGH && this.n === ENOUGH) { this.radio.say(1.2, ...SAID.enough, ...(this.has ? SAID.have : SAID.lost)); this.level.log.moved(ID); }
  }

  // ---- The stone ----
  target(p) {
    if (this.tell.on) return p.host ? null : { pos: p.pos, label: null, range: 9, weight: -9, act: () => this.tell.click() }; if (p.host || this.end || this.open || this.rest > 0 || !p.grounded) return null; const at3 = this.level.frame.here(v.copy(this.laid).applyMatrix4(this.group.matrix), new V()), d = Math.hypot(at3.x - p.pos.x, at3.z - p.pos.z);
    if (!this.down) return this.n >= ENOUGH && this.has && this.matti.known && d < 1.5 ? { pos: at3, label: 'Put his pencil down', range: 1.6, weight: -0.5, act: () => this.put(p) } : null;
    if (this.heard) return this.near ? { pos: at3, label: 'Answer', range: NEAR, weight: -2, act: () => this.answer() } : null; return d < 1.5 ? { pos: at3, label: 'Sit down by the pencil', range: 1.6, act: () => this.#talk() } : null;
  }
/** She has it crosswise in her mouth, walks the last step, bends down, and lets go of it just above the stone */
  put(p) {
    const I = this.pencil; this.k = this.late = 0; this.let = this.fall = null; this.stands = true; p.model.carry(I); I.visible = true; I.scale.setScalar(1 / CAT_SCALE); I.position.set(0, -0.0135, 0.104); I.rotation.set(0, 0, Math.PI / 2 + 0.05); const b = this.#here(this.laid, v), x = b.x - p.pos.x, z = b.z - p.pos.z; this.turn = Math.hypot(x, z) > 0.12 ? Math.atan2(x, z) : p.yaw; p.attach(this);
  }
  /** From the stone into her world */
  #here(a, out) { return this.level.frame.here(out.copy(a).applyMatrix4(this.group.matrix), out); }
  control(dt, p) {
    const b = this.#here(this.laid, (this.gazes ||= new V())), M = p.model, off = Math.atan2(Math.sin(this.turn - p.yaw), Math.cos(this.turn - p.yaw)); p.gaze = b; p.vel.set(0, 0, 0); p.yaw += off * (1 - Math.exp(-9 * dt)); let far = 0;
    if (!this.k) { const x = b.x - Math.sin(this.turn) * REACH - p.pos.x, z = b.z - Math.cos(this.turn) * REACH - p.pos.z; far = Math.hypot(x, z); const step = Math.min(far, clamp(far * 5, 0.25, 0.9) * dt); if (far > 1e-4) { p.pos.x += (x / far) * step; p.pos.z += (z / far) * step; } p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.35).y; p.speed = p.hostSpeed = far > 0.03 ? clamp(far * 5, 0.25, 0.9) : 0; p.pose = far > 0.03 ? 'walk' : 'stand'; this.late += dt; if ((far > 0.006 || Math.abs(off) > 0.05) && this.late < 3) return true; this.from = M.p.slice(); }
    const t = (this.k += dt), k = smooth(0, 0.55, t) * (1 - smooth(1.0, 1.55, t)); p.speed = p.hostSpeed = 0; p.pose = 'stand'; M.look.yaw *= 1 - k; /* she looks straight at it */ const e = Math.exp(11 * dt); /* the model is always on its way to a pose, 11 is how fast */ for (let i = 0; i < M.p.length; i++) M.p[i] = this.from[i] + (lerp(this.from[i], BEND[i], k) - this.from[i]) * e;
    if (t > 0.68 && !this.let) this.#drop(p); if (this.fall) this.#fall(dt); return t < 1.6;
  }
  #drop(p) {
    const F = this.level.frame, m = this.group.matrix.elements, I = this.pencil, a = F.ballWay(-Math.cos(p.yaw), 0, Math.sin(p.yaw), w), x = a.x * m[0] + a.y * m[1] + a.z * m[2], z = a.x * m[8] + a.y * m[9] + a.z * m[10], l = Math.hypot(x, z); this.let = true; p.model.bones.head.updateWorldMatrix(true, false); I.updateWorldMatrix(false, false); this.group.attach(I); p.model.carry(null); this.fall = { t: 0, pos: I.position.clone(), turn: I.quaternion.clone(), to: this.#lie(x / l, z / l) };
    this.game.note('map_pencil'); this.rest = 2.6; this.starts = true; this.earn(10, 'His pencil, where the map ends', this.cat.pos);
  }
  #fall(dt) { const f = this.fall, I = this.pencil, k = Math.min(1, (f.t += dt) / 0.1); I.position.lerpVectors(f.pos, f.to.pos, k * k); I.quaternion.slerpQuaternions(f.turn, f.to.turn, k); if (k < 1) return; this.#lay(f.to); this.fall = null; this.game.audio.tick(1); this.game.audio.hiss({ f0: 1500, f1: 900, t: 0.05, g: 0.05 }); }
  released(p) { p.gaze = null; this.stands = false; if (this.fall) { this.#lay(this.fall.to); this.fall = null; } if (!this.let) { p.model.carry(null); this.group.add(this.pencil); this.#lay(); this.pencil.visible = false; } }

  // ---- The name ----
  #talk() { const L = SAID.name; this.radio.list.length = 0; this.tell.begin(L.map((l) => l[1]), { who: () => L[this.tell.on.i - 1][0], heard: () => { const who = L[this.tell.on.i - 1][0]; this.tell.on.voice = VOICE[who]; this.matti.lips = who === 'Matti'; }, face: () => (this.matti.f && L[this.tell.on.i - 1]?.[0] === 'Matti' ? this.matti.face : HORN), end: () => { this.heard = true; this.game.note('map_heard'); this.rest = 1.6; /* nobody says anything */ } }); }
  /** She is asked, and she says it. A moment, and then the last sentence */
  answer(quiet) { const G = this.game; G.note('map_name'); this.end = { t: 0, step: 0 }; if (!quiet) G.audio.meow(); this.cat.happy = 3; }
  #ends(dt) {
    const e = this.end, G = this.game; if (!e || G.state !== 'play') return; e.t += dt; if (!e.step && e.t > 2.1) { e.step = 1; this.matti.says(SAID.last[0][1]); } if (e.step !== 1 || e.t < 3 || this.radio.busy) return; if ((e.wait = (e.wait || 0) + dt) < 1.2) return;
    this.end = null; G.note('map_paid'); this.earn(15, 'It has a name', this.cat.pos); G.remember(); if (G.fulfillment >= G.goal) { if (!this.portal.isOpen) G.pending = 1.4; } else G.hud.hint('His map is finished. The portal opens on the flat stone as soon as the meter is full', 7);
  }

  // ---- The portal ----
  opens() { const L = this.level; this.portal.open(); this.since = 0; L.log.ended(ID); }
  /** Is she through? The portal thinks in her own world, so it gets told where it is there. `center` is only for the mark and for the view: around the curve, if it is far away */
  #gate(dt) {
    const P = this.portal, F = this.level.frame, G = this.game; if (!P.isOpen) return false; F.here(v.copy(this.gate).applyMatrix4(this.group.matrix), P.pos); F.hereWay(this.ahead, w); const l = Math.hypot(w.x, w.z) || 1; P.nx = w.x / l; P.nz = w.z / l; const far = apart(this.level.top, this.peak); if (G.state === 'cutscene' || (far < 24 && !this.level.cavern.in)) P.center.copy(P.pos).setY(P.pos.y + 1.4); else this.level.compass.at(w.copy(this.peak).multiplyScalar(this.mid.length() + 1.4), 'portal', P.center); const through = P.update(dt, this.cat); return through && far < 6 && !this.level.cavern.k; /* not from below, inside the mountain */
  }
  /** She has gone through, and the card was closed with "Stay here": she is back in front of the stone. The portal stands beside her, so the view is free, and straight ahead is not into it again */
  #stays() { const L = this.level, p = this.cat, M = this.group.matrix; if (p.host) p.release(); L.frame.here(v.set(...STAY).applyMatrix4(M), v); p.pos.set(v.x, L.physics.ground(v.x, v.z, 1e4).y, v.z); p.vel.set(0, 0, 0); L.frame.hereWay(w.setFromMatrixColumn(M, 0), w); p.yaw = Math.atan2(w.x, w.z); p.sync(0); this.game.rig.snap(p); }
  /** Two things that are only said when nothing else is going on */
  #quiet(dt) {
    const G = this.game, busy = this.radio.busy || this.tell.on || G.hud.open || this.end || G.state !== 'play'; this.still = busy ? 0 : this.still + dt; if (!this.portal.isOpen || busy) return; this.since += dt;
    if (!this.told && this.still > 1 && !this.level.cavern.k && apart(this.level.top, this.peak) < 11) { this.told = true; if (!G.noted('map_back')) { G.note('map_back'); if (this.matti.known) this.matti.says(SAID.light[0][1]); this.radio.say(...SAID.back); } } else if (this.since > 40 && this.still > 14 && !this.cat.host && !G.noted('map_ask')) { G.note('map_ask'); this.radio.say(...SAID.ask); }
  }

  /** After the love story of the two in the cargo hold (ship/love.js), once, and away from the stone. The radio does not know his voice yet */
  #chairs() { const G = this.game, A = G.audio; if (this.still < 9 || this.cat.host || this.near || this.level.cavern?.k || this.grave || !G.noted('lv7') || !G.noted('map_on') || G.noted('map_two') || this.level.landing.mode !== 'still') return; G.note('map_two'); this.still = 0; this.radio.say(() => { A.hiss({ f0: 2400, f1: 1500, t: 0.12, g: 0.03, q: 1.4 }); A.murmur(SAID.two[0][1], 110, true); }, ...SAID.two); }

  update(dt) {
    const L = this.level, G = this.game, p = this.cat, T = this.tell; if (G.state === 'complete') this.went = true; else if (this.went) { this.went = false; this.#stays(); } if (G.state === 'play' && L.landing.mode === 'still' && !G.noted('map_on')) { G.note('map_on'); L.log.began(ID); if (!this.matti.known) { L.log.began('planet:matti'); L.log.follow('planet:matti'); } this.radio.say(1.5, ...(this.matti.f ? SAID.on : SAID.home)); } if (this.due && G.state === 'play' && L.landing.mode === 'still' && this.open && !this.portal.isOpen) { this.due = false; G.pending = 2.5; }
    if (T.on && (!this.near || p.host)) T.stop(); T.update(dt); { const wide = !!(T.on || this.matti.tell.on); if (wide !== this.wide) document.getElementById('hud').classList.toggle('radio', !(this.wide = wide)); } /* what one clicks through has a box as wide as on the ship */ if (!T.on && !G.hud.open) this.radio.update(dt); this.rest = Math.max(0, this.rest - dt); if (this.starts && this.rest <= 0.2 && !p.host) { this.starts = false; if (this.near) this.#talk(); }
    if (this.down && this.heard && !this.end && !G.noted('map_name') && this.near && this.rest <= 0 && !p.host && G.input.hit('meow')) this.answer(true); // it does not matter how she says it
    this.#ends(dt); this.hush.update(dt, G.state === 'play' && this.grave); if (G.pending > 0 && (this.radio.busy || T.on || this.end || L.landing.mode !== 'still')) G.pending = Math.max(G.pending, 1); this.#quiet(dt); this.#chairs(); this.through = this.#gate(dt);
    const lap = L.herd.last; if (lap && lap !== this.lap) { this.lap = lap; if (!G.noted('map_lap')) { G.note('map_lap'); this.radio.say(1.2, ...SAID.ride); } }
    if ((this.t -= dt) > 0) return; this.t = 0.3; if (L.landing.mode === 'still' && !p.host?.isLanding && !L.cavern.k) for (const q of this.places) if (!this.been(q) && apart(q.d, L.top) < 13) this.#cross(q);
    if (this.near && this.n >= ENOUGH && !this.has && !this.missed) { this.missed = true; G.hud.hint('Matti\u2019s pencil belongs here. It\u2019s still drifting beside the ship, over the roof of the bridge', 7); } else if (!this.near) this.missed = false;
  }

  // ---- The hollows ----
  /** A row of shallow hollows from the edge of the stone to its middle, a little larger than her paw and worn so smooth that no moss grows in them. Nobody ever says a word about them. The sun stands almost straight above, so there is no shadow in them: one sees that they are deep because their walls are darker than the dust at the bottom, and because the near wall hides behind the rim */
  #worn(up, x3, z3) {
    const pos = [], nor = [], uv = [], ix = [], n = 5, D = DEEP.toFixed(2); for (let k = 0; k < WORN; k++) { const z = FROM + (0.10 - FROM) * (k / (WORN - 1)) + 0.012 * Math.sin(k * 2.7), x = (k % 2 ? 0.055 : -0.055) * (k === WORN - 1 ? 0.2 : 1) + 0.010 * Math.sin(k * 4.1), e = pos.length / 3, s = 1 + 0.10 * Math.sin(k * 1.9 + 1); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = x + (i / n - 0.5) * WIDE * s, b = z + (j / n - 0.5) * LONG * s, h = this.top(a, b), q = 0.03; v.set(this.top(a - q, b) - this.top(a + q, b), 2 * q, this.top(a, b - q) - this.top(a, b + q)).normalize(); pos.push(a, h + 0.0015, b); nor.push(v.x, v.y, v.z); uv.push(i / n, j / n); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = e + j * (n + 1) + i; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, lit(new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'worn', { uniforms: { ...skin, uSet: { value: new THREE.Matrix3().set(x3.x, x3.y, x3.z, up.x, up.y, up.z, z3.x, z3.y, z3.z) } }, vertHead: 'varying vec2 vW;', vert: 'vW = uv*2. - 1.;', head: `varying vec2 vW; uniform mat3 uSet; float wR; vec3 wG; ${GLSL_SKIN}`,
      /* a bowl, ${DEEP} times as deep as it is wide from the middle to the rim. `on` is where one looks through its rim, `into` where the view meets its wall */
      color: /* glsl */`{ vec2 on = vW*1.18 + (texture2D(uNoise, vP.xz*1.7).rg - .5)*.34; vec3 see = uSet*(vB - uEye); vec2 h = see.xz/max(-see.y, .12*length(see)); float rim = length(on), C = ${D}*max(1. - rim*rim, 0.), B = 1. + 2.*${D}*dot(on, h), deep = 2.*C/(B + sqrt(max(B*B + 4.*${D}*dot(h, h)*C, 0.))); vec2 into = on + h*deep; wR = length(into);
        vec3 at_ = vP + vec3(h.x, 0., h.y)*deep*${(WIDE / 2.36).toFixed(4)}, ac; float ah; coat3(6, at_*1.3, dFdx(vP)*1.3, dFdy(vP)*1.3, vec3(0.,1.,0.), 1., ac, wG, ah); vec4 n = texture2D(uNoise, at_.xz*2.3); float dust = smoothstep(.62, .30, wR + (n.g - .5)*.5);
        vec3 c = mix(vec3(.112,.077,.052), vec3(.150,.104,.070), n.r)*mix(vec3(1.), ac, .8); c = mix(c, vec3(.300,.232,.165)*(.75 + .5*ah), dust*.75); c *= 1. - .42*smoothstep(.55, 1., wR)*smoothstep(1.02, .90, wR*.6 + rim*.4 - .02);
        wG = vec3(into.x, 0., into.y)*${(2 * DEEP).toFixed(2)} - wG*.5; diffuseColor = vec4(c, 1. - smoothstep(.86, .99, rim + (ah - .5)*.10)); }`,
      bump: 'normal = leanN(wG);' })); m.receiveShadow = true; m.renderOrder = 1; return m;
  }

  /** The cutscene of the portal. If she is somewhere else on the ball, the camera would fly right through it: then it gets dark for a moment, and one looks at the stone from beside it */
  film(camera) {
    const G = this.game, t = G.state === 'cutscene' ? G.cut.t : -1; if (t < 0) { if (this.away) { this.away = false; if (this.dark) G.hud.fade((this.dark = false), '#0a0c12'); } return; } if (t < 0.05) this.away = apart(this.level.top, this.peak) > 30 || this.level.cavern.in; /* or under it, inside the mountain */ if (!this.away) return; const dark = t < 1 || t > 5.65; if (dark !== !!this.dark) G.hud.fade((this.dark = dark), '#0a0c12');
    if (t < 1 || t > 6.4) { camera.position.copy(G.cut.from); camera.up.set(0, 1, 0); camera.lookAt(G.cut.look); return; } const k = smooth(1, 6.6, t), F = this.level.frame; F.here(v.set(4.6 - k * 1.2, 1.9, 8.6 - k * 1.4).applyMatrix4(this.group.matrix), camera.position); F.here(w.set(0, 1.35, 0).applyMatrix4(this.group.matrix), w); F.hereWay(this.peak, camera.up); camera.lookAt(w); camera.up.set(0, 1, 0);
  }
}
