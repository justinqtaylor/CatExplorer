import * as THREE from 'three';
import { LOOK } from './matter.js';
import { LIGHT, brightAt } from './light.js';
import { clamp, damp, dampAngle, rng } from '../../core/util.js';

// The visitors. Twelve figures in winter clothes (tools/people/crowd.py), drawn many times over, each time with other colors. How they move was recorded from real people (Microsoft Rocketbox, MIT).
// Every frame the bones of whoever can be seen are worked out here and handed to the graphics card in one small picture, a row for each person. Where they stand and walk is in visitors.js.

const BASE = import.meta.env.BASE_URL + 'photo/market/', NB = 22, WIDE = NB * 3 + 7, Q = THREE.Quaternion, V3 = THREE.Vector3;
export const B = { pelvis: 0, spine: 1, spine1: 2, chest: 3, neck: 4, head: 5, L: { clav: 6, up: 7, lo: 8, hand: 9 }, R: { clav: 10, up: 11, lo: 12, hand: 13 } };
let stock = null;

/** Numbers that were stored as steps from one to the next, first bytes first */
function undo(raw, off, n, w, T) {
  const k = T.BYTES_PER_ELEMENT, out = new T(n * w), src = new Uint8Array(raw, off, n * w * k), lim = 256 ** k, half = T === Int8Array ? 128 : T === Int16Array ? 32768 : 0;
  for (let c = 0; c < w; c++) { const p = c * k * n, q = p + n; let v = 0; for (let i = 0; i < n; i++) { v = (v + src[p + i] + (k > 1 ? src[q + i] << 8 : 0)) % lim; out[i * w + c] = half && v >= half ? v - lim : v; } } return out;
}
export async function fetchCrowd(renderer, S) {
  const raw = await new Response((await fetch(BASE + 'crowd.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), hn = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hn))), at = 4 + hn, U8 = Uint8Array, I8 = Int8Array, U16 = Uint16Array;
  const lod = (o) => { const n = o.n, g = new THREE.InstancedBufferGeometry(), a = (d, w, norm) => new THREE.BufferAttribute(d, w, norm), get = (k, w, T) => undo(raw, at + o[k], n, w, T), m = get('mat', 2, U8), j = get('j', 4, U8), w = get('w', 3, U8); g.setAttribute('position', a(get('pos', 3, U16), 3, true)); g.setAttribute('normal', a(get('nor', 3, I8), 3, true)); g.setAttribute('uv', a(get('uv', 2, U16), 2, true)); g.setAttribute('what', a(m, 2, false)); g.setAttribute('bone', a(j, 4, false)); g.setAttribute('pull', a(w, 3, true)); if (o.jaw != null) { g.setAttribute('jaw', a(get('jaw', 3, I8), 3, true)); g.setAttribute('shut', a(get('blink', 3, I8), 3, true)); } g.setIndex(a(undo(raw, at + o.index, o.tris * 3, 1, U16), 1)); return g; };
  const people = head.people.map((p) => ({ ...p, H: Float32Array.from(p.head), near: lod(p.near), far: lod(p.far), bind: Float32Array.from(p.bind), palm: p.hand.map((h) => new Q().fromArray(h)) }));
  const clips = Object.fromEntries(head.clips.map((c) => { const q = undo(raw, at + c.q, c.n, NB * 4, Int16Array), p = undo(raw, at + c.p, c.n, 3, Int16Array); return [c.name, { n: c.n, fps: c.fps, go: c.go, q: Float32Array.from(q, (v) => v / 32767), p: Float32Array.from(p, (v) => v / 8192), time: (c.n - 1) / c.fps }]; }));
  const W = S > 600 ? 1024 : 512, H = W / 2, n = people.length, data = new Uint8Array(W * H * 4 * n); await Promise.all(people.map(async (p, i) => { const b = await createImageBitmap(await (await fetch(`${BASE}${S > 600 ? '' : 'm_'}v_${p.name}.avif`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, W, H); b.close(); data.set(g.getImageData(0, 0, W, H).data, W * H * 4 * i); }));
  const pics = new THREE.DataArrayTexture(data, W, H, n); pics.format = THREE.RGBAFormat; pics.colorSpace = THREE.SRGBColorSpace; pics.minFilter = THREE.LinearMipmapLinearFilter; pics.magFilter = THREE.LinearFilter; pics.generateMipmaps = true; pics.anisotropy = 4; pics.needsUpdate = true; renderer.initTexture(pics); pics.image.data = null; stock = { people, clips, pics, size: head.size, pieces: head.pieces };
}

function cloth(bones, near) {
  const P = stock.pieces, m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), list = (f) => P.map(f).join(','); m.envMapIntensity = 0.5; m.alphaToCoverage = true; m.defines = { ...m.defines, MK_FILL: '.60' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBones: { value: bones }, uPics: { value: stock.pics }, uTc: LOOK.uTc, uTn: LOOK.uTn, uMean: LOOK.uMean, uSee: LOOK.uSee });
    s.vertexShader = `uniform highp sampler2D uBones; attribute float row; attribute vec4 bone; attribute vec3 pull; attribute vec2 what; ${near ? 'attribute vec3 jaw, shut;' : ''} varying vec2 vUv2; varying vec3 vTint; varying float vSky, vQuilt; flat varying ivec2 vWhat; const int PART[${P.length}] = int[](${list((p) => p[0])});\nvec4 cell(int x){ return texelFetch(uBones, ivec2(x, int(row + .5)), 0); }\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `vec4 pw = vec4(pull, max(0., 1. - pull.x - pull.y - pull.z)); vec4 m0 = vec4(0.), m1 = vec4(0.), m2 = vec4(0.); for (int i = 0; i < 4; i++) { if (pw[i] < .003) continue; int b = int(bone[i] + .5)*3; m0 += pw[i]*cell(b); m1 += pw[i]*cell(b + 1); m2 += pw[i]*cell(b + 2); }
        vec3 objectNormal = normalize(vec3(dot(m0.xyz, normal), dot(m1.xyz, normal), dot(m2.xyz, normal))); int piece = int(what.x + .5), part = PART[piece]; vec4 c2 = cell(${NB * 3 + 1}); vTint = part == 0 ? vec3(1.) : cell(${NB * 3 - 1} + part).rgb; vQuilt = part == 1 ? cell(${NB * 3}).w : 0.; vWhat = ivec2(piece, int(c2.w + .5)); vSky = what.y/255.; vUv2 = uv;`)
      .replace('#include <begin_vertex>', `vec4 q4 = vec4(position*${stock.size.toFixed(3)} - vec3(${(stock.size / 2).toFixed(3)}, .1, ${(stock.size / 2).toFixed(3)}), 1.); ${near ? `q4.xyz += (jaw*cell(${NB * 3 + 2}).w + shut*cell(${NB * 3 + 3}).w)*.02;` : ''} vec3 transformed = vec3(dot(m0, q4), dot(m1, q4), dot(m2, q4));`);
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uPics, uTc, uTn; uniform vec3 uMean[29]; uniform vec3 uSee; varying vec2 vUv2; varying vec3 vTint; varying float vSky, vQuilt; flat varying ivec2 vWhat; const int LAY[${P.length}] = int[](${list((p) => p[1])}); const float SCL[${P.length}] = float[](${list((p) => p[2].toFixed(1))}), GLO[${P.length}] = float[](${list((p) => p[3].toFixed(3))}); vec2 cuv; int lay; vec4 rel;
      float grainy(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
      /** Whoever stands between the camera and the cat fades away */
      float clearOf(vec3 at){ vec3 a = uSee - cameraPosition, q = at - cameraPosition; float l = length(a), t = dot(q, a)/l, k = smoothstep(.20, .42, length(q - a*t/l)); return max(k, smoothstep(l - .5, l - .2, t))*smoothstep(.50, 1.25, length(q)); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `float show = clearOf(vMkP); if (show < .97 && show < grainy(floor(gl_FragCoord.xy))*.94 + .03) discard; lay = LAY[vWhat.x]; cuv = vUv2*8.*SCL[vWhat.x]; rel = vec4(.50196, .50196, .5, 1.); if (lay == 255) { diffuseColor.rgb = texture(uPics, vec3(vUv2, float(vWhat.y))).rgb; if (vWhat.x == 2) diffuseColor.rgb = vTint*dot(diffuseColor.rgb, vec3(.3,.6,.1))*3.2; } else { diffuseColor.rgb = vTint*texture(uTc, vec3(cuv, float(lay))).rgb/uMean[lay]; rel = texture(uTn, vec3(cuv, float(lay))); } float sky = (gl_FrontFacing ? vSky : vSky*.3)*.68 + .32; diffuseColor.rgb *= mix(.62, 1., sky);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.95 - GLO[vWhat.x]*.9, .1, 1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 a = dFdx(vViewPosition), b = dFdy(vViewPosition), x = cross(b, normal), y = cross(normal, a); if (lay != 255) { vec2 g = (rel.rg - .50196)*(lay == 10 ? 1.9 : lay == 24 ? 1.1 : .8), c = dFdx(cuv), d = dFdy(cuv); vec3 T = x*c.x + y*d.x, B = x*c.y + y*d.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); normal = normalize(normal - (T*g.x + B*g.y)*k); }
        if (vQuilt > .01) { float v = vUv2.y*8., w = fwidth(v)/vQuilt, h = pow(abs(sin(3.14159*v/vQuilt)), .45)*.0085*smoothstep(.5, .15, w) + .0022*sin(vUv2.x*8.*46. + floor(v/vQuilt)*2.3)*smoothstep(.3, .1, w); float det = dot(a, x); if (abs(det) > 1e-14) normal = normalize(abs(det)*normal + sign(det)*(dFdx(h)*x + dFdy(h)*y)); diffuseColor.rgb *= .72 + .28*smoothstep(0., .5, abs(sin(3.14159*v/vQuilt))); } }`)
      .replace('#include <aomap_fragment>', '/* out in the wide part there is snow on all sides, and it throws more light back than the coarse grid there knows of */ { float fz = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.), snow = 1. + 1.15*smoothstep(-10., -6., vMkP.z); reflectedLight.indirectDiffuse = (reflectedLight.indirectDiffuse*snow + (snow - 1.)*.0011)*sky*(1. + fz*(lay == 255 ? .1 : .7)); reflectedLight.directDiffuse *= mix(.4, 1., sky)*(1. + fz*(lay == 255 ? .1 : .4)); reflectedLight.indirectSpecular *= sky*sky; }');
  }; m.customProgramCacheKey = () => 'crowd' + near; return m;
}

const q0 = new Q(), q1 = new Q(), q2 = new Q(), qa = new Q(), v0 = new V3(), v1 = new V3(), v2 = new V3(), v3 = new V3(), v4 = new V3(), M0 = new THREE.Matrix4(), ax = new V3(), Y = new V3(0, 1, 0);
const basis = (z, y, out) => { v0.copy(z).normalize(); v1.copy(y).addScaledVector(v0, -y.dot(v0)).normalize(); ax.crossVectors(v1, v0); return out.setFromRotationMatrix(M0.makeBasis(ax, v1, v0)); };

/** Somebody at the market: which figure, in which colors, and what the body does right now */
export class Person {
  constructor(crowd, name, wear, tall = 1) {
    this.crowd = crowd; this.fig = stock.people.find((p) => p.name === name); this.i = stock.people.indexOf(this.fig); this.wear = wear; this.tall = tall; this.pos = new V3(); this.yaw = 0; this.a = null; this.b = null; this.mix = 1; this.ta = 0; this.tb = 0; this.look = null; this.heed = 0; this.gy = 0; this.gx = 0; this.talk = 0; this.eye = 1 + Math.random() * 3; this.G = new Float32Array(NB * 4); this.H = new Float32Array(NB * 3); this.arms = {}; this.reach = { L: 0, R: 0 }; this.on = true; this.lean = 0; this.seed = Math.random() * 99; const s = this.fig.woman ? 'f' : 'm'; this.sex = s; this.own = 0.92 + Math.random() * 0.16;
  }
  /** Goes over into another movement. `now`: at once */
  play(name, now = false, from) { const c = stock.clips[this.sex + name] || stock.clips[name]; if (this.b === c) return; this.a = now ? null : this.b; this.ta = this.tb; this.b = c; this.tb = from ?? Math.random() * c.time; this.mix = this.a ? 0 : 1; this.now = name; if (now) this.a = null; }
  get step() { return this.b.go * this.scale; } get scale() { return (this.fig.H[1] / 0.9) * this.tall; }
  /** dt: seconds, way: metres walked since the last time, which move the feet */
  tick(dt, way = 0) {
    const f = (c, t) => (c.go ? t + (way / (c.go * this.scale)) * c.time : t + dt * this.own); this.tb = f(this.b, this.tb) % this.b.time; if (this.a) { this.ta = f(this.a, this.ta) % this.a.time; this.mix += dt / 0.38; if (this.mix >= 1) { this.mix = 1; this.a = null; } }
    this.eye -= dt; if (this.eye < -0.15) this.eye = 1.6 + Math.random() * 3.6; this.heed = damp(this.heed, this.look ? 1 : 0, 3, dt); for (const s of ['L', 'R']) this.reach[s] = damp(this.reach[s], this.arms[s] ? 1 : 0, 5, dt);
  }
  #sample(c, t, w, first) {
    const G = this.G, x = clamp(t / c.time) * (c.n - 1), i = Math.min(c.n - 2, Math.floor(x)), f = x - i, A = c.q, o = i * NB * 4, n = NB * 4, u = w * (1 - f), v = w * f; if (first) { for (let k = 0; k < n; k++) G[k] = A[o + k] * u + A[o + n + k] * v; this.py = w * (c.p[i * 3 + 1] * (1 - f) + c.p[i * 3 + 4] * f); this.px = w * (c.p[i * 3] * (1 - f) + c.p[i * 3 + 3] * f); this.pz = w * (c.p[i * 3 + 2] * (1 - f) + c.p[i * 3 + 5] * f); return; }
    for (let b = 0; b < n; b += 4) { let d = 0; for (let k = 0; k < 4; k++) d += G[b + k] * A[o + b + k]; const s = d < 0 ? -1 : 1; for (let k = 0; k < 4; k++) G[b + k] += s * (A[o + b + k] * u + A[o + n + b + k] * v); } this.py += w * (c.p[i * 3 + 1] * (1 - f) + c.p[i * 3 + 4] * f); this.px += w * (c.p[i * 3] * (1 - f) + c.p[i * 3 + 3] * f); this.pz += w * (c.p[i * 3 + 2] * (1 - f) + c.p[i * 3 + 5] * f);
  }
  #joint(b) { const p = this.fig.par[b], H = this.H, h = this.fig.H; if (p < 0) return; v0.set(h[b * 3] - h[p * 3], h[b * 3 + 1] - h[p * 3 + 1], h[b * 3 + 2] - h[p * 3 + 2]).applyQuaternion(q0.fromArray(this.G, p * 4)); H[b * 3] = H[p * 3] + v0.x; H[b * 3 + 1] = H[p * 3 + 1] + v0.y; H[b * 3 + 2] = H[p * 3 + 2] + v0.z; }
  #turn(b, q) { q0.fromArray(this.G, b * 4).premultiply(q).toArray(this.G, b * 4); }
  /** The body as it is now: turns of the bones and where the joints are, in the person's own frame. dt: since the last time it was asked */
  pose(dt) {
    const G = this.G, H = this.H, h = this.fig.H, bi = this.fig.bind, w = this.a ? this.mix * this.mix * (3 - 2 * this.mix) : 1; if (this.a) { this.#sample(this.a, this.ta, 1 - w, true); this.#sample(this.b, this.tb, w); } else this.#sample(this.b, this.tb, 1, true);
    for (let b = 0; b < NB; b++) { q1.set(-bi[b * 4], -bi[b * 4 + 1], -bi[b * 4 + 2], bi[b * 4 + 3]); q0.fromArray(G, b * 4).normalize().multiply(q1).toArray(G, b * 4); }
    this.shape?.();
    if (this.lean) { q2.setFromAxisAngle(ax.set(1, 0, 0), this.lean * 0.35); this.#turn(1, q2); q2.setFromAxisAngle(ax, this.lean * 0.7); this.#turn(2, q2); q2.setFromAxisAngle(ax, this.lean); for (const b of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]) this.#turn(b, q2); }
    const k = h[1] / 0.9; H[0] = this.px * k; H[1] = this.py * k; H[2] = this.pz * k; for (let b = 1; b < 6; b++) this.#joint(b);
    // The head turns to whatever is worth looking at, the shoulders a little
    let ty = 0, tx = 0; if (this.look) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = this.look.x - this.pos.x, dz = this.look.z - this.pos.z, x = dx * c - dz * s, z = dx * s + dz * c, y = this.look.y - this.pos.y - (H[16] + 0.1) * this.tall; this.wy = clamp(Math.atan2(x, z), -1.15, 1.15); this.wx = clamp(-Math.atan2(y, Math.hypot(x, z)), -0.35, 0.72); } ty = (this.wy || 0) * this.heed; tx = (this.wx || 0) * this.heed; const e = 1 - Math.exp(-4 * dt); this.gy += (ty - this.gy) * e; this.gx += (tx - this.gx) * e;
    if (this.heed > 0.01) { v2.set(0, 0, 1).applyQuaternion(q0.fromArray(G, 20)); const ny = Math.atan2(v2.x, v2.z), nx = -Math.asin(clamp(v2.y, -1, 1)), dy = (this.gy - ny) * this.heed, dxx = (this.gx - nx) * this.heed; q2.setFromAxisAngle(Y, dy * 0.22); for (const b of [3, 6, 7, 8, 9, 10, 11, 12, 13]) this.#turn(b, q2); q2.setFromAxisAngle(Y, dy * 0.5); this.#turn(4, q2); q2.setFromAxisAngle(Y, dy); this.#turn(5, q2); v2.set(Math.cos(this.gy), 0, -Math.sin(this.gy)); q2.setFromAxisAngle(v2, dxx * 0.45); this.#turn(4, q2); q2.setFromAxisAngle(v2, dxx); this.#turn(5, q2); for (let b = 4; b < 6; b++) this.#joint(b); }
    for (let b = 6; b < NB; b++) { if (b === 8 && this.reach.L > 0.01) this.#arm('L'); if (b === 12 && this.reach.R > 0.01) this.#arm('R'); this.#joint(b); }
  }
  /** One hand goes to a place: arms.L = { at: V3 in the own frame, z: where the fingers point, y: the back of the hand } */
  #arm(s) {
    const A = this.arms[s] || this['was' + s], I = B[s], H = this.H, h = this.fig.H, G = this.G, k = this.reach[s]; if (!A) return; this['was' + s] = A; this.#joint(I.up); const S = v2.fromArray(H, I.up * 3), rest = (a, b, o) => o.set(h[b * 3] - h[a * 3], h[b * 3 + 1] - h[a * 3 + 1], h[b * 3 + 2] - h[a * 3 + 2]), u = rest(I.up, I.lo, new V3()), f = rest(I.lo, I.hand, new V3()), L1 = u.length(), L2 = f.length(), n0 = new V3().crossVectors(u, f).normalize(), d = v3.copy(A.at).sub(S), len = clamp(d.length(), 0.1, (L1 + L2) * 0.995); d.normalize(); const side = s === 'L' ? 1 : -1, pole = v4.set(side * (A.out ?? 0.6), -1, -0.45); pole.addScaledVector(d, -pole.dot(d)).normalize(); const cos = clamp((L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), -1, 1), E = d.clone().multiplyScalar(cos).addScaledVector(pole, Math.sqrt(1 - cos * cos)), F = d.clone().multiplyScalar(len).addScaledVector(E, -L1).normalize(), n1 = new V3().crossVectors(E, F).normalize();
    const set = (b, dir, n, dir0) => { basis(dir, n, q1); basis(dir0, n0, q2); q1.multiply(q2.invert()); q0.fromArray(G, b * 4); if (q0.dot(q1) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); q0.slerp(q1, k).toArray(G, b * 4); }; set(I.up, E, n1, u); set(I.lo, F, n1, f); if (A.z) { basis(A.z, A.y, q1).multiply(q2.copy(this.fig.palm[s === 'L' ? 0 : 1]).invert()); q0.fromArray(G, I.hand * 4); if (q0.dot(q1) < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); q0.slerp(q1, k).toArray(G, I.hand * 4); } else { q0.fromArray(G, I.lo * 4).toArray(G, I.hand * 4); }
  }
  /** A place on a bone, out in the world: off is measured from the joint, in the frame of the standing figure */
  on_(b, x, y, z, out) { out.set(x, y, z).applyQuaternion(q0.fromArray(this.G, b * 4)); out.x += this.H[b * 3]; out.y += this.H[b * 3 + 1]; out.z += this.H[b * 3 + 2]; return this.world(out); }
  world(v) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), k = this.tall, x = v.x * k, z = v.z * k; return v.set(this.pos.x + x * c + z * s, this.pos.y + v.y * k, this.pos.z - x * s + z * c); }
  local(v, out) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = v.x - this.pos.x, dz = v.z - this.pos.z; return out.set(dx * c - dz * s, v.y - this.pos.y, dx * s + dz * c).divideScalar(this.tall); }
  lips(out) { return this.on_(5, 0, 0.055, 0.125, out); }
  /** Into the row of the picture that the graphics card reads */
  write(D, row, t) {
    const o0 = row * WIDE * 4, c = Math.cos(this.yaw) * this.tall, s = Math.sin(this.yaw) * this.tall, k = this.tall, G = this.G, H = this.H, h = this.fig.H, P = this.pos;
    for (let b = 0; b < NB; b++) {
      const i = b * 4, x = G[i], y = G[i + 1], z = G[i + 2], w = G[i + 3], r00 = 1 - 2 * (y * y + z * z), r01 = 2 * (x * y - z * w), r02 = 2 * (x * z + y * w), r10 = 2 * (x * y + z * w), r11 = 1 - 2 * (x * x + z * z), r12 = 2 * (y * z - x * w), r20 = 2 * (x * z - y * w), r21 = 2 * (y * z + x * w), r22 = 1 - 2 * (x * x + y * y), hx = h[b * 3], hy = h[b * 3 + 1], hz = h[b * 3 + 2], tx = H[b * 3] - (r00 * hx + r01 * hy + r02 * hz), ty = H[b * 3 + 1] - (r10 * hx + r11 * hy + r12 * hz), tz = H[b * 3 + 2] - (r20 * hx + r21 * hy + r22 * hz), o = o0 + b * 12;
      D[o] = c * r00 + s * r20; D[o + 1] = c * r01 + s * r21; D[o + 2] = c * r02 + s * r22; D[o + 3] = c * tx + s * tz + P.x; D[o + 4] = k * r10; D[o + 5] = k * r11; D[o + 6] = k * r12; D[o + 7] = k * ty + P.y; D[o + 8] = c * r20 - s * r00; D[o + 9] = c * r21 - s * r01; D[o + 10] = c * r22 - s * r02; D[o + 11] = c * tz - s * tx + P.z;
    }
    const W = this.wear, e = o0 + NB * 12, chat = this.talk > 0 ? (Math.abs(Math.sin(t * 8.1 + this.seed)) * 0.6 + Math.abs(Math.sin(t * 12.3 + this.seed * 2)) * 0.4) * this.talk : 0, extra = [W.quilt || 0, this.i, chat * 0.8, this.eye < 0 ? Math.sin(clamp(-this.eye / 0.15) * Math.PI) : 0, 0, 0, 0]; ['coat', 'trim', 'hat', 'scarf', 'legs', 'shoe', 'glove'].forEach((n, j) => { const v = W[n] || W.trim; D[e + j * 4] = v[0]; D[e + j * 4 + 1] = v[1]; D[e + j * 4 + 2] = v[2]; D[e + j * 4 + 3] = extra[j]; });
  }
}

/** Draws them all. The nearest get the fine figure */
export class Crowd {
  constructor(level, max) {
    this.level = level; this.max = max; this.list = []; this.data = new Float32Array(WIDE * max * 4); this.bones = new THREE.DataTexture(this.data, WIDE, max, THREE.RGBAFormat, THREE.FloatType); this.bones.needsUpdate = true; this.mats = [cloth(this.bones, true), cloth(this.bones, false)]; this.reachNear = 7.5; this.t = 0; this.fr = new THREE.Frustum(); this.ball = new THREE.Sphere(new V3(), 1.15); this.meshes = stock.people.map((p) => ['near', 'far'].map((k, i) => { const g = p[k], a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('row', a); const m = new THREE.Mesh(g, this.mats[i]); m.frustumCulled = false; m.visible = false; m.renderOrder = -2; m.name = 'visitors'; level.scene.add(m); return { m, a, g, n: 0 }; }));
    // A soft dark patch under everybody
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.spots = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.lean = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', this.spots); g.setAttribute('lean', this.lean); this.dark = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute vec4 at; attribute vec2 lean; varying vec2 vU; varying float vK; void main(){ vU = position.xz; vK = at.w; float s = length(lean); vec2 d = s > .001 ? lean/s : vec2(0., 1.), e = vec2(-d.y, d.x); vec2 p = d*(vU.x*(.44 + s*.9) + s*.72) + e*vU.y*.40; gl_Position = projectionMatrix*viewMatrix*vec4(at.x + p.x, at.y + .012, at.z + p.y, 1.); }', fragmentShader: 'varying vec2 vU; varying float vK; void main(){ float a = 1. - smoothstep(0., 1., length(vU)); gl_FragColor = vec4(vec3(1. - .52*a*a*(3. - 2.*a)*vK), 1.); }' })); this.dark.frustumCulled = false; this.dark.renderOrder = 2; level.scene.add(this.dark);
  }
  add(p) { p.row = this.list.length; this.list.push(p); return p; }
  /** After everybody has moved: who can be seen, how they stand, and off to the graphics card */
  update(dt, cam) {
    this.t += dt; cam.updateMatrixWorld(); this.fr.setFromProjectionMatrix(M0.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const f of this.meshes) for (const l of f) l.n = 0; let dark = 0; const way = v4;
    for (const p of this.list) {
      if (!p.on) continue; const d = p.pos.distanceTo(cam.position), B_ = this.ball; B_.center.set(p.pos.x, p.pos.y + 0.95 * p.tall, p.pos.z); const seen = this.fr.intersectsSphere(B_) || this.fr.intersectsSphere((B_.center.y -= 1.9, B_)); if (!seen || (p.rider && !p.lead.fresh)) /* the child on his shoulders is where he is: it must not stay behind in the air when he has walked out of the picture */ { p.late = (p.late || 0) + dt; p.fresh = false; continue; }
      p.late = (p.late || 0) + dt; p.skip = (p.skip || 0) + 1; if (!p.fresh || d < 9 || p.skip % (d < 18 ? 2 : 3) === p.row % 2 || p.rider || p.host) { p.pose(p.late); p.after?.(); p.write(this.data, p.row, this.t); p.late = 0; p.fresh = true; }
      const near = d < this.reachNear * (p.fine ? 1.12 : 1); p.fine = near; const l = this.meshes[p.i][near ? 0 : 1]; l.a.array[l.n++] = p.row; if (d < 22 && !p.host && p.pos.y < 0.5) { if (!p.lit || (p.lit -= dt) < 0) { p.lit = 0.4 + Math.random() * 0.3; brightAt(v0.copy(p.pos).setY(p.pos.y + 0.9), way); p.sx = damp(p.sx || 0, -way.x, 6, 0.4); p.sz = damp(p.sz || 0, -way.z, 6, 0.4); } const s = Math.hypot(p.sx, p.sz) || 1, m = Math.min(0.62, s * 0.45) / s; this.lean.array[dark * 2] = p.sx * m; this.lean.array[dark * 2 + 1] = p.sz * m; this.spots.array.set([p.pos.x, p.pos.y, p.pos.z, clamp((22 - d) / 6) * (p.tall < 0.9 ? 0.8 : 1)], dark++ * 4); }
    }
    for (const f of this.meshes) for (const l of f) { l.m.visible = l.n > 0; l.g.instanceCount = l.n; if (l.n) l.a.needsUpdate = true; } this.dark.geometry.instanceCount = dark; this.dark.visible = dark > 0; this.spots.needsUpdate = this.lean.needsUpdate = true; this.bones.needsUpdate = true;
  }
}
