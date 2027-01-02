import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { HOOK, makeHock } from '../hock.js';
import { turns } from './crew.js';
import { LATE as EVENING, SAY as DAY } from './dinner.js';
import { place } from './furnish.js';
import { DECK } from './plan.js';
import { Seat } from './talk.js';
import { HOME, LATE, LINES, SOLVED } from './words.js';

// The ham hock from the market (market/scale.js) for the cook of the ship. He has not had one for years, and he weeps with happiness over it. After that it hangs over the stove, and the soup, the board on the wall and what people say about dinner are different for good.
// `hock`: she has it in her pockets. `ham_in`: he has it. Until he has taken it out of her hands it is still hers, so it cannot get lost, whatever the ship does; from then on he finishes even if she walks away.

const V = THREE.Vector3, PI = Math.PI, v = new V(), w = new V(), a = new V(), b = new V(), M = new V(), q = new THREE.Quaternion(), e = new THREE.Euler(), X = new V(1, 0, 0), flat = (p, o) => Math.hypot(p.x - o.x, p.z - o.z), on = (at, deck, y) => { const p = place(at, deck, y); return new V(p.x, p.y, p.z); };
/** Where it lies on the bar, where he stands to hang it up, the edge of the hood where it hangs then, and the place on the bar for her piece */
const BAR = on([-2, 9.66, 0.5], 'commons', 1.006 + 0.054), STAND = on([-2, 11.40, 0.80], 'commons'), EDGE = on([-2, 11.955, 0.93], 'commons', 1.475), BITE = on([-2, 9.40, 0.5], 'commons', 1.012), FACE = Math.atan2(EDGE.x - STAND.x, EDGE.z - STAND.z);

/** What he says. It depends on how things are on board: an ordinary day, the evening after the accident, or Matti is back */
const SAY = {
  sees: 'Is that a real smoked ham hock? Where did you get that?',
  day: ['I learned to make bean soup with one of these, in a hut in the Alps.', 'I\u2019ve cooked it without one for all these years, and I never thought I\u2019d smell this again.'],
  late: ['I learned to make bean soup with one of these, and I\u2019ve cooked it without one for all these years.', 'I didn\u2019t think anything could make me happy tonight.'],
  ask: 'Renzo, are you all right?', well: { day: 'I\u2019m fine, I\u2019m just so happy. There\u2019s ham in the soup tonight!', late: 'I am now. There\u2019s ham in the soup tonight, and Matti gets the first bowl when he\u2019s back.', home: 'I\u2019m fine, I\u2019m just so happy. Tell Matti there\u2019s ham in the soup tonight!' },
  name: 'I\u2019m Renzo, by the way, and I cook for everybody on board.', hers: 'The first piece is for you. Thank you.',
};
/** What is said about dinner before and after. Each pair: a line, and what takes its place once there is ham in the soup. The lines themselves are in words.js and dinner.js */
const NONE = 'I\u2019d put a smoked ham hock in there if I had one, but we ran out of those a long time ago.';
const SWAP = [
  [[LINES.renzo.more, HOME.renzo.more, DAY.after], NONE, 'There\u2019s ham in the soup, and everybody\u2019s asking for more.'], [[LATE.renzo.more, SOLVED.renzo.more, EVENING.after], NONE, 'I cut the ham into small pieces, so that everybody gets some.'],
  [[LINES.renzo.more], 'It\u2019s bean soup, because it\u2019s always bean soup.', 'It\u2019s still bean soup, but now there\u2019s ham in it.'], [[DAY.after], 'It\u2019s bean soup again tonight.', 'It\u2019s bean soup again tonight, but with ham.'],
  [[LATE.renzo.more], 'Nobody\u2019s eating, and I\u2019m not going to make them.', 'A few of them are eating after all, because there\u2019s ham in the soup.'], [[LINES.table1.more], 'All we\u2019ve got is bean soup, sorry.', 'There\u2019s ham in the bean soup tonight, and I\u2019m on my second bowl.'],
];
function words(ham) { for (const [lists, old, now] of SWAP) for (const l of lists) { const i = l.indexOf(ham ? old : now); if (i >= 0) l[i] = ham ? now : old; } }

