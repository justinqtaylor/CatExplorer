import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';
import { Figure, fetchFigure } from '../../ship/figure.js';
import BRIDGE from '../data/bridge.webp';
import GARDEN from '../data/garden.webp';
import GALLEY from '../data/galley.webp';

// What is behind the panes she knocks on: the bridge, the garden and the galley, and somebody who comes to the window. It works like Juno's window (../window.js): a picture of the real room, taken from just behind the glass without anybody in it, and in front of it a real figure from on board.
// There is one small scene for all of them. Only one window at a time has somebody behind it, and only then is anything drawn. If one of these rooms changes, its picture has to be taken again.

const V = THREE.Vector3, M4 = THREE.Matrix4, v = new V(), w = new V(), v4 = new THREE.Vector4(), all = new M4(), crop = new M4(), TIP = new THREE.Euler(), T30 = Math.PI / 6;
/** A place on one of her twelve sides: x to the right of somebody who floats in front of it, y up, z how far from the middle */
export const place = (side, x, y, z, out = new V()) => { const s = Math.sin(side * T30), c = Math.cos(side * T30); return out.set(s * z + c * x, y, c * z - s * x); };
/** The glass of the bridge leans in: how far from the middle it is at this height */
const LEAN = Math.atan2(2.711, 4.8), glass = (y) => 12.93 - (y - 29.2) * Math.tan(LEAN);
const ROOM = /* glsl */`
uniform sampler2D tRoom; uniform float uLit; uniform vec3 uTint, uFrom; uniform vec2 uWay, uHigh; varying vec3 vP;
vec3 turned(vec3 p) { return vec3(p.x*uWay.y - p.z*uWay.x, p.y, p.x*uWay.x + p.z*uWay.y); }
void main() {
  vec3 o = turned(cameraPosition), d = turned(normalize(vP - cameraPosition)); d.z = min(d.z, -1e-3); if (abs(d.y) < 1e-3) d.y = d.y < 0. ? -1e-3 : 1e-3; vec3 a = o + d*((uFrom.z - o.z)/d.z); float m = (1.1 - a.z)/d.z;
  m = min(m, max(0., ((d.y < 0. ? uHigh.x : uHigh.y) - a.y)/d.y));
  float A = dot(d.xz, d.xz), B = dot(a.xz, d.xz), C = dot(a.xz, a.xz), D = B*B - A*(C - 14.4), E = B*B - A*(C - 166.); if (D > 0. && -B - sqrt(D) > 0.) m = min(m, (-B - sqrt(D))/A); if (E > 0.) m = min(m, (-B + sqrt(E))/A);
  vec3 x = a + d*max(m, .02) - uFrom; vec2 p = x.xy/max(-x.z, .02)/1.1918; p.x /= 1.42222;
  gl_FragColor = vec4(texture2D(tRoom, clamp(p*.5 + .5, .002, .998)).rgb*uTint*uLit, 0.); // nothing in the alpha: what stands in front of the room can be told from it by that
}`;
const PANE = /* glsl */`
uniform sampler2D tIn; uniform mat4 uSeen; uniform float uOn; uniform vec3 uN; varying vec3 vP; varying vec2 vQ;
#ifdef MIST
uniform vec3 uWipe[12]; uniform float uAge, uWide;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
#endif
void main() {
  vec4 c = uSeen*vec4(vP, 1.); vec2 u = clamp(c.xy/c.w*.5 + .5, .001, .999); vec3 g = texture2D(tIn, u).rgb; float face = abs(dot(normalize(cameraPosition - vP), uN)), a = uOn;
  g = g*.93 + vec3(.020, .026, .034)*(1. - face)*2.;
#ifdef ROUND
  float r = length(vQ); g *= .77*smoothstep(1., .9, r) + .23; a *= smoothstep(1., .985, r);
#endif
#ifdef MIST
  float d = 9.; for (int i = 0; i < 11; i++) { vec3 p = uWipe[i], q = uWipe[i + 1]; if (uAge < p.z || q.z <= p.z) continue; vec2 e = (q.xy - p.xy)*clamp((uAge - p.z)/(q.z - p.z), 0., 1.), w = vQ - p.xy; d = min(d, length(w - e*clamp(dot(w, e)/max(dot(e, e), 1e-6), 0., 1.))); }
  float n = soft(vQ*34.)*.6 + soft(vQ*90.)*.4, w = smoothstep(uWide, uWide*.55, d + (n - .5)*.05), s = textureLod(tIn, u, 4.6).a;
  g = mix(vec3(.030, .016, .036), g + vec3(.10, .07, .12)*(1. - w)*.5, w); a *= max(w, s*.55); // where nobody has wiped it one only sees that somebody is there
#endif
  gl_FragColor = vec4(g, a);
}`;
/** The curtain of a cabin: folds, the light behind it, and the shadow of whoever got up */
const CLOTH = /* glsl */`
uniform float uOn, uLit, uUp, uT; varying vec3 vP; varying vec2 vQ;
void main() {
  float r = length(vQ), x = vQ.x + .02*sin(vQ.y*5. + uT*.8), f = .5 + .5*sin(x*25. + 1.3*sin(x*7.) + .5*sin(vQ.y*2.2)); f = mix(f, .5 + .5*sin(x*61.), .16);
  vec2 h = vQ - vec2(.10 + .015*sin(uT*1.1), -1.05 + uUp); float head = length(h*vec2(1.12, .92)) - .36, neck = max(abs(h.x) - .16, h.y), body = length(max(abs(h - vec2(0., -.98)) - vec2(.42, .30), 0.)) - .28; float s = smoothstep(.10, -.06, min(head, min(neck, body)));
  vec3 lamp = vec3(1., .56, .24)*(.55 + .45*exp(-dot(vQ - vec2(-.35, .35), vQ - vec2(-.35, .35))*1.4)); vec3 g = vec3(.012, .016, .026)*(.4 + f) + lamp*vec3(.62, .60, .80)*(.30 + .70*f*f)*uLit*(1. - s*.80);
  g *= .77*smoothstep(1., .9, r) + .23; gl_FragColor = vec4(g, uOn*smoothstep(1., .985, r));
}`;
const PASS = 'varying vec3 vP; varying vec2 vQ; void main(){ vP = (modelMatrix*vec4(position, 1.)).xyz; vQ = uv; gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }';
const wood = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });

