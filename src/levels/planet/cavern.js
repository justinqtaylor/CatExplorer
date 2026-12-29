import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { DEN, R, W, apart, heightTo, heights } from './ball.js';
import { BEAMS, GRID, MOUTHS, POOLS, ROOMS, Rock, TONE, groundAt, inPool, landAt } from './cave.js';
import { bites, direct, soft, toGroup } from './cavebake.js';
import { Chimes } from './chimes.js';
import { Gliders } from './gliders.js';
import { Fish } from './fish.js';
import { Lens } from './lens.js';
import { bunch, crystalMaterial, geometry, glows, GLSL_GLOWS, prism } from './crystals.js';
import { Ponds } from './pond.js';
import { GLSL_SKIN, skin } from './skin.js';

// The hollow inside the mountain, as a place in the level. It isn't there from the start: when the cat comes near the mountain it is worked out beside the page (cave.worker.js), and until then there is only solid rock.
// Nothing leads there and nothing tells of it before she has been inside.

const POOL = Object.values(POOLS), V = THREE.Vector3, b = new V(), c = new V(), g = new V(), h = new V(), m4 = new THREE.Matrix4(), NEAR = 175, FAR = 96, EDGE = 20, a0 = new V(), from = new V(), to = new V(), at = new V(), FAN = [0, -0.25, 0.25, -0.5, 0.5];
/** Is this place on the map right around the way in, where one can also be outside? */
const front = (c) => c.x > EDGE && c.x < 35 && Math.abs(c.z - 1) < 7.5;

/** What the rock is for whoever walks: it answers for physics.js wherever the ground on top isn't the whole answer. All heights are over the water, like y. */
export class Inside {
  constructor(rock) { this.rock = rock; this.near = this.in = false; const [NX, , NZ] = GRID.n; this.floors = new Float32Array(NX * NZ); for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) this.floors[i * NZ + k] = NaN; }
  /** Less than nothing where it is open. Right at the way in the open air outside counts too. */
  free(c) { const d = this.rock.at(c.x, c.y, c.z); if (c.x <= EDGE) return d; DEN.from(c.x, 0, c.z, b); return Math.min(d, (heightTo(b.x, b.y, b.z) - c.y) * 0.7); }
  /** The floor on the map, kept once it has been asked for. */
  floor(x, z) { const { lo, cell, n: [NX, , NZ] } = GRID, F = this.floors, a = clamp((x - lo[0]) / cell, 0, NX - 1.01), e = clamp((z - lo[2]) / cell, 0, NZ - 1.01), i = a | 0, k = e | 0, p = a - i, q = e - k, at = (i, k) => { const o = i * NZ + k; return F[o] === F[o] ? F[o] : (F[o] = groundAt(lo[0] + i * cell, lo[2] + k * cell)); }; return lerp(lerp(at(i, k), at(i, k + 1), q), lerp(at(i + 1, k), at(i + 1, k + 1), q), p); }
  /** Does a place on the map belong to the hollow and not to the hill above it? */
  holds(c) { return front(c) || this.in || this.rock.at(c.x, c.y, c.z) < 0; }
  /** The height of the floor below c, or nothing if the ground outside has the answer. */
  below(c) {
    if (!this.holds(c)) return null; const y0 = c.y; let d = this.free(c), y = y0; if (d >= 0) { let s = 0; for (const e of [-0.12, 0.12, -0.25, 0.25, -0.4, 0.4, -0.6, 0.6, -0.9]) { c.y = y0 + e; if (this.free(c) < 0) { s = e; break; } } if (!s) { c.y = y0; if (c.x > EDGE) { DEN.from(c.x, 0, c.z, b); return Math.min(heightTo(b.x, b.y, b.z), Math.max(this.floor(c.x, c.z), y0 - 0.4)); } return this.floor(c.x, c.z); } y = c.y; if (s > 0) { for (let i = 0; i < 6; i++) { c.y = y - 0.02; if (this.free(c) >= 0) break; y = c.y; } return y; } d = this.free(c); }
    let w = y; for (let i = 0; i < 60 && y > 0.7; i++) { w = y; y -= Math.max(-d * 0.85, 0.012); c.y = y; const e = this.free(c); if (e >= 0) { const t = d / (d - e); return w + (y - w) * t; } d = e; } return y;
  }
  above(c) { if (!this.holds(c)) return Infinity; let d = this.free(c); if (d >= 0) return Infinity; for (let i = 0; i < 40; i++) { const w = c.y; c.y += Math.max(-d * 0.85, 0.02); if (c.x > EDGE && c.y > 24) return Infinity; const e = this.free(c); if (e >= 0) return w + ((c.y - w) * d) / (d - e); d = e; } return c.y; }
  /** Which way it gets closer to the rock. */
  slope(c, out, e = 0.12) { const { x, y, z } = c, f = (i, j, k) => { c.set(x + i, y + j, z + k); return this.free(c); }; out.set(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)).multiplyScalar(0.5 / e); c.set(x, y, z); return out; }
}

