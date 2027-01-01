import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import PLAN from './engines.json';
import { DECK, P, where } from './plan.js';
import { place } from './furnish.js';
import { onRing, spot } from './below.js';
import { Later } from './later.js';
import { medal } from './cameos.js';
import { CARD as PARTS, Parts } from './parts.js';
import { CARD as TOMEK, Tomek } from './tomek.js';
import FACE from './people/tomek_face.avif?url';

// Deck 1, the engine room. It opens when Matti is home: the captain says over the loudspeaker that the cat may go wherever she likes from now on, and the man at the lever asks her down.
// A thick ring runs along the hull. It drives the ship, and it is a magnet. The lever in front of it lets the engines rest and brings them back. What stands where is in engines.json, the room itself comes from tools/ship/engines.py.

const V = THREE.Vector3, PI = Math.PI, RAD = PI / 180, K = DECK.engines, Y = K.y, R = PLAN.ring, L0 = PLAN.lever, v = new V();
const free = (game) => game.noted('hom_done');
const all = () => [{ id: 'lever', name: 'The lever for the engines', hint: 'In the engine room, on the long stand in front of the ring', cap: 9, got: 0 }, TOMEK(), PARTS(), { id: 'pane', name: 'The little window in the ring', hint: 'In the engine room. There\u2019s a step in front of it', cap: 3, got: 0 }, { id: 'steam', name: 'The little steam engine', hint: 'In the engine room, on the workbench under the tools', cap: 3, got: 0 }];
export const cards = (game) => (free(game) ? all() : []);
const SAY = { captain: ['This is the captain. From now on the cat can go wherever she likes on board. I\u2019ve unlocked the engine room for her.'], tomek: ['This is the engine room. I\u2019m the only one who hasn\u2019t met her yet, so please send her down. The lift goes all the way.'] };

/** What stops her */
export function beds(add) {
  const put = (id, list) => { for (const [x, z, hx, hz, y0, y1, tag = id] of list) { const k = spot(id, x, 0, z); const b = add({ x: k.at.x, z: k.at.z, hx, hz, yaw: k.yaw, bottom: Y + y0, top: Y + y1, tag }); if (tag === 'soft') b.foot = 'soft'; } };
  for (const o of PLAN.things) { const [w, h, d] = o.size; if (o.k === 'boiler') put(o.id, [[0, 0, 0.46, 0.19, 0, h], [0, 0, 0.19, 0.46, 0, h], [0, 0, 0.34, 0.34, 0, h]]); else if (o.k === 'stand') put(o.id, [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 - 0.05, w / 2, 0.06, h, h + 0.40, 'nocam']]); else if (o.k === 'workbench') put(o.id, [[0, 0, w / 2, d / 2, 0, h], [0, d / 2 + 0.04, w / 2, 0.05, h, h + 1.2], [-0.34, 0.23, 0.6, 0.09, h + 0.21, h + 0.33, 'nocam']]); else if (o.k === 'bundle') put(o.id, [[0, 0, w / 2, d / 2, 0, h, 'soft']]); else if (o.k === 'easy') put(o.id, [[0, -0.06, w / 2, d / 2 - 0.06, 0, 0.42, 'soft'], [0, d / 2 - 0.12, w / 2, 0.12, 0.42, h, 'soft'], ...[-1, 1].map((s) => [s * (w / 2 - 0.08), -0.04, 0.08, d / 2 - 0.10, 0.42, 0.60, 'soft'])]); else put(o.id, [[0, 0, w / 2, d / 2, 0, h, o.k === 'step' ? 'nocam' : o.id]]); }
  const n = Math.round(R.half / R.step); for (let i = -n; i <= n; i++) { const a = i * R.step * RAD, s = Math.sin(a), c = Math.cos(a); for (const [d0, y0, y1] of [[9.74, 0.92, 1.92], [9.96, 0.50, 2.32], [10.28, 0, 2.60]]) { const d = (d0 + P.hull) / 2; add({ x: s * d, z: c * d, hx: P.hull * Math.tan((R.step / 2) * RAD) + 0.02, hz: (P.hull - d0) / 2, yaw: a, bottom: Y + y0, top: Y + y1, tag: 'ring' }); } }
}