/** Who comes to which window. from: where the picture was taken. at: where on the glass she knocks. eyes: about where the face is going to be. moves(k, t, dt, gone): t since the knock, gone from 0 to 1 while they leave again */
const ROOMS = {
  bridge: { who: 'captain', side: 0, pic: BRIDGE, from: [0, 31.7, 11.2], high: [29.6, 33.4], tint: [1.35, 1.25, 1.12], light: [1.5, 3.0, 2.6, 2.6], at: [-0.1, 31.0], eyes: [0.16, 31.52, 11.5], lit: 0.5,
    moves(k, t, dt, gone) {
      const f = k.f, come = smooth(0.9, 2.9, t) * (1 - gone), x = 0.18, z = 9.7 + 1.44 * come, y = k.eyes.y - f.S.eyes.y + Math.sin(k.t * 0.5) * 0.02; place(0, x, y, z, f.pos); f.yaw = 0; f.free = 1; f.tip.setFromEuler(TIP.set(0.10 * (1 - come) + 0.04, 0, Math.sin(k.t * 0.37) * 0.03)); f.glad = t > 3.4 ? 0.9 : 0.1; f.wonder = t < 3 ? 0.6 : 0.15;
      if (come > 0.55) { const h = 1.30, r = glass(y + h) - 0.05; const A = (k.A ||= { at: new V(), z: new V(0.10, Math.cos(LEAN), -Math.sin(LEAN)), y: new V(0, -Math.sin(LEAN), -Math.cos(LEAN)) }); A.at.set(-0.27, h - 0.05, r - z - 0.035); f.arms.R = A; f.curl.R = [0.04, 0.1, 0.75]; } else f.arms.R = null; k.lit = smooth(0.45, 0.6, t) * 0.55 + smooth(0.8, 1.4, t) * 0.45;
    } },
  garden: { who: 'hana', side: 0, pic: GARDEN, from: [0, 24, 12.2], high: [22, 28.6], tint: [1.5, 1.5, 1.5], light: [1.0, 3.6, 2.6, 1.3], at: [0.85, 23.75], eyes: [0.86, 23.86, 12.5], lit: 0,
    moves(k, t, dt, gone) {
      const f = k.f, come = smooth(0.5, 1.9, t) * (1 - gone), z = 11.2 + 1.24 * come, y = k.eyes.y - f.S.eyes.y + Math.sin(k.t * 0.5) * 0.015, U = k.U; place(0, 0.88, y, z, f.pos); f.yaw = 0; f.free = 1; f.tip.setFromEuler(TIP.set(0.05, 0, Math.sin(k.t * 0.41) * 0.03)); f.glad = t > 1.6 ? 1.2 : 0.2; f.wonder = 0.4; k.lit = 1;
      const T0 = 2.0, w = clamp((t - T0) / 2.5); U.uAge.value = t - T0; U.uWide.value = 0.135 * (1 - gone); const A = (k.A ||= { at: new V(), z: new V(0.12, 1, 0.12), y: new V(0, 0.12, -1), quick: true }); if (t > 1.6 && w < 1) { const [px, py] = k.wipe(clamp(t - T0, 0, 2.5)); A.at.set(px - 0.88, py - y - 0.09, 12.95 - z - 0.03); f.arms.R = A; f.curl.R = [0.05, 0.1, 0.5]; }
      else if (t > 5 && t < 7.4 && !gone) { const x = Math.sin((t - 5) * 7.5); A.at.set(-0.24 + 0.06 * x, f.S.eyes.y - 0.02, 0.26); A.z.set(0.30 * x, 1, 0.06); A.y.set(0, 0.1, -1); f.arms.R = A; f.curl.R = [0.08, 0.1, 0.6]; } else f.arms.R = null; if (t < T0) A.z.set(0.12, 1, 0.12);
    } },
  galley: { who: 'renzo', side: -2, pic: GALLEY, from: [-1.9, 19.96, 12.2], high: [18.4, 21.4], tint: [1.55, 1.36, 1.14], light: [0.9, 5.2, 3.4, 1.0], at: [-1.9, 19.96], eyes: [-1.88, 19.98, 12.4], lit: 1,
    moves(k, t, dt, gone) {
      const f = k.f, come = smooth(0.9, 2.0, t) * (1 - gone), z = 11.5 + 0.76 * come, y = k.eyes.y - f.S.eyes.y + Math.sin(k.t * 0.55) * 0.01; place(-2, -1.87, y, z, f.pos); f.yaw = -2 * T30; f.free = 1; f.tip.setFromEuler(TIP.set(0.06, 0, Math.sin(k.t * 0.4) * 0.03)); f.glad = t > 3 ? 1 : 0; f.wonder = t < 3 ? 0.7 : 0.25; k.lit = 1;
      // The two jars in the middle go aside, each to its own side, and come back
      const go = [smooth(0.55, 1.1, t), smooth(0.95, 1.5, t)]; k.jars[1].position.x = -0.085 - 0.17 * go[0] * (1 - gone); k.jars[2].position.x = 0.085 + 0.14 * go[1] * (1 - gone); k.jars[1].rotation.y = go[0] * 1.2; k.jars[2].rotation.y = -go[1];
      // And he knocks back with a wooden spoon, as often as she did
      const up = smooth(2.4, 3.0, t) * (1 - smooth(5.8, 6.4, t)) * (1 - gone); let hit = 0; k.taps.forEach((s) => { hit = Math.max(hit, 1 - Math.abs(t - s) / 0.11); }); hit = clamp(hit); k.spoon.visible = up > 0.35; if (up > 0.02) { const A = (k.A ||= { at: new V(), z: new V(0.10, 0.10, 1), y: new V(-0.55, 0.85, 0), quick: true }); A.at.set(-0.175, f.S.eyes.y - 0.095 - 0.20 * (1 - up), 0.375 + 0.055 * hit); f.arms.R = A; f.curl.R = [1.15, 0.9, 0.05]; } else f.arms.R = null;
    },
    /** The spoon goes where the hand really is */
    after(k) { const S = k.spoon; if (S.visible) k.f.local(k.f.joint('R_Hand', v), S.position).add(w.set(0.030, 0.004, 0.155)); }
  },
};

