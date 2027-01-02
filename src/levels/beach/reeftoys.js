import * as THREE from 'three';
import { clamp, dampAngle, lerp, smooth } from '../../core/util.js';
import { CAT_SCALE } from '../../entities/catModel.js';
import { Islander } from '../../entities/islander.js';
import { Knock } from '../knock.js';
import { Toy } from '../toy.js';
import { Spot, V, flat, piece, plain, rnd } from './isle/base.js';
import { REEF, chairsAt, printed } from './town/reef.js';
import { TownKit, boxGeo } from './town/parts.js';

// What a cat can do at the Coral Reef Bar & Grill: order at the window like everybody else, sit beside somebody who is eating, look for what has dropped through the floor, walk round on the rail, and so on. The place itself is in town/reef.js.

export const REEF_ACTIVITIES = [
  { id: 'reef', name: 'Coral Reef Bar & Grill', hint: 'At the foot of the long breakwater, where people order at the window', cap: 20, again: true },
  { id: 'reefporch', name: 'A porch by the sea', hint: 'At the Coral Reef: along the blue rail, and under the floor', cap: 26, again: true },
];

const { F, H } = REEF, SEAT = 0.44, TOP = F + 0.75, COOK = 'The cook', GUEST = 'A guest', tmp = new V(), tmp2 = new V();
// The same clothes as in carts.js, because the real models wear them
const CAP = { who: 'cart0', tone: 'brown', old: 0.45, stout: 0.8, hair: { tint: [0.03, 0.024, 0.02], cut: 0.06, side: 0.02 }, hat: 'cap', hatColor: 0x2f5f8a, top: { color: '#2f8a86', print: 'leaves' }, bottom: { color: '#c9b48c', print: '' }, cut: 0.42, size: 1.14 };
const LADY = { who: 'cart1b', woman: true, tone: 'brown', old: 1, stout: 0.8, stoop: 0.1, hair: { tint: [0.5, 0.49, 0.47], cut: 0.1, bun: 0.034 }, brow: [0.36, 0.35, 0.34], hat: 'straw', hatColor: 0xefd6a2, band: 0xf4efe4, trim: '#fbf6ea', top: { color: '#d9962f', print: 'flowers' }, rings: true, size: 1.06 };
const BLUE = { who: 'cart2', woman: true, tone: 'deep', old: 0.3, stout: 0.95, hair: { tint: [0.035, 0.026, 0.022], cut: 1, fringe: 0.014, bun: 0.04 }, glasses: true, trim: '#e8f1f2', top: { color: '#3b7f95', print: 'flowers' }, rings: true, size: 1.08 };
export const BEARD = { who: 'cart3', tone: 'brown', old: 0.7, stout: 1.05, hair: { tint: [0.32, 0.31, 0.30], cut: 0.07, side: 0.025 }, beard: [0.42, 0.41, 0.40], hat: 'straw', hatColor: 0xe8cf9c, band: 0x7a2f2a, top: { color: '#b9543f', print: 'leaves' }, bottom: { color: '#6d6a5c', print: '' }, cut: 0.42, size: 1.13 };

const SAY = {
  hello: ['Next, please.', 'Oh. A cat.', ['Everybody orders here and eats out there on the porch. What will it be?', 'Meow'], 'Fish, then. Give me a moment.'], give: 'The end of a snapper, right off the grill. Go on, before the gulls see it.', bye: 'You\u2019re welcome. Come back when the next one is done.',
  again: [['You again, so the same as last time?', 'Meow'], ['Back so soon? What can I get you?', 'Meow'], ['There\u2019s no line today, so you can go first.', 'Meow']], more: ['There\u2019s a piece left, and you can have it.', 'This one broke when I turned it, and somebody has to eat it.', 'Here, I took the bones out.'], done: ['That\u2019s all for now.', 'Enjoy your meal.', 'See you later, then.'], none: ['Nothing yet. The next fish is still on the grill.', 'It needs a few more minutes, so go and sit in the shade.'],
  beg: ['No, this is my lunch.', 'You had something at the window, I saw you.', 'Don\u2019t look at me like that.', 'It works on me every time, you know.'], drop: ['All right, one shrimp.', 'Fine, but only one.', 'This is the last one, really.'], ate: ['Now we\u2019ve both had lunch.', 'You\u2019re welcome.', 'My plate is empty now, see?'], up: ['Down from there, please, we\u2019re still eating.', 'Not on the table, cat.'],
  oh: 'Oh dear, there it goes, right through the floor.', lost: ['My room key has slipped down between two boards.', 'It must be lying in the sand, right under this table. My arm doesn\u2019t fit through there.', ['You\u2019d fit under this porch, wouldn\u2019t you?', 'Meow']], look: 'Under the porch, right below this table. It has a piece of wood on it with a number.', key: ['You found number four!', 'I\u2019d have had to sleep on the beach.'], treat: 'This is the best piece of my lunch. I saved it for you.', thanks: 'Thank you, cat. I\u2019m keeping it in my pocket from now on.', later: ['There\u2019s my clever cat.', 'Don\u2019t worry, I\u2019ve still got my key.'],
};

/** Somebody who sits at (x, z) of the building and looks along ry. The camera keeps out of a plain shape that is never drawn: looking through fifty thousand small triangles took it several milliseconds. */
const SHAPE = new THREE.MeshStandardMaterial();
export function person(level, R, look, x, z, ry, seat) { const g = new Islander(level.env, look, 'sit'), p = R.k.world(x, 0, z); g.group.position.set(p.x, R.at.y + seat - 0.39 * look.size + 0.012, p.z); g.group.rotation.y = R.at.yaw + ry; level.scene.add(g.group); g.group.userData.noWall = true; const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.62, 2, 8), SHAPE); m.position.set(p.x, R.at.y + seat + 0.4 * look.size, p.z); m.layers.set(9); level.scene.add(m); return { g, look, head: new V(p.x, R.at.y + seat + 0.8 * look.size, p.z), talk: 0, see: null, mood: 'sit', pat: null }; }
/** Everybody breathes and looks about, but only as often as it can be seen. */
export function live(who, dt, far) { const { g } = who; who.talk = Math.max(0, who.talk - dt); g.group.visible = far < 90; if (far > 90) return; who.lag = (who.lag || 0) + dt; if (far > 24 && who.lag < 0.1) return; g.update(who.lag, { mood: who.mood, talk: who.talk > 0 ? 1 : 0, cat: who.see, pat: who.pat, hands: who.hands, nod: who.nod, sway: who.sway }); who.lag = 0; }

