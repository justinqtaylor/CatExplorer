import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { CATS } from '../../core/chooser.js';
import { POUNDS, burden } from '../beach/scale.js';
import { Toy } from '../toy.js';
import { Glow } from '../beach/glow.js';
import { aside, stand } from './crew.js';
import { HUG } from './figure.js';
import { Seat } from './talk.js';
import { lab } from './below.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';
import { PIP } from './dot.js';
import { SLIDES, certificate, slide } from './slides.js';

// Dr. Sen and the checkup. She stands behind the examination table. One thing comes after the other: the scale at the end of the table, a red dot on the floor, the microscope with one of the cat's own hairs, the chair on springs, and then the cat gets a certificate.
// lab_yes: she may be examined. lab_w, lab_d, lab_m, lab_c: weight, dot, microscope, chair. lab_done: she has the certificate.

const V = THREE.Vector3, a = new V(), b = new V(), PI = Math.PI, Y = DECK.lab.y;
const EXAM = lab('exam', 0, 0, 0), SEAT = lab('exam', -0.10, 0.815, -0.02).at, PLATE = lab('scale', 0, 0.873, 0).at, HALF = [0.21, 0.19], LOOK = lab('exam', 0.05, 1.18, 0.35).at;
export const PLACE = { deck: 'lab', on: [0, 8.12, 0.12], do: 'rest', voice: 205 };
export const WORDS = { who: 'The woman in the white coat', name: 'Dr. Sen', first: 'There you are. Hop up onto the table, please.', more: ['The seedlings over there are Hana\u2019s. The third tray won\u2019t grow, and I\u2019m trying to find out why.', 'The big computer is always warm on top. There\u2019s a blanket on it.', 'Matti came by this morning, and he\u2019s eating well and sleeping.'], float: ['Everything in here is strapped down or locked away. I checked it twice.', 'I\u2019ve got one foot under the table, and that\u2019s enough.'] };
const SAY = {
  hello: ['Good, you came. I\u2019m Dr. Sen, and I look after everybody\u2019s health on board.', 'Everybody gets a checkup once a year. I don\u2019t have a file for you yet.'], ask: 'May I examine you?', yes: ['Good, we\u2019ll start with your weight. The scale is right here, at the end of the table.'], no: ['All right, I\u2019m here all day.'],
  w: ['The scale is right here, at the end of the table. Step on it and hold still for a moment.'], d: ['The red dot\u2019s on the floor, on the side toward the door. Catch it three times.'], m: ['Your hair is still under the microscope, over on the bench.'],
  c: ['There\u2019s only the chair left. It swings back and forth on its springs, and the heavier you are, the slower it goes.', 'But it only runs freely while the engines rest.'], call: 'Should I ask Tomek to stop them?', calls: ['Tomek? Could you stop the engines for a few minutes, please?'], wait: ['All right, tell me when you\u2019re ready.'], soon: ['The engines are about to rest. Go over to the chair and hold on to it.'],
  cert: ['That\u2019s everything, and you\u2019re a healthy cat.', 'I\u2019ve written it all down for you, and thank you for holding still.'],
  after: ['Your file is in the top drawer now.', 'You can use the microscope whenever you like. I\u2019ve left a few slides next to it.', 'Matti came by this morning, and he\u2019s eating well and sleeping.', 'The seedlings over there are Hana\u2019s. The third tray won\u2019t grow, and I\u2019m trying to find out why.', 'The big computer is always warm on top. There\u2019s a blanket on it.'],
};
export const CARD = () => ({ id: 'sen', name: 'A complete checkup', hint: 'In the laboratory. Dr. Sen is behind the examination table, straight across from the door to the shaft', cap: 24, got: 0 });

/** What she weighs, in pounds, with what she wears and what she has in her mouth */
export const weight = (G) => (POUNDS[G.who] || CATS[G.who]?.pounds || 10) + burden(G).reduce((n, [k]) => n + k, 0);

