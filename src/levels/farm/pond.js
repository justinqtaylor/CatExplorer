import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { Toy } from '../toy.js';

// Light over the pond. When she stands still at the water with the orb (entities/orb.js), it floats out a little way and small fish gather under it. After them comes an old carp, who lives down there and is never seen otherwise, and it lets her touch its nose.
// It comes whenever the light does. The points are paid once, note `sp_carp`.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), nose = new V(), rnd = (a, b) => a + (b - a) * Math.random(), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** How high above the water the light hangs, how many small fish come, how long the carp takes to come, how long the two are nose to nose, and how long until it comes again */
const HIGH = 0.33, MANY = 6, COME = 7.5, LONG = 2.6, REST = 20, UP = 0.52; // and how steep it stands in the water then

// ---- The fish. Nose toward +z, in meters. A profile: [z, back, belly, half as wide]
const CARP = [[0.360, -0.016, -0.034, 0.010], [0.352, -0.006, -0.042, 0.021], [0.325, 0.012, -0.050, 0.032], [0.285, 0.036, -0.062, 0.043], [0.235, 0.064, -0.078, 0.055], [0.175, 0.098, -0.094, 0.067], [0.110, 0.117, -0.105, 0.072], [0.030, 0.116, -0.104, 0.068], [-0.060, 0.096, -0.090, 0.056], [-0.140, 0.068, -0.066, 0.039], [-0.200, 0.045, -0.044, 0.025], [-0.245, 0.036, -0.036, 0.017], [-0.270, 0.036, -0.036, 0.009]];
const ROACH = [[0.360, 0.002, -0.010, 0.008], [0.345, 0.016, -0.026, 0.019], [0.300, 0.038, -0.046, 0.032], [0.230, 0.066, -0.070, 0.042], [0.140, 0.092, -0.092, 0.046], [0.050, 0.094, -0.092, 0.043], [-0.060, 0.070, -0.070, 0.033], [-0.160, 0.040, -0.042, 0.020], [-0.230, 0.026, -0.028, 0.011], [-0.262, 0.026, -0.028, 0.006]];

