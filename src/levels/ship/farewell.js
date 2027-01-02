import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { turns } from './crew.js';
import { Toy } from '../toy.js';
import { DECK, P, STEP, level as floorAt, where } from './plan.js';
import { child, guest, radio } from './guests.js';
import { place } from './furnish.js';
import { Lock } from './lock.js';
import { Telling } from './talk.js';
import { Tern, glare } from './tern.js';
import { LATE } from './words.js';

// The farewell. The man with the little ship takes Tern 1 once past the big planet and back, forty minutes, alone on board, and everybody has come up to the commons. What it is all about is in MYSTERY.md.
// She may do what she likes meanwhile. Whatever is said or happens next waits until she is in the commons and nobody else has her. Only he does not wait: once he has said goodbye he goes, with her or without her.
// It is set up while nobody looks, and goes on from the last of these after a reload: fare1 it has begun, fare2 the engines have rested, fare3 he is gone, fare4 he is on his way back, farewell the light, fare5 the captain has spoken.
// What they do there is in guests.js, what one sees outside in tern.js, and the airlock in lock.js.

const V = THREE.Vector3, PI = Math.PI, Y = DECK.commons.y, PANE = new V(0, Y + P.window.y, P.hull + 0.3), TALL = new V(0, DECK.garden.y + 1.9, P.hull), v = new V(), w = new V(), u = new V(), U = new V(0, 1, 0), wait = (secs) => (dt) => (secs -= dt) < 0;
/** Where they stand: [x, z, which way]. Four of them lean on the backs of the two sofas, and hold on there when nothing has weight. The girl is next to the round window */
const STAND = { bench: [2.62, 9.95, -PI / 2], walk2: [2.62, 10.95, -PI / 2], rack: [-2.62, 9.95, PI / 2], walk1: [-2.62, 10.95, PI / 2], juno: [0.95, 11.62, 0] };
/** And later, while they wait for him: one has sat down on the sofa, one looks at the list of dishes next to the telephone, and the girl is not at the window for once */
const LATER = { juno: [-0.9, 8.7, 0.1], rack: [3.95, 4.2, -0.5], walk2: [1.93, 10.6, -PI / 2] };
/** His ways through the ship, and those of the others after the light */
const arc = (from, to) => { const l = []; for (let i = 0; i <= 6; i++) { const k = ((from + ((to - from) * i) / 6) * PI) / 180; l.push([Math.sin(k) * 2.8, Math.cos(k) * 2.8]); } return l; };
const WAYS = {
  start: [-6.75, 6.2], board: [[-6.75, 6.2], [-5.7, 5.5], [-4.2, 5.45], [-2.95, 6.1], [-2.7, 7.1], [-3.34, 7.78]], glass: [[-3.34, 7.78], [-2.5, 8.35], [-1.1, 8.9], [-0.35, 9.8], [-0.1, 10.7], [0.1, 11.25]],
  hook: [[0.1, 11.25], [-0.2, 10.5], [-0.3, 9.4], [-0.8, 8.0], [-0.85, 6.9], [-0.45, 5.4], [1.8, 5.2], [4, 3.9], [5.83, 2.18]], door: [[5.83, 2.18], [4, 3.9], [1.8, 5.2], [0.3, 5.25]], out: [[0.3, 5.25], [0, 4.4], ...arc(0, 148), [1.45, -2.76]], lift: [[1.45, -2.76], [0.8, -2.78], [-0.08, -2.82]], hold: [[-0.08, -2.82], [0.8, -2.78], [1.45, -2.76], ...arc(148, 0), [0, 4.4], [1.4, 4.75], [3.2, 4.1], [4.9, 1.9], [6.4, 0.6], [7.6, -0.5], [7.72, -1.35]],
  juno: [[-0.9, 8.7], [-0.5, 9.6], [-0.25, 10.8], [0.2, 11.45], [0.95, 11.62]], ruth: [[1.48, 10.68], [1.24, 11.12], [1.36, 11.6]], door1: [[-2.62, 10.95], [-2.78, 9.6], [-2.5, 8.5], [-1.5, 7.4], [-0.85, 6.4], [-0.72, 5.3], [-0.65, 4.72]], phone: [[3.95, 4.2], [3.72, 3.6], [3.44, 3.02]], okoro: (x) => [[x * 2.79, -0.24], [x * 2.6, 1.2], [x * 1.6, 2.4], [x * 0.3, 3.0], [0.12, 4.4], [0.1, 5.5], [-0.35, 6.7]],
};
/** What she sees from the ledge under the window: where the camera is, what it looks at (both with the height above the floor), and how wide. First the window, then the girl, then the whole room, and then the captain */
const SHOTS = { window: [[0, 1.45, 10], [0, 1.40, 12.35], 46], juno: [[-1.6, 1.5, 9.4], [1.2, 1.0, 11.6], 50], room: [[-2.2, 1.62, 12.25], [1.2, 0.7, 9.2], 56], captain: [[-1.3, 1.6, 12.25], [-0.12, 0.74, 7.0], 30], near: [[4.75, 0.98, 8.6], [2.7, 0.42, 9.72], 40] };
const SAY = {
  now: 'You\u2019re just in time. Matti\u2019s flying out today, once past the big planet and back.', soup: 'I\u2019ve made bean soup. It\u2019ll still be hot when you get back.', cold: 'I\u2019ll only be gone for forty minutes, so save me a bowl.',
  pieces: 'Don\u2019t touch the chess pieces.', early: 'That pause came early.', her: 'I\u2019ve checked her twice, so bring her back in one piece.',
  which: 'How will I know which light is you?', wink: 'I\u2019ll wink twice with my lamp when I fly past the window, and twice again when I come home.', radio: 'And this radio\u2019s for you. As long as you can see my light, you can hear me.',
  lay: 'You\u2019ve already been lying on Matti\u2019s World, as the others call it. Now I\u2019m going to see for myself if it\u2019s warm there.', half: 'We\u2019ll finish the map together when I get back.', board: 'The map\u2019s on the board next to the door, in case anybody wants to know where I am.',
  plan: ['This is the captain. Tern 1 leaves at 6:40. She\u2019ll fly once past the big planet and back, which takes forty minutes.', 'Matti will be on board by himself. He\u2019ll be home in time for the soup.'], orange: 'This jacket still fits.', bye: 'See you at dinner.',
  past: 'Excuse me, I have to get past you.', far: 'You can\u2019t come any further. Go back up to the round window, you\u2019ll see me best from there.', come: 'Come to the window. He\u2019s going to fly past in a minute.', here: 'This is Tern 1, Matti speaking. I\u2019m out, so look through the round window, because I\u2019m about to fly past.', there: 'There he is, I can see him!', twice: 'He winked twice, so that was him!',
  front: 'That little light is him, right in front of the big planet.', behind: 'Now he\u2019s behind it.', quiet: 'You can\u2019t hear anybody from back there, and that\u2019s normal.', back: ['This is Tern 1, Matti speaking. I\u2019m on my way home. Juno, it isn\u2019t a scratch in the glass!', 'And I\u2019ve got something to tell all of you, but not over the radio. Save me some soup.'], bowl: 'I\u2019ll put his bowl on the table.',
  home: 'This is the bridge. We can see his lamp again, and it\u2019s getting bigger, so he\u2019s almost home.', run: 'He\u2019s coming back, so come to the window!', wait: 'Come here and wait with me, because he\u2019s going to wink at us again.', more: 'Look, that was one! He still has to wink once more.', brake: 'Now he\u2019s starting to brake.', one: 'One.',
  only: 'Matti? That was only one wink, and you still have to do the second one.', hold: 'Come here, I\u2019ve got you.', open: 'Somebody has to open the airlock for him.', over: 'I checked her twice.', asks: 'It\u2019s the engine room, and they want to know what happened.', tell: 'I\u2019ll tell them we don\u2019t know yet.',
  lost: ['Tern 1 has exploded, and Matti was on board. But a Tern has an escape pod that launches by itself when something goes wrong, and we haven\u2019t found it yet. So he may still be out there.'], find: ['This is a tragic incident, and I don\u2019t know what happened. Nobody does yet.', 'But I promise you, we\u2019ll put everything we have into finding out, and into finding him.', 'Until we know, nobody flies.', 'Please stay together tonight.'], captain: 'This is the captain.',
  click: 'Two clicks! That was Matti\u2019s radio!', heard: 'I heard it, too.', twice_: 'He said he\u2019d wink twice when he comes home. Matti, is that you?', push: 'It doesn\u2019t do that by itself, so somebody has to push the button.', keep: 'Then leave it on, Juno, day and night. And tell me every time it clicks.',
  sit: 'Somebody should sit with Dario. He\u2019s on the floor behind the sofa.', near: ['I can\u2019t get up right now. You don\u2019t mind, do you?', 'I keep going through it in my head, one screw after another.', 'You\u2019re not saying anything, and that\u2019s good.', 'Thank you, that helps.'],
};

/** Somebody without weight, seen from the side of a lamp: no edges, no face */
function shade() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); x.shadowColor = '#fff'; x.shadowBlur = 7; x.shadowOffsetX = 400; x.translate(-400, 0); /* only its shadow is in the picture, which is soft in every browser */ x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; const line = (k, ...q) => { x.lineWidth = k; x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  x.beginPath(); x.ellipse(65, 202, 13, 16, 0, 0, 7); x.fill(); x.lineWidth = 8; x.beginPath(); for (const [a, b] of [[46, 166], [84, 166], [75, 112], [55, 112]]) x.lineTo(a, b); x.closePath(); x.fill(); x.stroke(); line(12, [65, 170], [65, 194]); line(11, [44, 166], [22, 186], [33, 220]); line(11, [86, 166], [108, 154], [119, 184]); line(16, [57, 112], [43, 68], [52, 24], [42, 14]); line(16, [73, 112], [93, 80], [82, 40], [92, 30]); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; // head first, down the shaft
}