/** Physics for her and whoever goes with her: the questions come in her own x, y and z (f: her frame), see physics.js. */
export class Rooms extends Inside {
  map(f, x, y, z) { return DEN.to(f.ball(x, y, z, b), c); }
  height(f, x, z) { const y = 0, q = this.map(f, x, y, z), top = heightTo(b.x, b.y, b.z); if (this.in) { const y1 = q.x > EDGE + 4 ? Math.min(top, this.floor(q.x, q.z)) : this.floor(q.x, q.z); return y1 - q.y; } if (!front(q)) return; const was = q.y; q.y = top + 0.25; const h1 = this.below(q); return h1 === null ? undefined : h1 - was; }
  ground(f, x, z, maxY) { const q = this.map(f, x, maxY, z), y0 = q.y; if (!front(q) && y0 > heightTo(b.x, b.y, b.z) - 0.05) return null; if (front(q) && y0 > heightTo(b.x, b.y, b.z) + 1.2) { const l = heightTo(b.x, b.y, b.z) + 0.4; q.y = l; } const h1 = this.below(q); return h1 === null ? null : maxY + h1 - y0; }
  ceiling(f, x, z, minY) { const q = this.map(f, x, minY, z), y0 = q.y; return minY + this.above(q) - y0; }
  solid(f, x, y, z, pad) { return this.free(this.map(f, x, y, z)) > -pad; }
  /** Pushes a standing cylinder out of the walls, level with the floor. */
  resolve(f, p, r, height, step) {
    let hit = false; for (let n = 0; n < 4; n++) { let any = false; for (const k of [step + 0.02, (step + height) / 2, height]) { const q = this.map(f, p.x, p.y + k, p.z); if (!this.holds(q)) continue; const d = this.free(q); if (d < -r) continue; this.slope(q, g); const l = g.length(); if (l < 0.05) continue; DEN.from(q.x, 0, q.z, h); DEN.way(h, g.x, g.y, g.z, g); f.hereWay(g, g); const w = Math.hypot(g.x, g.z); if (w < l * 0.42) continue; const m = Math.min(0.24, (r + d) / l); if (m < 1e-4) continue; p.x -= (g.x / w) * m; p.z -= (g.z / w) * m; any = hit = true; } if (!any) break; } return hit;
  }
  /** For the camera: how far it is from a place on the ball to the rock in this direction. */
  ray(ax, ay, az, ux, uy, uz, max) { const at = (t) => DEN.to(b.set(ax + ux * t, ay + uy * t, az + uz * t), c); let q = at(0); if (!this.holds(q)) return max; let d = this.free(q), t = 0; if (d >= 0) return max; for (let i = 0; i < 60; i++) { const w = t; t += Math.max(-d * 0.8, 0.03); const e = t >= max ? this.free(at(max)) : this.free(at(t)); if (e >= 0) return Math.min(max, w + ((Math.min(t, max) - w) * d) / (d - e)); if (t >= max) return max; d = e; } return max; }
  /** For the slope she stands on, see player.js. */
  normal(f, p, out) { if (!this.near) return false; const q = this.map(f, p.x, p.y + 0.06, p.z); if (!this.in && !(front(q) && this.rock.at(q.x, q.y, q.z) < 0)) return false; this.slope(q, g, 0.3).negate(); DEN.from(q.x, 0, q.z, h); DEN.way(h, g.x, g.y, g.z, g); f.hereWay(g, out).normalize(); return true; }
}