export class Behind {
  constructor(level) { this.level = level; this.now = null; this.rooms = {}; this.made = false; }
  async load(r) {
    const L = this.level, low = L.game.settings.quality === 'low', S = (this.scene = new THREE.Scene()); this.low = low; this.U = { tRoom: { value: null }, uLit: { value: 0 }, uTint: { value: new V() }, uFrom: { value: new V() }, uWay: { value: new THREE.Vector2() }, uHigh: { value: new THREE.Vector2() } };
    const room = new THREE.Mesh(new THREE.BoxGeometry(400, 400, 400), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: PASS, fragmentShader: ROOM, uniforms: this.U })); room.renderOrder = -9; room.frustumCulled = false; S.add(room);
    this.lamps = [new THREE.HemisphereLight(0xffe6c8, 0x8a7a66, 1), new THREE.DirectionalLight(0xffd9a8, 1), new THREE.DirectionalLight(0xffcf98, 1), new THREE.DirectionalLight(0xdce6f4, 1)]; S.add(...this.lamps); /* the same kinds and as many as behind Juno's window: so nothing has to be compiled anew for the figures */
    const n = L.photo ? 1024 : low ? 512 : 768; this.rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.eye = new THREE.PerspectiveCamera(); this.eye.matrixAutoUpdate = false; this.seen = { value: new M4() };
    const pics = await Promise.all(Object.values(ROOMS).map(async (o) => { const [pic] = await Promise.all([fetch(o.pic).then((x) => x.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', imageOrientation: 'flipY' })), fetchFigure(o.who, r, true)]); return pic; }));
    for (const [i, [id, o]] of Object.entries(ROOMS).entries()) {
      const k = (this.rooms[id] = { ...o, id, t: 0, light: o.light, on: 0, stage: new THREE.Group(), eyes: place(o.side, ...o.eyes) }); k.map = new THREE.Texture(pics[i]); k.map.flipY = false; k.map.colorSpace = THREE.SRGBColorSpace; k.map.needsUpdate = true; r.initTexture(k.map);
      k.f = new Figure(o.who); k.f.play('rest', true); k.f.low(low); k.stage.add(k.f.group); k.stage.visible = false; S.add(k.stage); this[id](k); k.pane.visible = false; k.pane.userData.noWall = true; k.pane.renderOrder = 2; L.scene.add(k.pane);
    }
    // Everything is compiled and on the graphics card before anybody knocks, so that nothing stutters then
    const big = L.game.composer?.renderTarget1, old = r.getRenderTarget(), into = async (to, what, scene) => { r.setRenderTarget(to); const wait = r.compileAsync(what, L.game.camera, scene); r.setRenderTarget(old); await wait; };
    for (const k of Object.values(this.rooms)) {
      const maps = new Set(); k.stage.traverse((o) => { for (const m of o.material ? [o.material].flat() : []) for (const n of ['map', 'normalMap', 'alphaMap']) if (m[n]) maps.add(m[n]); }); for (const m of maps) r.initTexture(m);
      k.stage.visible = true; await into(this.rt, k.stage, S); if (big) await into(big, k.pane, L.scene); k.stage.visible = false;
      this.open(k.id); k.moves(k, 9, 0.01, 0); k.f.update(0.01); this.eye.matrixWorld.identity(); const cull = []; k.stage.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } }); r.setRenderTarget(this.rt); r.render(S, this.eye); r.setRenderTarget(old); for (const o of cull) o.frustumCulled = true; k.stage.visible = false; k.pane.visible = false; this.now = null;
    }
    this.made = true;
  }
  #glass(k, geo, defines, more = {}) { k.U = { tIn: { value: this.rt.texture }, uSeen: this.seen, uOn: { value: 0 }, uN: { value: new V(Math.sin(k.side * T30), 0, Math.cos(k.side * T30)) }, ...more }; k.pane = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: PASS, fragmentShader: PANE, uniforms: k.U, defines, transparent: true, depthWrite: false })); }
  /** Three sides of the bow, as far as they are of glass */
  bridge(k) {
    const L_ = Math.hypot(2.711, 4.8), T = Math.tan(Math.PI / 12), p = [], ix = [], up = [Math.cos(LEAN), -Math.sin(LEAN)], n = [Math.sin(LEAN), Math.cos(LEAN)]; k.rim = []; for (const s of [-1, 0, 1]) { const b = p.length / 3; for (const [l, half] of [[0.96, 12.65 * T], [L_ - 0.31, 10.44 * T]]) for (const x of [-half, half]) { place(s, x, 29.2 + up[0] * l - n[0] * 0.02, 12.95 + up[1] * l - n[1] * 0.02, v); p.push(v.x, v.y, v.z); k.rim.push(v.clone()); } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(ix); g.computeBoundingSphere(); this.#glass(k, g, {}); k.U.uN.value.set(0, Math.sin(LEAN), Math.cos(LEAN));
  }
  /** One of the two tall panes. It is fogged up: the air in the garden is warm and damp */
  garden(k) {
    const w = 0.61, y0 = 22.76, y1 = 26.55 /* below the second bar */, x = 0.85, z = 12.985, g = new THREE.PlaneGeometry(w * 2, y1 - y0); g.translate(0, (y0 + y1) / 2, 0); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) + x, P.getY(i)); g.translate(x, 0, z);
    const way = [], N = 11; for (let i = 0; i <= N; i++) { const s = i / N, e = 1 - Math.abs(s - 0.5) * 0.5; way.push(new V(0.87 + (i % 2 ? 1 : -1) * 0.23 * e, 24.10 - s * 0.50, s * 2.4)); } k.wipe = (t) => { let i = 1; while (i < N && way[i].z < t) i++; v.lerpVectors(way[i - 1], way[i], clamp((t - way[i - 1].z) / (way[i].z - way[i - 1].z))); return [v.x, v.y]; };
    k.rim = [[-1, y0], [1, y0], [1, y1], [-1, y1]].map(([s, y]) => new V(x + s * w, y, z)); this.#glass(k, g, { MIST: 1 }, { uWipe: { value: way }, uAge: { value: -1 }, uWide: { value: 0 } });
  }
  /** A round window with the shelf of the cook in front of it. His jars stand there */
  galley(k) {
    const R = 0.336, g = new THREE.CircleGeometry(R, 48), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 2 - 1, U.getY(i) * 2 - 1); this.#glass(k, g, { ROUND: 1 }); const at = place(-2, -1.9, 19.96, 12.998); k.pane.position.copy(at); k.pane.rotation.y = -2 * T30; k.rim = Array.from({ length: 12 }, (_, i) => place(-2, -1.9 + Math.cos(i * T30) * R * 1.03, 19.96 + Math.sin(i * T30) * R * 1.03, 12.998));
    const shelf = new THREE.Group(); place(-2, -1.9, 19.96, 12.70, shelf.position); shelf.rotation.y = -2 * T30; k.stage.add(shelf); const add = (geo, m, x, y, z, to = shelf) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; }, oak = wood(0x9a5a28, 0.6), cork = wood(0xb58a5c, 0.95); add(new THREE.BoxGeometry(1.6, 0.028, 0.24), oak, 0, -0.165, -0.01); add(new THREE.BoxGeometry(1.6, 0.028, 0.24), oak, 0, 0.215, -0.01); add(new THREE.CylinderGeometry(0.006, 0.006, 1.6, 8).rotateZ(Math.PI / 2), wood(0x2a2a2c, 0.5), 0, -0.118, -0.115); add(new THREE.CylinderGeometry(0.40, 0.40, 0.30, 48, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb9ab95, roughness: 0.85, side: THREE.BackSide }), 0, 0, 0.13);
    const body = new THREE.LatheGeometry([[0, 0], [0.050, 0], [0.056, 0.006], [0.056, 0.105], [0.050, 0.122], [0.040, 0.130], [0.040, 0.142]].map(([x, y]) => new THREE.Vector2(x, y)), 28), lid = new THREE.LatheGeometry([[0.041, 0.128], [0.047, 0.138], [0.048, 0.160], [0.043, 0.168], [0, 0.169]].map(([x, y]) => new THREE.Vector2(x, y)), 24), tag = new THREE.CylinderGeometry(0.0568, 0.0568, 0.050, 20, 1, true, -0.8, 1.6);
    k.jars = [[-0.380, 0x7a3a1c], [-0.085, 0xb8895a], [0.085, 0x8d8f4e], [0.355, 0x55301e]].map(([x, c]) => { const j = new THREE.Group(); j.position.set(x, -0.150, 0.01); shelf.add(j); add(body, wood(c, 0.35), 0, 0, 0, j); add(lid, cork, 0, 0, 0, j); add(tag, wood(0xe6dcc0, 0.9), 0, 0.055, 0, j); return j; });
    const s = (k.spoon = new THREE.Group()); add(new THREE.CylinderGeometry(0.0075, 0.0060, 0.20, 10).rotateX(Math.PI / 2), wood(0xc08a50, 0.7), 0, 0, 0.0, s); add(new THREE.SphereGeometry(0.026, 18, 12).scale(1, 0.42, 1.35), wood(0xc08a50, 0.7), 0, 0, 0.125, s); s.visible = false; k.f.group.add(s); k.taps = [4.2, 4.48, 4.76];
  }
  /** Somebody comes to the window */
  open(id) { const k = this.rooms[id], U = this.U; this.now = k; k.t = 0; k.gone = 0; k.leaves = false; k.on = 0; k.stage.visible = true; k.pane.visible = true; U.tRoom.value = k.map; U.uTint.value.set(...k.tint); U.uFrom.value.set(...k.from); U.uWay.value.set(Math.sin(k.side * T30), Math.cos(k.side * T30)); U.uHigh.value.set(...k.high); const [h, a, b, c] = this.lamps; place(k.side, -1.6, 2.3, -2.2, a.position); place(k.side, 2.2, 1.5, -1.7, b.position); place(k.side, 0.5, 0.6, 3, c.position); k.f.done = false; k.f.smile = 0; this.drawn = false; return k; }
  leave() { if (this.now) this.now.leaves = true; }
  update(dt, cat) {
    const k = this.now; if (!k) return; k.t += dt; if (k.leaves) { k.gone = Math.min(1, k.gone + dt / 1.5); if (k.gone >= 1) k.on = damp(k.on, 0, 7, dt); } else k.on = damp(k.on, 1, k.id === 'bridge' ? 14 : 6, dt); k.f.look = cat; k.moves(k, k.t, dt, k.gone < 1 ? smooth(0, 1, k.gone) : 1); if (k.gone > 0.5) k.lit *= k.id === 'bridge' ? 2 * (1 - k.gone) : 1; k.f.update(dt); k.after?.(k); k.U.uOn.value = k.on; this.U.uLit.value = k.lit; k.light.forEach((x, i) => { this.lamps[i].intensity = x * (i === 3 ? 0.4 + 0.6 * k.lit : k.lit); });
    if (k.leaves && k.gone >= 1 && k.on < 0.02) { k.stage.visible = false; k.pane.visible = false; this.now = null; }
  }
  /** The view of the big camera, cut down to the pane. Called right before the big picture is drawn */
  see(r, camera) {
    const k = this.now; if (!k) return; camera.updateMatrixWorld(); all.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); let x0 = 1, x1 = -1, y0 = 1, y1 = -1; for (const p of k.rim) { v4.set(p.x, p.y, p.z, 1).applyMatrix4(all); if (v4.w < 0.02) { x0 = y0 = -1; x1 = y1 = 1; break; } const x = v4.x / v4.w, y = v4.y / v4.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1); if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return;
    const sx = 2 / (x1 - x0), sy = 2 / (y1 - y0), E = this.eye; crop.set(sx, 0, 0, -sx * (x0 + x1) / 2, 0, sy, 0, -sy * (y0 + y1) / 2, 0, 0, 1, 0, 0, 0, 0, 1); E.matrix.copy(camera.matrixWorld); E.matrixWorld.copy(camera.matrixWorld); E.matrixWorldInverse.copy(camera.matrixWorldInverse); E.projectionMatrix.multiplyMatrices(crop, camera.projectionMatrix); E.projectionMatrixInverse.copy(E.projectionMatrix).invert(); this.seen.value.multiplyMatrices(E.projectionMatrix, E.matrixWorldInverse);
    const old = r.getRenderTarget(), s = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, E); r.setRenderTarget(old); r.shadowMap.autoUpdate = s;
  }
}

/** The window of a cabin, with its curtain closed and nobody up */
export function curtain(side, x, y, z = 12.998) { const g = new THREE.CircleGeometry(0.336, 48), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 2 - 1, U.getY(i) * 2 - 1); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: PASS, fragmentShader: CLOTH, transparent: true, depthWrite: false, uniforms: { uOn: { value: 1 }, uLit: { value: 0 }, uUp: { value: -0.6 }, uT: { value: 0 } } })); place(side, x, y, z, m.position); m.rotation.y = side * T30; m.userData.noWall = true; m.renderOrder = 2; return m; }
