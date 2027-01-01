import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { HUT } from './hut.js';

// Shadows on the wall of the hut. When the orb (entities/orb.js) goes around her in there, Urs borrows its light and makes animals with his hands: a hare, a bird and a fox. She can go after them, and they get away along the wall.
// The hands are his own (`hare`, `bird` and `fox` in entities/hermit.js). The shadows are drawn, because hands that look right do not always throw the right shadow. Both move together.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), KINDS = ['hare', 'bird', 'fox'];
/** The free part of the wall under the painting and over the bench, in the room of the hut: the middle of it, half its width and half its height, in meters. Along the wall u goes to the right for somebody who looks at it, which is toward the stove */
const WALL = { x: -HUT.ix + 0.035, y: 1.12, z: 0.02, w: 0.86, h: 0.5 }, PX = 220;
/** How long he shows one of them if she only looks on, how often she has to have hit it before the next one comes, and how long until he does it all again */
const LONG = 16, HITS = 3, REST = 45;
const L = (t, gloss = {}) => ({ t, gloss });
const SAY = { first: L('Lueg, you bring your own lamp. Come, I show you something on the wall.', { Lueg: 'look (Swiss German)' }), last: L('That is all I can do, a hare, a bird and a fox.'), again: [L('Again? Good, then look at the wall.'), L('My hands are rested, so look there.')] };

/** One animal, drawn in meters around its own middle, looking to the right. White is shadow */
const DRAW = {
  line(c, w, ...p) { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); },
  oval(c, x, y, a, b, r = 0) { c.beginPath(); c.ellipse(x, y, a, b, r, 0, PI * 2); c.fill(); },
  hole(c, x, y, a, b, r) { c.fillStyle = '#000'; DRAW.oval(c, x, y, a, b, r); c.fillStyle = '#fff'; },
  /** A sleeve and a wrist, from below. x, y: where the hand begins */
  arm(c, x, y, dx, wide = 0.1) { c.beginPath(); c.moveTo(x - wide * 0.42, y); c.lineTo(x + dx - wide * 0.8, y - 1); c.lineTo(x + dx + wide * 0.9, y - 1); c.lineTo(x + wide * 0.42, y); c.closePath(); c.fill(); DRAW.line(c, 0.035, x + dx * 0.12 - wide * 0.52, y - 0.12, x + dx * 0.12 + wide * 0.52, y - 0.12 - dx * 0.06); },
  hare(c, s) {
    const e = s.ears, t = s.t, n = 0.012 * Math.sin(t * 9) * s.calm; DRAW.arm(c, -0.05, -0.05, -0.12, 0.13); DRAW.oval(c, -0.015, 0, 0.092, 0.08, 0.3); DRAW.oval(c, 0.052, -0.02, 0.058, 0.05, -0.3); // two fingers are its ears
    for (const [x, a, l] of [[-0.055, 0.32, 1], [0.0, 0.04, 1.06]]) { const w = a + e * 0.9 + 0.06 * Math.sin(t * 2.1 + x * 40), b = w + 0.12 + e * 0.5, x1 = x - Math.sin(w) * 0.11 * l, y1 = 0.055 + Math.cos(w) * 0.11 * l; DRAW.line(c, 0.046, x, 0.04, x1, y1, x1 - Math.sin(b) * 0.1 * l, y1 + Math.cos(b) * 0.1 * l); }
    DRAW.line(c, 0.03, 0.0, -0.075, 0.05, -0.098 + n, 0.074, -0.128 + n); DRAW.hole(c, 0.034, 0.016, 0.012, 0.012);
  },
  bird(c, s) {
    const f = s.flap; for (const d of [-1, 1]) { DRAW.arm(c, d * 0.055, 0.015, d * 0.2, 0.1); c.save(); c.translate(d * 0.02, -0.01); c.scale(d, 1); c.rotate(f); DRAW.oval(c, 0.09, 0.02, 0.085, 0.052, 0.2); for (let i = 0; i < 4; i++) { const a = 0.42 - i * 0.21, r = [0.235, 0.262, 0.25, 0.21][i]; DRAW.line(c, 0.034 - i * 0.002, 0.12, 0.035 - i * 0.014, 0.12 + Math.cos(a) * r * 0.5, 0.03 - i * 0.012 + Math.sin(a) * r * 0.5, 0.12 + Math.cos(a - f * 0.35) * r * 0.92, 0.02 - i * 0.012 + Math.sin(a - f * 0.35) * r * 0.92); } c.restore(); }
    DRAW.line(c, 0.045, -0.02, -0.01, 0.0, 0.06); DRAW.oval(c, 0.008, 0.083, 0.032, 0.027, 0.2); DRAW.line(c, 0.013, 0.03, 0.085, 0.055, 0.078);
  },
  fox(c, s) {
    const j = s.jaw; DRAW.arm(c, -0.12, -0.03, -0.2, 0.13); DRAW.oval(c, -0.05, 0.005, 0.115, 0.075, 0.08); c.beginPath(); c.moveTo(-0.02, 0.078); c.quadraticCurveTo(0.09, 0.062, 0.228, 0.018 + j * 0.03); c.quadraticCurveTo(0.246, 0.004 + j * 0.03, 0.225, -0.006 + j * 0.028); c.lineTo(0.03, -0.022); c.closePath(); c.fill();
    c.save(); c.translate(0.02, -0.03); c.rotate(-0.06 - j * 0.5); DRAW.line(c, 0.034, -0.03, 0.0, 0.08, -0.002, 0.168, 0.01); c.restore(); // the little finger is its lower jaw
    for (const [x, y, k] of [[-0.075, 0.052, 1], [-0.022, 0.066, 0.92]]) { c.beginPath(); c.moveTo(x - 0.032, y); c.quadraticCurveTo(x - 0.03 - s.ears * 0.03, y + 0.07 * k, x - 0.006 - s.ears * 0.05, y + (0.115 - s.ears * 0.04) * k); c.quadraticCurveTo(x + 0.028, y + 0.05 * k, x + 0.034, y - 0.01); c.closePath(); c.fill(); }
    DRAW.hole(c, 0.03, 0.032, 0.014, 0.008, -0.2);
  },
};

