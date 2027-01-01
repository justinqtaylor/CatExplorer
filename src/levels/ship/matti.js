import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Telling } from './talk.js';
import { watchers } from './pals.js';
import { place } from './furnish.js';
import { CHART, Chart } from './chart.js';
import { LINES } from './words.js';

// The man with the little ship. He sits on the floor at the end of the low table and sands the planks of a sailing ship that will never see water. He draws the maps on board, and one of them he shows to nobody any more.
// Whoever sits down with him gets to see it: he rolls it out on the floor, she lies down on it, and he draws round her with his pencil. After that there is a nebula on it. The rest of his story is in MYSTERY.md.

const V = THREE.Vector3, PI = Math.PI, turn = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), v = new V(), w = new V(), a = new V(), b = new V(), c = new V(), wait = (secs) => (dt) => (secs -= dt) < 0;
/** The table with the ship: its middle, and how it is turned. Everything here is told from there: x along it, away from him, and z toward the round window */
const MID = place([0, 6.6, 1.05], 'commons'), TURN = (12 * PI) / 180, CO = Math.cos(TURN), SI = Math.sin(TURN), on = (x, y, z, out = new V()) => out.set(MID.x + CO * x + SI * z, MID.y + y, MID.z - SI * x + CO * z), off = (p, out) => { const x = p.x - MID.x, z = p.z - MID.z; return out.set(CO * x - SI * z, p.y - MID.y, SI * x + CO * z); };
/** Where he sits at work, and which way. Beside him the map lies on the floor, straight in front of the edge of the carpet: the middle of its upper edge, and where he kneels in front of it */
const FLOOR = MID.y, SEAT = on(-0.985, 0, 0.02), WORK = TURN + PI / 2, SHEET = new V(-0.25, FLOOR, 7.2), KNEEL = new V(-0.16, FLOOR, 7.02), TOWARD = new V(0.02, FLOOR, 6.70), HERS = -0.42;
/** Where the map hangs later, see farewell.js */
const BOARD = new V(-1.95, FLOOR + 0.9, 3.4);
/** Where she sits down to listen, the way there from behind him, and where the others sit who came along with her */
const SIT = new V(-1.06, FLOOR, 7.56), ROUND = [new V(-0.85, FLOOR, 6.05), new V(-1.2, FLOOR, 6.85)], WATCH = [new V(-1.8, FLOOR, 7.3), new V(-1.65, FLOOR, 8.15), new V(0.75, FLOOR, 7.9)];

