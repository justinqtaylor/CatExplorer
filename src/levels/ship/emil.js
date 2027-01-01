import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { Seat } from './talk.js';
import { cabin } from './below.js';
import { DECK } from './plan.js';

// Emil at the desk in his cabin. He writes letters again, and this time his own name is under them. She can sit down beside the sheet, and take one of them up to Ruth.
// cab_emil: she has been here. cab_ask: he has asked her. cab_gave: Ruth has the letter. cab_told: he has told her how it went.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, a = new V(), b = new V(), Y = DECK.cabins.y;
const CHAIR = cabin('seatE', 0, 0, 0), DESK = cabin('deskE', 0, 0, 0), SEAT = cabin('deskE', -0.19, 0.762, 0.10).at, A0 = DESK.yaw, SIT = 0.46;
export const CARD = () => ({ id: 'emil', name: 'A visit to Emil', hint: 'In the cabins, behind the open door with the chair in front of it', cap: 10, got: 0 });
const SAY = {
  hello: ['Oh, it\u2019s you. Come on up, just watch out for the ink.', 'I\u2019m writing to everybody on board. One letter each, and this time with my own name under it.', 'Matti\u2019s was the first. He read it right here, and then he stayed for supper.'],
  ruth: ['Ruth\u2019s is finished, too. I\u2019ve had it lying here for three days.'], ask: 'Would you take it up to her?', yes: ['Thank you, she\u2019s usually in the commons.'], no: ['That\u2019s fine, it can wait a little longer.'], still: ['Ruth\u2019s letter is still lying here.'],
  went: ['Ruth was here. She was angry for a while, and then she told me about her pear tree.', 'She\u2019s coming back tomorrow, so thank you for taking the letter up.'],
  more: ['I\u2019ve still got a lot of letters to write.', 'I sleep at night now, but I\u2019m not used to it yet.', 'Juno wants me to teach her how to type.', 'Renzo brings the soup himself, and he always stays until I\u2019ve finished it.', 'You can stay as long as you like. I write better when somebody\u2019s here.'], float: ['I\u2019ve got a clip on the paper, and the rest can float.'],
}, RUTH = ['From Emil? He\u2019s signed it himself this time.', 'Thank you for bringing it up. I\u2019m going to sit down with it.'];

const PEN = new Q().setFromEuler(new THREE.Euler(0.95, 0.25, 0)), TIP = new V(0, 0, 0.085).applyQuaternion(PEN).add(new V(0.006, -0.028, 0.092));
/** What he does, called by crew.js: one line after the other, and now and then he stops and thinks */
function writes(s, dt, n, f) {
  if (!s.nib) { if (s.glass) s.glass.visible = false; s.nib = f.hold('R', s.thing('pencil'), new V(0.006, -0.028, 0.092), PEN); s.u = 0; } const busy = s.gaze > 0 || s.word > 0 || n > 0.1; if (!busy) s.u = (s.u + dt / 26) % 1; const think = smooth(0.70, 0.74, s.u) * smooth(0.99, 0.95, s.u), on = busy || think > 0.5 ? 0 : 1; s.on += (on - s.on || 0) * Math.min(1, dt * 4);
  f.rise = 0.06 * n + Math.sin(s.t * 0.5) * 0.010 * n; f.bow = 0.15 * (1 - n) * (1 - think * 0.6); const w = (s.t * 0.17) % 1, row = Math.floor(s.t * 0.17) % 5; a.set(0.115 - 0.15 * w, 0.774 + 0.022 * (1 - s.on), 0.575 - row * 0.022 + Math.sin(s.t * 12) * 0.0035 * s.on); s.fast = false;
  if (n > 0.3) { s.edge('L', 0.26, 0.76, 0.33); s.edge('R', -0.26, 0.76, 0.33); } else { s.tip('R', a.clone(), [0.42, -0.50, 0.76], [0.1, 0.75, 0.55], TIP, [0.78, 0.7, 0]); s.hand('L', b.set(0.235, 0.782, 0.42), [-0.45, -0.06, 0.88], [0, 1, 0.05], [0.18, 0.24, 0.35]); }
  s.foot('L', 0.11, 0.1 + 0.03 * n, 0.30, 0.1 * n); s.foot('R', -0.11, 0.1 + 0.05 * n, 0.24, 0.1 * n); if (!f.look) f.look = f.world(think > 0.5 ? a.set(0.5, 1.35, 1.6) : a.set(0.02, 0.76, 0.52));
}

/** An envelope with a name on it */
function envelope() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 512; c.height = 330; x.fillStyle = '#e9e0c8'; x.fillRect(0, 0, 512, 330); x.strokeStyle = 'rgba(110,90,60,.35)'; x.lineWidth = 3; x.strokeRect(4, 4, 504, 322); x.fillStyle = '#26304f'; x.font = '64px "Bradley Hand", "Segoe Print", Noteworthy, cursive'; x.textAlign = 'center'; x.fillText('Ruth', 256, 186); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const plain = new THREE.MeshStandardMaterial({ color: 0xcfc4a6, roughness: 0.95 }), m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.003, 0.097), [plain, plain, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), plain, plain, plain]); m.name = 'letter for Ruth'; m.userData.noWall = true; return m;
}