export class Farewell extends Toy {
  constructor(level) {
    super(level, 'farewell'); const G = this.game, C = (this.crew = level.crew); this.over = G.noted('farewell'); this.n = [1, 2, 3, 4].filter((k) => G.noted('fare' + k)).length; this.on = false; this.t = 0; this.tale = this.now = null; this.ways = {}; this.acts = null; this.tell = new Telling(level); if (!this.over) { this.out = new Tern(level); this.#shadow(); } if (this.n < 3 && !this.over) this.lock = new Lock(level, 105);
    const F = this, at = () => { const M = C.matti, him = F.n < 3 && !F.going && M.f.pos, k = him && F.here ? { pos: v.copy(him).setY(Y + 1.9).clone(), label: 'Matti' } : him ? level.lead(new V(0, Y + 1.3, 7), 'The commons') : level.lead(new V(0, Y + 1.3, 11.6), 'The round window, between the two sofas'); return F.beside || F.cat.host === F ? [] : [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: him ? 2.6 : 2, label: k.label }]; };
    level.log.add({ id: 'ship:farewell', main: true, title: 'A shuttle flies out', from: 'The people in the commons', get about() { return G.noted('mat_home') ? 'Tern 1 flew past the big planet, and on her way home there was a white flash. The shuttle is gone, but her escape pod took him down to Matti\u2019s World. He\u2019s back on board now.' : F.over ? 'Tern 1 flew past the big planet, and on her way home there was a white flash. The shuttle is gone, but nobody has found her escape pod. It launches by itself when something goes wrong, with the pilot inside. And the radio that Matti gave to Juno has clicked twice.' : 'Matti\u2019s flying Tern 1 past the big planet and back, all by himself. In forty minutes he\u2019ll be home for the soup. Everybody\u2019s come up to the commons to say goodbye.'; }, begun: () => F.n > 0 || !!F.called || F.ready, done: () => F.over,
      next: () => (F.beside ? 'Matti is on his way to Tern 1' : !F.here ? (F.n ? 'Everybody\u2019s in the commons, on the deck marked 5' : 'Matti\u2019s about to fly out. Come and see him off in the commons, on the deck marked 5') : !F.n ? 'Matti\u2019s about to come in and say goodbye' : F.n < 2 ? 'Matti\u2019s going around the commons to say goodbye' : F.n < 3 && !F.going ? 'He\u2019s saying goodbye to Juno last, at the round window' : F.out?.t >= 0 || F.out?.sky >= 0 ? 'Look out of the round window' : F.n === 3 && F.out?.done ? 'Matti\u2019s behind the big planet now. Wait at the round window, between the two sofas' : F.n > 3 ? 'Matti\u2019s on his way home. Everybody\u2019s waiting at the round window, between the two sofas' : 'Go to the round window, between the two sofas. Matti\u2019s about to fly past'), marks: at }); // It begins like any other one, but nothing announces its end
    // A place on the ledge under the window, from where one sees the planet and the whole pane. Whoever sits there has the best view of everything
    this.seat = new V(0, level.physics.ground(0, 12.22, Y + 1.2).y, 12.2); this.view = { yaw: PI, pitch: 0.02, dist: 2.35, dip: 0.2, fov: 46, look: new V() }; this.exit = 'Hop down'; this.gap = 0; this.near = { t: 0, n: 0, done: G.noted('near_bench') };
  }
  get matti() { return this.level.toys.find((t) => t.id === 'matti'); }
  get chess() { return this.level.toys.find((t) => t.id === 'chess'); }
  get phone() { return this.level.toys.find((t) => t.id === 'phone'); }
  /** Everything it needs has happened. Whoever is in the middle of the map may finish it first, but not for ever */
  get ready() { const G = this.game, m = this.matti; return ['juno', 'matti', 'captain'].every((k) => this.level.knows(k)); }
  get here() { const p = this.cat.pos, k = where(p.x, p.y + 0.3, p.z, 0.2); return Math.abs(p.y - Y) < 3.2 && (k === 'commons' || k === 'door'); }
  /** He is on his way, and she goes along or can still see him */
  get beside() { return !!this.going && this.crew.matti.f.pos.distanceTo(this.cat.pos) < 14; }
  /** Nobody else has her, and no text waits for her */
  get free() { const G = this.game, h = this.cat.host; return G.state === 'play' && (!G.hud.open || !!this.tell.on) && (!h || h === this || h === this.level.drift.paddler || !!h.holds); }
  /** From where the camera is nobody can see into the commons or into the hold */
  get unseen() { const y = this.game.camera.position.y; return (y > 9.4 && y < 15.6) || y > 24.2; }
  start() { if (this.over) this.#after(true); else { this.out.warm(); if (this.n || this.ready) this.#set(); } }

  // ---- the stage
  #put(k, [x, z, yaw], role = guest, deck = 'commons') { const s = this.crew[k], f = s.f; f.sit = f.back = null; s.feet(false); s.FL = s.FR = null; s.act = null; s.low = 0; s.put(x, z, yaw, deck, role); f.play('rest', true); s.railed = yaw; s.met = true; s.said ||= 1; s.owes = 0; s.awe = s.gaze = 0; }
  #set() {
    const C = this.crew, L = this.level, M = C.matti; this.on = true; this.t = 0; this.#clock(); this.homes = Object.fromEntries(['bench', 'rack', 'juno'].map((k) => [k, C[k].home])); for (const s of C.list) if (s.deck === 'commons' || s.deck === 'hold') { s.met = true; s.said ||= 1; s.owes = 0; } C.walker = null;
    for (const k of ['walk1', 'walk2', 'bench', 'rack']) { this.#put(k, STAND[k]); C[k].rail = [0.765, 0.38]; } C.bench.called = 'The man from the workbench'; C.rack.called = 'The woman from the cargo hold'; for (const k of ['walk1', 'walk2', 'bench', 'rack', 'matti']) C[k].last = ''; /* what they usually say belongs to where they usually are */ this.driver ||= C.bench.f.held.R; C.bench.f.drop('R'); C.rack.board.visible = false; this.#put('juno', STAND.juno, child); C.juno.book.visible = false; C.juno.up = 0; this.radio ||= radio(); if (this.n > 2) this.#gives();
    // He puts down what he was working on, and it lies there from now on
    for (const q in M.kit) M.kit[q].put.visible = true; M.f.drop('R'); M.held = M.has = M.map = M.at = M.tipAt = null; M.pencil = M.drew = false; M.knee = M.round = M.reach = 0; M.f.back = 0; M.f.free = 0; if (M.f.S.don) M.f.S.don.value = 0; this.#hang(); if (this.n > 2) this.#gone(true); else { this.#put('matti', this.n < 2 ? [...WAYS.start, -0.6] : [...WAYS.board.at(-1), Math.atan2(-4.11 + 3.34, 7.32 - 7.78)]); M.railed = M.home.yaw; M.rail = [0.72, 0.42]; M.flask ||= L.picture.piece('flask', 'commons', M.f.S.solid); M.grip = [new V(0, -0.045, 0.078), GRIP]; M.puts = false; M.f.hold('R', M.flask, ...M.grip); }
    this.focus = this.n > 2 ? 'window' : 'matti'; if (this.n > 2) this.#face(true); if (this.n > 3) this.#later(); this.chess.king();
  }
  /** His map, on the notice board beside the door. It is larger than the board */
  #hang() {
    const L = this.level, C = L.starChart, m = this.matti, o = v.set(-Math.sin(STEP), 0, Math.cos(STEP)).clone(), x = o.clone().negate().cross(U); C.group.position.copy(o).multiplyScalar(P.shaft.out + 0.040).setY(Y + 1.58 + 0.44); C.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, o, U.clone().negate())); for (const b of m.bands) b.visible = false; C.open = C.want = 1; C.update(0); C.group.updateMatrixWorld(true); if (this.pins) return; const g = new THREE.SphereGeometry(0.009, 10, 8), q = new THREE.MeshStandardMaterial({ color: 0x8c2a1c, roughness: 0.5 }); this.pins = [[-0.46, 0.14], [0.46, 0.14], [-0.46, 0.70], [0.46, 0.70]].map(([i, j]) => { const b = new THREE.Mesh(g, q); b.position.set(i, 0.008, j); b.userData.noWall = true; C.group.add(b); return b; });
  }
  /** The girl has the small radio from now on */
  #gives() { const s = this.crew.juno; this.crew.matti.f.drop('L'); s.radio = this.radio; s.f.hold('L', this.radio, ...PALM); }
  /** They turn to the window, and those who stand let go of the sofas */
  #face(now) { for (const k of ['bench', 'walk2', 'rack', 'walk1', 'juno']) this.#to(this.crew[k], PANE, now); }
  #to(s, at, now) { if (s.f.sit != null) return; const q = s.f.pos, yaw = Math.atan2(at.x - q.x, at.z - q.z); s.home = { pos: s.home.pos, yaw }; if (now) s.f.yaw = yaw; }
  /** While they wait for him: some have moved, and his bowl stands on the table */
  #later() { const C = this.crew, s = C.walk2; for (const k in LATER) this.#put(k, LATER[k], k === 'juno' ? child : guest); for (const k of ['rack', 'walk1', 'bench', 'juno']) this.#to(C[k], PANE, true); for (const k of ['rack', 'walk2']) C[k].rail = null; s.f.sit = 0.37; s.low = 1; s.act = 'sofa'; s.put(...LATER.walk2, 'commons', guest); s.f.play('ease', true); s.from = s.f.pos.clone(); s.to3 = new V(WAYS.ruth[0][0], Y, WAYS.ruth[0][1]); this.#bowl(); const w = C.watch; if (w && !w.away) { w.role = guest; w.act = 'receiver'; } }
  /** His bowl of soup, at his place at the long table. It stays there */
  #bowl() { if (this.soup) return; const k = place([1, 8.44, -0.98], 'commons', 0.775), b = (this.soup = this.crew.table1.thing('bowl', true)); b.position.set(k.x, k.y, k.z); this.level.scene.add(b); }
  /** Everybody goes back to where they belong */
  #hangs() { if (!this.held) return; const k = this.crew.rack; this.held = false; this.phone?.lend(null); this.level.sound.tap(); if (k.act === 'phone') { k.act = null; k.rail = null; this.#to(k, this.crew.captain.f.pos); } }
  #home() {
    const C = this.crew; this.on = false; this.acts = null; this.ways = {}; for (const s of C.list) { s.act = null; s.low = 0; s.pet = s.stays = s.waves = s.hears = s.hugs = s.sinks = s.grips = s.rises = false; s.from = s.mate = null; if (s.role === guest) { s.role = null; s.let('L'); s.let('R'); } } if (C.watch?.line) { C.watch.f.drop('R'); C.watch.line = null; } const spoon = C.table1.f.held.R; if (spoon) spoon.mesh.visible = true; if (C.table2.mug) C.table2.f.hold('R', C.table2.mug, new V(0, -0.060, 0.080), GRIP); this.#hangs(); this.#up();
    for (const k of ['bench', 'rack']) { const s = C[k], h = this.homes[k]; s.f.sit = s.f.back = null; s.feet(false); s.FL = s.FR = null; s.put(h.pos.x, h.pos.z, h.yaw, 'hold'); s.home = h; s.f.play('rest', true); } const d = this.driver; if (d) C.bench.f.hold('R', d.mesh, d.at, d.turn); C.rack.board.visible = true;
    const j = C.juno, h = this.homes.juno; j.radio = null; j.f.drop('L'); j.f.sit = 0; j.put(h.pos.x, h.pos.z, h.yaw, 'commons'); j.home = h; j.f.play('chair', true); j.book.visible = true; this.#evening(); for (const k of ['walk1', 'walk2']) { const s = C[k]; s.role = null; s.f.sit = s.f.back = null; s.feet(false); s.FL = s.FR = null; s.s = s.goal = k === 'walk1' ? 0 : s.path.length; s.rest = 8 + Math.random() * 14; s.f.yaw = s.ends[s.s ? 1 : 0].yaw; } for (const s of C.list) s.sees = s.heeds = s.called = null; if (C.hana && this.cat.host?.soul !== C.hana) C.hana.talks = false;
  }
  /** From this evening on nobody sits alone who does not want to: the man with the mug has moved over to the long table, where the bowl stands. And the radio lies next to the girl */
  #evening() { const s = this.crew.cup, q = place([1, 9.44, -0.92], 'commons'); this.#bowl(); s.put(q.x, q.z, q.yaw + PI, 'commons'); s.f.play('table', true); if (s.mug) s.f.hold('R', s.mug, new V(0, -0.064, 0.082), GRIP); const j = this.crew.juno, r = (this.radio ||= radio()); this.level.scene.add(r); r.position.copy(j.f.world(v.set(-0.42, 0.016, 0.22))); r.rotation.set(-PI / 2, 0, j.f.yaw + 0.5); }
  /** She follows again what she followed before */
  #back() { const l = this.level.log, was = l.get(this.was); if (this.game.settings.quest === 'ship:farewell') l.follow(this.over ? null : (l.open(was) ? was : l.active[0])?.id); /* after what has happened, nothing else is asked of her until the girl calls */ }
  /** What is different from now on. load: the level has just begun, and everybody is at home */
  #after(load) {
    const G = this.game, L = this.level, C = this.crew, m = this.matti; C.grave = true; L.picture.panels?.evening(); C.matti.leave(); if (load) { this.#hang(); this.#evening(); } this.chess.king(); for (const k in LATE) { const s = C[k]; if (!s) continue; s.met = true; s.said ||= 1; s.owes = 0; s.late = LATE[k]; s.last = s.late.last; } if (this.chess.n > 3) { C.chess.last = 'The white king\u2019s gone. I\u2019ve put a metal nut in its place until it turns up.'; C.chess.late = { ...LATE.chess, more: LATE.chess.more.slice(0, 2) }; } // the game is over, nobody has to sit down there
    const l = L.activities, a = l.find((k) => k.id === 'matti'); if (a && a.got < a.cap) { if (a.got) a.cap = a.got; else l.splice(l.indexOf(a), 1); L.log.all = null; } if (load && !G.noted('fare5')) { L.parting = true; this.tale = this.#speech(3); this.now = null; } else if (load) this.#back();
  }

  // ---- what is in the shaft, and the lamp over the airlock
  #shadow() {
    const map = shade(), g = new THREE.PlaneGeometry(1.15, 2.3); this.shades = [[6, 0.6, -0.28], [5, 0.26, 0.2]].map(([i, k, x]) => { const a = i * STEP, m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x050304, alphaMap: map, transparent: true, opacity: 0, depthWrite: false })); m.position.set(Math.sin(a) * (P.shaft.in - 0.045) + Math.cos(a) * x, 0, Math.cos(a) * (P.shaft.in - 0.045) - Math.sin(a) * x); m.rotation.y = a + PI; m.userData.noWall = true; m.renderOrder = 1; m.visible = false; m.k = k; this.level.scene.add(m); return m; });
    const a = 105 * (PI / 180), s = Math.sin(a), c = Math.cos(a), o = (this.lamp = new THREE.Group()), y = DECK.hold.y + 2.34, base = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.5 })), eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 12), new THREE.MeshBasicMaterial({ color: 0x2a1406 })); base.rotation.x = PI / 2; eye.position.z = 0.03; eye.scale.z = 0.7; o.add(base, eye); o.position.set(s * 8.1 - c * 0.07, y, c * 8.1 + s * 0.07); o.rotation.y = Math.atan2(-c, s); o.updateMatrix(); for (const k of o.children) k.userData.noWall = true; this.level.scene.add(o);
    const h = glare(this.level.scene), q = h.material.uniforms; v.set(0, 0, 0.10).applyMatrix4(o.matrix); q.uAt.value.set(v.x, v.y, v.z, 1); q.uSize.value = 0.7; q.uTint.value.setRGB(1, 0.42, 0.08); q.uHow.value.set(1.2, 0.05, 0.5, 0.13); this.red = (on) => { eye.material.color.setRGB(...(on ? [3.2, 1.2, 0.16] : [0.030, 0.012, 0.004])); this.lit = on; }; this.halo = h; this.red(false);
  }
  /** Somebody flies down the shaft, and up again. She has to be in the commons when it begins, and the hatch is the only place from where one can see it. His chair is empty for as long as it takes */
  #visit(dt) {
    const L = this.level, D = L.drift, C = this.crew, cam = this.game.camera.position, inside = this.here && this.cat.pos.z > 0 && Math.hypot(this.cat.pos.x, this.cat.pos.z) > 4.2; if (!this.trip) { if (this.tale && this.n === 1 && D.phase === 'drift' && !this.passed && D.t > 2.5 && D.left > 32 && inside) { this.trip = { t: 0, up: -1 }; this.passed = true; C.watch?.leave(); } return; }
    const T = this.trip, show = L.picture.from === 'commons' && this.here; T.t += dt; const glide = (t) => { const k = clamp(t / 3.4), y = Y + 4.1 - 5.4 * k; return [y, smooth(0, 0.12, k) * smooth(1, 0.88, k)]; }; let y = 0, o = 0; if (T.t > 3.5 && T.t < 6.9) [y, o] = glide(T.t - 3.5); else if (T.up >= 0) { T.up += dt; if (T.up < 3.4) { const k = glide(3.4 - T.up); [y, o] = k; } }
    for (const m of this.shades) { m.visible = o > 0 && show; m.position.y = y + (m.k < 0.5 ? 0.35 : 0); m.material.opacity = o * m.k; m.scale.y = T.up >= 0 ? -1 : 1; } if (o > 0 && show && !T.rub) { T.rub = 0.9; this.game.audio.rustle?.(0.02); } T.rub = Math.max(0, (T.rub || 0) - dt); this.red(T.t > 9 && T.up < 0); if (T.up < 0 && T.t > 23 && (inside || D.left < 6 || D.phase !== 'drift')) T.up = 0;
    if ((T.up > 6 || D.phase === 'way') && !(cam.y > 26 && this.#sees(C.watch))) { C.watch?.leave(false); this.red(false); for (const m of this.shades) m.visible = false; this.trip = null; }
  }
  #sees(s) { if (!s) return false; const c = this.game.camera; v.copy(s.f.pos).setY(s.f.pos.y + 1).project(c); return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15; }

  // ---- how they walk
  /** who, through which places, and which way they look at the end. most: meters a second */
  #walk(who, list, yaw, most = 1.08) { const c = new THREE.CatmullRomCurve3(list.map(([x, z]) => new V(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 400; this.ways[who] = { c, L: c.getLength(), s: 0, v: 0, yaw, held: 0, most: who === 'matti' && most === 1.08 ? 1.65 : most }; }
  #stride(dt, who, W, M) {
    const f = M.f, p = this.cat, L = this.level; if (M.away || L.drift.floating) return; const left = W.L - W.s; if (left < 0.02) { M.home = { pos: f.pos.clone(), yaw: W.yaw ?? f.yaw }; delete this.ways[who]; return; }
    const a = W.c.getPointAt(Math.min(1, (W.s + Math.min(0.35, left)) / W.L), v), yaw = Math.atan2(a.x - f.pos.x, a.z - f.pos.z), off = Math.abs(wrapAngle(yaw - f.yaw)), dx = p.pos.x - f.pos.x, dz = p.pos.z - f.pos.z, d = Math.hypot(dx, dz), stop = d < 1.0 && Math.abs(p.pos.y - f.pos.y) < 1.2 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1) > 0.35 && !p.host, most = who === 'matti' ? 3.6 : 1.4;
    // The cat in the way: he waits, says so, and in the end he goes round her as well as he can
    if (stop) { W.held += dt; M.gaze = Math.max(M.gaze, 0.6); if (who === 'matti' && W.held > 1.4 && !W.said && !this.crew.list.some((s) => s.word > 0) && !this.game.hud.open) { W.said = true; M.say(SAY.past); } } else W.held = Math.max(0, W.held - dt * 0.4); if (W.held > most) M.wall.on = false; else if (d > 0.8) M.wall.on = true;
    W.v = damp(W.v, (stop && W.held < most ? 0 : Math.min(W.most, 0.25 + left * 1.3)) * (off < 0.9 ? 1 : 0.12), 4, dt); const step = Math.min(W.v * dt, left); W.s += step; W.c.getPointAt(Math.min(1, W.s / W.L), v); f.pos.x = v.x; f.pos.z = v.z; if (W.most > 1.5) f.yaw = dampAngle(f.yaw, yaw, 8, dt); else { turns(M, f, wrapAngle(yaw - f.yaw), dt, 2.6); if (off < 0.9) f.lead = 0; } M.step = step; M.pace = W.v; M.home.yaw = f.yaw; L.physics.move(M.wall, v.x, v.z);
  }
  /** To the hook with his jacket, back to the hatch, and out: along the gallery, into the lift and down to the shuttle. If she comes along she sees all of it. As soon as she is on another deck he is gone */
  #leave() { const M = this.crew.matti; M.rail = null; this.#walk('matti', WAYS.hook, 2.88); this.going = { k: 'hook', lost: 0, all: 0, t: 0 }; }
  #goes(dt) {
    const E = this.going; if (!E) return; const L = this.level, lift = L.lift, C = this.crew, M = C.matti, f = M.f, K = this.lock, y = this.game.camera.position.y, there = !this.ways.matti, open = (k) => lift.deck === DECK[k] && lift.gates.some((g) => g.k === DECK[k] && g.open > 0.9), high = (h) => { M.floor = f.pos.y = h; M.wall.b0 = M.wall.b1 = h; M.wall.t0 = M.wall.t1 = h + f.S.tall; }, to = (k) => { E.k = k; E.t = 0; }, tells = this.here && this.free; E.all += dt; E.t += dt; f.thick = E.k === 'in' || E.k === 'ride'; lift.soon = E.k === 'in';
    if (E.k === 'hook') { if (there) { M.act = 'jacket'; M.low = 0; this.game.audio.rustle?.(0.05); to('don'); if (tells) M.say(SAY.orange); } }
    else if (E.k === 'don') { if (M.low > 7.9) { M.act = null; f.sit = f.back = null; M.feet(false); M.FL = M.FR = null; f.S.don.value = 1; this.#walk('matti', WAYS.door, 0); to('door'); } }
    else if (E.k === 'door') { if (there && E.t > 0.4) { E.up ??= E.t; if (E.t - E.up < 2.2) { if (!M.act) { M.act = 'hand'; C.juno.waves = true; if (tells) M.say(SAY.bye); } } else { M.act = null; C.juno.waves = false; this.#walk('matti', WAYS.out, -PI / 2); to('out'); } } }
    else if (E.k === 'out') { if (!lift.to && lift.deck !== DECK.commons && !lift.aboard(this.cat.pos)) lift.go(DECK.commons); if (there && open('commons')) { this.#walk('matti', WAYS.lift, PI / 2); to('in'); } }
    else if (E.k === 'in') { if (there && lift.go(DECK.hold)) to('ride'); }
    else if (E.k === 'ride') { high(lift.y); M.deck = floorAt(y); if (open('hold')) { high(DECK.hold.y); M.deck = 'hold'; this.#walk('matti', WAYS.hold, 2.88); to('hold'); } }
    else if (E.k === 'hold') { const W = this.ways.matti; if ((!W || W.L - W.s < 3.2) && !K.want) { K.want = 1; L.sound.hatch(); } if (there && K.open > 0.98) { this.#walk('matti', [[7.72, -1.35], ...[-0.45, 0.3, 1.05].map((d) => { const q = K.inside(d); return [q.x, q.z]; })], Math.atan2(K.into.x, K.into.z), 0.85); to('step'); } }
    else if (E.k === 'step') { const d = -v.copy(f.pos).sub(K.at).dot(K.into); high(DECK.hold.y + 0.10 * smooth(-0.25, 0.1, d)); if (there) to('bye'); }
    else if (E.k === 'bye') { M.act = E.t > 0.9 ? 'hand' : null; if (!E.said && E.t > 1.0 && this.free && f.pos.distanceTo(this.cat.pos) < 9) { E.said = true; M.say(SAY.far); } if (E.t > (E.said ? 4.8 : 2.2) && K.want) { K.want = 0; L.sound.hatch(); } if (E.t > 2.2 && !K.want && K.open < 0.01) { this.#gone(); return; } }
    L.lamp = K.open > 0 && L.picture.from !== 'commons' ? K.light : null; E.lost = Math.abs(y - f.pos.y - 1.5) > 4.2 || (this.here && f.pos.z < 0.6 && Math.hypot(this.cat.pos.x, this.cat.pos.z) > 4.4) /* she has stayed in the commons, and he is behind the wall of the shaft */ || (['hold', 'step', 'bye'].includes(E.k) && f.pos.distanceTo(this.cat.pos) > 14) ? E.lost + dt : 0; if (E.lost > 2.5) this.#gone(); else if (E.all > 160) this.#black(() => this.#gone(), 0.9);
  }
  #gone(now) { const M = this.crew.matti; M.leave(); M.act = null; M.f.sit = M.f.back = null; M.flask?.removeFromParent(); M.f.drop('R'); M.f.drop('L'); if (M.f.S.don) M.f.S.don.value = 1; delete this.ways.matti; this.going = null; this.level.lift.soon = false; this.level.lamp = null; if (this.lock) this.lock.want = this.lock.open = 0; this.crew.juno.waves = false; this.focus = 'window'; if (now) return; this.#mark(3); this.#face(); this.red(true); }
  #mark(k) { if (this.n >= k) return; this.n = k; this.#clock(); this.game.note('fare' + k); }
  /** Twenty past six when everybody comes up, the short pause at 18:24, away at 18:40, and his voice again at 19:05 */
  #clock() { this.level.picture.panels?.clock([1100, 1100, 1104, 1121, 1145][this.n]); }

  // ---- the picture goes dark for a moment. That runs on its own, whatever she does meanwhile
  #black(f, secs, text) { if (this.night) return; this.night = { t: 0, f, secs }; this.game.hud.fade(true, '#000'); if (!text) return; const e = document.createElement('p'); e.textContent = text; e.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;margin:0;color:#d9d2c2;font-size:clamp(20px,2.6vw,34px);letter-spacing:.04em'; document.getElementById('fade').append(e); this.night.e = e; }
  #dark(dt) { const N = this.night; if (!N) return; const was = N.t; N.t += dt; if (was < 1 && N.t >= 1) N.f?.(); if (N.t > 1 + N.secs) { this.game.hud.fade(false, '#000'); if (N.e) { const e = N.e; setTimeout(() => e.remove(), 900); } this.night = null; } }

  // ---- what is said
  /** to: who it is for. 'cat', 'up', 'out' for the window, or nobody in particular */
  #say(who, text, to, gap = 0.35) { const C = this.crew, s = C[who]; let t = -1; return (dt) => { if (t < 0) { if (C.list.some((k) => k.word > 0)) return false; t = s.say(text) + gap; s.mate = C[to] || (to === 'up' || to === 'out' ? to : null); if (to === 'cat' && !s.act) s.turns = t + 1; if (C[to]) C[to].mate ||= s; } if ((t -= dt) > 0 && (this.over || !this.#clicked())) return false; if (t > 0) { s.word = 0; this.game.hud.hush(); } s.mate = null; if (C[to]) C[to].mate = null; return true; }; }
  /** A click with nothing in front of her goes on to the next line */
  #clicked() { return this.game.input.hit('act') && !this.level.bestTarget(this.cat); }
  /** Somebody who is not here: over the loudspeaker, or out of the small radio */
  *#air(who, name, list, gap = 0.9) { const G = this.game, C = this.crew, s = C[who]; yield () => !C.list.some((k) => k.word > 0); this.level.sound.speaker(); yield wait(0.6); for (const text of [].concat(list)) { const t = Math.max(1.6, G.audio.murmur(text, s.P.voice, true)); G.hud.say(name, text, t + 2.2, { portrait: C.faces[who] }); if (!s.away) s.word = t; yield wait(t + gap); } }
  /** Out of the radio in the girl's hand. She holds it to her ear, and its lamp shines */
  *#radio(list) { const j = this.crew.juno; j.hears = true; this.radio.lamp.material.color.setRGB(0.5, 3.2, 0.9); yield* this.#air('matti', 'Matti, over the radio', list); this.radio.lamp.material.color.setHex(0x14301c); j.hears = false; }
  *#bridge(list) { yield* this.#air('captain', 'The captain, over the loudspeaker', list); }
  /** Does she look at the window right now? */
  #looks() { const c = this.game.camera; v.copy(PANE).sub(c.position); const d = v.length(); return this.here && v.z > Math.abs(v.x) * 1.1 && d < 8.5 && c.getWorldDirection(w).dot(v) > 0.88 * d; }
  /** Until she looks at the window. The girl calls her now and then, and after the last time it goes on without her */
  *#calls(list, text) { for (const [i, secs] of list.entries()) { let t = 0; yield (dt) => (t += dt) > secs || this.#looks(); if (this.#looks()) return; if (i < list.length - 1) yield this.#say('juno', text, 'cat'); } }
  *#tale() {
    const D = this.level.drift, G = this.game, C = this.crew, M = C.matti, O = this.out, say = (...k) => this.#say(...k), there = () => !this.ways.matti, still = () => { if (G.audio.score) G.audio.score.grave = true; };
    if (this.n < 2) {
      yield wait(0.7); yield say('table1', SAY.now, 'cat'); yield say('renzo', SAY.soup, 'matti'); yield say('matti', SAY.cold, 'renzo'); this.#walk('matti', WAYS.board, Math.atan2(-0.77, -0.46)); yield there; yield say('matti', SAY.pieces, 'chess'); yield wait(0.4);
      // Two notes, and they have not been expected. If she was somewhere else all the time, it comes once more
      for (let i = 0; i < 3 && !this.passed; i++) { if (i) yield wait(14); const c = D.count; D.ring(); yield wait(1.4); if (!i) yield say('cup', SAY.early, 'up'); yield () => D.count > c; if (!i) { yield wait(2); yield say('bench', SAY.her, 'matti'); } this.chat = true; yield () => D.count > c && (D.phase === 'way' || (this.passed && (!this.trip || this.trip.up > 3.5))); D.ends(); /* he is back in his chair, and the engines too */ yield () => D.phase === 'way'; this.chat = false; } this.#mark(2); this.chess.king();
    }
    if (this.n < 3) {
      yield wait(0.5); this.#walk('matti', WAYS.glass, 0.9); yield there; yield say('juno', SAY.which, 'matti'); yield say('matti', SAY.wink, 'juno', 0.3);
      this.#to(M, C.juno.f.pos); M.f.hold('L', this.radio, ...PALM); M.rail = null; M.act = 'gives'; yield say('matti', SAY.radio, 'juno', 0.3); this.#gives(); M.act = null; yield wait(0.3);
      const m = this.matti; if (m.n > 1 || m.yes) yield say('matti', m.n > 1 ? SAY.lay : SAY.half, 'cat'); else yield say('matti', SAY.board, 'juno'); this.#leave(); yield* this.#bridge(SAY.plan); yield () => M.away;
    }
    if (this.n < 4) {
      M.leave(); this.focus = 'window'; this.#face(); this.show = PANE; this.sits = true; yield wait(0.8); yield say('juno', SAY.come, 'cat'); yield wait(1); yield* this.#calls([12, 20, 30, 30], SAY.come); yield* this.#radio(SAY.here); yield* this.#calls([8, 14], SAY.come);
      M.leave(); /* nobody is ever in two places at once */ O.pass(); this.red(false); yield () => O.t > 3.2; yield say('juno', SAY.there, 'out', 0); C.juno.waves = true; yield () => O.winked; yield say('juno', SAY.twice, 'out'); C.juno.waves = false; yield () => O.sky > 4 || O.done; if (!O.done) yield say('juno', SAY.front, 'out'); yield () => O.done; O.stop(); yield say('juno', SAY.behind, 'out'); yield say('bench', SAY.quiet, 'juno'); yield wait(1.5);
      O.emerge(); yield wait(1.4); yield* this.#radio(SAY.back); this.#mark(4); yield wait(0.2); yield say('renzo', SAY.bowl, 'up', 0.8); this.#black(() => { O.stop(); this.#later(); G.hud.hush(); still(); }, 2.3, 'Later'); yield () => !this.night;
    }
    still(); this.focus = 'window'; this.show = PANE; this.sits = true; M.leave(); yield wait(1.4); yield* this.#bridge(SAY.home); this.#walk('juno', WAYS.juno, 0, 2.3); yield say('juno', SAY.run, 'out', 0.2); yield* this.#calls([10, 16, 26, 30, 40, 50], SAY.wait);
    O.home(); yield () => O.braking; yield say('bench', SAY.brake, 'out', 0.2); C.juno.waves = true; yield () => O.once; yield say('juno', SAY.one, 'out', 0); yield () => O.there; yield* this.#calls([7, 16, 20], SAY.more);
    // No sound at all. From here on it is over for good
    yield () => !C.list.some((s) => s.word > 0); yield wait(1.5); G.hud.hush(); O.light(); this.over = true; G.note('farewell'); this.#after(); this.since = 0; this.acts = this.#acts(); this.#hush(0.4); yield wait(1.1); this.blink = 0; yield wait(9.6);
    yield say('juno', SAY.only, 'out', 2.4); yield say('walk2', SAY.hold, 'juno', 1.6); yield say('walk1', SAY.open, null, 2.2); yield () => C.bench.low > 0.95 || this.since > 60; yield say('bench', SAY.over, null, 1.4); yield () => this.held || this.since > 60; if (this.held) { yield wait(1.2); yield say('rack', SAY.asks, null, 2.2); yield say('rack', SAY.tell, null, 1.6); } yield* this.#speech(1.2);
  }
  /** The first minute after the light: what each of them does, [seconds, what]. It does not wait for anything */
  #acts() {
    const C = this.crew, j = C.juno, put = (k, act) => { const s = C[k]; s.role = guest; s.rail = null; s.act = act; s.low = 0; }, down = (s, x, z) => { const m = s.mug; if (!m) return; const q = s.f.world(v.set(x, 0.775, z)); s.f.drop('R'); this.level.scene.add(m); m.position.copy(q); m.rotation.set(0, s.f.yaw + 0.8, 0); }; j.waves = false; j.stays = true;
    return [
      [2.2, () => { C.sofa.sinks = true; }], [3.4, () => { put('cup', 'flat'); down(C.cup, -0.02, 0.50); }], [4.6, () => { C.chess.grips = true; }], [5.4, () => { put('table2', 'mouth'); down(C.table2, -0.22, 0.42); }], [6.4, () => { C.renzo.job = 'stir'; C.renzo.left = 99; }], [8.2, () => { j.stays = false; j.hears = true; }], [9.4, () => { const h = C.table1.f.held.R; if (h) h.mesh.visible = false; put('table1', 'head'); }], [10.4, () => { C.walk2.rises = true; }],
      [12.2, () => { C.walk2.rail = null; this.#walk('walk2', WAYS.ruth, Math.atan2(j.f.pos.x - 1.42, 0), 0.95); }], [13.4, () => { C.walk1.rail = null; this.#walk('walk1', WAYS.door1, PI, 0.95); }], [13.6, () => { const s = C.renzo, h = s.f.yaw; if (s.job !== 'stir') return; s.f.drop('R'); put('renzo', 'stove'); s.home = { pos: s.home.pos, yaw: h }; this.level.sound.tap(); }], [16.5, () => { j.hears = false; }],
      [19.5, () => { const s = C.bench; s.rail = null; s.home = { pos: s.home.pos, yaw: PI / 2 }; s.from = s.f.pos.clone(); s.to3 = s.from.clone().setX(2.55); s.act = 'sink'; s.low = 0; }], [21, () => { this.rings = 3; this.#walk('rack', WAYS.phone, -2.2, 1.15); }], [34, () => this.#hush(1)],
    ];
  }
  /** The rumble of the engines steps back while nobody says anything */
  #hush(k) { const o = this.level.sound.out, c = this.game.audio.ctx; if (o && c) o.gain.setTargetAtTime(k, c.currentTime, 1.6); }
  /** What moves on its own after the light */
  #mourns(dt) {
    if (this.since == null || !this.over) return; const C = this.crew, j = C.juno, r = C.walk2, b = C.bench, k = C.rack, T = (this.since += dt), ph = this.phone; while (this.acts?.length && T > this.acts[0][0]) this.acts.shift()[1]();
    if (b.act === 'sink') { b.f.pos.lerpVectors(b.from, b.to3, smooth(0, 1, b.low)); this.level.physics.move(b.wall, b.f.pos.x, b.f.pos.z); }
    // One deck up the gardener has seen it too. For a minute she only looks at the tall window
    const H = C.hana; if (H && this.cat.host?.soul !== H) { const on = T < 60; H.talks = on; if (on) H.sees = TALL; else if (H.sees === TALL) H.sees = null; }
    // She is there: she holds the girl, who has turned to her
    if (T > 13 && !this.ways.walk2 && r.act !== 'holds' && r.f.sit == null && r.f.pos.distanceTo(j.f.pos) < 0.8) { r.act = 'holds'; this.#to(r, j.f.pos); this.#to(j, r.f.pos); this.hug = T; } if (this.hug && T > this.hug + 0.8 && !j.hugs && !(j.word > 0)) { j.hugs = true; j.stays = false; }
    if (this.show && this.focus !== 'captain' && this.focus !== 'juno') this.show = T > 26 ? k.f.pos : T > 18 ? b.f.pos : T > 6.5 ? j.f.pos : PANE;
    if (T > 16 && !this.ways.walk1 && C.walk1.act !== 'door' && C.walk1.f.pos.z < 5.2 && !this.heeds) C.walk1.act = 'door';
    if (this.rings > 0 && (this.gap -= dt) < 0) { this.gap = 1.9; this.rings--; if (this.here) for (let i = 0; i < 8; i++) this.game.audio.tone({ f: i % 2 ? 1030 : 1240, t: 0.09, g: 0.016, delay: i * 0.085, wet: 1 }); }
    if (T > 22 && !this.ways.rack && ph && !this.call && k.f.pos.z < 3.4) { k.act = 'phone'; this.call = true; this.up = 0; this.rings = 0; } if (k.act !== 'phone' || (this.up += dt) < 1.1 || this.level.drift.floating) return;
    const m = k.f.mouth(w), e = k.f.world((this.ear ||= new V()).set(m.x + 0.108, m.y - 0.005, m.z - 0.045)); (this.eq ||= new THREE.Quaternion()).setFromEuler(new THREE.Euler(0, k.f.yaw - PI / 2, 0.38, 'YXZ')); if (!this.held) { this.held = true; this.level.sound.tap(); } ph.lend(e, this.eq);
  }
  /** The captain comes down herself, which she never does. If the cat is on another deck she hears her over the loudspeaker, as everywhere on board. Each line stays until it has been clicked away */
  *#speech(secs) {
    const G = this.game, C = this.crew, c = C.captain, F = this; yield wait(secs); let live = false, cut = false; if (this.on && this.here && this.#comes()) { live = true; yield () => !this.ways.captain || !this.here; live = this.here && !this.ways.captain; this.#hangs(); if (live) { this.heeds = true; C.walk1.act = null; this.#to(C.walk1, c.f.pos); /* he turns round to her */ c.act = 'speaks'; yield wait(1.6); } } this.sits = false; /* from now on nobody sits down there, and whoever does may stay until she has finished */ if (!live) yield* this.#bridge(SAY.captain);
    const lines = (list) => { let done = false; F.tell.begin(list, { who: () => (live ? c.name : 'The captain, over the loudspeaker'), voice: c.P.voice, face: () => C.faces.captain, end: () => { done = true; }, left: () => { done = cut = true; } }); return () => { c.word = F.tell.word || 0; return done; }; };
    yield lines(SAY.lost); /* and here one hears that it is hard for her */ c.word = 0; c.down = live; yield wait(cut ? 0.6 : 3.4); c.down = false; yield wait(0.7); yield lines(SAY.find); c.word = 0; G.note('fare5'); this.show = null; this.told = true; if (this.here) yield* this.#clicks(live); yield wait(2.5); if (this.on && this.here && !this.near.done && C.bench.act === 'sink') { yield this.#say('walk2', SAY.sit, 'cat'); C.bench.called = 'Dario'; } yield wait(1);
  }
  /** Out of the small radio, that evening: two short clicks, and then two more. Whoever was not in the room hears them the next time she comes in */
  *#clicks(live) {
    const G = this.game, C = this.crew, j = C.juno, near = (k) => C[k] && !C[k].away && C[k].deck === 'commons', one = () => { const A = G.audio, c = this.radio.lamp.material.color; c.setRGB(0.5, 3.2, 0.9); A.hiss({ f0: 2300, t: 0.05, g: 0.16, q: 0.8 }); A.tone({ f: 1500, f1: 820, t: 0.03, g: 0.07, type: 'square' }); A.hiss({ f0: 1700, t: 0.10, g: 0.03, delay: 0.05 }); return wait(0.16); }, off = () => this.radio.lamp.material.color.setHex(0x14301c), twice = function* () { yield one(); off(); yield wait(0.30); yield one(); off(); };
    yield () => !C.list.some((s) => s.word > 0); this.focus = 'juno'; this.show = j.f.pos; this.mute = true; /* the music fades as long as there is something to listen for */ yield wait(1.6); yield* twice(); this.hug = 0; j.hugs = false; yield wait(1.1); j.hears = true; yield this.#say('juno', SAY.click, near('walk2') ? 'walk2' : null); if (near('walk2')) yield this.#say('walk2', SAY.heard, 'juno'); yield wait(0.5); yield* twice(); yield wait(0.9); G.note('clicks');
    yield this.#say('juno', SAY.twice_, null); yield this.#say(near('bench') ? 'bench' : 'renzo', SAY.push, 'juno'); if (live) yield this.#say('captain', SAY.keep, 'juno'); j.hears = this.mute = false; this.hug = C.walk2.act === 'holds' ? this.since : 0; this.show = null; if (live) this.focus = 'captain';
  }
  /** Her chair stays where it is, empty, and she comes in through the hatch */
  #comes() { const c = this.crew.captain, f = c.f, x = this.game.camera.position.x > 0 ? -1 : 1, W = WAYS.okoro(x); if (!this.#empty()) return false; this.#put('captain', [...W[0], 0]); c.rail = null; c.last = ''; this.#walk('captain', W, 0.12, 0.95); this.focus = 'captain'; this.show = f.pos; return true; }
  #empty() { const c = this.crew.captain, f = c.f; if (c.deck !== 'bridge' || !c.chair) return false; const g = (this.chair = new THREE.Group()); g.position.copy(f.pos); g.rotation.y = f.yaw; g.add(c.chair.clone(), c.foot_.clone(), c.book.clone()); this.level.scene.add(g); this.chaired = { x: f.pos.x, z: f.pos.z, yaw: f.yaw, play: c.P.do }; for (const m of [c.chair, c.foot_, c.book, c.pen]) m.visible = false; return true; }
  /** What the long table needs of all this (table.js): somebody goes somewhere on their feet, the picture goes dark, the rumble steps back, the captain is not in her chair, and the radio lies next to the girl */
  sends(who, list, yaw, most) { this.#walk(who, list, yaw, most); }
  strides(dt) { for (const k in this.ways) this.#stride(dt, k, this.ways[k], this.crew[k]); }
  dark(f, secs, text) { this.#black(f, secs, text); }
  hushes(k) { this.#hush(k); }
  /** He is back: his bowl is gone from the table (home.js) */
  clears() { this.soup?.removeFromParent(); this.soup = null; }
  sits_(on) { if (on) this.#up(); else this.#empty(); }
  puts() { const j = this.crew.juno; this.level.scene.add(this.radio); this.radio.position.copy(j.f.world(v.set(-0.42, 0.016, 0.22))); this.radio.rotation.set(-PI / 2, 0, j.f.yaw + 0.5); }
  #up() { const c = this.crew.captain, k = this.chaired; if (!k) return; this.chair.removeFromParent(); this.chaired = null; for (const m of [c.chair, c.foot_, c.book, c.pen]) m.visible = true; c.f.sit = c.P.sit; c.f.back = null; c.put(k.x, k.z, k.yaw, 'bridge'); c.f.play('ease', true); c.down = false; c.last = c.late?.last; }
  #end() { this.mute = false; this.#back(); const D = this.level.drift, C = this.crew; this.level.parting = false; this.focus = null; this.now = null; for (const s of C.list) { s.mate = s.heeds = null; if (!this.on) s.sees = null; } D.t = Math.min(D.t, D.wait - 70); C.quiet = 5; this.#hush(1); this.level.later(25, () => { const m = this.game.audio.score; if (m) m.grave = false; }); }

  /** Whom they look at */
  #eyes() {
    const C = this.crew, M = C[this.focus], top = (s, out) => out.copy(s.f.pos).setY(s.f.pos.y + s.f.rise + (s.f.sit != null ? s.f.sit + 0.78 : s.f.S.eyes.y)), to = this.focus === 'window' ? PANE : M && !M.away && M.deck === 'commons' && !this.level.drift.floating ? top(M, (this.mid ||= new V())) : null;
    for (const s of C.list) { if (s.away || s.deck !== 'commons') continue; const m = s.mate, f = s.f; if (m) { const h = (s.eye3 ||= new V()); if (m === 'out') h.copy(PANE); else if (m === 'up') h.set(f.pos.x * 0.8, Y + 3.2, f.pos.z * 0.85); else top(m, h); s.heeds = h; } else s.heeds = null; s.sees = to && s !== M && !(s.awe > 0.5) && !/head|stove|door|sink|holds/.test(s.act) && Math.abs(wrapAngle(Math.atan2(to.x - f.pos.x, to.z - f.pos.z) - f.yaw)) < 1.75 && (this.focus !== 'matti' || (s.t + s.ph * 3) % 13 < 8) ? to : null; }
  }
  /** While she stands near the window and does nothing, the view comes round to it by itself, slowly. Later the same with the captain, wherever in the room she is */
  #turns(dt) { const R = this.game.rig, p = this.cat, S = this.show, far = S && Math.hypot(p.pos.x - S.x, p.pos.z - S.z); if (!S || !R || p.host || this.level.drift.floating || !(R.idle > 1.2) || p.speed > 0.1 || !this.here || (S === PANE ? p.pos.z < 9.2 || Math.abs(p.pos.x) > 1.9 : far < 0.8 || far > 9)) { this.eased = 0; return; } const yaw = Math.atan2(p.pos.x - S.x, p.pos.z - S.z), k = (this.eased = damp(this.eased || 0, 1, 1, dt)); R.yaw = dampAngle(R.yaw, yaw, 1.1 * k, dt); R.pitch = damp(R.pitch, S === PANE ? 0.04 : 0.02, 1.1 * k, dt); }
  update(dt) {
    const G = this.game, L = this.level, C = this.crew, D = L.drift; this.#dark(dt); this.out?.update(dt); this.lock?.update(dt); if (this.mute) G.audio.hark(0.05); if (this.halo) this.halo.visible = !!this.lit && L.picture.from !== 'commons'; this.rest = Math.max(0, (this.rest || 0) - dt); if (this.side > 0 && !this.cat.host) { const R = G.rig; this.side -= dt; if (R.idle > 0.3) R.yaw = dampAngle(R.yaw, -0.9, 2.2, dt); } if (this.cat.host !== this) { if (this.tell.on && D.floating) this.tell.stop(); this.tell.update(dt); }
    if (this.blink != null) { const t = (this.blink += dt); L.dip = t < 0.1 ? 0.25 : t < 0.2 ? 0.85 : t < 0.42 ? 0.12 : t < 0.52 ? 0.6 : t < 0.62 ? 0.4 : t < 1.5 ? 1 : t < 1.58 ? 0.45 : 1; if (t > 1.6) this.blink = null; } if (G.state !== 'play') return;
    if (!this.on && !this.over) {
      if (!this.ready || !this.free || L.dinner.has || D.floating) return; if (this.unseen) return this.#set();
      // She stays in the commons and has nothing left to do: then a little time goes by
      const p = this.cat; this.idles = this.night || p.host || p.pos.z > 8.5 || D.phase !== 'way' ? 0 : (this.idles || 0) + dt; if (this.idles > 14) this.#black(() => { this.#set(); G.hud.hush(); }, 2, 'That evening'); return;
    }
    if (this.on && this.over && !this.tale && !this.night && this.cat.host !== this) { // back to where they belong as soon as nobody looks, or after a while in the dark
      if (this.unseen) return this.#home(); const p = this.cat.pos, way = [this.homes.juno.pos, C.walk1.ends[0].pos, C.walk2.path.at(C.walk2.path.length, v)]; const clear = (x, z) => way.every((q) => Math.hypot(q.x - x, q.z - z) > 1.5); if (this.here && this.free && D.phase === 'way' && !L.dinner.has) this.still = (this.still || 0) + dt; if (this.still > (this.near.done ? 8 : 45)) { this.still = -99; this.#black(() => { const k = this.cat; if (!clear(k.pos.x, k.pos.z)) { const q = [[3.2, 7.2], [-1.5, 8.8], [3.9, -5.6]].find((o) => clear(...o)); if (q) { k.spawn({ x: q[0], z: q[1], yaw: k.yaw }); k.pos.y = Y + 0.02; G.rig.snap(k); } } /* somebody is about to sit down where she is */ this.#home(); G.hud.hush(); C.next = null; C.quiet = 2; }, 2, 'Later that evening'); }
    }
    if (this.on && !this.tale && !this.over && this.here && this.free && D.phase === 'way' && !L.dinner.has && !C.list.some((s) => s.word > 0) && (this.t += dt) > 0.4) { if (!this.n) { this.#mark(1); this.was = G.settings.quest; if (!this.called) L.log.began('ship:farewell'); L.log.follow('ship:farewell'); } L.parting = true; C.next = null; this.tale = this.#tale(); this.now = null; }
    if (this.over && !this.on && !this.tale && this.here && this.free && D.phase === 'way' && !L.dinner.has && G.noted('fare5') && !G.noted('clicks') && !G.noted('case1') && !C.list.some((s) => s.word > 0)) { if ((this.late = (this.late || 0) + dt) > 3) { this.late = 0; this.tale = this.#clicks(false); this.now = null; } }
    // It begins in the commons. If she is somewhere else and has nothing left to do, she hears that he is about to go
    if (this.on && !this.n && !this.called) { this.alone = this.here || !this.free || this.cat.host || D.phase !== 'way' || L.dinner.has || C.list.some((s) => s.word > 0) ? 0 : (this.alone || 0) + dt; if (this.alone > 10) { this.called = true; L.sound.speaker(); G.hud.hint(`Matti, over the loudspeaker: "I\u2019m flying out in a few minutes, once past the big planet and back. If anybody wants to wave, I\u2019m in the commons."`, 10); L.log.began('ship:farewell'); L.log.follow('ship:farewell'); } }
    if (this.on) { for (const k in this.ways) this.#stride(dt, k, this.ways[k], C[k]); this.#goes(dt); this.#visit(dt); this.#mourns(dt); this.#eyes(); this.#turns(dt); } if (!this.tale) return; C.quiet = this.chat ? C.quiet : Math.max(C.quiet, 1);
    if (this.free && (this.here || this.over) && (!this.now || this.now(dt))) { const k = this.tale.next(); if (k.done) { this.tale = null; this.#end(); } else this.now = k.value; }
  }

  // ---- what the cat can do: sit on the ledge under the window, or lie down next to somebody who should not be alone
  target(p) {
    if (p.host) return null; if (this.tell.on) return { pos: p.pos, label: null, range: 9, weight: -9, act: () => this.tell.click() }; if (this.rest > 0 || this.level.drift.floating || !this.on) return null; const b = this.crew.bench, B = b.f.pos;
    if (this.sits && Math.hypot(p.pos.x, p.pos.z - 11.9) < 1.9 && Math.abs(p.pos.y - Y) < 1.2) return { pos: new V(0, Y + 0.75, 12.0), label: 'Sit down at the window', range: 2, weight: -0.4, act: () => this.#sit(p, 'pane') };
    if (this.over && b.act === 'sink' && b.low > 0.95 && !this.sits && Math.hypot(p.pos.x - B.x, p.pos.z - B.z) < 2.1) return { pos: B.clone().setY(Y + 0.4), label: 'Lie down next to Dario', range: 2.1, weight: -0.8, act: () => this.#sit(p, 'near') }; return null;
  }
  #sit(p, at) { const f = this.crew.bench.f; this.at = at; this.sat = 0; this.from3 = p.pos.clone(); this.loose = false; if (at === 'pane') { this.shot = null; this.#shot('window', 0); this.goal = this.seat; this.exit = 'Hop down'; this.game.audio.jump(); } else { this.shot = null; this.#shot('near', 0); this.goal = f.world(new V(0.46, 0, 0.36)).setY(Y); this.crew.bench.called = 'Dario'; this.exit = 'Get up'; this.near.t = 0; this.game.hud.hush(); } p.attach(this); }
  control(dt, p, input, mv) {
    const t = (this.sat += dt), T = this.tell, G = this.game, pane = this.at === 'pane', b = this.crew.bench; if (input.hit('act') && T.on) T.click(); T.update(dt); p.hostSpeed = 0; if (mv.mag < 0.2) this.loose = true;
    if (pane) { const k = smooth(0, 0.5, t); p.pos.lerpVectors(this.from3, this.goal, k); p.pos.y += Math.sin(k * PI) * 0.22; const T = this.over ? this.since ?? 99 : 0, view = this.crew.captain?.act === 'speaks' ? 'captain' : T > 17 ? 'room' : T > 6.5 ? 'juno' : 'window', to = { window: 0, juno: 2.0 }[view] ?? PI; this.#shot(view, dt); p.yaw = dampAngle(p.yaw, to, t < 1 ? 8 : 2.4, dt); p.pose = t < 0.55 ? 'rise' : t < 0.8 || Math.abs(wrapAngle(to - p.yaw)) > 0.3 ? 'stand' : 'sit'; if (this.told && t > 1) return this.#hops(p); }
    else {
      const N = this.near, x = this.goal.x - p.pos.x, z = this.goal.z - p.pos.z, d = Math.hypot(x, z); if (d > 0.04 && !N.t && t < 4) { const k = Math.min(d, dt); p.yaw = dampAngle(p.yaw, Math.atan2(x, z), 7, dt); p.pos.x += (x / d) * k; p.pos.z += (z / d) * k; p.hostSpeed = 1; p.pose = 'walk'; }
      else { N.t += dt; p.pose = N.t < 0.5 ? 'stand' : N.t < 1.4 ? 'loaf' : 'sleep'; p.yaw = dampAngle(p.yaw, b.f.yaw + 0.25, 5, dt); b.pet = N.t > 2.2; if (N.t > 1.2 && N.t < 5) b.gaze = Math.max(b.gaze, 0.4); const k = [2.6, 10, 18, 25].filter((s) => N.t > s).length; if (k > N.n && !G.hud.open && !(b.word > 0)) { b.say(SAY.near[N.n++]); if (N.n === 4 && !N.done) { N.done = true; G.note('near_bench'); G.treat(4, 'You stayed with him', b.f.pos.clone().setY(Y + 0.8)); } } }
    }
    if (t > 0.7 && (input.hit('jump') || (this.loose && mv.mag > 0.4))) { if (pane) return this.#hops(p); p.vel.set(0, 0, 0); return false; } return true;
  }
  /** Down from the ledge, and into the room rather than against the wall. The camera comes from the side, because there is none behind her */
  #hops(p) { p.vel.set(0, 2.2, -2.6); if (this.over) this.side = 1.6; return false; }
  /** Goes over to one of the views from the ledge, in two and a half seconds */
  #shot(k, dt) {
    const S = this.view, [c, to, fov] = SHOTS[k], first = !this.shot; if (this.shot !== k) { this.shot = k; this.turned = first ? 9 : 0; this.look0 = S.look.clone(); this.dist0 = S.dist; } const n = first ? 1 : smooth(0, 2.6, (this.turned += dt)), d = k === 'window' ? 2.35 : 1.2; v.set(...c).sub(w.set(...to)); const l = v.length(); v.divideScalar(l); S.yaw = Math.atan2(v.x, v.z); S.pitch = Math.asin(v.y); S.fov = fov; w.addScaledVector(v, l - d); w.y += Y; if (first) S.look.copy(w); else S.look.lerpVectors(this.look0, w, n); S.dist = first ? d : this.dist0 + (d - this.dist0) * n; S.dip = k === 'window' ? 0.2 : 0;
  }
  released(p) { this.rest = 0.8; this.crew.bench.pet = false; p.hostSpeed = 0; if (this.near.n < 4) this.near.n = 0; }
}
function turn(x, y, z) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)); }
/** How a mug and the flask stand in a right hand, and how the small radio lies in a left one */
const GRIP = turn(0, 0, -PI / 2).multiply(turn(0, -PI / 2, 0)), PALM = [new V(0.006, -0.040, 0.060), turn(PI / 2 - 0.25, 0, 0)];

/** For ?level=ship&story=farewell: everything that has to be there before it, and the progress is not saved. story=goodbye begins after the pause, story=flown when he is gone, story=return when he is on his way back, story=lost right after the light, before the captain has spoken; story=evening begins after all of it, and the others further on, see CASES */
export function rehearse(game, story) {
  if (THEN[story]) { rehearse(game, THEN[story]); for (const k of LOVES[story]) game.progress.notes.add(k); game.settings.quest = 'ship:love'; return; } const L = LOVES[story]; if (L) { const Q = game.progress; Q.save = () => {}; Q.points = 48; Q.got = { boxes: 15, water: 18, mugs: 15 }; Q.notes = new Set(L); if (story !== 'love1') game.settings.quest = 'ship:love'; return; }
  if (BACK.includes(story)) { rehearse(game, 'ready'); for (const k of ['out', 'o_out', 'dish_free', 'dish', 'o_pencil', 'o_king', 'o_world', 'map_on', 'met_matti', 'mat_seen', 'mat_found', 'mat_wink', ...(story === 'back' ? ['mat_home', 'hom_done'] : [])]) game.progress.notes.add(k); game.settings.quest = story === 'back' ? 'ship:map' : 'ship:home'; return; } /* he has been found on the small world */
  const last = ENDS.indexOf(story); if (last >= 0) { rehearse(game, 'answers'); for (const k of ['met_watch', 'tab_call', 'tab_set', 'tab_who', 'tab_when', 'tab_how', 'tab_why', 'card', 'card', 'tern_ready'].slice(0, last + 2)) game.progress.notes.add(k); if (story === 'ready') game.progress.notes.add('comp_card'); game.settings.quest = last > 5 ? 'ship:tern' : 'ship:table'; return; }
  const Q = game.progress; Q.save = () => {}; Q.points = 66; Q.got = { juno: 18, dinner: 24, hold: 24 }; Q.notes = new Set(['arrived', 'up', 'been_up', 'bridge', 'led', 'met_matti', 'met_juno', 'met_captain', 'met_renzo', 'juno_ask', 'juno_yes', 'juno1', 'juno2', 'juno3', 'juno4', 'din_ask', 'din_yes', 'din_beans', 'din_salt', 'din_onion', 'din_done', 'hold_ask', 'hold_yes', 'hold1', 'hold2', 'hold_done', ...['bench', 'rack', 'table1', 'table2', 'cup', 'sofa', 'chess', 'matti', 'walk1', 'walk2', 'captain', 'watch', 'renzo', 'juno'].map((k) => 'cr_' + k)]); const n = CASES.indexOf(story); for (const k of ['fare1', 'fare2', 'fare3', 'fare4', 'farewell'].slice(0, { goodbye: 2, flown: 3, return: 4, lost: 5 }[story] || 0)) Q.notes.add(k); if (n >= 0) for (const k of ['fare1', 'fare2', 'fare3', 'fare4', 'farewell', 'fare5', ...['case_call', 'case1', 'case_screw', 'case_red', 'case_pin', 'case_list', 'case_three', 'lint_call', 'lint_ask', 'lint_open', 'lint_flat', 'lint_full', 'lint_on', 'lint_done'].slice(0, n), ...(n > 2 ? ['met_bench'] : []), ...(n > 5 ? ['met_rack'] : [])]) Q.notes.add(k); const m = WHENS.indexOf(story); if (m >= 0) for (const k of ['fare1', 'fare2', 'fare3', 'fare4', 'farewell', 'fare5', 'met_bench', 'met_rack', 'case_call', 'case1', 'case_screw', 'case_red', 'case_pin', 'case_list', 'case_three', ...['when_call', 'when_ask', 'when_ears', 'when_line', 'when_phone', 'when_who', 'when_run', 'when_strip', 'when_done'].slice(0, m + 1)]) Q.notes.add(k);
  const k2 = TWOS[story]; if (k2) for (const k of ['fare1', 'fare2', 'fare3', 'fare4', 'farewell', 'fare5', 'met_bench', 'met_rack', 'case_call', 'case1', 'case_screw', 'case_red', 'case_pin', 'case_list', 'case_three', 'when_call', 'when_ask', 'when_ears', 'when_line', 'when_phone', 'when_who', 'when_run', 'when_strip', 'when_done', 'lint_call', 'lint_ask', 'lint_open', 'lint_flat', 'lint_full', 'lint_on', 'lint_done', ...['two_call', 'two_ask', 'how_pin', 'how_valve', 'how_done'].slice(0, k2[1]), ...['why_ruth', 'why_sum', 'why_sheet', 'why_same', 'why_map', 'why_done'].slice(0, k2[2]), ...(k2[1] > 1 ? ['met_walk2'] : [])]) Q.notes.add(k);
  if (k2) game.settings.quest = k2[0]; else if (m >= 0 || n > 0) game.settings.quest = m >= 0 ? 'ship:when' : n > 7 ? 'ship:lint' : 'ship:case'; // its marker is on from the beginning
}
/** evening: the girl will call in a moment. call: she has called. case: he sits in front of the airlock. vent: the screw is where it belongs. ribbon: it is in her mouth. rack: he has seen it. notebook: back to the girl. three: all of it is done. And after that, for what rattles (lint.js): rattles: he has called. listen: she helps him. machine: the vent is open. empty: she has the empty battery. charged: she has the other one. lint: it goes with her. quiet: he has thanked her */
const CASES = ['evening', 'call', 'case', 'vent', 'ribbon', 'rack', 'notebook', 'three', 'rattles', 'listen', 'machine', 'empty', 'charged', 'lint', 'quiet'];
/** The first of the three questions (when.js). when: she has called. table: under the long table. line: back to her, one line is wrong. ring: the telephone. who: everybody is drawn. clock: from the bridge to the airlock and back. strip: the drone. paper: it is in her mouth. whendone: she has thanked her */
const WHENS = ['when', 'table', 'line', 'ring', 'who', 'clock', 'strip', 'paper', 'whendone'];
/** The other two questions, how and why, which are open at the same time: [whose marker is on, how many notes of how.js, how many of why.js]. two: the girl has called. rack: the blanket on the rack. pin: it is in her mouth. valve: Dario has told her what it holds. howdone: the girl has thanked her, and why is still open. ruth: the letter on the sofa. sum: how long it takes. keys: the keyboard. sheet: it is in her mouth. map: it hangs on the wall. note: it lies on the floor. whydone: how is still open. lasthow, lastwhy: only this one is missing, and one goes to the girl for it. answers: all three */
const TWOS = { two: ['ship:how', 1, 0], rack: ['ship:how', 2, 0], pin: ['ship:how', 3, 0], valve: ['ship:how', 4, 0], howdone: ['ship:why', 5, 0], ruth: ['ship:why', 2, 0], sum: ['ship:why', 2, 1], keys: ['ship:why', 2, 2], sheet: ['ship:why', 2, 3], map: ['ship:why', 2, 4], note: ['ship:why', 2, 5], whydone: ['ship:how', 2, 6], lasthow: ['ship:how', 4, 6], lastwhy: ['ship:why', 5, 5], answers: ['ship:why', 5, 6] };
/** Everybody at one table (table.js). gather: the captain has called. seat: everybody sits there. proof, proof2: the cat has sat down in front of him, and when is answered. truth: how is, too. card: the three have gone out. solved: she has the card, and it is over */
const ENDS = ['gather', 'seat', 'proof', 'proof2', 'truth', 'card', 'solved', 'desk', 'ready'], BACK = ['home', 'back'];
/** The love story of the two in the hold (love.js), chapter by chapter: love1 begins as early as it can, right after she has been upstairs. love2: the next time the engines rest. love3: after that, she sits on the bags. love4: in the middle of the case, when he is on his feet again, she stands there with a bowl of soup. love5: after the case, both of them are in front of the empty airlock. love5b: he is in there, and the cat has the key. love6: he is locked in. love7: some evening after that, the two of them wait between the crates. love8: all of it is over. THEN: what else has happened by then */
const LOVES = { love1: ['arrived', 'up', 'been_up', 'bridge', 'led', ...['bench', 'rack', 'table1', 'table2', 'cup', 'sofa', 'chess', 'matti', 'walk1', 'walk2', 'renzo', 'juno'].map((k) => 'cr_' + k)] };
LOVES.love2 = [...LOVES.love1, 'met_rack', 'lv_call', 'lv_yes', 'lv_tape', 'lv_pencil', 'lv1']; LOVES.love3 = [...LOVES.love2, 'met_bench', 'lv2']; LOVES.love4 = [...LOVES.love3, 'lv_told', 'lv_box', 'lv_cog', 'lv3']; LOVES.love5 = [...LOVES.love4, 'lv_soup', 'lv4']; LOVES.love5b = [...LOVES.love5, 'lv_key']; LOVES.love6 = [...LOVES.love5b, 'lv5']; LOVES.love7 = [...LOVES.love6, 'lv6']; LOVES.love8 = [...LOVES.love7, 'lv_song', 'lv7'];
const THEN = { love4: 'three', love5: 'solved', love5b: 'solved', love6: 'solved', love7: 'solved', love8: 'solved' };

/** Where the cat begins, if that is not the door to the commons: the deck, x, z and which way she looks. desk: right behind the captain, on the way to the ship's computer. ready: in the cargo hold, with Tern 2 made ready */
export const STARTS = { love1: ['hold', 3.4, 6.6, 0.4], love2: ['hold', 0, 4.7, PI], love3: ['hold', 0, 4.7, PI], love4: ['hold', 0, 4.7, PI], love5: ['hold', 5.0, 1.2, 2.2], love5b: ['hold', -2.6, 8.2, -0.7], love6: ['hold', 5.0, 1.2, 2.2], love7: ['hold', 0, 4.7, PI], love8: ['hold', 0, 4.7, PI], desk: ['bridge', 0.6, 4.9, 0.4], ready: ['hold', 0, 5.0, -0.9] };
