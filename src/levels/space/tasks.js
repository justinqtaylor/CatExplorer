import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { Toy } from '../toy.js';
import { Glow, GOLD } from '../beach/glow.js';
import P from './plan.json';
import { DISH, on } from './hull.js';
import { HOME } from './sky.js';
import { dice, lump } from './ice.js';
import { MAIL } from './radio.js';

// What there is to do outside the Kittiwake. The points and the notes belong to the ship, see LEVEL5.md.
// Each of these has spots: places where the one button does something. The beam asks them, see beam.js: { pos, r, near, on(), label(), act() }.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), Q = THREE.Quaternion, q = new Q(), E = new THREE.Euler(0, 0, 0, 'YXZ');
export const LIST = [
  { id: 'dish', name: 'The large dish', hint: 'On its long arm at the side of the ship, on the other side from the hatch. Something bent is stuck in the joint', cap: 30 },
  { id: 'lost', name: 'What Matti had with him', hint: 'A flask, a pencil and a white king. They glow a little', cap: 20 },
  { id: 'lamp', name: 'Somebody at the window', hint: 'The large round window, above the rows of small ones, on the side that faces the planet with the ring', cap: 8 },
  { id: 'light', name: 'The small light', hint: 'Far away, on the side of the planet with the ring. It isn\u2019t a scratch in the glass', cap: 12 },
  { id: 'paws', name: 'Things for paws', hint: 'Lumps of ice in front of the hatch, three tins, and a blue crate above the white tanks', cap: 24 },
];