/** One fin, flat: its outline as [z, y], where it begins and how it is turned */
function fin(pts, [x, y, z] = [0, 0, 0], tilt = 0, out = 0) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), 3), P = g.attributes.position, n = P.count, w = new Float32Array(n * 2), m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, out, tilt, 'YXZ')).setPosition(x, y, z);
  for (let i = 0; i < n; i++) { const u = P.getX(i), v = P.getY(i); w[i * 2] = u; w[i * 2 + 1] = v; P.setXYZ(i, 0, v, u); } g.computeVertexNormals(); g.applyMatrix4(m); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('way', new THREE.BufferAttribute(w, 2)); g.deleteAttribute('uv'); return g;
}
/** The body: rings along the profile, smooth in between */
function body(prof) {
  const R = 44, S = 26, pos = [], idx = [], way = [], z0 = prof[0][0], z1 = prof[prof.length - 1][0], at = (z) => { let i = 0; while (i < prof.length - 2 && z < prof[i + 1][0]) i++; const a = prof[i], b = prof[i + 1], t = clamp((a[0] - z) / (a[0] - b[0])), p0 = prof[Math.max(0, i - 1)], p3 = prof[Math.min(prof.length - 1, i + 2)]; return [1, 2, 3].map((k) => { const m0 = (b[k] - p0[k]) / 2, m1 = (p3[k] - a[k]) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1; }); };
  for (let i = 0; i <= R; i++) { const u = i / R, z = lerp(z0, z1, u < 0.2 ? u * u * 2.5 + u * 0.5 : u), [t, b, w] = at(z), m = (t + b) / 2, h = (t - b) / 2; for (let j = 0; j <= S; j++) { const a = (j / S) * PI * 2, s = Math.sin(a), c = Math.cos(a); pos.push(Math.sign(s) * Math.abs(s) ** 0.9 * Math.max(w, 0.001), m + c * h, z); way.push(z, (a < PI ? a : PI * 2 - a) * h); if (i < R && j < S) { const k = i * (S + 1) + j; idx.push(k, k + S + 1, k + 1, k + 1, k + S + 1, k + S + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('way', new THREE.Float32BufferAttribute(way, 2)); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i <= R; i++) { const a = i * (S + 1), b = a + S, n = new V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); for (const k of [a, b]) N.setXYZ(k, n.x, n.y, n.z); } return g;
}
/** Whiskers: two on each side of the mouth */
function whisker(s, x, y, z, l) { const c = new THREE.CatmullRomCurve3([new V(s * x, y, z), new V(s * (x + 0.012), y - l * 0.45, z + 0.004), new V(s * (x + 0.02), y - l, z - 0.012)]), g = new THREE.TubeGeometry(c, 6, 0.0032, 5), n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(2), 1)); g.setAttribute('way', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; }
/** An eye, sitting on the side of the head; `way` says how far from its middle */
function eye(s, x, y, z, r) { const g = new THREE.SphereGeometry(r, 14, 10), P = g.attributes.position, w = new Float32Array(P.count * 2), out = new V(s, 0.12, 0.25).normalize(); for (let i = 0; i < P.count; i++) w[i * 2] = tmp.fromBufferAttribute(P, i).angleTo(out) * 0.62; g.translate(s * x, y, z); g.deleteAttribute('uv'); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(P.count).fill(3), 1)); g.setAttribute('way', new THREE.BufferAttribute(w, 2)); return g; }
const plain = (g) => (g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]));
function carp() {
  const L = [body(CARP), fin([[-0.235, 0.030], [-0.300, 0.078], [-0.372, 0.128], [-0.418, 0.140], [-0.404, 0.092], [-0.372, 0.036], [-0.352, 0.004], [-0.368, -0.030], [-0.392, -0.070], [-0.398, -0.118], [-0.352, -0.110], [-0.292, -0.074], [-0.235, -0.030]]),
    fin([[0.105, 0.106], [0.074, 0.150], [0.052, 0.170], [0.030, 0.166], [0.004, 0.150], [-0.030, 0.143], [-0.052, 0.131], [-0.066, 0.139], [-0.100, 0.122], [-0.132, 0.108], [-0.138, 0.066], [-0.060, 0.090], [0.030, 0.108]]), fin([[-0.130, -0.064], [-0.150, -0.112], [-0.180, -0.128], [-0.196, -0.104], [-0.200, -0.040]])];
  for (const s of [-1, 1]) L.push(fin([[0.0, 0.012], [-0.040, 0.030], [-0.092, 0.022], [-0.112, -0.008], [-0.080, -0.034], [-0.030, -0.022]], [s * 0.054, -0.060, 0.172], s * 1.05, -s * 0.75), fin([[0.0, 0.008], [-0.034, 0.018], [-0.074, 0.004], [-0.070, -0.024], [-0.024, -0.016]], [s * 0.036, -0.092, 0.010], s * 0.9, -s * 0.5), eye(s, 0.0265, 0.010, 0.300, 0.0115), whisker(s, 0.022, -0.030, 0.346, 0.030), whisker(s, 0.027, -0.036, 0.330, 0.045)); return mergeGeometries(L.map(plain));
}
function roach() {
  const L = [body(ROACH), fin([[-0.225, 0.022], [-0.300, 0.070], [-0.372, 0.100], [-0.336, 0.030], [-0.318, 0.0], [-0.336, -0.032], [-0.372, -0.104], [-0.300, -0.072], [-0.225, -0.024]]), fin([[0.040, 0.088], [0.012, 0.160], [-0.030, 0.140], [-0.070, 0.066]]), fin([[-0.070, -0.066], [-0.090, -0.120], [-0.130, -0.100], [-0.150, -0.040]])];
  for (const s of [-1, 1]) L.push(fin([[0.0, 0.008], [-0.060, 0.022], [-0.086, -0.012], [-0.030, -0.020]], [s * 0.036, -0.050, 0.190], s * 0.9, -s * 0.6), fin([[0.0, 0.006], [-0.050, 0.010], [-0.060, -0.020], [-0.016, -0.014]], [s * 0.020, -0.086, 0.040], s * 0.6, -s * 0.4), eye(s, 0.0235, 0.008, 0.302, 0.0155)); return mergeGeometries(L.map(plain));
}

