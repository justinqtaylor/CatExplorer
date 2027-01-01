import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { pinch } from './again.js';
import { wait } from './scene.js';
import { DECK } from './plan.js';
import { BENCH, CAT, HER, HIM, PINCH, Prop, RACK, TOP, acts, atB, atR, goes, inHand, lies, turn } from './pair.js';

// Soup: the fourth chapter of the love story (love.js). It is the only one in the middle of the case, after he is on his feet again. She stands at the rack with a bowl in her hands, and would rather not go over alone.
// It is there only until the captain calls everybody to the table. Whoever has not seen it by then is not told that there was anything.
// Until their fingers touch, it waits for the cat: the two of them stand there and say nothing, and she hears the rest from the line on at which she has left. After a while Noor takes the bowl back to the rack. From the fingers on it goes on without her.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, UP = new V(0, 1, 0), v = new V(), a = new V(), b = new V(), c = new V(), d1 = new V(), d2 = new V(), q1 = new Q(), E = new THREE.Euler();
/** Where she stands at his bench, to his left, where the bowl stands first and then, and where the cat gets up and sits */
const SHE = 0.64, NEAR = 0.13, HERE = atB(SHE, 0, NEAR), BOWL = new V(0.44, TOP + 0.033, 0.60), OVER = new V(0.25, TOP + 0.033, 0.50), FOOT = atB(-1.05, 0, -0.05), UPON = atB(-0.55, TOP, 0.60), TO_HIM = Math.atan2(BENCH.x - UPON.x, BENCH.z - UPON.z);
/** Which way she stands with the bowl in her hands: half toward him */
const WAITS = Math.atan2(BENCH.x - RACK.x, BENCH.z - RACK.z) + 0.55, SITS = atR(0.10, 0, -0.98), TO_CAT = Math.atan2(0.10, -0.98) + RACK.yaw;
/** The strap at the rack that she holds on to, where she looks then, and where her list hangs in the meantime */
const STRAP = [-0.20, 1.33, 0.40], BAGS = atR(-0.15, 0.95, 0.9), HANGS = atR(0.40, 1.22, 0.43);
/** The place where their little fingers lie next to each other, and what he looks at when he looks at nothing */
const FINGERS = atB(0.33, TOP + 0.02, 0.56), NOTHING = atB(0.02, 1.0, 0.55);
/** The key in the lock of the small drawer, in the hand, and the spoon in the hand: where it is, and where its tip is */
const LOCK = [0.085, 0.004, -0.022], KEY = new V(PINCH.R.x, PINCH.R.y, PINCH.R.z + 0.040), SPOON = [new V(0.012, -0.012, 0.115), turn(0.25, 0.75, 0)], TIP = new V(0, 0, 0.075).applyQuaternion(SPOON[1]).add(SPOON[0]);

const SAY = {
  eaten: 'He hasn\u2019t eaten all day. He won\u2019t come up, and he won\u2019t talk to me.', ask: 'Will you come over there with me? He never sends you away.', yes: 'All right, then let\u2019s go before it gets cold.', no: 'That\u2019s all right, I\u2019ll keep it warm for a while.',
  eat: 'You have to eat something.', up: 'Please go upstairs, Noor.', stay: 'No.', stood: 'Matti told Renzo to save him a bowl. I was standing right there.', know: 'I know.', should: 'So I should be thinking about him, and I\u2019m...', what: 'And you\u2019re what?', you: 'Thinking about you.',
  often: 'How often?', huh: 'What?', asks: 'How often do you think about me?', lot: 'All the time, Noor.', not: 'Not now. Nobody knows where Matti is, and I\u2019m happy because you brought me soup, and that isn\u2019t right.', all: 'All right, but you\u2019re eating it.',
  wrong: 'That came out wrong, all of it.', need: 'I guess that can wait.', cold: 'It\u2019s cold.',
};

/** Both hands round the bowl. `at`: where its middle is, in their own frame */
const carries = (e, at, r = 5) => { const x = e === 'R' ? -1 : 1; return (s, f, dt, y = 0) => goes(s, e, dt, b.set(at.x + 0.112 * x, at.y - 0.026 + y, at.z - 0.090), [-0.26 * x, 0.08, 0.95], [0.86 * x, -0.50, 0.10], [0.30, 0.34, 0.25], r); };
/** A hand flat on the bench, the fingers away from the body, and one that holds on to the edge */
const flat = (e, x, z = 0.40, r = 4) => (s, f, dt) => goes(s, e, dt, b.set(x, TOP + 0.030, z), [e === 'L' ? 0.10 : -0.10, -0.06, 1], [0, 1, 0.06], [0.10, 0.16, 0.22], r);
const edge = (e, x, z = 0.4) => (s) => s.edge(e, x, TOP, z), HERS_ = (x) => flat('R', x - SHE, 0.40 - NEAR, 1.8), SIDE = edge('L', 0.24, 0.4 - NEAR);