// ---- what he does with his hands
const SAND = [on(-0.56, 0.4345, 0.17), TURN], LATH = [on(-0.53, 0.4245, -0.13), TURN], PEN = turn(0.95, 0.25, 0), PEN_AT = new V(0.006, -0.028, 0.092), PEN_TIP = new V(0, 0, 0.085).applyQuaternion(PEN).add(PEN_AT), IN = { sand: [new V(0.004, -0.034, 0.082), turn(0, 0, 0)], lath: [new V(0.002, -0.030, 0.170), turn(0, 0.10, 0)] }, OUTL = new V(1, 0.3, 0.25), OUTR = new V(-1, 0.3, 0.25);
/** The movements of his body, called by crew.js. s.knee: 0 at the table, 1 in front of the map. s.map: what he does there: 'roll', 'show', 'draw' */
export function work(s, dt, n, f) {
  const L = s.level, D = L.drift; if (!s.kit) { s.kit = {}; for (const k of ['sand', 'lath']) { const q = k === 'sand' ? SAND : LATH, m = (s.kit[k] = { put: s.thing(k, true), own: s.thing(k) }); m.put.position.copy(q[0]); m.put.rotation.y = q[1] + (k === 'lath' ? PI / 2 : 0); L.scene.add(m.put); } s.pen = s.thing('pencil'); s.has = null; s.reach = 0; s.u = 0; s.knee = s.round = s.lean = 0; }
  // When somebody sits down with him he puts down what he holds and turns round to her on the floor (`round`), and for the map he gets onto his knees (`knee`)
  const talk = s.talks || s.word > 0 || s.gaze > 0, rests = D.phase !== 'way', go = s.map && !D.floating ? 1 : 0, hers = (s.map || s.talks) && !D.floating ? 1 : 0, free = !s.has && !s.reach, was = s.knee + s.round; if (hers ? free : !s.knee) s.round = clamp(s.round + clamp(hers - s.round, -dt / 1.3, dt / 1.3)); if (go < s.knee || s.round > 0.7) s.knee = clamp(s.knee + clamp(go - s.knee, -dt / 1.15, dt / 1.15)); const k = smooth(0, 1, s.knee), o = smooth(0, 1, s.round); if (was !== s.knee + s.round || !s.set) { s.set = true; f.pos.copy(SEAT).lerp(TOWARD, o).lerp(KNEEL, k); L.physics.move(s.wall, f.pos.x, f.pos.z); } f.yaw = (WORK + (HERS - WORK) * o) * (1 - k);
  f.sit = 0.27 * smooth(0.25, 0.9, s.knee); s.u += talk ? 0 : dt; const down = s.knee > 0; f.rise = 0.09 * n + Math.sin(s.t * 0.5) * 0.012 * n; f.point = null; let bow = 0.46 * (1 - n * 0.7);
  if (down) { // on his knees, his feet behind him
    s.foot('L', 0.10 + 0.05 * (1 - k), 0.07 + f.rise, 0.30 - 0.62 * k, k * 1.6); s.foot('R', -0.10 - 0.05 * (1 - k), 0.07 + f.rise, 0.36 - 0.66 * k, k * 1.6); s.FL.pole = a.set(0.25 + 0.6 * (1 - k), 0.2 - 0.9 * k, 1).clone(); s.FR.pole = a.set(-0.25 - 0.6 * (1 - k), 0.2 - 0.9 * k, 1).clone();
  } else { const y = f.rise * 0.7 + 0.05 * Math.sin(o * PI), z = -0.06 * Math.sin(o * PI); s.foot('L', -0.12, 0.062 + y + 0.05 * n, 0.27 + 0.05 * n + z, 0); s.foot('R', 0.13, 0.066 + y + 0.02 * n, 0.36 + z, 0); s.FL.z.set(-0.8, -0.15, 0.55); s.FR.z.set(0.8, -0.15, 0.5); s.FL.pole = OUTL; s.FR.pole = OUTR; }
  if (s.held !== s.has) { s.held = s.has; for (const q in s.kit) s.kit[q].put.visible = s.has !== q; if (s.has) f.hold('R', s.kit[s.has].own, ...IN[s.has]); else if (!s.pencil) f.drop('R'); }
  if (!!s.pencil !== !!s.drew) { s.drew = !!s.pencil; if (s.pencil) f.hold('R', s.pen, PEN_AT, PEN); else f.drop('R'); }
  if (n > 0.05 && !down) { s.edge('L', 0.21, 0.42, 0.27); s.edge('R', -0.21, 0.42, 0.27); if (!f.look) f.look = f.world(w.set(0, 0.6, 0.8)); } else if (down) bow = kneels(s, dt, k, f); else if (o > 0.02) { // sits there and talks, his hands on his knees. Now and then one of them helps
    bow = 0.13; const g = (s.waves = damp(s.waves || 0, s.word > 0.3 && s.t % 7 < 3.4 ? 1 : 0, 3, dt)); s.hand('L', b.set(0.235, 0.265 + f.rise, 0.245), [-0.12, -0.42, 0.9], [0.12, 0.88, 0.42], [0.35, 0.3, 0.3]); s.hand('R', b.set(-0.235 + 0.04 * g, 0.265 + 0.13 * g + 0.02 * g * Math.sin(s.t * 3.1), 0.245 + 0.07 * g), [0.12 + 0.25 * g, -0.42 + 0.5 * g, 0.9], [-0.12 - 0.5 * g, 0.88 - 0.55 * g, 0.42], [0.35, 0.3, 0.3]);
  } else table(s, dt, f, talk, rests || hers);
  // As far as he has to reach on the map, he comes forward onto one hand
  s.far = damp(s.far || 0, down ? s.reaches || 0 : 0, 2.6, dt); s.reaches = 0; f.back = 0.13 * s.far; if (s.far > 0.004) { f.tip.setFromAxisAngle(AX, 0.62 * s.far).slerp(ID, n); f.free = 1; } f.bow = bow;
}
const AX = new V(1, 0, 0), ID = new THREE.Quaternion();
/** On the end of the table: first the block with the sandpaper, then a new plank, held against the ribs and looked along */
function table(s, dt, f, talk, stop) {
  const w0 = s.u % 27, want = stop ? null : w0 < 16 ? 'sand' : w0 < 25.5 ? 'lath' : null; s.fast = false; if (s.has === want) s.reach = 0;
  if (s.has !== want && (s.reach || !talk || stop)) { // to its place on the table, and there it is taken up or put down
    const q = (s.has || want) === 'sand' ? SAND[0] : LATH[0]; s.reach = Math.min(1, (s.reach || 0) + dt / 0.75); f.local(a.copy(q), b); s.hand('R', b.add(v.set(-0.01, 0.045, -0.085)), [0.1, -0.35, 0.92], [0.05, 0.92, 0.35], [0.5, 0.45, 0.1]); if (s.reach === 1) { s.has = s.has ? null : want; s.reach = 0; s.level.game.audio.tick?.(0.35); }
  } else if (s.has === 'sand') { // along the planks at the stern
    const run = talk ? 0 : 1; s.on = damp(s.on || 0, run, 4, dt); const t = s.u * 8.2, rub = Math.sin(t) * 0.052 * s.on, spot = Math.floor(s.u / 5) % 3; s.spot = damp(s.spot ?? 0, spot, 2, dt); f.local(on(-0.13 + 0.02 * s.spot + rub, 0.545 + 0.030 * s.spot, 0.150, a), b); s.fast = s.on > 0.5; s.hand('R', b.add(v.set(-0.028, 0.012, -0.082)), [0.05, -0.12, 1], [-0.93, 0.36, 0.05], [0.45, 0.55, 0.1]); if (run && s.near < 3.2 && Math.sin(t) > 0 !== s.back) { s.back = !s.back; s.level.game.audio.hiss({ f0: s.back ? 3100 : 2500, f1: s.back ? 2500 : 3300, t: 0.26, g: 0.011 * smooth(3.4, 1, s.near), q: 0.7 }); }
  } else if (s.has === 'lath') { // is it straight? does it fit?
    const fit = smooth(20.6, 21.6, w0) * smooth(25.4, 24.6, w0); a.set(-0.12, 0.66, 0.24); f.local(on(-0.36, 0.565, 0.150, c), b); a.lerp(b.add(v.set(-0.03, 0.01, -0.08)), fit); s.hand('R', a.clone(), [0.10 - 0.06 * fit, 0.10 - 0.12 * fit, 0.98], [-0.85, 0.5, 0.05], [0.72, 0.7, 0]); if (!f.look && fit < 0.4) f.look = f.world(w.set(-0.02, 0.62, 1.1));
  } else s.let('R');
  f.local(on(-0.35, 0.628, -0.085, a), b); s.hand('L', b.add(v.set(0.045, 0.045, -0.085)), [-0.28, -0.25, 0.92], [0.45, 0.87, 0.15], [0.42, 0.5, 0.2]); if (!f.look) f.look = on(-0.2, 0.56, 0.08, w).clone();
}
/** In front of the map: his hands go with the roll, a finger shows something, or the pencil goes round her */
function kneels(s, dt, k, f) {
  const C = s.chart; let far = 0, bow = 0.16; s.fast = false; if (s.map === 'draw' && s.tipAt) { // one hand holds him up beside her, the other one draws
    f.local(s.tipAt, a); s.reaches = far = clamp((a.z - 0.16) / 0.55); s.fast = s.quick; const over = (s.over = damp(s.over || 0, smooth(0.3, 0.5, a.z), 4, dt)); /* past her, from above */ s.tip('R', a.clone(), [0.30 - 0.3 * clamp((a.x + 0.2) / 0.5, -1, 1), -0.62 - 0.6 * over, 0.66 - 0.3 * over], [0.12, 0.70 - 0.3 * over, 0.62 + 0.3 * over], PEN_TIP, [0.78, 0.7, 0], w.set(-0.9, 0.25 + 0.5 * over, -0.4).clone()); s.hand('L', b.set(0.46, 0.055 + 0.2 * (1 - far), 0.24 + 0.1 * far), [-0.15, -0.5 * (1 - far), 1], [0, 1, 0.4 * (1 - far)], [0.15, 0.2, 0.7]); f.look = s.tipAt; return (s.lean = damp(s.lean, 0.42 + 0.62 * far, 2.6, dt));
  }
  if (s.map === 'show' && s.at) { f.local(s.at, a); s.reaches = far = clamp((a.z - 0.10) / 0.6); f.point = 'R'; const d = b.copy(a).sub(v.set(-0.17, 0.55, 0.15)).normalize(); s.hand('R', c.copy(a).addScaledVector(d, -0.165).setY(Math.max(0.09, a.y - d.y * 0.165)), [d.x, d.y, d.z], [0, 0.75, 0.6], [0.95, 0.7, 0]); s.hand('L', b.set(0.19, 0.34, 0.24), [-0.25, -0.35, 0.9], [0.1, 0.92, 0.35], [0.3, 0.3, 0.3]); if (!f.look) f.look = s.at; s.lean = damp(s.lean, 0.45 + 0.5 * far, 2.6, dt); return s.lean; }
  const roll = C && Math.abs(C.want - C.open) > 0.01, z = roll || (s.map === 'roll' && C.open < 0.02) ? C.edge + 0.02 : -1; if (z >= 0 && k > 0.8) { const q = Math.min(z, 0.62); far = clamp(q / 0.7); for (const e of [1, -1]) s.hand(e > 0 ? 'L' : 'R', b.set(0.26 * e - 0.05, 0.085, q + 0.12), [-0.1 * e, -0.3, 0.95], [0, 0.95, 0.3], [0.4, 0.4, 0.3]); if (!f.look) f.look = f.world(w.set(0, 0, q + 0.3)).clone(); s.lean = damp(s.lean, 0.36 + 0.62 * far, 3, dt); return s.lean; }
  s.hand('L', b.set(0.17, 0.35, 0.24), [-0.25, -0.35, 0.9], [0.1, 0.92, 0.35], [0.3, 0.3, 0.3]); s.hand('R', b.set(-0.17, 0.35, 0.24), [0.25, -0.35, 0.9], [-0.1, 0.92, 0.35], [0.3, 0.3, 0.3]); s.lean = damp(s.lean, 0.14, 2.4, dt); return s.lean;
}