/** The board on the wall, written anew. It lies right in front of the old one */
function board() {
  const c = document.createElement('canvas'), W = (c.width = 430), H = (c.height = 560), x = c.getContext('2d'), say = (t, X0, y, s, color, mid) => { x.font = `${s}px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`; x.fillStyle = color; x.textAlign = mid ? 'center' : 'left'; x.fillText(t, X0, y); }, chalk = '#dedccf'; x.fillStyle = '#2b312f'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(200,205,200,${0.008 + 0.012 * ((i * 37) % 10) / 10})`; x.fillRect(((i * 97) % W) - 80, (i * 53) % H, 90 + ((i * 61) % 160), 5 + ((i * 29) % 16)); } /* where the old words have been wiped off */
  say('TODAY', W / 2, 78, 54, chalk, true); x.strokeStyle = chalk; x.lineWidth = 4; x.beginPath(); x.moveTo(60, 104); x.lineTo(372, 100); x.stroke(); ['bean soup', 'with HAM!', 'bread'].forEach((t, i) => say(t, 40, 158 + i * 56, 42, chalk)); say('TOMORROW', W / 2, 352, 44, '#ecc46e', true); ['the same again'].forEach((t, i) => say(t, 40, 418 + i * 54, 40, chalk));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.565), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, envMapIntensity: 0.45 })), p = on([-2, 12.598, 2.96], 'commons', 1.62); m.position.copy(p); m.rotation.y = (-2 * PI) / 6 + PI; m.userData.noWall = true; return m;
}

/**
 * Tears: from each eye a narrow wet trail down the cheek, and now and then a drop that runs down in it. Nothing of it has a color of its own. It is skin that is wet: a little darker, with a thin line of light on it, broken here and there.
 * Where the cheek is, and which way it faces, comes from the face itself: a small plane laid through its points at every step.
 */
const LONG = 48, WIDE = 6;
class Tears {
  constructor(f) {
    const S = f.S, h = S.H, H = S.b.Head * 3, P = []; for (const p of S.near) if (p.kind === 'head') { const A = p.g.attributes.position; for (let i = 0; i < A.count; i++) { const x = S.mid[0] + A.getX(i) * S.size, y = S.mid[1] + A.getY(i) * S.size, z = S.mid[2] + A.getZ(i) * S.size; if (Math.abs(y - S.eyes.y + 0.04) < 0.075 && z > S.eyes.z - 0.03) P.push([x, y, z]); } }
    /** The skin at x, y: how far to the front, and its slopes */
    const skin = (x, y, r = 0.011) => { const l = P.filter((c) => Math.hypot(c[0] - x, c[1] - y) < r); if (l.length < 6) return r < 0.03 ? skin(x, y, r * 1.5) : null; const top = Math.max(...l.map((c) => c[2])); let n = 0, X = 0, Y = 0, Z = 0, xx = 0, xy = 0, yy = 0, xz = 0, yz = 0; for (const c of l) { if (c[2] < top - 0.02) continue; const u = c[0] - x, v = c[1] - y, w = (1 - (u * u + v * v) / (r * r)) ** 2 + 1e-4, z = c[2]; n += w; X += w * u; Y += w * v; Z += w * z; xx += w * u * u; xy += w * u * v; yy += w * v * v; xz += w * u * z; yz += w * v * z; } X /= n; Y /= n; Z /= n; xx = xx / n - X * X; xy = xy / n - X * Y; yy = yy / n - Y * Y; xz = xz / n - X * Z; yz = yz / n - Y * Z; const d = xx * yy - xy * xy; if (!(d > 1e-16)) return [Z, 0, 0]; const a = (xz * yy - yz * xy) / d, b = (yz * xx - xz * xy) / d; return [Z - a * X - b * Y, a, b]; };
    this.f = f; this.group = new THREE.Group(); this.k = 0; this.sides = ['LEye', 'REye'].map((n, k) => {
      const o = S.b[n] * 3, side = Math.sign(h[o]) || (k ? -1 : 1), A = [], N = [], T = [], W = [], I = []; let last = [h[o + 2] + 0.012, 0, 0]; for (let i = 0; i <= LONG; i++) { const t = i / LONG, y = h[o + 1] - 0.0108 - t * 0.056, x = h[o] + side * (-0.001 + 0.0068 * smooth(0, 0.75, t) + 0.0011 * Math.sin(t * 9 + k * 2)), q = (last = skin(x, y) || last), m = new V(-q[1], -q[2], 1).normalize(), a = new V(1, 0, q[1]).normalize(); for (let j = 0; j <= WIDE; j++) { A.push(x - h[H], y - h[H + 1], q[0] - h[H + 2]); N.push(m.x, m.y, m.z); T.push(a.x, a.y, a.z); W.push(t, (j / WIDE) * 2 - 1); if (i < LONG && j < WIDE) { const e = i * (WIDE + 1) + j; I.push(e, e + WIDE + 1, e + 1, e + 1, e + WIDE + 1, e + WIDE + 2); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(T, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I);
      const u = { uK: { value: 0 }, uWet: { value: 0 }, uDrop: { value: -1 }, uSeed: { value: k * 5.3 + 1 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u,
        vertexShader: /* glsl */`attribute vec3 aSide; attribute vec2 aT; uniform float uDrop, uSeed; varying vec3 vN, vS, vW; varying vec2 vT; varying float vD;
          void main(){ float t = aT.x, q = t - uDrop, d = uDrop < 0. ? 0. : exp(-pow(q/(q > 0. ? .020 : .050), 2.)); float w = .00255*(1. + .28*sin(t*23. + uSeed) + .17*sin(t*51. + uSeed*2.))*(.55 + .45*smoothstep(0., .1, t)) + .00255*d; float up = .0009 + (1. - aT.y*aT.y)*(.00066 + .0033*d); vec3 p = position + aSide*aT.y*w + normal*up; vT = aT; vD = d; vN = mat3(modelMatrix)*normal; vS = mat3(modelMatrix)*aSide; vec4 c = modelMatrix*vec4(p, 1.); vW = c.xyz; c = viewMatrix*c; c.xyz *= 1. - .009/length(c.xyz); gl_Position = projectionMatrix*c; }`,
        fragmentShader: /* glsl */`uniform float uK, uWet, uSeed; varying vec3 vN, vS, vW; varying vec2 vT; varying float vD;
          void main(){ float t = vT.x, x = vT.y, e = 1. - x*x, here = smoothstep(uWet, uWet - .05, t)*smoothstep(0., .05, t)*smoothstep(1., .70, t); vec3 v = normalize(cameraPosition - vW), n = normalize(normalize(vN)*(.75 + .25*e) + normalize(vS)*x*.85), r = normalize(cross(vec3(0., 1., 0.), v));
            float broken = .35 + .65*smoothstep(-.35, .75, sin(t*31. + uSeed*3.) + .6*sin(t*67. + uSeed)); float a = pow(max(dot(n, normalize(v + r*.75 + vec3(0., .45, 0.))), 0.), 46.), b = pow(max(dot(n, normalize(v - r*.9 + vec3(0., .3, 0.))), 0.), 30.), rim = pow(1. - max(dot(n, v), 0.), 3.);
            float edge = smoothstep(0., .35, e), k = here*edge*uK; vec3 light = vec3(1., .90, .80)*(a*(.34*broken + .75*vD) + b*(.07 + .20*vD) + rim*.05 + pow(e, 3.)*(.055*broken + .20*vD)); gl_FragColor = vec4(light*k*3., k*(.18 + .22*(1. - e) + .09*vD)); }` })); m.userData.noWall = true; m.frustumCulled = false; m.renderOrder = 4; this.group.add(m); return { u, t: -k * 0.9, k: 0, off: false };
    }); this.group.visible = false; f.group.add(this.group);
  }
  /** One eye is wiped: 0 his left, 1 his right. New tears come after a moment */
  wiped(i) { const s = this.sides[i]; if (s.t > 0) s.off = true; }
  /** flows: new ones come. dry: they have been wiped off */
  update(dt, flows, dry) {
    const f = this.f, H = f.S.b.Head; this.k = 0; for (const s of this.sides) { s.k = damp(s.k, s.off || dry ? 0 : flows ? 1 : s.k, s.off || dry ? 7 : 3, dt); if (s.off && s.k < 0.03) { s.off = false; s.t = -0.5; } this.k = Math.max(this.k, s.k); } this.group.visible = this.k > 0.03; if (!this.group.visible) return; f.g(H, this.group.quaternion); this.group.position.fromArray(f.H, H * 3);
    // A drop gathers at the lid, hesitates, and runs. The first one makes the trail
    for (const s of this.sides) { if (flows) s.t += dt; const c = Math.max(0, s.t) % 3.4, r = clamp((c - 0.5) / 2.3), at = s.t < 0 ? -1 : 0.035 + 1.02 * (r * r * (0.55 + 0.45 * r)); s.u.uK.value = s.k; s.u.uDrop.value = r >= 1 ? -1 : at; s.u.uWet.value = s.t < 0 ? 0 : s.t < 3.3 ? at + 0.03 : 1.1; }
  }
}

export class Ham extends Seat {
  constructor(level) {
    const d = level.dinner; super(level, 'ham', level.crew.renzo, d.seat, d.yaw, { ...d.view, look: d.view.look.clone() }); this.jar = false; this.far = d.view.look.clone(); this.side = d.view.yaw; this.stage = null; this.in = this.game.noted('ham_in'); words(this.in); if (this.in) this.#hangs(); else if (this.game.pockets.has('hock')) this.#ready();
  }
  /** Everything of it is in the room before the first picture, out of sight, so that nothing stops for a moment when she brings it */
  #ready() { const S = this.level.scene, m = this.#made(); m.visible = false; S.add(m); (this.hook = this.#hook()).visible = false; S.add((this.board = board())); this.board.visible = false; this.tears = new Tears(this.soul.f); this.#piece(); }
  #says() { if (!this.board) this.level.scene.add((this.board = board())); this.board.visible = true; words(true); }
  /** As it is from then on: it hangs on the hood, and the board says so */
  #hangs() { const m = this.#made(); this.hook ||= this.#hook(); this.hook.visible = true; if (m.parent !== this.level.scene) this.level.scene.add(m); m.position.copy(EDGE).y -= HOOK + 0.028; m.rotation.set(0, FACE + 0.5, 0); m.visible = true; this.#says(); }
  #made() { return (this.m ||= makeHock()); }
  /** A hook of wire over the edge of the hood */
  #hook() { const P = [[0, 0.020, 0.030], [0, 0.022, 0.006], [0, 0.012, -0.004], [0, -0.012, -0.004], [0, -0.027, 0.000], [0, -0.030, 0.008], [0, -0.022, 0.014]].map((p) => new V(...p)), m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 30, 0.0022, 7), new THREE.MeshStandardMaterial({ color: 0x9a9a96, metalness: 0.9, roughness: 0.35, envMapIntensity: 0.8 })); m.position.copy(EDGE); m.rotation.y = (-2 * PI) / 6; m.userData.noWall = true; this.level.scene.add(m); return m; }
  get mood() { const C = this.level.crew; return C.grave ? 'late' : this.game.noted('mat_found') ? 'home' : 'day'; }
  /** Nothing else may want him, or her, in the meantime */
  get able() { const L = this.level, s = this.soul, D = L.drift; return !this.in && !this.stage && this.game.pockets.has('hock') && D.phase === 'way' && D.left > 6 && !s.away && !s.role && !s.talks && !L.parting && !L.still && !L.farewell.on && !L.asking && !L.home?.on && !L.dinner.has && !L.lint?.has && !(this.game.pending > 0); }

  target(p) { if (p.host || !this.able || this.rest > 0) return null; const s = this.seat; return Math.hypot(s.x - p.pos.x, s.z - p.pos.z) < 1.7 && Math.abs(p.pos.y - s.y) < 1.4 ? { pos: s, label: `Give ${this.game.noted('met_renzo') ? 'Renzo' : 'the cook'} the ham hock`, range: 1.7, weight: -1, act: () => this.#begin(p) } : null; }
  #begin(p) {
    const D = this.level.drift, s = this.soul, f = s.f; D.t = Math.min(D.t, D.wait - 75); /* the engines let him have this */ this.sit(p); const m = this.#made(); m.visible = true; m.removeFromParent(); p.model.carry(m); m.position.set(0, -0.128 - HOOK + 0.10, 0.112); m.rotation.set(0, 0, 0); this.tears ||= new Tears(f); for (const k of this.tears.sides) k.t = -0.3; this.tears.sides[1].t = -1.1;
    if (f.held.R) f.drop('R'); if (s.blade) { s.blade.visible = true; s.blade.position.copy(s.lies); } this.view.look.copy(this.far); this.view.dist = 1.9; this.view.yaw = this.side; this.stage = { at: 'home', t: 0, all: 0, line: 0, wait: 0, p: new V(), hold: 0, mood: this.mood }; s.role = this.acts = (...l) => this.#acts(...l); this.seated = true;
  }
  greet() {} // he has seen what she has brought

  /** Out of her mouth, onto the bar */
  #lays() { const m = this.m; this.cat.model.carry(null); this.level.scene.add(m); m.position.copy(BAR); this.#lies(0); this.stage.down = true; this.level.sound.tap(); }
  /** up: 0 is on its side, 1 is upright */
  #lies(up, yaw = this.soul.f.yaw) { this.m.quaternion.setFromAxisAngle(v.set(0, 1, 0), yaw).multiply(q.setFromAxisAngle(X, (-PI / 2) * (1 - up))); }

  /** Everything he does, one thing after the other. In his own frame: x to his left, y up, z to the front */
  #acts(s, dt, n, f) {
    const A = this.stage, L = this.level, m = this.m, C = L.crew, T = (A.t += dt), go = (at) => { A.at = at; A.t = 0; }, p = this.cat; A.all += dt; f.rise = 0; s.feet(false); s.pot.update(false, dt, f); C.quiet = Math.max(C.quiet, 5); if (n > 0.02 || L.drift.phase !== 'way' || L.parting || L.farewell.on || L.asking || s.away) { this.#over(); return; }
    const says = (who, text) => { const near = who.near < 9 || this.seated; const t = near ? who.say(text) : 0; A.wait = near ? t + 1.9 : 0.4; if (who === s && this.seated) this.tell.word = t; /* the seat counts his words down */ }, done = () => (A.wait -= dt) <= 0, mouth = f.mouth(M), nose = a.set(mouth.x, mouth.y - 0.035, mouth.z + 0.105), chest = b.set(0, 1.17, 0.36), holds = (x = 0.088) => { const h = f.local(m.position, v), y = h.y + 0.005; s.hand('L', v.set(h.x + x, y, h.z - 0.085), [-0.42, 0.1, 0.9], [0.9, 0.05, 0.42], [0.55, 0.6, 0.15]); s.hand('R', w.set(h.x - x, y, h.z - 0.085), [0.42, 0.1, 0.9], [-0.9, 0.05, 0.42], [0.55, 0.6, 0.15]); };
    const walk = (to, yaw) => { const d = flat(to, f.pos), step = Math.min(d, 0.62 * smooth(0, 0.35, d + 0.08) * dt), way = Math.atan2(to.x - f.pos.x, to.z - f.pos.z), far = d > 0.12; if (d > 0.004) { f.pos.x += ((to.x - f.pos.x) / d) * step; f.pos.z += ((to.z - f.pos.z) / d) * step; } turns(s, f, wrapAngle((far ? way + clamp(wrapAngle(yaw - way), -0.9, 0.9) * smooth(0.6, 0.15, d) : yaw) - f.yaw), dt, 2.4); if (far) f.lead = 0; f.play(far ? 'slow' : 'rest'); s.way = step; L.physics.move(s.wall, f.pos.x, f.pos.z); return (d < 0.05 && Math.abs(wrapAngle(yaw - f.yaw)) < 0.2) || A.t > 9; };
    const put = (at, up) => { m.position.copy(f.world(v.copy(at))); this.#lies(up); }, H0 = s.home; s.heeds = m.parent === L.scene ? m.position : s.cat; f.bow = 0.05; f.doze = damp(f.doze || 0, A.at === 'smells' && T > 0.1 && T < 2.9 ? 1 : 0, 5, dt); this.tears.update(dt, A.cries, A.dry);
    if (A.at === 'home') { const there = walk(H0.pos, H0.yaw); s.let('L'); s.let('R'); s.mood = [0.3, 0.6]; if (there && A.down) go('sees'); return; } f.play('rest'); s.way = 0;
    if (A.at === 'sees') { s.mood = [0.15, 1]; f.bow = 0.20 * smooth(0, 0.8, T); s.edge('L', 0.30, 1.0, 0.44); s.edge('R', -0.32, 1.0, 0.44); if (!A.line) { if (T > 0.7) { A.line = 1; says(s, SAY.sees); } } else if (done()) { if (!this.seated) { this.#over(); return; } go('takes'); } return; }
    if (A.at === 'takes') {
      const u = smooth(0.75, 2.2, T), lift = Math.sin(u * PI) * 0.04; s.mood = [0.3, 0.9]; f.bow = 0.42 * smooth(0, 0.7, T) * (1 - u) + 0.06; if (T < 0.75) holds(0.088 + 0.07 * (1 - smooth(0.2, 0.75, T))); else { if (!A.took) { A.took = true; A.p.copy(f.local(BAR, v)); this.game.lose('hock'); this.in = true; this.game.note('ham_in'); } const at = v.copy(A.p).lerp(nose, u); at.y += lift; put(at.clone(), smooth(0.1, 0.8, u)); holds(); } if (T > 2.3) go('smells'); return;
    }
    if (A.at === 'smells') { s.mood = [clamp(0.3 + T * 0.25), 0.25]; f.bow = -0.05 + 0.05 * Math.sin(T * 2.4); s.heeds = null; put(nose, 1); holds(); if (T > 0.25 && !A.sniff) { A.sniff = 1; this.game.audio.hiss({ f0: 900, f1: 1700, t: 0.5, g: 0.035 }); } if (T > 1.6 && A.sniff === 1) { A.sniff = 2; this.game.audio.hiss({ f0: 900, f1: 1900, t: 0.7, g: 0.04 }); } if (T > 2.2) A.cries = true; if (T > 3.1) { A.line = 0; go('tells'); } return; }
    const low = smooth(0, 0.9, T);
    /** The back of his right hand at his eyes, for so long. o: 0 at the right one, 1 at the left one. The other hand keeps the hock */
    const wipe = (t, long, o) => { const k = smooth(0, 0.5, t) * smooth(long, long - 0.5, t); if (k < 0.02) return; const at = v.set(mouth.x - 0.125 + 0.065 * o, mouth.y + 0.035 + 0.006 * Math.sin(t * 9), mouth.z + 0.055), r = f.local(m.position, b), from = w.set(r.x - 0.088, r.y, r.z - 0.085); s.hand('R', from.lerp(at, k).clone(), [0.42 + 0.35 * k, 0.1 + 0.55 * k, 0.9 - 1.0 * k], [-0.9 + 0.6 * k, 0.05 + 0.3 * k, 0.42 + 0.45 * k], [0.45, 0.35, 0.1]); };
    if (A.at === 'tells') { s.mood = [1.5, 0.12]; f.bow = 0.04 + 0.03 * Math.sin(T * 3.1) * smooth(0, 1, T); put(v.copy(nose).lerp(chest, low).clone(), 1); holds(); s.heeds = A.line === 1 ? m.position : s.cat; const l = SAY[A.mood === 'late' ? 'late' : 'day']; if (T > 0.9 && !A.line) { A.line = 1; A.since = T; says(s, l[0]); } else if (A.line && done()) { if (A.line < l.length) { A.since = T; says(s, l[A.line++]); } else { go('wipes'); return; } } if (A.line) { /* one eye while he talks, then the other, and the tears come back */ const t = T - A.since - 1.1, i = A.line % 2; wipe(t, 1.7, 1 - i); if (t > 0.75 && A.rub !== A.line) { A.rub = A.line; this.tears.wiped(i); } } return; }
    if (A.at === 'wipes') {
      // The back of his hand over one eye and then over the other, and he laughs
      s.mood = [1.7, 0]; f.bow = 0.10; put(chest, 1); holds(); s.heeds = s.cat; wipe(T, 2.5, smooth(1.0, 1.4, T)); if (T > 1.5) { A.cries = false; A.dry = true; }
      if (T > 2.6) { A.line = 0; A.pal = ['table1', 'table2', 'chess', 'cup', 'bench'].map((i) => C[i]).filter((i) => i && !i.away && !i.role && i.deck === 'commons' && !(i.word > 0))[0]; go('asked'); } return;
    }
    if (A.at === 'asked') {
      const P = A.pal; put(chest, 1); holds(); s.mood = [1.5, 0.05]; s.heeds = P ? P.eyes.clone() : s.cat; if (P) { P.heeds = s.eyes.clone(); } if (!A.line) { A.line = 1; if (P) { P.gaze = 3; says(P, SAY.ask); return; } A.wait = 0; } if (!done()) return; if (A.line === 1) { A.line = 2; says(s, SAY.well[A.mood]); return; }
      if (A.line === 2 && !this.game.noted('met_renzo') && this.seated) { A.line = 3; this.game.note('met_renzo'); says(s, SAY.name); return; } if (P) P.heeds = null; A.pal = null; this.#says(); go(this.seated ? 'cuts' : 'goes'); return;
    }
    if (A.at === 'cuts') {
      // Onto the board, two strokes, and a piece of it over to her
      const at = v.set(0.03, 1.018 + 0.066, 0.62), u = smooth(0, 0.8, T), out = smooth(4.3, 5.0, T); if (T > 5 && !this.eats) { go('goes'); return; } s.mood = [0.95, 0]; f.bow = 0.16 * u * (1 - out); put(chest.clone().lerp(at, u * (1 - out)), 1 - 0.98 * u * (1 - out)); const cut = T > 1.0 && T < 2.8, give = smooth(3.0, 3.6, T) * smooth(4.4, 3.9, T); if (cut && !f.held.R) f.hold('R', s.knife, v.set(0, -0.03, 0.075), new THREE.Quaternion().setFromEuler(e.set(0.25, 0, 0))); if (!cut && f.held.R) f.drop('R'); s.blade.visible = !cut; s.blade.position.copy(s.lies); if (T < 1.0 || T > 4.3) { holds(); return; }
      s.hand('L', w.set(0.15, 1.10, 0.56), [-0.72, -0.25, 0.6], [0.4, 0.85, 0.35], [0.5, 0.5, 0.1]); const c = Math.abs(Math.sin((T - 1.0) * 3.5)); if (cut) s.hand('R', w.set(-0.06, 1.125 + 0.05 * c, 0.43), [0.42, -0.22 + c * 0.2, 0.9], [-0.35, 0.9, 0.2], [0.72, 0.5, 0]);
      else { f.bow = 0.16 + 0.24 * give; const g = f.local(BITE, a); s.hand('R', w.set(-0.10, 1.11, 0.46).lerp(b.set(g.x - 0.03, g.y + 0.075, g.z - 0.19), give), [0.15, -0.35, 0.92], [0, 0.92, 0.35], [0.6, 0.55, 0.3]); const k = this.#piece(); if (!A.gave) { k.visible = true; k.position.copy(f.world(v.set(w.x + 0.02, w.y - 0.062, w.z + 0.165))); if (T > 3.62) { A.gave = true; k.position.copy(BITE); this.level.sound.tap(); says(s, SAY.hers); this.eats = { t: -0.5, n: 0 }; } } }
      return;
    }
    if (A.at === 'goes') { s.mood = [0.8, 0]; s.heeds = null; const there = walk(STAND, FACE); put(chest, 1); holds(); if (there) go('hangs'); return; }
    if (A.at === 'hangs') { const u = smooth(0.1, 1.1, T), end = f.local(a.copy(EDGE).setY(EDGE.y - HOOK - 0.028), b); s.mood = [0.8, 0]; if (T < 1.25) { this.hook ||= this.#hook(); this.hook.visible = true; put(v.set(0, 1.17, 0.36).lerp(end, u).clone(), 1); holds(); } else { if (!A.hung) { A.hung = true; this.#hangs(); this.level.sound.tap(); } s.heeds = m.position; m.rotation.z = Math.sin(T * 6) * 0.07 * Math.exp(-(T - 1.25) * 1.5); if (T < 1.7) holds(0.088 + 0.1 * (T - 1.25)); else { s.let('L'); s.let('R'); } } if (T > 3.0) go('back'); return; }
    s.let('L'); s.let('R'); s.mood = [0.9, 0]; s.heeds = null; if (walk(H0.pos, H0.yaw)) this.#over();
  }
  /** Her piece: rind, fat and meat */
  #piece() { if (this.bit) return this.bit; const g = new THREE.Group(), add = (w_, x, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w_, 0.011, 0.026), new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, envMapIntensity: 0.6 })); o.position.x = x; o.userData.noWall = true; g.add(o); }; add(0.020, 0, 0x8a2c22); add(0.006, 0.013, 0xcfae86); add(0.003, 0.0175, 0x4a1d0c); g.rotation.y = 0.7; g.visible = false; this.level.scene.add(g); return (this.bit = g); }
  eat(dt, p) {
    const B = this.eats, k = this.bit, n = Math.floor((B.t += dt) / 0.42); (p.gaze ||= new V()).copy(k.position); if (n > B.n && n < 7) { B.n = n; this.game.audio.hiss({ f0: 1500, f1: 800, t: 0.05, g: 0.05 }); k.scale.setScalar(1 - n / 8); } if (n < 7) return; this.eats = null; p.gaze = null; p.happy = 4; k.visible = false; k.scale.setScalar(1); this.stage.paid = true; this.game.treat(4, 'Ham in the soup', k.position);
  }
  /** It is over, or something has come in between: as it is from now on, whatever it was that he was just doing */
  #over() {
    const s = this.soul, f = s.f, A = this.stage; if (!A) return; this.stage = null; if (s.role === this.acts) s.role = null; s.heeds = s.mood = null; s.talks = false; f.bow = 0; f.doze = 0; s.let('L'); s.let('R'); if (f.held.R?.mesh === s.knife) f.drop('R'); if (s.blade) { s.blade.visible = true; s.blade.position.copy(s.lies); } if (A.pal) A.pal.heeds = null; this.tears.group.visible = false; for (const i of this.tears.sides) i.k = 0; if (this.bit) this.bit.visible = false; this.eats = null;
    if (this.in) { this.#hangs(); if (!A.paid) this.game.treat(4, 'Ham in the soup', this.m.position); } else this.#back(); if (this.seated) { this.cat.gaze = null; this.bye = true; }
  }
  /** Still hers: back into her pockets */
  #back() { const m = this.m; if (this.cat.model.held === m) this.cat.model.carry(null); m.removeFromParent(); m.visible = false; }
  released(p) { super.released(p); this.seated = false; if (this.stage && !this.in) this.#over(); }

  /** What the view is on: first the two of them, then his face, then the room, and last the stove */
  #shot(dt) { const A = this.stage, f = this.soul.f, near = A && ['smells', 'tells', 'wipes'].includes(A.at), to = near || A?.at === 'takes' ? v.copy(f.pos).setY(f.pos.y + 1.47).lerp(this.far, 0.1) : A && ['goes', 'hangs', 'back'].includes(A.at) ? v.copy(EDGE).setY(EDGE.y - 0.16) : v.copy(this.far), L = this.view.look; this.view.yaw = this.side + (A && ['goes', 'hangs', 'back'].includes(A.at) ? 0.5 : 0); for (const k of ['x', 'y', 'z']) L[k] = damp(L[k], to[k], 1.8, dt); this.view.dist = damp(this.view.dist, near ? 0.92 : A && ['goes', 'hangs', 'back'].includes(A.at) ? 2.5 : 1.9, 1.8, dt); }
  update(dt) {
    super.update(dt); const A = this.stage, s = this.soul; if (!A) { if (this.seated && this.cat.host !== this) this.seated = false; return; } if (s.role !== this.acts) { this.#over(); return; } if (this.seated) this.#shot(dt); else { s.talks = true; this.level.dinner.rest = Math.max(this.level.dinner.rest, 0.5); } /* nobody talks to him until he is done */ if (!A.down) { if (this.cat.host === this && this.t > 0.95) this.#lays(); else if (this.cat.model.held !== this.m) { this.m.removeFromParent(); this.cat.model.carry(this.m); } }
  }
  markers() { return []; }
}
