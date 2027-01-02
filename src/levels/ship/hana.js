import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Glow } from '../beach/glow.js';
import { Seat } from './talk.js';
import { place } from './furnish.js';
import { watchers } from './pals.js';
import { medal } from './cameos.js';
import PLAN from './garden.json';
import FACE from './people/hana_face.avif?url';

// Hana looks after the garden. She sits on a low stool at the lettuce and puts in the small ones. Every evening she counts the ladybugs: there are twenty-four, and one of them is always missing, because it goes to the light.
// The cat finds it on the bench under the tall window. It rides home between her ears. Nothing here is ever in danger, and nobody is in a hurry.

const V = THREE.Vector3, v = new V(), w = new V(), a = new V(), b = new V(), c = new V(), M = new THREE.Matrix4(), PI = Math.PI, at = (i, d, x, y = 0) => { const q = place([i, d, x], 'garden', y); return new V(q.x, q.y, q.z); };
/** In the lettuce, told from the middle of the bed: x along it, z toward her */
const BED = PLAN.things.find((o) => o.id === 'lettuce').on, STOOL = PLAN.things.find((o) => o.id === 'stool').on, bed = (x, z, y = 0) => at(BED[0], BED[1] + z, BED[2] + x, y);
const SEAT = bed(-0.235, -0.05, 0.43), YAW = (BED[0] * PI) / 6, YOUNG = [bed(0.01, 0.37, 0.45), bed(0.265, 0.37, 0.45)], WATCH = [at(1, 6.35, -0.78), at(1, 6.95, -0.72)], BY = at(1, 5.5, -0.7);
/** Where the missing one sits: at the front edge of the bench under the tall window */
const FROM = bed(-0.12, 0.46, 0.72), CLOSE = bed(-0.12, 0.32, 0.86);
const BENCH = at(0, 11.7, -0.55, 0.44), LONG = 0.02, CROWN = new V(0, 0.090, 0.016);

export const PLACE = { deck: 'garden', on: STOOL, sit: 0.3, do: 'table', voice: 214 };
export const WORDS = { who: 'The gardener', name: 'Hana', first: 'So there really is a cat. They told me over the intercom, and I thought they were teasing me.', more: ['One of my ladybugs is missing again, and I\u2019ve counted twice.', 'Careful with the small plants, please. Those are leeks, and I only put them in this morning.', 'You can sit in the lettuce, there\u2019s a gap. The captain had that one for dinner.'], float: ['The nets keep the soil from floating off. It took me two years to get that right.', 'Listen, that\u2019s the leaves rustling. You can only hear it when the engines rest.'] };
export const LATE = { last: 'I haven\u2019t counted the ladybugs tonight, because I keep forgetting.', more: ['Matti said he\u2019d bring me a handful of soil from Matti\u2019s World.', 'You can stay. I\u2019m going to repot these beans, and then I\u2019ll probably repot them again.', 'I still water everything at six.'], float: ['Listen, that\u2019s the leaves rustling.'] };
const AFTER = ['The ladybugs are all on the beans now, eating aphids. You should see them go.', 'You\u2019ve still got some soil on your paws. So do I.', 'Most of the tomatoes are coming along now.'];
/** Where the birds are, see birds.js. Nobody says that any more once she has heard them */
const TIP = ['There\u2019s a recording in that little speaker, on the bench under the window. I never play it when I\u2019m by myself.', 'That little speaker on the bench under the window plays birdsong. I can\u2019t bring myself to turn it on tonight. You can, if you like.'];
const SAY = {
  hello: ['Come up, if you like. There\u2019s a gap in the lettuce, the captain had that one for dinner.', 'I\u2019m Hana, and I\u2019m the gardener.'], late: ['Come up, if you like. There\u2019s a gap in the lettuce.', 'I\u2019m Hana, and I can\u2019t sleep, so I\u2019m planting.'], again: ['There you are again. Your place in the lettuce is still free.'],
  tell: ['I count the ladybugs every evening. They keep the aphids off the beans, and I keep them warm.', 'There should be twenty-four, but tonight I\u2019ve only got twenty-three. There\u2019s always one missing.'], ask: 'Would you look for it? You\u2019re closer to the ground than I am.',
  yes: ['Thank you. The ladybug can\u2019t have gone far, because they always fly toward the light.', 'Try the tall window. They see the light outside, and they don\u2019t know there\u2019s glass in the way.', 'The ladybug doesn\u2019t bite. If it wants to ride on your head, let it.'], no: ['Then I\u2019ll keep looking myself. It happens every evening, so I\u2019m used to it, and you know where to find me.'],
  none: ['Nothing yet? Try the bench under the tall window.', 'Take your time.'], brought: ['There\u2019s my ladybug, right between your ears.', 'Hold still for a moment.'], found: ['Wait. That\u2019s the one I\u2019m looking for, right between your ears.', 'Hold still for a moment.'],
  done: ['Twenty-four.', 'Thank you, most evenings I\u2019m still looking at midnight.', 'They were all born in here.', 'I\u2019ve got twenty-four ladybugs and nine fish, but not a single bird. I miss them, because it\u2019s so quiet in the morning.', TIP[0]], thanks: 'Thank you, that\u2019s twenty-four, and now I can go to bed.',
  after: ['Stay, if you like, I\u2019m glad to have some company.', 'Nobody\u2019s missing tonight, I\u2019ve just counted.', 'My grandmother had a garden with a cat in it. The cat was always in the lettuce, too.', 'There\u2019s a basket up in the apple tree, with a blanket in it. You can have it, if you like. I pick the apples from a ladder now.', 'The fish follow a paw on the glass, if you move it slowly. I\u2019ve never gotten all nine to do it.', TIP[0]], sad: ['Sit down, I\u2019ll stop talking in a minute. I always talk when I can\u2019t sleep.', 'All twenty-four ladybugs are here.', 'Matti used to come up here just to smell the soil.', TIP[1]],
};
export const CARD = () => ({ id: 'hana', name: 'Twenty-four ladybugs', hint: 'Help the gardener count her ladybugs. She\u2019s at the lettuce in the garden, right behind the door to the shaft', cap: 12, got: 0 });

