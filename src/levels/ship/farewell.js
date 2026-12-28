import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { aside, stand } from './crew.js';
import { DECK, P, STEP, level as floorAt, where } from './plan.js';
import { place } from './furnish.js';
import { Tern } from './tern.js';

// The farewell. The man with the little ship flies out to look at his small light, and everybody has come up to the commons. What it is all about is in MYSTERY.md.
// She may do what she likes meanwhile. Whatever is said or happens next waits until she is in the commons and nobody else has her. Only he does not wait: once he has said goodbye he goes, with her or without her.
// It is set up while nobody looks, and goes on from the last of these after a reload: fare1 it has begun, fare2 the engines have rested, fare3 he is gone, fare4 the shuttle has passed, farewell it is over, fare5 the captain has said so.

const V = THREE.Vector3, PI = Math.PI, Y = DECK.commons.y, PANE = new V(0, Y + P.window.y, P.hull + 0.3), v = new V(), w = new V(), U = new V(0, 1, 0), wait = (secs) => (dt) => (secs -= dt) < 0;
/** Where they stand: [x, z, which way]. Four of them lean on the backs of the two sofas, and hold on there when nothing has weight. The girl is next to the round window */
const STAND = { bench: [2.62, 9.95, -PI / 2], walk2: [2.62, 10.95, -PI / 2], rack: [-2.62, 9.95, PI / 2], walk1: [-2.62, 10.95, PI / 2], juno: [0.95, 11.62, 0] };
/** And where two of them have sat down later, on the forms at the long table: [side, how far out, along], and whether they look out */
const LATER = { bench: [[1, 7.86, 0.75], true], rack: [[1, 9.44, 1.05], false] };
/** His ways through the ship */
const arc = (from, to) => { const l = []; for (let i = 0; i <= 6; i++) { const k = ((from + ((to - from) * i) / 6) * PI) / 180; l.push([Math.sin(k) * 2.8, Math.cos(k) * 2.8]); } return l; };
const WAYS = { start: [-6.75, 6.2], board: [[-6.75, 6.2], [-5.7, 5.5], [-4.2, 5.45], [-2.95, 6.1], [-2.7, 7.1], [-3.34, 7.78]], glass: [[-3.34, 7.78], [-2.5, 8.35], [-1.1, 8.9], [-0.35, 9.8], [-0.1, 10.7], [0.1, 11.25]], out: [[0.1, 11.25], [-0.2, 10.5], [-0.3, 9.4], [-0.8, 8.0], [-0.85, 6.9], [-0.45, 5.4], [0, 4.4], ...arc(0, 148), [1.45, -2.76]], lift: [[1.45, -2.76], [0.8, -2.78], [-0.08, -2.82]], hold: [[-0.08, -2.82], [0.8, -2.78], [1.45, -2.76], ...arc(148, 0), [0, 4.4], [1.4, 4.75], [3.2, 4.1], [4.9, 1.9], [6.4, 0.6], [7.6, -0.5], [7.72, -1.35]] };
const SAY = {
  now: 'You are just in time. Matti flies out today, to look at his small light.', soup: 'Bean soup. It is hot until tomorrow.', cold: 'I will be back before it is cold.', list: 'One shuttle, one man, back tonight. That is how it is on my list.',
  pieces: 'Do not touch the pieces.', minute: 'In March you wanted to be back in a minute.', early: 'That one is early.', her: 'I have been over her twice. Bring her back as she is.', is: 'As she is.', grows: 'Write down what grows there.', all: 'Every leaf.',
  which: 'How will I know which light is you?', wink: 'When I fly past the window I will wink twice with the lamp.', lay: 'You lay on it. Now I am going to look whether it is warm.', half: 'We will finish the map when I am back.', board: 'The map hangs on the board next to the door, in case somebody wants to know where I am.',
  past: 'I have to get past you.', far: 'This is as far as you go. Upstairs at the round window, that is the best place.', come: 'Come to the window. He will be here in a minute.', wait: 'Come here and wait with me.', there: 'There he is.', twice: 'Twice. That was him.', back: 'He was going to wink on the way back, too.', lost: ['We have lost Tern 1, and Matti was on board.', 'Nobody has to be alone tonight.'],
};
/** One quiet sentence from everybody afterwards. The rest of the story gives them new ones */
const LAST = {
  bench: 'I was over her twice. Twice.', rack: 'Sixty-one. I have to change the list, and I cannot.', table1: 'Nobody has sat down in his place.', table2: 'You can stay here tonight, if you like.', cup: 'My tea is cold. I had not noticed.', sofa: 'I have read the same page all evening.', chess: 'It is still his move.', walk1: 'I do not know where I was going.', walk2: 'I have watered everything twice today.',
  captain: 'I gave him the shuttle. I would like to know what I did not see.', watch: 'I wrote it down. That is all I can do up here.', renzo: 'There is still some of his soup.', juno: 'I can see the window from here. In case.',
};

