import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { CAT_SCALE } from '../../entities/catModel.js';
import { CUT, FLUFF, GLOBE, LINES, LOOK, flyer, seedHead, tuft } from '../planet/seedform.js';
import { Toy } from '../toy.js';
import { DECK, where } from './plan.js';
import { DAWN } from './haze.js';
import { BED, world, local } from './soil.js';

// The pale flowers of Matti’s World in the bed in the garden where nothing has grown so far. Hana asks for a seed head when Matti is home. The cat brings one in the shuttle (planet/seeds.js puts it into her pockets) and shakes it out over the soil.
// The flowers come up, but they stay shut: they only open in the dark. On board it gets dark in the garden whenever the engines rest, and when the small speaker plays its morning (birds.js).
// pale_ask: Hana has asked. pale_in: the seeds are in the soil. pale_open: she has seen them open. pale_done: Hana has said thank you.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, v = new V(), w = new V(), q = new Q(), q1 = new Q(), E = new THREE.Euler(), M = new THREE.Matrix4(), UP = new V(0, 1, 0), Y = DECK.garden.y, W = BED.wide, D = BED.deep;
export const CARD = { id: 'pale', name: 'Flowers for the empty bed', hint: 'The seed heads on Matti\u2019s World are full of seeds, and Hana\u2019s bed behind the apple tree is still empty', cap: 14 };
const SAY = {
  ask: ['Matti told me about some flowers down there that only open where it\u2019s always night.', 'Could you bring me one of their seed heads? That bed behind the apple tree is still empty.'],
  where: ['The seed heads are in the sun, close to where you land. Keep one in your mouth when you get into the shuttle.'],
  has: ['You\u2019ve got one with you! Shake it out over the empty bed, it\u2019s behind the apple tree.'],
  shut: ['They\u2019ve come up already, but they\u2019re all shut. It must be too bright in here for them.', 'The lamps go down when the engines rest, and when you turn on that little speaker by the window.'],
  thanks: ['I saw them open! I\u2019ve never had a flower in here that likes the dark.', 'Thank you. That bed\u2019s all theirs now.'],
};
/** How many tufts and how many flying seeds there are, where the flowers stay away from (the spade), and the part of the bed that stays free for digging, which begins at this x */
const TUFTS = 64, SEEDS = 46, FREE = 0.42;

const HEAD = 'varying vec4 vTone; varying vec2 vU; varying float vOpen; uniform vec4 uForm; uniform float uGlow; vec3 through;';
/** The light of the ship on it. Everything opens with `open`, and in the dark it glows a little. fluff: the nets of hair and not the leaves and flowers */
function skin(open, fluff) {
  const m = new THREE.MeshStandardMaterial(fluff ? { roughness: 0.9, side: THREE.DoubleSide, transparent: true, depthWrite: false } : { roughness: 0.72, side: THREE.DoubleSide, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uOpen: open, uGlow: GLOW, uForm: { value: new THREE.Vector4(1, 0, 0, fluff ? 0.85 : 1) }, uTime: shared.uTime, uPaw: shared.uCat });
    s.vertexShader = 'attribute vec3 pos2, nor2; attribute vec4 tone; attribute float birth; varying vec4 vTone; varying vec2 vU; varying float vOpen; uniform float uOpen, uTime; uniform vec3 uPaw;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vOpen = smoothstep(0., 1., uOpen*1.7 - birth*.5 - tone.z*.2); objectNormal = normalize(mix(nor2, normal, vOpen));').replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vTone = tone; vU = uv; vOpen = smoothstep(0., 1., uOpen*1.7 - birth*.5 - tone.z*.2); transformed = mix(pos2, position, vOpen);
      { mat4 T = modelMatrix*instanceMatrix; vec3 root = T[3].xyz, d = root - uPaw; float k = uTime*.9 + dot(root, vec3(2.1,0.,1.7)), up = d.y; transformed.xz += vec2(sin(k) + .4*sin(k*2.3 + 1.), .7*cos(k*.8))*tone.w*.012;
        if (abs(up) < .4) { d.y = 0.; float l = length(d), n = smoothstep(.25, .07, l); if (n > 0.) { vec3 away = normalize(transpose(mat3(T))*(d/max(l, .01))); transformed.xz += away.xz*n*.09*smoothstep(0., .06, position.y); transformed.y *= 1. - .6*n; } } }`);
    s.fragmentShader = `${HEAD}\n${fluff ? LINES : CUT}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${fluff ? FLUFF : LOOK(false)}`).replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      { float k = ${fluff ? '.35' : 'vTone.y > .5 && vTone.y < 1.5 ? 1. : vTone.y > 1.5 && vTone.y < 2.5 ? .8 : vTone.y < .5 ? .03 : 0.'}; totalEmissiveRadiance += vec3(1.,.82,.56)*vOpen*k*uGlow*(.35 + .65*vTone.x); }`);
  }; m.customProgramCacheKey = () => (fluff ? 'paleseeds' : 'pale'); return m;
}
const GLOW = { value: 0 };
function crowd(g, mat, n) { const own = g.clone(); own.setAttribute('birth', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); const m = new THREE.InstancedMesh(own, mat, n); m.userData.noWall = true; m.frustumCulled = false; m.count = 0; return m; }