// ---- what he says
const SAY = {
  one: ['Sit down with me. The glue needs another hour to dry anyway.', 'I\u2019m Matti, and I draw the maps on this ship.', 'There\u2019s one I haven\u2019t finished, and the others have stopped asking about it.'], ask: 'Do you want to see that map?', yes: ['Good, let me make some room.'], no: ['Another time, then.'], back: ['There you are again. Sit down, I\u2019ve still got the map here.'], still: ['There you are again, and the glue still isn\u2019t dry.'],
  two: ['This line here is our way from home, and every mark on it is one year.', 'And this thin line is where I want to go. There\u2019s something out there that doesn\u2019t even have a name yet.', 'I first saw it in March, through the round window behind you: a tiny light. And then it turned blue for nine seconds.', 'It\u2019s turned blue four more times since then, and I timed it. Nine seconds, every time.', 'The others say it\u2019s a scratch in the glass. So I cleaned the glass, and it\u2019s still there.'],
  three: ['I\u2019m trying to find something that isn\u2019t on any map. And now you\u2019re lying right on top of it.', 'No, no, stay there and hold still.'],
  four: ['There, I\u2019ve drawn a line around you, so now there\u2019s a nebula on my map that looks like a cat.', 'I think it\u2019s a world, a very small one. It\u2019s warm, it has air, and I could walk all the way around it before breakfast.', 'The others don\u2019t believe me.', 'Thank you. It feels good to show it to somebody.'], end: ['You don\u2019t have to get up, because I\u2019ve still got some planks to sand.'],
  again: ['You still fit inside the line.', 'Lie down, the glue needs another hour.', 'I was about to look something up on this map, but that can wait.', 'I looked for my small light again last night. It\u2019s still there.'], left: 'The map can wait.', rests: 'Matti wanted to finish that map with you. It\u2019s staying up there just the way it is.',
};
const MORE = [['This little ship will never see any water. I just like building.', 'Cutting the planks is easy. The hard part is waiting for the glue.', 'Sit down, if you like. Just don\u2019t step on the roll of paper.'], ['The map\u2019s still here, if you want to see the rest of it.', 'Cutting the planks is easy. The hard part is waiting for the glue.'], ['There\u2019s a nebula shaped like a cat on my map now.', 'I look for my small light every evening. It\u2019s still there.', 'This little ship will never see any water. I just like building.']];

