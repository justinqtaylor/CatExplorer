import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, dampAngle, lerp, rng, smooth } from '../../core/util.js';
import { patch, shared } from '../../world/materials.js';
import { Islander } from '../../entities/islander.js';
import { Toy } from '../toy.js';
import { GLSL_SURF, isBig, sea } from './sea.js';
import { AT, SEA } from './layout.js';
import { SEAWALL } from './town/seawall.js';

// The sea wall in front of the Brown House, as something to do: two people sit on its edge and look out at the water, and there is room for a cat. Every wave ends at the wall. The big ones come over it.

const V = THREE.Vector3, tmp = new V(), rnd = (a, b) => a + Math.random() * (b - a), G = 7.6, N = 3;
/** The wall counts from the yard in front of the house, see there. */
const Z0 = AT.yard[1], W = { ...SEAWALL, front: SEAWALL.front + Z0, back: SEAWALL.back + Z0 };
/** Where the two of them sit, and the cat to the left of them. */
const PAIR = [28.86, 29.5], SPOT = 28.30, BURST = 32.1, SEAT = 0.39;
const LOOKS = [
  { who: 'sitterA', tone: 'fair', woman: true, stout: 0.95, size: 1.02, cut: 0.42, hair: { tint: [0.36, 0.25, 0.15], cut: 1, fringe: 0.02, bun: 0.034 }, top: { color: '#a9cdf0', print: 'dye' }, bottom: { color: '#5b7592', print: '' } },
  { who: 'sitterB', tone: 'tan', woman: true, stout: 0.85, size: 1.03, hair: { tint: [0.09, 0.055, 0.035], cut: 1, fringe: 0.02, bun: 0.042 }, top: { color: '#2f5fae', print: 'flowers' } },
];