export class Pale extends Toy {
  exit = null; stands = true;
  constructor(level, soil) {
    super(level, 'pale'); const G = this.game, L = level; this.soil = soil; this.rest = 0; this.open = { value: 0 }; this.always = { value: 2 }; this.seen = 0; this.air = null; this.age = 99; if (this.asked || this.has || this.grows) this.#listed();
    level.log.add({ id: 'ship:pale', title: 'A seed head for Hana', get from() { return G.noted('pale_ask') ? 'Hana' : 'Matti\u2019s World'; }, act: 'pale', about: 'The pale flowers on Matti\u2019s World only open where it\u2019s always night. Hana would like some for the empty bed in the garden.', begun: () => this.home && (this.asked || this.has || this.grows), done: () => this.over, count: () => [this.step, 3], next: () => this.#next(), marks: () => { if (!this.has && !this.grows) return L.log.get('ship:map')?.marks() || []; const k = this.#lead(); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.5, label: k.label }]; } });
    soil.keeps = (x) => this.grows && x < FREE;
  }
  get home() { return this.game.noted('mat_home'); }
  get asked() { return this.game.noted('pale_ask'); }
  get has() { return this.game.pockets.has('seedhead'); }
  get grows() { return this.game.noted('pale_in'); }
  get opened() { return this.game.noted('pale_open'); }
  get over() { return this.game.noted('pale_done'); }
  get step() { return this.over ? 3 : this.opened ? 2 : this.grows ? 1 : 0; }
  #listed() { const L = this.level; if (!this.activity) { L.activities.push({ ...CARD, got: 0 }); L.log.all = null; } }
  #next() { return this.opened ? 'Go and see Hana. She\u2019s at the lettuce in the garden' : this.grows ? 'It\u2019s too bright for the flowers. Wait in the garden until the engines rest, or turn on the small speaker under the tall window, because then the lamps go down' : this.has ? 'Shake out the seed head over the empty bed. It\u2019s behind the apple tree in the garden' : 'Fly to Matti\u2019s World, take one of the open seed heads in your mouth, and get back into the shuttle with it'; }
  #lead() { const L = this.level; return this.opened ? L.lead(w.copy(L.crew.hana?.f.pos || world(0, 0, 0, v)).setY(Y + 0.9).clone(), 'Hana, at the lettuce') : L.lead(world(0, 0.6, 0), this.grows ? 'The pale flowers' : 'The empty bed behind the apple tree'); }
  markers() { return !this.home || this.over || !(this.asked || this.has) || (!this.has && !this.grows) ? [] : [this.#lead()]; }

  // ---- What Hana says, see hana.js
  /** She would like to ask for one, and has something new to say */
  get wishes() { return !!this.m && this.home && !this.asked && !this.grows && !this.has; }
  get news() { return !!this.m && this.home && !this.over && (this.opened || (this.has && !this.grows) || this.wishes); }
  lines() {
    if (!this.home || this.over || !this.m) return null; if (this.opened) return SAY.thanks; if (this.has && !this.grows) return this.asked ? SAY.has : [SAY.ask[0], ...SAY.has]; if (!this.asked && !this.grows) return SAY.ask;
    this.turn = !this.turn; return !this.turn ? null : this.grows ? SAY.shut : SAY.where; // every other time, and in between she talks about other things
  }
  heard(t) {
    const G = this.game, L = this.level; if (t === SAY.ask[1] && !this.asked) { G.note('pale_ask'); this.#listed(); L.log.began('ship:pale'); } if (t === SAY.has[0] && !this.asked) G.note('pale_ask');
    if (t === SAY.thanks[1] && !this.over) { G.note('pale_done'); this.earn(4, 'The bed isn\u2019t empty any more', this.cat.pos); G.audio.fanfare?.(); L.log.ended('ship:pale'); }
  }

  /** It comes with the garden, see garden.js */
  join(group) {
    const green = skin(this.open), fine = !!this.level.photo; this.tufts = [11, 12].map((s) => crowd(tuft(s, fine), green, TUFTS)); this.fly = crowd(flyer(), skin(this.always, true), SEEDS);
    const c = seedHead(5, { cut: true, fine: fine ? 1 : 0.5 }), all = [crowd(c.green, skin(this.always), 1), crowd(c.fluff, this.fly.material, 1)]; this.mine = new THREE.Group(); this.mine.name = 'seed head'; this.top = c.top; for (const m of all) { m.count = 1; m.setMatrixAt(0, M.identity()); this.mine.add(m); } this.mine.scale.setScalar(1 / CAT_SCALE);
    group.add(...this.tufts, this.fly); this.group = group; this.m = [...this.tufts, this.fly, ...all]; this.list = this.#places(); if (this.grows) this.#lay(99);
  }
  /** Where they grow: all over the bed but for the corner with the spade */
  #places() { const r = rng(77), L = []; for (let i = 0; i < 400 && L.length < TUFTS; i++) { const x = -W / 2 + 0.09 + r() * (FREE - 0.02 + W / 2 - 0.09), z = (r() - 0.5) * (D - 0.16), s = 0.95 + r() * 0.55; if (L.some((o) => Math.hypot(o.x - x, o.z - z) < 0.125)) continue; L.push({ x, z, s, yaw: r() * 6.283, v: L.length % 2, lean: [(r() - 0.5) * 0.2, (r() - 0.5) * 0.2], own: r(), land: 0 }); } return L; }
  /** Each of them as large as it is by now. t: seconds since the seeds were shaken out */
  #lay(t) { const n = [0, 0]; let done = true; for (const o of this.list) { const k = smooth(0, 3.2, t - o.land), m = this.tufts[o.v], i = n[o.v]++; if (k < 1) done = false; world(o.x, this.soil.high(o.x, o.z) - 0.012, o.z, w); q.setFromEuler(E.set(o.lean[0], o.yaw, o.lean[1])); m.setMatrixAt(i, M.compose(w, q, v.setScalar(Math.max(1e-4, o.s * k)))); m.geometry.attributes.birth.setX(i, o.own); } this.tufts.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = m.geometry.attributes.birth.needsUpdate = true; }); this.laid = done; }

  // ---- What she does
  target(p) {
    if (!this.m || !this.home || !this.has || this.grows || p.host || p.model.held || this.rest > 0 || !p.grounded || this.level.drift.phase !== 'way' || this.level.farewell?.on) return null; const a = local(p.pos, v); if (Math.abs(a.x) > W / 2 + 0.6 || Math.abs(a.z) > D / 2 + 0.6 || Math.abs(a.y) > 0.9) return null;
    return { pos: world(clamp(a.x, -W / 2, W / 2), 0.4, clamp(a.z, -D / 2, D / 2), new V()), label: 'Shake out the seed head', range: 1.8, weight: -2, act: () => this.shake(p) };
  }
  shake(p) { this.hold = 0; this.loose = false; this.swing = 0; const a = local(p.pos, v), on = Math.abs(a.x) < W / 2 && Math.abs(a.z) < D / 2; world(on ? -0.4 : clamp(a.x, -W / 2 + 0.3, 0.1), 0, 0, w); this.yaw = Math.atan2(w.x - p.pos.x, w.z - p.pos.z); p.attach(this); p.model.carry(this.mine); this.held = p.model; this.#hangs(); this.game.audio.rustle?.(0.2); }
  #hangs() { const m = this.mine; m.position.set(0.004, -0.015, 0.110); m.rotation.set(0.10, 0, -1.24 + this.swing, 'YXZ'); }
  control(dt, p) { const t = (this.hold += dt), s = t - 0.45, k = smooth(0, 0.15, s) * (1 - smooth(0.75, 1, s)); p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; p.pose = 'stand'; p.yaw = dampAngle(p.yaw, this.yaw, 9, dt) + Math.cos(s * 30) * 0.035 * k; this.swing = Math.sin(s * 30) * 0.5 * k; this.#hangs(); if (s > 0.4 && !this.loose) this.#release(p); return s < 1.15; }
  released() { this.rest = 0.8; if (this.held?.held === this.mine) this.held.carry(null); this.held = null; }
  #release(p) {
    const G = this.game, L = this.level, r = Math.random; this.loose = true; const from = this.mine.localToWorld(w.copy(this.top)).clone(); this.released(); G.lose('seedhead'); G.note('pale_in'); this.#listed(); G.audio.hiss({ f0: 1400, f1: 3600, t: 0.7, g: 0.09, q: 0.7 });
    const spots = [...this.list].sort(() => r() - 0.5); this.air = { t: 0, list: Array.from({ length: SEEDS }, (_, i) => { const o = spots[i], to = world(o.x, this.soil.high(o.x, o.z) + 0.07, o.z), a = r() * 6.283, y = r() * 1.5 - 0.5, l = Math.sqrt(1 - Math.min(1, y * y)), long = 2.2 + from.distanceTo(to) * 0.9 + r() * 1.6; o.land = long; return { a: from.clone().add(v.set(Math.sin(a) * l, y, Math.cos(a) * l).multiplyScalar(GLOBE * 0.9)), out: new V(Math.sin(a) * l, y, Math.cos(a) * l), to, long, wait: r() * 0.35, high: 0.25 + r() * 0.5, own: r() * 6.283 }; }) }; for (const o of spots.slice(SEEDS)) o.land = 4 + r() * 2;
    this.age = 0; this.laid = false; this.fly.count = SEEDS; this.earn(5, 'Seeds from Matti\u2019s World', from); if (this.asked) L.log.moved('ship:pale'); else L.log.began('ship:pale'); this.soon = 8.5;
  }
  /** The seeds on their way: out in all directions, a little up, and down where their flower will be */
  #seeds(dt) {
    const S = this.air; if (!S) return; S.t += dt; let left = 0; S.list.forEach((s, i) => { const t = S.t - s.wait, k = clamp(t / s.long), burst = 1 - Math.exp(-Math.max(0, t) * 3.2), e = smooth(0.04, 1, k), sway = (1 - k) * 0.10 * burst; w.copy(s.a).addScaledVector(s.out, 0.36 * burst * (1 - e)).lerp(s.to, e); w.y += s.high * Math.sin(PI * Math.min(1, k * 1.05)) * (1 - 0.3 * k); w.x += Math.sin(t * 2.1 + s.own) * sway; w.z += Math.cos(t * 1.7 + s.own * 2) * sway; q.setFromEuler(E.set(Math.sin(t * 2.3 + s.own) * 0.35, s.own + t * 0.6, Math.cos(t * 1.9 + s.own) * 0.35)); if (k < 1) left++; this.fly.setMatrixAt(i, M.compose(w, q, v.setScalar(Math.max(1e-4, k >= 1 ? 0 : 1.25 * (1 - smooth(0.93, 1, k)))))); }); this.fly.instanceMatrix.needsUpdate = true; if (!left) { this.air = null; this.fly.count = 0; }
  }

  /** How dark it is in here, from 0 to 1 */
  get dark() { const d = DAWN.uDawn.value; return Math.max(this.level.drift.amber, d.x * (1 - smooth(0.28, 0.6, d.y))); }
  update(dt) {
    if (!this.m) return; this.rest -= dt; const G = this.game, L = this.level; if (!this.grows) { if (this.home && this.has && !this.told && L.log.get('ship:pale') && G.state === 'play') { this.told = true; this.#listed(); if (!this.asked && !(G.settings.quests || []).includes('ship:pale')) L.log.began('ship:pale'); } return; }
    if (!this.laid) { this.age += dt; this.#lay(this.age); } this.#seeds(dt); if (this.soon > 0 && !G.hud.open && (this.soon -= dt) <= 0 && !this.opened) G.hud.hint('The flowers are coming up, but they stay shut. It\u2019s too bright in here for them', 6);
    const d = this.dark, o = this.open; o.value = clamp(o.value + (d > 0.6 && this.age > 7 ? dt / 4 : -dt / 6)); GLOW.value = damp(GLOW.value, 0.04 + 0.27 * d, 2, dt); if (this.opened) return;
    const p = this.cat.pos, near = o.value > 0.75 && where(p.x, p.y + 0.3, p.z) === 'garden'; this.seen = near ? this.seen + dt : 0; if (this.seen > 0.8) { G.note('pale_open'); this.earn(5, 'They only open in the dark', world(-0.4, 0.5, 0)); G.audio.gain(5); L.log.moved('ship:pale'); }
  }
}