export class Matti extends Toy {
  constructor(level) {
    super(level, 'matti'); const G = this.game, s = (this.soul = level.crew.matti); this.tell = new Telling(level); this.n = [1, 2].filter((k) => G.noted('matti' + k)).length; this.yes = G.noted('matti_yes'); this.exit = 'Get up'; this.stands = true; this.rest = 0; this.after = -1; this.drawn = 0; this.view = { yaw: 0.3, pitch: 0.36, dist: 3, dip: 0.3, fov: 40, soft: true, look: new V() }; s.more = MORE[this.n];
    const C = (this.chart = s.chart = level.starChart); C.group.position.copy(SHEET); C.group.updateMatrixWorld(true); C.isle.value = this.n > 1 ? 1 : 0; this.#straps(); this.dry = 0;
    level.log.add({ id: 'ship:matti', title: 'An unfinished map', get from() { return s.name; }, act: 'matti', get about() { return s.away ? 'Matti hasn\u2019t finished his map yet. It\u2019s on the notice board next to the door to the shaft.' : 'The man with the little ship draws the maps on board. One of them isn\u2019t finished, because it shows something that nobody else believes in.'; }, begun: () => this.yes, done: () => this.over || G.noted('matti3') || G.noted('mat_found'), offer: () => !this.yes && !s.away && !this.back && G.noted('matti_ask'), take: () => this.#take(), next: () => this.#next(), marks: () => { const k = s.away ? level.lead(BOARD, 'The map on the notice board') : level.lead(v.copy(SEAT).setY(MID.y + 0.9).clone(), this.where); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.6, label: k.label }]; } });
  }
  get over() { return this.n > 1; }
  /** He has come back from his small world (home.js). The map hangs beside the door from then on, and he works on his ship or talks */
  get back() { return !!this.level.home?.back; }
  get where() { return `${this.soul.name}, on the floor at the table with the model ship`; }
  #take() { this.yes = true; this.game.note('matti_yes'); this.level.log.began('ship:matti'); }
  #next() { if (this.soul.away) return 'Look at his map once more. It\u2019s on the notice board next to the door to the shaft'; if (this.cat.host === this && !this.lying && this.soul.map !== 'show') return 'Listen to Matti'; if (this.cat.host === this) return this.lying ? (this.n > 1 ? 'Stay as long as you like' : 'Hold still') : 'Lie down on the map'; return this.n ? 'Sit down with Matti once more, on the floor at the table with the model ship, and lie down on his map' : 'Sit down with Matti. He\u2019s sitting on the floor at the table with the model ship, right behind the door to the shaft'; }
  /** Two bands on the floor. They hold the roll while the engines rest */
  #straps() {
    const g = new THREE.BufferGeometry(), P = [], Q = [], I = [], n = 14, r = 0.035; for (let i = 0; i <= n; i++) { const t = (i / n) * PI, y = Math.sin(t), z = 0.034 - Math.cos(t) * (1 + 0.35 * (1 - y)); for (const e of [-1, 1]) { P.push(e * 0.016, y * r * 2, 0.031 - Math.cos(t) * r * (1 + 0.45 * (1 - y))); Q.push(0, y + 0.1, -Math.cos(t)); } if (i < n) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); const m = new THREE.MeshStandardMaterial({ color: 0x24507c, roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.4 }); this.bands = [-0.36, 0.36].map((x) => { const o = new THREE.Mesh(g, m); o.position.set(x, 0, 0); o.userData.noWall = true; this.chart.group.add(o); return o; });
  }

  target(p) {
    const s = this.soul, d = Math.min(Math.hypot(SEAT.x - p.pos.x, SEAT.z - p.pos.z), this.chart.open > 0.9 ? Math.hypot(this.lieAt.x - p.pos.x, this.lieAt.z - p.pos.z) + 0.4 : 9), q = off(p.pos, a); if (p.host || this.level.farewell?.on || s.away || this.back || (Math.abs(q.x) < 0.85 && Math.abs(q.z) < 0.42) /* under the table */ || this.rest > 0 || this.level.drift.phase !== 'way' || Math.abs(p.pos.y - s.floor) > 0.3 || d > 1.9) return null;
    return { pos: v.copy(this.over ? this.lieAt : s.f.pos).setY(s.floor + 0.4).clone(), label: this.over ? 'Lie down on the map' : s.met && s.said ? `Sit down with ${s.name === 'Matti' ? 'Matti' : 'the man with the little ship'}` : 'Sit down with the man with the little ship', range: 2.3, weight: -0.7, act: () => this.sit(p) };
  }
  get lieAt() { return this.chart.at(...CHART.cat, (this.lie_ ||= new V())).setY(MID.y); }
  sit(p) {
    const s = this.soul, G = this.game, R = G.rig; this.t = 0; this.free = this.bye = this.lying = this.idle = this.high = false; this.now = null; this.first = !s.said; s.talks = s.met = true; s.said ||= 1; s.owes = 0; G.note('cr_matti'); G.hud.hush(); const y = 0.3; this.view.yaw = y + wrapAngle(R.yaw - y); this.view.pitch = R.pitch; this.view.dist = R.dist; this.view.look.copy(p.pos).setY(p.pos.y + 0.5); p.attach(this); watchers(this.level, WATCH, ROUND[1], () => p.host === this); this.tale = this.#story(p);
  }

  // Each step gives back a function that is called with every picture until it says true
  *#story(p) {
    const s = this.soul, G = this.game, C = this.chart; if (this.over) { if (C.open < 0.99) { yield* this.#walk(p, SIT); yield* this.#unroll(); } yield* this.#lie(p); s.map = null; yield wait(1.4); yield this.#say([SAY.again[(this.after = (this.after + 1) % SAY.again.length)]]); s.talks = false; this.idle = true; yield () => false; }
    yield* this.#walk(p, SIT); yield wait(0.4); if (this.yes) yield this.#say(SAY.back); else { let go = false; const knows = G.noted('met_matti'); G.note('matti_ask'); yield this.#say([...(this.first ? [LINES.matti.first] : []), ...(knows ? SAY.still : SAY.one), { ask: SAY.ask, answers: [{ label: 'Look at his map', then: () => { go = true; if (!this.yes) this.#take(); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }]); if (!go) return void (this.bye = true); }
    yield* this.#unroll(); if (this.n < 1) { s.map = 'show'; yield this.#say(SAY.two); s.at = null; this.#step(1, 4, 'Something without a name'); } s.map = 'show'; yield this.#choose('Lie down on the map');
    yield* this.#lie(p); yield wait(0.7); s.at = null; if (!this.drawn) yield this.#say(SAY.three); else yield wait(0.4); yield* this.#draw(p); s.awe = 0; yield wait(0.5); this.#step(2, 8, 'A nebula'); G.audio.fanfare?.(); yield this.#say(SAY.four); this.#thanks(); this.high = false; yield wait(0.8); yield this.#say(SAY.end); s.map = null; s.talks = false; this.idle = true; yield () => false;
  }
  *#unroll() { const s = this.soul, C = this.chart, G = this.game; s.map = 'roll'; yield () => s.knee > 0.97; if (C.open < 0.99) { yield wait(0.35); C.want = 1; G.audio.rustle?.(0.10); let t = 0; yield (dt) => { t += dt; if (t > 0.5 && t - dt <= 0.5) G.audio.rustle?.(0.07); return C.open > 0.995; }; } s.map = 'show'; }
  /** His pencil goes round her once, from the tip of her tail and back to it. Where it stopped the last time it goes on */
  *#draw(p) {
    const s = this.soul, W = CHART.way, C = this.chart, G = this.game, at = (u, out) => { const x = clamp(u) * (W.length - 1), i = Math.min(W.length - 2, Math.floor(x)), f = x - i; return C.at(W[i][0] + (W[i + 1][0] - W[i][0]) * f, W[i][1] + (W[i + 1][1] - W[i][1]) * f, out); }; s.map = 'show'; s.pencil = true; s.tipAt = at(this.drawn, new V()).clone(); s.map = 'draw'; s.quick = false; this.high = true; yield wait(1.3); s.quick = true; const secs = 14; let rub = 0;
    yield (dt) => { const pace = 0.75 + 0.35 * Math.sin(this.drawn * 60) * Math.sin(this.drawn * 23); this.drawn = Math.min(1, this.drawn + (dt / secs) * pace * 1.15); at(this.drawn, s.tipAt); C.isle.value = Math.max(0.002, this.drawn * 0.85); (p.gaze ||= new V()).copy(s.tipAt).setY(s.tipAt.y + 0.05); G.hud.timer(1 - this.drawn, Math.ceil((1 - this.drawn) * secs), 'Lying still'); if ((rub -= dt) < 0) { rub = 0.16 + Math.random() * 0.16; G.audio.hiss({ f0: 3600 + Math.random() * 1200, f1: 3000, t: 0.12 + Math.random() * 0.1, g: 0.012, q: 1.1 }); } return this.drawn >= 1; };
    G.hud.timer(null); s.quick = false; p.gaze = null; let t = 0; yield (dt) => { C.isle.value = 0.85 + 0.15 * smooth(0, 1.6, (t += dt)); s.tipAt.y = MID.y + 0.03 + 0.05 * smooth(0, 0.5, t); return t > 1.6; }; s.pencil = false; s.tipAt = null; s.map = 'show';
  }
  #say(list) {
    const s = this.soul; let done = false; const heard = (t) => { if (t === SAY.one[1]) this.game.note('met_matti'); const k = SAY.two.indexOf(t); if (k === 0) s.at = this.chart.at(0.165, 0.455).setY(MID.y + 0.05).clone(); else if (k === 1) s.at = this.chart.at(0.694, 0.312).setY(MID.y + 0.012).clone(); else if (k > 1) s.at = null; }; this.tell.begin(list, { who: () => s.name, voice: s.P.voice, face: () => this.level.crew.faces.matti, heard, end: () => { done = true; } }); return () => done;
  }
  /** She decides when it goes on */
  #choose(label) { let t = 0; return (dt, input) => { this.idle = (t += dt) > 8; if (input.hit('act')) return !(this.idle = false); if (this.game.state === 'play') this.game.hud.prompt(label); return false; }; }
  #thanks() { if (!this.owes) return; this.owes = false; this.level.log.ended('ship:matti'); }
  #step(n, points, label) { this.owes = n > 1; this.n = n; this.soul.more = MORE[n]; this.game.note('matti' + n); this.earn(points, label, v.copy(this.soul.f.pos).setY(this.soul.floor + 0.7)); if (n < 2) this.level.log.moved('ship:matti'); }
  *#lie(p) { const at = this.lieAt.clone(); if (p.pos.z < 7.24) yield* this.#walk(p, SIT); this.sits = false; yield* this.#go(p, [at]); yield (dt) => { p.yaw = dampAngle(p.yaw, PI / 2, 5, dt); const k = Math.abs(wrapAngle(PI / 2 - p.yaw)); p.hostSpeed = k > 0.3 ? 0.4 : 0; return k < 0.06; }; this.lying = true; this.game.audio.rustle?.(0.05); }
  /** On her own feet, never through him, over the table or behind it */
  *#walk(p, to) {
    const { x, z } = p.pos, back = x > -0.8 && z < 6.6 + (x > 1 ? 0 : 0.25), way = x < -0.8 ? [] : back ? ROUND : z < 7.4 ? [new V(Math.max(x, 0.5), FLOOR, 7.52)] : []; this.sits = false; yield* this.#go(p, [...way, to]);
    yield (dt) => { const k = this.#face(p); p.yaw = dampAngle(p.yaw, k, 6, dt); const o = Math.abs(wrapAngle(k - p.yaw)); p.hostSpeed = o > 0.3 ? 0.4 : 0; return o < 0.12; }; this.sits = true;
  }
  *#go(p, way) { let speed = 0; for (const [i, q] of way.entries()) yield (dt) => { const last = i === way.length - 1, dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); if (d < (last ? 0.03 : 0.25)) return true; const k = Math.atan2(dx, dz), o = Math.abs(wrapAngle(k - p.yaw)); if (d > 0.08) p.yaw = dampAngle(p.yaw, k, 7, dt); speed = damp(speed, o < 0.8 || d < 0.08 ? Math.min(last ? 1.2 : 1.7, 0.22 + d * 1.8) : 0.15, 8, dt); const m = Math.min(d, speed * dt); p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.hostSpeed = speed; return false; }; p.hostSpeed = 0; }
  #face(p) { return Math.atan2(this.soul.f.pos.x - p.pos.x, this.soul.f.pos.z - p.pos.z); }