/** The walls: bare rock with layers in it, gravel on the floor, pale streaks where water has run. The light was worked out before (cavebake.js): `lit` is how much there is, `way` where most of it comes from. */
export const wallMaterial = () => new THREE.ShaderMaterial({ fog: false, uniforms: { ...glows, ...skin }, vertexShader: `varying vec3 vP, vN; varying vec4 vLit, vWay, vRime;
    #ifdef USE_INSTANCING
    attribute vec3 aLight; attribute vec4 aWay;
    void main(){ vec4 p = instanceMatrix*vec4(position, 1.); vP = p.xyz; vN = normalize(mat3(instanceMatrix)*normal); float l = max(dot(vN, aWay.xyz)*.8 + .2, 0.); vLit = vec4(sqrt(aLight*mix(1., l*1.7, aWay.w)/16.), smoothstep(-.6, .5, vN.y)*.6 + .4); vWay = aWay; vRime = vec4(0.); gl_Position = projectionMatrix*modelViewMatrix*p; }
    #else
    attribute vec4 lit, way, rime; void main(){ vP = position; vN = normal; vLit = lit; vWay = way; vRime = rime; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }
    #endif`,
  fragmentShader: `varying vec3 vP, vN; varying vec4 vLit, vWay, vRime; uniform vec3 uCat; ${GLSL_SKIN} ${GLSL_GLOWS}
    void main(){ vec3 n0 = normalize(vN), w = sides(n0), dx = dFdx(vP), dy = dFdy(vP); vec4 a1 = tri(vP*.045, w), a2 = tri(vP*.21, w), a3 = tri(vP*.9 + 3., w); float out_ = smoothstep(6., 24., vP.x), floor_ = smoothstep(.62, .84, n0.y + (a3.r - .5)*.25);
      float far = smoothstep(5., 22., distance(vP, uSee)); vec3 c1, g1, c2, g2; float h1, h2; coat3(6, vP, dx, dy, w, .8, c1, g1, h1); coat3(floor_ > .02 ? (a2.g > .5 ? 3 : 4) : 6, vP*.31, dx*.31, dy*.31, w, floor_ > .02 ? 3.2 : 1., c2, g2, h2);
      float layer = texture2D(uNoise, vec2(vP.y*.07 + a1.r*.22, .23)).r*.6 + a1.g*.4, run = texture2D(uNoise, vec2((vP.x + a2.r*1.4)*.30 + (vP.z + a2.g*1.4)*.27, vP.y*.022)).g*(1. - floor_)*smoothstep(.50, .62, a1.b);
      vec3 stone = mix(vec3(.150,.140,.132), vec3(.285,.250,.212), clamp((layer - .5)*2.2 + (a2.r - .5)*.8 + .5, 0., 1.)); stone = mix(stone, vec3(.40,.30,.205)*(.7 + .6*layer), out_*.85 + .15*smoothstep(.55, .7, a1.g)); stone = mix(stone, vec3(.50,.44,.34), smoothstep(.46, .66, run*.75 + a3.g*.3)*.8);
      vec3 ground = mix(vec3(.19,.180,.168), vec3(.31,.275,.225), clamp((a2.g - .5)*1.8 + .5, 0., 1.)); ground = mix(ground, vec3(.40,.275,.170)*(.85 + .3*a2.r), smoothstep(14., 25., vP.x)); vec3 col = mix(stone*mix(vec3(1.), c1, .9)*mix(vec3(1.), c2, .55), ground*mix(vec3(1.), c2, .95), floor_), gr = mix(g1*1.2 + g2*.9, g2*1.1, floor_)*(1. - far*.6); col *= .72 + .56*a3.g;
      /* the crust the crystals grow on: dirty at its edge, pale and grainy inside */ float cr = vRime.r + (a3.r - .5)*.55 + (a2.g - .5)*.5; cr *= step(.02, vRime.r); float rim = smoothstep(.18, .40, cr)*(1. - smoothstep(.45, .75, cr)), crust = smoothstep(.42, .72, cr); vec4 fine = tri(vP*3.7, w); col = mix(col, vec3(.14,.095,.06), rim*.7); col = mix(col, vec3(.42,.385,.34)*(.45 + 1.1*fine.r), crust*.85); gr += (fine.gbr - .5)*crust*1.1;
      gr -= n0*dot(gr, n0); vec3 n = normalize(n0 - gr), l = normalize(vWay.xyz + 1e-4), v = normalize(uSee - vP); vec3 e = vLit.rgb*vLit.rgb*16.; float before = max(dot(n0, l)*.8 + .2, .12), now = max(dot(n, l)*.8 + .2, 0.); e *= mix(1., min(now/before, 2.4), clamp(vWay.w, 0., 1.)); e += glowAt(vP, n, .25)*(.4 + .6*vLit.a);
      float wet = smoothstep(.52, .70, a2.a*.7 + a1.b*.4)*(1. - out_); vec3 hv = normalize(l + v); float gl = pow(max(dot(n, hv), 0.), mix(12., 90., wet))*(.05 + .9*wet)*vWay.w; col *= 1. - wet*.35;
      vec3 q = floor(vP*95.); float r = fract(sin(dot(q, vec3(12.99,78.23,37.72)))*43758.55), sp = step(.9985 - .012*crust, r)*pow(max(sin(r*9e3 + dot(v, vec3(41.,37.,29.))), 0.), 14.)*(1. - far)*(1. - out_);
      /* small dots that shine by themselves, a little more where she is */ float dots = 0., halo = 0., wv = 0.; if (uWaveK > 0.) { float q = distance(vP, uWave.xyz) - uWave.w; wv = uWaveK*exp(-q*q*(q > 0. ? 2.2 : .22)); } if (vRime.g > .01) { vec4 d1 = tri(vP*.55 + 5., w); float thick = smoothstep(.40, .75, d1.g*.7 + vRime.g*.45); for (int k = 0; k < 2; k++) { float S = k == 0 ? 9. : 21.; vec3 p = vP*S + float(k)*7.3, i = floor(p - .5); for (int j = 0; j < 8; j++) { vec3 o = i + vec3(j & 1, (j >> 1) & 1, (j >> 2) & 1), h = fract(sin(vec3(dot(o, vec3(127.1,311.7,74.7)), dot(o, vec3(269.5,183.3,246.1)), dot(o, vec3(113.5,271.9,124.6))))*43758.5453); if (h.z > thick*.8) continue; float R = .16 + .30*h.x, d = length(p - o - .25 - .5*h); float on = .5 + .4*sin(uTime*(.3 + h.x*.5) + h.y*40.); dots += on*smoothstep(R, R*.45, d); halo += on*smoothstep(R*3., 0., d)*.10; } } float by = .75 + 1.7*exp(-dot(vP - uCat, vP - uCat)*.10); dots = min(dots, 1.2)*by; halo = (halo + thick*.05*vRime.g)*by; }
      gl_FragColor = vec4(dim(col*(1. - min(dots, 1.)*.6)*e*.3183 + e*gl*.16 + e*sp*2.2 + (vec3(.06,.40,.23)*dots + vec3(.02,.30,.20)*halo)*(1. + wv*3.) + spots(vP, n)*(col + .06) + vec3(.16,.34,.85)*wv*(.05 + .55*smoothstep(.55, .85, a3.g*.6 + a2.r*.5) + crust*.5), vP), 1.); }` });

