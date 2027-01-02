import * as THREE from 'three';
import { clamp, damp, rng } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';
import { lit } from './air.js';
import { R, apart, at } from './ball.js';
import { Shape, Spot, many } from './spot.js';

// Three trees whose leaves aren't leaves. They sit on the twigs with their wings closed, green on the outside, and when she touches the trunk all of them fly up and are orange and pink. They fly ahead of her to the next tree, where more of them are waiting, and at the last one all three swarms circle around her. Then each flies home to its own tree.
// The swarms are one shape drawn many times over. The page only works out where the middle of each swarm is; the graphics card does the rest.

const V = THREE.Vector3, v = new V(), w = new V(), M = new THREE.Matrix4(), TAU = Math.PI * 2, UP = new V(0, 1, 0);
export const LEAVES = { id: 'leaves', name: 'The leaves that fly away', hint: 'There\u2019s a tree near the shuttle, and its leaves move although there\u2019s no wind. Touch the trunk', cap: 22 };
/** Where the trees stand. */
export const TREES = [at(22, 11), at(113, -42), at(219, -45)];
const EACH = 150, CROWN = 2.75, SEEN = 120, WORDS = ['The leaves have flown away', 'Another swarm', 'All of them'];

// ---- The tree ----
/** A bare tree, a rougher one that stops her and the camera, and where on its twigs there is room for somebody. */
function grow(seed) {
  const q = rng(seed), S = new Shape(), C = new Shape(), perches = [], r = (a, b) => a + q() * (b - a);
  const tube = (T, P, r0, r1, sides) => { const n = P.length - 1, t = P.map((_, k) => P[Math.min(n, k + 1)].clone().sub(P[Math.max(0, k - 1)]).normalize()), ref = new V(t[0].y, t[0].z, -t[0].x).cross(t[0]).normalize(), fr = t.map((d) => { const x = ref.clone().addScaledVector(d, -ref.dot(d)).normalize(); return [x, new V().crossVectors(d, x)]; }); T.grid(sides, n, (i, j) => { const k = Math.round(j * n), [x, y] = fr[k], a = i * TAU, o = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), c = r0 + (r1 - r0) * j ** 0.8, m = P[k]; return T.put(m.x + o.x * c, m.y + o.y * c, m.z + o.z * c, [o.x, o.y, o.z], [0, j, r0, 0]); }); };
  const walk = (p, dir, len, n, bend, lift) => { const P = [p.clone()], d = dir.clone(); for (let i = 0; i < n; i++) { d.x += r(-bend, bend); d.z += r(-bend, bend); d.y += lift; d.normalize(); P.push(P[P.length - 1].clone().addScaledVector(d, len / n)); } return P; };
  const out = (d, a, k) => { const x = new V(d.y, d.z, -d.x).cross(d).normalize(), y = new V().crossVectors(d, x); return d.clone().multiplyScalar(1 - k).addScaledVector(x, Math.cos(a) * k).addScaledVector(y, Math.sin(a) * k).normalize(); };
  const trunk = walk(new V(0, -0.35, 0), new V(0.08, 1, 0.05).normalize(), 2.35, 7, 0.14, 0.05); tube(S, trunk, 0.19, 0.085, 8); tube(C, trunk, 0.19, 0.085, 6);
  for (let b = 0; b < 6; b++) {
    const k = 4 + Math.floor((b / 6) * 4), from = trunk[Math.min(7, k)], thick = (0.19 - 0.105 * (Math.min(7, k) / 7) ** 0.8) * 0.78, arm = walk(from, out(UP, b * 2.4 + r(-0.3, 0.3), b === 5 ? 0.2 : 0.62), r(1.35, 1.9), 5, 0.16, 0.10); tube(S, arm, thick, 0.022, 7); tube(C, arm, thick, 0.03, 4); S.ball(from.x, from.y, from.z, thick * 1.12, 8, 6, [0, 0, 0, 0]);
    for (let t = 0; t < 5; t++) { const i = t < 4 ? 2 + (t % 4 > 2 ? 2 : t) : 5, p = arm[Math.min(5, i)], d = arm[Math.min(5, i)].clone().sub(arm[Math.min(5, i) - 1]).normalize(), twig = walk(p, out(d, t * 2.1 + b, t === 4 ? 0.12 : 0.55), r(0.5, 0.85), 4, 0.22, 0.03); tube(S, twig, 0.020, 0.005, 4); for (let m = 0; m < 5; m++) { const f = 1 + (m / 4) * 2.99, j = Math.floor(f), pos = twig[j].clone().lerp(twig[j + 1], f - j), way = out(twig[j + 1].clone().sub(twig[j]).normalize(), m * 2.5 + t, 0.72); way.y -= 0.12; perches.push({ pos, way: way.normalize() }); } }
  }
  return { S, C, perches };
}
const bark = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'leaftree', { vertHead: 'attribute vec4 part; varying vec4 vPart;', vert: 'vPart = part;', head: 'varying vec4 vPart;', color: '{ vec3 w = sides3(normalize(vNO + 1e-3)); vec4 a = tri(vP*vec3(2.2, .7, 2.2), w), b = tri(vP*vec3(7., 2.1, 7.), w); diffuseColor.rgb = mix(vec3(.155,.115,.095), vec3(.47,.41,.355), clamp(a.r*.75 + b.g*.65 - .22, 0., 1.))*(.75 + .5*b.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085,.125,.060), smoothstep(.55, .72, a.b)*smoothstep(1.4, .1, vP.y)*.8); }' });