export default class Shadows extends Toy {
  constructor(level) {
    super(level, 'shadows'); const h = level.hut, S = h.seat, c = Math.cos(S.yaw), s = Math.sin(S.yaw), k = 1.24; this.on = false; this.k = 0; this.wait = 0; this.near = 0; this.eye = new V(); this.lead = new V(); this.at = new V();
    /** From him to the room: x to his left, z in front of him, as in entities/hermit.js */
    this.lamp = new V(S.pos.x + (c * LIGHT[0] + s * LIGHT[2]) * k, S.pos.y + LIGHT[1] * k, S.pos.z + (-s * LIGHT[0] + c * LIGHT[2]) * k);
    const cv = (this.cv = document.createElement('canvas')); cv.width = Math.round(WALL.w * 2 * PX); cv.height = Math.round(WALL.h * 2 * PX); this.g = cv.getContext('2d'); this.map = new THREE.CanvasTexture(cv); this.map.generateMipmaps = false; this.map.minFilter = THREE.LinearFilter;
    // It makes the wall lighter where the light falls and darker where his hands are, whatever the wall looks like
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WALL.w * 2 + 0.7, WALL.h * 2 + 0.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uMap: { value: this.map }, uK: { value: 0 }, uS: { value: 0 }, uIn: { value: new THREE.Vector2((WALL.w * 2 + 0.7) / (WALL.w * 2), (WALL.h * 2 + 0.5) / (WALL.h * 2)) } },
      vertexShader: 'varying vec2 vP; void main(){ vP = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: /* glsl */`varying vec2 vP; uniform sampler2D uMap; uniform vec2 uIn; uniform float uK, uS;
        void main(){ vec2 q = vP*uIn, c = q*.5 + .5; float s = texture2D(uMap, c).r*2., n = 2.; for (int i = 0; i < 12; i++) { float a = float(i)*2.39996, r = sqrt((float(i) + .5)/12.); s += texture2D(uMap, c + vec2(cos(a)*.0105, sin(a)*.018)*r).r; n += 1.; } s = s/n*uS;
          float d = length(vP*vec2(1., .96)), pool = 1. - smoothstep(.45, 1., d); vec3 f = mix(vec3(1.), vec3(1.8, 1.58, 1.22), pool*uK); f = mix(f, f*vec3(.2, .19, .24), s*pool*uK*.92); float a = min(1., min(f.r, min(f.g, f.b))); gl_FragColor = vec4(f - a, a); }` }));
    this.mesh.position.copy(h.world(WALL.x, WALL.y, WALL.z)); this.mesh.rotation.y = h.yaw + PI / 2; this.mesh.renderOrder = 3; this.mesh.visible = false; this.mesh.userData.noWall = true; level.scene.add(this.mesh); this.pose = { t: 0, ears: 0, calm: 1, flap: 0, jaw: 0 };
  }
  get urs() { return this.level.urs; }
  /** A place on the wall, in the room */
  #spot(u, v, out) { return out.copy(this.level.hut.world(WALL.x, WALL.y + v, WALL.z - u)); }
  /** Does he have time for it? Not in the middle of his story, and not when she sits where he needs his hands */
  get #free() {
    const U = this.urs, p = this.cat, O = this.game.orb, P = this.game.past, L = this.level; return O?.on && O.k >= 1 && !O.now && U.home && U.here && U.part > 1 && U.done && U.trust >= 3 && !U.play && !U.queue.length && U.talk < -1.2 && !U.giving && !U.guest && !(U.after > 0) && L.weather.phase !== 'warning' && !L.visits?.now && this.game.state === 'play' && !this.game.hud.open
      && (!p.host || p.host === L.warmth) && p.speed < 3 && Math.hypot(p.pos.x - U.pos.x, p.pos.z - U.pos.z) < 4.2 && !(L.portal.isOpen && P.has('promise') && !P.has('bye'));
  }

  update(dt) {
    this.wait -= dt; if (this.on) this.#run(dt); else { this.near = this.wait <= 0 && this.#free ? this.near + dt : 0; if (this.near > 1.6) this.#begin(); }
    const k = this.on && this.lit ? 1 : 0; this.k = damp(this.k, k, 3.5, dt); if (!this.on && this.k < 0.01) { this.mesh.visible = false; return; } this.mesh.visible = true; const M = this.mesh.material.uniforms; M.uK.value = this.k; M.uS.value = this.show || 0; this.#draw();
  }
  #begin() {
    const U = this.urs, G = this.game, O = G.orb; this.on = true; this.near = 0; this.t = 0; this.i = 0; this.hits = this.sum = 0; this.lit = false; this.show = 0; this.kind = KINDS[0]; this.u = 0.1; this.v = 0; this.want = 0.1; this.dir = 1; this.turn = 1; this.hop = 0; this.fright = 0; this.said = false; this.phase = 'say'; const n = G.said.count('sp_shadows'); G.said.add('sp_shadows');
    this.guest = { eye: this.eye, hand: null, mood: 'tell' }; U.guest = this.guest; this.eye.copy(this.cat.pos).y += 0.4; U.speak(n ? SAY.again[n % SAY.again.length] : SAY.first);
    // The orb goes over to him. If she puts it out, it is over
    this.hold = { who: 'urs', ok: () => true, end: () => { this.hold = null; } }; O.now = this.hold; O.lead = this.lead.copy(O.pos); O.rate = 6;
  }
  /** Over. If she only walked off, nothing is lost: he does it again */
  #stop(good) {
    const U = this.urs, O = this.game.orb; this.on = false; this.lit = false; this.show = 0; if (this.cat.gaze === this.at) this.cat.gaze = null; this.wait = good ? REST : 12; if (U.guest === this.guest) U.guest = null; U.gap = Math.max(U.gap, 5); if (this.hold && O.now === this.hold) O.stop(); this.hold = null;
  }
  #run(dt) {
    const U = this.urs, G = this.game, p = this.cat, O = G.orb, A = G.audio; this.t += dt; if (!this.hold || !O?.on || !U.home || U.guest !== this.guest || U.on || U.play) { this.#stop(false); return; } U.gap = Math.max(U.gap, 4);
    this.lead.lerp(this.lamp, 1 - Math.exp(-3 * dt)); O.rate = lerp(6, 40, smooth(0.4, 2, this.t)); const P = this.pose; P.t += dt; const D = this.guest;
    if (this.phase === 'say') { D.mood = this.t > 1.6 ? 'hare' : 'tell'; this.#look(dt, this.t < 1.4); if (this.t > 2.1) this.lit = true; if (this.t > 2.8 && (U.talk < 0.3 || this.t > 7)) this.#next(0); return; }
    if (this.phase === 'end') { this.show = damp(this.show, 0, 5, dt); D.mood = 'tell'; this.#look(dt, true); if (this.t > 0.7) this.lit = false; if (this.t > 0.9 && !this.said) { this.said = true; U.speak(SAY.last); } if (this.t > 1.4 && U.talk <= 0) this.#stop(true); return; }
    if (this.phase === 'change') { this.show = damp(this.show, 0, 9, dt); if (this.t > 0.35) D.mood = KINDS[this.i] || 'tell'; this.#look(dt, false); if (this.t > 1.15) this.#next(this.i); return; }
    // It is there, and it does what it does. It keeps an eye on her
    this.show = damp(this.show, 1, 6, dt); D.mood = this.kind; this.#look(dt, this.t % 7 > 5.6); this.fright = Math.max(0, this.fright - dt); const scared = this.fright > 0 ? 1 : 0; P.ears = damp(P.ears, scared, 9, dt); P.calm = 1 - P.ears;
    if (!scared && (this.idle -= dt) < 0) { this.idle = 1.6 + Math.random() * 2; this.want = clamp(this.u + (Math.random() - 0.5) * 0.7, -0.5, 0.5); } const go = this.want - this.u, v = scared ? 1.9 : this.kind === 'bird' ? 0.4 : 0.24, step = clamp(go, -v * dt, v * dt); this.u += step; const moving = Math.abs(go) > 0.02; if (moving) this.dir = Math.sign(go); this.turn = damp(this.turn, this.dir, 10, dt);
    this.hop += dt * (scared ? 15 : 8) * (moving ? 1 : 0); if (!moving) this.hop = 0; let y = 0;
    if (this.kind === 'hare') y = -0.13 + Math.abs(Math.sin(this.hop * 0.5)) * (scared ? 0.12 : 0.05); else if (this.kind === 'bird') { this.beat = (this.beat || 0) + dt * (scared ? 21 : moving ? 11 : 6.5); P.flap = 0.12 + Math.sin(this.beat) * (scared ? 0.6 : 0.42); y = 0.05 + 0.1 * Math.sin(P.t * 0.9) - Math.sin(this.beat - 0.6) * 0.018 + (scared ? 0.12 : 0); }
    else { y = -0.1 + (moving ? 0.02 * Math.abs(Math.sin(this.hop * 0.6)) : 0); const c = P.t % 4.2; P.jaw = damp(P.jaw, scared ? 0.9 : c > 3.3 && c < 3.9 ? 0.55 : 0.06, 14, dt); } this.v = damp(this.v, y, this.kind === 'bird' ? 5 : 18, dt); this.#spot(this.u, this.v, this.at); p.gaze ||= this.at;
    // A leap that comes down at the wall counts as well
    if (p.lunging && !this.leapt && this.#off(p) < 0.62) { this.leapt = true; this.#hit(p); } if (!p.lunging) this.leapt = false;
    if ((this.hits >= HITS && !this.fright) || this.t > LONG) { this.phase = 'change'; this.t = 0; this.i++; if (p.gaze === this.at) p.gaze = null; if (this.i >= KINDS.length) {  this.phase = 'end'; if (this.sum > 2 && !G.noted('sp_shadows')) { G.note('sp_shadows'); G.treat(4, 'Not caught', this.at); } } else A.rustle(0.05); }
  }
  /** How far she is from the shadow, along the wall and out from it */
  #off(p) { this.#spot(this.u, 0, tmp); return Math.hypot(p.pos.x - tmp.x, p.pos.z - tmp.z); }
  #next(i) { this.i = i; this.kind = KINDS[i]; this.phase = 'on'; this.t = 0; this.hits = 0; this.idle = 1.2; this.want = this.u; this.v = -0.12; Object.assign(this.pose, { ears: 0, calm: 1, jaw: 0 }); }
  /** He looks at the wall, and now and then at her */
  #look(dt, her) { const p = this.cat; if (her) tmp.copy(p.pos).y += 0.4; else this.#spot(this.u, this.v, tmp); this.eye.lerp(tmp, 1 - Math.exp(-6 * dt)); }
  #hit(p) {
    const G = this.game; if (this.fright > 0 || this.phase !== 'on') return; this.hits++; this.sum++; this.fright = 0.75; const away = this.u > 0.28 ? -1 : this.u < -0.28 ? 1 : Math.random() < 0.5 ? -1 : 1; this.want = clamp(this.u + away * (0.5 + Math.random() * 0.25), -0.56, 0.56); this.level.later(0.12, () => { G.audio.thud(); G.audio.scratch(); });
  }
  target(p) { if (!this.on || this.phase === 'say' || this.phase === 'end' || p.host) return null; const d = this.#off(p); return d > 1.9 ? null : { pos: this.at, label: `Catch the ${this.kind}`, range: 1.9, weight: -0.6, act: () => { p.yaw = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z); if (d > 0.72) p.lunge(this.at); else p.swat(); this.leapt = true; this.#hit(p); } }; } // also while it is running away, or a quick second click would put her to bed on the bench

  #draw() {
    const g = this.g, { width: W, height: H } = this.cv, k = this.kind; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); if (!k || !(this.show > 0.01)) { this.map.needsUpdate = true; return; } g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
    const size = 1.62, t = Math.abs(this.turn) < 0.12 ? 0.12 * (Math.sign(this.turn) || 1) : this.turn; g.setTransform(PX * size * (k === 'bird' ? 1 : t), 0, 0, -PX * size, W / 2 + this.u * PX, H / 2 - this.v * PX); g.rotate(k === 'bird' ? 0 : 0.05 * Math.sin(this.pose.t * 1.3)); DRAW[k](g, this.pose); this.map.needsUpdate = true;
  }
}
/** Where the light has to be for that, from him: just in front of his chest, with his hands between it and the wall */
const LIGHT = [-0.22, 0.99, 0.29];
