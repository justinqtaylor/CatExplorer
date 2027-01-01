import { Listen } from './listen.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, wrapAngle } from '../../core/util.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Toy } from '../toy.js';
import { Telling } from '../ship/talk.js';
import { sitting } from './sit.js';
import { Person, wear } from './wear.js';

// The people at Lewis Brothers and what a cat can do there: choose the flavor of the week out of three small cups, and press the green button on the big mixer. Bea is made up, like everybody else in here. The shop itself is in lewis.js.
const V3 = THREE.Vector3, BASE = import.meta.env.BASE_URL + 'town/', a3 = new V3(), b3 = new V3(), c3 = new V3(), d3 = new V3();
const cameo = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="face-bea"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${BASE}bea.avif" width="100" height="120" clip-path="url(#face-bea)"/><ellipse cx="50" cy="60" rx="41" ry="51" fill="none" stroke="#caa95c" stroke-width="2.4"/></svg>`;
/** The three to choose from: name, color, what Bea says to it */
const PICKS = [['Vanilla', '#f6e9c6', 'Vanilla. Okay! It\u2019s what most people get anyway.'], ['Black Raspberry', '#7d4674', 'Black raspberry. Good, that\u2019s mine too.'], ['Maple', '#d8b07a', 'Maple. We never sell much of it in July, so that helps.']];
const HELLO = ['Hi, cat. The dogs usually wait outside for theirs.', 'We have to put up a new flavor of the week, and nobody in here can agree on one.', 'You pick. I\u2019ll set three out for you on the back counter.'];
const ABOUT = [
  ['The ice cream', ['We make it all back there. The mixers are for the mix-ins, and the two steel machines do the freezing.', 'It comes out soft. Then it sits in the cold room overnight.']],
  ['The sign outside', ['It says New York Store because that\u2019s what this was. They sold clothes.', 'The sign was still up there, and people like it.']],
  ['The line', ['It\u2019s short now. Come back at ten at night, when the shows let out.', 'Then it goes out the door and around the corner.']],
];
/** Where the three cups stand on the back counter, [u, d] in the shop, and how high that is */
const CUPS = [3.55, 3.85, 4.15].map((u) => [u, 8.12]), TOP = 1.13, MIX = { u: 2.05, d: 9.59, y: 0.909, r: 0.242 }, KNOB = [2.27, 0.5, 9.97];

/** What is in a cup or on a cone: a ball with the rough edge a scoop leaves */
function ball(r, seed = 1) { const g = new THREE.SphereGeometry(r, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { a3.fromBufferAttribute(p, i); const n = a3.clone().normalize(), a = Math.atan2(n.x, n.z), low = clamp((-n.y - 0.05) * 3), k = 1 + 0.035 * Math.sin(n.y * 17 + Math.sin(a * 3 + seed) * 1.6) + 0.02 * Math.sin(a * 9 + n.y * 11 + seed) + low * (0.13 + 0.06 * Math.sin(a * 7 + seed)); if (low > 0) a3.y = Math.max(a3.y, -r * 0.55); p.setXYZ(i, a3.x * k, a3.y, a3.z * k); } g.computeVertexNormals(); /* the seam of the ball */ const q = g.attributes.normal, W = 21; for (let j = 0; j < 15; j++) { a3.fromBufferAttribute(q, j * W).add(b3.fromBufferAttribute(q, j * W + 20)).normalize(); q.setXYZ(j * W, a3.x, a3.y, a3.z); q.setXYZ(j * W + 20, a3.x, a3.y, a3.z); } return g; }
const mat = (c, r = 0.6, more) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...more }), lathe = (P, n = 22) => new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), n);
/** A wafer cone, pressed in squares */
function wafer() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#c98a48'; x.fillRect(0, 0, 256, 128); x.lineWidth = 3; for (const [e, t] of [[0, '#8f5a28'], [3, '#e3ae6c']]) { x.strokeStyle = t; for (let i = -6; i < 22; i++) { x.beginPath(); x.moveTo(i * 16 + e, 0); x.lineTo(i * 16 + 80 + e, 128); x.stroke(); x.beginPath(); x.moveTo(i * 16 + 80 + e, 0); x.lineTo(i * 16 + e, 128); x.stroke(); } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; }

