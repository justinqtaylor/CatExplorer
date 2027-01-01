import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, rng, smooth, wrapAngle } from '../../core/util.js';
import { patch } from '../../world/materials.js';
import { Toy } from '../toy.js';
import { GAP, HUT } from './hut.js';

// Under the floor of the hut. A stone is missing in the foundation, and a slim cat fits through. Tabby gets as far as her ears.
// What lies down there has come through between the boards, except for one thing that Urs left there himself.

const V = THREE.Vector3, tmp = new V(), q = new V(), PI = Math.PI;
/** The room, in the measures of the hut. It lies deeper than it could, so that nothing of the world above gets into the picture */
const LOW = -2.4, HIGH = -1.66, X0 = -1.7, X1 = 3.2, Z0 = -1.5, Z1 = 1.0, WALKS = [0.62, 2.9, -1.2, 0.72];
/** Where the locomotive lies, and two stacks of stone that hold up the floor: x, z, radius */
const LIES = [2.52, -1.06], PIERS = [[1.5, -1.2, 0.19], [2.3, 0.9, 0.16]];
const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

const GLSL = `
varying vec3 vP; varying vec3 vN;
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
float f3(vec3 p){ return n3(p)*.5 + n3(p*2.1+3.)*.27 + n3(p*4.3+7.)*.15 + n3(p*9.1+1.)*.08; }
/* light that falls through between the boards: thin right under them, wide and soft on the ground */
float slits(vec3 p){ float h = max(0., ${HIGH.toFixed(2)} - p.y), w = .008 + .05*h, c = floor((p.z + 1.5)/.2 + .5), s = 0.; for (int i = -1; i < 2; i++) { float k = c + float(i), z = -1.5 + .2*k; s += (.12 + .88*smoothstep(.3, .75, h1(k))) * (.3 + .7*smoothstep(.3, .62, n3(vec3(p.x*1.7, k*5., 2.)))) * (1. - smoothstep(w*.35, w + .012, abs(p.z - z))); } return s; }`;

/** kind 0 earth, 1 stone, 2 the boards from below. What light there is has been worked out in here: no lamp of the level reaches this room */
function surface(kind, fire) {
  return patch(new THREE.MeshBasicMaterial({ fog: false }), { key: 'under' + kind, uniforms: { uGlow: fire }, vertHead: 'varying vec3 vP; varying vec3 vN;', vert: { begin_vertex: 'vP = position; vN = normal;' }, fragHead: `uniform float uGlow;\n${GLSL}`, frag: { color_fragment: `
    { vec3 n = normalize(vN); float e = .012, b0 = f3(vP*${kind === 2 ? 'vec3(3.,30.,30.)' : '14.'}); vec3 g = vec3(f3((vP+vec3(e,0,0))*${kind === 2 ? 'vec3(3.,30.,30.)' : '14.'}), f3((vP+vec3(0,e,0))*${kind === 2 ? 'vec3(3.,30.,30.)' : '14.'}), f3((vP+vec3(0,0,e))*${kind === 2 ? 'vec3(3.,30.,30.)' : '14.'})) - b0; n = normalize(n - g*${kind ? '1.5' : '2.2'});
      float big = f3(vP*3.1 + 4.), fine = n3(vP*70.);
      vec3 a = ${['mix(vec3(.13,.085,.055), vec3(.27,.20,.14), big*.9 + fine*.25 - .1)', 'mix(vec3(.24,.235,.23), vec3(.50,.49,.47), big) * (.72 + .5*fine)', 'mix(vec3(.17,.095,.045), vec3(.40,.25,.13), b0)'][kind]};
      vec3 d = vec3(${X1.toFixed(2)}, ${(LOW + 0.24).toFixed(2)}, ${GAP.z.toFixed(2)}) - vP; float r2 = dot(d, d); vec3 dn = d/sqrt(max(r2, 1e-4));
      float day = max(0., dot(n, dn)*.8 + .2)/(.10 + r2*1.5), s = slits(vP) * (.25 + .75*max(0., n.y));
      float ao = smoothstep(0., .22, vP.x - ${X0.toFixed(2)})*(.35 + .65*smoothstep(0., .16, min(vP.z - ${Z0.toFixed(2)}, ${Z1.toFixed(2)} - vP.z) + ${kind === 1 ? '.12' : '.0'}))*(.5 + .5*smoothstep(0., .1, vP.y - ${LOW.toFixed(2)} + ${kind === 0 ? '.1' : '.0'}));
      vec3 l = vec3(.115,.072,.042)*(.75 + .35*n.y) + vec3(1.9,1.02,.46)*s*uGlow + vec3(.50,.68,.92)*day*.42;
      diffuseColor.rgb = a*l*ao;${kind === 2 ? ` float z = (vP.z + 1.5)/.2, k = floor(z + .5), o = abs(z - k)*.2; if (vP.y > ${(HIGH - 0.004).toFixed(3)}) diffuseColor.rgb += vec3(2.3,1.3,.6)*uGlow*(1. - smoothstep(.002, .006, o))*(.1 + .9*smoothstep(.3,.75,h1(k)))*(.25 + .75*smoothstep(.3,.62,n3(vec3(vP.x*1.7, k*5., 2.))));` : ''} }` } });
}