/** Seen through the water, which is drawn before them: what lies deep is dim and green. They take the depth of the water above them, or the sheet of it would hide them, and stones and paws in front of them still do */
const VS = /* glsl */`attribute float part; attribute vec2 way; varying vec3 vP, vN, vW; varying vec2 vWay; varying float vPart; uniform float uPhase, uBend, uTurn, uTime;
  void main(){ vP = position; vWay = way; vPart = part; vec3 p = position, n = normal; float s = .36 - p.z, b = uBend*(.10 + 2.2*s*s), a = uPhase - s*7.5; p.x += b*sin(a) + uTurn*(s - .3)*abs(s - .3)*.9; n.z += n.x*(uBend*4.4*s*sin(a) - b*7.5*cos(a) + uTurn*1.8*abs(s - .3));
    if (part > 2.5) ; else if (part > 1.5) p.x += .006*sin(uTime*2.3 + p.z*60.)*(1. - smoothstep(-.08, -.03, p.y)); else if (part > .5) p.x += .008*sin(uTime*3. + p.z*22. + p.y*30.);
    vec4 w = modelMatrix*vec4(p, 1.); vN = mat3(modelMatrix)*n; vW = w.xyz; float d = max(0., -w.y); w.y += d*.22; w.xz += .010*min(1., d*6.)*sin(w.zx*11. + uTime*vec2(2.1, 1.7)); gl_Position = projectionMatrix*viewMatrix*w;
    if (d > 0.) { float t = (cameraPosition.y - .006)/max(cameraPosition.y - w.y, .01); vec4 q = projectionMatrix*viewMatrix*vec4(mix(cameraPosition, w.xyz, t), 1.); gl_Position.z = (q.z/q.w + .0006*d)*gl_Position.w; } }`;
const FS = /* glsl */`varying vec3 vP, vN, vW; varying vec2 vWay; varying float vPart; uniform vec3 uBack, uSide, uBelly, uFin, uSun, uOrb, uWarm; uniform float uScale, uK, uOld, uTime; uniform sampler2D uNoise;
  void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - vW), c; float gloss = .5, k = uK; vec2 g = texture2D(uNoise, vWay*vec2(3.1, 4.3)).rg - .5; bool old = uOld > .5;
    if (vPart < .5) { float y = vP.y + g.x*.03; c = mix(uSide, uBack, smoothstep(.015, .095, y)); c = mix(c, uBelly, 1. - smoothstep(-.085, -.02, y)); float gill = .205 - 4.*vP.y*vP.y;
      if (vP.z < gill) { vec2 q = vWay/uScale, id = vec2(0.); float r0 = floor(q.x*2.) + 2., e = 1.; for (int i = 0; i < 4; i++) { float m = r0 - float(i), o = mod(m, 2.)*.5, j = floor(q.y - o + .5); vec2 z = vec2(m*.5, j + o); e = length(q - z)/.62; if (e < 1.) { id = z; break; } }
        float rim = smoothstep(.70, .98, e), h = fract(sin(dot(id, vec2(12.9, 78.2)))*437.6); c *= mix(.92 + .34*h - .30*(1. - smoothstep(.1, .5, e)), .40, rim*.85); gloss = (1. - rim)*(.6 + .4*h); if (old) { vec2 s = id*uScale - vec2(.052, .062); float w = 1. - smoothstep(.012, .030, length(s*vec2(.75, 1.))); c = mix(c, vec3(.50, .46, .37)*(1. - .35*rim), w*step(.3, h)*step(0., vP.x)*.85); } }
      else { c *= .86; c = mix(c, c*.45, (1. - smoothstep(0., .012, vP.z - gill))*.9); gloss = .35; }
      float mouth = abs(vP.y + .027 + (vP.z - .34)*.2); c = mix(c, vec3(.05, .025, .02), (1. - smoothstep(.001, .005, mouth))*smoothstep(.318, .33, vP.z)); if (old) c *= .85 + .5*g.y; }
    else if (vPart < 1.5) { float ray = .5 + .5*sin(atan(vWay.y, vWay.x + .16)*120. + vWay.x*8.); c = uFin*(.62 + .5*ray); k *= .82; gloss = .15; } else if (vPart < 2.5) c = uFin*.6; else { c = vWay.x < .55 ? vec3(.004) : vWay.x < .92 ? vec3(.40, .25, .06) : uBack; gloss = 1.; }
    float d = max(0., -vW.y); vec3 L = uOrb - vW; float l = length(L), near = 1./(1. + l*l*7.), sun = max(dot(N, uSun), 0.), H = pow(max(dot(N, normalize(L/l + V)), 0.), 40.)*gloss, S = pow(max(dot(N, normalize(uSun + V)), 0.), 60.)*gloss;
    vec3 col = c*(.42 + 1.1*sun + uWarm*near*(1.1*max(dot(N, L/l), 0.) + .5)) + uWarm*near*H*.9 + vec3(1., .9, .7)*S*.5;
    float web = pow(1. - abs(texture2D(uNoise, vW.xz*.55 + uTime*.03).r*2. - 1.), 5.); col *= 1. + .55*web*step(.01, d);
    float path = d*(1. + .9/max(V.y, .18)); vec3 T = exp(-path*vec3(1.5, 1.05, 1.75)); col = col*T + vec3(.034, .060, .044)*(1. - T); float a = d > .002 ? exp(-path*1.05)*.84*(1. - .9*pow(1. - max(V.y, 0.), 4.)) : 1.; col += vec3(.09, .10, .11)*(1. - smoothstep(.001, .006, abs(vW.y + g.x*.012))); gl_FragColor = vec4(col, a*k); }`;