/** The hollow and everything in it. `level.under` asks it how far inside somebody is. */
export class Cavern {
  constructor(level) {
    this.level = level; this.game = level.game; this.k = 0; this.group = new THREE.Group(); this.group.visible = false; this.root = new THREE.Group(); this.root.visible = false; this.live = new THREE.Group(); this.live.visible = false; this.root.add(this.group, this.live); level.scene.add(this.root); m4.makeBasis(DEN.ex, DEN.d, DEN.ez); this.group.quaternion.setFromRotationMatrix(m4); this.group.position.copy(DEN.d).multiplyScalar(R); this.live.quaternion.copy(this.group.quaternion); this.live.position.copy(this.group.position); /* what moves: `look` decides about the rest */ this.mouth = DEN.from(MOUTHS[0].x, 0, MOUTHS[0].z, new V()).normalize(); this.door = DEN.from(33.5, 10.7, 2.5, new V()); this.out = DEN.from(28.4, 11.6, 1.1, new V()); level.things.shut.push({ p: DEN.from(26.4, 10.6, 1, new V()), r: 4.4 }); this.e = {}; this.a = {}; this.light = { r: 0, g: 0, b: 0, x: 0, y: 1, z: 0, dr: 0, dg: 0, db: 0 };
  }
  /** Works it all out, beside the page if that is possible. If not, in the page itself, a few milliseconds between two pictures: then it takes longer, but nothing halts. */
  #begin() {
    this.begun = true; const s = 4 * W * W, L = this.level; let done = false, own = false; const take = (o) => { if (done) return; done = true; if (this.game.level === L) this.#build(o); };
    const all = function* () { const r = new Rock(); for (let i = 0; i < GRID.n[0]; i++) { r.fill(i); yield; } return yield* bites(r); }, self = () => { if (done || own) return; own = true; const it = all(), go = () => { if (done || this.game.level !== L) return; const t = performance.now(); do { const { done: end, value } = it.next(); if (end) return take(value); } while (performance.now() - t < 5); setTimeout(go, 4); }; go(); };
    try { const w = new Worker(new URL('./cave.worker.js', import.meta.url), { type: 'module' }), h = heights.slice(s, s + W * W); w.onmessage = ({ data }) => take(data); w.onerror = (e) => { e.preventDefault?.(); self(); }; w.postMessage({ h, at: s }, [h.buffer]); setTimeout(self, 40000); /* no answer at all */ } catch { self(); }
  }
  async #build(o) {
    const L = this.level, mat = (this.wall = wallMaterial()), cry = (this.gem = crystalMaterial()); this.soft = o.soft; this.seats = o.seats; this.rock = new Rock(o.data);
    this.pieces = o.pieces.map((p) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); q.setAttribute('lit', new THREE.BufferAttribute(p.lit, 4, true)); q.setAttribute('way', new THREE.BufferAttribute(p.way, 4, true)); q.setAttribute('rime', new THREE.BufferAttribute(p.rime, 4, true)); q.setIndex(new THREE.BufferAttribute(p.ix, 1)); q.computeBoundingSphere(); const m = new THREE.Mesh(q, mat); m.matrixAutoUpdate = false; this.group.add(m); return m; });
    this.views = Object.fromEntries(Object.keys(ROOMS).map((k) => [k, { value: new THREE.CubeTexture() }])); this.#beams(cry); this.#small(o, cry, mat); this.ponds = new Ponds(this); this.#folk(cry); L.soak = { depth: ({ pos }) => this.depth(pos) }; const lid = new THREE.Group(); lid.add(new THREE.Mesh(this.pieces[0].geometry, L.ground.open(o.holes))); await L.prime(this.root, lid); await this.#views(); if (this.game.level === L) this.#ready();
  }
  /** Whoever lives in there, and what one can do. */
  #folk(cry) { const L = this.level; L.gliders = new Gliders(this); L.chimes = new Chimes(this, cry); L.fish = new Fish(this); L.lens = new Lens(this); L.toys.push(L.chimes, L.gliders, L.fish, L.lens); }
  /** One picture of every chamber, all around from its middle, for the crystals to mirror. A chamber per frame, so that nothing halts; and before that the graphics card gets everything in small groups, for the same reason. */
  async #views() {
    const L = this.level, r = this.game.renderer, S = L.things.low ? 64 : 128, rest = () => new Promise((f) => setTimeout(f, 24)), all = [...this.group.children], waters = this.ponds.list.map((p) => p.m), eye = new V();
    const quiet = (draw) => { const was = this.group.visible, on = this.root.visible, auto = r.shadowMap.autoUpdate, seen = all.map((o) => o.visible); eye.copy(glows.uSee.value); this.group.visible = this.root.visible = true; glows.uThin.value = 0; r.shadowMap.autoUpdate = false; draw(); r.shadowMap.autoUpdate = auto; all.forEach((o, i) => (o.visible = seen[i])); this.group.visible = was; this.root.visible = on; glows.uSee.value.copy(eye); };
    const small = new THREE.WebGLRenderTarget(4, 4), cam0 = new THREE.PerspectiveCamera(60, 1, 0.1, 10); for (let i = 0; i < all.length; i += 3) { await rest(); if (this.game.level !== L) return; quiet(() => { const cull = all.map((o) => o.frustumCulled), to = r.getRenderTarget(); all.forEach((o, k) => { o.visible = k >= i && k < i + 3 && !waters.includes(o); o.frustumCulled = false; }); r.setRenderTarget(small); r.render(this.root, cam0); r.setRenderTarget(to); all.forEach((o, k) => (o.frustumCulled = cull[k])); }); } small.dispose();
    for (const [k, m] of Object.entries(ROOMS)) { const t = new THREE.WebGLCubeRenderTarget(S, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.1, 90, t); await rest(); if (this.game.level !== L) return; quiet(() => { waters.forEach((o) => (o.visible = false)); this.#local([m.x, m.y + m.h * 0.42, m.z], cam.position); this.group.add(cam); glows.uSee.value.copy(cam.position); this.root.updateMatrixWorld(true); cam.update(r, this.root); this.group.remove(cam); }); this.views[k].value = t.texture; }
  }
  /** Now one can go in. If she happens to stand right where the way in is, it waits until she has moved. */
  #ready() { const go = () => { if (apart(this.level.top, this.mouth) < 7) return setTimeout(go, 400); this.level.physics.cave = this.rooms = new Rooms(this.rock); this.level.physics.under = { normal: (p, n) => this.rooms.normal(this.level.frame, p, n) }; this.group.visible = this.open = true; this.level.ground.gate(true); }; go(); }
  /** The large crystals. She can walk on them, so they are things like the rocks outside. */
  #beams(mat) {
    const T = this.level.things, d = new V(), q = new THREE.Quaternion(), Y = new V(0, 1, 0), p0 = new V(), p1 = new V(); this.beams = []; BEAMS.forEach(({ a, b: e, r, light, room, tone = TONE[room] }, i) => {
      this.#local(a, p0); this.#local(e, p1); d.subVectors(p0, p1); const len = d.length(), g = geometry(prism({ r, len, tip: r * 1.6, tip2: r * 1.2, edge: 0.09, seed: 40 + i })), m = new THREE.Mesh(g, mat.clone()); q.setFromUnitVectors(Y, d.normalize()); m.position.copy(p1); m.quaternion.copy(q); m.updateMatrix(); g.applyMatrix4(m.matrix); m.position.set(0, 0, 0); m.quaternion.identity(); m.matrixAutoUpdate = false; m.updateMatrix(); g.computeBoundingSphere(); const u = m.material.uniforms; for (const k in glows) u[k] = glows[k]; u.uTone = { value: new THREE.Vector4(...tone.map((v) => lerp(v, 1, 0.38)), light * 1.5) }; u.uRoom = this.views[room]; u.uGone = { value: len < 12 ? 0 : -1 }; if (len < 12) (this.short ||= []).push({ u, r, a: toGroup(...a, new V()), e: toGroup(...e, new V()) }); u.uAxis = { value: toGroup(...a, new V()).sub(toGroup(...e, new V())).normalize() }; this.#lightAt(lerp(a[0], e[0], 0.5), lerp(a[1], e[1], 0.5), lerp(a[2], e[2], 0.5)); { const { x, y, z, all, r, g, b } = this.e, l = Math.hypot(x, y, z) || 1; u.uLight = { value: new V(r, g, b).multiplyScalar(0.5) }; u.uWay = { value: new THREE.Vector4(x / l, y / l, z / l, all ? (l / all) * 0.9 : 0) }; } this.group.add(m); this.beams.push(m); T.later('beam' + i, g, this.group, undefined, true);
    });
  }
  /** Bunches of small crystals, chamber by chamber, and fallen stones. Those that stand in her way stop her. */
  #small({ gems, stones }, cry, mat) {
    const L = this.level, T = L.things, low = T.low, M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V(), p = new V(), shape = [[3, 10, 0.5, 0.13, 0.42, 1.14], [4, 13, 0.85, 0.2, 0.62, 0.95], [5, 9, 0.6, 0.17, 0.5, 1.1], [6, 9, 1, 0.24, 0.85, 0.85], [7, 7, 1.1, 0.27, 0.8, 0.9]].map(([seed, n, wide, thin, spread, tall], i) => bunch(seed, { count: low ? Math.ceil(n * 0.65) : n, plain: low || i > 2, wide, thin, spread, tall })), S = T.kinds, rocks = ['block', 'crumble', 'slab', 'smooth'].map((n) => S[n]?.parts[0].far || shape[0]);
    const crowd = (list, g, m, more) => { const own = g.clone(); own.deleteAttribute('shade'); const o = new THREE.InstancedMesh(own, m, list.length); list.forEach((e, i) => o.setMatrixAt(i, M.compose(p.fromArray(e.p), q.fromArray(e.q), e.s.length ? s.fromArray(e.s) : s.setScalar(e.s)))); for (const [k, n, f] of more) { const A = new Float32Array(list.length * n); list.forEach((e, i) => A.set(f(e), i * n)); o.geometry.setAttribute(k, new THREE.InstancedBufferAttribute(A, n)); } o.computeBoundingSphere(); o.matrixAutoUpdate = false; this.group.add(o); return o; };
    const own = Object.fromEntries(Object.keys(TONE).map((k) => { const m = cry.clone(); m.defines = { MANY: 1 }; for (const n in glows) m.uniforms[n] = glows[n]; m.uniforms.uRoom = this.views[k]; return [k, m]; })); this.gems = []; for (const room of Object.keys(TONE)) for (const k of [0, 1, 2, 3, 4]) { const list = gems.filter((e) => e.room === room && e.kind === k); if (list.length) this.gems.push(crowd(list, shape[k], own[room], [['aTone', 4, (e) => [...e.tone, e.carry]], ['aLight', 3, (e) => e.light], ['aWay', 4, (e) => e.way]])); }
    for (const k of [0, 1, 2, 3]) { const list = stones.filter((e) => e.kind === k); if (list.length) crowd(list, rocks[k], mat, [['aLight', 3, (e) => e.light], ['aWay', 4, (e) => e.way]]); }
    // Flat stones lie across the threshold, half in the ground: there the gravel inside begins
    { const T2 = [[27.55, -1.05, 0.34, 0.4], [27.7, -0.35, 0.42, 1.9], [27.75, 0.5, 0.5, 3.1], [27.7, 1.35, 0.44, 0.9], [27.65, 2.1, 0.4, 2.4], [27.35, 2.75, 0.36, 5.1], [27.2, -1.6, 0.33, 4.2], [27.3, 0.1, 0.24, 2.2], [27.35, 1.7, 0.27, 1.2], [28.3, 1.05, 0.3, 3.7], [28.35, -0.75, 0.36, 0.2], [28.15, 2.6, 0.32, 5.6], [28.55, 0.2, 0.22, 1.1], [28.5, 1.9, 0.26, 2.9]]; const list = T2.map(([x, z, k, w]) => { toGroup(x, Math.min(landAt(x, z), groundAt(x, z)) - 0.02, z, p); return { p: p.toArray(), q: q.setFromAxisAngle(new V(0, 1, 0), w).toArray(), s: [k, k * 0.2, k * 0.8], light: [1.5, 1.36, 1.15], way: [0.8, 0.6, 0, 0.35] }; }); [0, 3].forEach((k) => crowd(list.filter((_, i) => (i % 2 ? 0 : 3) === k), rocks[k], mat, [['aLight', 3, (e) => e.light], ['aWay', 4, (e) => e.way]])); }
    const stops = (L2, g, name) => { const list = L2.map((e) => ({ p: DEN.from(e.x, e.y, e.z, new V()), q: new THREE.Quaternion().copy(this.group.quaternion).multiply(q.fromArray(e.q)), s: e.s })); if (list.length) T.later(name, g, null, list, name[0] === 'g'); }; [0, 1, 2].forEach((k) => stops(gems.filter((e) => e.kind === k && e.up > 0.3 && e.s > 0.3), shape[k], 'gem' + k)); rocks.forEach((g, k) => stops(stones.filter((e) => e.kind === k && e.s > 0.16), g, 'fallen' + k));
  }
  /** How deep she stands in the water of the hollow, for whoever minds getting wet. */
  depth(p) { const H = this.rooms; if (!this.ponds || !H?.near) return 0; const q = H.map(this.level.frame, p.x, p.y, p.z); return H.in ? this.ponds.depth(q) : 0; }
  /** From the map (x, y, z as in cave.js) to the group. */
  #local(p, out) { DEN.from(...p, b); return out.set(b.dot(DEN.ex), b.dot(DEN.d) - R, b.dot(DEN.ez)); }
  #lightAt(x, y, z) { direct(this.rock, x, y, z, undefined, 0, 0, this.e); soft(this.soft, x, y, z, this.a); return this.e; }

  /** The light at a place on the map, in the form the crystals want it. */
  lit(x, y, z) { const { x: a, y: d, z: e, all, r, g, b } = this.#lightAt(x, y, z), l = Math.hypot(a, d, e) || 1; return { light: [r, g, b], way: [a / l, d / l, e / l, all ? (l / all) * 0.9 : 0] }; }
  /** Light that runs over the walls from one place, `k`: how strong. */
  wave(x, y, z, k) { toGroup(x, y, z, a0); glows.uWave.value.set(a0.x, a0.y, a0.z, 0); glows.uWaveK.value = this.waves = k; }

  /** Is she under the roof of it at all? */
  get in() { return !!this.rooms?.in; }
  /** 0 outside, 1 once she is properly inside, and in between on the way down. `p` is a place in her own x, y and z. */
  under(p) { const H = this.rooms; if (!H?.near) return 0; const q = H.map(this.level.frame, p.x, p.y + 0.3, p.z); return H.rock.at(q.x, q.y, q.z) < 0.35 && q.y < heightTo(b.x, b.y, b.z) - 0.3 ? smooth(27.5, 13, q.x) : 0; }
  /** How narrow it is around her and a little ahead: there the camera comes closer, and does so before a corner can push it. */
  tight(p) {
    const H = this.rooms; if (!this.k || !H?.near) return 0; const f = this.level.frame, C = this.level.cat, R = this.game.rig, open = (q) => -H.free(q), t = 0.9 + Math.min(1.5, C.speed * 0.35), s = Math.sin(C.yaw), c = Math.cos(C.yaw);
    const w = Math.min(open(H.map(f, p.x, p.y + 1.1, p.z)), Math.max(0.6, open(H.map(f, p.x + s * t, p.y + 1.1, p.z + c * t)))); let room = lerp(1.6, 0.2, smooth(0.8, 2.7, w));
    // How far back the camera could go, straight and a little to both sides, from where she is and from where she will be
    const most = R.wantDist, up = Math.sin(R.pitch) * most, out = Math.cos(R.pitch) * most; let far = most;
    for (const e of [0, 0.4]) { const x = p.x + C.vel.x * e, z = p.z + C.vel.z * e; from.copy(H.map(f, x, p.y + 0.75, z)); if (open(from) < 0.25) continue; for (const a of FAN) { to.copy(H.map(f, x + Math.sin(R.yaw + a) * out, p.y + 0.75 + up, z + Math.cos(R.yaw + a) * out)); let d = 0.2; while (d < far) { const k = open(at.lerpVectors(from, to, d / most)) - 0.2; if (k < 0.03) break; d += Math.max(0.07, k); } far = Math.min(far, d); } }
    room = Math.max(room, (1 - Math.max(0.95, far + 0.1) / most) / 0.26); return this.k * Math.min(2.6, room);
  }

  update(dt) {
    if (this.waves) { const w = glows.uWave.value; w.w += dt * 5.5; glows.uWaveK.value = this.waves * smooth(26, 10, w.w); if (w.w > 26) this.waves = 0; }
    const L = this.level, p = L.cat.pos, far = apart(L.top, this.mouth); if (!this.begun && far < NEAR && this.game.state === 'play') this.#begin(); const H = this.rooms; if (!H) return; H.near = far < FAR; if (!H.near) { H.in = false; this.k = 0; this.root.visible = false; return; }
    const q = H.map(L.frame, p.x, p.y + 0.3, p.z); H.in = H.rock.at(q.x, q.y, q.z) < (H.in ? 0.3 : 0) && q.y < heightTo(b.x, b.y, b.z) - 0.15; this.k = this.under(p); this.here = c.clone(); toGroup(c.x, c.y, c.z, glows.uCat.value); if (this.k > 0.97 && !this.been) { this.been = true; if (!this.game.noted('caverns')) this.game.note('caverns'); } this.root.visible = H.in || far < 70; this.root.position.copy(L.globe.position); this.root.quaternion.copy(L.globe.quaternion);
    if (H.in) { this.ponds.update(dt, this.here); /* cats don't do water, in here neither */ const wet = this.ponds.depth(H.map(L.frame, p.x, p.y, p.z)), C = L.cat; if (!wet && C.grounded && !C.host) { L.frame.ball(p.x, p.y, p.z, (this.dry ||= new V())); } else if (wet > 0.24 && !C.host) this.#splash(C); }
    if (this.k > 0) { const d = this.light, a = this.a, e = this.#lightAt(q.x, clamp(q.y + 0.1, 0.7, 19), q.z), v = 1 - Math.exp(-6 * dt), n = Math.hypot(e.x, e.y, e.z) || 1; for (const [o, t] of [['r', a.r], ['g', a.g], ['b', a.b], ['dr', e.r], ['dg', e.g], ['db', e.b], ['x', e.x / n], ['y', e.y / n], ['z', e.z / n]]) d[o] += (t - d[o]) * v; d.at = c.clone(); }
  }
  #splash(p) { const G = this.game, w = this.ponds.at(this.here); if (w) this.ponds.ring(this.here.x, this.here.z, w); G.audio.splash(); G.particles.splash({ x: p.pos.x, y: p.pos.y + 0.2, z: p.pos.z }, 50); G.hud.hint('Cats don\u2019t do water.', 2.5); setTimeout(() => G.audio.meow(), 350); if (this.dry) this.level.frame.here(this.dry, p.pos); else p.pos.copy(p.safe); p.vel.set(0, 0, 0); p.grounded = p.lunging = false; p.peak = p.pos.y; p.wet = 3; p.sync(0); }
  /** What the cat and her buddies are lit with, after the sky outside had its say (air.js). */
  shine() {
    /* her eyes get used to the dark: a little light around her, where there is hardly any */ { const w = glows.uGa.value[7], u = this.k * smooth(1.1, 0.15, this.light.r + this.light.g + this.light.b + this.light.dr + this.light.dg + this.light.db); w.copy(glows.uCat.value).setW(2.4); w.y += 0.9; glows.uGc.value[7].set(0.26, 0.3, 0.33).multiplyScalar(u); }
    /* while the portal is shown, one is outside with the eyes, see `film` in story.js */ const G = this.game, k = G.state === 'cutscene' && this.level.story.away && G.cut.t > 1 && G.cut.t < 6.4 ? 0 : this.k, d = this.light; if (!k) return; const A = this.level.air, f = this.level.frame, r = this.game.renderer, D = A.other, u = smooth(0.15, 0.85, k); A.key.intensity = 1 - u; if (u > 0.5 !== !A.key.castShadow) A.key.shadow.autoUpdate = u < 0.5;
    DEN.from(this.here.x, 0, this.here.z, h); DEN.way(h, d.x, Math.max(0.25, d.y), d.z, g).normalize(); f.hereWay(g, g); D.color.setRGB(lerp(D.color.r, d.dr * 0.9, u), lerp(D.color.g, d.dg * 0.9, u), lerp(D.color.b, d.db * 0.9, u)); if (u > 0) D.position.lerp(h.copy(D.target.position).addScaledVector(g, 95), u); const s = A.sky; s.color.lerp(A.c.setRGB(d.r * 1.25 + 0.05, d.g * 1.25 + 0.06, d.b * 1.25 + 0.07), u); s.groundColor.lerp(A.c.setRGB(d.r * 0.6 + 0.03, d.g * 0.6 + 0.03, d.b * 0.6 + 0.035), u);
    r.toneMappingExposure = lerp(r.toneMappingExposure, 2.5, smooth(0.1, 1, k)); if (u > 0) for (const o of Object.values(this.game.cats || {})) o.skylight?.(this.level.env, lerp((lerp(0.03, 0.42, A.day) - 0.36) / 0.74, -0.44, u));
  }
  /** What the water in there shows. */
  mirror(renderer, camera) { if (this.ponds && this.k > 0.9 && this.seen?.has('water')) this.ponds.draw(renderer, camera, [this.level.globe, ...this.level.mirror.fur(this.level.cat.model)], this.level.things.low); }
  /** How far one sees in a direction, in the hollow. `mark` gets the places on the way. */
  #ray(x, y, z, dx, dy, dz, far, mark) { const H = this.rock; let t = 0, next = 0; while (t < far) { const X = x + dx * t, Y = y + dy * t, Z = z + dz * t, d = H.at(X, Y, Z); if (mark && (t >= next || d > 0)) { mark(X, Y, Z); next = t + 1.2; } if (d > 0.04) return t; const w = mark && dy < 0 && POOL.find((p) => inPool(p, X, Z) < 1); if (w && Y < w.y) { dy = -dy; y = 2 * w.y - y; mark('water'); } t += Math.max(0.12, -d * 0.75); } return far; }
  /** What can be seen from one part of the hollow, or through the opening: found out once for each, with rays in all directions. The walls themselves are always drawn. */
  #parts(q, out) {
    const S = 3, i = Math.round(q.x / S), k = Math.round(q.z / S), key = out ? 'out' : i + ',' + k; let set = this.sets.get(key); if (set) return set; set = new Set(this.pieces); const cells = new Set(), mark = (x, y, z) => { if (x === 'water') set.add(x); else { if (x > 24.5) set.add('gap'); cells.add(((x + 60) / 1.5 | 0) * 65536 + ((y + 5) / 1.5 | 0) * 256 + ((z + 60) / 1.5 | 0)); } };
    let n = out ? 2600 : 1800; for (let tries = 0; n > 0 && tries < 9000; tries++) { const p = out ? this.gap[Math.floor(Math.random() * this.gap.length)] : tries % 3 ? { x: (i + (Math.random() - 0.5) * 1.6) * S, y: q.y + (Math.random() - 0.5) * 4, z: (k + (Math.random() - 0.5) * 1.6) * S } : q; if (this.rock.at(p.x, p.y, p.z) > -0.12) continue; let u = Math.random() * 2 - 1; const w = Math.random() * Math.PI * 2, c = Math.sqrt(1 - u * u); let dx = Math.cos(w) * c; if (out) { dx = -Math.abs(dx); u *= 0.6; } n--; this.#ray(p.x, p.y, p.z, dx, u, Math.sin(w) * c, 60, mark); }
    const at = [...cells].map((e) => toGroup(((e / 65536 | 0) + 0.5) * 1.5 - 60, (((e / 256 | 0) & 255) + 0.5) * 1.5 - 5, ((e & 255) + 0.5) * 1.5 - 60, new V())); this.#add(set, at, 1.6); this.sets.set(key, set); return set;
  }
  #add(set, at, m) { for (const o of this.group.children) { if (set.has(o)) continue; const b = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; if (!b || at.some((p) => p.distanceToSquared(b.center) < (b.radius + m) ** 2)) set.add(o); } }
  /** A short crystal right between the eye and the cat fades as a whole: a piece cut out of it would leave the rest hanging in the air. */
  #fade() { const t = this.level.time, k = 1 - Math.exp(-Math.max(0, t - (this.faded || 0)) * 9); this.faded = t; const A = glows.uSee.value, B = glows.uCat.value; for (const s of this.short || []) { let d = 9; for (let i = 0; i < 9; i++) { from.lerpVectors(A, B, i / 9); from.y += (i / 9) * 0.25; at.subVectors(s.e, s.a); const l = clamp(to.subVectors(from, s.a).dot(at) / at.lengthSq(), 0, 1); d = Math.min(d, from.distanceTo(to.copy(s.a).addScaledVector(at, l))); } s.u.uGone.value += ((d < s.r + 0.3 ? 1 : 0) - s.u.uGone.value) * k; if (s.u.uGone.value < 0.004) s.u.uGone.value = 0; } }
  /** Right before the picture is drawn. True if nothing of the world outside can be seen from here. */
  look(camera) {
    if (!this.root.visible) return false; const L = this.level, f = L.frame, p = camera.position; f.ball(p.x, p.y, p.z, b); glows.uThin.value = 1; glows.uSee.value.set(b.dot(DEN.ex), b.dot(DEN.d) - R, b.dot(DEN.ez)); const q = DEN.to(b, c), H = this.rock; if (!H || !this.open) return false;
    if (!this.sets) { this.sets = new Map(); this.gap = []; for (let z = -1.4; z < 3.6; z += 0.6) for (let y = 10.8; y < 15; y += 0.6) if (H.at(26.2, y, z) < -0.1) this.gap.push({ x: 26.2, y, z }); }
    const inside = q.x < 26.4 && H.at(q.x, q.y, q.z) < 0.3 && q.y < heightTo(b.x, b.y, b.z) - 0.1, set = (this.seen = this.#parts(q, !inside)); this.live.visible = inside; if (inside) this.#fade(); { /* a few more rays into the picture itself, for what is far away */ const at = (this.spots ||= []); at.length = 0; for (let i = 0; i < 24; i++) { h.set(Math.random() * 2 - 1, Math.random() * 2 - 1, 0.5).unproject(camera).sub(p).normalize(); f.ballWay(h.x, h.y, h.z, h); this.#ray(q.x, q.y, q.z, h.dot(DEN.ex), h.dot(DEN.d), h.dot(DEN.ez), 60, (x, y, z) => { if (x !== 'water') at.push(toGroup(x, y, z, new V())); else set.add(x); }); } if (inside) this.#add(set, at, 0.3); }
    for (const o of this.group.children) o.visible = set.has(o); if (!inside) return false; if (!set.has('gap')) return true; if (q.x > 24) return false;
    camera.updateMatrixWorld(); const { x, y, z } = q; for (const e of this.gap) { const X = e.x - x, Y = e.y - y, Z = e.z - z, l = Math.hypot(X, Y, Z); if (this.#ray(x, y, z, X / l, Y / l, Z / l, l) < l) continue; f.here(DEN.from(e.x, e.y, e.z, h), h).project(camera); if (h.z < 1 && Math.abs(h.x) < 1.25 && Math.abs(h.y) < 1.25) return false; } return true;
  }
}