/** What her hands do, called by crew.js. She presses the soil down round one of the small ones, and then round the next one. s.tipAt: where the tip of her finger goes */
export function tend(s, dt, n, f) {
  const busy = s.talks || s.word > 0 || s.gaze > 0 || s.crew.grave && s.t % 40 > 22; s.u = (s.u || 0) + (busy ? 0 : dt); s.on = damp(s.on ?? 0, busy || n > 0.03 ? 0 : 1, 3, dt); f.rise = 0.05 * n + Math.sin(s.t * 0.55) * 0.012 * n; f.point = null; s.fast = false; s.foot('L', 0.23, 0.075 + 0.03 * n, 0.27, 0); s.foot('R', -0.22, 0.075 + 0.05 * n, 0.29, 0); s.FL.pole = KNEE_L; s.FR.pole = KNEE_R; s.FL.z.set(0.35, 0, 1); s.FR.z.set(-0.35, 0, 1);
  if (n > 0.05) { s.edge('L', 0.27, 0.47, 0.47); s.edge('R', -0.27, 0.47, 0.47); f.bow = 0.12; return; }
  if (s.tipAt) { const t = f.local(s.tipAt, a), d = b.copy(t).sub(c.set(0.16, 0.86, 0.22)).normalize(), far = clamp((t.z - 0.5) / 0.5); s.lean = damp(s.lean ?? 0.2, 0.16 + 0.42 * far, 3, dt); f.bow = s.lean; f.tip.setFromAxisAngle(AX, s.lean - 0.08); f.free = 1; f.point = 'L'; s.hand('L', c.copy(t).addScaledVector(d, -0.168), [d.x, d.y, d.z], [0, 1, 0.15], [0.95, 0.7, 0]); s.hand('R', b.set(-0.17, 0.50, 0.36), [0.2, -0.3, 0.92], [-0.1, 0.93, 0.32], [0.35, 0.3, 0.3]); f.look = s.tipAt; return; }
  // One round takes 16 seconds: press, scoop some more soil from beside it, press again, and over to the other one
  const u = s.u % 16, k = smooth(0, 1, clamp(u < 8 ? (u - 7) / 1 : (16 - u) / 1)), q = f.local(w.copy(YOUNG[0]).lerp(YOUNG[1], k), a), o = u % 8, press = 0.5 + 0.5 * Math.sin(o * 3.1), scoop = smooth(3.0, 3.6, o) * smooth(5.2, 4.6, o), up = Math.sin(k * PI) * 0.08, K = s.on; s.lean = damp(s.lean ?? 0.2, 0.10 + 0.42 * K, 3, dt); f.bow = s.lean; f.tip.setFromAxisAngle(AX, s.lean - 0.08); f.free = 1;
  const L = b.set(q.x + 0.085, q.y + 0.135 - 0.016 * press + up, q.z - 0.055), R = c.set(q.x - 0.085 - 0.10 * scoop, q.y + 0.135 - 0.016 * (1 - scoop) * press + up + 0.05 * Math.sin(scoop * PI), q.z - 0.055); L.lerp(REST_L, 1 - K); R.lerp(REST_R, 1 - K);
  s.hand('L', L.clone(), [-0.22 * K - 0.15, -0.95 * K - 0.25, 0.75 - 0.35 * K], [0.35, 0.80 - 0.3 * K, 0.5 + 0.35 * K], [0.42, 0.45, 0.15]); s.hand('R', R.clone(), [0.22 * K + 0.15 - 0.4 * scoop * K, -0.95 * K - 0.25, 0.75 - 0.35 * K], [-0.35, 0.80 - 0.3 * K, 0.5 + 0.35 * K], [0.42 + 0.2 * scoop, 0.45, 0.15]); if (!f.look) f.look = f.world(v.set(q.x, q.y + 0.02, q.z)).clone();
}
const AX = new V(1, 0, 0), KNEE_L = new V(0.75, 0.8, 0.35), KNEE_R = new V(-0.75, 0.8, 0.35), REST_L = new V(0.19, 0.545, 0.33), REST_R = new V(-0.18, 0.55, 0.34);