/** The light on the water and in it, right under the orb */
const POOL = /* glsl */`varying vec3 vW; uniform vec3 uOrb, uWarm; uniform float uK, uTime; uniform sampler2D uNoise;
  void main(){ vec3 V = normalize(cameraPosition - vW); vec2 p = vW.xz, n = texture2D(uNoise, p*.31 + uTime*vec2(.020, .013)).rg + texture2D(uNoise, p.yx*.83 - uTime*vec2(.017, .026)).rg - 1.; vec3 N = normalize(vec3(n.x*.16, 1., n.y*.16)), R = reflect(-V, N), o = uOrb - vW; float c = dot(o, R) > 0. ? length(cross(o, R)) : 9., r = length(p - uOrb.xz);
    float web = pow(1. - abs(texture2D(uNoise, p*.62 + n*.05 + uTime*.021).r*2. - 1.), 4.), rim = 1. - smoothstep(.5, 1.25, r), deep = exp(-r*r*5.2)*(.30 + .55*web) + exp(-r*2.6)*.06, hit = (1. - smoothstep(.02, .075, c))*1.5 + exp(-c*11.)*.35;
    vec3 col = uWarm*(vec3(.75, .80, .42)*deep*.55 + vec3(1., .8, .5)*hit*.55)*rim*uK; gl_FragColor = vec4(col, 0.); }`;