/** A lump of stone or earth, a little square */
function lump(w, h, d, seed) {
  const g = new THREE.SphereGeometry(1, 22, 16), P = g.attributes.position; for (let i = 0; i < P.count; i++) { tmp.fromBufferAttribute(P, i); const x = tmp.x, y = tmp.y, z = tmp.z, m = (Math.abs(x) ** 4 + Math.abs(y) ** 4 + Math.abs(z) ** 4) ** 0.25, k = (1 / m) * (1 + 0.07 * Math.sin(x * 3.1 + seed) + 0.06 * Math.sin(y * 4.3 + seed * 1.7) + 0.06 * Math.sin(z * 3.7 + seed * 2.3)); P.setXYZ(i, (x * k * w) / 2, (y * k * h) / 2, (z * k * d) / 2); } g.computeVertexNormals(); return g;
}
const put = (g, x, y, z, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));

/** A wind-up tin locomotive, the long-nosed kind from the Gotthard line: 26 cm, with a key in its side. +z is the front, y = 0 the rails */
export function locomotive(env) {
  const g = new THREE.Group(), m = (color, metalness = 0.15, roughness = 0.42) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap: env, envMapIntensity: 0.5 }), green = m(0x2c5a3c), red = m(0x9c2a1e), dark = m(0x2a2b2d, 0.2, 0.55), brass = m(0xc79a45, 0.45, 0.35), glass = m(0xe9d9a8, 0, 0.3), roof = m(0x80868a, 0.2, 0.5);
  const box = (mat, w, h, d, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); return o; }, rod = (mat, r, l, x, y, z, rz = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 18), mat); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box(red, 0.056, 0.012, 0.25, 0, 0.03, 0); box(green, 0.06, 0.058, 0.082, 0, 0.065, 0); box(roof, 0.066, 0.006, 0.092, 0, 0.097, 0);
  for (const s of [-1, 1]) {
    // The two long noses, lower than the cab and sloping down to the front
    const nose = new THREE.Shape([[0, 0], [0.072, 0], [0.072, 0.022], [0.062, 0.03], [0, 0.036]].map((p) => new THREE.Vector2(...p))), geo = new THREE.ExtrudeGeometry(nose, { depth: 0.044, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 }).translate(0, 0, -0.022).rotateY(s > 0 ? -PI / 2 : PI / 2), o = new THREE.Mesh(geo, green); o.position.set(0, 0.036, s * 0.043); o.castShadow = o.receiveShadow = true; g.add(o);
    box(red, 0.062, 0.012, 0.005, 0, 0.033, s * 0.127); for (const x of [-0.017, 0.017]) { rod(brass, 0.0055, 0.006, x, 0.05, s * 0.119, 0, PI / 2); rod(dark, 0.006, 0.008, x * 1.15, 0.032, s * 0.132, 0, PI / 2); }
    for (const x of [-0.0305, 0.0305]) for (const z of [-0.022, 0.022]) box(glass, 0.0015, 0.02, 0.022, x, 0.074, z); box(glass, 0.036, 0.016, 0.0015, 0, 0.082, s * 0.0415);
    // Current collector, folded up on the roof
    box(dark, 0.034, 0.0025, 0.003, 0, 0.113, s * 0.024); for (const x of [-0.012, 0.012]) box(dark, 0.0022, 0.0022, 0.034, x, 0.106, s * 0.024, s * 0.45);
  }
  const wheels = []; for (const z of [-0.095, -0.066, -0.037, 0.037, 0.066, 0.095]) { const w = rod(red, 0.0155, 0.05, 0, 0.0155, z, PI / 2); for (const s of [-1, 1]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.002, 6, 20).rotateY(PI / 2).rotateZ(PI / 2), brass); rim.position.y = s * 0.0255; w.add(rim); } wheels.push(w); }
  const rods = [-1, 1].flatMap((s) => [-1, 1].map((e) => box(brass, 0.002, 0.004, 0.066, s * 0.0285, 0.0155, e * 0.066)));
  const key = new THREE.Group(), K = (geo, x, y, z) => { const o = new THREE.Mesh(geo, brass); o.position.set(x, y, z); o.castShadow = true; key.add(o); }; K(new THREE.CylinderGeometry(0.0022, 0.0022, 0.02, 10).rotateZ(PI / 2), 0.01, 0, 0); for (const s of [-1, 1]) K(new THREE.TorusGeometry(0.0062, 0.0018, 8, 18).rotateY(PI / 2), 0.021, s * 0.0068, 0); key.position.set(0.03, 0.052, 0); g.add(key);
  /** How far it has gone, in metres: the wheels and the rods go round */
  return { group: g, roll(d, wound) { const a = d / 0.0155; for (const w of wheels) { w.rotation.set(0, 0, PI / 2); w.rotateY(a); } rods.forEach((o, i) => { const k = a + (i > 1 ? PI / 2 : 0); o.position.y = 0.0155 + Math.sin(k) * 0.008; o.position.z = (i % 2 ? 1 : -1) * 0.066 + Math.cos(k) * 0.008; }); key.rotation.x = -wound * 9; } };
}