// ---- The ladybugs
/** One of them, one unit long: a round red back with seven dots, a black neck with two pale corners, a head, and six legs. It looks along z */
/** few: without legs and with fewer corners, for the setting Low */
function ladybug(few) {
  const P = [], N = [], I = [], ball = (x, y, z, rx, ry, rz, n, m, half) => { const o = P.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * PI, h = (j / m) * (half ? PI / 2 : PI) - (half ? 0 : PI / 2), q = v.set(Math.sin(t) * Math.cos(h), Math.sin(h), Math.cos(t) * Math.cos(h)); P.push(x + q.x * rx, y + q.y * ry, z + q.z * rz); q.set(q.x / rx, q.y / ry, q.z / rz).normalize(); N.push(q.x, q.y, q.z); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = o + j * (n + 1) + i; I.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } };
  ball(0, 0.09, -0.03, 0.40, 0.37, 0.47, few ? 10 : 16, few ? 3 : 6, true); ball(0, 0.15, 0.43, 0.15, 0.11, 0.12, few ? 6 : 8, few ? 3 : 4); if (!few) for (const s of [-1, 1]) for (const [z, d] of [[0.24, 0.25], [0, 0.02], [-0.24, -0.22]]) { ball(s * 0.40, 0.055, z + d * 0.5, 0.13, 0.035, 0.035, 5, 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
const DOTS = /* glsl */`#include <color_fragment>
  { vec3 b = vBug; vec2 q = vec2(abs(b.x), b.z); if (b.y > .10 && b.z < .25) { float k = max(max(spot(q, vec2(.21, .03), .105), spot(q, vec2(.27, -.20), .09)), max(spot(q, vec2(.11, -.29), .085), spot(q, vec2(0., .19), .085))); diffuseColor.rgb = mix(vec3(.60, .030, .010), vec3(.010), max(k, 1. - smoothstep(.008, .018, q.x))); } else diffuseColor.rgb = b.z > .27 && b.z < .40 && q.x > .15 && b.y > .12 ? vec3(.62, .58, .46) : vec3(.012, .010, .010); }`;
const paint = () => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, envMapIntensity: 0.6 }); m.onBeforeCompile = (s) => { s.vertexShader = 'varying vec3 vBug;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBug = position;'); s.fragmentShader = 'varying vec3 vBug; float spot(vec2 p, vec2 c, float r){ return 1. - smoothstep(r - .012, r + .012, length(p - c)); }\n' + s.fragmentShader.replace('#include <color_fragment>', DOTS); }; return m; };
/** Put down with its feet at p, its back along n, its head toward d */
const sits = (p, n, d, size, out) => { const x = c.crossVectors(n, d).normalize(), z = b.crossVectors(x, n); return out.makeBasis(x.clone().multiplyScalar(size), a.copy(n).multiplyScalar(size), z.multiplyScalar(size)).setPosition(p); };