  control(dt, p, input, mv) {
    const T = this.tell, s = this.soul, quiz = !!T.on?.quiz; this.t += dt; p.hostSpeed = 0; p.pos.y = damp(p.pos.y, s.floor + (this.lying ? 0.004 : 0), 14, dt); T.update(dt, input); s.word = T.word; if (s.talks) s.gaze = Math.max(s.gaze, 0.5); if (T.on && input.hit('act')) T.click();
    if (!this.now || this.now(dt, input)) { const k = this.tale.next(); if (k.done || this.bye) return false; this.now = k.value; }
    if (this.sits && !this.lying) p.yaw = dampAngle(p.yaw, this.#face(p), 6, dt); p.pose = p.hostSpeed > 0.05 ? 'walk' : this.lying ? 'sleep' : this.sits ? 'sit' : 'stand'; p.model.purr = damp(p.model.purr || 0, this.lying && !this.high ? 1 : 0, 1.5, dt); if (!this.lying) { p.gaze ||= new V(); if (s.at && s.map === 'show') p.gaze.copy(s.at); else p.gaze.copy(s.eyes).setY(p.gaze.y - 0.1); } else if (!s.quick) p.gaze = null;
    // First both of them, then the map from above
    const L = this.view.look, S = this.view, lay = this.lying, up = this.high, by = up && s.map === 'draw' /* while he draws from lower down and past his arm, so that he leans over behind her and not in front of her */, r = (this.ease = damp(this.ease || 0, 1.8, 1, dt)), show = this.chart.want && s.map, m = this.chart.at(CHART.W / 2 + (up || lay ? 0.03 : -0.05), up ? 0.50 : lay ? 0.52 : show ? 0.53 : 0.55, w); L.x = damp(L.x, m.x, r, dt); L.y = damp(L.y, s.floor + (by ? 0.24 : up ? 0.06 : lay ? 0.12 : show ? 0.10 : 0.36), r, dt); L.z = damp(L.z, m.z, r, dt); S.yaw = damp(S.yaw, by ? 0.2 : up ? 0.08 : show ? 0.16 : 0.3, r, dt); S.pitch = damp(S.pitch, by ? 0.5 : up ? 0.98 : lay ? 0.80 : show ? (S.dist < 2.45 ? 0.95 : 0.34) : 0.30, r, dt); S.dist = damp(S.dist, up || lay || show ? 2.15 : 3.1, r * 1.3, dt); /* first closer and then up, because a paper chain hangs under the ceiling there */
    if (this.chose && !quiz) this.free = false; this.chose = quiz; if (mv.mag < 0.2) this.free = true; if (this.t > 0.5 && (input.hit('jump') || (this.free && mv.mag > 0.4 && (!quiz || (Math.abs(input.move.x) > 0.5 && Math.abs(input.move.y) < 0.5))))) return false; return true;
  }
  released(p) {
    const s = this.soul; this.tell.stop(); this.tale = this.now = null; this.game.hud.timer(null); p.gaze = null; p.hostSpeed = 0; p.model.purr = 0; p.vel.set(0, 0, 0); s.talks = false; s.word = 0; s.map = s.at = s.tipAt = null; s.pencil = s.quick = false; this.ease = 0; this.rest = 0.8; if (this.yes && !this.over && !this.told) { this.told = true; this.level.later(0.7, () => this.level.crew.remark('matti', SAY.left)); } if (this.owes) { let n = 0; const say = () => { if (!this.level.crew.free && n++ < 9) return this.level.later(1, say); this.level.crew.remark('matti', SAY.four[3], true); this.#thanks(); }; this.level.later(0.7, say); } /* gone before he could say it */ this.lying = this.sits = false;
  }
  /** He is gone, and his map was never finished. She looks at it once more, and the girl next to it says what becomes of it */
  #rests(dt) {
    const L = this.level, p = this.cat, G = this.game, id = 'ship:matti'; if (!this.yes || this.over || G.noted('matti3') || !L.farewell.over || L.farewell.tale) return; this.stay = !p.host && !L.drift.floating && Math.abs(p.pos.y - FLOOR) < 0.8 && Math.hypot(p.pos.x - BOARD.x, p.pos.z - BOARD.z) < 2 && L.crew.free ? (this.stay || 0) + dt : 0; if (this.stay < 1) return;
    L.crew.remark('juno', SAY.rests, true); G.note('matti3'); if (G.settings.quest === id) L.log.follow(L.log.active[0]?.id); /* without a word about a quest */
  }
  /** Before the engines rest he rolls the map up, and afterwards, once she has seen it, he spreads it out again */
  /** The block and the plank on his table are not tied down, so they hang in the air as long as nothing weighs anything, whether he sits there or not */
  #floats(dt) {
    const K = this.level.crew.matti.kit, D = this.level.drift; if (!K || (this.up || 0) === 0 && D.weight === 1) return; const n = (this.up = D.weight === 1 && this.up < 0.004 ? 0 : damp(this.up || 0, 1 - D.weight, D.weight < 0.5 ? 0.8 : 5, dt)), t = (this.air = (this.air || 0) + dt);
    for (const k in K) { const q = k === 'sand' ? SAND : LATH, i = k === 'sand' ? 0 : 2.1, m = K[k].put; m.position.copy(q[0]); m.position.y += n * (0.10 + 0.05 * i + 0.02 * Math.sin(t * 0.7 + i)); m.position.x += n * 0.02 * Math.sin(t * 0.31 + i); m.rotation.set(n * 0.5 * Math.sin(t * 0.43 + i), q[1] + (k === 'lath' ? PI / 2 : 0) + n * 0.35 * Math.sin(t * 0.27 + i), n * 0.35 * Math.sin(t * 0.37 + i)); }
  }
  update(dt) { this.#floats(dt);
    if (this.back) return; if (this.soul.away) return this.#rests(dt); if (this.level.farewell?.on) return; this.rest -= dt; const s = this.soul, C = this.chart, D = this.level.drift, p = this.cat, mine = p.host === this, away = D.phase !== 'way'; this.dry = away ? 0 : this.dry + dt; const q = p.pos, under = Math.abs(q.x - SHEET.x) < 0.85 && q.z > 7.0 && q.z < 8.3 && Math.abs(q.y - FLOOR) < 0.3 && !D.floating;
    if (!mine && s.f.group) { if (away && C.want && !under) { s.map = 'roll'; if (s.knee > 0.97 || D.floating) { C.want = 0; this.game.audio.rustle?.(0.06); } } else if (!away && this.n && !C.want && this.dry > 5 && !under) { s.map = 'roll'; if (s.knee > 0.97) { C.want = 1; this.game.audio.rustle?.(0.06); } } else if (s.map === 'roll' && Math.abs(C.want - C.open) < 0.01) s.map = null; else if (s.map === 'roll' && !away && under && !C.want) s.map = null; }
    C.update(dt); const k = smooth(0.10, 0.0, C.open); for (const o of this.bands) o.scale.y = 0.05 + 0.95 * k;
  }
  markers() { return this.over || this.soul.away || this.back ? [] : [this.level.lead(v.copy(SEAT).setY(this.soul.floor + 0.9).clone(), this.where)]; }
}