export class Letters extends Seat {
  constructor(level, deck) {
    const look = cabin('deskE', 0.02, 1.06, -0.24).at; super(level, 'emil', level.crew.watch, SEAT, A0 + PI + 0.25, { yaw: A0 - 0.62, pitch: 0.16, dist: 1.95, dip: 0.2, fov: 46, look }); const G = this.game; this.deck = deck; this.has = false; this.n = 0; this.gave = G.noted('cab_gave');
    level.log.add({ id: 'ship:letter', title: 'A letter for Ruth', from: 'Emil', act: 'emil', about: 'Emil has written a letter to Ruth, with his own name under it. Somebody has to take it up to the commons.', begun: () => this.gave || this.has || G.noted('cab_yes'), done: () => this.gave, offer: () => !this.gave && !this.has && !G.noted('cab_yes') && G.noted('cab_ask'), take: () => { this.#takes(); }, next: () => (this.has ? 'Take the letter to Ruth, the woman with the gray hair. She\u2019s in the commons' : 'The letter is on Emil\u2019s desk, in the cabins'), marks: () => { const k = this.#mark(); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.4, label: k.label }]; } });
  }
  join(group) { const e = (this.env = envelope()), k = cabin('deskE', -0.19, 0.763, -0.19); this.lies = { at: k.at, yaw: k.yaw + PI + 0.2 }; this.group = group; this.#lays(); }
  #lays() { const e = this.env; e.removeFromParent(); e.scale.setScalar(1); e.position.copy(this.lies.at); e.rotation.set(0, this.lies.yaw, 0); if (!this.gave) this.group.add(e); }
  /** He is here again. After that evening he was in his cabin, and nobody could see him */
  comes() { const s = this.soul, f = s.f; s.P = { ...s.P, glass: null, on: [-1, 8.82, 0.55], deck: 'cabins', sit: SIT }; f.sit = SIT; s.leave(false); s.role = null; s.put(CHAIR.at.x, CHAIR.at.z, A0, 'cabins', writes); s.met = true; s.said ||= 1; s.ahead = s.sees = s.heeds = null; s.late = { more: SAY.more, float: SAY.float }; s.last = ''; s.called = 'Emil'; s.on = 0; f.play?.('table', true); }
  #mark() { const L = this.level, r = L.crew.walk2.f.pos; return this.has ? L.lead(new V(r.x, r.y + 0.7, r.z), 'Ruth, the woman with the gray hair') : L.lead(SEAT.clone().setY(SEAT.y + 0.3), 'Emil, at his desk'); }
  // ---- at the desk
  heard(t) { if (t === SAY.hello[0] && !this.game.noted('cab_emil')) { this.game.note('cab_emil'); this.level.later(0.6, () => this.earn(3, 'A visit to Emil', SEAT.clone().setY(SEAT.y + 0.5))); } if (t === SAY.went[1]) this.game.note('cab_told'); }
  greet() {
    const G = this.game, bye = () => { this.bye = true; }, first = G.noted('cab_emil') ? [] : SAY.hello; if (this.gave) { const l = G.noted('cab_told') ? [SAY.more[this.n++ % SAY.more.length]] : SAY.went; return this.talk([...first, ...l], bye); }
    const tell = G.noted('cab_ask') ? SAY.still : SAY.ruth; G.note('cab_ask'); this.talk([...first, ...tell, { ask: SAY.ask, answers: [{ label: 'Take the letter', then: () => { this.takes = true; return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }], bye);
  }
  gone() { if (this.takes) { this.takes = false; this.#takes(); } }
  #holds() { const e = this.env; e.removeFromParent(); this.cat.model.carry(e); e.position.set(0, -0.016, 0.122); e.rotation.set(0.25, 0, 0); e.scale.setScalar(0.9); }
  #takes() { const L = this.level; this.has = true; this.game.note('cab_yes'); this.#holds(); L.log.all = null; if (!this.told) { this.told = true; L.log.began('ship:letter'); } L.log.follow('ship:letter'); this.game.audio.rustle?.(0.1); }
  #gives() {
    const G = this.game, L = this.level, s = L.crew.walk2; this.has = false; this.cat.model.carry(null); this.gave = true; G.note('cab_gave'); s.met = true; s.said ||= 1; s.gaze = 9; const t = s.say(RUTH[0]); L.crew.quiet = Math.max(L.crew.quiet, t + 9); L.later(t + 0.9, () => { if (s.near < 7) { s.gaze = 4; s.say(RUTH[1]); } }); G.audio.rustle?.(0.1); this.earn(7, 'A letter for Ruth', a.copy(s.f.pos).setY(s.f.pos.y + 1.1).clone()); L.log.ended('ship:letter');
  }
  target(p) {
    if (this.has) { const s = this.level.crew.walk2, q = s.f.pos, d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); return d < 1.9 && Math.abs(p.pos.y - s.floor) < 1.6 && !(p.host && p.host !== this.level.drift.paddler) ? { pos: new V(q.x, q.y + 0.5, q.z), label: 'Give Ruth the letter', range: 2, weight: -3, act: () => { p.swat(); this.#gives(); } } : null; }
    if (p.host || this.rest > 0 || !this.env || this.level.drift.phase !== 'way') return null; const d = Math.hypot(SEAT.x - p.pos.x, SEAT.z - p.pos.z); if (d > 1.7 || Math.abs(p.pos.y - SEAT.y) > 1.2) return null; const news = !this.game.noted('cab_emil'); return { pos: SEAT, label: news ? 'Hop up onto the desk' : 'Sit down with Emil', range: 1.9, weight: news ? -0.5 : 0, sight: news, act: () => this.sit(p) };
  }
  update(dt) {
    super.update(dt); if (!this.has) return; if (this.cat.model.held !== this.env) this.#holds(); /* another cat has taken her place */ const s = this.level.crew.walk2; if (s.near < 2.6) { s.gaze = Math.max(s.gaze, 0.5); s.awe = Math.max(s.awe, 0.4); /* she stops for her */ }
  }
  markers() { return this.gave && this.game.noted('cab_told') ? [] : [this.#mark()]; }
}