// ---- what they do there
const both = (s, x, y, z) => { s.edge('L', x, y, z); s.edge('R', -x, y, z); };
/** Stands with the others. s.rail: [how high, how far away] there is an edge to hold on to */
function guest(s, dt, n, f) {
  f.rise = 0.12 * n + Math.sin(s.t * 0.6) * 0.012 * n; if (s.step > 0) { f.bow = 0; f.play(s.pace > 0.3 ? 'walk' : 'slow'); s.way = s.step; s.step = 0; s.let('L'); s.let('R'); stand(s, n, f); }
  else if (!aside(s, dt, n, f)) { const on = s.rail && Math.abs(wrapAngle(f.yaw - s.railed)) < 0.2; f.bow = on ? 0.27 * (1 - n) : 0; f.play('rest'); if (on && !s.flask) both(s, 0.27, s.rail[0], s.rail[1]); else { s.let('R'); if (on && n > 0.05) s.edge('L', 0.2, s.rail[0], s.rail[1]); else s.let('L'); } stand(s, n, f); }
  if (s.flask) s.hand('R', v.set(-0.25, 1.0 + f.rise, 0.21), [0.32, 0.05, 0.95], [-0.95, 0.05, 0.3], [0.62, 0.62, 0.05]);
}
/** The girl at the window. She lets go, as always, and later she waves */
function child(s, dt, n, f) {
  const D = s.level.drift, up = D.phase === 'drift'; s.up = damp(s.up || 0, up ? 1 : 0, up ? 0.35 : 1.7, dt); if (!D.floating) s.up *= Math.exp(-6 * dt); const u = s.up; f.back = 0; if (!aside(s, dt, n, f)) f.play('rest'); f.rise = u * (0.42 + Math.sin(s.t * 0.4) * 0.06); f.side = Math.sin(s.t * 0.27) * 0.10 * u; f.bow = 0; f.tip.setFromEuler(s.lies ||= new THREE.Euler()); s.lies.set(0.16 * n + Math.sin(s.t * 0.33) * 0.10 * n, Math.sin(s.t * 0.21) * 0.2 * n, Math.sin(s.t * 0.29 + 1) * 0.14 * n);
  const h = (s.wave = damp(s.wave || 0, s.waves ? 1 : 0, 4, dt)), e = f.S.eyes.y; if (h > 0.03) { const x = Math.sin(s.t * 6.4); s.hand('R', v.set(-0.25 + 0.07 * x, e * 0.72 + (e * 0.36) * h, 0.16), [0.32 * x, 1, 0.12], [0, 0.1, -1], [0.1, 0.15, 0.5]); } else s.let('R'); s.let('L'); if (n > 0.03) { const y = f.rise * 0.92, t = s.t * 0.7; s.foot('L', 0.08, y + Math.sin(t) * 0.05 * n, -0.10 * n, 0.5 * n); s.foot('R', -0.09, y + 0.12 * n + Math.sin(t + 1.5) * 0.05 * n, -0.22 * n, 0.6 * n); } else s.feet(false);
}
/** Has sat down at the long table, with both hands on it */
function sitter(s, dt, n, f) { f.play('table'); f.rise = 0.08 * n; f.bow = 0.17; s.hand('L', v.set(0.17, 0.772 + f.rise, 0.36), [-0.62, 0, 0.8], [0, 1, 0], [0.16, 0.25, 0.4]); s.hand('R', v.set(-0.15, 0.775 + f.rise, 0.39), [0.7, 0, 0.72], [0, 1, 0], [0.16, 0.25, 0.4]); s.feet(false); if (!f.look) f.look = f.world(w.set(0, 0.76, 0.7)).clone(); }

/** Somebody without weight, seen from the side of a lamp: no edges, no face */
function shade() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); x.shadowColor = '#fff'; x.shadowBlur = 7; x.shadowOffsetX = 400; x.translate(-400, 0); /* only its shadow is in the picture, which is soft in every browser */ x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; const line = (k, ...q) => { x.lineWidth = k; x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  x.beginPath(); x.ellipse(65, 202, 13, 16, 0, 0, 7); x.fill(); x.lineWidth = 8; x.beginPath(); for (const [a, b] of [[46, 166], [84, 166], [75, 112], [55, 112]]) x.lineTo(a, b); x.closePath(); x.fill(); x.stroke(); line(12, [65, 170], [65, 194]); line(11, [44, 166], [22, 186], [33, 220]); line(11, [86, 166], [108, 154], [119, 184]); line(16, [57, 112], [43, 68], [52, 24], [42, 14]); line(16, [73, 112], [93, 80], [82, 40], [92, 30]); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; // head first, down the shaft
}