/** What a piece of spray looks like: vD.x says which kind, 0 torn water, 1 drops, 2 mist, 3 thin veils; then how much of its life is over, a number of its own, and how high up it is. */
export const SPRAY = /* glsl */`
  uniform sampler2D uNoise; varying vec2 vQ; varying vec4 vD; varying float vA;
  void main(){
    vec2 q = vQ*2. - 1.; float r = length(q), a, light = .9; vec4 n = texture2D(uNoise, vQ*.34 + vD.z), m = texture2D(uNoise, vQ*.95 + vD.z*1.7);
    if (vD.x < .5) { float th = mix(.10, .50, vD.y); float s = (1. - r)*.85 + (n.g - .5)*1.3 + (m.g - .5)*1.3; a = smoothstep(th, th + .55, s)*smoothstep(1., .55, r); light = .84 + .24*n.g + .10*m.r; }
    else if (vD.x < 1.5) { a = smoothstep(1., .35, r); light = 1.02; }
    else if (vD.x > 2.5) { a = smoothstep(1., .15, r)*smoothstep(.16 + vD.y*.3, .80, n.g*.6 + m.g*.55); light = .84 + .22*m.g; }
    else { a = smoothstep(1., .0, r)*smoothstep(.22, .75, n.g*.7 + m.g*.4); light = .98; }
    a *= vA; if (a < .01) discard; vec3 col = mix(vec3(.74, .90, .95), vec3(1., 1., .985), smoothstep(.0, .35, vD.w) )*light; gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Spray: every piece of it is a small picture that flies by itself. Three bursts at most at one time. uB: x, age, height, width. uW: water level, strength, seed. */
class Spray {
  constructor(scene, quality) {
    const per = quality === 'high' ? 1700 : quality === 'medium' ? 900 : 380, n = per * N, R = rng(17), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), s = new Float32Array(n * 4), k = new Float32Array(n * 3); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    for (let i = 0; i < n; i++) { const a = R(); s.set([R(), R(), R(), R()], i * 4); k.set([i % N, a < 0.32 ? 0 : a < 0.84 ? 1 : a < 0.88 ? 2 : 3, R()], i * 3); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 3)); g.instanceCount = n;
    this.b = Array.from({ length: N }, () => new THREE.Vector4(0, 99, 1, 1)); this.w = Array.from({ length: N }, () => new V());
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uB: { value: this.b }, uW: { value: this.w }, uNoise: shared.uNoise, uSun: shared.uSun },
      vertexShader: /* glsl */`
        attribute vec4 aS; attribute vec3 aK; uniform vec4 uB[${N}]; uniform vec3 uW[${N}]; varying vec2 vQ; varying vec4 vD; varying float vA;
        void main(){
          int i = int(aK.x + .5); vec4 B = uB[i]; vec3 K = uW[i]; float kind = aK.y, side = (aS.x + aS.z - 1.);
          // The water goes up in a few thick fingers, highest in the middle, a moment later at the sides
          float o = side*B.w, finger = .50 + .50*pow(abs(sin(o*2.3 + K.z*6.)), .7), tall = B.z*finger*(1. - .62*side*side)*(kind > .5 && kind < 1.5 ? .20 + .88*sqrt(aS.y) : kind > 2.5 ? .10 + .66*aS.y : .14 + .82*pow(aS.y, .8)); bool mist = kind > 1.5 && kind < 2.5; if (mist) tall *= .75;
          float late = .16*abs(side) + aS.w*.16, t = B.y - late, v0 = sqrt(2.*${G.toFixed(1)}*max(tall, .01)), whole = 2.*v0/${G.toFixed(1)} + (mist ? 1.4 : .15), f = t/whole;
          float drag = 1./(1. + .25*max(t, 0.)); vec3 v = vec3(side*1.5*B.z/3. + (aS.w-.5)*1.1, v0 - ${G.toFixed(1)}*t, mix(-1.25, 1.15, aK.z)*(.35 + .3*B.z)); vec3 p = vec3(B.x + o + v.x*t*drag, K.x + v0*t - ${(G / 2).toFixed(2)}*t*t, ${(W.front - 0.12).toFixed(2)} - .30*aS.w + v.z*t*drag);
          if (mist) { p.y = K.x + tall*(1. - exp(-t*2.6))*1.05 - .10*t*t; v = vec3(0., .4, 0.); p.x += t*.25; }
          float floorY = p.z > ${W.front.toFixed(2)} ? ${(SEA + W.yard).toFixed(2)} : K.x; float gone = step(p.y, floorY - .02);
          // How far it is to the ground and to the wall: soft pieces fade before they are cut off there
          float over = p.y - ${(SEA + W.high).toFixed(2)}, room = p.z > ${W.back.toFixed(2)} ? min(p.y - floorY, max(p.z - (${W.back.toFixed(2)}), over)) : p.z > ${W.front.toFixed(2)} ? over : p.y - K.x;
          float size = kind < .5 ? mix(.07, .27, aS.x*aS.x)*(.7 + t*.8) : kind < 1.5 ? mix(.007, .026, pow(aK.z, 4.)) : mist ? mix(.7, 1.5, aS.z)*(.55 + t*.65) : mix(.35, .8, aK.z)*(.6 + t*.7); size *= mix(.55, 1., K.y);
          vec4 e = viewMatrix*vec4(p, 1.); vec3 d = mat3(viewMatrix)*v; vec2 along = normalize(d.xy + vec2(1e-4, 1e-3)); float sp = length(v), pull = kind < .5 ? 1. + sp*.16 : kind < 1.5 ? 1. + sp*.36 : kind > 2.5 ? 1. + sp*.07 : 1.; vec2 c = position.xy; if (mist) { float a = aS.x*6.28 + t*.2; along = vec2(cos(a), sin(a)); }
          e.xy += (along*c.y*pull + vec2(along.y, -along.x)*c.x)*size; gl_Position = projectionMatrix*e; if (t <= 0. || f >= 1. || gone > .5) gl_Position = vec4(2., 2., 2., 1.);
          vQ = uv; vD = vec4(kind, clamp(f, 0., 1.), aS.y*7. + aS.x*3., clamp((p.y - K.x)/max(B.z, .1), 0., 1.));
          vA = (kind < .5 ? .85*(1. - smoothstep(.45, 1., f)) : kind < 1.5 ? .85*(1. - smoothstep(.85, 1., f)) : kind > 2.5 ? .62*(1. - smoothstep(.25, .85, f)) : .20*smoothstep(0., .18, f)*(1. - smoothstep(.30, 1., f)))*smoothstep(0., .05, t)*(kind > 1.5 ? smoothstep(0., size*.6, room) : 1.); }`,
      fragmentShader: SPRAY,
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh); this.i = 0;
  }
  burst(x, high, wide, water, power) { const i = this.i++ % N; this.b[i].set(x, 0, high, wide); this.w[i].set(water, power, Math.random()); }
  update(dt) { let on = false; for (const b of this.b) { b.y += dt; if (b.y < 4.5) on = true; } this.mesh.visible = on; }
}

/** White water at the foot of the wall. It rises and falls with the sea and is thickest where a wave has just broken. */
function foamStrip(spray) {
  const g = new THREE.PlaneGeometry(W.x1 - W.x0 + 0.3, 2.6, 72, 10).rotateX(-Math.PI / 2).translate((W.x0 + W.x1) / 2, 0, W.front - 1.28);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { ...sea, uTime: shared.uTime, uNoise: shared.uNoise, uB: { value: spray.b }, uW: { value: spray.w } },
    vertexShader: `uniform float uTime; ${GLSL_SURF} varying vec2 vP; void main(){ vec3 p = position; vec2 a, b; p.y = ${SEA}. + surf(p.xz, bedAt(p.xz), uTime, a, b) + .02; vP = p.xz; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; uniform vec4 uB[${N}]; uniform vec3 uW[${N}]; varying vec2 vP;
      void main(){
        float out1 = ${W.front.toFixed(2)} - vP.y, e = 0., far = .35; for (int i = 0; i < ${N}; i++) { float t = uB[i].y, k = uW[i].y*exp(-t*.42)*smoothstep(uB[i].w*1.5 + .8 + t*.5, uB[i].w*.3, abs(vP.x - uB[i].x)); e += k; far = max(far, k > .02 ? .5 + min(t, 3.5)*.62 : 0.); }
        vec2 d = vec2(uTime*.021, uTime*.013); float a = texture2D(uNoise, vP*.21 + d).g, b = texture2D(uNoise, vP*.57 - d.yx*1.6).g, c = texture2D(uNoise, vP*1.9 + d.yx).g; float lace = 1. - abs(a - b)*3.2, body = smoothstep(far, far*.25, out1);
        float s = smoothstep(.96 - e*.62 - body*.30, 1.18 - e*.42, lace*.72 + c*.40)*body*clamp(.30 + e*1.3, 0., 1.); s *= smoothstep(0., .5, min(vP.x - ${(W.x0 - 0.1).toFixed(2)}, ${(W.x1 + 0.1).toFixed(2)} - vP.x)); if (s < .01) discard; gl_FragColor = vec4(vec3(.96, .98, .98)*(.86 + .2*c), s*.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); m.renderOrder = 3; m.frustumCulled = false; return m;
}

/** A thin dark film over concrete and plaster wherever it is wet: puddles that never dry, what the last waves threw over the wall, and the face of the wall up to where the sea reaches. uS: x, z, size, how wet. */
function wetFilm(S) {
  const flat = (x0, x1, z0, z1, y) => new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, SEA + y, (z0 + z1) / 2), H = W.high + 2.5;
  const g = mergeGeometries([flat(W.x0 + 0.32, W.x1 + 0.02, W.back + 0.02, 4.58 + Z0, W.yard + 0.016), flat(W.x0 + 0.62, W.a, W.front, W.back, W.low + 0.036), flat(W.b, W.x1 - 0.72, W.front, W.back, W.low + 0.036), flat(W.a + 0.03, W.b - 0.03, W.front + 0.02, W.back - 0.18, W.high + 0.018), new THREE.PlaneGeometry(W.x1 - W.x0 - 0.05, H).rotateY(Math.PI).translate((W.x0 + W.x1) / 2, SEA + W.high - H / 2 - 0.02, W.front - 0.062)]);
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, depthWrite: false, roughness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), {
    key: 'wetfilm', uniforms: { uNoise: shared.uNoise, uS: { value: S }, uTide: sea.uTide }, vertHead: 'varying vec3 vP; varying vec3 vO;', vert: { begin_vertex: 'vP = position; vO = normal;' }, fragHead: `varying vec3 vP; varying vec3 vO; uniform sampler2D uNoise; uniform vec4 uS[${N}]; uniform vec4 uTide; float shiny;`,
    frag: { color_fragment: /* glsl */`{ bool face = vO.y < .5; vec2 q = face ? vP.xy : vP.xz; float n = texture2D(uNoise, q*.09).g*.45 + texture2D(uNoise, q*.31 + .3).g*.35 + texture2D(uNoise, q*1.3).r*.20, wet = 0., pool = face || vP.y > ${(SEA + W.high - 0.1).toFixed(2)} ? 0. : smoothstep(.565, .61, n)*smoothstep(${(4.5 + Z0).toFixed(1)}, ${(3.2 + Z0).toFixed(1)}, vP.z);
      for (int i = 0; i < ${N}; i++) { vec4 s = uS[i]; float d = length(face ? vec2(vP.x - s.x, max(0., ${(SEA + W.high).toFixed(2)} - vP.y)*.35 + texture2D(uNoise, vec2(vP.x*.9, .3)).g*1.2) : vec2(vP.x - s.x, (vP.z - s.y)*1.1))/max(s.z, .1); wet = max(wet, smoothstep(.0, .22, s.w*1.25 - d*.85 + (n - .5)*1.5)*smoothstep(0., .12, s.w)); }
      float weed = 0.; if (face) { float lip = vP.y - ${SEA}. - uTide.x + (n - .5)*1.1; wet = max(wet, smoothstep(.95, .45, lip)); weed = smoothstep(.75, .15, vP.y - ${SEA}. + (n - .5)*1.3); }
      float a = max(max(pool*.50, wet*.40), weed*.62); vec3 c = mix(vec3(.030, .031, .030), vec3(.050, .055, .026), weed); if (a < .01) discard; diffuseColor = vec4(c, a); shiny = mix(.42, .05, max(pool, wet*.55*(face ? .4 : 1.))); }`, roughnessmap_fragment: 'roughnessFactor = shiny;' },
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; m.userData.film = true; return m;
}