export class Scoops extends Toy {
  constructor(level) {
    super(level, 'scoops'); level.activities.push({ id: 'scoops', name: 'Lewis Brothers', hint: 'The ice cream shop with the green windows, on the corner of Standish Street', cap: 9, got: 0 }); level.toys.push(this);
    const L = level.lewis, f = L.f; this.base = L.base; this.at = (u, y, d, out = new V3()) => out.set(...L.at(u, y, d)); this.of = (x, z) => { const a = x - f.org[0], b = z - f.org[1]; return [a * f.right[0] + b * f.right[1], -(a * f.out[0] + b * f.out[1])]; };
    const [c, e] = f.right, [a, b] = f.out; this.dir = { L: Math.atan2(-c, -e), R: Math.atan2(c, e), F: Math.atan2(a, b), B: Math.atan2(-a, -b) }; this.mid = this.at(3.2, 0.4, 5.6); this.tell = new Telling(level); this.ear = new Listen(level, this.tell); this.rest = 0; this.on = 0; this.said = 0; this.#cups(); this.#card(); this.#mixer();
  }
  get pick() { return PICKS.findIndex((_, i) => this.game.noted('le_' + i)); }
  #add(g, m, shadow = true) { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; o.userData.noWall = true; return o; }

  // ---- Who is in here ----
  join(crowd) {
    const ph = this.level.physics, add = (fig, w, u, d, dir, tall = 1, y = 0) => { const p = crowd.add(new Person(crowd, fig, wear(fig, w), tall)); this.at(u, y, d, p.pos); p.yaw = p.home = this.dir[dir]; p.rank = 1; p.play('rest', true); p.body = ph.addCylinder({ x: p.pos.x, z: p.pos.z, r: 0.16, top: p.pos.y + 1.7 * tall, bottom: p.pos.y, tag: 'nocam' }); p.body.soft = true; return p; }, GREEN = '#2c7a59';
    this.B = add('w2', { top: GREEN, print: 'smallW', legs: '#33405a', shoe: '#e4e0d6' }, 1.3, 4.45, 'R'); const other = add('m9', { top: GREEN, print: 'smallW', hat: '#e9e2d0', band: '#2f7a6a', legs: '#4a5f7d', shoe: '#2a2a2e' }, 1.28, 6.75, 'R'); other.look_ = this.at(2.4, 0.85, 6.6);
    const man = add('m3', { cloth: 'shells', legs: '#4f6f86', shoe: '#e8e2d4' }, 2.86, 6.55, 'L'), pal = add('m7', { cloth: 'indigo', hat: '#efe4c8', band: '#a83a34', legs: '#d8cdb2', shoe: '#8a5a3a' }, 2.92, 5.95, 'L', 0.98); man.pal = pal; pal.pal = man; const mom = add('w1', { top: '#d9a62e', legs: '#5a7a9a', shoe: '#e4e0d6' }, 3.62, 4.1, 'B'), kid = add('k2', { cloth: 'breton', legs: '#c8553f', shoe: '#f0ece2' }, 3.98, 4.35, 'B', 0.94); mom.pal = kid; kid.pal = mom;
    // Two on the bench under the windows with what they have bought
    const SEAT = 0.46, sit = (p, lean) => { sitting(p, SEAT, { knees: 0.1, feet: [0.12, -0.02], back: lean }); p.body.t0 = p.pos.y + 1.2; this.eats.push(p); }; this.eats = []; const a = add('w4', { cloth: 'oranges', legs: '#7f8fa6', shoe: '#3f7f8a' }, 6.33, 1.75, 'L'), b = add('m8', { top: '#8fa6b8', print: 'anchor', legs: '#6a5a4a', shoe: '#e6e2d8' }, 6.33, 2.42, 'L'); sit(a, -0.02); sit(b, 0.03); a.pal = b; b.pal = a; this.#cones(['#a9dcc0', '#6a4030']);
    this.all = [this.B, other, man, pal, mom, kid, a, b];
  }
  #cones(tints) {
    const shell = mat(0xffffff, 0.75, { map: wafer(), side: THREE.DoubleSide }), g = lathe([[0.003, -0.085], [0.012, -0.06], [0.0285, 0.018], [0.03, 0.022], [0.0275, 0.022], [0.02, 0]]), top = ball(0.035, 3); this.eats.forEach((p, i) => { const G = new THREE.Group(); G.add(this.#add(g, shell)); const s = this.#add(top, mat(tints[i], 0.5)); s.position.y = 0.032; G.add(s); G.userData.noWall = true; this.level.scene.add(G); p.cone = G; p.bite = 2 + i * 2.3; p.near_ = 0; p.arms = { R: { at: new V3(-0.1, 0.84, 0.3), z: new V3(0.45, 0.1, 0.9), y: new V3(-0.9, 0.15, 0.35), out: 0.55 }, L: { at: new V3(0.13, 0.6, 0.27), z: new V3(-0.45, -0.25, 0.85), y: new V3(0.1, 1, 0.2), out: 0.7 } }; p.reach = { L: 1, R: 1 }; p.after = () => { p.on_(13, 0.012, -0.085, 0.045, G.position); G.rotation.set(0, p.yaw, 0); G.rotateX(-0.16 * p.near_); }; });
  }
  #people(dt, p, inside) {
    const F = this.level.folk, T = this.tell, B = this.B; this.all.forEach((a, i) => {
      const da = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z); if ((a.idle_ = (a.idle_ ?? i * 0.9) - dt) < 0) { a.idle_ = 4 + Math.random() * 6; if (!a.cone) a.play(a === B && T.on ? 'talk' : a === B ? ['rest', 'wait', 'look'][Math.floor(Math.random() * 3)] : ['rest', 'wait', 'look', 'chat'][Math.floor(Math.random() * 4)]); } if ((a.chat_ = (a.chat_ ?? i * 1.7) - dt) < 0) { a.chat_ = 5 + Math.random() * 8; a.say_ = 1.2 + Math.random() * 2.2; } a.say_ = Math.max(0, (a.say_ || 0) - dt);
      const sees = inside && da < (a === B ? 4.2 : 1.9) && !(a === B && this.busy > 0), E = (a.eye_ ||= new V3()); if (a === B && this.busy > 0) a.look = this.at(MIX.u, 1.2, MIX.d, E); else if (sees) a.look = E.copy(p.pos).setY(p.pos.y + 0.3); else if (a.pal && (a.say_ > 0 || a.pal.say_ > 0)) a.look = a.pal.lips(E); else a.look = a.look_ || null;
      let turn = a.home; if (a === B) { const t = this.busy > 0 ? this.at(MIX.u, 0, MIX.d, a3) : sees ? p.pos : null; if (t) turn = a.home + clamp(wrapAngle(Math.atan2(t.x - a.pos.x, t.z - a.pos.z) - a.home), -1.3, 1.3); } if (!a.cone) a.yaw = dampAngle(a.yaw, turn, 3, dt); a.talk = a === B ? ((T.on && T.word > 0) || this.said > 0 ? 1 : 0) : a.pal && a.say_ > 0 && !(a.near_ > 0.3) ? 1 : 0;
      if (a.cone) { /* up to the mouth, a lick, and down again */ if ((a.bite -= dt) < 0) { a.bite = 5 + Math.random() * 6; a.lick = 1.7; } a.lick = Math.max(0, (a.lick || 0) - dt); a.near_ = damp(a.near_, a.lick > 0 && a.say_ <= 0 ? 1 : 0, 4, dt); const A = a.arms.R.at; if (a.fresh) { a.lips(b3); const s = Math.sin(a.yaw), c = Math.cos(a.yaw), dx = b3.x - a.pos.x, dz = b3.z - a.pos.z; A.set(-0.1, 0.84, 0.3).lerp(c3.set(dx * c - dz * s - 0.035, b3.y - a.pos.y - 0.075 + Math.sin(this.level.time * 5) * 0.008, dx * s + dz * c + 0.085), a.near_); } }
      a.tick(dt, 0);
    }); void F;
  }