/** What she does, called by crew.js: she looks at the cat and makes notes. s.points: where she points with her pen */
function examines(s, dt, n, f) {
  if (!s.board) { s.board = s.thing('board'); f.group.add(s.board); s.u = 0; s.pen = f.pen(s.thing('pencil')); s.dot = 0; } const busy = !aside(s, dt, n, f); f.bow = 0.04; f.rise = 0.10 * n + Math.sin(s.t * 0.5 + 1) * 0.015 * n; s.u = (s.u + dt / 11) % 1; s.dot = damp(s.dot, s.points && busy ? 1 : 0, 6, dt);
  s.board.position.set(0.1, 1.10 + f.rise, 0.33); s.board.rotation.set(0.95, 0.12, 0, 'YXZ'); { const H = HUG.board, Q = s.board.quaternion, to = ([i, o, d], e = 0, z = 0) => b.set(e - i, -d, z - o).applyQuaternion(Q); f.hugs = 'board'; s.hand('L', a.copy(to([H.at[0], H.at[1], H.at[2] + 0.045], 0.12, -0.004)).add(s.board.position), to(H.z).toArray(), to(H.y).toArray(), [0.4, 0.4, 0.2]); } if (!busy) return;
  if (s.dot > 0.05) { const t = f.local(s.points || s.pointed, b); (s.pointed ||= new V()).copy(s.points || s.pointed); const l = Math.max(0.3, Math.hypot(t.x + 0.2, t.z)), x = (t.x + 0.2) / l, z = t.z / l; s.hand('R', a.set(-0.02, 1.11, 0.26).lerp(b.set(-0.20 + x * 0.34, 1.12, 0.16 + z * 0.34), s.dot), [x, -0.35 * s.dot, z], [0.1, 1, 0.3], [0.7, 0.7, 0]); }
  else { const w = smooth(0.35, 0.40, s.u) * smooth(0.95, 0.9, s.u), row = Math.floor(s.u * 26) % 4; const Q_ = s.board.quaternion; /* along the lines of the sheet */ a.set(-0.02 + 0.05 * w * Math.sin(s.t * 1.7), 0.05 - row * 0.012 * w + 0.003 * w * Math.sin(s.t * 12), -0.008 - 0.02 * (1 - w)).applyQuaternion(Q_).add(s.board.position); s.scribe(a.clone(), b.set(0, 0, -1).applyQuaternion(Q_).toArray(), b.set(0.62, 0.78, 0).applyQuaternion(Q_).toArray()); if (!f.look && w > 0.5) f.look = f.world(b.set(0.06, 1.12, 0.36)); }
  stand(s, n, f);
}

/** Digits on the small screen of the scale: what stands on it, and 0.0 while nothing weighs anything */
class Screen {
  constructor() { const c = (this.c = document.createElement('canvas')); c.width = 270; c.height = 98; this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.was = null; this.m = new THREE.Mesh(new THREE.PlaneGeometry(0.222, 0.0806), new THREE.MeshBasicMaterial({ map: this.t, toneMapped: false })); this.m.name = 'number on the scale'; this.m.userData.noWall = true; this.show('0.0'); }
  show(t) { if (t === this.was) return; this.was = t; const x = this.c.getContext('2d'); x.fillStyle = '#04120c'; x.fillRect(0, 0, 270, 98); x.textBaseline = 'middle'; x.textAlign = 'right'; x.font = '700 74px "Courier New", monospace'; x.shadowColor = '#37e08a'; x.shadowBlur = 9; x.fillStyle = '#5ff0a4'; x.fillText(t, 192, 54); x.font = '700 34px "Courier New", monospace'; x.fillText('lb', 250, 66); this.t.needsUpdate = true; }
}