/** The gap in the foundation, and the room behind it */
export class Under extends Toy {
  constructor(level) {
    super(level, 'under'); level.under = this; const K = level.hut; this.k = 0; this.fire = { value: 1 }; this.stands = true; this.exit = 'Crawl back out'; this.way = K.yaw + PI / 2; /* out of the gap */
    this.door = K.world(HUT.X + 0.02, 0.16, GAP.z); this.out = K.world(HUT.X + 0.62, 0, GAP.z); this.view = { yaw: K.yaw + Math.atan2(-1, 0.34), pitch: 0.11, dist: 2.05, fov: 52, below: true, look: new V() };
    this.nuts = [[1.5, -0.1, 0], [1.9, 0.34, 0], [2.3, -0.45, 1], [1.05, 0.5, 1], [2.62, 0.2, 0]].map(([x, z, kind]) => ({ x, z, vx: 0, vz: 0, kind, r: kind ? 0.006 : 0.016, a: x * 5 }));
  }
  get has() { const G = this.game; return G.pockets.has('loco') || G.past.has('loco'); }
  get wide() { return this.game.who === 'tabby'; }
  at(x, y, z, out = new V()) { return out.copy(this.level.hut.world(x, y, z)); }

  /** It is only built when she crawls in for the first time */
  #build() {
    if (this.room) return; const L = this.level, K = L.hut, g = (this.room = new THREE.Group()), R = rng(77), mats = [0, 1, 2].map((k) => surface(k, this.fire)), bag = [[], [], []]; g.position.copy(K.o); g.rotation.y = K.yaw; L.scene.add(g);
    const add = (k, geo) => { const n = geo.index ? geo.toNonIndexed() : geo; n.deleteAttribute('uv'); bag[k].push(n); }, W = X1 - X0, D = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
    const earth = new THREE.PlaneGeometry(W + 0.4, D + 0.4, 90, 50).rotateX(-PI / 2), P = earth.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + cx, z = P.getZ(i) + cz, edge = Math.min(x - X0, X1 - x, z - Z0, Z1 - z); P.setXYZ(i, x, LOW + Math.sin(x * 3.1 + z * 2) * 0.008 + Math.sin(z * 5.3 - x * 4) * 0.007 + smooth(0.3, -0.05, edge) * 0.09, z); } earth.computeVertexNormals(); add(0, earth);
    add(2, put(new THREE.PlaneGeometry(W + 0.4, D + 0.4).rotateX(PI / 2), cx, HIGH, cz)); for (const x of [-0.6, 0.55, 1.62, 2.72]) add(2, put(new THREE.BoxGeometry(0.12, 0.1, D + 0.4), x, HIGH - 0.045, cz));
    // Walls of field stones, with the gap in the one on the right
    const wall = (ax, az, bx, bz, hole) => { const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len; for (let c = 0; c < 4; c++) for (let t = c % 2 ? -0.12 : 0; t < len;) { const w = R.range(0.24, 0.46), h = 0.205, m = t + w / 2, x = ax + ux * m, z = az + uz * m; t += w * 0.94; let [w2, x2, z2] = [w, x, z]; if (hole && c < 2) { const a = z - w / 2, b = z + w / 2, h0 = GAP.z - GAP.w / 2 - 0.02, h1 = GAP.z + GAP.w / 2 + 0.02; if (b > h0 && a < h1) { const left = h0 - a, right = b - h1; if (Math.max(left, right) < 0.06) continue; if (left > right) { w2 = left; z2 = a + left / 2; } else { w2 = right; z2 = b - right / 2; } } } add(1, put(lump(w2, h, 0.24, R() * 50), x2, LOW + 0.08 + c * 0.185, z2, Math.atan2(-uz, ux) + R.range(-0.05, 0.05))); } };
    // Earth behind the stones, so that no light comes through where there is no gap
    const back = (w, h, x, y, z, ry) => add(0, put(new THREE.PlaneGeometry(w, h), x, y, z, ry)), TALL = HIGH - LOW, a0 = GAP.z - GAP.w / 2, a1 = GAP.z + GAP.w / 2; back(W + 0.2, TALL, cx, LOW + TALL / 2, Z0 - 0.03, 0); back(W + 0.2, TALL, cx, LOW + TALL / 2, Z1 + 0.03, PI); back(D + 0.2, TALL, X0 - 0.03, LOW + TALL / 2, cz, PI / 2); back(a0 - Z0 + 0.1, TALL, X1 + 0.03, LOW + TALL / 2, (a0 + Z0 - 0.1) / 2, -PI / 2); back(Z1 - a1 + 0.1, TALL, X1 + 0.03, LOW + TALL / 2, (a1 + Z1 + 0.1) / 2, -PI / 2); back(GAP.w, TALL - 0.36, X1 + 0.03, LOW + 0.36 + (TALL - 0.36) / 2, GAP.z, -PI / 2);
    wall(X0, Z0, X1, Z0); wall(X1, Z0, X1, Z1, true); wall(X0, Z1, X1, Z1); wall(X0, Z0, X0, Z1); for (const [x, z, r] of PIERS) for (let c = 0; c < 4; c++) add(1, put(lump(r * 1.7, 0.2, r * 1.6, R() * 50), x, LOW + 0.08 + c * 0.185, z, R() * 3));
    for (let i = 0; i < 46; i++) { const x = R.range(0, X1 - 0.1), z = R.range(Z0 + 0.1, Z1 - 0.1), s = R.range(0.012, 0.045); add(1, put(lump(s, s * 0.6, s * 0.8, R() * 50), x, LOW + s * 0.14, z, R() * 6)); }
    bag.forEach((b, k) => { const o = new THREE.Mesh(mergeGeometries(b), mats[k]); o.userData.noWall = true; o.frustumCulled = false; g.add(o); });
    // Daylight behind the gap, and the light between the boards standing in the dust
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7).rotateY(-PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.85, 2.3), fog: false })); sky.position.set(X1 + 0.2, LOW + 0.2, GAP.z); g.add(sky);
    const rays = []; for (let k = 0; k < 13; k++) { const a = 0.12 + 0.88 * smooth(0.3, 0.75, hash(k)); if (a < 0.3) continue; const o = new THREE.PlaneGeometry(W, HIGH - LOW, 1, 1).translate(cx, (HIGH + LOW) / 2, -1.5 + 0.2 * k); rays.push(o); }
    const beam = new THREE.Mesh(mergeGeometries(rays), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uGlow: this.fire, uT: (this.clock = { value: 0 }) }, vertexShader: 'varying vec3 vP; varying vec3 vW; void main(){ vP = position; vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uGlow; uniform float uT; varying vec3 vW; ${GLSL.replace('varying vec3 vN;', '')} void main(){ float k = floor((vP.z + 1.5)/.2 + .5), h = (${HIGH.toFixed(2)} - vP.y)/${(HIGH - LOW).toFixed(2)}; float a = smoothstep(.3,.75,h1(k))*(.1 + .9*smoothstep(.3,.62,n3(vec3(vP.x*1.7, k*5., 2.))))*(1. - h*.8)*(.55 + .7*n3(vec3(vP.x*5. + uT*.05, vP.y*6. - uT*.04, k*3.)))*smoothstep(.55, 1.7, distance(vW, cameraPosition)); gl_FragColor = vec4(vec3(1.,.56,.26)*a*.105*uGlow, 1.); }` })); beam.userData.noWall = true; beam.renderOrder = 3; g.add(beam);
    // What has come through the floor in all these years: shavings, hazelnuts, buttons, a pencil
    const std = (color, rough = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rough, envMap: L.env, envMapIntensity: 0.25, side: THREE.DoubleSide }), curl = []; for (let i = 0; i < 70; i++) { const r = R.range(0.008, 0.016), c = new THREE.CylinderGeometry(r, r * 0.8, R.range(0.008, 0.014), 12, 1, true, 0, R.range(3.4, 5.9)); const u = R() * 6.28, d = Math.sqrt(R()) * 0.5; curl.push(put(c, 0.95 + Math.cos(u) * d, LOW + 0.012, -0.85 + Math.sin(u) * d * 0.7, R() * 6, 0, PI / 2 * (R() < 0.7 ? 1 : 0))); } g.add(new THREE.Mesh(mergeGeometries(curl), std(0xd9b178)));
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.11, 6).rotateZ(PI / 2), std(0xc23b2a, 0.4)); pen.position.set(1.86, LOW + 0.012, -0.72); pen.rotation.y = 0.7; g.add(pen);
    const nut = new THREE.SphereGeometry(0.016, 18, 14), np = nut.attributes.position; for (let i = 0; i < np.count; i++) { const y = np.getY(i); np.setY(i, y * (y > 0 ? 1.18 : 0.9)); } nut.computeVertexNormals(); const button = new THREE.CylinderGeometry(0.019, 0.019, 0.006, 24), nutty = std(0x9a5a2a, 0.45), horn = [std(0xe6dfcf, 0.35), std(0x35507a, 0.35)]; this.nuts.forEach((n, i) => { n.mesh = new THREE.Mesh(n.kind ? button : nut, n.kind ? horn[i % 2] : nutty); g.add(n.mesh); });
    this.loco = locomotive(L.env); const o = this.loco.group; o.position.set(LIES[0], LOW + 0.038, LIES[1]); o.rotation.set(0, 0.95, PI / 2 - 0.12); g.add(o); g.visible = false;
  }

  target(p) { return p.pos.distanceTo(this.door) > 1.25 || p.pos.y > this.door.y + 0.5 ? null : { pos: this.door, label: this.wide && this.stuck ? 'Try it again' : 'Squeeze through the gap', range: 1.25, weight: 0.1, act: () => this.#enter(p) }; }
  #enter(p) { if (!this.wide) this.#build(); this.phase = this.wide ? 'stuck' : 'in'; this.t = 0; this.from = p.pos.clone(); this.y0 = p.pos.y; this.exit = this.wide ? 'Back out' : 'Crawl back out'; p.attach(this); this.view = null; this.game.audio.rustle(0.08); }
  get inside() { return this.phase === 'under'; }

  control(dt, p, input, mv) {
    const L = this.level, G = this.game, A = G.audio, t = (this.t += dt), S = Math.sin(this.way), C = Math.cos(this.way), spot = (d) => q.set(this.door.x + S * d, 0, this.door.z + C * d); if (this.phase !== 'under') p.happy = 1;
    if (this.phase === 'in' || this.phase === 'stuck') {
      // Up to the gap, low, and in: d is how far her middle still is from the wall
      const tab = this.phase === 'stuck', push = tab ? smooth(0.7, 1.5, t) * (1 - smooth(3.1, 3.9, t)) : smooth(0.65, 1.9, t), d = tab ? lerp(0.66, 0.36, push) + (push > 0.95 ? Math.sin(t * 15) * 0.012 : 0) : lerp(0.66, -0.2, push), u = smooth(0, 0.6, t); spot(d); const gy = L.physics.ground(this.out.x, this.out.z, this.y0 + 0.5).y; p.pos.set(lerp(this.from.x, q.x, u), damp(p.pos.y, gy - (tab ? 0 : push * 0.05), 8, dt) - (this.duck = damp(this.duck || 0, push > 0.05 ? 0.11 : 0, 7, dt)) * Math.min(1, dt * 9), lerp(this.from.z, q.z, u)); p.model.lookT.pitch = push > 0.02 ? 0.55 : 0; p.yaw = dampAngle(p.yaw, this.way + PI, 9, dt); p.pose = 'stalk'; p.hostSpeed = u < 1 ? 1.2 : tab && push > 0.95 ? 0.7 : Math.abs(push * (1 - push)) * 3; if (push > 0.3 && (tab ? t < 3.1 : true)) p.wiggle = true;
      if (push > 0.5 && (this.rub = (this.rub || 0) - dt) < 0) { this.rub = 0.34; A.rustle(0.07); }
      if (tab) { if (t > 3.95) { if (!this.stuck) { this.stuck = true; G.hud.hint('Too narrow for all that fur', 4); } A.trill(); return false; } return true; }
      if (t > 1.25 && !this.dark) { this.dark = true; G.hud.fade(true, '#120b06'); } if (t > 2.0) this.#down(p); return true;
    }
    if (this.phase === 'out') { if (t > 0.55) { this.#up(p); return false; } return true; }
    // In the room: she crawls about
    const K = L.hut, s = Math.sin(K.yaw), c = Math.cos(K.yaw), X = this.x, mx = mv.x * c - mv.z * s, mz = mv.x * s + mv.z * c, want = mv.mag > 0.05 ? 1.15 * Math.min(1, mv.mag) : 0; this.v = damp(this.v, want, 7, dt); if (want) this.face = dampAngle(this.face, Math.atan2(mx, mz), 7, dt);
    X.x += Math.sin(this.face) * this.v * dt; X.z += Math.cos(this.face) * this.v * dt; const gap = Math.abs(X.z - GAP.z) < 0.24; X.x = clamp(X.x, WALKS[0], gap ? 3.2 : WALKS[1]); X.z = X.x > WALKS[1] ? clamp(X.z, GAP.z - 0.1, GAP.z + 0.1) : clamp(X.z, WALKS[2], WALKS[3]);
    for (const [x, z, r] of this.has ? PIERS : [...PIERS, [...LIES, 0.06]]) { const dx = X.x - x, dz = X.z - z, d = Math.hypot(dx, dz), m = r + 0.15; if (d < m && d > 1e-4) { X.x = x + (dx / d) * m; X.z = z + (dz / d) * m; } }
    this.at(X.x, LOW + 0.012, X.z, p.pos); p.yaw = this.face + K.yaw; p.pose = this.v < 0.05 && p.idle > 6 ? 'loaf' : 'stalk'; p.hostSpeed = this.v; if (want) p.idle = 0;
    { /* she can look around a little, but not out through the walls */ const r = G.rig, v = this.view; r.yaw = v.yaw + clamp(wrapAngle(r.yaw - v.yaw), -0.28, 0.28); r.pitch = clamp(r.pitch, 0.02, 0.24); }
    const near = !this.has && Math.hypot(X.x - LIES[0], X.z - LIES[1]) < 0.62; if (near && G.state === 'play') G.hud.prompt('Pick up the locomotive');
    if (input.hit('act')) { if (near) this.#take(p); else { p.swat(); for (const n of this.nuts) { const dx = n.x - X.x, dz = n.z - X.z, d = Math.hypot(dx, dz); if (d < 0.5 && (dx * Math.sin(this.face) + dz * Math.cos(this.face)) / (d || 1) > 0.3) { const k = 1.1 + Math.random() * 0.6; n.vx += (dx / d) * k; n.vz += (dz / d) * k; A.tone({ f: n.kind ? 2100 : 1250, f1: n.kind ? 1700 : 900, t: 0.04, g: 0.05, type: 'triangle' }); } } } }
    if (input.hit('jump') || X.x > 3.05) { this.phase = 'out'; this.t = 0; G.hud.fade(true, '#dfe9f5'); A.rustle(0.08); } return true;
  }
  #down(p) {
    const G = this.game; this.phase = 'under'; this.dark = false; this.x = { x: 2.72, z: GAP.z }; this.face = -PI / 2; this.v = 0; this.at(this.x.x, LOW + 0.012, this.x.z, p.pos); p.yaw = this.face + this.level.hut.yaw; this.k = 1; this.room.visible = true; this.loco.group.visible = !this.has; this.view = { yaw: this.level.hut.yaw + Math.atan2(-1, 0.34), pitch: 0.11, dist: 2.05, fov: 52, below: true, look: this.at(1.75, LOW + 0.27, -0.2) }; this.cx = 1.75; { const r = G.rig, v = this.view; r.snap(p); r.yaw = v.yaw; r.pitch = v.pitch; r.dist = v.dist; r.focus.copy(v.look); } G.hud.fade(false); this.#hide(true);
    if (!G.noted('under')) { G.note('under'); G.hud.banner('Discovered', 'Under the floor', 'It is warm down here, and it smells of wood', 3.5); this.level.later(1, () => G.treat(4, 'Under the floor', p.pos.clone())); }
  }
  #take(p) { const G = this.game; this.took = this.loco.group; this.took.visible = false; const m = (this.mouth = locomotive(this.level.env).group); m.scale.setScalar(0.52); p.model.carry(m); m.rotation.y = PI / 2; m.position.y -= 0.042; G.keep('loco'); G.audio.gain(3); G.particles.sparkle(this.at(LIES[0], LOW + 0.1, LIES[1]), 16); G.treat(4, 'A tin locomotive', p.pos.clone()); G.hud.hint('A tin locomotive, with a key in its side. It must be somebody\u2019s', 4.5); }
  #up(p) { const L = this.level; this.phase = null; this.k = 0; this.#hide(false); p.pos.copy(this.out); p.pos.y = L.physics.ground(p.pos.x, p.pos.z, this.y0 + 0.6).y; p.yaw = this.way; this.view = null; L.game.rig.snap(p); L.game.rig.yaw = this.way + 0.75; L.game.hud.fade(false); }
  #hide(on) { const L = this.level; for (const o of L.outdoors()) o.visible = !on; if (this.room) this.room.visible = on; if (on) this.was = { fire: L.fire.position.clone(), color: L.fire.color.clone(), fd: L.fire.distance, ld: L.lamp.distance }; else if (this.was) { const W = this.was; L.fire.position.copy(W.fire); L.fire.color.copy(W.color); L.fire.distance = W.fd; L.lamp.distance = W.ld; this.was = null; } }
  released(p) { this.duck = 0; p.model.lookT.pitch = 0; if (this.was) this.#up(p); if (this.dark) { this.dark = false; this.game.hud.fade(false); } this.phase = null; this.v = 0; p.hostSpeed = 0; if (this.mouth) { if (p.model.held === this.mouth) p.model.carry(null); this.mouth = null; } }

  /** After the light of the level has been worked out for this frame: down here it is a different one */
  light(dt) {
    if (!this.was) return; const L = this.level, G = this.game, t = L.time, F = L.fire, M = L.lamp; L.sun.intensity = 0; L.hemi.intensity *= 0.3; L.scene.environmentIntensity *= 0.25; this.fire.value = 0.86 + 0.14 * Math.sin(t * 5.1) * Math.sin(t * 3.3 + 1) + 0.05 * Math.sin(t * 13); this.clock.value = t;
    this.at(1.7, HIGH + 0.3, -0.2, M.position); M.distance = 4; M.intensity = 1.5 * this.fire.value; this.at(X1 - 0.1, LOW + 0.3, GAP.z, F.position); F.color.setRGB(0.6, 0.8, 1.05); F.distance = 4; F.intensity = 1.1;
    this.cx = damp(this.cx, 1.75 + (this.x.x - 1.75) * 0.28, 2.5, dt); this.at(this.cx, LOW + 0.27, -0.2 + (this.x.z + 0.2) * 0.25, this.view.look);
    for (const n of this.nuts) { const dx = n.x - this.x.x, dz = n.z - this.x.z, d = Math.hypot(dx, dz); if (d < 0.13 && d > 1e-4) { n.vx += (dx / d) * this.v * dt * 14; n.vz += (dz / d) * this.v * dt * 14; } const v = Math.hypot(n.vx, n.vz); if (v > 0.01) { const f = Math.exp(-dt * (n.kind ? 4.5 : 1.5)); n.vx *= f; n.vz *= f; n.x += n.vx * dt; n.z += n.vz * dt; n.a += (v * dt) / 0.016; n.dir = Math.atan2(n.vx, n.vz); if (n.x < 0.2 || n.x > X1 - 0.17) { n.vx *= -0.5; n.x = clamp(n.x, 0.2, X1 - 0.17); } if (n.z < Z0 + 0.17 || n.z > Z1 - 0.17) { n.vz *= -0.5; n.z = clamp(n.z, Z0 + 0.17, Z1 - 0.17); } } n.mesh.position.set(n.x, LOW + n.r + 0.008, n.z); if (n.kind) n.mesh.rotation.y = n.a; else n.mesh.rotation.set(n.a, n.dir || 0, 0, 'YXZ'); }
    // He goes on carving over her head, and now and then a shaving comes through
    if (L.urs && (this.cut = (this.cut ?? 1.5) - dt) < 0) { this.cut = 0.7 + Math.random() * (Math.random() < 0.25 ? 5 : 0.8); G.audio.hiss({ f0: 760, f1: 420, t: 0.22, g: 0.03, q: 0.9 }); if (Math.random() < 0.3) { this.at(0.8 + Math.random() * 0.6, HIGH - 0.01, -0.9 + Math.random() * 0.4, tmp); G.particles.emit({ x: tmp.x, y: tmp.y, z: tmp.z, vx: 0, vy: -0.05, vz: 0, g: -0.3, drag: 1, life: 1.9, size: 0.03, r: 0.9, gr: 0.66, b: 0.38, a: 1, shape: 1, spin: 3 }); } }
    if (Math.random() < dt * 9) { this.at(0.3 + Math.random() * 2.7, LOW + 0.1 + Math.random() * 0.5, Z0 + 0.2 + Math.random() * 2.1, tmp); G.particles.emit({ x: tmp.x, y: tmp.y, z: tmp.z, vx: 0.01, vy: -0.01, vz: 0.01, life: 5, size: 0.005 + Math.random() * 0.004, r: 1.3, gr: 0.85, b: 0.5, a: 0.4 }); }
  }
}

/** Once it is back with Urs: it stands on the rug, and whoever winds it up gets to watch it go round */
export class Railway extends Toy {
  constructor(level) { super(level, 'railway'); this.s = 0.4; this.v = 0; this.wound = 0; this.runs = 0; this.pos = new V(); this.place(); }
  get here() { return this.game.past.has('loco'); }
  place() { const a = this.s / 0.68, x = 0.05 + Math.cos(a) * 0.84, z = 0.3 + Math.sin(a) * 0.43, H = this.level.hut; this.pos.copy(H.world(x, HUT.floor + 0.022, z)); this.way = H.yaw + Math.atan2(-Math.sin(a) * 0.84, Math.cos(a) * 0.43); }
  markers() { return this.here && !this.wound ? [{ pos: this.pos.clone(), label: 'The locomotive' }] : []; }
  target(p) { return !this.here || this.wound > 0 || this.level.urs.play || p.pos.distanceTo(this.pos) > 1 ? null : { pos: this.pos, label: 'Wind up the locomotive', range: 1, weight: 0.15, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.wound = 1; const A = this.game.audio; for (let i = 0; i < 5; i++) A.hiss({ f0: 2600, f1: 3100, t: 0.05, g: 0.035, q: 3, delay: 0.12 + i * 0.13 }); this.start = 0.9; if (this.runs++ < 2 && !this.game.noted('rail' + this.runs)) { this.game.note('rail' + this.runs); this.level.later(2, () => this.game.treat(2, 'It still runs', this.pos.clone())); } } }; }
  update(dt) {
    const p = this.cat, near = this.here && p.pos.distanceTo(this.pos) < 16; if (!near) { if (this.m) this.m.group.visible = false; return; } if (!this.m) { this.m = locomotive(this.level.env); this.level.scene.add(this.m.group); } this.m.group.visible = true;
    if (this.start > 0) { if ((this.start -= dt) <= 0) { this.game.audio.tone({ f: 1480, f1: 1470, t: 0.16, g: 0.035, type: 'triangle' }); this.game.audio.tone({ f: 1180, f1: 1170, t: 0.3, g: 0.035, type: 'triangle', delay: 0.17 }); } } else if (this.wound > 0) {
      // It stops in front of her paws and goes on as soon as she lets it through
      const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz), ahead = (dx * Math.sin(this.way) + dz * Math.cos(this.way)) / (d || 1), shut = d < 0.36 && ahead > 0.35 && Math.abs(p.pos.y - this.pos.y) < 0.3; this.v = damp(this.v, shut ? 0 : 0.62 * smooth(0, 0.25, this.wound), shut ? 14 : 2.5, dt); this.wound = Math.max(0, this.wound - dt / 17); if ((this.tick = (this.tick || 0) - dt) < 0) { this.tick = 0.06 + 0.07 * (1 - this.wound); this.game.audio.hiss({ f0: 3400, f1: 2600, t: 0.016, g: 0.014, q: 2 }); }
    } else this.v = damp(this.v, 0, 3, dt);
    this.s += this.v * dt; this.place(); this.m.roll(this.s, this.wound); const g = this.m.group; g.position.copy(this.pos); g.rotation.y = this.way;
  }
}