export class SeaWall extends Toy {
  constructor(level) {
    super(level, 'wall'); const S = level.scene, y = SEA + W.high; this.spray = new Spray(S, this.game.settings.quality); this.foam = foamStrip(this.spray); S.add(this.foam); this.wet = Array.from({ length: N }, () => new THREE.Vector4(0, 0, 1, 0)); this.film = wetFilm(this.wet); S.add(this.film); this.queue = []; this.splash = 0; this.rest = 0; this.on = 0; this.big = 0;
    this.pair = LOOKS.map((look, i) => { const g = new Islander(level.env, look, 'sit'); g.group.position.set(PAIR[i], y - SEAT * look.size, W.front + 0.27); g.group.rotation.y = Math.PI + (i ? 0.06 : -0.05); S.add(g.group); level.physics.addCylinder({ x: PAIR[i], z: W.front + 0.27, r: 0.24, top: y + 0.85, bottom: y - 0.1, tag: 'nocam' }); return g; });
    this.pos = new V(SPOT, y, W.front + 0.30); this.pat = [new V(), new V()]; this.view = { yaw: -0.22, pitch: 0.085, dist: 3.6, dip: 0.2, look: new V(29.7, y + 0.52, W.front + 0.2) };
  }
  markers() { return [{ pos: this.pos, label: 'Sea wall' }]; }
  target(p) { return this.rest > 0 || p.pos.y < SEA + 2 || p.pos.distanceTo(this.pos) > 2.7 ? null : { pos: this.pos, label: 'Sit with them', range: 2.7, weight: -0.2, act: () => this.sit(p) }; }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.seen = 0; this.pair[0].stroke = 0; this.paid = 0; p.attach(this); this.game.audio.jump(); if (!this.told) { this.told = true; this.game.hud.hint('Stay and watch the water. W or Space to hop down', 5); } }
  control(dt, p, input, mv) {
    const before = this.t, t = (this.t += dt), u = smooth(0, 0.5, t), flinch = this.splash > 0.55 ? smooth(1, 0.8, this.splash) : 0; p.pos.lerpVectors(this.from, this.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.32; p.yaw = dampAngle(p.yaw, Math.PI + 0.10, u < 1 ? 7 : 4, dt); p.pose = t < 0.5 ? 'rise' : t < 0.95 ? 'stand' : 'sit'; p.happy = 1; p.hostSpeed = 0; p.grounded = true; this.on = t > 1.4 ? 1 : 0;
    // Hands off while it rains salt water, then back to the cat
    this.calm = this.splash > 0.1 ? 0 : (this.calm || 0) + dt; this.stroking = t > 2.4 && this.calm > 1.5 && this.calm % 24 < 13; p.model.purr = lerp(p.model.purr || 0, this.stroking ? 1 : 0.35, 1 - Math.exp(-2 * dt)); p.model.group.rotation.z = Math.sin(t * 46) * 0.07 * flinch * (this.splash > 0.55 ? 1 : 0);
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), y = p.pos.y + 0.3; this.pat[0].set(p.pos.x + s * 0.08, y + 0.05, p.pos.z + c * 0.08); this.pat[1].set(p.pos.x - s * 0.17, y - 0.06, p.pos.z - c * 0.17);
    const q = Math.floor(t / 14); if (q > this.paid && this.paid < 3) { this.paid = q; this.earn(2, ['Salt air', 'Nothing to do but look', 'The sea goes on and on'][q % 3], p.pos); }
    return before > 0.8 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')) ? this.#off(p) : true;
  }
  #off(p) { const a = -0.45; p.yaw = a; p.vel.set(Math.sin(a) * 2.4, 3.0, Math.cos(a) * 2.4); return false; }
  released(p) { p.model.purr = 0; p.model.group.rotation.z = 0; this.on = 0; this.stroking = false; this.rest = 1; }

  /** Wave k is at the wall. How it breaks depends on its size and on how high the sea stands. */
  #hit(k) {
    const T = this.level.tide, here = this.cat.host === this, due = here && this.t > 14 && !this.seen, big = isBig(k) || due, mid = !big && isBig(k + 3), water = SEA + T.y + 0.12, top = SEA + W.high - water, put = (wait, x, high, wide, power) => this.queue.push({ wait, x, high, wide, water, power });
    if (big) { put(0.05, BURST + rnd(-0.3, 0.3), top + rnd(2.1, 2.7), 1.9, 1); put(rnd(0.2, 0.35), rnd(23.4, 26), top + rnd(1.0, 2.0), 1.5, 0.9); put(rnd(0.3, 0.5), rnd(34.6, 36), top + rnd(0.8, 1.7), 1.3, 0.85); }
    else if (mid) { put(0, rnd(0, 1) < 0.5 ? rnd(22.5, 26.5) : rnd(32, 35.5), top + rnd(0.5, 1.0), 1.25, 0.75); put(0.3, rnd(27, 31), rnd(0.8, 1.3), 1, 0.45); }
    else { const x = rnd(22, 35); put(0, x, rnd(0.6, 1.25), rnd(0.8, 1.2), 0.42); if (Math.random() < 0.5) put(0.35, x > 29 ? x - 6 : x + 6, rnd(0.45, 0.9), 0.9, 0.35); }
    this.big = big ? 1 : 0;
  }
  #burst(b) {
    const A = this.game.audio, p = this.cat, d = Math.hypot(p.pos.x - b.x, p.pos.z - W.front), g = smooth(42, 3, d) * (0.35 + 0.65 * b.power), over = b.water + b.high > SEA + W.high + 0.3; this.spray.burst(b.x, b.high, b.wide, b.water, b.power); this.level.water.ripple(b.x, W.front - 0.9, 0.8 + b.power);
    if (g > 0.02) { if (b.power > 0.7) A.whump(0.55 * g); A.hiss({ f0: 420, f1: 1500, t: 0.32, g: 0.20 * g, q: 0.5 }); A.hiss({ f0: 2600, f1: 900, t: 0.7 + b.power, g: 0.15 * g, q: 0.4, delay: 0.12, wet: 0.4 }); if (over) for (let i = 0; i < 5; i++) A.hiss({ f0: rnd(1800, 4200), f1: 900, t: 0.12, g: 0.07 * g, q: 0.7, delay: 1.05 + i * 0.07 + Math.random() * 0.08 }); }
    if (!over) return; this.level.later(0.95, () => { const w = this.wet.reduce((a, q) => (q.w < a.w ? q : a)); w.set(b.x, 0.35, 1.6 + b.power * 1.5, 1); });
    if (b.power < 1) return; this.splash = 1; const here = p.host === this;
    this.level.later(0.7, () => { if (p.host === this && here) { this.seen++; for (let i = 0; i < 22; i++) this.game.particles.emit({ x: p.pos.x + rnd(-0.5, 0.9), y: p.pos.y + rnd(0.5, 1.4), z: p.pos.z + rnd(-0.3, 0.5), vx: rnd(-0.9, 0), vy: rnd(-1.5, 0.3), vz: rnd(0, 0.6), g: -7, life: rnd(0.35, 0.6), size: rnd(0.012, 0.022), a: 0.8 }); this.earn(this.seen > 1 ? 2 : 6, this.seen > 1 ? 'Another one' : 'That was a big one', p.pos); if (this.seen === 1) this.game.award('wall'); } else if (!p.host && Math.abs(p.pos.x - b.x) < 2.4 && p.pos.z > W.front - 0.2 && p.pos.z < 1.6 + Z0 && p.pos.y > SEA + 2) { this.level.soak.shiver = 0.75; this.game.particles.splash(tmp.copy(p.pos).setY(p.pos.y + 0.3), 12); this.game.audio.meow?.(1.1); } });
  }
  update(dt) {
    const p = this.cat, L = this.level, d = Math.hypot(p.pos.x - 29, p.pos.z - Z0), live = this.game.state === 'play'; this.rest = Math.max(0, this.rest - dt); this.splash = Math.max(0, this.splash - dt * 0.42); for (const w of this.wet) w.w = Math.max(0, w.w - dt / 80);
    const near = d < 95; this.foam.visible = this.film.visible = near; for (const g of this.pair) g.group.visible = near; this.spray.update(dt); if (!near) { this.queue.length = 0; this.k = null; return; }
    const k = Math.floor(L.tide.crest(BURST, W.front - 0.4)); if (this.k != null && k !== this.k) this.#hit(k); this.k = k; for (const b of this.queue) if ((b.wait -= dt) <= 0) { b.gone = true; this.#burst(b); } if (this.queue.length) this.queue = this.queue.filter((b) => !b.gone);
    if (d > 60) return; const see = d < 7 && !this.on ? tmp.copy(p.pos).setY(p.pos.y + 0.3) : null, step = d < 22 ? dt : (this.lag = (this.lag || 0) + dt) > 0.1 ? this.lag : 0; if (!step) return; this.lag = 0;
    this.pair.forEach((g, i) => { g.splash = this.splash; g.update(step, { mood: !i && this.stroking && live ? 'pet' : 'sit', talk: 0, cat: (!i && this.stroking) || (see && (L.time * 0.2 + i * 0.5) % 1 < 0.45) ? see || tmp.copy(p.pos).setY(p.pos.y + 0.3) : null, pat: !i && this.stroking ? this.pat : null }); });
  }
}