/** What rises from the bowl as long as it is hot */
function steam() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.26).translate(0, 0.13, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uWarm: { value: 1 } }, vertexShader: 'varying vec2 vP; void main(){ vP = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: `uniform float uT, uWarm; varying vec2 vP;
float wisp(float x, float t, float w){ float y = vP.y, c = .5 + x + (.05 + .16*y)*sin(y*5.2 - t*1.15 + x*9.) + .05*y*sin(y*11. - t*1.9); return (1. - smoothstep(0., w*(.35 + y), abs(vP.x - c)))*(.6 + .4*sin(y*7. - t*1.6 + x*20.)); }
void main(){ float a = wisp(-.10, uT, .13) + .8*wisp(.12, uT*.83 + 2., .11); a *= smoothstep(0., .16, vP.y)*pow(1. - vP.y, 1.4)*smoothstep(0., .14, vP.x)*(1. - smoothstep(.86, 1., vP.x)); gl_FragColor = vec4(vec3(.92, .93, .95), a*.34*uWarm); }` }));
  m.userData.noWall = true; m.renderOrder = 3; m.position.y = 0.014; return m;
}

export class Soup {
  constructor(love) {
    const L = (this.level = love.level), g = new THREE.Group(), piece = (n, to) => { const m = L.picture.piece(n, 'hold'); m.matrixAutoUpdate = true; to.add(m); return m; }; this.love = love; this.game = L.game; [this.him, this.her] = love.cast; this.full = piece('supper', g); this.empty = piece('bowl', g); this.spoon = piece('spoon', g); g.visible = false; L.scene.add(g); this.bowl = new Prop(L, g); g.add(this.steam = steam()); this.warm = 1;
    const k = piece('key', L.scene); k.visible = false; this.key = new Prop(L, k); this.set = this.live = this.run = this.stage = null; this.i = this.age = this.waits = this.twirl = this.u = this.n = 0; this.held = new V(0, 1.06, 0.30); this.dish = new V(); this.#spoons();
  }
  get cat() { return this.love.cat; }
  get D() { return this.level.drift; }
  /** The case has come as far as the three questions, and the captain has not called anybody yet */
  get open() { const G = this.game, L = this.level; return this.love.n > 9 && this.love.n < 12 && G.noted('case_three') && !G.noted('card') && !L.table?.n && !L.farewell.on && !L.parting; }
  /** Somebody else needs him */
  get #needed() { const { how: H, lint: T } = this.level; return !!(H?.on || H?.has || T?.on || T?.has || (T?.n > 0 && T.n < 7)); }
  /** Both of them are where they belong, and nothing is more important */
  get may() { const { him, her } = this; return this.open && !this.#needed && !this.level.asking && !this.love.on && !him.away && !her.away && him.deck === 'hold' && her.deck === 'hold'; }
  get #unseen() { return Math.abs(this.cat.pos.y - Y) > 3 || this.love.three.unseen(RACK, atR(0, 1, -1), HERE, BENCH); }
  start() { this.early = 0.6; }

  // ---- when
  /** She has the bowl. Only while nobody looks */
  #takes() { this.i = 0; this.warm = 1; this.pushed = false; this.held.set(0, 1.06, 0.30); this.her.f.done = false; this.#stands(true); this.#lists(true); this.#fills(true); this.bowl.to(this.#between(this.her), 0); }
  /** At the rack, with the bowl in her hands */
  #stands(now) { const { her } = this, A = this.love.casts(her, { base: false, home: false, to: null, yaw: WAITS, eye: HIM, L: carries('L', this.held), R: carries('R', this.held), glad: 0, twist: 0, bow: 0 }); if (now) her.f.yaw = WAITS; this.set = 'rack'; return A; }
  /** Her list hangs on the rack while she needs both hands */
  #lists(off) { const { her } = this, B = her.board; her.unlist = off; if (!B) return; if (off) { this.level.scene.attach(B); B.position.copy(HANGS); B.rotation.set(0.10, 0.12, 0.03); } else if (B.parent !== her.f.group) her.f.group.add(B); }
  #fills(on) { this.full.visible = on; this.empty.visible = !on; }
  /** The spoon stands in the bowl */
  #spoons() { const m = this.spoon; if (m.parent !== this.bowl.m) this.bowl.m.add(m); m.scale.setScalar(1); m.position.set(-0.030, 0.046, 0.012); m.rotation.set(0.62, PI / 2, 0, 'YXZ'); m.visible = true; }
  /** Whoever carries it with both hands: it is where the hands are, and always level */
  #between(s) { return (p, q) => { const f = s.f, h = f.H, i = f.S.b.L_Hand * 3, j = f.S.b.R_Hand * 3; f.world(p.set((h[i] + h[j]) / 2, (h[i + 1] + h[j + 1]) / 2 + 0.026, (h[i + 2] + h[j + 2]) / 2 + 0.090)); q.setFromAxisAngle(UP, f.yaw); }; }
  /** One of them does at once what everybody else expects */
  #free(s) { if (s.role !== acts) return; const f = s.f; s.role = s.before || null; s.before = s.does = null; s.spin = 0; f.bow = f.twist = f.glad = 0; f.bite = false; s.let('L'); s.let('R'); }
  /** Something more important has begun, or nobody is looking anymore: everything as it was. taken: somebody else has put her where she is now */
  #stops(taken) {
    const { him, her, love } = this, h = her.home, T = love.three; this.run = this.step = null; if (him.f.held.R?.mesh === this.spoon) him.f.drop('R'); this.#spoons(); this.#free(him); if (this.set && !taken) { this.#free(her); her.f.pos.copy(h.pos); her.f.yaw = h.yaw; this.level.physics.move(her.wall, h.pos.x, h.pos.z); }
    if (this.set) this.#lists(false); this.bowl.m.visible = this.key.m.visible = false; if (T.out && !T.run && !T.live) { T.out = 0; T.box.m.visible = false; } this.set = this.stage = null; this.i = this.waits = this.age = 0;
  }

  update(dt) {
    const { level: L, love, him, her, D } = this, play = this.game.state === 'play', near = her.near < 14 || him.near < 14; this.early -= dt; this.waits += dt; if (!this.set && !this.run && love.n < 10) return;
    // Somebody else has taken one of them, or everybody is called upstairs
    if (this.set && !love.on) { const taken = her.role !== acts; if (taken || L.farewell.on || L.table.up || L.parting || this.game.noted('card') || (L.table.n && this.#unseen)) return this.#stops(taken); if (this.#needed && him.role === acts) { const S = this.set; this.run = this.step = null; if (S === 'after') return this.#stops(); this.#free(him); if (S === 'bench') this.#fetches(); } }
    if (this.run) { if (near) { this.game.audio.hark(0); L.crew.quiet = Math.max(L.crew.quiet, 5); } if (play && (!this.step || this.step(dt))) { const k = this.run.next(); if (k.done) this.run = this.step = null; else this.step = k.value; } return; }
    if (love.on) return; if (!this.set) { if (!this.may || D.phase !== 'way' || her.role === acts || him.role === acts || her.word > 0 || her.turns > 0) { this.age = 0; return; } this.age += dt; if (this.early > 0 || (this.age > 6 && this.#unseen)) this.#takes(); return; }
    if (this.set === 'rack') { her.owes = 0; if (her.does) her.does.eye = her.near < 3.2 && L.time % 7 < 4.4 ? CAT : HIM; return; }
    if (this.set === 'bench') { if (near) L.crew.quiet = Math.max(L.crew.quiet, 1); if (this.waits > 12 && this.#unseen) return this.#stops(); if (this.waits > 45 || D.phase === 'warn') this.#fetches(); return; }
    if (this.#unseen) this.#stops(); else if (this.waits > 50 || D.phase !== 'way') this.run = this.#ends(); // afterwards she stands at the rack for a long time, and counts nothing
  }
  /** She has waited long enough, and takes the bowl with her again */
  #fetches() { this.run = this.#returns(); this.step = null; }

  // ---- what she can do
  target(p) {
    const { level: L, love, him, her } = this; if (p.host || this.run || love.rest > 0 || !this.set || this.set === 'after' || !this.may || this.D.phase !== 'way' || L.dinner.has) return null; const low = p.pos.y - Y, to = (s, y, label, range, act) => { const q = s.f.pos, d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); return d < range ? { pos: new V(q.x, Y + y, q.z), label, range: range + 0.2, weight: -2.7, act } : null; };
    if (this.set === 'rack') return Math.abs(low) > 0.6 ? null : to(her, 0.7, love.n > 10 ? `Go over with ${love.noor}` : `Sit down with ${love.noor}`, 2.6, () => this.#begins(p, her, this.#asks(p), { seat: SITS, by: [atR(-1.4, 0, -1.0), atR(1.5, 0, -1.0)], watch: [atR(1.35, 0, -1.7), atR(1.9, 0, -1.0)], shot: VIEW.rack }, 'Get up'));
    return low < -0.3 || low > 1.3 ? null : to(him, low > 0.5 ? 1.2 : 0.8, low > 0.5 ? 'Sit down with them' : 'Jump up to them', 2.3, () => this.#begins(p, him, this.#sits(p), { seat: FOOT, by: [atB(-1.2, 0, -0.9), atB(1.3, 0, -1.2)], watch: [atB(-0.4, 0, -1.9), atB(-1.0, 0, -1.6)], shot: VIEW.two }, 'Leave'));
  }
  #looks(k) { this.love.look(VIEW[k]); this.love.view.fov = VIEW[k].fov || 40; }
  #begins(p, s, tale, how, exit) { this.live = true; this.love.exit = exit; this.level.log.follow('ship:love'); this.love.begin(p, s, tale, how); }
  /** Lines that go on where she has left them. i: the number of the first of them */
  *#tells(i, list, last) { const rest = list.map(([who, text, cue], j) => [who, text, () => { this.i = i + j; cue?.(); }]).slice(clamp(this.i - i, 0, list.length)); if (rest.length) yield this.love.tells(rest, last); this.i = Math.max(this.i, i + list.length); }

  // ---- 1. At the rack
  *#asks(p) {
    const { him, her, love } = this, A = this.#stands(); this.stage = 'asks'; A.yaw = TO_CAT; A.eye = CAT; yield* love.walk(p); yield wait(0.25); let go = love.n > 10; if (go) yield love.tells([['noor', SAY.yes, () => { A.glad = 0.3; }]]); else {
      if (!this.told) { yield love.tells([['noor', SAY.eaten, () => { A.eye = HIM; }]]); A.eye = CAT; yield wait(0.5); this.told = true; }
      yield love.say({ ask: SAY.ask, answers: [{ label: `Go with ${love.noor}`, then: () => { go = true; love.mark(11); return [SAY.yes]; } }, { label: 'Not now', then: () => [SAY.no] }] }, (t) => { A.eye = t === SAY.no ? HIM : CAT; A.glad = t === SAY.yes ? 0.3 : 0; }); if (!go) { yield wait(0.2); return; }
    }
    // The cat goes ahead. From here on only the space bar takes her away
    this.stage = 'walk'; love.picks = true; love.exit = 'Leave'; this.#looks('walk'); const H = love.casts(him, {}); Object.assign(A, { yaw: BENCH.yaw, eye: null, glad: 0, pace: 0.95 }); this.level.later(0.7, () => { if (this.stage === 'walk') A.to = HERE.clone(); }); love.toward = Math.atan2(BENCH.x - FOOT.x, BENCH.z - FOOT.z); yield* love.walk(p, FOOT, []); love.toward = null; yield* love.leap(p, UPON, { up: 0.16, yaw: TO_HIM });
    yield () => Math.hypot(her.f.pos.x - HERE.x, her.f.pos.z - HERE.z) < 1.5; H.eye = HER; H.twist = 0.4; this.#looks('two'); yield () => !A.to && !(Math.abs(her.spin) > 0.03); H.eye = null; H.twist = 0;
    // She puts the bowl down between the two of them
    A.eye = this.bowl.m.position; const from = this.held.clone(), to = new V(BOWL.x - SHE, BOWL.y, BOWL.z - NEAR); let t = 0; yield (dt) => { this.held.lerpVectors(from, to, smooth(0, 1.0, (t += dt))); A.bow = 0.16 * smooth(0.2, 1.0, t); return t > 1.0 && (her.toR.off < 0.03 || t > 1.8); }; this.bowl.to(lies(atB(...BOWL), turn(0, BENCH.yaw + 0.5, 0)), 0.2); this.level.sound.tap(); this.i = 0; yield wait(0.2); yield* this.#talks();
  }

  // ---- 2. At the bench
  /** She has left them there, and comes back */
  *#sits(p) {
    const { love } = this; if (p.pos.y < Y + 0.5) { yield* love.walk(p); yield* love.leap(p, UPON, { up: 0.16, yaw: TO_HIM }); } else { love.base = Y + TOP; love.sits = false; yield (dt) => { const dx = UPON.x - p.pos.x, dz = UPON.z - p.pos.z, d = Math.hypot(dx, dz), m = Math.min(d, 0.8 * dt); if (d < 0.03) return true; p.pos.x += (dx / d) * m; p.pos.z += (dz / d) * m; p.yaw = Math.atan2(dx, dz); p.hostSpeed = 0.8; return false; }; love.toward = TO_HIM; love.sits = true; }
    love.picks = true; yield wait(0.4); yield* this.#talks();
  }
  /** Side by side, and neither of them looks at the other */
  #side() { const { him, her, love } = this; this.set = 'bench'; return [love.casts(him, { base: false, yaw: BENCH.yaw, L: flat('L', 0.275), R: edge('R', -0.34), bow: 0.20, twist: 0, glad: 0, eye: NOTHING }), love.casts(her, { base: false, yaw: BENCH.yaw, to: null, L: SIDE, R: HERS_(0.40), bow: 0.16, twist: 0, glad: 0, eye: this.bowl.m.position })]; }
  *#talks() {
    const { love } = this, [A, B] = this.#side(), to = (S, eye, twist = 0) => Object.assign(S, { eye, twist }), him = () => to(A, HER, 0.3), her = () => to(B, HIM), down = () => to(A, NOTHING); this.stage = 'talks'; this.#looks('two'); yield wait(0.6);
    yield* this.#tells(0, [['noor', SAY.eat, her], ['dario', SAY.up, down], ['noor', SAY.stay, her]]); if (this.i < 4) yield wait(0.9); yield* this.#tells(3, [['dario', SAY.stood, () => to(A, this.bowl.m.position, 0.15)], ['noor', SAY.know, () => { down(); to(B, this.bowl.m.position); }]]); if (this.i < 6) yield wait(0.7); this.#looks('front'); if (this.i < 6) yield wait(0.7);
    yield* this.#tells(5, [['dario', SAY.should, () => { down(); this.level.later(1.7, () => { if (this.i === 5 && this.stage === 'talks') him(); }); }], ['noor', SAY.what, () => { him(); her(); }], ['dario', SAY.you, him]]);
    // Three seconds in which nobody moves
    her(); if (this.i < 9) { yield wait(1.5); down(); yield wait(1.6); } yield* this.#tells(8, [['noor', SAY.often], ['dario', SAY.huh, him], ['noor', SAY.asks, () => { B.glad = 0.25; }], ['dario', SAY.lot, () => { him(); A.glad = B.glad = 0.25; }]]);
    // Her hand lies next to his, and now they both look at it
    this.stage = 'touch'; yield wait(0.7); this.#looks('hands'); to(A, FINGERS, 0.1); to(B, FINGERS); love.eyes = FINGERS; yield wait(1.6); B.R = HERS_(0.325); yield wait(4.6); yield* this.#parts();
  }
  /** He takes his hand away */
  *#parts() {
    const { him, her, love } = this, A = him.does, B = her.does; A.L = flat('L', 0.12, 0.42, 1.7); A.glad = 0; yield wait(1.1); A.L = edge('L', 0.16); this.#looks('front'); love.eyes = null; B.glad = 0; A.eye = NOTHING; A.twist = 0; yield wait(0.7); this.stage = 'not';
    if (love.on) { yield* this.#tells(12, [['dario', SAY.not, () => { B.eye = HIM; }]]); yield wait(1.0); this.stage = 'goes'; yield* this.#tells(13, [['noor', SAY.all, () => this.#pushes(B)]]); } else this.#pushes(B); this.stage = 'goes'; yield wait(0.6); A.eye = this.bowl.m.position; yield* this.#leaves();
  }
  /** She pushes the bowl over to him */
  #pushes(B) { let t = 0; const from = atB(...BOWL), to = atB(...OVER), p = new V(), q0 = turn(0, BENCH.yaw + 0.5, 0); B.eye = this.bowl.m.position; B.L = SIDE; this.pushed = true; this.bowl.to((o, q) => { o.lerpVectors(from, to, smooth(0.7, 1.7, t)); q.copy(q0); }, 0); B.R = (s, f, dt) => { t += dt; f.local(this.bowl.m.position, p); goes(s, 'R', dt, b.set(p.x + 0.060, p.y + 0.030, p.z - 0.125), [-0.38, -0.22, 0.90], [0.35, 0.90, 0.25], [0.24, 0.30, 0.22], 7); }; }
  /** And she goes back to the rack, stands there with her back to him, and holds on to a strap */
  *#leaves() {
    const { him, her, love } = this, B = her.does, h = her.home; yield wait(1.3); this.set = 'after'; this.waits = 0; Object.assign(B, { L: null, R: null, eye: null, twist: 0, bow: 0, to: h.pos.clone(), yaw: h.yaw, pace: 0.8 }); this.#looks('turn'); yield wait(0.9); this.#looks('past'); him.does.eye = HER; him.does.twist = 0.5; yield () => Math.hypot(her.f.pos.x - h.pos.x, her.f.pos.z - h.pos.z) < 0.4;
    Object.assign(B, { R: (s, f, dt) => goes(s, 'R', dt, b.set(...STRAP), [0.10, 0.55, 0.83], [-0.75, 0.55, -0.35], [0.80, 0.8, 0.05], 3.5), eye: BAGS }); yield () => !B.to; yield wait(love.on ? 2.6 : 0.6); if (love.on) yield* this.#alone();
  }
  /** He and the cat. He locks the music box away */
  *#alone() {
    const { him, love } = this, A = him.does; this.stage = 'alone'; love.speaks('dario'); A.twist = 0; A.eye = CAT; yield wait(0.9); yield* this.#tells(14, [['dario', SAY.wrong]]); yield wait(0.6); yield* this.#drawer(A); this.#looks('past'); A.eye = CAT; yield wait(1.1); yield* this.#tells(15, [['dario', SAY.need, () => { A.eye = CAT; }]]); yield wait(0.4);
    this.stage = 'eats'; yield* this.#lifts(A); yield () => this.u > 0.60 || this.n > 0; yield wait(0.5); yield* this.#tells(16, [['dario', SAY.cold, () => { A.eye = CAT; }]], 'Done'); A.eye = this.bowl.m.position; this.#peeks(); yield () => this.n > 1; love.mark(12); yield wait(0.3);
  }
  /** She looks back over her shoulder and sees that he is eating */
  #peeks() { const B = this.her.does; if (!B || this.set !== 'after') return; const to = (secs, o) => this.level.later(secs, () => { if (this.her.does === B && this.set === 'after') Object.assign(B, o); }); to(0.8, { eye: HIM, twist: -0.5, glad: 0.35 }); to(3.8, { eye: BAGS, twist: 0 }); }

  // ---- the drawer and the key
  *#drawer(A) {
    const { him, key, level: L } = this, T = this.love.three, knob = pinch('R', () => T.knob(), [-0.10, -0.72, 0.68], [-0.55, 0.62, 0.55], [0.6, 0.6, 0], 6), hip = (s, f, dt) => goes(s, 'R', dt, b.set(-0.215, 0.905, 0.045), [0.12, -0.90, 0.30], [-0.95, -0.08, 0.10], [0.4, 0.4, 0.2], 6), there = (most = 1.8) => { let t = 0; return (dt) => (t += dt) > 0.3 && (him.toR.off < 0.035 || t > most); };
    A.eye = T.tray.position; A.bow = 0.24; A.R = knob; this.#looks('drawer'); yield there(); T.box.to(T.inside, 0); T.out = 1; L.sound.tap(); this.game.audio.hiss({ f0: 620, f1: 900, t: 0.4, g: 0.035, q: 1.1 }); yield wait(0.7); A.eye = T.box.m.position; yield wait(2.4); T.out = 0; yield wait(0.45); L.sound.tap(); T.box.m.visible = false; yield wait(0.3);
    // The key is in his pocket
    const inner = (p, q) => { T.tray.localToWorld(p.set(...LOCK)); q.setFromAxisAngle(UP, BENCH.yaw).multiply(q1.setFromEuler(E.set(0, 0, this.twirl))); }, hand = inHand(him, 'R', KEY, turn(0, 0, 0)); A.eye = null; A.R = hip; yield there(); yield wait(0.15); this.twirl = 0; key.to(hand, 0); A.eye = T.tray.position; A.bow = 0.40; A.twist = -0.12;
    A.R = pinch('R', () => T.tray.localToWorld(d2.set(LOCK[0], LOCK[1], LOCK[2] - 0.036)), [-0.08, -0.78, 0.62], [-0.55, 0.62, 0.55], [0.55, 0.62, 0.05], 6); yield there(); key.to(inner, 0.18); yield wait(0.45); let t = 0; yield (dt) => { this.twirl = -1.5 * smooth(0, 0.45, (t += dt)); return t > 0.55; }; L.sound.tap(); yield wait(0.5); key.to(hand, 0.2); yield wait(0.2); A.R = hip; A.bow = 0.05; A.twist = 0; yield there(); key.m.visible = false; yield wait(0.2); A.R = edge('R', -0.34);
  }

  // ---- the soup
  /** He takes the bowl off the bench, first with both hands, and then it stands on his left one. And he begins to eat */
  *#lifts(A) {
    const { him, bowl, dish: at } = this; A.eye = bowl.m.position; him.f.local(bowl.m.position, at); A.L = carries('L', at); A.R = carries('R', at); let t = 0; yield (dt) => (t += dt) > 0.4 && (him.toR.off < 0.03 || t > 1.8); const from = at.clone(), to = new V(0.05, 1.12, 0.30); bowl.to(this.#between(him), 0.15); t = 0; yield (dt) => { at.lerpVectors(from, to, smooth(0, 1.1, (t += dt))); A.bow = 0.14 * (1 - smooth(0.2, 1.1, t)) + 0.04; return t > 1.3; };
    A.L = (s, f, dt) => goes(s, 'L', dt, b.set(0.125, 1.060, 0.235), [-0.66, 0.04, 0.75], [0.10, -0.99, 0.05], [0.24, 0.28, 0.35], 6); yield wait(0.4); bowl.to((p, q) => { inHand(him, 'L', d1.set(0.004, -0.060, 0.088), q1.identity())(p, q); q.setFromAxisAngle(UP, him.f.yaw); }, 0.35); yield wait(0.25);
    A.R = (s, f, dt) => { f.local(this.spoon.localToWorld(d2.set(0, 0, -0.055)), a); goes(s, 'R', dt, a.add(d1.set(-0.055, 0.020, -0.095)), [0.45, -0.25, 0.86], [-0.40, 0.85, 0.34], [0.55, 0.7, 0.1], 7); }; t = 0; yield (dt) => (t += dt) > 0.3 && (him.toR.off < 0.03 || t > 1.4); him.f.hold('R', this.spoon, ...SPOON); this.u = this.n = 0; A.R = this.#spoonful(); A.yaw = BENCH.yaw - 0.75;
  }
  /** One spoonful after the other, five seconds each */
  #spoonful() {
    return (s, f, dt) => {
      const o = this.u; this.u = (o + dt / 5) % 1; if (this.u < o) this.n++; const u = this.u, up = f.mouth(d1).add(d2.set(0, 0.004, 0.035)), k = clamp(u < 0.5 ? (u - 0.16) / 0.16 : (0.60 - u) / 0.14), e = k * k * (3 - 2 * k); f.local(this.bowl.m.position, c); c.y += 0.016; c.lerp(up, e); s.fast = false; s.tip('R', c.clone(), [0.62, -0.18 + 0.28 * e, 0.78], [0.15, 1, 0.2], TIP, [0.62, 0.8, 0.1]); f.bite = u > 0.46 && u < 0.92; if (u > 0.31 && u < 0.42) f.gape = Math.max(f.gape, 0.16);
    };
  }
  /** The empty bowl goes back on the bench, and he back to work */
  *#clears(A) {
    const { him, bowl, dish: at } = this; if (him.f.held.R?.mesh === this.spoon) him.f.drop('R'); this.#spoons(); him.f.bite = false; A.yaw = BENCH.yaw; A.eye = bowl.m.position; yield wait(0.9); him.f.local(bowl.m.position, at); A.L = carries('L', at); A.R = carries('R', at); yield wait(0.35); bowl.to(this.#between(him), 0.2); const from = at.clone(), to = new V(...OVER); let t = 0; yield (dt) => { at.lerpVectors(from, to, smooth(0, 1.1, (t += dt))); A.bow = 0.14 * smooth(0.2, 1.1, t); return t > 1.4; }; bowl.to(lies(atB(...OVER), turn(0, BENCH.yaw + 0.5, 0)), 0.15); this.level.sound.tap(); yield wait(0.2); this.love.works(him);
  }

  // ---- without the cat
  /** She has left. Before their fingers touch they wait for her, and afterwards it goes on without her */
  left(p) {
    const { him, her, love } = this, S = this.stage; if (p.pos.y > Y + 0.5) love.three.eases = 2; /* the lamp is in the way of the views from the front as soon as she walks about */ this.live = this.stage = null; this.waits = 0; love.view.fov = 40; for (const s of [him, her]) { s.talks = false; s.word = 0; } if (S === 'asks' || !S) { if (this.set === 'rack') this.#stands(); return; }
    if (S === 'walk') { if (him.role === acts) love.works(him); this.run = this.#walks(); this.step = null; return; } if (S === 'talks') { this.#side(); return; } if (love.n < 12) love.mark(12); this.run = this.#goesOn(S); this.step = null;
  }
  /** Back to the rack with the bowl */
  *#walks() { const B = this.#stands(); this.held.set(0, 1.06, 0.30); if (!this.bowl.by || this.bowl.k < 1) this.bowl.to(this.#between(this.her), 0.2); B.to = this.her.home.pos.clone(); B.pace = 0.95; yield () => !B.to; }
  /** From the bench, after they have waited for the cat in vain */
  *#returns() { const { him, her, held: at } = this, B = her.does; if (him.role === acts) this.love.works(him); her.f.local(this.bowl.m.position, at); Object.assign(B, { L: carries('L', at), R: carries('R', at), eye: this.bowl.m.position, twist: 0 }); let t = 0; yield (dt) => (t += dt) > 0.4 && (her.toR.off < 0.03 || t > 1.8); this.bowl.to(this.#between(her), 0.15); const from = at.clone(), to = new V(0, 1.06, 0.30); t = 0; yield (dt) => { at.lerpVectors(from, to, smooth(0, 0.9, (t += dt))); return t > 1; }; this.i = 0; yield* this.#walks(); }
  *#goesOn(S) {
    const { him, her, love } = this, A = him.does, T = love.three; Object.assign(A, { twist: 0, glad: 0 }); if (S === 'touch') { yield wait(2.2); yield* this.#parts(); } else if (this.set !== 'after') { if (S === 'not' || !this.pushed) this.#pushes(her.does); yield* this.#leaves(); } else yield () => !her.does.to; if (S === 'alone') { this.key.m.visible = false; A.R = edge('R', -0.34); if (T.out) { T.out = 0; yield wait(0.5); this.level.sound.tap(); T.box.m.visible = false; } }
    if (him.f.held.R?.mesh !== this.spoon) { yield wait(0.8); yield* this.#lifts(A); } A.eye = this.bowl.m.position; const n = this.n + 4; yield () => this.n >= n; this.#fills(false); yield* this.#clears(A); yield () => him.role !== acts; this.waits = 20;
  }
  /** She takes her list from the rack, and goes on with her work */
  *#ends() { const { her, love } = this, B = her.does; let t = 0; Object.assign(B, { R: null, eye: HANGS, L: (s, f, dt) => goes(s, 'L', dt, f.local(HANGS, b).add(d1.set(0.05, -0.08, -0.10)), [0, 0.3, 0.95], [0.6, 0.7, 0], [0.5, 0.5, 0.1], 5) }); yield (dt) => (t += dt) > 0.7; this.#lists(false); this.set = null; B.L = null; love.works(her); yield () => her.role !== acts; }

  /** After the two of them have moved */
  after(dt) {
    this.bowl.update(dt); this.key.update(dt); if (this.bowl.m.visible) { const m = this.steam, U = m.material.uniforms, e = this.game.camera.position, q = this.bowl.m; this.warm = clamp(this.warm - (this.set === 'after' ? dt / 14 : 0)); U.uT.value = this.level.time; U.uWarm.value = this.warm; m.visible = this.warm > 0 && this.full.visible && !this.D.floating; m.rotation.y = Math.atan2(e.x - q.position.x, e.z - q.position.z) - E.setFromQuaternion(q.quaternion, 'YXZ').y; }
    if (!this.set && !this.run && this.bowl.m.visible && this.love.three.unseen(BENCH)) this.bowl.m.visible = false;
  }

  // ---- the page of the log
  next() { if (!this.set || this.set === 'after' || !this.may) return null; if (this.D.floating) return 'Wait until the engines are back on'; return this.set === 'bench' ? 'Go back to Noor and Dario. They\u2019re at the workbench in the cargo hold' : this.love.n > 10 ? 'Go over to Dario with Noor. She\u2019s at the rack with the bags in the cargo hold' : 'Talk to Noor. She\u2019s at the rack with the bags in the cargo hold'; }
  spot() { if (this.D.floating || !this.next()) return null; const at = this.set === 'bench'; return { q: v.copy((at ? this.him : this.her).f.pos).setY(Y + 1.95).clone(), label: at ? 'The workbench in the cargo hold' : 'The rack with the bags, in the cargo hold', near: 1.4 }; }
}
/** From where one looks at it */
const VIEW = {
  rack: { yaw: PI / 2 + 0.20, pitch: 0.10, dist: 3.6, at: atR(-0.05, 0.78, -0.50) }, walk: { yaw: PI - 0.12, pitch: -0.02, dist: 4.6, at: new V(-1.6, Y + 1.0, 10.3) },
  two: { yaw: BENCH.yaw + PI - 0.12, pitch: 0.24, dist: 2.6, at: atB(0.06, 1.12, 0.30) }, front: { yaw: BENCH.yaw + 0.02, pitch: 0.02, dist: 0.94, fov: 46, at: atB(0.32, 1.46, 0.02) }, hands: { yaw: BENCH.yaw + 0.10, pitch: 0.95, dist: 0.60, at: atB(0.32, TOP - 0.02, 0.46) },
  turn: { yaw: BENCH.yaw - 0.95, pitch: 0.06, dist: 0.96, at: atB(0.20, 1.44, 0.0) }, past: { yaw: BENCH.yaw - 1.75, pitch: 0.12, dist: 2.4, at: atB(0.28, 1.32, 0.0) }, drawer: { yaw: BENCH.yaw - 2.25, pitch: 0.80, dist: 0.78, at: atB(-0.28, 0.80, 0.25) },
};