  // ---- Three cups and a card ----
  #cups() {
    const paper = mat('#f7f4ec', 0.8, { side: THREE.DoubleSide }), stripe = mat('#2f9a6c', 0.7), g = lathe([[0, 0.002], [0.036, 0.002], [0.05, 0.046], [0.0525, 0.049], [0.053, 0.046], [0.05, 0.044]], 26), band = lathe([[0.0405, 0.014], [0.0452, 0.03]], 26), B = ball(0.045, 2); this.cups = PICKS.map(([, tint], i) => { const G = new THREE.Group(), s = this.#add(B, mat(tint, 0.45)); G.add(this.#add(g, paper), this.#add(band, stripe)); s.position.y = 0.048; G.add(s); G.scoop = s; G.userData.noWall = true; this.at(CUPS[i][0], TOP + 0.001, CUPS[i][1], G.position); G.visible = false; G.scale.setScalar(1.25); this.level.scene.add(G); return G; }); this.out = false; this.#set(this.game.noted('le_hi') && this.pick < 0);
  }
  #set(on) { this.out = on; this.cups.forEach((c) => { c.visible = on; c.scoop.visible = on; c.scoop.scale.setScalar(1); c.scoop.position.y = 0.048; }); }
  /** The card on the glass in front, and the strip on the big board behind the counter */
  #card() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320; this.face = c; const t = (this.faceMap = new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = (this.sign = this.#add(new THREE.PlaneGeometry(0.34, 0.2125), mat(0xffffff, 0.8, { map: t }))), back = this.#add(new THREE.PlaneGeometry(0.34, 0.2125), mat('#d9d3c2', 0.9)); back.rotation.y = Math.PI; back.position.z = -0.002; m.add(back); this.at(2.13, 1.27 + 0.104, 6.55, m.position); m.rotation.order = 'YXZ'; m.rotation.set(-0.16, this.dir.R, 0); this.level.scene.add(m);
    const s = document.createElement('canvas'); s.width = 512; s.height = 72; this.strip = s; const u = (this.stripMap = new THREE.CanvasTexture(s)); u.colorSpace = THREE.SRGBColorSpace; u.anisotropy = 8; const n = (this.line = this.#add(new THREE.PlaneGeometry(0.37, 0.052), mat(0xffffff, 0.85, { map: u }), false)); this.at(0.18 + 0.056, 1.175, 6.51, n.position); n.rotation.y = this.dir.R; this.level.scene.add(n); this.#write();
  }
  #write() {
    const i = this.pick; this.sign.visible = this.line.visible = i >= 0; if (i < 0) return; const [name, tint] = PICKS[i], x = this.face.getContext('2d'), W = 512, H = 320, fit = (q, t, cx, cy, w, h, font, ink) => { q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = font.replace('$', h); const k = Math.min(1, w / q.measureText(t).width); q.font = font.replace('$', h * k); q.fillStyle = ink; q.fillText(t, cx, cy); };
    x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, W, H); x.strokeStyle = '#2f9a6c'; x.lineWidth = 9; x.strokeRect(12, 12, W - 24, H - 24); fit(x, 'flavor of the week', W / 2, 66, W * 0.8, 50, 'italic $px Georgia, serif', '#2f7fc0'); fit(x, name.toUpperCase(), W / 2, 146, W * 0.84, 74, 'bold $px Rockwell, Georgia, serif', '#3a2a22'); fit(x, 'picked by a cat', W / 2 - 44, 246, W * 0.6, 40, 'italic $px Georgia, serif', '#4a463f'); x.fillStyle = tint; x.strokeStyle = '#3a2a22'; x.lineWidth = 3; for (const [a, b, r, s] of [[412, 258, 27, 22], [378, 226, 11, 14], [401, 208, 11, 15], [427, 208, 11, 15], [449, 228, 11, 14]]) { x.beginPath(); x.ellipse(a, b, r, s, 0, 0, 7); x.fill(); x.stroke(); } this.faceMap.needsUpdate = true;
    const y = this.strip.getContext('2d'); y.fillStyle = '#f4f2ea'; y.fillRect(0, 0, 512, 72); fit(y, name.toUpperCase(), 256, 38, 470, 54, 'bold $px "Arial Narrow", Arial, sans-serif', '#1c1b1a'); this.stripMap.needsUpdate = true;
  }
  #taste(p, i) { const c = this.cups[i].position; this.meal = { t: 0, i }; const a = Math.atan2(c.x - p.pos.x, c.z - p.pos.z); this.view = { yaw: a + 2.1, pitch: 0.2, dist: 1.9, look: new V3().copy(c).setY(c.y + 0.22), fov: 50 }; p.attach(this); }
  get exit() { return 'Step back'; }
  /** From behind her, over the counter to Bea. What the camera looks at must be on the customers' side: otherwise the glass pushes it behind the counter */
  #listens() { const B = this.B.pos, c = this.c, a = this.at(2.85, 0, (c.d + 4.45) / 2); this.ear.hold(B, { yaw: this.dir.R + (c.d < 4.4 ? 0.3 : -0.3), pitch: 0.06, dist: 1.1, look: new V3(a.x, this.base + 1.18, a.z), fov: 50 }); }
  control(dt, p, input, mv) {
    const M = this.meal, t = (M.t += dt), m = p.model, n = m.noseWorld(c3), C = this.cups[M.i], P = C.position, a = Math.atan2(P.x - p.pos.x, P.z - p.pos.z), ex = P.x - Math.sin(a) * 0.02 - n.x, ez = P.z - Math.cos(a) * 0.02 - n.z, e = Math.hypot(ex, ez), go = Math.min(e, Math.min(1, e * 5) * dt); if (t > 0.1 && e > 1e-4) { p.pos.x += (ex / e) * go; p.pos.z += (ez / e) * go; } p.yaw += wrapAngle(a - p.yaw) * (1 - Math.exp(-8 * dt)); const step = go / Math.max(dt, 1e-3); p.hostSpeed = step > 0.14 ? step : 0; const close = e < 0.2; p.pose = close ? 'nose' : 'walk'; m.sip = 0; p.gaze = P; if (close) { M.near = (M.near || 0) + dt; m.dip = clamp((m.dip || 0) + (n.y - P.y - 0.1 - Math.max(0, Math.sin(M.near * 9)) * 0.02) * 6 * dt, -0.6, 1.8); }
    if (M.near > 0.7 && (M.lap = (M.lap || 0) - dt) < 0) { M.lap = 0.42; this.game.audio.lap(); } const k = clamp(1 - ((M.near || 0) - 0.8) / 3); C.scoop.scale.set(0.55 + k * 0.45, Math.max(0.05, k), 0.55 + k * 0.45); C.scoop.position.y = 0.02 + k * 0.028; C.scoop.visible = k > 0.03; if (M.near > 4) { const G = this.game; G.note('le_' + M.i); this.earn(5, `Flavor of the week: ${PICKS[M.i][0]}`, d3.copy(P).setY(P.y + 0.7)); G.particles.hearts(d3, 4); p.happy = Math.max(p.happy, 4); M.done = true; } return !M.done && !(t > 0.5 && (mv.mag > 0.4 || input.hit('jump')));
  }
  released(p) {
    p.gaze = null; p.model.dip = p.model.sip = 0; p.hostSpeed = 0; const M = this.meal; this.meal = null; if (!M) return; this.rest = 0.8; if (!M.done) { const s = this.cups[M.i].scoop; s.visible = true; s.scale.setScalar(1); s.position.y = 0.048; return; }
    this.out = false; this.level.later(0.9, () => { this.#say(PICKS[M.i][2]); this.level.later(2.6, () => { this.#write(); this.game.audio.tick(0.8); this.cups.forEach((c) => (c.visible = false)); }); });
  }
  #say(text) { const s = this.game.audio.murmur(text, 208, true) || 2; this.said = s; this.game.hud.say('Bea', text, s + 2.4, { portrait: cameo }); }

  // ---- The mixer ----
  #mixer() {
    const S = this.level.scene, c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#efe3c6'; x.fillRect(0, 0, 256, 256); x.lineCap = 'round'; for (let k = 0; k < 5; k++) for (const [w, t] of [[13, '#d9c9a2'], [7, '#fff9e8']]) { x.strokeStyle = t; x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 40; i++) { const a = (k / 5) * 6.283 + i * 0.09 + (w > 8 ? 0.09 : 0), r = 14 + i * 2.75; x.lineTo(128 + Math.sin(a) * r, 128 + Math.cos(a) * r); } x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const g = new THREE.CircleGeometry(MIX.r, 36); g.rotateX(-Math.PI / 2); { const p = g.attributes.position, R = rng(2); for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, r < 0.05 ? -0.004 : r > MIX.r - 0.01 ? 0 : R() * 0.003); } g.computeVertexNormals(); } this.cream = this.#add(g, mat(0xffffff, 0.5, { map: t }), false); this.at(MIX.u, MIX.y + 0.002, MIX.d, this.cream.position); S.add(this.cream); const other = this.#add(g, this.cream.material, false); this.at(1.05, MIX.y + 0.002, 9.39, other.position); S.add(other);
    const steel = mat('#c3c8ca', 0.35, { metalness: 0.2 }), bar = (w, h, d, px, py, pz) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(px, py, pz); return b; }, A = (this.arm = this.#add(mergeGeometries([bar(0.19, 0.035, 0.05, 0.05, 0.1, 0), bar(0.018, 0.12, 0.018, 0.11, 0.05, 0), bar(0.13, 0.014, 0.012, 0.11, 0.0, 0), bar(0.014, 0.1, 0.012, 0.05, -0.045, 0), bar(0.014, 0.1, 0.012, 0.17, -0.045, 0)]), steel)); this.at(MIX.u, MIX.y, MIX.d, A.position); S.add(A);
    const box = this.#add(new THREE.BoxGeometry(0.035, 0.17, 0.1), mat('#5f6a6c', 0.5)); this.at(...KNOB, box.position); box.rotation.y = this.dir.F; S.add(box); this.buttons = ['#3fa65e', '#b8382e'].map((t, i) => { const b = this.#add(new THREE.CylinderGeometry(0.022, 0.024, 0.02, 16), mat(t, 0.35)); b.rotation.z = -Math.PI / 2; b.position.set(0.024, i ? -0.038 : 0.038, 0); box.add(b); return b; }); this.knob = this.at(KNOB[0] + 0.04, KNOB[1], KNOB[2]); this.spot = this.at(KNOB[0] + 0.24, 0, KNOB[2] - 0.35);
  }
  #press(p) { p.yaw = Math.atan2(this.knob.x - p.pos.x, this.knob.z - p.pos.z); p.swat(); this.push = 0.16; }
  #run(dt) {
    if (this.push > 0 && (this.push -= dt) <= 0) { const G = this.game; G.audio.tick(1); if (this.on > 0) this.on = 0; else { this.on = 9; this.level.later(1.3, () => { if (!(this.on > 0)) return; this.busy = 3.4; if (G.noted('le_mix')) this.#say('Okay, again. It can\u2019t hurt.'); else { G.note('le_mix'); this.earn(4, 'The big mixer', d3.copy(this.cat.pos).setY(this.cat.pos.y + 0.9)); this.#say('Who turned that on? No, leave it. It\u2019s vanilla, it has to run anyway.'); } }); } }
    this.on = Math.max(0, this.on - dt); this.v = damp(this.v || 0, this.on > 0 ? 1 : 0, this.on > 0 ? 2 : 3, dt); this.buttons.forEach((b, i) => { b.position.x = damp(b.position.x, (i === 0) === this.on > 0 ? 0.017 : 0.024, 14, dt); }); if (this.v < 0.004) return; this.arm.rotation.y -= dt * 8.5 * this.v; this.cream.rotation.y -= dt * 3.1 * this.v; this.cream.position.y = this.base + MIX.y + 0.002 + Math.sin(this.level.time * 23) * 0.002 * this.v;
    const G = this.game, far = Math.hypot(this.cat.pos.x - this.cream.position.x, this.cat.pos.z - this.cream.position.z); if ((this.hum = (this.hum || 0) - dt) < 0 && far < 16) { this.hum = 0.4; const k = 0.07 * this.v / (1 + far * 0.3); G.audio.tone({ f: 82 * (0.6 + this.v * 0.4), t: 0.62, g: k, type: 'triangle', a: 0.1 }); G.audio.tone({ f: 164 * (0.6 + this.v * 0.4), t: 0.62, g: k * 0.35, type: 'sawtooth', a: 0.12 }); }
    if (this.v > 0.5 && Math.random() < dt * 9) { const a = this.arm.rotation.y, c = this.cream.position, s = Math.random(); G.particles.emit({ x: c.x + Math.cos(a) * 0.17, y: c.y + 0.03, z: c.z - Math.sin(a) * 0.17, vx: Math.sin(a) * (0.5 + s), vy: 1 + s * 1.3, vz: Math.cos(a) * (0.5 + s), g: -8, life: 0.7, size: 0.022 + s * 0.016, r: 0.95, gr: 0.89, b: 0.74, a: 1 }); }
  }

  update(dt) {
    const p = this.cat, near = Math.hypot(p.pos.x - this.mid.x, p.pos.z - this.mid.z), T = this.tell, B = this.B, far = Math.hypot(p.pos.x - B.pos.x, p.pos.z - B.pos.z); this.rest -= dt; this.busy = Math.max(0, (this.busy || 0) - dt); this.said = Math.max(0, this.said - dt); if (T.on && (far > 3.8 || (p.host && !this.ear.held))) T.stop(); T.update(dt, this.ear.input); const on = near < 34; for (const a of this.all) { a.on = on; a.body.on = on && !(this.level.folk.jam > 0.5); if (a.cone) a.cone.visible = on; } if (!on) { this.on = 0; return; }
    const [u, d] = this.of(p.pos.x, p.pos.z); this.c = { u, d, y: p.pos.y - this.base }; if (near < 24) this.#people(dt, p, this.level.indoors(p.pos) && near < 9); if (near < 20) this.#run(dt);
  }
  #open() {
    const G = this.game, met = G.noted('le_hi'), S = { voice: 208, who: () => 'Bea', face: () => cameo, left: () => { this.rest = 0.5; } }, list = !met ? HELLO : [{ ask: this.out ? 'They\u2019re on the back counter, past the glass. Or did you want to know something?' : 'What do you want to know?', answers: [...ABOUT.map(([label, say]) => ({ label, then: () => [...say] })), { label: 'Nothing', then: () => ['Okay. Don\u2019t get stepped on.'] }] }]; this.tell.begin(list, { ...S, end: () => { if (!met) { G.note('le_hi'); this.#set(true); G.audio.jingle(); } this.rest = 0.5; } }); this.#listens();
  }
  target(p) {
    const T = this.tell, G = this.game; if (p.host) return null; if (T.on) return { pos: p.pos, label: null, range: 9, weight: -9, act: () => T.click() }; if (!this.c || this.rest > 0 || !this.level.indoors(p.pos) || p.pos.distanceTo(this.mid) > 9) return null;
    if (this.out && Math.abs(this.c.y - TOP) < 0.2) { let b = null; this.cups.forEach((c, i) => { const l = Math.hypot(c.position.x - p.pos.x, c.position.z - p.pos.z) + Math.abs(wrapAngle(Math.atan2(c.position.x - p.pos.x, c.position.z - p.pos.z) - p.yaw)) * 0.2; if (l < 1.5 && (!b || l < b.l)) b = { l, i, c }; }); if (b) return { pos: b.c.position, label: `Try the ${PICKS[b.i][0].toLowerCase()}`, range: 1.5, weight: -0.2, act: () => this.#taste(p, b.i) }; }
    if (this.c.y < 0.3 && this.c.d > 8.6 && Math.hypot(p.pos.x - this.knob.x, p.pos.z - this.knob.z) < 1) return { pos: this.knob, label: this.on > 0 ? 'Press the red button' : 'Press the green button', range: 1, weight: 0.05, act: () => this.#press(p) };
    if (Math.hypot(p.pos.x - this.B.pos.x, p.pos.z - this.B.pos.z) < 2.3) return { pos: (this.lip ||= new V3()).copy(this.B.pos).setY(this.B.pos.y + 1.2), label: G.noted('le_hi') ? 'Talk to Bea' : 'Say hello', range: 2.3, weight: 0.1, act: () => this.#open() }; return null;
  }
  markers() { const G = this.game; if (this.pick >= 0 && G.noted('le_mix')) return []; return [this.out ? { pos: this.at(3.85, TOP + 0.3, 8.12), label: 'Three cups on the back counter' } : { pos: this.at(3.6, 2.7, 0), label: 'Lewis Brothers' }]; }
}