/** The dish: a bent brace has to come out of its joint, and then it has to be turned toward the small sun with the circle, until it hears something */
export class Dish extends Toy {
  constructor(level) {
    super(level, 'dish'); const G = this.game; this.dish = level.hull.dish; this.free = G.noted('dish_free'); this.done = G.noted('dish'); this.strength = 0; this.beep = 0; this.lock = 0; this.home = { yaw: Math.atan2(HOME.x, HOME.z), pitch: -Math.asin(HOME.y) }; this.yaw = this.dish.rotation.y; this.pitch = this.dish.rotation.x; if (this.done) this.#set(this.home.yaw, this.home.pitch); this.near = new V();
    this.joint = on(P.dish.side, 18.0, P.dish.y); if (!this.free) this.#brace(); this.ring = this.#circle(); this.mail = new Letters(level);
    level.spots.push({ pos: DISH, r: 3.4, near: 10, on: () => this.free && !this.done && !this.holds, label: () => 'Take hold of the dish', act: () => this.#take() });
    level.log.add({ id: 'space:dish', title: 'The dish that points the wrong way', from: 'Captain Okoro', act: 'dish', about: 'The large dish catches the mail from Earth, but it\u2019s been pointing the wrong way for four years. The motor that turns it can\u2019t be fixed from inside, so somebody has to turn it by hand.', begun: () => true, done: () => this.done, next: () => (!this.free ? 'Pull the bent brace out of the joint behind the dish. It\u2019s stuck: hold it with the beam and fly backwards' : this.holds ? 'Turn it until the small sun with the pencil circle is right in the middle' : 'Take hold of the dish and turn it toward the small sun with the circle, to the left of the planet'), count: () => [this.free ? 1 : 0, 2], marks: () => [{ x: (this.free ? DISH : this.joint).x, y: DISH.y, z: DISH.z, near: 9, label: this.free ? 'The large dish' : 'The joint behind the large dish' }] });
  }
  #set(yaw, pitch) { this.yaw = yaw; this.pitch = pitch; this.dish.rotation.set(pitch, yaw, 0); }
  #brace() {
    const L = this.level, k = (this.brace = L.adrift.add(L.make('strut'), { at: this.joint.clone(), r: 0.5, heavy: 1.6, how: 'take', name: 'the bent brace' })); k.mesh.rotation.set(0.5, 0.4, 0.9); k.rest = k.mesh.quaternion.clone(); k.stuck = true; k.tug = 0; k.verb = () => (k.stuck ? 'Hold the bent brace with the beam' : null); k.spin.set(0, 0, 0);
    // It does not come by itself: the boat has to pull, away from it, for a moment
    k.pull = (o, m, dt) => { const F = L.flight; o.long0 ||= m; o.long0 = Math.min(o.long0, m); const over = m - o.long0 - 0.25; if (over > 0) { v.copy(o.pos).sub(F.pos).normalize(); F.vel.addScaledVector(v, Math.min(over, 2.5) * 5.5 * dt); F.vel.multiplyScalar(Math.exp(-1.2 * dt)); o.tug += clamp(over, 0, 1.2) * dt; o.creak = (o.creak || 0) - dt * (1 + over); if (o.creak <= 0) { o.creak = 0.42; this.game.audio.tone({ f: 88 + o.tug * 26, f1: 70, t: 0.32, g: 0.10, type: 'sawtooth', wet: 0.5 }); this.game.rig.shake = 0.10; } } else o.tug = Math.max(0, o.tug - 0.4 * dt); o.idle = over > 0 ? 0 : (o.idle || 0) + dt; if (o.idle > 1.3) { o.idle = -7; this.game.hud.hint('It\u2019s stuck. Fly backwards while the beam holds it', 5); } q.setFromAxisAngle(u.set(0.3, 0.2, 0.93), Math.sin(L.time * 31) * 0.012 * Math.min(1, over > 0 ? 1 : 0) + o.tug * 0.16); o.mesh.quaternion.copy(o.rest).premultiply(q); if (o.tug > 1.5) this.#out(o); return 0; };
    k.dropped = () => { k.long0 = 0; };
  }
  #out(k) { const G = this.game; k.stuck = false; k.pull = null; k.ghost = 4; k.verb = null; k.vel.copy(this.level.flight.pos).sub(k.pos).normalize().multiplyScalar(5); k.spin.set(1.1, 0.4, 0.7); this.free = true; G.note('dish_free'); G.audio.whump(0.8); G.audio.thud(); G.rig.shake = 0.3; this.earn(10, 'Now it can turn again', k.pos); this.level.radio.say(1.4, ['Tomek', 'I felt that down here. The joint is free.'], ['Tomek', 'The motor won\u2019t turn it, but you\u2019ve got two arms out there. Turn it by hand.']); this.level.log.moved('space:dish'); }
  /** Both arms on the rim, from above. From now on boat and dish turn together */
  #take() {
    const L = this.level, F = L.flight; this.holds = true; this.t = 0; this.from = { pos: F.pos.clone(), yaw: F.yaw, pitch: F.pitch }; this.rate = new THREE.Vector2(); F.stand = [0, 2.3, -9.4]; this.game.audio.thud(); this.game.audio.tick(1); F.held = (dt, input) => this.#turn(dt, input);
    this.game.hud.hint('Turn it toward the small sun with the circle. The mouse turns it, or W A S D. Space lets go of it', 7); this.level.log.moved('space:dish');
  }
  #leave() { const F = this.level.flight; this.holds = false; F.held = F.stand = null; F.toYaw = F.yaw; F.toPitch = F.pitch; F.vel.set(0, 1.6, 0).applyQuaternion(this.level.tern.group.quaternion); this.game.hud.timer(null); }
  #turn(dt, input) {
    const L = this.level, F = L.flight, G = this.game, set = G.settings, m = input.move, k = smooth(0, 1.4, (this.t += dt)), R = this.rate; if (input.hit('jump') && !this.lock) { this.#leave(); return; }
    // It is heavy: it takes a moment before it moves, and another one before it stops
    if (!this.lock) { this.want ||= new THREE.Vector2(); this.want.x = clamp(this.want.x - input.lookX * 0.0030 * set.sens, -0.6, 0.6); this.want.y = clamp(this.want.y + input.lookY * 0.0026 * set.sens * (set.invert ? -1 : 1), -0.4, 0.4); this.want.multiplyScalar(Math.exp(-2.2 * dt)); const a = this.angle, slow = clamp(0.25 + a * 2.2, 0.3, 1); R.x = damp(R.x, clamp(this.want.x * 2.2 - m.x * 0.5, -0.55, 0.55) * slow, 2.6, dt); R.y = damp(R.y, clamp(this.want.y * 2.2 - m.y * 0.32, -0.4, 0.4) * slow, 2.6, dt); if (k >= 1) this.#set(this.yaw + R.x * dt, clamp(this.pitch + R.y * dt, -0.9, 0.7)); }
    this.dish.updateMatrixWorld(true); /* and when the letters come, she glides back a little, to see all of it */ const back = this.lock ? smooth(0.9, 5.5, (this.lock += dt) - 1) : 0; w.set(back * 1.6, 3.74 + back * 2.0, -2.0 - back * 9).applyQuaternion(this.dish.quaternion).add(DISH); const e = this.from; F.pos.lerpVectors(e.pos, w, k); F.yaw = F.toYaw = e.yaw + wrapAngle(this.yaw - e.yaw) * k; F.pitch = F.toPitch = e.pitch + (this.pitch - e.pitch) * k + back * 0.16; if (k >= 1) { this.from.yaw = this.yaw; this.from.pitch = this.pitch; } F.vel.set(0, 0, 0); F.push.set(0, 0, 0); if (back < 0.02) for (const a of L.tern.arms) { v.set(a.side * 0.82, 3.31, 0.60).applyQuaternion(this.dish.quaternion).add(DISH); L.tern.local(v, a.to); a.aim.set(-a.side * 0.15, -0.35, 0.92).normalize(); a.open = k > 0.9 ? 0.1 : 0.6; a.quick = 8; a.busy = 0.2; }
    if (k >= 1) this.#listen(dt);
  }
  /** How far it is from the right place, as an angle */
  get angle() { return Math.acos(clamp(v.set(0, 0, 1).applyEuler(this.dish.rotation).dot(HOME), -1, 1)); }
  #listen(dt) {
    const a = this.angle, G = this.game, A = G.audio, s = (this.strength = Math.max(Math.exp(-((a / 0.05) ** 2)), 0.62 * Math.exp(-((a / 0.5) ** 2)))); if (this.lock) return; G.hud.timer(Math.max(0.02, s), Math.round(s * 100), s > 0.9 ? 'Hold it there' : s > 0.3 ? 'It\u2019s picking something up' : 'Nothing from there'); if ((this.beep -= dt) <= 0) { this.beep = 1.1 - s * 0.95; A.tone({ f: 420 + s * 620, t: 0.07 + s * 0.05, g: 0.018 + s * 0.03, wet: 0.7 }); if (s < 0.8) A.hiss?.({ f0: 1800, t: 0.2, g: 0.012 * (1 - s), q: 0.4 }); }
    this.steady = s > 0.88 ? (this.steady || 0) + dt : 0; if (this.steady > 0.9) this.#found();
  }
  /** For a moment nothing. And then four years of letters */
  #found() {
    const L = this.level, G = this.game, A = G.audio; this.lock = 1; this.done = true; const y = this.yaw, p = this.pitch; let t = 0; L.each((dt) => { t += dt; const k = smooth(0, 0.9, t); this.#set(y + wrapAngle(this.home.yaw - y) * k, p + (this.home.pitch - p) * k); return t < 0.9; }); G.hud.timer(null); A.thud(); A.whump(0.5); G.note('dish'); L.log.ended('space:dish');
    this.mail.start(3.4, () => { this.earn(20, 'Four years of letters', DISH); L.radio.say(['Noor', 'There\u2019s mail.'], ['Noor', 'There\u2019s so much mail. It won\u2019t stop coming.'], 0.8, ['Captain Okoro', 'This is the bridge. Whatever you\u2019re all doing, drop it and come to the commons.'], 1.6, ['Captain Okoro', 'Tern 2, they kept sending us every single letter, over and over, until somebody answered. Now somebody has.'], ['Captain Okoro', 'Thank you.']); });
    L.later(15, () => { if (this.holds) this.#leave(); });
  }
  /** The pencil circle from the round window. She remembers where it was */
  #circle() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = 'rgba(214,206,186,.85)'; x.lineCap = 'round'; for (const [r, o, l] of [[92, 0.2, 6.1], [97, 1.9, 5.2]]) { x.lineWidth = 3.2; x.beginPath(); for (let i = 0; i <= 80; i++) { const a = o + (i / 80) * l, s = r + Math.sin(a * 2 + o) * 4 + i * 0.05; x[i ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * s, 128 + Math.sin(a) * s * 0.96); } x.stroke(); } const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true })); m.scale.setScalar(300); m.renderOrder = -7; this.level.scene.add(m); m.userData.noWall = true; return m; }
  update(dt) {
    const c = this.game.camera, m = this.ring.material; this.ring.position.copy(c.position).addScaledVector(HOME, 3600); m.opacity = damp(m.opacity, this.free && !this.done ? (this.holds ? 0.95 : 0.55) : 0, 2, dt); this.ring.visible = m.opacity > 0.01; this.mail.update(dt);
  }
  markers() { return this.done ? [] : [{ pos: this.free ? DISH : this.joint, label: this.free ? 'The large dish' : 'Something bent behind the large dish' }]; }
}

/** Letters: small warm lights that come from the small sun and fall into the dish, a few at first, then more than one can count */
class Letters {
  constructor(level) {
    this.level = level; const n = (this.n = 900), g = new THREE.BufferGeometry(), a = new Float32Array(n * 4), R = dice(77); for (let i = 0; i < n; i++) { a[i * 4] = Math.pow(R(), 0.62); const r = Math.sqrt(R()) * 2.9, t = R() * 6.283; a[i * 4 + 1] = Math.cos(t) * r; a[i * 4 + 2] = Math.sin(t) * r; a[i * 4 + 3] = R(); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('one', new THREE.BufferAttribute(a, 4)); this.u = { uT: { value: 0 }, uPix: { value: 1 } };
    this.dots = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 one; uniform float uT, uPix; varying float vA, vK; void main(){ float t = uT - one.x*15., k = clamp(t/2.6, 0., 1.), z = mix(230., .6, 1. - pow(1. - k, 1.35)); vec3 p = vec3(one.yz*(1. + z*.05), z); p.xy += vec2(sin(t*2. + one.w*40.), cos(t*1.7 + one.w*23.))*.05*min(z, 12.); vec4 m = modelViewMatrix*vec4(p, 1.); vA = smoothstep(0., .15, k)*(1. - smoothstep(.965, 1., k)); vK = one.w; gl_PointSize = clamp(uPix*70./max(-m.z, 1.), 2.6*uPix/9., 11.*uPix/9.)*step(.001, vA); gl_Position = projectionMatrix*m; }`, fragmentShader: `varying float vA, vK; void main(){ vec2 q = abs(gl_PointCoord*2. - 1.); float d = max(q.x, q.y*1.45), s = smoothstep(1., .55, d); if (s*vA < .01) discard; gl_FragColor = vec4(mix(vec3(2.6, 1.9, 1.05), vec3(2.2, 2.1, 1.9), vK)*s*vA, 1.); }` })); this.dots.frustumCulled = false; this.dots.visible = false; this.dots.userData.noWall = true; level.hull.dish.add(this.dots); this.t = -1;
  }
  start(after, then) { this.t = -after; this.then = then; this.on = true; this.count = 0; this.next = 0; }
  update(dt) {
    if (!this.on) return; const G = this.level.game, A = G.audio, was = this.t, H = G.renderer.domElement.height || 900; this.t += dt; this.u.uT.value = this.t; this.u.uPix.value = H / 100; this.dots.visible = this.t > 0 && this.t < 19; if (was < 2.3 && this.t >= 2.3) { A.tone({ f: 880, t: 1.4, g: 0.09, wet: 1, type: 'triangle' }); G.hud.say('The mail', 'One letter', 1.6, { portrait: MAIL }); }
    if (this.t > 3.6 && this.t < 17.6 && (this.next -= dt) <= 0) { const n = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][(Math.random() * 10) | 0]; this.next = (0.42 - 0.35 * Math.sin(clamp((this.t - 3.6) / 14) * Math.PI)) * (0.6 + Math.random() * 0.8); A.tone({ f: 523 * 2 ** (n / 12), t: 0.5 + Math.random() * 0.5, g: 0.026 + 0.02 * Math.random(), wet: 1, type: 'triangle' }); }
    for (const [at, text] of [[4.4, 'Twelve letters'], [6.6, 'Four hundred and six letters'], [9.0, 'Eleven thousand three hundred and forty letters. The first one was written seven years ago, the last one four']]) if (was < at && this.t >= at) G.hud.say('The mail', text, at > 8 ? 5 : 1.9, { portrait: MAIL }); if (was < 14.4 && this.t >= 14.4) this.then?.(); if (this.t > 20) { this.on = false; this.dots.visible = false; }
  }
}

/** What Matti had with him: she pulls each of them in and puts it into the net on her back. The king goes home to the chessboard */
const THINGS = [
  { id: 'flask', part: 'flask', name: 'the flask', at: on(1.5, 17.5, -26), where: 'Between the tanks and the large plates, on the side of the planet', r: 0.17, label: 'Matti\u2019s flask. It\u2019s still full' },
  { id: 'pencil', part: 'pencil', name: 'the pencil', at: on(-1, 6, 41), where: 'Over the roof of the bridge, near the masts', r: 0.11, label: 'Matti\u2019s pencil. He always sharpened it with a knife' },
  { id: 'king', part: 'king', name: 'the white king', at: on(4.5, 25, 3.5), where: 'A little below the large dish, away from the hull', r: 0.09, label: 'The white king. He took it along so that nobody could finish the game without him' },
];
export class Lost extends Toy {
  constructor(level) {
    super(level, 'lost'); this.list = THINGS.map((t, i) => { const o = { ...t, in: this.game.noted('o_' + t.id) }; if (o.in) level.net.keep(level.make(t.part), i); else { const k = (o.k = level.adrift.add(level.make(t.part), { at: t.at.clone(), r: t.r, heavy: 0.4, how: 'take', wide: 2.5, name: t.name, long: 90 })); k.end = `Put ${t.name} into the net`; k.stow = () => this.#in(o, i); o.glow = new Glow(level.scene, GOLD, { r: 0.55, least: 0.012, k: 1 }); } return o; });
    level.log.add({ id: 'space:lost', title: 'What Matti had with him', from: 'Ines', act: 'lost', about: 'Matti took three things along: his flask, his pencil, and the white king from the chessboard. They\u2019re still out there.', begun: () => true, done: () => this.over, count: () => [this.n, 3], next: () => this.list.find((o) => !o.in)?.where || '', marks: () => this.list.filter((o) => !o.in).map((o) => ({ x: o.k.pos.x, y: o.k.pos.y, z: o.k.pos.z, near: 5, label: o.where })) });
  }
  get n() { return this.list.filter((o) => o.in).length; }
  get over() { return this.n > 2; }
  #in(o, i) { const L = this.level; L.beam.give(); L.net.put(o.k, i, () => { o.in = true; this.game.note('o_' + o.id); this.earn(5, o.label, L.flight.pos); L.log.moved('space:lost'); if (o.id === 'king') L.radio.say(0.6, ['Ines', 'I can see it from here. Don\u2019t let go of it.'], ['Ines', 'It\u2019s still Matti\u2019s move. But now somebody can make it for him.']); if (this.over) { this.earn(5, 'That was the last of Matti\u2019s things out here', L.flight.pos); L.log.ended('space:lost'); } }); }
  update(dt) { for (const o of this.list) if (!o.in) o.glow.at(o.k.pos, !o.k.held, dt); else if (o.glow?.m.visible) o.glow.at(o.k.pos, false, dt); }
  markers() { return this.list.filter((o) => !o.in).map((o) => ({ pos: o.k.pos, label: o.where })); }
}

/** The girl at the large round window. The lamp of the shuttle has a switch: twice */
export class AtTheWindow extends Toy {
  constructor(level) {
    super(level, 'lamp'); this.pos = on(0, 13.02, 18.4 + 1.56); this.made = this.game.noted('o_lamp'); const c = (this.c = document.createElement('canvas')); c.width = c.height = 256; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; const m = (this.pane = new THREE.Mesh(new THREE.CircleGeometry(1.09, 48), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: true }))); m.position.copy(this.pos); m.position.z += 0.02; m.userData.noWall = true; level.scene.add(m); this.wave = 0; this.light = 1; this.#draw(0);
    level.spots.push({ pos: this.pos, r: 1.4, near: 16, on: () => !this.blink, label: () => 'Switch the lamp off and on', act: () => this.#lamp() });
  }
  /** Somebody small, seen against the light of the commons */
  #draw(a) {
    const x = this.c.getContext('2d'), g = x.createRadialGradient(150, 96, 10, 128, 128, 150); g.addColorStop(0, '#ffdf9f'); g.addColorStop(0.5, '#e6a858'); g.addColorStop(1, '#8a5a2b'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(90,55,25,.35)'; x.fillRect(20, 60, 60, 120); x.fillRect(186, 70, 44, 110); x.fillStyle = 'rgba(255,240,200,.5)'; for (const [p, r] of [[60, 40], [110, 30], [196, 44]]) { x.beginPath(); x.ellipse(p, r, 20, 7, 0, 0, 7); x.fill(); }
    x.fillStyle = x.strokeStyle = '#1d120c'; x.beginPath(); x.ellipse(128, 150, 27, 31, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(128, 141, 31, 27, 0, 0, 7); x.fill(); for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 33, 160, 8, 19, s * -0.25, 0, 7); x.fill(); } x.beginPath(); x.moveTo(78, 256); x.quadraticCurveTo(82, 196, 118, 188); x.lineTo(138, 188); x.quadraticCurveTo(174, 196, 178, 256); x.fill(); x.lineCap = 'round'; x.lineWidth = 17; x.beginPath(); x.moveTo(168, 212); const h = 1 - Math.cos(Math.min(1, a) * Math.PI / 2), s = Math.sin(a * 9) * 0.22 * Math.min(1, a); const ex = 168 + 26, ey = 222 - 30 * h; x.lineTo(ex, ey); x.lineTo(ex + Math.sin(0.1 + s) * 46, ey - Math.cos(s) * 46 * (h * 2 - 1)); x.stroke(); if (h > 0.4) { x.beginPath(); x.ellipse(ex + Math.sin(0.1 + s) * 54, ey - Math.cos(s) * 54 * (h * 2 - 1), 11, 14, s, 0, 7); x.fill(); } this.tex.needsUpdate = true;
  }
  /** Off, on, off, on. And then the same comes back from the window */
  #lamp() {
    const L = this.level, T = L.tern, A = this.game.audio, on_ = (x) => { T.shine = x; A.tick(1); }; this.blink = true; [0, 0.35, 0.7, 1.05].forEach((t, i) => L.later(t + 0.02, () => on_(i % 2)));
    [2.3, 2.65, 3.0, 3.35].forEach((t, i) => L.later(t, () => { this.light = i % 2 ? 1 : 0.05; })); L.later(3.6, () => { this.waves = true; this.wave = 0; if (!this.made) { this.made = true; this.game.note('o_lamp'); this.earn(8, 'Juno\u2019s been standing there the whole time', this.pos); L.radio.say(0.5, ['Juno', 'You winked twice! That means \u201cI can see you.\u201d'], ['Juno', 'I just made that up. But let\u2019s keep it.']); } }); L.later(8, () => { this.waves = false; this.blink = false; });
  }
  update(dt) { const d = this.level.flight.pos.distanceTo(this.pos); this.pane.material.color.setScalar(0.95 * this.light); if (d > 45) return; const near = d < 20 && !this.made ? 0.35 : 0; this.wave = this.waves ? this.wave + dt : Math.max(near, Math.min(1, this.wave) - dt); if (Math.abs(this.wave - (this.drawn ?? -1)) > 0.03) { this.drawn = this.wave; this.#draw(this.wave); } }
  markers() { return [{ pos: this.pos, label: 'The large round window' }]; }
}

/** Ice to bat, tins somebody lost years ago, and a crate that can be opened with two arms */
export class Paws extends Toy {
  constructor(level) {
    super(level, 'paws'); const G = this.game, M = on(P.dock.side, P.hull.r + 24, P.dock.y + 2), R = dice(5); this.hits = 0; for (let i = 0; i < 14; i++) { const r = 0.25 + R() * 0.5; level.adrift.add(lump(r, i + 1), { at: M.clone().add(v.set((R() - 0.5) * 17, (R() - 0.5) * 11, (R() - 0.5) * 22)), r: r * 0.85, heavy: 0.5 + r * 2, name: 'the lump of ice', ice: true }); }
    [[-1.6, 19, 9], [2, 20, 24], [5.5, 18, 20]].forEach(([s, o, y], i) => { if (G.noted('o_tin' + i)) { level.net.keep(level.make('tin'), 3 + i); return; } const k = level.adrift.add(level.make('tin'), { at: on(s, o, y), r: 0.17, heavy: 0.5, how: 'take', wide: 4, name: 'the tin' }); k.end = 'Put the tin into the net'; k.stow = () => { level.beam.give(); level.net.put(k, 3 + i, () => { G.note('o_tin' + i); this.earn(2, ['Peaches, from the second year', 'It says \u201csoup.\u201d There\u2019s no date on it', 'Somebody spent a whole month looking for this one'][i], level.flight.pos); }); }; });
    if (!G.noted('o_crate')) { const k = (this.crate = level.adrift.add(level.make('crate'), { at: on(-2.2, 19, -9), r: 0.75, heavy: 3, how: 'take', wide: 5, name: 'the blue crate' })); k.end = 'Open the crate'; k.stow = () => this.#open(k); } this.balls = null;
  }
  hit(k) { if (!k.ice) return; this.hits++; if (this.hits < 11) this.earn(1, ['Bat', 'Away with it', 'And that one', 'It just keeps going', 'Nobody else gets to do this'][this.hits % 5], k.pos); if (this.hits === 1) this.game.hud.hint('Out here nothing stops by itself', 4); }
  /** Forty table tennis balls */
  #open(k) {
    const L = this.level, G = this.game; L.beam.let(true); this.balls = new Balls(L, k.pos, 40); k.vel.addScaledVector(w.copy(k.pos).sub(L.flight.pos).normalize(), 0.7); k.how = 'bat'; k.end = k.stow = null; k.name = 'the empty crate'; G.audio.thud(); G.audio.whump(0.5); G.note('o_crate'); this.earn(8, 'Forty table tennis balls', k.pos); L.radio.say(1.6, ['Noor', 'The blue crate. That\u2019s been on my list for six years.'], ['Noor', 'I\u2019d like to have them back. Take your time.']);
  }
  update(dt) { this.balls?.update(dt); }
  markers() { const L = this.level, out = [{ pos: on(P.dock.side, P.hull.r + 24, P.dock.y + 2), label: 'Lumps of ice in front of the hatch' }]; for (const k of L.adrift.list) if (k.name === 'the tin') out.push({ pos: k.pos, label: 'A tin' }); if (this.crate && this.crate.stow) out.push({ pos: this.crate.pos, label: 'A blue crate above the white tanks' }); return out; }
}

/** Light things, many of them. They fly away from paws, from the boat and from the hull, and never quite stop */
class Balls {
  constructor(level, at, n) { this.level = level; const g = new THREE.SphereGeometry(0.045, 20, 14), m = new THREE.MeshStandardMaterial({ color: 0xf1ead9, roughness: 0.42 }); this.m = new THREE.InstancedMesh(g, m, n); this.m.castShadow = true; this.m.frustumCulled = false; this.m.userData.noWall = true; level.scene.add(this.m); const c = new THREE.Color(); this.list = Array.from({ length: n }, (_, i) => { this.m.setColorAt(i, c.set(i % 5 ? 0xf1ead9 : 0xf0923a)); const d = new V().randomDirection(); return { p: at.clone().addScaledVector(d, 0.3 + Math.random() * 0.3), v: d.multiplyScalar(0.25 + Math.random() * 0.9) }; }); }
  update(dt) {
    const L = this.level, T = L.tern, M = (this.M ||= new THREE.Matrix4()), hands = T.arms.map((a) => T.world(a.at, (a.w ||= new V()))); L.tern.arms.forEach((a, i) => { a.hv ||= new V(); a.hw ||= hands[i].clone(); a.hv.copy(hands[i]).sub(a.hw).divideScalar(Math.max(dt, 1e-3)); a.hw.copy(hands[i]); }); let ticks = 0;
    this.list.forEach((b, i) => {
      b.p.addScaledVector(b.v, dt); b.v.multiplyScalar(Math.exp(-0.04 * dt)); T.arms.forEach((a, j) => { v.copy(b.p).sub(hands[j]); const d = v.length(); if (d < 0.24) { v.divideScalar(d || 1); b.p.copy(hands[j]).addScaledVector(v, 0.24); b.v.copy(a.hv).multiplyScalar(0.8).addScaledVector(v, 0.8); ticks++; } });
      for (const z of [1.2, -0.2, -1.4]) { v.set(0, 0, z).applyQuaternion(T.group.quaternion).add(L.flight.pos).sub(b.p).negate(); const d = v.length(); if (d < 1.22) { v.divideScalar(d); b.p.addScaledVector(v, 1.22 - d); const s = b.v.dot(v) - L.flight.vel.dot(v); if (s < 0) { b.v.addScaledVector(v, -1.8 * s); if (s < -0.3) ticks++; } } }
      const e = L.far(b.p, u) - 0.05; if (e < 0) { b.p.addScaledVector(u, -e); const s = b.v.dot(u); if (s < 0) b.v.addScaledVector(u, -1.85 * s); } M.makeTranslation(b.p.x, b.p.y, b.p.z); this.m.setMatrixAt(i, M);
    }); this.m.instanceMatrix.needsUpdate = true; if (ticks && (this.quiet = (this.quiet || 0) - dt) <= 0) { this.quiet = 0.07; L.game.audio.tone({ f: 900 + Math.random() * 500, f1: 700, t: 0.05, g: 0.05, type: 'triangle', wet: 0.4 }); } else this.quiet -= dt;
  }
}

/** The net on her back, where everything goes that she brings home */
export class Net {
  constructor(level) { this.level = level; this.way = []; }
  place(i, out = new V()) { return out.set(((i % 3) - 1) * 0.30, 1.30, -0.75 - Math.floor(i / 3) * 0.34); }
  keep(mesh, i) { mesh.traverse((c) => { c.userData.noWall = true; }); this.place(i, mesh.position); mesh.rotation.set(1.3, i * 1.7, 0.2); this.level.tern.outside.add(mesh); }
  /** Over her head and behind her, with both arms */
  put(k, i, then) { const L = this.level; L.adrift.list = L.adrift.list.filter((o) => o !== k); k.gone = true; const from = L.tern.local(k.pos, new V()); L.tern.group.attach(k.mesh); this.way.push({ k, i, then, from, t: 0, rot: k.mesh.quaternion.clone() }); }
  update(dt) {
    const T = this.level.tern; for (const o of this.way) { o.t += dt; const s = smooth(0, 1.15, o.t), m = o.k.mesh; this.place(o.i, v); m.position.lerpVectors(o.from, v, s); m.position.y += Math.sin(s * Math.PI) * 0.95; m.position.z += Math.sin(s * Math.PI) * 0.5; m.quaternion.copy(o.rot).slerp(q.setFromEuler(E.set(1.3, o.i * 1.7, 0.2)), s); if (o.t < 0.75) for (const a of T.arms) { a.to.copy(m.position); a.to.x += a.side * 0.2; a.aim.set(-a.side * 0.6, 0.5, 0.2).normalize(); a.open = o.t > 0.6 ? 0.8 : 0.15; a.quick = 12; a.busy = 0.1; } if (o.t >= 1.15) { o.done = true; T.outside.attach(m); this.level.game.audio.thud(); o.then(); } } if (this.way.some((o) => o.done)) this.way = this.way.filter((o) => !o.done);
  }
}

/** Back through the hatch */
export class Dock extends Toy {
  constructor(level) { super(level, 'dock'); this.pos = on(P.dock.side, P.hull.r + 1.2, P.dock.y); level.spots.push({ pos: this.pos, r: 1.3, near: 11, on: () => !this.t && level.time > 3, label: () => 'Fly back into the ship', act: () => this.#in() }); }
  #in() { const L = this.level, F = L.flight, out = on(P.dock.side, P.hull.r + 6, P.dock.y), at = on(P.dock.side, P.hull.r + 3.1, P.dock.y), a = { p: F.pos.clone(), y: F.yaw, i: F.pitch }, yaw = Math.atan2(at.x, at.z); L.beam.let(true); this.t = 0.001; this.game.audio.tick(1); F.held = (dt) => { this.t += dt; const t = this.t, k = smooth(0, 2.4, t), j = smooth(2.2, 4.6, t); F.vel.set(0, 0, 0); F.push.set(0, 0, 0); F.pos.lerpVectors(a.p, out, k).lerp(at, j); F.yaw = F.toYaw = a.y + wrapAngle(yaw - a.y) * k; F.pitch = F.toPitch = a.i * (1 - k); if (t > 3.6 && !this.dark) { this.dark = true; this.game.hud.fade(true, '#000'); this.game.audio.whump(0.7); } if (t > 4.9 && !this.gone) { this.gone = true; try { sessionStorage.setItem('catexplorer.by', 'space'); } catch { /* then she begins at the portal */ } this.game.go('ship'); } }; }
}