/** Lines that wait for a click each. A line is a text or [text, what the click will do]; a function is something that happens in between, and gives back how long it takes. */
export class Chat {
  constructor(game, name, voice, portrait, who) { Object.assign(this, { G: game, name, voice, portrait, who }); }
  get on() { return !!this.list; }
  start(list, then) { this.said = 0; this.list = list; this.i = 0; this.wait = 0.35; this.open = false; this.then = then; }
  /** One line that needs no click and goes away by itself, or when she does. */
  call(text) { if (this.on) return; this.who.talk = this.#murmur(text); this.said = this.who.talk + 2.4; this.G.hud.say(this.name, text, this.said, { portrait: this.portrait }); }
  /** d: how far away she is */
  gone(dt, d) { if (!(this.said > 0)) return; this.said -= dt; if (d > 8 && !this.on) { this.said = 0; this.who.talk = 0; this.G.audio.hushSpeech(); this.G.hud.hush(); } }
  #murmur(text) { const s = this.G.audio.murmur(text, this.voice, true); return this.G.audio.ctx ? Math.max(1.3, s || 0) : 2; }
  update(dt) {
    if (!this.list) return; if (this.open) { this.age += dt; return; } if ((this.wait -= dt) > 0) return; if (this.i >= this.list.length) { const f = this.then; this.list = null; f?.(); return; }
    const l = this.list[this.i++]; if (typeof l === 'function') { this.wait = l() || 0; return; } const [text, next] = Array.isArray(l) ? l : [l]; this.meow = next === 'Meow'; this.who.talk = this.#murmur(text); this.full = this.G.hud.say(this.name, text, this.who.talk + 2.4, { portrait: this.portrait, next: next || (this.i < this.list.length ? 'Continue' : 'Done') }); this.age = 0; this.open = true;
  }
  /** The first click shows the rest of the words, the second one goes on. */
  click() { if (!this.open) return; if (this.age < this.full) { this.age = this.full; this.G.hud.sayAll(); return; } this.open = false; this.wait = this.meow ? 0.7 : 0.2; this.who.talk = 0; this.G.audio.hushSpeech(); if (this.meow) this.G.audio.meow(); const l = this.list[this.i]; if (l && typeof l !== 'function') this.G.hud.linger(); else this.G.hud.hush(); }
  stop() { if (this.open) { this.G.audio.hushSpeech(); this.G.hud.hush(); } this.list = null; this.open = false; this.who.talk = 0; }
}

/** Something to eat that lies in front of her. It gets smaller, with a sound for every bite. */
class Bite {
  constructor(level, mesh) { this.G = level.game; this.m = mesh; mesh.visible = false; level.scene.add(mesh); this.t = -1; }
  at(p, turn = 0) { this.m.position.copy(p); this.m.rotation.y = turn; this.m.scale.setScalar(1); this.m.visible = true; this.t = -1; }
  eat(secs = 2.2) { this.t = 0; this.secs = secs; this.n = 0; return secs; }
  get busy() { return this.t >= 0; }
  update(dt) { if (this.t < 0) return; this.t += dt; const u = this.t / this.secs; if (this.t > (this.n + 0.6) * 0.42 && u < 1) { this.n++; this.G.audio.hiss({ f0: 1500 + Math.random() * 700, t: 0.05, g: 0.1, q: 1.2 }); if (this.n % 2) this.G.audio.lap(); } this.m.scale.setScalar(Math.max(0.001, 1 - smooth(0.1, 1, u))); if (u >= 1) this.hide(); }
  hide() { this.m.visible = false; this.t = -1; }
}
function filet() { const o = new THREE.Group(), g = new THREE.SphereGeometry(1, 18, 10), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, x * 0.062 * (1 - 0.18 * z), Math.max(-0.35, y) * 0.02 + Math.sin(x * 9) * 0.0016, z * 0.034 * (1 - 0.35 * x)); } g.computeVertexNormals(); piece(g, plain(0xe4cba2, 0.55), o, 0, 0.012, 0); for (let i = 0; i < 4; i++) piece(new THREE.CapsuleGeometry(0.0028, 0.036, 3, 6).rotateX(Math.PI / 2).rotateY(0.5), plain(0x6d4626, 0.8), o, -0.034 + i * 0.022, 0.0305 - Math.abs(i - 1.5) * 0.0026, 0); piece(new THREE.CircleGeometry(0.09, 5).rotateX(-Math.PI / 2), plain(0xf6f3ea, 0.9, { side: THREE.DoubleSide }), o, 0, 0.003, 0); return o; }
function shrimp() { const o = new THREE.Group(), g = new THREE.TorusGeometry(0.026, 0.0105, 8, 18, 4.1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2), k = lerp(1.1, 0.45, clamp(a / 4.1)), n = 0.026 + (Math.hypot(x, y) - 0.026) * k; P.setXYZ(i, Math.cos(a) * n, Math.sin(a) * n, P.getZ(i) * k * 1.2); } g.computeVertexNormals(); const m = plain(0xf0956c, 0.42); piece(g.rotateX(-Math.PI / 2), m, o, 0, 0.012, 0); piece(new THREE.ConeGeometry(0.012, 0.022, 5).scale(1.5, 1, 0.5).rotateZ(2.4), m, o, -0.012, 0.012, 0.03); return o; }
/** A brass key on a ring, with a tag of wood and the number four on it. */
function roomKey() { const o = new THREE.Group(), brass = plain(0xc9a24a, 0.32, { metalness: 0.75 }), wood = plain(0x9c6a3c, 0.7), ink = plain(0x2a1c12, 0.8); piece(new THREE.TorusGeometry(0.0125, 0.0032, 8, 20), brass, o, 0.052, 0, 0); piece(new THREE.CylinderGeometry(0.0032, 0.0032, 0.05, 8).rotateZ(Math.PI / 2), brass, o, 0.018, 0, 0); for (const x of [-0.004, 0.004]) piece(boxGeo(0.0045, 0.013, 0.0028), brass, o, x, -0.008, 0); piece(new THREE.TorusGeometry(0.012, 0.0014, 6, 18).rotateY(1.2), brass, o, 0.074, 0, 0); piece(boxGeo(0.062, 0.03, 0.007), wood, o, 0.114, 0, 0); for (const s of [-1, 1]) { piece(boxGeo(0.0022, 0.02, 0.0006), ink, o, 0.114 + s * 0.003, 0, s * 0.0039); piece(boxGeo(0.013, 0.0022, 0.0006), ink, o, 0.114, -0.002, s * 0.0039); piece(boxGeo(0.0022, 0.0135, 0.0006).rotateZ(s * -0.5), ink, o, 0.114 - s * 0.0025, 0.004, s * 0.0039); } return o; }