const RIMS = [['lettuce', -1, -0.9, -0.35], ['lettuce', 1, 0.45, 1.0], ['herbs', -1, -0.5, 0.4], ['birch', -1, -0.6, 0.1], ['apple', -1, 0, 0.8], ['lemon', -1, -0.5, 0.5], ['tomatoes', -1, -1, 0], ['beans', -1, 0, 1]];
/** The twenty-three that are at home: some walk up and down on a rim, the others sit on leaves */
class Swarm {
  constructor(group, leaves) {
    this.leaves = leaves; this.list = RIMS.map(([id, s, x0, x1], i) => { const o = PLAN.things.find((k) => k.id === id), [j, d, x] = o.on, y = o.size[1] + 0.0245, z = d + s * (o.size[2] / 2 - 0.035); return { p: at(j, z, x + x0, y), q: at(j, z, x + x1, y), u: (i * 0.37) % 1, dir: i % 2 ? 1 : -1, rest: i, turn: 0, len: x1 - x0 }; });
    for (const [kind, n, apart] of [['lettuce', 7, 0.3], ['tomato', 3, 0.7], ['bean', 3, 0.6], ['berry', 2, 0.6]]) for (const l of leaves.perch(kind, n, apart)) this.list.push({ leaf: l, turn: l.u * 40 }); this.home = leaves.perch('lettuce', 1, 0, bed(-0.245, 0.31, 0.5))[0];
    this.geo = ladybug(); this.few = ladybug(true); this.mat = paint(); this.m = new THREE.InstancedMesh(this.geo, this.mat, 24); this.m.frustumCulled = false; this.m.userData.noWall = true; this.m.name = 'ladybugs'; group.add(this.m); this.update(0, false);
  }
  low(on) { this.less = on; }
  /** all: the twenty-fourth is there too */
  update(dt, all, t = shared.uTime.value) {
    const { list, m, leaves } = this; let n = 0, near = 9; for (const o of list) {
      if (o.leaf) { leaves.on(o.leaf, v, w); const k = o.turn + 0.9 * Math.sin(t * 0.13 + o.turn); a.copy(o.leaf.x).multiplyScalar(Math.sin(k)).addScaledVector(o.leaf.y, Math.cos(k)); sits(v, w, a.clone(), LONG, M); }
      else { if ((o.rest -= dt) < 0) { const back = o.dir > 0 ? PI : 0; o.turn = dampAngle(o.turn, back, 2.5, dt); if (Math.abs(Math.sin((o.turn - back) / 2)) < 0.1) o.u += (o.dir * dt * 0.022) / o.len; if (o.u < 0 || o.u > 1) { o.u = clamp(o.u); o.dir *= -1; o.rest = 1 + Math.random() * 5; } else if (Math.random() < dt * 0.12) o.rest = 1 + Math.random() * 6; } v.lerpVectors(o.p, o.q, o.u); a.copy(o.p).sub(o.q).normalize(); const s = Math.sin(o.turn), k = Math.cos(o.turn); sits(v, w.set(0, 1, 0), new V(a.x * k + a.z * s, 0, a.z * k - a.x * s), LONG, M); }
      m.setMatrixAt(n++, M); near = Math.min(near, v.distanceTo(shared.uCat.value));
    } m.geometry = this.less || near > 1.4 ? this.few : this.geo; if (all) { leaves.on(this.home, v, w); sits(v, w, this.home.y.clone(), LONG, M); m.setMatrixAt(n++, M); } m.count = n; m.instanceMatrix.needsUpdate = true;
  }
}