export default class Pond extends Toy {
  constructor(level) {
    super(level, 'pond'); this.k = 0; this.t = 0; this.state = null; this.still = 0; this.rest = 0; this.look = 0; this.lead = new V(); this.eye = new V(); this.orb = true; /* the light stays on with a view of our own */ this.root = new THREE.Group(); this.root.visible = false; level.scene.add(this.root);
    this.warm = new V(); this.orbAt = new V(); const U = (this.U = { uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uOrb: { value: this.orbAt }, uWarm: { value: this.warm }, uK: { value: 0 } }), col = (r, g, b) => ({ value: new V(r, g, b) });
    const make = (geo, u) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { ...U, uK: { value: 0 }, uPhase: { value: 0 }, uBend: { value: 0.03 }, uTurn: { value: 0 }, ...u } })); m.frustumCulled = false; m.renderOrder = 3; m.rotation.order = 'YXZ'; this.root.add(m); return { m, u: m.material.uniforms, pos: m.position, yaw: 0, ph: rnd(0, 6) }; };
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: U, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: POOL })); this.pool.renderOrder = 1; this.pool.userData.noWall = true; this.root.add(this.pool);
    const small = roach(); this.fish = Array.from({ length: MANY }, (_, i) => { const f = make(small, { uBack: col(0.075, 0.095, 0.075), uSide: col(0.46, 0.47, 0.42), uBelly: col(0.72, 0.70, 0.62), uFin: col(0.55, 0.13, 0.04), uScale: { value: 0.030 }, uOld: { value: 0 } }); f.m.scale.setScalar(rnd(0.24, 0.36)); return Object.assign(f, { v: new V(), a: (i / MANY) * PI * 2 + rnd(-0.3, 0.3), r: rnd(0.26, 0.62), low: rnd(0.10, 0.24), way: i % 3 ? 1 : -1, late: 0 }); });
    this.carp = make(carp(), { uBack: col(0.060, 0.048, 0.022), uSide: col(0.36, 0.215, 0.062), uBelly: col(0.56, 0.41, 0.19), uFin: col(0.20, 0.095, 0.040), uScale: { value: 0.0285 }, uOld: { value: 1 } }); this.carp.m.visible = false; this.carp.m.renderOrder = 2; this.mouth = new V(); this.way = [new V(), new V(), new V()];
  }
  /** The way to the water from where she stands: which way, and how far until it is deep enough for a fish. Rather in front of her than behind her */
  #edge() {
    const L = this.level, p = this.cat.pos, deep = (a, r) => this.#floor(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, p.y); let best = null; if (p.y > 0.9) return null;
    for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) { const a = this.cat.yaw + o; let r = 0.3, dry = 0; while (r < 1.7 && deep(a, r) > -0.12) { if (L.physics.ground(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, p.y + 0.4).y > 0) dry = r; r += 0.06; } if (r >= 1.5 || deep(a, r + 0.55) > -0.36 || deep(a, r + 0.95) > -0.45 || [-0.32, 0.32].some((s) => deep(a + s, r + 0.4) > -0.2)) continue; const s = r + Math.abs(o) * 0.35 + Math.max(0, r - dry - 0.14) * 3; if (!best || s < best.s) best = { a, r, s }; } return best;
  }
  /** How high it is there, with the stones as they are drawn: they reach further out than what she can stand on */
  #floor(x, z, from) { const W = this.game.rig.walls, y = this.level.physics.ground(x, z, from + 0.4).y; return W && y < -0.05 ? Math.max(y, 0.9 - W.ray(x, 0.9, z, 0, -1, 0, 2.6)) : y; }
  get #ready() { const O = this.game.orb, p = this.cat; return O?.on && O.k >= 1 && !O.now && this.game.state === 'play' && !p.host && p.grounded && p.speed < 0.4 && !this.level.visits?.now; }

  update(dt) {
    const p = this.cat, O = this.game.orb; this.rest -= dt; if (!this.state) { if (this.#ready) { this.still += dt; if (this.still > 1.1 && (this.look -= dt) < 0) { this.look = 0.5; const e = this.#edge(); if (e) this.#begin(e); } } else { this.still = 0; this.look = 0; } }
    else if (this.state !== 'touch' && (this.hold !== O.now || !O.on || p.host || (this.air = p.grounded ? 0 : (this.air || 0) + dt) > 0.4 || p.speed > 1.7 || Math.hypot(p.pos.x - this.x, p.pos.z - this.z) > 0.8)) this.#off();
    const on = !!this.state; this.k = damp(this.k, on ? 1 : 0, on ? 1.6 : 1.1, dt); if (!on && this.k < 0.01) { if (this.root.visible) { this.root.visible = false; this.carp.m.visible = false; this.at = null; } return; } this.root.visible = true; this.t += dt; if (on) this.#play(dt, p, O);
    if (O) this.orbAt.copy(O.pos); const ex = this.game.renderer.toneMappingExposure || 1, l = ((O?.k || 0) * 0.9) / ex ** 0.9; this.warm.set(l, l * 0.74, l * 0.44); this.U.uK.value = this.k * (O?.k || 0) * smooth(1.6, 0.6, Math.abs(this.orbAt.y) + (this.state ? 0 : 1)); this.pool.position.set(this.orbAt.x, 0.007, this.orbAt.z); this.#shoal(dt); this.#swim(dt);
  }
  #begin(e) {
    const p = this.cat.pos, O = this.game.orb, s = Math.sin(e.a), c = Math.cos(e.a); this.state = 'fish'; this.t = 0; this.dir = e.a; this.x = p.x; this.z = p.z; this.met = false; this.cs = wrapAngle(this.game.rig.yaw - e.a) < 0 ? -1 : 1; this.mid = new V(p.x + s * (e.r + 0.74), 0, p.z + c * (e.r + 0.74)); /* where the light hangs: so far out that her head isn't in front of it */ this.shore = new V(p.x + s * e.r, 0, p.z + c * e.r); this.hold = { who: 'pond', ok: () => true, end: () => { this.hold = null; } }; O.now = this.hold; O.lead = this.lead.copy(O.pos); O.rate = 3;
    if (!this.at || this.at.distanceTo(this.mid) > 1.5) for (const f of this.fish) { const a = e.a + rnd(-1.3, 1.3), d = rnd(2.4, 3.6); f.pos.set(this.mid.x + Math.sin(a) * d, -0.5, this.mid.z + Math.cos(a) * d); f.v.set(0, 0, 0); f.yaw = a + PI; f.late = rnd(0.8, 3.4); } this.at = this.mid.clone(); this.carp.m.visible = false; this.fright = 0;
  }
  /** The light goes back to her, and everybody dives */
  #off() { const O = this.game.orb; if (this.hold && O?.now === this.hold) O.stop(); this.hold = null; if (this.cat.gaze === this.mouth) this.cat.gaze = null; if (this.carp.m.visible && this.state !== 'down') { this.#sink(); this.rest = Math.max(this.rest, 5); } this.state = null; this.still = 0; this.look = 1.5; this.fright = 1.6; }
  #play(dt, p, O) {
    const A = this.game.audio, w = this.level.water, rig = this.game.rig; for (const f of (this.leapers ||= this.level.toys.find((t) => t.id === 'fish')?.list || [])) if (f.state === 'swim' && Math.hypot(f.pos.x - this.x, f.pos.z - this.z) < 3.5) f.t = Math.max(f.t, 1); /* nobody jumps through the picture */ if (this.state !== 'touch') { // the view goes down to the water by itself, and round to where she isn't in the way, unless the player looks around
      this.bow = rig.idle > 1.2 ? damp(this.bow || 0, 1, 1.2, dt) : 0; const r = 1 - Math.exp(-0.9 * this.bow * dt); rig.pitch += (0.66 - rig.pitch) * r; rig.yaw += wrapAngle(this.dir + this.cs * 2.15 - rig.yaw) * r; rig.near = this.state === 'fish' ? 0.6 : 1; }
    this.lead.set(this.mid.x, HIGH + 0.03 * Math.sin(this.t * 1.6), this.mid.z); O.rate = lerp(1.5, 8, smooth(0, 2, this.t));
    if (this.state === 'fish') { if ((this.drop = (this.drop || 1) - dt) < 0 && this.t > 3) { this.drop = rnd(0.7, 1.8); const f = this.fish[Math.floor(Math.random() * MANY)]; w.ripple(f.pos.x, f.pos.z, 0.22); } if (this.t > 6.5 && this.rest <= 0) this.#come(); }
    if (this.state === 'here') { p.gaze ||= this.mouth; if ((this.gulp -= dt) < 0) { this.gulp = rnd(3, 5); this.sip = 1; A.tone({ f: 170, f1: 330, t: 0.13, g: 0.05, delay: 0.32 }); w.ripple(this.mouth.x, this.mouth.z, 0.5); } if (this.t > 45) this.#leave(6); }
  }
  /** From out of the deep, in a bow, until its head is in the light */
  #come() { const C = this.carp, [a, b, c] = this.way, s = Math.sin, k = Math.cos, side = Math.random() < 0.5 ? 1 : -1, D = this.dir, S = this.shore; this.state = 'come'; this.t = 0; this.side = side; c.set(S.x + s(D) * 0.62, -0.235, S.z + k(D) * 0.62); b.set(S.x + s(D + side * 0.35) * 2.3, -0.62, S.z + k(D + side * 0.35) * 2.3); a.set(S.x + s(D + side * 0.75) * 4.6, -1.05, S.z + k(D + side * 0.75) * 4.6); C.pos.copy(a); C.yaw = toward(a, b); C.pitch = 0.1; C.turn = 0; C.m.visible = true; this.sip = 0; }
  #sink() { const C = this.carp; this.yaw0 = C.yaw; this.gone = 0; }
  #leave(rest) { this.state = 'down'; this.t = 0; this.rest = rest; this.#sink(); if (this.cat.gaze === this.mouth) this.cat.gaze = null; }

  #swim(dt) {
    const C = this.carp; if (!C.m.visible) return; const on = this.state, u = C.u, [a, b, c] = this.way, was = C.yaw; let bend = 0.018, beat = 2.2, see = 1;
    if (on === 'come') { const q = clamp(this.t / COME), e = q * (2 - q), i = 1 - e; tmp.copy(C.pos); C.pos.set(i * i * a.x + 2 * i * e * b.x + e * e * c.x, i * i * a.y + 2 * i * e * b.y + e * e * c.y, i * i * a.z + 2 * i * e * b.z + e * e * c.z); C.yaw = dampAngle(C.yaw, q > 0.93 ? this.dir + PI : Math.atan2(C.pos.x - tmp.x, C.pos.z - tmp.z), 5, dt); C.pitch = damp(C.pitch, -0.12, 2, dt); bend = lerp(0.042, 0.018, q); beat = lerp(5.5, 2.4, q); see = smooth(0, 1.5, this.t); if (q >= 1) { this.state = 'here'; this.t = 0; this.gulp = 0.8; } }
    else if (on === 'here' || on === 'touch') {
      this.sip = Math.max(0, (this.sip || 0) - dt * 0.9); const g = Math.sin(this.sip * PI), t = on === 'touch' ? smooth(0.5, 1.5, this.t) * smooth(LONG + 1.1, LONG + 0.6, this.t) : 0; C.yaw = dampAngle(C.yaw, this.dir + PI + (1 - t) * 0.07 * Math.sin(this.t * 0.7), 3, dt); C.pitch = damp(C.pitch, lerp(-0.10 - 0.24 * g, -UP, t), 5, dt);
      const s = Math.sin(this.dir), k = Math.cos(this.dir); tmp.set(c.x - s * 0.05 * g, c.y + 0.045 * g + 0.012 * Math.sin(this.t * 1.1), c.z - k * 0.05 * g); if (t > 0 && this.meet) { /* its lips to her nose */ const h = 0.36 * Math.cos(UP) + 0.012, v = 0.36 * Math.sin(UP) - 0.022; tmp.lerp(nose.set(this.meet.x + s * h, this.meet.y - v, this.meet.z + k * h), t); } C.pos.lerp(tmp, 1 - Math.exp(-6 * dt));
    } else { // down again: round, one stroke of the tail, and away into the dark
      this.gone += dt; const q = this.gone, s = this.side || 1; C.yaw = this.yaw0 + s * PI * 0.92 * smooth(0, 1.7, q); C.pitch = damp(C.pitch, 0.24 * smooth(0.6, 1.6, q), 3, dt); const v = 0.10 + 1.1 * smooth(0.9, 1.8, q); C.pos.x += Math.sin(C.yaw) * v * dt; C.pos.z += Math.cos(C.yaw) * v * dt; C.pos.y = damp(C.pos.y, -1.0, 0.8 * smooth(0.5, 2, q), dt); bend = lerp(0.03, 0.055, smooth(0.6, 1.2, q)); beat = lerp(3, 8, smooth(0.6, 1.2, q)); see = 1 - smooth(2.6, 4, q);
      if (q > 1.05 && q - dt <= 1.05) { this.level.water.ripple(C.pos.x, C.pos.z, 1.1); this.game.audio.hiss({ f0: 700, f1: 260, t: 0.35, g: 0.05, q: 0.8 }); } if (q > 4) { C.m.visible = false; if (this.state === 'down') { this.state = 'fish'; this.t = 0; } return; }
    }
    C.pos.y = Math.max(C.pos.y, Math.min(this.level.heightAt(C.pos.x, C.pos.z) + (on === 'touch' ? 0.085 : 0.115), on === 'touch' ? 9 : -0.12)); C.turn = damp(C.turn || 0, clamp(-wrapAngle(C.yaw - was) / Math.max(dt, 1e-3), -1.6, 1.6), 4, dt); C.ph += beat * dt; u.uPhase.value = -C.ph; u.uBend.value = damp(u.uBend.value, bend, 3, dt); u.uTurn.value = C.turn * 0.5; u.uK.value = see; C.m.rotation.set(C.pitch, C.yaw, 0); this.mouth.set(0, -0.025, 0.36).applyEuler(C.m.rotation).add(C.pos);
  }
  /** The small ones: round and round in the light, each its own way, and off when something moves */
  #shoal(dt) {
    this.fright = Math.max(0, (this.fright || 0) - dt); const big = this.carp.m.visible && this.state !== 'come' ? 1 : 0, T = this.level.time; for (const f of this.fish) {
      if (this.state) f.late -= dt; const away = this.fright > 0 || !this.state; f.a += f.way * dt * (0.55 + 0.25 * Math.sin(T * 0.7 + f.ph * 0.01)); const r = f.r + big * 0.34 + 0.08 * Math.sin(T * 0.9 + f.r * 40); tmp.set(this.at.x + Math.sin(f.a) * r, -f.low - 0.03 * Math.sin(T + f.r * 20), this.at.z + Math.cos(f.a) * r); let v = 1.5;
      if (away) { const a = toward(this.at, f.pos); tmp.set(f.pos.x + Math.sin(a) * 2, -0.9, f.pos.z + Math.cos(a) * 2); v = 2.4; } else if (f.late > 0) tmp.copy(f.pos); tmp.sub(f.pos); const d = tmp.length(); tmp.multiplyScalar(Math.min(v, d * 2.2) / Math.max(d, 1e-4)); f.v.lerp(tmp, 1 - Math.exp(-(away ? 7 : 2.6) * dt)); f.pos.addScaledVector(f.v, dt);
      const bed = this.level.heightAt(f.pos.x, f.pos.z) + 0.05; if (f.pos.y < bed) f.pos.y = Math.min(bed, -0.045); if (bed > -0.06) { /* not onto the beach */ f.pos.x += Math.sin(this.dir) * dt * 0.8; f.pos.z += Math.cos(this.dir) * dt * 0.8; }
      const s = Math.hypot(f.v.x, f.v.z), was = f.yaw; if (s > 0.05) f.yaw = dampAngle(f.yaw, Math.atan2(f.v.x, f.v.z), 8, dt); f.ph += dt * (5 + s * 14); f.u.uPhase.value = -f.ph; f.u.uBend.value = 0.03 + 0.03 * smooth(0, 1.2, s); f.u.uTurn.value = clamp(-wrapAngle(f.yaw - was) / Math.max(dt, 1e-3), -3, 3) * 0.3; f.show = damp(f.show || 0, f.late > 0 ? 0 : 1, 2, dt); f.u.uK.value = this.k * f.show; f.m.rotation.set(-clamp(f.v.y * 0.6, -0.4, 0.4), f.yaw, 0);
    }
  }

  target(p) { if (this.state !== 'here' || p.host || this.t < 0.6) return null; return { pos: this.mouth, label: 'Touch noses', range: 2.4, weight: -1.6, act: () => this.#touch(p) }; }
  #touch(p) {
    this.state = 'touch'; this.t = 0; this.met = false; this.from = p.pos.clone(); if (p.gaze === this.mouth) p.gaze = null; const L = this.level, s = Math.sin(this.dir), c = Math.cos(this.dir), high = (d) => this.#floor(p.pos.x + s * d, p.pos.z + c * d, p.pos.y); let d = 0; while (d < 0.7 && high(d + 0.24) > 0.015) d += 0.04; // a step closer, as far as it is dry
    this.to = p.pos.clone(); this.to.x += s * d; this.to.z += c * d; { let r = 0.14; while (r < 0.4 && L.physics.solid(this.shore.x + s * r, 0.14, this.shore.z + c * r, 0.15)) r += 0.04; this.eye.set(this.shore.x + s * r, 0.14, this.shore.z + c * r); } this.view = { ...this.#side(), dist: 1.5, look: this.eye }; p.attach(this);
  }
  /** From where the two are to be seen: from the side she is looked at from already, if no stone is in the way there */
  #side() {
    const E = this.eye, W = this.game.rig.walls, fx = Math.sin(this.dir), fz = Math.cos(this.dir); let best = null; for (const [o, pitch] of [[1.75, 0.42], [2.2, 0.55], [-1.75, 0.42], [1.4, 0.7], [-2.2, 0.55], [-1.4, 0.7], [2.0, 0.95], [-2.0, 0.95]]) { const yaw = this.dir + this.cs * o, x = Math.sin(yaw) * Math.cos(pitch), y = Math.sin(pitch), z = Math.cos(yaw) * Math.cos(pitch); let d = 0.1; while (d < 1.6 && !this.level.physics.solid(E.x + x * d, E.y + y * d, E.z + z * d, 0.14)) d += 0.08; if (W) for (const f of [0, 0.25]) for (const u of [-0.05, 0.08]) d = Math.min(d, W.ray(E.x + fx * f, E.y + u, E.z + fz * f, x, y, z, 1.6)); if (!best || d > best.d + 0.12) best = { yaw, pitch, d }; if (d >= 1.6) break; } return { yaw: best.yaw, pitch: best.pitch };
  }
  control(dt, p, input, mv) {
    const m = p.model, G = this.game, t = this.t, k = smooth(0, 0.5, t) * (1 - smooth(LONG + 0.1, LONG + 0.7, t)); if (!G.orb?.on || G.orb.now !== this.hold) return false; p.pos.x = lerp(this.from.x, this.to.x, k); p.pos.z = lerp(this.from.z, this.to.z, k); p.pos.y = this.#floor(p.pos.x, p.pos.z, p.pos.y); p.yaw = dampAngle(p.yaw, this.dir, 7, dt); p.hostSpeed = k < 1 && this.from.distanceTo(this.to) > 0.08 ? 0.5 : 0; p.pose = t < 0.35 ? 'walk' : 'sip'; m.sip = 0; m.dip = damp(m.dip || 0, 0.82, 3, dt); m.noseWorld(nose); (this.meet ||= new V()).copy(nose);
    if (!this.met && t > 1.5) { this.met = true; const at = nose.clone(); G.audio.trill(); this.level.water.ripple(at.x + Math.sin(this.dir) * 0.1, at.z + Math.cos(this.dir) * 0.1, 0.6); p.happy = Math.max(p.happy, 4); G.particles.sparkle(at, 12, [2.2, 1.5, 0.7], 0.3); if (!G.noted('sp_carp')) { G.note('sp_carp'); G.treat(3, 'An old carp', at); } }
    return !(t > LONG + 0.7 || mv.mag > 0.4 || input.hit('jump') || (t > 0.6 && input.hit('act')));
  }
  released(p) { p.model.dip = p.model.sip = 0; p.hostSpeed = 0; this.meet = null; if (this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.3).y < -0.05) p.pos.copy(this.from); /* only the drawn stone was there */ if (this.state !== 'touch') return; this.x = p.pos.x; this.z = p.pos.z; if (this.met) this.#leave(REST); else { this.state = 'here'; this.t = 0; this.gulp = 3; } }
}