/** Portraits for what they say, in the same frame as the others on the island. */
export const portrait = (id, { sky, skin: [a, b, c], hair, shirt, print, hat, band, beard, woman }) => `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="${id}c"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath><linearGradient id="${id}w" x2="0" y2="1">${sky}</linearGradient><linearGradient id="${id}s" x2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#${id}w)"/><g clip-path="url(#${id}c)"><path d="M5 126c0-20 14-28 28-31 7 4 27 4 34 0 14 3 28 11 28 31z" fill="${shirt}"/><g fill="${print}" opacity=".85"><circle cx="22" cy="108" r="2.6"/><circle cx="33" cy="102" r="2"/><circle cx="69" cy="104" r="2.4"/><circle cx="80" cy="110" r="2.7"/><circle cx="60" cy="113" r="2"/><circle cx="42" cy="112" r="2.3"/></g>
  <path d="M41 80h18v13c-3 6-15 6-18 0z" fill="${c}"/>${woman ? '<path d="M40 93c4 7 16 7 20 0l3 3c-6 9-20 9-26 0z" fill="#fbf6ea"/>' : `<path d="M39 92l11 9-9 8-8-14zM61 92l-11 9 9 8 8-14z" fill="${shirt}" stroke="rgba(0,0,0,.22)" stroke-width=".9"/>`}<path d="M31 58c-2-20 7-28 19-28s21 8 19 28c1 5 0 9-2 11H33c-2-2-3-6-2-11z" fill="${hair}"/>
  <ellipse cx="32.6" cy="62" rx="3.4" ry="5.6" fill="${b}"/><ellipse cx="67.4" cy="62" rx="3.4" ry="5.6" fill="${c}"/>${woman ? '<circle cx="32" cy="69.5" r="1.7" fill="#d9b24a"/><circle cx="68" cy="69.5" r="1.7" fill="#d9b24a"/>' : ''}<path d="M34 55c0-16 32-16 32 0 0 7 0 13-3 19-3 7-8 11-13 11s-10-4-13-11c-3-6-3-12-3-19z" fill="url(#${id}s)"/>
  ${beard ? `<path d="M34.6 66c2 4 5 5 8 4.4 4-1.6 11-1.6 15 0 3 .6 6-.4 8-4.4 0 12-6 21-15.500 21S35 78 34.600 66z" fill="${beard}"/>` : ''}<path d="M39.5 53.6c2-1.700 5-1.700 7-.5M53.5 53.1c2-1.200 5-1.200 7 .5" stroke="${hair}" stroke-width="1.700" fill="none" stroke-linecap="round"/><g fill="#f3ebdf"><ellipse cx="43" cy="58.600" rx="3.100" ry="1.900"/><ellipse cx="57" cy="58.600" rx="3.100" ry="1.900"/></g><g fill="#24140c"><circle cx="43.300" cy="58.600" r="1.600"/><circle cx="57.300" cy="58.600" r="1.600"/></g>
  <path d="M49.4 60.5c-1 4-2.900 6.100-2.700 7.600.6 1.500 6 1.500 6.600 0 .2-1.500-1.700-3.600-2.700-7.600" fill="none" stroke="${c}" stroke-width="1.400" stroke-linecap="round"/><path d="M43.200 74c3.600 3.500 10 3.500 13.600 0-3.500 1-10.100 1-13.600 0z" fill="#f1e7da" stroke="#5a2418" stroke-width="1.100"/>
  ${hat === 'none' ? '' : hat === 'cap' ? `<path d="M32.500 49c0-16 6-23 17.500-23s17.500 7 17.500 23c-10-3.500-25-3.500-35 0z" fill="${band}"/><path d="M31 49.500c10-5 28-5 38 0 1.500 2 1 3.500-1 3.500-9-3-27-3-36 0-2 0-2.500-1.500-1-3.500z" fill="${band}" stroke="rgba(0,0,0,.35)" stroke-width="1"/>` : `<ellipse cx="50" cy="46.500" rx="35" ry="7.600" fill="#d9bd7e"/><path d="M33.500 45c0-17 6-22 16.500-22s16.500 5 16.500 22c-9 3-24 3-33 0z" fill="#ecd59a"/><path d="M33.400 45.600c.1-3 .3-5 .6-6.600 9 2.400 23 2.400 32 0 .3 1.600.5 3.600.6 6.600-9 3-24 3-33.200 0z" fill="${band}"/><path d="M15.500 47c8 6 61 6 69 0" stroke="#b7985a" stroke-width="1.200" fill="none"/>`}</g><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;
const WALL = '<stop offset="0" stop-color="#6d4b2e"/><stop offset=".3" stop-color="#e2d3ae"/><stop offset="1" stop-color="#cdbb92"/>', AIR = '<stop offset="0" stop-color="#8fc3e6"/><stop offset=".6" stop-color="#cfe6ee"/><stop offset=".62" stop-color="#49b3c4"/><stop offset=".8" stop-color="#8adcd8"/>', BROWN = ['#7d4d36', '#683f2b', '#472a1d'];
const COOK_PIC = portrait('rfa', { sky: WALL, skin: BROWN, hair: '#1a1410', shirt: '#2f8a86', print: '#cfe6b0', hat: 'cap', band: '#2f5f8a' }), LADY_PIC = portrait('rfb', { sky: AIR, skin: BROWN, hair: '#8d8a85', shirt: '#d9962f', print: '#fbf1d8', hat: 'straw', band: '#f4efe4', woman: true }); export const BEARD_PIC = portrait('rfd', { sky: AIR, skin: BROWN, hair: '#6b6864', shirt: '#b9543f', print: '#e8c99a', hat: 'straw', band: '#7a2f2a', beard: '#8b8986' });

/** She goes to a place, stays there for a while, and can always leave. */
export class Stay extends Spot {
  constructor(level, id, R, x, z, y) { const w = R.k.world(x, 0, z); super(level, id, w.x, w.z); this.R = R; this.at.y = R.at.y + y; }
  /** From the building's own coordinates into the world. */
  w(x, y, z) { return this.R.k.world(x, y, z); }
  go(p, to, yaw, pose) { this.from = p.pos.clone(); this.to = to; this.face = yaw; this.pose = pose; this.t = 0; this.hop = Math.abs(p.pos.y - to.y) > 0.25 || flat(p.pos, to) > 1.2; p.attach(this); if (this.hop) this.game.audio.jump(); }
  /** True when she is there. */
  settle(p, dt) { this.t += dt; const u = smooth(0, this.hop ? 0.5 : 0.4, this.t); p.pos.lerpVectors(this.from, this.to, u); if (this.hop) p.pos.y += Math.sin(u * Math.PI) * 0.22; p.yaw = dampAngle(p.yaw, this.face, 11, dt); p.hostSpeed = u < 1 && !this.hop ? 1.2 : 0; p.pose = u < 1 ? (this.hop ? 'rise' : 'walk') : this.pose; return u >= 1; }
  /** A place on the ground right in front of her. */
  before(out, d = 0.33) { return out.copy(this.to).add(tmp2.set(Math.sin(this.face) * d, 0.004, Math.cos(this.face) * d)); }
  leaving(input, mv) { return (input.hit('jump') || mv.mag > 0.5) && this.t > 0.9; }
  released(p) { p.gaze = null; p.hostSpeed = 0; this.rest = 0.7; }
}

/** The window where everybody orders: paws on the ledge, a word or two, a piece of fish. */
class OrderWindow extends Stay {
  exit = 'Hop down';
  constructor(level, R) {
    const W = REEF.window; super(level, 'reef', R, W.x, W.z - 0.5, F); this.stand = this.w(W.x - 0.02, F + W.bench, W.z - 0.52); this.dish = [0.12, -0.19].map((z) => this.w(W.x - 0.02, W.ledge + 0.003, W.z + z)); this.cook = person(level, R, CAP, REEF.cook.x, REEF.cook.z, Math.PI, REEF.cook.seat); this.cook.pat = [this.dish[0], this.dish[0]]; this.chat = new Chat(this.game, COOK, 118, COOK_PIC, this.cook); this.fish = new Bite(level, filet()); this.wait = 0; this.n = 0; this.no = 0; this.push = -1; this.marks = [{ pos: this.dish[1], label: 'The window' }];
  }
  markers() { return this.marks; }
  target(p) { const y = p.pos.y - this.stand.y; return this.rest > 0 || !p.grounded || p.model.held /* not with a full mouth */ || y < -0.8 || y > 0.3 || flat(p.pos, this.stand) > 1.5 ? null : { pos: this.dish[1], label: this.wait > 0 ? 'Ask for more' : 'Order something', range: 2.2, act: () => this.#order(p) }; }
  #order(p) {
    const W = REEF.window; this.go(p, this.stand, this.R.at.yaw, 'ledge'); this.view = { yaw: this.R.at.yaw + Math.PI + 1.0, pitch: 0.12, dist: 2.3, look: this.w(W.x + 0.02, W.ledge + 0.1, W.z - 0.2) };
    if (this.wait > 0) { this.chat.start([SAY.none[this.no++ % SAY.none.length]], () => { this.over = true; }); return; } const first = !this.game.noted('reef0'), i = this.n % 3;
    this.chat.start([...(first ? SAY.hello : [SAY.again[i]]), () => { this.cook.mood = 'pet'; this.push = 0; return 1.7; }, first ? SAY.give : SAY.more[i], () => this.fish.eat(2.4) + 0.2, () => { this.game.note('reef0'); this.n++; this.wait = 80; this.earn(first ? 6 : 2, first ? 'Fresh snapper' : 'Another piece', this.dish[1]); this.game.audio.gain(2); this.cat.happy = 3; return 0.7; }, first ? SAY.bye : SAY.done[i]], () => { this.over = true; });
  }
  control(dt, p, input, mv) {
    const there = this.settle(p, dt); p.gaze = this.fish.m.visible ? this.fish.m.position : this.cook.head; if (!there) return true; if (this.fish.busy) p.pose = 'nibble'; if (this.t > 0.7) { this.chat.update(dt); if (input.hit('act')) this.chat.click(); } return !(this.over || this.leaving(input, mv));
  }
  released(p) { super.released(p); this.chat.stop(); this.over = false; this.fish.hide(); this.push = -1; this.cook.mood = 'sit'; }
  update(dt) {
    this.rest -= dt; this.wait -= dt; const p = this.cat, d = this.far, c = this.cook, f = this.fish; f.update(dt); c.see = d < 7 ? tmp.copy(p.pos).setY(p.pos.y + 0.4) : null; live(c, dt, d);
    if (this.push >= 0) { const u = (this.push += dt), [a, b] = this.dish; if (u > 0.55 && !f.m.visible) { f.at(a, 0.4); this.game.audio.rustle(0.12); } if (u > 0.9) { f.m.position.lerpVectors(a, b, smooth(0.9, 1.5, u)); c.pat = [f.m.position, f.m.position]; } if (u > 1.5) { c.mood = 'sit'; c.pat = [a, a]; this.push = -1; } }
    if (d < 6 && !p.model.held && !this.game.noted('reef0')) this.greet(4.2, 'This is where people order, and there is a bench below the window', 5);
  }
}

/** Beside somebody who is eating. The trick is to reach out just when they look down. */
class Beg extends Stay {
  constructor(level, R) {
    const T = REEF.pair, ch = chairsAt(T), [x, z] = ch[1], [x2, z2] = ch[2]; super(level, 'reef', R, x + 0.62, z - 0.06, F); this.spot = this.w(x + 0.72, F, z - 0.1); this.a = person(level, R, BEARD, x, z - 0.02, Math.PI, F + SEAT); this.b = person(level, R, BLUE, x2, z2 + 0.02, 0, F + SEAT); for (const [u, v] of [[x, z], [x2, z2]]) R.k.cylinder(u, v, 0.2, F + 1.25, F + 0.4, 'nocam');
    this.plate = this.w(x - 0.02, TOP + 0.012, T.z + 0.24); this.meal = [0, 1, 2].map((i) => { const m = shrimp(); m.position.copy(this.plate); m.position.x += (i - 1) * 0.05; m.position.z += (i % 2) * 0.04 - 0.02; m.rotation.y = i * 1.9; level.scene.add(m); return m; }); this.left = 3; this.bite = new Bite(level, shrimp()); this.chat = new Chat(this.game, GUEST, 104, BEARD_PIC, this.a); this.marks = [{ pos: this.plate, label: 'Somebody\u2019s lunch' }]; this.look = 0; this.turn = 3; this.n = this.nope = this.miss = 0; this.state = 'wait';
    this.cam = { yaw: R.at.yaw + 2.35, pitch: 0.12, dist: 2.3, look: this.w(T.x + 0.6, F + 0.62, T.z + 0.72) };
  }
  markers() { return this.left ? this.marks : []; }
  target(p) { return this.rest > 0 || !this.left || !p.grounded || p.model.held || p.pos.distanceTo(this.spot) > 1.25 ? null : { pos: this.plate, label: 'Beg for a shrimp', range: 2.4, act: () => this.#sit(p) }; }
  #sit(p) { this.go(p, this.spot, Math.atan2(this.a.head.x - this.spot.x, this.a.head.z - this.spot.z), 'sit'); this.good = 0; this.look = 0; this.turn = rnd(1.4, 2.2); this.state = 'wait'; this.view = this.cam; if (!this.told) { this.told = true; this.game.hud.hint('Wait until the guest looks down at you, then click', 6); } }
  control(dt, p, input, mv) {
    const there = this.settle(p, dt); p.gaze = this.bite.m.visible ? this.bite.m.position : this.a.head; if (!there) return true; if (this.bite.busy) p.pose = 'stalk'; const click = this.t > 0.6 && input.hit('act'); this.chat.update(dt);
    if (this.chat.on) { if (click) this.chat.click(); } else if (this.state === 'wait') { if (this.look > 0) this.look -= dt; else if ((this.turn -= dt) < 0) { this.look = 1.7 - this.good * 0.15; this.turn = rnd(1.5, 3.2); } if (click) this.#reach(p); }
    return !(this.over || this.leaving(input, mv));
  }
  #reach(p) {
    const G = this.game; p.swat(); if (this.look <= 0) { this.turn = Math.max(this.turn, 1.4); if (++this.miss % 2 === 0) G.hud.hint('Not yet. The guest has to look down at you first', 3.5); return; }
    this.look = 0; this.good++; p.happy = 1; G.particles.hearts(tmp.copy(this.a.head).setY(this.a.head.y + 0.2), 2); if (this.good < 3) { this.chat.call(SAY.beg[(this.nope + this.good) % SAY.beg.length]); this.turn = 2.6; return; }
    this.state = 'full'; this.chat.start([SAY.drop[3 - this.left], () => { this.#drop(); return 0.9; }, () => this.bite.eat(1.8) + 0.2, () => { const first = !G.noted('reef1'); G.note('reef1'); this.earn(first ? 4 : 2, 'A shrimp', this.bite.m.position); p.happy = 3; return 0.5; }, SAY.ate[this.left > 1 ? this.n++ % 2 : 2]], () => { this.over = true; });
  }
  /** It slips off the edge of the table, more or less by accident. */
  #drop() { this.meal[--this.left].visible = false; this.fly = 0; this.a0 = this.plate.clone(); this.b0 = this.before(new V()); this.bite.at(this.a0, 1); }
  released(p) { super.released(p); this.chat.stop(); this.rest = this.over ? 20 : 1.2; this.nope++; this.over = false; this.state = 'wait'; this.bite.hide(); this.fly = null; this.look = 0; }
  update(dt) {
    this.rest -= dt; const p = this.cat, d = this.far, on = p.host === this, T = this.level.time, { a, b, bite, plate } = this; bite.update(dt); this.chat.gone(dt, d);
    if (this.fly !== null && this.fly !== undefined) { const u = clamp((this.fly += dt) / 0.55), m = bite.m; if (!bite.busy) { m.position.lerpVectors(this.a0, this.b0, u); m.position.y = lerp(this.a0.y, this.b0.y, u * u) + 0.16 * Math.sin(u * Math.PI); m.rotation.y += dt * 7 * (1 - u); } if (u >= 1) { this.fly = null; this.game.audio.thud(); } }
    // They look at each other when they talk, at their food in between, and at the cat when they feel like it
    const say = Math.floor(T / 6) % 3, cat = tmp.copy(p.pos).setY(p.pos.y + 0.35); if (!on && d < 14 && say < 2 && T % 6 < 2.4 && a.talk <= 0 && b.talk <= 0) (say ? b : a).talk = 0.2; a.see = on ? (this.look > 0 || a.talk > 0 || this.state === 'full' ? cat : plate) : a.talk > 0.3 ? cat : say === 2 ? plate : b.head; b.see = on && this.state === 'full' ? cat : say === 2 ? (this.dish ||= plate.clone().add(new V(-0.74, 0, -0.48))) : a.head; live(a, dt, d); live(b, dt, d);
    if (d > 60 && this.left < 3) this.left = 3; /* another day, another lunch */ this.meal.forEach((m, i) => { m.visible = i < this.left && d < 45; });
    const t = REEF.pair, up = p.pos.y - this.R.floor; if (!p.host && p.grounded && up > 0.6 && up < 0.95 && Math.abs(p.pos.x - this.R.at.x - t.x) < t.l / 2 && Math.abs(p.pos.z - this.R.at.z - t.z) < t.w / 2) { if ((this.high = (this.high || 0) + dt) > 0.7 && !this.sent) { this.sent = true; this.chat.call(SAY.up[this.nope++ % 2]); } } else { this.high = 0; if (d > 8) this.sent = false; }
  }
}

/** What has dropped through the floor: [x, z, what it is, its shape]. The first one is wanted back. */
const metal = (hex, r = 0.4) => plain(hex, r, { metalness: 0.25 }), one = (g, m, y) => { const o = new THREE.Group(); piece(g, m, o, 0, y, 0); return o; };
const DROPPED = [
  [3.35, -5.05, 'A key with a number on it', roomKey],
  [1.15, -3.1, 'A teaspoon', () => { const o = one(boxGeo(0.007, 0.003, 0.09), metal(0xd9d8d2, 0.34), 0.012); piece(new THREE.SphereGeometry(0.02, 14, 8).scale(1, 0.22, 1.45), metal(0xd9d8d2, 0.34), o, 0, 0.012, 0.062); return o; }],
  [4.65, -0.9, 'A bottle cap', () => one(new THREE.CylinderGeometry(0.015, 0.0175, 0.008, 21), metal(0xd8483a), 0.006)],
  [2.5, 1.2, 'An old coin', () => { const o = one(new THREE.CylinderGeometry(0.0165, 0.0165, 0.003, 26), metal(0xc49a48), 0.004); piece(new THREE.TorusGeometry(0.0145, 0.0012, 5, 26).rotateX(Math.PI / 2), metal(0xdcbc72), o, 0, 0.0056, 0); return o; }],
  [0.85, -5.9, 'A glass marble', () => one(new THREE.SphereGeometry(0.013, 18, 12), plain(0x2f9a7c, 0.05, { emissive: 0x0c3f30, emissiveIntensity: 0.7 }), 0.012)],
];
/** The cool sand under the porch, and a key that somebody misses. */
class LostKey extends Stay {
  constructor(level, R) {
    const T = REEF.sea, [x, z] = chairsAt(T)[1]; super(level, 'reefporch', R, x, z, F); this.spot = this.w(x + 0.72, F, z - 0.06); this.lady = person(level, R, LADY, x, z - 0.02, Math.PI, F + SEAT); R.k.cylinder(x, z, 0.2, F + 1.25, F + 0.4, 'nocam'); this.chat = new Chat(this.game, GUEST, 196, LADY_PIC, this.lady); this.top = this.w(x + 0.1, TOP + 0.004, T.z + 0.06); this.bite = new Bite(level, filet()); this.crack = this.w(DROPPED[0][0], F, DROPPED[0][1]); this.dig = -1; this.called = 99; this.laid = 0;
    this.finds = DROPPED.map(([u, v, name, make], i) => { const at = this.w(u, 0, v); at.y = level.heightAt(at.x, at.z); const m = make(); m.position.copy(at); m.scale.setScalar(1.5); m.rotation.y = i * 1.7; m.visible = false; level.scene.add(m); return { i, at, name, m, note: i ? 'rfd' + i : 'rk1' }; }); this.key = this.finds[0].m; this.cam = { yaw: R.at.yaw + 2.84, pitch: 0.2, dist: 2.55, look: this.w(T.x + 0.64, F + 0.62, T.z + 0.7) }; /* from inside the rail */
  }
  /** 0 nobody has said anything yet, 1 she knows about it, 2 she has it in her mouth, 3 it is back */
  get stage() { const G = this.game; return G.noted('rk2') ? 3 : G.noted('rk1') ? 2 : G.noted('rk0') ? 1 : 0; }
  markers() { const s = this.stage, l = this.finds.filter((f) => !this.game.noted(f.note)).map((f) => ({ pos: f.at.clone().setY(f.at.y + 0.1), label: 'Something in the sand' })); if (s !== 3) l.push({ pos: this.top, label: s === 2 ? 'Somebody misses this key' : 'A guest who has lost something' }); return l; }
  target(p) {
    if (this.rest > 0 || !p.grounded) return null; const s = this.stage; if (p.pos.y < this.R.floor - 0.5) { let best = null, bd = 0.8; for (const f of this.finds) if (!this.game.noted(f.note)) { const d = flat(p.pos, f.at); if (d < bd) { bd = d; best = f; } } return best && { pos: best.at.clone(), label: 'Dig in the sand', range: 1, act: () => this.#dig(best, p) }; }
    return s === 3 || p.pos.distanceTo(this.spot) > 1.3 ? null : { pos: this.top, label: s === 2 ? 'Give back the key' : s ? 'Ask about the key' : 'See what is wrong', range: 2.3, act: () => this.#sit(p) };
  }
  #dig(f, p) { this.f = f; this.dig = this.scoops = 0; const a = Math.atan2(f.at.x - p.pos.x, f.at.z - p.pos.z); this.go(p, f.at.clone().add(tmp.set(-Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36)), a, 'stalk'); this.view = null; }
  #sit(p) {
    const s = this.stage, G = this.game, end = () => { this.over = true; }; this.go(p, this.spot, Math.atan2(this.lady.head.x - this.spot.x, this.lady.head.z - this.spot.z), 'sit'); this.view = this.cam;
    if (s === 2) this.chat.start([() => { p.swat(); this.#lay(p); G.note('rk2'); this.owed = true; return 0.9; }, ...SAY.key, SAY.treat, () => { this.bite.at(this.before(tmp), 0.6); return this.bite.eat(2.4) + 0.2; }, () => { this.#pay(); p.happy = 4; G.audio.gain(3); G.particles.hearts(tmp.copy(p.pos).setY(p.pos.y + 0.5), 5); return 0.8; }, SAY.thanks], end);
    else this.chat.start(s ? [SAY.look] : [...SAY.lost, () => { G.note('rk0'); return 0.2; }], () => { end(); G.hud.hint('From the beach you can get in under the porch', 6); });
  }
  /** She gets it even if she runs off before the end. */
  #pay() { if (!this.owed) return; this.owed = false; this.earn(8, 'The key is back', this.top); }
  #lay(p) { if (p.model.held === this.key) p.model.carry(null); this.level.scene.add(this.key); this.key.position.copy(this.top); this.key.position.y += 0.007; this.key.rotation.set(Math.PI / 2, 0, 0.6); this.key.scale.setScalar(1.35); this.key.visible = true; this.laid = 14; this.game.audio.clang(); }
  control(dt, p, input, mv) {
    const there = this.settle(p, dt); if (this.dig >= 0) return !there || this.#scoop(dt, p, mv, input); p.gaze = this.bite.m.visible ? this.bite.m.position : this.lady.head; if (!there) return true; if (this.bite.busy) p.pose = 'stalk'; this.chat.update(dt); if (this.t > 0.6 && input.hit('act')) this.chat.click(); return !(this.over || this.leaving(input, mv));
  }
  #scoop(dt, p, mv, input) {
    const G = this.game, f = this.f; this.dig += dt; p.gaze = f.at; if (this.dig > this.scoops * 0.36 && this.scoops < 4) { this.scoops++; p.swat(); G.audio.rustle(0.2); G.particles.dust(tmp.copy(f.at).setY(f.at.y + 0.05), 6, [0.62, 0.56, 0.45]); }
    if (this.dig > 1.55) { const known = G.noted('rk0'); G.note(f.note); this.earn(f.i ? 1 : 3, f.name, f.at); G.audio.gain(f.i ? 1 : 3); if (!f.i) { G.note('rk0'); G.hud.hint(known ? 'That is the key. Take it up to the guest at the sea end of the porch' : 'Somebody up on the porch will be looking for this key', 6); } return false; } return !(input.hit('jump') || mv.mag > 0.5) || this.dig < 0.4;
  }
  released(p) { super.released(p); this.#pay(); this.chat.stop(); this.over = false; this.dig = -1; this.bite.hide(); }
  update(dt) {
    this.rest -= dt; this.laid -= dt; this.called += dt; const G = this.game, p = this.cat, d = this.far, on = p.host === this, s = this.stage, m = p.model, key = this.key; this.bite.update(dt); this.chat.gone(dt, d);
    // Carried in the mouth, also after a reload and when the other cat takes over
    if (s === 2) { if (!m.held) { if (this.by && this.by !== m && this.by.held === key) this.by.carry(null); this.by = m; m.carry(key); key.visible = true; key.position.set(0.052, -0.026, 0.103); key.rotation.set(0.5, Math.PI, 0.35); key.scale.setScalar(1.2 / CAT_SCALE); } } else { if (m.held === key) { m.carry(null); this.level.scene.add(key); } key.visible = s === 3 && this.laid > 0; }
    if (d < 60) { for (const f of this.finds) if (f.i) f.m.visible = G.noted(f.note); if (p.pos.y < this.R.floor - 0.5 && d < 14 && (this.glint = (this.glint || 0) - dt) < 0) { this.glint = 0.9; const l = this.finds.filter((f) => !G.noted(f.note)); if (l.length) G.particles.sparkle(tmp.copy(l[Math.floor(Math.random() * l.length)].at).setY(this.at.y - F - 0.36), 1, [2.2, 1.9, 1.1], 0.18); } }
    const near = d < 4 && Math.abs(p.pos.y - this.R.floor) < 0.7; if (near && !p.host && G.state === 'play' && !this.level.busy && !this.chat.on) { if (s === 0 && this.called > 40) { this.called = 0; this.chat.call(SAY.oh); } else if (s === 3 && this.called > 150) { this.called = 0; this.chat.call(SAY.later[(this.k = (this.k ?? -1) + 1) % 2]); } }
    this.lady.see = on || near ? tmp.copy(p.pos).setY(p.pos.y + 0.35) : s < 2 && Math.floor(this.level.time / 5) % 3 ? this.crack : null; live(this.lady, dt, d);
  }
}

/** All the way round on the blue rail, from the steps to the ramp or the other way, with nothing but air on one side. */
class Rail extends Toy {
  constructor(level, R) { super(level, 'reefporch'); this.p = REEF.rail.map(([x, z]) => R.k.world(x, 0, z)); this.l = [0]; for (let i = 1; i < this.p.length; i++) this.l.push(this.l[i - 1] + flat(this.p[i - 1], this.p[i])); this.len = this.l.at(-1); this.y = R.at.y + H; this.marks = [0, 2, this.p.length - 1].map((i) => ({ pos: this.p[i].clone().setY(this.y + 0.1), label: 'The blue rail' })); this.off = 9; this.lo = null; this.hold = 0; }
  markers() { return this.marks; }
  /** How far along the rail she stands, or null */
  #along(P) { if (Math.abs(P.y - this.y) > 0.06) return null; for (let i = 1; i < this.p.length; i++) { const A = this.p[i - 1], B = this.p[i], l = this.l[i] - this.l[i - 1], x = (B.x - A.x) / l, z = (B.z - A.z) / l, u = (P.x - A.x) * x + (P.z - A.z) * z; if (u > -0.2 && u < l + 0.2 && Math.abs((P.x - A.x) * z - (P.z - A.z) * x) < 0.2) return this.l[i - 1] + clamp(u, 0, l); } return null; }
  /** Cats do not fall off a rail by mistake: small steps to the side are taken back, and at a corner she stops before she would step over it. Going on for a moment, turning away or jumping still takes her down. */
  #steady(dt, p) {
    const P = p.pos, v = p.vel; let b = null, bd = 0.3; for (let i = 1; i < this.p.length; i++) { const A = this.p[i - 1], B = this.p[i], l = this.l[i] - this.l[i - 1], x = (B.x - A.x) / l, z = (B.z - A.z) / l, u = (P.x - A.x) * x + (P.z - A.z) * z, e = (P.x - A.x) * z - (P.z - A.z) * x, d = Math.hypot(e, Math.max(0, -u, u - l)), go = Math.abs(v.x * x + v.z * z), q = d - go * 0.05; if (d < 0.3 && q < bd) { bd = q; b = { i, A, B, l, x, z, u, e }; } } if (!b) return;
    const { x, z, u, e, l, i, A, B } = b, along = v.x * x + v.z * z, side = v.x * z - v.z * x; if (Math.abs(side) > Math.abs(along) * 0.9 + 0.1) return; const k = 1 - Math.exp(-7 * dt); P.x -= z * e * k; P.z += x * e * k; v.x -= z * side * k; v.z += x * side * k;
    const end = along > 0 ? (i < this.p.length - 1 && u > l - 0.02 ? B : null) : i > 1 && u < 0.02 ? A : null; if (end && (this.hold += dt) < 0.7) { const o = along > 0 ? u - l : u; P.x -= x * o; P.z -= z * o; v.x -= x * along; v.z -= z * along; } else if (!end) this.hold = Math.max(0, this.hold - dt * 2);
  }
  update(dt) {
    const p = this.cat, P = p.pos, G = this.game; if (flat(P, this.p[1]) > 24) { this.lo = null; return; } const s = p.host ? null : this.#along(P); if (s === null) { if ((this.off += dt) > (p.grounded ? 0.25 : 1.2)) this.lo = null; return; }
    this.off = 0; if (p.grounded) this.#steady(dt, p); if (this.lo === null) { this.lo = this.hi = s; this.won = false; if (!this.told && p.speed > 0.4) { this.told = true; G.hud.hint('This rail goes all the way round to the other side of the porch', 5); } } this.lo = Math.min(this.lo, s); this.hi = Math.max(this.hi, s);
    if (!this.won && this.hi - this.lo > this.len - 1.6) { this.won = true; const first = !G.noted('rfrail'); G.note('rfrail'); this.earn(first ? 6 : 2, first ? 'All the way round on the rail' : 'Round on the rail again', P); p.happy = 3; G.audio.gain(4); G.particles.sparkle(tmp.copy(P).setY(P.y + 0.4), 14); }
  }
}

/** Lattice is as good as any post. [x, z, turn toward it, whether it stands on the sand] */
class LatticeScratch extends Toy {
  exit = 'Stop';
  constructor(level, R) { super(level, 'reefporch'); this.rest = 0; this.spots = [[5.53, -2.75, Math.PI / 2, 0], [-0.95, -4.23, Math.PI, 0], [7.75, -2.45, Math.PI / 2, 1]].map(([x, z, a, low]) => { const w = R.k.world(x, 0, z); return { x: w.x, z: w.z, y: low ? level.heightAt(w.x, w.z) : R.floor, a: a + R.at.yaw }; }); this.marks = this.spots.map((s) => ({ pos: new V(s.x, s.y + 0.55, s.z), label: 'Good for scratching' })); }
  markers() { return this.marks; }
  target(p) { if (!p.grounded || this.rest > 0) return null; for (const s of this.spots) { if (Math.abs(p.pos.y - s.y) > 0.35) continue; const dx = p.pos.x - s.x, dz = p.pos.z - s.z, f = dx * Math.sin(s.a) + dz * Math.cos(s.a), u = dx * Math.cos(s.a) - dz * Math.sin(s.a); if (Math.abs(f) < 0.85 && Math.abs(u) < 0.75) return { pos: new V(s.x, p.pos.y + 0.4, s.z), label: 'Scratch the lattice', range: 1.2, act: () => this.#start(p, s, f > 0 ? -1 : 1, clamp(u, -0.45, 0.45)) }; } return null; }
  #start(p, s, side, u) { this.t = this.n = 0; const a = (this.a = s.a + (side > 0 ? 0 : Math.PI)); this.from = p.pos.clone(); this.to = new V(s.x + Math.cos(s.a) * u - Math.sin(a) * 0.36, p.pos.y, s.z - Math.sin(s.a) * u - Math.cos(a) * 0.36); p.attach(this); }
  control(dt, p, input, mv) {
    this.t += dt; const u = smooth(0, 0.25, this.t); p.pos.lerpVectors(this.from, this.to, u); p.yaw = dampAngle(p.yaw, this.a, 14, dt); p.pose = u < 1 ? 'walk' : 'scratch'; p.happy = 1; if (this.t > 0.3 + this.n * 0.42 && this.n < 9) { this.n++; this.game.audio.scratch(); this.game.particles.dust(tmp.set(p.pos.x + Math.sin(p.yaw) * 0.33, p.pos.y + 0.55, p.pos.z + Math.cos(p.yaw) * 0.33), 2, [0.9, 0.9, 0.86]); if (this.n % 3 === 0) this.earn(this.n === 9 ? 2 : 1, this.n === 9 ? 'Claws like new' : 'A slat for every claw', p.pos); }
    return !(input.hit('jump') || (mv.mag > 0.4 && this.t > 0.3) || (input.hit('act') && this.t > 0.5) || this.t > 4.3);
  }
  released() { this.rest = 1.2; } update(dt) { this.rest -= dt; }
}

/** What stands on the two empty tables. When nobody has been here for a while it is all back in its place. */
class TableThings extends Knock {
  constructor(level, R) {
    super(level, 'reefporch', R.k, { ix: 5.3, iz: 6.2 }); const c = { salt: plain(0xf4f2ec, 0.9), pepper: plain(0x4a4038, 0.9), steel: metal(0xb9bcbe, 0.28), yellow: plain(0xe3b21e, 0.38), red: plain(0xb52a20, 0.38), white: plain(0xf4f1e8, 0.85), card: plain(0xf2eee0, 0.55) }, sides = [[0, -1], [0, 1]] /* over the long edges, not all the way down the table */, lying = new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.PI / 2), of = (...m) => { const g = new THREE.Group(); g.add(...m); return g; }, mesh = (g, m) => new THREE.Mesh(g, m);
    // The menu is modelled standing on its edge, thin along x, as Knock wants it for a book, and then laid down
    const menu = () => ({ g: of(mesh(boxGeo(0.006, 0.21, 0.155), c.card), mesh(printed('card', 0.2, 0.147).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0.0035, 0, 0), R.print)), base: lying, h: 0.006, r: 0.1, size: 0.3, soft: true, flatX: true, name: 'menu', say: 'She knows it by heart' });
    const shaker = (m, name, say) => ({ g: of(mesh(new THREE.CylinderGeometry(0.019, 0.023, 0.062, 14).translate(0, -0.009, 0), m), mesh(new THREE.CylinderGeometry(0.014, 0.0195, 0.018, 14).translate(0, 0.031, 0), c.steel)), h: 0.08, r: 0.023, size: 0.3, metal: true, name, say }), salt = () => shaker(c.salt, 'salt', 'As if there were not enough salt here'), pepper = () => shaker(c.pepper, 'pepper', 'That tickles');
    const bottle = (m, name) => ({ g: of(mesh(new THREE.LatheGeometry([[0, -0.085], [0.028, -0.085], [0.031, -0.075], [0.031, 0.02], [0.024, 0.045], [0.014, 0.05], [0.004, 0.085], [0, 0.085]].map((q) => new THREE.Vector2(...q)), 18), m)), h: 0.17, r: 0.031, size: 0.45, soft: true, name, say: 'It stayed shut' });
    const napkins = () => ({ g: of(mesh(boxGeo(0.12, 0.012, 0.055).translate(0, -0.05, 0), c.steel), ...[-1, 1].map((s) => mesh(boxGeo(0.12, 0.09, 0.003).translate(0, -0.005, s * 0.026), c.steel)), mesh(boxGeo(0.114, 0.1, 0.044).translate(0, 0.006, 0), c.white)), h: 0.112, r: 0.055, size: 0.5, metal: true, name: 'napkins', say: 'Nobody was using them' });
    for (const [T, l] of [[REEF.free, [[-0.42, 0.27, menu(), 0.2], [0.44, -0.27, menu(), 2.9], [-0.09, -0.3, salt()], [0.0, -0.27, pepper()], [0.13, -0.31, bottle(c.yellow, 'mustard')]]], [REEF.near, [[0.44, 0.27, menu(), 0.1], [-0.42, -0.27, menu(), 3.3], [0.02, 0.29, napkins(), 0.1], [0.18, 0.31, bottle(c.red, 'ketchup')], [-0.13, 0.3, salt()]]]]) { const S = { y: TOP, x0: T.x - T.l / 2, x1: T.x + T.l / 2, z0: T.z - T.w / 2, z1: T.z + T.w / 2, out: sides }; for (const [x, z, o, yaw] of l) this.put(S, T.x + x, T.z + z, { ...o, yaw: yaw || 0, home: { x: T.x + x, z: T.z + z } }); } this.shade();
  }
  /** A table is wide: a push goes a little further than on a shelf. */
  nudged(o) { o.vx *= 1.25; o.vz *= 1.25; }
  markers() { return super.markers().filter((_, i) => i % 5 === 2).map((m) => ({ ...m, label: 'Things on a table' })); }
  update(dt) { const d = flat(this.cat.pos, this.k.o); this.root.visible = d < 60; super.update(dt); if (d > 60 && this.count) { this.count = 0; for (const t of this.list) this.back(t, t.home); this.sweep(); } }
}

/** The kayaks on the beach. Nobody is using them. */
class KayakSeat extends Toy {
  exit = 'Hop out';
  constructor(level, R) { super(level, 'reef'); this.boats = R.boats.map((b) => ({ ...b, pos: new V(b.x - Math.sin(b.yaw) * 0.24, b.y + 0.222 - Math.sin(b.up) * 0.24, b.z - Math.cos(b.yaw) * 0.24) })); this.marks = this.boats.map((b) => ({ pos: b.pos.clone().setY(b.pos.y + 0.3), label: 'A kayak' })); this.rest = 0; }
  markers() { return this.marks; }
  target(p) { if (this.rest > 0 || !p.grounded) return null; let best = null, bd = 1.25; for (const b of this.boats) { const d = flat(p.pos, b.pos); if (d < bd && Math.abs(p.pos.y - b.pos.y) < 0.7) { bd = d; best = b; } } return best && { pos: best.pos.clone().setY(best.pos.y + 0.2), label: 'Sit in the kayak', range: 1.6, act: () => this.#board(p, best) }; }
  #board(p, b) { this.b = b; this.t = 0; this.in = this.paid = false; this.from = p.pos.clone(); p.attach(this); this.game.audio.jump(); this.view = { yaw: b.yaw + Math.PI - 0.3, pitch: 0.2, dist: 3.1, look: b.pos.clone().setY(b.pos.y + 0.55) }; this.sea = b.pos.clone().add(tmp.set(Math.sin(b.yaw) * 40, 2, Math.cos(b.yaw) * 40)); }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.5, t), b = this.b, G = this.game; p.pos.lerpVectors(this.from, b.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.28; p.yaw = dampAngle(p.yaw, b.yaw, 9, dt); p.pose = u < 1 ? 'rise' : t < 7 ? 'sit' : 'loaf'; p.happy = 1; p.gaze = t > 1 ? this.sea : null; if (u >= 1 && !this.in) { this.in = true; G.audio.thud(); }
    if (t > 2.6 && !this.paid) { this.paid = true; if (!G.noted('rfkayak')) { G.note('rfkayak'); this.earn(3, 'Ready to go to sea', p.pos); } } return !(t > 0.8 && (input.hit('jump') || input.hit('act') || mv.mag > 0.5));
  }
  released(p) { p.gaze = null; this.rest = 0.8; const a = this.b.yaw; p.vel.set(Math.cos(a) * 1.6, 2.6, -Math.sin(a) * 1.6); }
  update(dt) { this.rest -= dt; }
}

/** Plates and glasses in front of those who eat: no part of any game, so they are one piece. */
function served(level, R) {
  const k = new TownKit(null, R.at), { paint } = level.town.mats, china = paint(0xf3f1ea, 0.25), glass = paint(0xcfe0de, 0.08), tea = paint(0x9a5a24, 0.12), lemon = paint(0xe6cf4a, 0.5), fish = paint(0xd9b98a, 0.6), rice = paint(0xc9a878, 0.9), leafy = paint(0x4f7a3a, 0.7), lobster = paint(0xd8583a, 0.4), steel = paint(0xb9bcbe, 2.3), y = TOP;
  const plate = (x, z) => { k.add(china, new THREE.LatheGeometry([[0, 0.004], [0.075, 0.004], [0.118, 0.018], [0.12, 0.021], [0.117, 0.021], [0.074, 0.009], [0, 0.009]].map((q) => new THREE.Vector2(...q)), 30), x, y, z); for (const o of [-0.15, 0.15]) k.add(steel, boxGeo(0.012, 0.003, 0.17), x + o, y + 0.003, z, 0, o * 0.4); }, cup = (x, z, m) => { k.add(glass, new THREE.CylinderGeometry(0.034, 0.028, 0.115, 18, 1, true), x, y + 0.058, z); k.add(m, new THREE.CylinderGeometry(0.031, 0.027, 0.085, 18), x, y + 0.047, z); }, lump = (m, x, z, a, b, c, ry) => k.add(m, new THREE.SphereGeometry(1, 14, 8).scale(a, b, c), x, y + 0.021, z, 0, ry);
  const pile = (m, x, z, n, r, s) => { for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / n); k.add(m, new THREE.SphereGeometry(s, 7, 5).scale(1.3, 0.7, 1), x + Math.cos(a) * q, y + 0.014 + s * 0.4 + (1 - q / r) * 0.014, z + Math.sin(a) * q, 0, a); } };
  { const x = REEF.pair.x + 0.36, z = REEF.pair.z + 0.24; plate(x, z); pile(leafy, x + 0.055, z - 0.045, 6, 0.03, 0.012); k.add(lemon, new THREE.CylinderGeometry(0.017, 0.017, 0.007, 14), x - 0.06, y + 0.018, z - 0.05, 0.3); cup(x - 0.24, z - 0.02, tea); } { const x = REEF.pair.x - 0.38, z = REEF.pair.z - 0.24; plate(x, z); pile(rice, x - 0.04, z, 22, 0.05, 0.008); lump(fish, x + 0.045, z + 0.01, 0.055, 0.014, 0.03, 0.5); cup(x + 0.23, z + 0.05, lemon); } { const x = REEF.sea.x + 0.38, z = REEF.sea.z + 0.24; plate(x, z); pile(rice, x + 0.03, z + 0.03, 20, 0.045, 0.008); lump(lobster, x - 0.03, z - 0.03, 0.06, 0.02, 0.028, -0.5); cup(x - 0.26, z - 0.04, tea); }
  k.finish(level.scene); level.fade(k.group, 0, 45);
}

export function reefToys(level, R) {
  if (!R) return []; const G = level.game, spot = (t, x = 0, z = 0) => { const p = R.k.world(t.x + x, 0, t.z + z); return { x: p.x, z: p.z }; }; served(level, R);
  level.log.add({ watch: true, id: 'o_key', act: 'reefporch', title: 'Between the boards', from: 'At the Coral Reef Bar & Grill', about: 'A guest on the porch has lost a room key. It slipped down through the floor, and nobody there is small enough to go after it.', begun: () => G.noted('rk0'), done: () => G.noted('rk2'), next: () => (G.noted('rk1') ? 'Take the key up to the guest at the sea end of the porch' : 'Dig in the sand under the porch'), marks: () => [G.noted('rk1') ? { ...spot(REEF.sea), near: 5, label: 'The guest' } : { ...spot(REEF.sea, -0.2, -0.3), near: 4, label: 'Under the porch' }] });
  return [OrderWindow, Beg, LostKey, Rail, LatticeScratch, TableThings, KayakSeat].map((K) => new K(level, R));
}