// ---- The ring while it runs: light in the gaps beside its coils, and behind the little window
const FLOW = { uRun: { value: 1 }, uTime: shared.uTime };
const GAPS = { vs: 'attribute vec2 way; varying vec2 vW; void main(){ vW = way; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fs: 'uniform float uRun, uTime; varying vec2 vW; void main(){ float w = .5 + .5*sin(vW.x*1.9 - uTime*5.), e = 1. - vW.y*vW.y; gl_FragColor = vec4(mix(vec3(.10, .30, .95), vec3(.55, .80, 1.35), w)*e*uRun*(.55 + .65*w), 1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' };
const PANE = { vs: 'varying vec2 vP; varying vec3 vE; void main(){ vP = position.xy; vec3 c = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz; vE = position - c; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fs: `uniform float uRun, uTime; varying vec2 vP; varying vec3 vE;
  float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
  void main(){ vec3 e = vE/max(.05, abs(vE.z)), col = vec3(0.); float edge = smoothstep(${R.pane.toFixed(3)}, ${(R.pane * 0.86).toFixed(3)}, length(vP));
    for (int i = 0; i < 6; i++) { float k = float(i), z = .10 + k*.15; vec2 p = vP + e.xy*z; float y = p.y*(1.6 + k*.12), s = uTime*(5.5 - k*.5); float a = n(vec2(p.x*2.2 + s, y*9. + k*7.)), b = n(vec2(p.x*5. + s*1.6, y*17. - k*3.)), c = exp(-y*y*(7. + k*2.)); float t = pow(a*.65 + b*.35, 3.)*c; col += mix(vec3(.16, .34, 1.25), vec3(1.15, .75, .42), smoothstep(.35, .0, abs(y)))*t*(2.3 - k*.22); }
    vec3 cold = vec3(.020, .010, .006)*(1. - smoothstep(.0, .3, abs(vP.y))); gl_FragColor = vec4((col*uRun*1.35 + cold)*edge, 1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` };
function ringLight(group) {
  const p = [], w = [], I = [], n = Math.round((2 * R.half) / R.step), S = 34, wide = 0.042; for (let i = 0; i <= n; i++) for (const o of [-0.19, 0.19]) { const t0 = i * R.step - R.half + o / R.d / RAD, b = p.length / 3; for (let j = 0; j <= S; j++) { const f = 52 + (274 * j) / S; for (const s of [-1, 1]) { const q = onRing(t0 + (s * wide) / R.d / RAD, f, -0.036); p.push(q.x, q.y, q.z); w.push(f * RAD + i * 0.7, s); } if (j < S) { const k = b + j * 2; I.push(k, k + 1, k + 3, k, k + 3, k + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('way', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GAPS.vs, fragmentShader: GAPS.fs, uniforms: FLOW, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); m.userData.noWall = true; m.name = 'light in the ring'; group.add(m);
  const o = new THREE.Mesh(new THREE.CircleGeometry(R.pane, 40), new THREE.ShaderMaterial({ vertexShader: PANE.vs, fragmentShader: PANE.fs, uniforms: FLOW })); o.position.copy(onRing(0, 184, 0.056)); o.lookAt(onRing(0, 184, -2)); o.rotateY(PI); o.userData.noWall = true; o.name = 'window in the ring'; group.add(o); return o;
}

/** Stop and go */
class Lever extends Toy {
  constructor(level, knob) { super(level, 'lever'); this.knob = knob; this.a = L0.run; const q = place(L0.on, 'engines', L0.y); this.at = new V(q.x, q.y, q.z); this.yaw = q.yaw; this.rest = 0; this.#sets(); }
  join(group) { const m = (this.m = this.level.picture.piece('lever', 'engines')); m.matrixAutoUpdate = true; m.position.copy(this.at); group.add(m); this.#sets(); }
  #sets() { const s = Math.sin(this.a) * 0.375; this.knob.set(this.at.x + Math.sin(this.yaw) * s, this.at.y + Math.cos(this.a) * 0.375, this.at.z + Math.cos(this.yaw) * s); this.m?.rotation.set(this.a, this.yaw, 0, 'YXZ'); }
  target(p) {
    const D = this.level.drift, fly = p.host === D.paddler, go = D.phase === 'drift'; if ((p.host && !fly) || this.rest > 0 || !this.game.noted('met_tomek') || this.level.asking || this.level.parting || !(go || (D.phase === 'way' && D.t > 5)) || (go && D.left < 7)) return null; const d = fly ? D.paddler.c.distanceTo(this.knob) : Math.hypot(p.pos.x - this.knob.x, p.pos.z - this.knob.z); if (d > (fly ? 1.3 : 1.25) || Math.abs(p.pos.y - this.at.y + 0.4) > 1.3) return null;
    return { pos: this.knob, label: go ? 'Push the lever forward' : 'Lean on the lever', range: 1.7, weight: -1.6, act: () => { p.swat(); this.rest = 2; this.level.later(0.14, () => this.#moves(go)); } };
  }
  #moves(go) { const D = this.level.drift, A = this.game.audio; if (go ? D.phase !== 'drift' : D.phase !== 'way') return; if (go) D.ends(); else D.ring(); this.hers = true; A.tone({ f: 150, f1: 95, t: 0.14, g: 0.16, type: 'triangle' }); A.tone({ f: 820, t: 0.10, g: 0.035, wet: 1, a: 0.002 }); const a = this.activity; if (a.got < a.cap) this.earn(3, go ? 'Engines on' : 'Engines off', this.knob.clone().setY(this.knob.y + 0.25)); const s = this.level.engines.tomek.soul; s.gaze = 2; }
  update(dt) { this.rest -= dt; const D = this.level.drift, k = D.phase === 'warn' || (D.phase === 'drift' && D.left > 5.6) ? L0.rest : L0.run; this.a = damp(this.a, k, 5, dt); this.#sets(); }
  markers() { const a = this.activity; return a && a.got < a.cap && this.game.noted('met_tomek') ? [this.level.lead(this.knob.clone(), 'The lever for the engines')] : []; }
}

/** She stands on the step with her nose at the glass, as long as she likes */
class Pane extends Toy {
  constructor(level) { super(level, 'pane'); this.exit = 'Step back'; const at = onRing(0, 184, 0.1); this.eye = at; const q = place([0, 9.36, 0], 'engines', 0.42); this.on = new V(q.x, q.y, q.z); this.view = { yaw: PI - 0.55, pitch: 0.10, dist: 1.25, dip: 0.2, fov: 44, look: at.clone().add(new V(0.02, -0.14, -0.05)) }; this.rest = 0; }
  target(p) { const D = this.level.drift; if (p.host || this.rest > 0 || D.floating || Math.hypot(p.pos.x - this.on.x, p.pos.z - this.on.z) > 1.0 || Math.abs(p.pos.y - this.on.y) > 0.75) return null; return { pos: this.eye, label: 'Look through the little window', range: 1.7, weight: -0.1, act: () => { this.from = p.pos.clone(); this.t = 0; this.free = false; p.attach(this); } }; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.4, t); p.pos.lerpVectors(this.from, this.on, u); if (this.from.y < this.on.y - 0.1) p.pos.y += Math.sin(u * PI) * 0.16; p.yaw = dampAngle(p.yaw, 0, 9, dt); p.pose = t < 0.4 ? 'rise' : 'stand'; (p.gaze ||= new V()).copy(this.eye); if (t > 1.6 && !this.game.noted('eng_pane')) { this.game.note('eng_pane'); this.earn(3, 'The inside of the ring', this.eye.clone().setY(this.eye.y + 0.35)); }
    if (mv.mag < 0.2) this.free = true; if (this.level.drift.phase === 'warn' && this.level.drift.left < 0.6) return false; return !(t > 0.5 && (input.hit('jump') || input.hit('act') || (this.free && mv.mag > 0.4)));
  }
  released(p) { p.gaze = null; this.rest = 0.8; } update(dt) { this.rest -= dt; }
  markers() { return this.game.noted('eng_pane') ? [] : [this.level.lead(this.eye.clone(), 'The little window in the ring')]; }
}

/** The steam engine on the workbench. One push, and it runs for a while and whistles */
class Steam extends Toy {
  constructor(level) { super(level, 'steam'); const k = spot('bench', 0.42, 0.902, -0.06); this.base = k.at; this.yaw = k.yaw; this.pos = k.at.clone(); this.pos.y += 0.13; this.v = 0; this.rest = 0; }
  join(group) { const g = new THREE.Group(), a = this.level.picture.piece('steam', 'engines'), w = (this.w = this.level.picture.piece('steamwheel', 'engines')); a.matrixAutoUpdate = w.matrixAutoUpdate = true; w.position.set(0.15, 0.105, -0.06); g.add(a, w); g.position.copy(this.base); g.rotation.y = this.yaw; g.scale.setScalar(1.25); group.add(g); }
  target(p) { const D = this.level.drift, fly = p.host === D.paddler; if ((p.host && !fly) || this.rest > 0) return null; const d = fly ? D.paddler.c.distanceTo(this.pos) : Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z); if (d > 1.1 || (!fly && Math.abs(p.pos.y + 0.13 - this.pos.y) > 0.5)) return null; return { pos: this.pos, label: 'Push the little wheel', range: 1.4, weight: -0.3, act: () => { p.swat(); this.rest = 5; this.level.later(0.13, () => this.#runs()); } }; }
  #runs() {
    const G = this.game, A = G.audio; this.v = 26; if (!G.noted('eng_steam')) { G.note('eng_steam'); this.earn(3, 'It still works', this.pos.clone().setY(this.pos.y + 0.3)); } this.level.later(0.45, () => { A.from(this.pos, () => { for (const [f, g] of [[1480, 0.07], [1865, 0.045], [2230, 0.02]]) A.tone({ f: f * 0.93, f1: f, t: 0.85, g, wet: 1, a: 0.05 }); A.hiss({ f0: 5200, t: 0.8, g: 0.05, q: 0.6 }); }); const up = spot('bench', 0.42 + 0.045, 1.16, -0.06).at; G.particles.burst(9, up, () => ({ vx: (Math.random() - 0.5) * 0.3, vy: 0.5 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.3, g: -0.1, drag: 1.5, life: 0.7 + Math.random() * 0.5, size: 0.05 + Math.random() * 0.05, color: [0.75, 0.76, 0.78] })); });
    const T = this.level.engines.tomek; if (T.yes && !T.has('wheel') && T.soul.near < 9) this.level.later(0.55, () => T.fright('wheel'));
  }
  update(dt) { this.rest -= dt; if (this.v <= 0) return; this.v = Math.max(0, this.v - dt * 4.4); this.w.rotation.z -= this.v * dt; if ((this.beat = (this.beat || 0) + this.v * dt) > PI) { this.beat -= PI; if (this.v > 3) this.game.audio.from(this.pos, () => this.game.audio.hiss({ f0: 1900, t: 0.05, g: 0.018, q: 1 })); } }
  markers() { return this.game.noted('eng_steam') ? [] : [this.level.lead(this.pos.clone(), 'The little steam engine on the workbench')]; }
}

export class Engines extends Toy {
  constructor(level) {
    super(level, 'engines'); const G = this.game; this.knob = new V(); this.free = this.out = free(G); this.been = G.noted('eng_in'); this.deck = new Later(level, 'engines', [-1, 1], 7.2, 1.7); this.steam = new Steam(level); this.lever = new Lever(level, this.knob); this.parts = new Parts(level); this.tomek = new Tomek(level, this); this.toys = [this.lever, this.tomek, this.parts, new Pane(level), this.steam]; this.air = free(G) && G.noted('eng_call') ? null : [['captain', SAY.captain[0]], ['tomek', SAY.tomek[0]]]; this.gap = 7; this.here = false;
    level.log.add({ id: 'ship:engines', title: 'The engine room', from: 'the captain', act: 'lever', about: 'The captain has unlocked the engine room for you. The man who runs the engines is the only one on board who hasn\u2019t met you yet.', begun: () => K.open && G.noted('eng_call'), done: () => G.noted('met_tomek'), next: () => (this.here ? 'Hop up onto the stand next to the lever' : 'Take the lift all the way down to the engine room'), marks: () => { const k = level.lead(this.tomek.seat.clone().setY(this.tomek.seat.y + 0.3), 'The man at the lever'); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.3, label: k.label }]; } });
  }
  async start() { this.deck.start(); if (this.free) { await this.#fetch(false); this.#open(); } }
  async #fetch(calm) {
    const L = this.level, D = await this.deck.fetch(calm); ringLight(D.group); for (const t of this.toys) if (t !== this.tomek) t.join?.(D.group); D.group.traverse((o) => { if (o.isMesh) o.userData.noWall = true; }); const s = await this.tomek.join(); L.crew.faces.tomek = medal('none', `<defs><clipPath id="cameo-tomek"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${FACE}" x="0" y="0" width="100" height="120" clip-path="url(#cameo-tomek)"/>`);
    if (calm) { const r = this.game.renderer; for (const o of [D.group, s.f.group]) { const was = o.visible; o.visible = true; await Promise.race([r.compileAsync(o, this.game.camera, L.scene), new Promise((ok) => setTimeout(ok, 8000))]); o.visible = was; } } L.crew.list.push(s);
  }
  #open() { this.deck.open(); if (this.game.noted('eng_call')) this.#list(); }
  #list() { const L = this.level; if (!L.activities.some((a) => a.id === 'lever')) L.activities.push(...all()); L.log.all = null; }
  /** First the captain and then he, over the loudspeaker, as soon as nobody else is talking */
  #calls(dt) {
    if (!K.open || !this.air || (this.gap -= dt) > 0) return; const L = this.level, G = this.game, C = L.crew; if (G.state !== 'play' || G.hud.open || (this.cat.host && !this.cat.host.holds) || L.home.on || L.asking || L.parting || L.drift.phase !== 'way' || C.list.some((s) => s.word > 0)) { this.gap = 1; return; }
    if (this.here && this.air.length > 1) this.air = []; const k = this.air.shift(); if (!k) { this.air = null; G.note('eng_call'); this.#list(); if (!G.noted('met_tomek')) L.log.began('ship:engines'); return; }
    L.sound.speaker(); const cap = k[0] === 'captain', t = Math.max(1.6, G.audio.murmur(k[1], cap ? C.captain.P.voice : 134, true)); G.hud.say(cap ? 'The captain, over the loudspeaker' : 'The engine room, over the loudspeaker', k[1], t + 2.8, { portrait: C.faces[k[0]] }); this.gap = t + 1.6; C.quiet = Math.max(C.quiet, t + 4);
  }
  get answers() { return this.toys.some((t) => t.answers); }
  target(p) { if (!K.open || p.pos.y > 3.4) return null; let best = null, least = 1e9; for (const t of this.toys) { const k = t.target(p), d = k && k.pos.distanceTo(p.pos) + (k.weight || 0); if (k && d < least) { least = d; best = k; } } return best; }
  update(dt) {
    const L = this.level, G = this.game; if (!this.free && free(G)) { this.free = true; this.#fetch(true).then(() => this.#open(), (e) => { console.error(e); this.failed = true; }); } if (!K.open) return; this.#calls(dt); const p = this.cat.pos; this.here = where(p.x, p.y + 0.3, p.z) === 'engines'; FLOW.uRun.value = clamp(L.drift.weight * 1.05); const seen = this.deck.sees();
    if (!this.been && this.here && Math.hypot(p.x, p.z) > 4.3) { this.been = true; G.note('eng_in'); G.treat(2, 'The engine room', p.clone().setY(p.y + 0.5)); } for (const t of this.toys) if (seen || this.here || t === this.tomek || t === this.lever) t.update(dt); if (!seen) for (const o of this.parts.list) if (o.glow) o.glow.at(o.pos, false, dt);
  }
  markers() { if (!K.open || !this.game.noted('eng_call')) return []; return this.toys.flatMap((t) => t.markers()); }
}