/** The red dot from her pen, on the floor between the table and the door. Three times */
class Reflex {
  constructor(level, own) {
    this.level = level; this.own = own; this.n = 0; this.k = 0; this.a = 0; this.r = 5.4; this.t = 1.5; this.go = null; this.off = 0; this.pos = new V(0, Y + 0.006, 5.4); const S = level.scene; this.pip = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-PI / 2), new THREE.ShaderMaterial({ ...PIP, transparent: true, depthWrite: false, uniforms: { uK: { value: 0 } } })); this.pip.scale.setScalar(0.07); this.pip.renderOrder = 5; this.pip.userData.noWall = true; this.pip.visible = false; S.add(this.pip); this.glow = new Glow(S, [2.6, 0.16, 0.06], { r: 0.15, least: 0.014, k: 0.75 });
  }
  get on() { const o = this.own, D = this.level.drift; return o.step === 'd' && o.ready && D.phase === 'way' && !this.level.cat.host; }
  #run(far = 1) { const p = this.level.cat.pos, w = Math.atan2(p.x, p.z), away = Math.sign(this.a - w) || 1; let to = this.a + (Math.random() < 0.7 ? away : -away) * (0.18 + Math.random() * 0.26) * far; if (Math.abs(to) > 0.36) to = -Math.sign(to) * Math.random() * 0.2; this.go = { t: 0, a: this.a, r: this.r, to, n: 4.75 + Math.random() * 1.6, T: 0.34 + Math.abs(to - this.a) * 0.9 }; }
  target(p) { if (!this.on || this.k < 0.6 || p.host) return null; const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z); return d > 2.5 || Math.abs(p.pos.y - Y) > 0.7 ? null : { pos: this.pos, label: 'Catch the red dot', range: 2.5, weight: -0.9, pounce: true, act: () => { p.swat(); if (d < 0.95) this.#caught(); } }; }
  #caught() { if (this.off > 0) return; this.n++; this.off = 1.4; this.go = null; const G = this.level.game; G.audio.tone({ f: 1320, f1: 990, t: 0.09, g: 0.035, delay: 0.1, wet: 1 }); this.own.caught(this.n, this.pos.clone()); }
  update(dt) {
    const p = this.level.cat, on = this.on && !(this.off > 0); this.off = Math.max(0, this.off - dt); this.k = damp(this.k, on ? 1 : 0, on ? 7 : 16, dt); const seen = this.k > 0.02; this.pip.visible = seen; this.glow.at(b.copy(this.pos).setY(Y + 0.05), on, dt); if (!seen && !on) return; const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z), T = this.level.time;
    if (this.go) { const g = this.go, u = smooth(0, 1, (g.t += dt) / g.T); this.a = g.a + (g.to - g.a) * u; this.r = g.r + (g.n - g.r) * u; if (g.t >= g.T) { this.go = null; this.t = 1.5 + Math.random() * 1.2; this.shy = 0; } } else if (on && !p.lunging) { this.t -= dt; this.shy = d < 0.8 ? (this.shy || 0) + dt : 0; if (this.t < 0 || this.shy > 0.22) this.#run(this.shy ? 1.3 : 1); }
    const j = this.go ? 0 : 0.010, w = this.a + Math.sin(T * 2.3) * j * 0.4, r = this.r + Math.sin(T * 7.3) * j; this.pos.set(Math.sin(w) * r, Y + 0.006, Math.cos(w) * r); this.pip.position.copy(this.pos); this.pip.material.uniforms.uK.value = this.k;
    if (on && this.k > 0.5) { const q = p.front(b, 0.3), m = Math.hypot(q.x - this.pos.x, q.z - this.pos.z); if (p.pos.y - Y < 0.45 && m < 0.42 && (p.lunging || p.swatT > 0)) this.#caught(); }
  }
}

export class Sen extends Seat {
  constructor(level, room) {
    super(level, 'sen', null, SEAT, EXAM.yaw + 0.30, { yaw: PI - 0.62, pitch: 0.12, dist: 2.0, dip: 0.2, fov: 46, look: LOOK }); const G = this.game; this.room = room; this.screen = new Screen(); this.reflex = new Reflex(level, this); this.n = 0; this.held = 0; this.shown = 0; this.wait = 0; this.lines = null; this.i = 0;
    level.log.add({ id: 'ship:checkup', title: 'A complete checkup', from: 'Dr. Sen', act: 'sen', about: 'Everybody on board gets a checkup once a year, and Dr. Sen doesn\u2019t have a file for you yet. She\u2019d like to change that.', begun: () => G.noted('lab_yes'), done: () => G.noted('lab_done'), offer: () => G.noted('lab_ask') && !G.noted('lab_yes'), take: () => this.#yes(), count: () => [this.count, 4], next: () => this.#next()[0], marks: () => { const k = level.lead(...this.#next().slice(1)); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.2, label: k.label }]; } });
  }
  /** Which part comes next: '' before she has said yes, 'z' for the certificate, and null when all of it is over */
  get step() { const h = (k) => this.game.noted('lab_' + k); return h('done') ? null : !h('yes') ? '' : !h('w') ? 'w' : !h('d') ? 'd' : !h('m') ? 'm' : !h('c') ? 'c' : 'z'; }
  get count() { return ['w', 'd', 'm', 'c'].filter((k) => this.game.noted('lab_' + k)).length; }
  /** Nobody is just telling her about the next part */
  get ready() { return !(this.wait > 0) && !this.soul?.talks; }
  #next() {
    const at = SEAT.clone().setY(SEAT.y + 0.3); switch (this.step) {
      case 'w': return ['Step onto the scale at the end of the examination table and hold still', PLATE.clone().setY(PLATE.y + 0.2), 'The scale']; case 'd': return ['Catch the red dot three times. It\u2019s on the floor, between the table and the door', this.reflex.pos.clone().setY(Y + 0.4), 'The red dot'];
      case 'm': return ['Look at your own hair under the microscope. It\u2019s on the long bench under the shelves with the bottles', this.room.lens.eye.clone(), 'The microscope on the bench'];
      case 'c': return this.level.drift.floating ? ['Hold on to the chair on the rails', this.room.chair.pos.clone(), 'The chair on the rails'] : ['Sit down with Dr. Sen. She\u2019ll have the engines stopped, and then you hold on to the chair on the rails', at, 'Dr. Sen']; default: return ['Go back to Dr. Sen at the examination table', at, 'Dr. Sen'];
    }
  }
  async join(group) {
    const o = this.screen.m, k = lab('scale', 0, 1.164, 0.22), g = new THREE.Group(), i = new THREE.Group(); g.position.copy(k.at); g.rotation.y = k.yaw; i.rotation.x = 0.16; o.position.z = -0.0262; o.rotation.y = PI; i.add(o); g.add(i); group.add(g); const s = await this.level.crew.join('sen', PLACE, examines, WORDS, WORDS); this.soul = s; return s;
  }
  #yes() { this.game.note('lab_yes'); this.level.log.began('ship:checkup'); this.level.log.follow?.('ship:checkup'); }

  // ---- on the table
  heard(t) { if (t === SAY.hello[0]) { this.game.note('met_sen'); this.level.log.ended('ship:lab'); } if (t === SAY.calls[0]) this.rings = true; }
  greet() {
    const G = this.game, D = this.level.drift, bye = () => { this.bye = true; }, L = G.noted('met_sen') ? [] : [...SAY.hello], k = this.step; this.lines = null; if (k === null) return this.talk([SAY.after[this.i++ % SAY.after.length]], bye); if (k === '') { G.note('lab_ask'); return this.talk([...L, { ask: SAY.ask, answers: [{ label: 'Hold still', then: () => { this.#yes(); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }], bye); }
    if (k === 'z') return this.talk(SAY.cert, () => { this.gives = true; this.bye = true; }); if (k !== 'c') return this.talk(SAY[k], bye); if (D.phase !== 'way') return this.talk(SAY.soon, bye); this.talk([...SAY.c, { ask: SAY.call, answers: [{ label: 'Yes', then: () => SAY.calls }, { label: 'Not yet', then: () => SAY.wait }] }], bye);
  }
  /** To the scale it is only one hop */
  off(p) { if (this.step !== 'w' || !this.bye) return super.off(p); b.copy(PLATE).sub(p.pos); p.yaw = Math.atan2(b.x, b.z); p.vel.set(b.x * 3.6, 2.4, b.z * 3.6); return false; }
  gone() { if (this.rings) { this.rings = false; this.level.later(0.6, () => { this.level.sound.speaker(); this.level.drift.ring(); }); } if (this.gives) { this.gives = false; this.level.later(0.4, () => this.#gives()); } }
  #gives() {
    const G = this.game; if (this.step !== 'z') return; G.note('lab_done'); G.keep('health'); this.earn(5, 'A healthy cat', SEAT.clone().setY(SEAT.y + 0.6)); G.found({ icon: 'health', title: 'Your health certificate', text: 'Dr. Sen has signed it.', art: `<img class="pass" alt="" src="${certificate(CATS[G.who]?.name || 'The cat', this.kilo || weight(G).toFixed(1))}">`, read: 'A health certificate. Result: a healthy cat.', then: () => { G.audio.fanfare?.(); this.level.log.ended('ship:checkup'); } });
  }

  // ---- what she says about it, without being asked, because she is just examining her
  tells(list, wait = 0.5) { this.lines = [...list]; this.gap = wait; this.wait = wait + 0.1; }
  #talks(dt) {
    if (!this.lines) { this.wait = Math.max(0, this.wait - dt); return; } if ((this.gap -= dt) > 0) return; if (!this.lines.length) { this.lines = null; this.wait = 0.3; return; } const s = this.soul, C = this.level.crew, G = this.game; if (G.state !== 'play') return; if (s.near > 11 || !this.room.here) { this.lines = null; return; } if (G.hud.open || s.talks || C.list.some((k) => k !== s && k.word > 0) || (this.cat.host && this.cat.host !== this.level.drift.paddler && !this.cat.host.holds)) { this.gap = 0.4; return; }
    s.met = true; s.said ||= 1; G.note('cr_sen'); this.gap = s.say(this.lines.shift()) + 0.8; this.wait = 1; C.quiet = Math.max(C.quiet, this.gap + 4); s.gaze = 3;
  }
  caught(n, at) { const G = this.game; this.earn(2, ['Got it', 'And again', 'Three out of three'][Math.min(2, n - 1)], at); if (n < 3) return; G.note('lab_d'); this.level.log.moved('ship:checkup'); this.tells(['Three out of three, so there\u2019s nothing wrong with your reflexes.', 'Next is the microscope, over there on the long bench. I\u2019ve put one of your hairs under it.'], 0.8); }
  hair() { const G = this.game; if (this.step !== 'm') return; G.note('lab_m'); this.level.log.moved('ship:checkup'); this.earn(4, 'Your own hair', this.room.lens.eye.clone().setY(this.room.lens.eye.y + 0.3)); this.tells(['That\u2019s what a healthy hair looks like.', 'There\u2019s one thing left, the chair on the rails. Sit down here with me when you\u2019re ready for it.'], 0.9); }
  swung(w) { const G = this.game; if (this.step !== 'c') return; G.note('lab_c'); this.level.log.moved('ship:checkup'); this.earn(5, `${w} pounds`, this.room.chair.pos.clone().setY(this.room.chair.pos.y + 0.6)); this.kilo = w; this.tells([`${w} pounds. The scale on the table was right, then.`, 'That was the last one. Come back to the table when the engines are running again.'], 0.8); }

  // ---- the scale
  #weighs(dt) {
    const p = this.cat, D = this.level.drift, G = this.game, r = EXAM.yaw, dx = p.pos.x - PLATE.x, dz = p.pos.z - PLATE.z, c = Math.cos(r), s = Math.sin(r), on = !p.host && p.grounded && Math.abs(p.pos.y - PLATE.y) < 0.06 && Math.abs(dx * c - dz * s) < HALF[0] + 0.09 && Math.abs(dx * s + dz * c) < HALF[1] + 0.12, w = on ? weight(G) : 0;
    this.v = (this.v || 0) + ((w - this.shown) * 70 - (this.v || 0) * 9) * Math.min(dt, 0.03); this.shown = clamp(this.shown + this.v * Math.min(dt, 0.03), 0, 99); this.screen.show((D.floating ? 0 : this.shown).toFixed(1)); this.held = on && Math.abs(this.shown - w) < 0.06 ? this.held + dt : 0; if (!on) this.beep = false; if (this.held < 0.5 || this.beep) return;
    this.beep = true; const l = w.toFixed(1), m = burden(G).map((q) => q[1]), more = !m.length ? '' : `, with ${m.length > 1 ? `${m.slice(0, -1).join(', ')} and ${m.at(-1)}` : m[0]}`; G.audio.tone({ f: 1320, t: 0.12, g: 0.05 }); if (this.step !== 'w') { G.hud.hint(`${CATS[G.who]?.name || 'The cat'} weighs ${l} pounds${more}`, 4); return; }
    G.note('lab_w'); this.kilo = l; this.level.log.moved('ship:checkup'); this.earn(4, `${l} pounds`, PLATE.clone().setY(PLATE.y + 0.5)); this.tells([`${l} pounds${more}, and that\u2019s a good weight for a cat.`, 'Now your reflexes. There\u2019s a red dot on the floor, so catch it three times.'], 0.7);
  }

  target(p) {
    const s = this.soul, D = this.level.drift; if (!s || this.level.asking || this.level.parting) return null; const dot = this.reflex.target(p); if (dot) return dot; if (p.host || this.rest > 0 || D.phase !== 'way') return null; const o = this.seat, e = Math.hypot(o.x - p.pos.x, o.z - p.pos.z); if (e > 1.55 || Math.abs(p.pos.y - o.y) > 1.2 || (this.step === 'w' && Math.abs(p.pos.y - PLATE.y) < 0.1 && this.held > 0)) return null;
    const met = this.game.noted('met_sen'); return { pos: o, label: met ? 'Sit down with Dr. Sen' : 'Hop up onto the table', range: 1.9, weight: met ? 0.2 : -0.6, act: () => this.sit(p) };
  }
  update(dt) { super.update(dt); const s = this.soul; if (!s) return; this.reflex.update(dt); s.points = this.reflex.k > 0.3 && this.step === 'd' ? this.reflex.pos : null; this.#weighs(dt); this.#talks(dt); }
  markers() { const s = this.soul; if (!s || this.step === null) return []; return [this.level.lead(...this.#next().slice(1))]; }
}

/** The microscope. She stands beside it on the bench and looks into it. First there is one of her own hairs, and after that whatever lies beside it */
export class Lens extends Toy {
  constructor(level, sen) { super(level, 'lens'); this.sen = sen; const k = lab('bench', -0.12, 0.902, -0.20), e = lab('bench', -0.55, 1.31, -0.10); this.on = k.at; this.eye = e.at; this.yaw = Math.atan2(e.at.x - k.at.x, e.at.z - k.at.z); const f = lab('bench', 0, 0, 0).face; this.view = { yaw: f + 0.45, pitch: 0.16, dist: 1.5, dip: 0.2, fov: 44, look: lab('bench', -0.35, 1.16, -0.1).at }; this.exit = 'Step back'; this.rest = 0; this.i = 0; }
  target(p) { if (p.host || this.rest > 0 || this.level.drift.floating || !this.game.noted('met_sen')) return null; const d = Math.hypot(p.pos.x - this.on.x, p.pos.z - this.on.z); return d > 1.6 || p.pos.y > Y + 1.3 ? null : { pos: this.eye, label: 'Look into the microscope', range: 2, weight: this.sen.step === 'm' ? -0.8 : 0.1, act: () => { this.from = p.pos.clone(); this.t = 0; this.seen = this.free = false; p.attach(this); this.game.audio.jump(); } }; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.45, t); p.pos.lerpVectors(this.from, this.on, u); p.pos.y += Math.sin(u * PI) * (0.1 + Math.abs(this.on.y - this.from.y) * 0.3); p.yaw += Math.atan2(Math.sin(this.yaw - p.yaw), Math.cos(this.yaw - p.yaw)) * Math.min(1, dt * 9); p.pose = t < 0.45 ? 'rise' : 'stand'; (p.gaze ||= new V()).copy(this.eye);
    if (t > 1.3 && !this.seen) { this.seen = true; const G = this.game, mine = this.sen.step === 'm' || !this.i, k = mine ? 0 : 1 + ((this.i - 1) % (SLIDES.length - 1)), S = SLIDES[k]; this.i = mine ? 1 : this.i + 1; G.audio.tick?.(1); G.found({ icon: 'glass', title: S.title, text: S.text, art: `<img class="pass" alt="" src="${slide(k, G.who)}">`, read: `${S.title}. ${S.text}`, then: () => { if (mine) this.sen.hair(); } }); }
    if (mv.mag < 0.2) this.free = true; return !((this.seen && t > 2.6) || (t > 0.5 && (input.hit('jump') || (this.free && mv.mag > 0.4))));
  }
  released(p) { p.gaze = null; this.rest = 0.8; } update(dt) { this.rest -= dt; } markers() { return []; }
}

/** The chair on the rails: a seat between two long springs. Whoever holds on to it swings with it while the engines rest, and from the time one swing takes it knows how heavy they are */
export class Chair extends Toy {
  constructor(level, sen) { super(level, 'swing'); this.sen = sen; this.holds = true; this.exit = 'Let go'; this.k = lab('swing', 0, 0.23, 0); this.x = 0; this.v = 0; this.pos = this.k.at.clone().setY(this.k.at.y + 0.15); this.rest = 0; this.count = 0; }
  join(group) {
    const g = (this.g = new THREE.Group()), P = this.level.picture, s = (this.s = P.piece('swingseat', 'lab')); s.matrixAutoUpdate = true; g.position.copy(this.k.at); g.rotation.y = this.k.yaw; const c = (this.c = new THREE.Group()); c.add(s); g.add(c); this.coils = [-1, 1].map((w) => { const m = P.piece('spring', 'lab'), o = new THREE.Group(); m.matrixAutoUpdate = true; o.add(m); o.position.set(0, 0.03, w * 0.93); o.userData.w = w; g.add(o); return o; });
    const d = lab('swing', 0.37, 1.12, 0.848), h = (this.hand = new THREE.Mesh(new THREE.PlaneGeometry(0.007, 0.10).translate(0, 0.038, 0), new THREE.MeshStandardMaterial({ color: 0x8a1a10, roughness: 0.6, side: THREE.DoubleSide }))); h.position.copy(d.at); h.rotation.set(0, d.yaw + PI, 0); h.userData.noWall = true; group.add(h); group.add(g); this.#sets();
  }
  #sets() { this.c.position.z = this.x; for (const o of this.coils) { const w = o.userData.w, l = 0.93 - w * this.x - 0.20; o.scale.set(1, 1, l); o.rotation.y = w > 0 ? PI : 0; } }
  target(p) { const D = this.level.drift, fly = p.host === D.paddler; if ((p.host && !fly) || this.rest > 0 || !this.game.noted('met_sen')) return null; const d = fly ? D.paddler.c.distanceTo(this.pos) : Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); if (d > 1.35 || p.pos.y > Y + 2) return null; if (fly) return D.phase === 'drift' && D.left > 4 ? { pos: this.pos, label: 'Hold on to the chair', range: 1.7, weight: -0.6, act: () => this.#takes(p) } : null; return { pos: this.pos, label: 'Give the chair a push', range: 1.6, weight: 0.4, act: () => { p.swat(); this.rest = 1.2; this.level.later(0.13, () => { this.v += 0.9; this.game.audio.creak?.(); if (this.sen.step === 'c') this.sen.tells(['It gets stuck as soon as somebody sits on it. The engines have to rest first.'], 0.4); }); } }; }
  #takes(p) { const U = this.level.drift.paddler; this.from = U.c.clone().setY(U.c.y - 0.3); this.t = 0; this.count = 0; this.w = weight(this.game); this.T = 0.92 * Math.sqrt((this.w + 3) / 12.5); this.x0 = this.x; this.up = this.game.player.model.group.quaternion.clone(); p.release(); p.model.paddle = 0; p.attach(this); this.game.audio.tone({ f: 170, f1: 120, t: 0.1, g: 0.08, type: 'triangle' }); }
  control(dt, p, input) {
    const D = this.level.drift, t = (this.t += dt), u = smooth(0, 0.7, t), G = this.game, w = t - 1.3; this.g.updateMatrixWorld(true); if (w < 0) { this.x = this.x0 + (0.42 - this.x0) * smooth(0.5, 1.3, t); this.v = 0; } else { const was = Math.floor(w / this.T); this.x = 0.42 * Math.cos((w / this.T) * 2 * PI) * Math.exp(-w * 0.03); const n = Math.floor((w + dt) / this.T); if (n > was && this.count < 5) { this.count = n; G.audio.tone({ f: 880, t: 0.06, g: 0.04 }); if (n >= 5) { const l = this.w.toFixed(1); G.audio.tone({ f: 1320, t: 0.16, g: 0.05, delay: 0.1 }); if (this.sen.step === 'c') this.sen.swung(l); else G.hud.hint(`Five swings. ${CATS[G.who]?.name || 'The cat'} weighs ${l} pounds in the chair, too`, 4); } } }
    this.hand.rotation.z = -clamp(w / (5 * this.T)) * 4.6 + 2.3; a.set(0, 0.125, this.x); this.g.localToWorld(a); p.pos.lerpVectors(this.from, a, u); p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; p.yaw += Math.atan2(Math.sin(this.k.yaw + PI / 2 - p.yaw), Math.cos(this.k.yaw + PI / 2 - p.yaw)) * Math.min(1, dt * 7); p.pose = t < 0.7 ? 'float' : 'stalk'; if (D.phase !== 'drift') return D.phase === 'back' && D.weight < 0.6 ? true : this.#off(p); if (t > 0.9 && (input.hit('jump') || input.hit('act'))) return this.#off(p); if (this.count >= 5 && w > 5 * this.T + 0.5) return this.#off(p); return true;
  }
  #off(p) { const D = this.level.drift, y = this.k.yaw + PI / 2; if (D.phase === 'drift') { D.paddler.begin(p); D.paddler.v.set(Math.sin(y) * 0.5, 0.45, Math.cos(y) * 0.5); this.rest = 1.5; return true; } p.release(Math.sin(y) * 1.8, 1.6, Math.cos(y) * 1.8); return true; }
  released() { this.rest = 1.2; this.v = 0; }
  update(dt) { this.rest -= dt; if (!this.g || this.cat.host === this) { if (this.g) this.#sets(); return; } const h = Math.min(dt, 0.03); this.v += (-this.x * 46 - this.v * (this.level.drift.floating ? 0.5 : 2.2)) * h; this.x = clamp(this.x + this.v * h, -0.55, 0.55); this.#sets(); }
  markers() { return []; }
}