// ---- The swarm ----
/** Somebody with two wings. `part`: 0 a wing, 1 the body, then how far out, how far back, and which side. */
function moth(n) {
  const S = new Shape(), up = [0, 1, 0]; for (const s of [1, -1]) S.grid(4, 2, (i, j) => { const b = s > 0 ? 1 - j : j, x = i, wide = Math.sin(Math.PI * Math.min(1, 0.16 + x * 0.84) ** 0.8) * 0.060 + 0.004; return S.put(0.006 + x * 0.145, 0, (b - 0.5) * 2 * wide + 0.018 * x, up, [0, x, b, s]); });
  S.grid(5, 3, (i, j) => { const a = i * TAU, c = 0.011 * Math.sin(Math.PI * (0.08 + 0.84 * j)); return S.put(Math.cos(a) * c, Math.sin(a) * c, 0.05 - j * 0.10, [Math.cos(a), Math.sin(a), 0], [1, j, 0, 1]); }); return S.done(n);
}
const own = { uTree: { value: TREES.map(() => new THREE.Matrix4()) }, uMid: { value: TREES.map(() => new V()) }, uAim: { value: TREES.map(() => new V(0, 0, 1)) }, uFly: { value: TREES.map(() => new V()) } };
/** `aDo`: where it sits on the tree and which swarm it belongs to. `aMo`: which way its closed wings point, and a number of its own. `uFly`: how many are in the air, how wide the swarm is, how fast. */
const HEAD = /* glsl */`
uniform float uTime; uniform mat4 uTree[3]; uniform vec3 uMid[3], uAim[3], uFly[3]; attribute vec4 part, aDo, aMo; varying vec4 vPart; varying float vOne, vUp;
void live(inout vec3 p, inout vec3 n){ int g = int(aDo.w + .5); float one = aMo.w, two = fract(one*7.31), three = fract(one*13.7), k = smoothstep(one*.55, one*.55 + .45, uFly[g].x); vOne = one; vUp = k;
  vec3 sit = (uTree[g]*vec4(aDo.xyz, 1.)).xyz, leaf = normalize(mat3(uTree[g])*aMo.xyz), up = normalize(uMid[g]), f = normalize(uAim[g] - up*dot(uAim[g], up)), r = cross(up, f); float turn = two < .75 ? 1. : -1., w = (1.3 + 1.5*three)*turn, a = uTime*w + one*62.8, wide = uFly[g].y*(.42 + .75*two);
  vec3 air = uMid[g] + (r*cos(a) + f*sin(a))*wide + up*(uFly[g].y*.55*sin(uTime*(.8 + two) + one*40.) + .05*sin(uTime*9. + one*70.)), to = (f*cos(a) - r*sin(a))*w*wide + f*uFly[g].z + up*.3;
  vec3 at_ = mix(sit, air, k) + up*sin(3.1416*k)*.35, y = normalize(mix(leaf, normalize(up - .35*r*cos(a)), k) + 1e-4), z = mix(cross(leaf, vec3(.31,.82,.48)), to, k); z = normalize(z - y*dot(z, y) + 1e-5); vec3 x = cross(y, z);
  float beat = mix(1.50 - .75*pow(max(0., sin(uTime*(.5 + .4*three) + one*50.)), 10.), .28 + .98*sin(uTime*(27. + 9.*three) + one*90.), smoothstep(0., .15, k)), s = part.w, size = .80 + .45*three;
  if (part.x < .5) { float b = beat; p = at_ + (x*(s*cos(b)*position.x) + y*(sin(b)*position.x) + z*position.z)*size; n = normalize(y*cos(b) - x*(s*sin(b))); } else { p = at_ + (x*position.x + y*position.y + z*position.z)*size; n = normalize(x*normal.x + y*normal.y); } }`;