export class Hana extends Seat {
  constructor(level) {
    super(level, 'hana', null, SEAT, YAW, { yaw: YAW + PI - 0.6, pitch: 0.2, dist: 1.95, dip: 0.3, fov: 46, look: bed(-0.12, 0.46, 0.72) }); const G = this.game; this.yes = G.noted('hana_yes'); this.over = G.noted('hana_done'); this.has = !this.over && G.noted('hana_has'); this.where = this.over ? 'leaf' : this.has ? 'head' : 'bench'; this.after = -1; this.glow = new Glow(level.scene, undefined, { r: 0.13, k: 0.7, front: 0.1 }); this.spot = BENCH.clone();
    const self = this; level.log.add({ id: 'ship:hana', title: 'The missing ladybug', get from() { return self.name; }, act: 'hana', about: 'The gardener counts her ladybugs every evening. There should be twenty-four, and tonight one of them is missing.', begun: () => this.yes, done: () => this.over, offer: () => !this.yes && G.noted('hana_ask'), take: () => this.#take(), next: () => (this.has ? 'Take the ladybug to Hana at the lettuce, right behind the door to the shaft. It\u2019s sitting between your ears' : 'Look for the ladybug on the bench under the tall window in the garden. Ladybugs fly toward the light'), marks: () => { const k = this.#lead(); return [{ x: k.pos.x, y: k.pos.y, z: k.pos.z, near: 1.4, label: k.label }]; } });
  }
  get name() { return this.soul?.name || 'The gardener'; }
  low(on) { this.swarm?.low(on); }
  /** She comes with her garden, see garden.js */
  async join(group, leaves, rest, ready) {
    // One thing after the other, because she may be playing meanwhile. Her picture for the frame is a file, as taking it would stop the game for a moment
    const L = this.level, C = L.crew, r = this.game.renderer, s = await C.join('hana', PLACE, tend, WORDS, LATE), had = new Set(); await rest(); C.faces.hana = medal('none', `<defs><clipPath id="cameo-hana"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath></defs><image href="${FACE}" x="0" y="0" width="100" height="120" clip-path="url(#cameo-hana)"/>`);
    const pics = []; s.f.group.traverse((o) => { if (o.isMesh) for (const k in o.material) { const t = o.material[k]; if (t?.isTexture && !had.has(t)) { had.add(t); pics.push(t); } } }); for (const t of pics) { r.initTexture(t); await rest(); } this.soul = s; if (C.grave) Object.assign(s, { met: true, late: LATE, last: LATE.last, owes: 0 }), (s.said ||= 1); this.level.home?.hana(s); if (this.over) s.more = AFTER; this.swarm = new Swarm(group, leaves); const o = (this.bug = new THREE.Mesh(this.swarm.geo, this.swarm.mat)); o.matrixAutoUpdate = false; o.frustumCulled = false; o.userData.noWall = true; o.name = 'ladybug';
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.1, 0.4, 0.1, 0.95, 0.62, -0.05, 0.9, 0.6, -0.62, 0.12, 0.4, -0.35, -0.1, 0.4, 0.1, -0.95, 0.62, -0.05, -0.9, 0.6, -0.62, -0.12, 0.4, -0.35], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]); this.wings = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x9a9284, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); this.wings.visible = false; this.wings.userData.noWall = true; o.add(this.wings); this.group = group; await rest(); await ready([s.f.group, o, this.swarm.m]); L.scene.add(o); /* not before: it would be compiled in the middle of a picture */ C.list.push(s);
  }
  #take() { this.yes = true; this.game.note('hana_yes'); this.level.log.began('ship:hana'); }
  #lead() { return this.has || !this.yes ? this.level.lead(bed(0.05, 0.9, 1.1), `${this.name}, at the lettuce`) : this.level.lead(BENCH.clone().setY(BENCH.y + 0.1), 'The bench under the tall window'); }

  // ---- With her
  #news(l) { return this.game.noted('birds_done') ? l.filter((k) => !TIP.includes(k)) : l; }
  heard(t) { this.pale?.heard(t); if (t === SAY.hello[1] || t === SAY.late[1]) this.game.note('met_hana'); if (t === SAY.done[0]) this.#count(); if (t === SAY.done[1]) this.#thanks(); }
  greet() {
    const G = this.game, L = G.noted('met_hana') ? [] : this.level.crew.grave ? [...SAY.late] : [...SAY.hello], bye = () => { this.bye = true; };
    const pale = (this.over || this.pale?.opened) && this.pale?.lines(); if (pale) return this.talk([...L, ...pale], pale.length > 1 ? undefined : bye);
    if (this.over) { const l = this.#news(this.level.crew.grave ? SAY.sad : SAY.after); this.after = (this.after + 1) % l.length; return this.talk([...L, l[this.after]]); }
    if (this.has) return this.talk([...L, ...(this.yes ? SAY.brought : SAY.found)], () => { this.give = { t: 0 }; });
    if (this.yes) { this.none = ((this.none ?? -1) + 1) % 2; return this.talk([...L, SAY.none[this.none]], bye); }
    G.note('hana_ask'); this.talk([...(L.length ? L : SAY.again), ...SAY.tell.slice(L.length ? 0 : 1), { ask: SAY.ask, answers: [{ label: 'Look for it', then: () => { this.#take(); return SAY.yes; } }, { label: 'Not now', then: () => SAY.no }] }], bye);
  }
  get answers() { return super.answers || (!!this.give && this.cat.host === this); }
  /** When she has something to say about the flowers, a meow is enough, and the cat sits down with her (chat.js) */
  invite(s, p) { const L = this.level; if (s !== this.soul || !(this.over || this.pale?.opened) || !this.pale?.news || p.host || this.rest > 0 || L.farewell?.on || L.dinner?.has || L.drift.phase !== 'way' || Math.abs(p.pos.y - this.seat.y) > 0.7) return false; this.sit(p); return true; }
  sit(p) { super.sit(p); this.near = 0; watchers(this.level, WATCH, BY, () => p.host === this); }
  control(dt, p, input, mv) {
    const s = this.soul, g = this.give; (p.gaze ||= new V()).copy(s.eyes).setY(p.gaze.y - 0.1);
    if (g) { // her finger comes, the ladybug walks onto it, and from there onto a leaf
      const t = (g.t += dt), home = this.swarm.home; p.pose = 'sit'; if (t < 2.3) this.#crown(v).y += 0.004; else v.copy(g.from ||= s.tipAt.clone()); if (t > 2.3) { this.swarm.leaves.on(home, w, a); w.y += 0.012; v.lerp(w, smooth(2.4, 3.9, t)); v.y += Math.sin(clamp((t - 2.4) / 1.5) * PI) * 0.07; } s.tipAt = (s.tipAt || new V()).copy(v); this.where = t < 1.5 ? 'head' : t < 4 ? 'hand' : 'leaf'; if (t > 1.5 && !g.on) { g.on = true; this.step = 0; } if (t > 4 && !g.off) { g.off = true; this.step = 0; } p.gaze.copy(s.tipAt);
      if (t > 5) { this.give = null; s.tipAt = null; this.talk(this.#news(SAY.done)); }
    } this.near = damp(this.near, g ? 1 : 0, 2, dt); const W = this.view; W.dist = 1.95 - 0.55 * this.near; W.look.copy(FROM).lerp(CLOSE, this.near); /* closer, as long as there is something small to see */ return super.control(dt, p, input, mv);
  }
  /** That is what it was about */
  #count() { if (this.over) return; const G = this.game, s = this.soul; this.over = true; this.owes = true; this.has = false; this.where = 'leaf'; if (!this.yes) { this.yes = true; G.note('hana_yes'); } G.note('hana_done'); s.more = AFTER; if (!this.level.crew.grave) G.audio.fanfare?.(); this.earn(12, 'Twenty-four', bed(-0.2, 0.31, 0.75)); }
  #thanks() { if (!this.owes) return; this.owes = false; this.level.log.ended('ship:hana'); }
  gone() {
    const g = this.give, s = this.soul; this.give = null; s.tipAt = null; if (!this.over && (g?.on || this.where === 'leaf')) this.#count(); else if (g) this.where = 'head'; if (!this.owes) return;
    let n = 0; const say = () => { if (!this.level.crew.free && n++ < 9) return this.level.later(1, say); this.level.crew.remark('hana', SAY.thanks, true); this.#thanks(); }; this.level.later(0.7, say); /* gone before she could say it */
  }

  // ---- The one that is missing
  #crown(out) { const h = this.cat.model.bones.head; h.updateWorldMatrix(true, false); return h.localToWorld(out.copy(CROWN)); }
  #lift() { this.where = 'air'; this.step = 0; this.has = true; const G = this.game; G.note('hana_has'); G.audio.hiss({ f0: 420, f1: 640, t: 1.5, g: 0.022, q: 5 }); (this.cat.gaze ||= new V()).copy(this.spot); if (this.yes) { G.hud.hint('Take the ladybug to Hana at the lettuce', 5); this.level.log.moved('ship:hana'); } }
  /** Where it is just now, and how it gets there */
  #stray(dt) {
    const o = this.bug, L = this.level, p = this.cat, k = this.where, t = shared.uTime.value; this.step = (this.step || 0) + dt; o.visible = k !== 'leaf'; this.wings.visible = k === 'air' && this.step > 0.15; const put = (P, n, d, size = LONG * 1.15) => { if (o.parent !== L.scene) L.scene.add(o); sits(P, n, d, size, o.matrix); o.matrixWorldNeedsUpdate = true; };
    if (k === 'bench') { const s = Math.sin(t * 0.21) * 0.5; put(this.spot.copy(BENCH).add(w.set(0.16 * Math.sin(t * 0.09), 0, 0.02 * Math.sin(t * 0.17))), w.set(0, 1, 0), new V(Math.cos(t * 0.09) > 0 ? 1 : -1, 0, s)); }
    else if (k === 'air') { // up from the bench, once round her head, and down between her ears
      const u = clamp((this.step - 0.2) / 2), h = this.#crown(new V()), ease = u * u * (3 - 2 * u), r = 0.19 * Math.sin(u * PI), f = (q) => new V().copy(this.spot).lerp(h, clamp(ease * 1.15)).add(w.set(Math.sin(q * 8) * r, Math.sin(q * PI) * 0.13, Math.cos(q * 8) * r)), P = f(u), d = f(Math.min(1, u + 0.02)).sub(P); if (d.lengthSq() < 1e-7) d.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); this.wings.scale.set(1, 1 + 0.9 * Math.sin(this.step * 190), 1); (p.gaze ||= new V()).copy(P); put(P, new V(0, 1, 0), d.normalize()); if (u >= 1) { this.where = 'head'; this.step = 0; p.gaze = null; this.game.audio.trill(); }
    } else if (k === 'head') { const h = p.model.bones.head; if (o.parent !== h) h.add(o); const e = h.getWorldScale(a).x, s = Math.sin(t * 0.4), P = v.copy(CROWN).add(w.set(0.008 * s, 0, 0.006 * Math.cos(t * 0.31))); sits(P.clone(), new V(0, 1, -0.12).normalize(), new V(0.5 * s, 0, 1), (LONG * 1.15) / e, o.matrix); o.matrixWorldNeedsUpdate = true; }
    else if (k === 'hand') { const f = this.soul.f, T = f.joint('L_Finger12', new V()), d = T.clone().sub(f.joint('L_Finger11', w)).normalize(); T.addScaledVector(d, 0.016); T.y += 0.007; const from = this.#crown(new V()), q = smooth(0, 0.8, this.step); put(from.lerp(T, q), new V(0, 1, 0), d.negate().setY(0)); }
  }

  target(p) {
    if (p.host || !this.soul || this.level.drift.floating) return null; if (this.where === 'bench' && this.spot.distanceTo(v.copy(p.pos).setY(p.pos.y + 0.25)) < 1.1) return { pos: this.spot, label: 'Sniff at the ladybug', range: 1.4, weight: -1.5, act: () => this.#lift() };
    const s = this.seat, d = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); if (this.level.farewell?.on || this.rest > 0 || this.where === 'air' || this.level.drift.phase !== 'way' || Math.abs(p.pos.y - s.y) > 0.7 || d > 1.5) return null; const known = this.game.noted('met_hana'); return { pos: s, label: known ? (this.has ? 'Take the ladybug to Hana' : 'Sit down with Hana') : 'Sit down in the lettuce in front of the gardener', range: 1.6, weight: this.has ? -2 : -0.3, act: () => this.sit(p) };
  }
  update(dt) {
    super.update(dt); if (!this.soul) return; const here = this.group.visible, p = this.cat, near = Math.abs(p.pos.y - BENCH.y) < 3; if (here || this.where !== 'bench') this.#stray(dt); if (here) { const all = this.where === 'leaf'; this.swarm.update(dt, all); } this.glow.at(v.copy(this.spot).setY(BENCH.y + 0.02), this.yes && this.where === 'bench' && here && near, dt);
  }
  markers() { return this.soul && this.over && this.pale?.wishes ? [this.level.lead(bed(0.05, 0.9, 1.1), 'Hana has something to ask you')] : this.over || !this.soul ? [] : !this.yes ? [this.level.lead(bed(0.05, 0.9, 1.1), `${this.name} could use some help`)] : [this.#lead()].filter((k) => k.label !== this.level.beacon?.label); }
}