export class Farewell extends Toy {
  constructor(level) {
    super(level, 'farewell'); const G = this.game, C = (this.crew = level.crew); this.over = G.noted('farewell'); this.n = [1, 2, 3, 4].filter((k) => G.noted('fare' + k)).length; this.on = false; this.t = 0; this.tale = this.now = null; if (!this.over) { this.out = new Tern(level); this.#shadow(); }
    const at = () => { const M = C.matti, him = this.n < 3 && !this.going && M.f.pos, k = him && this.here ? { pos: v.copy(him).setY(Y + 1.9).clone(), label: 'Matti' } : him ? level.lead(new V(0, Y + 1.3, 7), 'The commons') : level.lead(new V(0, Y + 1.3, 11.6), 'The round window, between the two sofas'); return this.beside || (this.n > 3 && this.here) ? [] : [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: him ? 2.6 : 2, label: k.label }]; };
    level.log.add({ id: 'ship:farewell', title: 'A shuttle flies out', from: 'The people in the commons', about: 'Matti takes a shuttle out today, to look at his small light. Everybody has come up to the commons to say goodbye.', begun: () => this.n > 0, done: () => this.over, next: () => (this.beside ? 'Matti is on his way to the shuttle' : !this.here ? 'Everybody is in the commons, on the deck with the 5' : this.n < 2 ? 'Matti goes round the commons and says goodbye' : this.n < 3 && !this.going ? 'He says goodbye to Juno last, at the round window' : this.out?.t >= 0 ? 'Look out of the round window' : this.n > 3 ? 'Everybody waits at the round window, between the two sofas' : 'Go to the round window, between the two sofas. He will fly past'), marks: at }); // It begins like any other one, but nothing announces its end
  }
  get matti() { return this.level.toys.find((t) => t.id === 'matti'); }
  get chess() { return this.level.toys.find((t) => t.id === 'chess'); }
  /** Everything it needs has happened. Whoever is in the middle of the map may finish it first, but not for ever */
  get ready() { const G = this.game, m = this.matti; return ['met_matti', 'met_juno', 'met_captain'].every((k) => G.noted(k)) && G.fulfillment >= 60 && (!m.yes || m.over || G.fulfillment >= 100); }
  get here() { const p = this.cat.pos, k = where(p.x, p.y + 0.3, p.z, 0.2); return Math.abs(p.y - Y) < 3.2 && (k === 'commons' || k === 'door'); }
  /** He is on his way, and she goes along or can still see him */
  get beside() { return !!this.going && this.crew.matti.f.pos.distanceTo(this.cat.pos) < 14; }
  /** Nobody else has her, and no text waits for her */
  get free() { const G = this.game, h = this.cat.host; return G.state === 'play' && !G.hud.open && (!h || h === this.level.drift.paddler || !!h.holds); }
  /** The portal waits until it is over */
  get answers() { return !!this.tale && this.here; }
  /** From where the camera is nobody can see into the commons or into the hold */
  get unseen() { const y = this.game.camera.position.y; return (y > 9.4 && y < 15.6) || y > 24.2; }
  start() { if (this.over) this.#after(true); else { this.out.warm(); if (this.n || this.ready) this.#set(); } }

  // ---- the stage
  #put(k, [x, z, yaw], role = guest, deck = 'commons') { const s = this.crew[k]; s.f.sit = null; s.FL = s.FR = null; /* how the knees were turned on the floor */ s.put(x, z, yaw, deck, role); s.f.play('rest', true); s.railed = yaw; s.met = true; s.said ||= 1; s.owes = 0; s.awe = s.gaze = 0; }
  #set() {
    const C = this.crew, L = this.level, M = C.matti; this.on = true; this.t = 0; this.homes = Object.fromEntries(['bench', 'rack', 'juno'].map((k) => [k, C[k].home])); for (const s of C.list) if (s.deck === 'commons' || s.deck === 'hold') { s.met = true; s.said ||= 1; s.owes = 0; } C.walker = null;
    for (const k of ['walk1', 'walk2', 'bench', 'rack']) { this.#put(k, STAND[k]); C[k].rail = [0.765, 0.38]; } C.bench.called = 'The man from the workbench'; C.rack.called = 'The woman from the cargo hold'; for (const k of ['walk1', 'walk2', 'bench', 'rack', 'matti']) C[k].last = ''; /* what they usually say belongs to where they usually are */ this.driver ||= C.bench.f.held.R; C.bench.f.drop('R'); C.rack.board.visible = false; this.#put('juno', STAND.juno, child); C.juno.book.visible = false; C.juno.up = 0;
    // He puts down what he was working on, and it lies there from now on
    for (const q in M.kit) M.kit[q].put.visible = true; M.f.drop('R'); M.held = M.has = M.map = M.at = M.tipAt = null; M.pencil = M.drew = false; M.knee = M.round = M.reach = 0; M.f.back = 0; M.f.free = 0; this.#hang(); if (this.n > 2) this.#gone(true); else { this.#put('matti', this.n < 2 ? [...WAYS.start, -0.6] : [...WAYS.board.at(-1), Math.atan2(-4.11 + 3.34, 7.32 - 7.78)]); M.railed = M.home.yaw; M.rail = [0.72, 0.42]; M.flask ||= L.picture.piece('flask', 'commons', M.f.S.solid); M.f.hold('R', M.flask, new V(0, -0.045, 0.078), turn(0, 0, -PI / 2).multiply(turn(0, -PI / 2, 0))); }
    this.focus = this.n > 2 ? 'window' : 'matti'; if (this.n > 2) this.#face(true); if (this.n > 3) this.#seat(); this.chess.king();
  }
  /** His map, on the notice board beside the door. It is larger than the board */
  #hang() {
    const L = this.level, C = L.chart, m = this.matti, o = v.set(-Math.sin(STEP), 0, Math.cos(STEP)).clone(), x = o.clone().negate().cross(U); C.group.position.copy(o).multiplyScalar(P.shaft.out + 0.040).setY(Y + 1.58 + 0.44); C.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, o, U.clone().negate())); for (const b of m.bands) b.visible = false; C.open = C.want = 1; C.update(0); C.group.updateMatrixWorld(true); if (this.pins) return; const g = new THREE.SphereGeometry(0.009, 10, 8), q = new THREE.MeshStandardMaterial({ color: 0x8c2a1c, roughness: 0.5 }); this.pins = [[-0.46, 0.14], [0.46, 0.14], [-0.46, 0.70], [0.46, 0.70]].map(([i, j]) => { const b = new THREE.Mesh(g, q); b.position.set(i, 0.008, j); b.userData.noWall = true; C.group.add(b); return b; });
  }
  /** They turn to the window, and those who stand let go of the sofas */
  #face(now) { const C = this.crew; for (const k of ['bench', 'walk2', 'rack', 'walk1', 'juno']) { const s = C[k]; if (s.role === sitter) continue; const q = s.f.pos, yaw = Math.atan2(PANE.x - q.x, PANE.z - q.z); s.home = { pos: s.home.pos, yaw }; if (now) s.f.yaw = yaw; } }
  #seat() { for (const k in LATER) { const [on, out] = LATER[k], s = this.crew[k], q = place(on, 'commons'); s.f.sit = 0.45; s.put(q.x, q.z, q.yaw + (out ? 0 : PI), 'commons', sitter); s.f.play('table', true); } }
  /** Everybody goes back to where they belong */
  #home() {
    const C = this.crew, G = this.game; this.on = false; for (const k of ['bench', 'rack']) { const s = C[k], h = this.homes[k]; s.f.sit = null; s.put(h.pos.x, h.pos.z, h.yaw, 'hold'); s.home = h; s.f.play('rest', true); } const d = this.driver; if (d) C.bench.f.hold('R', d.mesh, d.at, d.turn); C.rack.board.visible = true;
    const j = C.juno, h = this.homes.juno; j.f.sit = 0; j.put(h.pos.x, h.pos.z, h.yaw, 'commons'); j.home = h; j.f.play('chair', true); j.book.visible = true; j.waves = false; for (const k of ['walk1', 'walk2']) { const s = C[k]; s.role = null; s.feet(false); s.s = s.goal = k === 'walk1' ? 0 : s.path.length; s.rest = 8 + Math.random() * 14; s.f.yaw = s.ends[s.s ? 1 : 0].yaw; } for (const s of C.list) s.sees = s.heeds = s.called = null;
  }
  /** She follows again what she followed before */
  #back() { const l = this.level.log, was = l.get(this.was); if (this.game.settings.quest === 'ship:farewell') l.follow((l.open(was) ? was : l.active[0])?.id); }
  /** What is different from now on. load: the level has just begun, and everybody is at home */
  #after(load) {
    const G = this.game, L = this.level, C = this.crew, m = this.matti; C.grave = true; C.matti.leave(); if (load) this.#hang(); this.chess.king(); for (const k in LAST) { const s = C[k]; if (!s) continue; s.met = true; s.said ||= 1; s.owes = 0; s.last = LAST[k]; } if (this.chess.n > 3) C.chess.last = 'The white king is gone. Something has to stand there until it turns up.';
    const l = L.activities, a = l.find((k) => k.id === 'matti'); if (a && a.got < a.cap) { if (a.got) a.cap = a.got; else l.splice(l.indexOf(a), 1); L.log.all = null; } if (load && !G.noted('fare5')) { this.tale = this.#voice(4); this.now = null; } else if (load) this.#back();
  }

  // ---- what is in the shaft, and the lamp over the airlock
  #shadow() {
    const map = shade(), g = new THREE.PlaneGeometry(1.15, 2.3); this.shades = [[6, 0.6, -0.28], [5, 0.26, 0.2]].map(([i, k, x]) => { const a = i * STEP, m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x050304, alphaMap: map, transparent: true, opacity: 0, depthWrite: false })); m.position.set(Math.sin(a) * (P.shaft.in - 0.045) + Math.cos(a) * x, 0, Math.cos(a) * (P.shaft.in - 0.045) - Math.sin(a) * x); m.rotation.y = a + PI; m.userData.noWall = true; m.renderOrder = 1; m.visible = false; m.k = k; this.level.scene.add(m); return m; });
    const a = 105 * (PI / 180), s = Math.sin(a), c = Math.cos(a), o = (this.lamp = new THREE.Group()), y = DECK.hold.y + 2.34, base = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.5 })), eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 12), new THREE.MeshBasicMaterial({ color: 0x2a1406 })); base.rotation.x = PI / 2; eye.position.z = 0.03; eye.scale.z = 0.7; const h = this.out.lamp.clone(); h.material = h.material.clone(); h.material.color.setRGB(2.2, 0.8, 0.12); h.scale.setScalar(0.62); h.position.set(0, 0, 0.09); h.visible = false; o.add(base, eye, h); o.position.set(s * 8.1 - c * 0.07, y, c * 8.1 + s * 0.07); o.rotation.y = Math.atan2(-c, s); for (const k of o.children) k.userData.noWall = true; this.level.scene.add(o); this.red = (on) => { eye.material.color.setRGB(...(on ? [3.2, 1.2, 0.16] : [0.030, 0.012, 0.004])); h.visible = on; }; this.red(false);
  }
  /** Somebody flies down the shaft, and up again. She has to be in the commons when it begins, and the hatch is the only place from where one can see it. His chair is empty for as long as it takes */
  #visit(dt) {
    const L = this.level, D = L.drift, C = this.crew, cam = this.game.camera.position, inside = this.here && this.cat.pos.z > 0 && Math.hypot(this.cat.pos.x, this.cat.pos.z) > 4.2; if (!this.trip) { if (this.tale && this.n === 1 && D.phase === 'drift' && !this.passed && D.t > 2.5 && D.left > 32 && inside) { this.trip = { t: 0, up: -1 }; this.passed = true; C.watch?.leave(); } return; }
    const T = this.trip, show = L.picture.from === 'commons' && this.here; T.t += dt; const glide = (t) => { const k = clamp(t / 3.4), y = Y + 4.1 - 5.4 * k; return [y, smooth(0, 0.12, k) * smooth(1, 0.88, k)]; }; let y = 0, o = 0; if (T.t > 3.5 && T.t < 6.9) [y, o] = glide(T.t - 3.5); else if (T.up >= 0) { T.up += dt; if (T.up < 3.4) { const k = glide(3.4 - T.up); [y, o] = k; } }
    for (const m of this.shades) { m.visible = o > 0 && show; m.position.y = y + (m.k < 0.5 ? 0.35 : 0); m.material.opacity = o * m.k; m.scale.y = T.up >= 0 ? -1 : 1; } if (o > 0 && show && !T.rub) { T.rub = 0.9; this.game.audio.rustle?.(0.02); } T.rub = Math.max(0, (T.rub || 0) - dt); this.red(T.t > 9 && T.up < 0); if (T.up < 0 && T.t > 23 && (inside || D.left < 6 || D.phase !== 'drift')) T.up = 0;
    if ((T.up > 6 || D.phase === 'way') && !(cam.y > 26 && this.#sees(C.watch))) { C.watch?.leave(false); this.red(false); for (const m of this.shades) m.visible = false; this.trip = null; }
  }
  #sees(s) { if (!s) return false; const c = this.game.camera; v.copy(s.f.pos).setY(s.f.pos.y + 1).project(c); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15; }

  // ---- how he walks
  #walk(list, yaw) { const c = new THREE.CatmullRomCurve3(list.map(([x, z]) => new V(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 400; this.way = { c, L: c.getLength(), s: 0, v: 0, yaw, held: 0 }; }
  #stride(dt) {
    const W = this.way, M = this.crew.matti, f = M.f, p = this.cat, L = this.level; if (!W || M.away || L.drift.floating) return; const left = W.L - W.s; if (left < 0.02) { M.home = { pos: f.pos.clone(), yaw: W.yaw ?? f.yaw }; this.way = null; return; }
    const a = W.c.getPointAt(Math.min(1, (W.s + Math.min(0.35, left)) / W.L), v), yaw = Math.atan2(a.x - f.pos.x, a.z - f.pos.z), off = Math.abs(wrapAngle(yaw - f.yaw)), dx = p.pos.x - f.pos.x, dz = p.pos.z - f.pos.z, d = Math.hypot(dx, dz), stop = d < 1.0 && Math.abs(p.pos.y - f.pos.y) < 1.2 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1) > 0.35 && !p.host;
    // The cat in his way: he waits, says so, and in the end he goes round her as well as he can
    if (stop) { W.held += dt; M.gaze = Math.max(M.gaze, 0.6); if (W.held > 1.4 && !W.said && !this.crew.list.some((s) => s.word > 0) && !this.game.hud.open) { W.said = true; M.say(SAY.past); } } else W.held = Math.max(0, W.held - dt * 0.4); if (W.held > 3.6) M.wall.on = false; else if (d > 0.8) M.wall.on = true;
    W.v = damp(W.v, (stop && W.held < 3.6 ? 0 : Math.min(1.08, 0.25 + left * 1.3)) * (off < 0.9 ? 1 : 0.12), 4, dt); const step = Math.min(W.v * dt, left); W.s += step; W.c.getPointAt(Math.min(1, W.s / W.L), v); f.pos.x = v.x; f.pos.z = v.z; f.yaw = dampAngle(f.yaw, yaw, 5.5, dt); M.step = step; M.pace = W.v; M.home.yaw = f.yaw; L.physics.move(M.wall, v.x, v.z);
  }
  /** Out through the hatch, along the gallery, into the lift and down to the shuttle. If she comes along she sees all of it. As soon as she is on another deck he is gone */
  #leave() { this.crew.matti.rail = null; this.#walk(WAYS.out, -PI / 2); this.going = { k: 'out', lost: 0, all: 0, t: 0 }; }
  #goes(dt) {
    const E = this.going; if (!E) return; const L = this.level, lift = L.lift, M = this.crew.matti, f = M.f, y = this.game.camera.position.y, open = (k) => lift.deck === DECK[k] && lift.gates.some((g) => g.k === DECK[k] && g.open > 0.9), high = (h) => { M.floor = f.pos.y = h; M.wall.b0 = M.wall.b1 = h; M.wall.t0 = M.wall.t1 = h + f.S.tall; }; E.all += dt; E.t += dt;
    f.thick = E.k === 'in' || E.k === 'ride'; lift.soon = E.k === 'in'; if (E.k === 'out') { if (!lift.to && lift.deck !== DECK.commons && !lift.aboard(this.cat.pos)) lift.go(DECK.commons); if (!this.way && open('commons')) { this.#walk(WAYS.lift, PI / 2); E.k = 'in'; } }
    else if (E.k === 'in') { if (!this.way && lift.go(DECK.hold)) E.k = 'ride'; }
    else if (E.k === 'ride') { high(lift.y); M.deck = floorAt(y); if (open('hold')) { high(DECK.hold.y); M.deck = 'hold'; this.#walk(WAYS.hold, -2.88); E.k = 'hold'; } }
    else if (E.k === 'hold') { if (!this.way) { E.k = 'bye'; E.t = 0; } }
    else if (E.k === 'bye') { M.turns = 3; if (!E.said && E.t > 0.8 && this.free) { E.said = true; M.say(SAY.far); } if (E.t > 6.2) this.#black(() => this.#gone(), 0.9); }
    E.lost = Math.abs(y - f.pos.y - 1.5) > 4.2 || (E.k === 'hold' && f.pos.distanceTo(this.cat.pos) > 14) ? E.lost + dt : 0; if (E.lost > 2.5) this.#gone(); else if (E.all > 95) this.#black(() => this.#gone(), 0.9);
  }
  #gone(now) { const M = this.crew.matti; M.leave(); M.f.drop('R'); this.way = this.going = null; this.level.lift.soon = false; this.focus = 'window'; if (now) return; this.#mark(3); this.#face(); this.red(true); }
  #mark(k) { if (this.n >= k) return; this.n = k; this.game.note('fare' + k); }

  // ---- the picture goes dark for a moment. That runs on its own, whatever she does meanwhile
  #black(f, secs, text) { if (this.night) return; this.night = { t: 0, f, secs }; this.game.hud.fade(true, '#000'); if (!text) return; const e = document.createElement('p'); e.textContent = text; e.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;margin:0;color:#d9d2c2;font-size:clamp(20px,2.6vw,34px);letter-spacing:.04em'; document.getElementById('fade').append(e); this.night.e = e; }
  #dark(dt) { const N = this.night; if (!N) return; const was = N.t; N.t += dt; if (was < 1 && N.t >= 1) N.f?.(); if (N.t > 1 + N.secs) { this.game.hud.fade(false, '#000'); if (N.e) { const e = N.e; setTimeout(() => e.remove(), 900); } this.night = null; } }

  // ---- what is said
  /** to: who it is for. 'cat', 'up' or nobody in particular */
  #say(who, text, to, gap = 0.7) { const C = this.crew, s = C[who]; let t = -1; return (dt) => { if (t < 0) { if (C.list.some((k) => k.word > 0)) return false; t = s.say(text) + gap; s.mate = C[to] || (to === 'up' ? 'up' : null); if (to === 'cat') s.turns = t + 1; if (C[to]) C[to].mate ||= s; } if ((t -= dt) > 0) return false; s.mate = null; if (C[to]) C[to].mate = null; return true; }; }
  /** Does she look at the window right now? */
  #looks() { const c = this.game.camera; v.copy(PANE).sub(c.position); const d = v.length(); return this.here && v.z > Math.abs(v.x) * 1.1 && d < 8.5 && c.getWorldDirection(w).dot(v) > 0.88 * d; }
  /** Until she looks at the window. The girl calls her now and then, and after the last time it goes on without her */
  *#calls(list, text) { for (const [i, secs] of list.entries()) { let t = 0; yield (dt) => (t += dt) > secs || this.#looks(); if (this.#looks()) return; if (i < list.length - 1) yield this.#say('juno', text, 'cat'); } }
  *#tale() {
    const D = this.level.drift, G = this.game, M = this.crew.matti, say = (...k) => this.#say(...k), there = () => !this.way;
    if (this.n < 2) {
      yield wait(0.7); yield say('table1', SAY.now, 'cat'); yield say('renzo', SAY.soup, 'matti'); yield say('matti', SAY.cold, 'renzo'); this.#walk(WAYS.board, Math.atan2(-0.77, -0.46)); yield wait(1.6); yield say('rack', SAY.list, 'matti'); yield there; yield say('matti', SAY.pieces, 'chess'); yield say('chess', SAY.minute, 'matti'); yield wait(1.2);
      // Two notes, and they have not been expected. If she was somewhere else all the time, it comes once more
      for (let i = 0; i < 3 && !this.passed; i++) { if (i) yield wait(14); const c = D.count; D.ring(); yield wait(2.2); if (!i) yield say('cup', SAY.early, 'up'); yield () => D.count > c; if (!i) { yield wait(3); yield say('bench', SAY.her, 'matti'); yield say('matti', SAY.is, 'bench'); } this.chat = true; yield () => D.count > c && D.phase === 'way'; this.chat = false; } this.#mark(2); this.chess.king();
    }
    if (this.n < 3) {
      yield wait(1.4); yield say('walk2', SAY.grows, 'matti'); yield say('matti', SAY.all, 'walk2'); this.#walk(WAYS.glass, 0.9); yield there; yield say('juno', SAY.which, 'matti'); yield say('matti', SAY.wink, 'juno', 1.1); const m = this.matti; if (m.n > 1 || m.yes) yield say('matti', m.n > 1 ? SAY.lay : SAY.half, 'cat'); yield say('matti', SAY.board, 'juno'); yield wait(0.5); this.#leave(); yield () => M.away;
    }
    if (this.n < 4) {
      this.focus = 'window'; this.#face(); this.show = true; yield wait(1.5); yield say('juno', SAY.come, 'cat'); yield wait(7); yield* this.#calls([14, 22, 30, 30], SAY.come);
      this.out.pass(); this.red(false); yield wait(2.4); yield say('juno', SAY.there, null, 0); yield () => this.out.t > 6.2 || this.out.done; this.crew.juno.waves = true; yield () => this.out.winked; this.#mark(4); yield say('juno', SAY.twice); this.crew.juno.waves = false; yield () => this.out.done; yield wait(1.5); this.#black(() => { this.out.stop(); this.#seat(); if (G.audio.score) G.audio.score.still = true; }, 2.3, 'Later'); yield () => !this.night;
    }
    if (G.audio.score) G.audio.score.still = true; this.focus = 'window'; this.show = true; yield wait(3); yield* this.#calls([12, 28, 30, 30, 30], SAY.wait);
    // No sound at all. From here on it is over for good
    this.out.light(); this.over = true; G.note('farewell'); this.#after(); this.show = false; yield wait(1.3); this.blink = 0; yield wait(7); if (this.here) yield say('juno', SAY.back); yield* this.#voice(4.5);
  }
  /** The captain, over the loudspeaker. One hears her everywhere on board */
  *#voice(secs) { const G = this.game, c = this.crew.captain; yield wait(secs); this.level.sound.speaker(); yield wait(0.7); for (const text of SAY.lost) { const t = Math.max(1.6, G.audio.murmur(text, c?.P.voice || 172, true)); G.hud.say('The captain, over the loudspeaker', text, t + 2.6, { portrait: this.crew.faces.captain }); if (c) c.word = t; /* and if she is up there she sees her say it */ yield wait(t + 1); } G.note('fare5'); yield wait(2); }
  #end() { this.#back(); const D = this.level.drift, C = this.crew; this.level.parting = false; this.focus = null; this.now = null; for (const s of C.list) { s.mate = s.heeds = null; if (!this.on) s.sees = null; } D.t = Math.min(D.t, D.wait - 45); C.quiet = 5; this.level.later(25, () => { const m = this.game.audio.score; if (m) m.still = false; }); }

  /** Whom they look at */
  #eyes() {
    const C = this.crew, M = C.matti, top = (s, out) => out.copy(s.f.pos).setY(s.f.pos.y + s.f.rise + (s.f.sit != null ? s.f.sit + 0.78 : s.f.S.eyes.y)), to = this.focus === 'window' ? PANE : this.focus && !M.away && M.deck === 'commons' && !this.level.drift.floating ? top(M, (this.mid ||= new V())) : null;
    for (const s of C.list) { if (s.away || s.deck !== 'commons') continue; const m = s.mate, f = s.f; if (m) { const h = (s.eye3 ||= new V()); if (m === 'up') h.set(f.pos.x * 0.8, Y + 3.2, f.pos.z * 0.85); else top(m, h); s.heeds = h; } else s.heeds = null; const near = s.awe > 0.5; s.sees = to && s !== M && !near && Math.abs(wrapAngle(Math.atan2(to.x - f.pos.x, to.z - f.pos.z) - f.yaw)) < 1.75 && (this.focus === 'window' || (s.t + s.ph * 3) % 13 < 8) ? to : null; }
  }
  /** While she stands near the window and does nothing, the view comes round to it by itself, slowly */
  #turns(dt) { const R = this.game.rig, p = this.cat; if (!this.show || !R || p.host || this.level.drift.floating || !(R.idle > 1.2) || p.speed > 0.1 || !this.here || p.pos.z < 9.2 || Math.abs(p.pos.x) > 1.6) return; const yaw = Math.atan2(p.pos.x - PANE.x, p.pos.z - PANE.z), k = (this.eased = damp(this.eased || 0, 1, 1, dt)); R.yaw = dampAngle(R.yaw, yaw, 1.1 * k, dt); R.pitch = damp(R.pitch, 0.06, 1.1 * k, dt); }
  update(dt) {
    const G = this.game, L = this.level, C = this.crew, D = L.drift; this.#dark(dt); this.out?.update(dt); if (this.blink != null) { const t = (this.blink += dt); L.dip = t < 0.1 ? 0.25 : t < 0.2 ? 0.85 : t < 0.42 ? 0.12 : t < 0.52 ? 0.6 : t < 0.62 ? 0.4 : 1; if (t > 0.7) { this.blink = null; L.dip = 1; } } if (G.state !== 'play') return;
    if (!this.on && !this.over) { if (this.unseen && this.ready && this.free && !L.dinner.has && !D.floating) this.#set(); return; } if (this.on && this.over && !this.tale && this.unseen) return this.#home();
    if (this.on && !this.tale && !this.over && this.here && this.free && D.phase === 'way' && !L.dinner.has && !C.list.some((s) => s.word > 0) && (this.t += dt) > 0.4) { if (!this.n) { this.#mark(1); this.was = G.settings.quest; L.log.began('ship:farewell'); L.log.follow('ship:farewell'); } L.parting = true; C.next = null; this.tale = this.#tale(); this.now = null; }
    if (this.on) { this.#stride(dt); this.#goes(dt); this.#visit(dt); this.#eyes(); this.#turns(dt); } if (!this.tale) return; C.quiet = this.chat ? C.quiet : Math.max(C.quiet, 1);
    if (this.free && (this.here || this.over) && (!this.now || this.now(dt))) { const k = this.tale.next(); if (k.done) { this.tale = null; this.#end(); } else this.now = k.value; }
  }
}
function turn(x, y, z) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)); }

/** For ?level=ship&story=farewell: everything that has to be there before it, and the progress is not saved */
export function rehearse(game) {
  const Q = game.progress; Q.save = () => {}; Q.points = 60; Q.got = { juno: 18, dinner: 24, hold: 8, mugs: 10 }; Q.notes = new Set(['arrived', 'up', 'been_up', 'bridge', 'led', 'met_matti', 'met_juno', 'met_captain', 'met_renzo', 'juno_ask', 'juno_yes', 'juno1', 'juno2', 'juno3', 'juno4', 'din_ask', 'din_yes', 'din_beans', 'din_salt', 'din_onion', 'din_done', 'hold_ask', 'hold_yes', 'hold1', ...['bench', 'rack', 'table1', 'table2', 'cup', 'sofa', 'chess', 'matti', 'walk1', 'walk2', 'captain', 'watch', 'renzo', 'juno'].map((k) => 'cr_' + k)]);
}