const wings = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide }), 'leafwings', { uniforms: own, vertHead: HEAD, norm: '{ vec3 p_ = position; live(p_, objectNormal); }', vert: '{ vec3 n_ = objectNormal; live(transformed, n_); } vPart = part;', head: 'varying vec4 vPart; varying float vOne, vUp;',
  color: `{ vec3 c; if (vPart.x > .5) c = vec3(.235,.165,.080); else { float u = vPart.y, e = abs(vPart.z - .5)*2., rib = smoothstep(.10, .02, e), vein = smoothstep(.16, .04, abs(fract(u*5. - e*.9) - .5))*.5; vec3 t = mix(vec3(.90,.40,.085), vec3(.86,.16,.24), smoothstep(.05, .85, u + .35*(vOne - .5))); if (gl_FrontFacing) { c = t; c = mix(c, vec3(.96,.80,.50), smoothstep(.17, .09, length(vec2(u - .62, (e - .1)*.35)))); c = mix(c, vec3(.11,.035,.055), max(smoothstep(.80, .97, e), smoothstep(.88, .99, u))); c *= 1. - .35*vein; } else { c = mix(vec3(.110,.235,.060), vec3(.215,.330,.080), fract(vOne*5.3)); c = mix(c, c*1.7 + .02, max(rib, vein*.55)); c *= 1. - .3*smoothstep(.75, 1., e); /* in the air the light comes through them */ c = mix(c, t*(.80 - .25*vein), vUp*.85); } } diffuseColor.rgb = c; }`, after: 'gl_FragColor.rgb += diffuseColor.rgb*vUp*.75*smoothstep(-.05, .2, lE);\n' });
function shadow() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, own, { uTime: shared.uTime }); s.vertexShader = HEAD + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 n_ = vec3(0., 1., 0.); live(transformed, n_); }'); }; m.customProgramCacheKey = () => 'leafshadow'; return m; }

/** One swarm: where its middle is, and what it is up to. */
class Swarm {
  constructor(i) { this.i = i; this.s = new Spot(TREES[i]); this.up = CROWN; this.fly = 0; this.wide = 1.3; this.v = 0; this.goal = null; this.t = 0; this.home = true; this.ring = 0; }
}

export class Leaves extends Toy {
  constructor(level) {
    super(level, 'leaves'); const G = this.game, T = level.things; this.top = new V(0, 1, 0); this.swarms = TREES.map((_, i) => new Swarm(i)); this.rest = 0; this.group = new THREE.Group(); const grown = TREES.map((_, i) => grow(i * 7 + 3)), skin = bark();
    this.trees = TREES.map((d, i) => { const s = new Spot(d, i * 2), m = s.matrix(own.uTree.value[i], { slope: false, up: 0 }), g = grown[i].S.done(1), o = many(g, skin, 1); o.setMatrixAt(0, m); o.castShadow = true; this.group.add(o); const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(grown[i].C.p, 3)); c.setAttribute('normal', new THREE.Float32BufferAttribute(grown[i].C.n, 3)); c.setIndex(grown[i].C.i); const p = new V(), q = new THREE.Quaternion(); m.decompose(p, q, v); T.later('leaftree' + i, c, null, [{ p, q, s: 1 }]); return o; });
    const N = EACH * TREES.length, g = (this.g = moth(N)), q = rng(11); this.mesh = many(g, wings(), N); this.mesh.castShadow = true; this.mesh.customDepthMaterial = shadow(); for (let i = 0, o = 0; i < TREES.length; i++) for (let k = 0; k < EACH; k++, o++) { const { pos, way } = grown[i].perches[k]; g.do.setXYZW(o, pos.x, pos.y, pos.z, i); g.mo.setXYZW(o, way.x, way.y, way.z, q()); this.mesh.setMatrixAt(o, M.identity()); }
    this.group.add(this.mesh); this.group.visible = false; level.globe.add(this.group); level.prime(this.group).then(() => { this.on = true; }); for (const s of this.swarms) if (this.touched(s.i) && !this.done) this.#to(s, this.next); for (const s of this.swarms) if (s.goal !== null) { s.s = new Spot(TREES[s.goal]); s.fly = 1; }
    level.log.add({ id: 'planet:leaves', title: LEAVES.name, from: 'The tree near the shuttle', act: 'leaves', quiet: true, about: 'What sat on the twigs weren\u2019t leaves. They\u2019ve flown to another tree, and it looks as if they want her to come along.', begun: () => this.n > 0, done: () => this.done, count: () => [this.n, TREES.length], next: () => 'Follow the swarm to the next tree and touch the trunk', marks: () => this.markers().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: 8, label })) });
  }
  touched(i) { return this.game.noted('leaf_' + i); }
  get n() { return TREES.reduce((n, _, i) => n + (this.touched(i) ? 1 : 0), 0); }
  get done() { return this.n >= TREES.length; }
  /** The closest tree nobody has touched yet, seen from where she is. */
  get next() { let best = null; for (let i = 0; i < TREES.length; i++) if (!this.touched(i) && (best === null || apart(TREES[i], this.top) < apart(TREES[best], this.top))) best = i; return best; }
  markers() { const i = this.aim ?? this.next ?? 0; return this.done ? [] : [{ pos: this.level.compass.place(TREES[i], 2.4, 'leaves', new V()), label: this.n ? 'The next tree' : 'A tree near the shuttle' }]; }
  #to(s, i) { s.goal = i; s.home = false; s.t = 0; this.aim = i; }

  target(p) {
    if (p.host || this.rest > 0 || !p.grounded || !this.group.visible) return null; const i = TREES.findIndex((d) => apart(d, this.top) < 1.9); if (i < 0) return null; const s = this.swarms[i]; if (s.fly > 0.02 || !s.home) return null;
    const pos = this.level.frame.here(new Spot(TREES[i]).at(0.45, v), new V()); return { pos, label: 'Touch the trunk', range: 2.1, act: () => { p.swat(); this.touch(i); } };
  }
  touch(i) {
    const G = this.game, L = this.level, A = G.audio, s = this.swarms[i], was = this.done; this.rest = 1; A.rustle?.(); A.tone({ f: 120, f1: 70, t: 0.12, g: 0.16, type: 'triangle' }); const pos = L.frame.here(new Spot(TREES[i]).at(1.6, v), new V()); if (was) { s.home = false; s.goal = null; s.ring = 7; s.t = 0; return; } G.note('leaf_' + i); const n = this.n; this.earn([4, 5, 13][n - 1], WORDS[n - 1], pos);
    if (this.done) { for (const o of this.swarms) { o.home = false; o.goal = null; o.ring = 8.5; o.t = 0; } this.aim = null; A.gain(5); L.log.ended('planet:leaves'); return; } const to = this.next; for (const o of this.swarms) if (this.touched(o.i)) this.#to(o, to); if (n === 1) { L.log.began('planet:leaves'); G.hud.hint('Follow them', 4); } else L.log.moved('planet:leaves');
  }
  /** Where a swarm goes in this moment. */
  #fly(s, dt) {
    const p = this.cat, top = this.top; s.t += dt; let speed = 0, up = CROWN, wide = 1.25; if (s.home) { s.fly = Math.max(0, s.fly - dt / 2.6); s.v = damp(s.v, 0, 4, dt); } else {
      s.fly = Math.min(1, s.fly + dt / 1.7); const near = apart(s.s.d, top); if (s.ring > 0 && s.t > 1.2) { s.ring -= dt; up = 0.75; wide = 1.55; const d = near; if (d > 0.15) { s.s.face(top, dt * 9); speed = clamp(d * 2.4, 0, 12); } if (s.ring <= 0) s.ring = 0; } else if (s.ring <= 0) {
        const back = s.goal === null, to = TREES[back ? s.i : s.goal], d = apart(s.s.d, to); if (d > 0.5 && (back || s.t > 1.5)) { /* ahead of her, and it comes back for her if she is slow. Out of her sight it just goes there */ s.fetch = !back && near < 60 && near > (s.fetch ? 8 : 19); s.s.face(s.fetch ? top : to, dt * 5); speed = back ? clamp(d * 1.5, 1.5, 11) : s.fetch ? 5.5 : Math.min(clamp(d * 1.5, 1, 12), near > 45 ? 7 : clamp(p.speed + (10 - near) * 1.3, 0.8, 12)); up = d < 5 ? CROWN + (back ? 0 : 0.5) : 1.7; wide = s.fetch ? 1.5 : 1.05; } else if (back) s.home = true; else { up = CROWN + 0.6; wide = 2.1; } } }
    s.v = damp(s.v, speed, 2.6, dt); if (s.v > 0.01) s.s.go(s.v * dt); s.up = damp(s.up, up, 1.8, dt); s.wide = damp(s.wide, wide, 1.5, dt); const i = s.i; s.high = damp(s.high ?? s.s.high, s.s.high, 4, dt); own.uMid.value[i].copy(s.s.d).multiplyScalar(R + s.high + s.up); own.uAim.value[i].copy(s.s.w); own.uFly.value[i].set(s.fly, s.wide, s.v);
  }
  update(dt) {
    const L = this.level, G = this.game; dt = Math.min(dt, 0.05); this.rest -= dt; this.top.copy(L.top).normalize(); for (const s of this.swarms) this.#fly(s, dt); const see = !!this.on && !L.cavern.in; this.group.visible = see; if (!see) return; const high = L.high > 60 ? 1e3 : SEEN; this.trees.forEach((o, i) => { const d = apart(TREES[i], this.top); o.visible = d < Math.max(high, 170); o.castShadow = d < 40; }); const near = Math.min(...this.swarms.map((s) => apart(s.s.d, this.top))); this.mesh.visible = near < 170; this.mesh.castShadow = near < 30 && !L.things.low;
    if (!this.told && !this.n && near < 6 && G.state === 'play' && !this.cat.host) { this.told = true; G.hud.hint('The leaves on this tree are moving, and there\u2019s no wind', 5); } /* wings, as long as they are close */ let air = 0; for (const s of this.swarms) air += s.fly * Math.max(0, 1 - apart(s.s.d, this.top) / 16); if (air > 0.1 && (this.soft = (this.soft || 0) - dt) < 0) { this.soft = 0.10 + Math.random() * 0.1; G.audio.hiss?.({ f0: 1900 + Math.random() * 900, f1: 1300, t: 0.09, g: 0.012 * Math.min(1.6, air), q: 1.1 }); }
  }
}
