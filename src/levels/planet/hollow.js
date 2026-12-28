import * as THREE from 'three';
import { clamp, lerp, rng, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { lit } from './air.js';
import { R, heightTo } from './ball.js';
import { coverAt } from './cover.js';
import { GLSL_SKIN, skin } from './skin.js';

// How the hollow among the tall trees looks, the small seeds in it that glow, and the light they leave on a coat. What happens there is in company.js.
// The hole is a flat piece on the ground in which one sees down into a bowl, as with the hollows in the stone (story.js). There is a ring of loose earth around it, and nothing had to be cut into the ground.

const V = THREE.Vector3, UP = new V(0, 1, 0), v = new V(), w = new V(), size = new THREE.Vector2(), rnd = (a, b) => a + Math.random() * (b - a);
/** The light of the seeds: like that of fireflies, and not like that of the pale flowers */
export const LIGHT = [0.74, 1.0, 0.36];
/** How wide the hole is from the middle to the rim, how large the piece it is drawn on, and how deep it goes for its width */
export const HOLE = 0.085; const WIDE = 0.17, DEEP = '1.50';

/** The hole at the place `d`. `open` says how far it has been dug, from 0 to 1, and `glow` how much light comes out of it. */
export class Hollow {
  constructor(level, d) {
    const z = new V(0.31, 0.2, 0.93).cross(d).normalize(), x = new V().crossVectors(d, z), high = (a, b) => { w.copy(d).multiplyScalar(R).addScaledVector(x, a).addScaledVector(z, b).normalize(); return heightTo(w.x, w.y, w.z); }, y0 = high(0, 0), g = (this.group = new THREE.Group()); g.matrix.makeBasis(x, d, z).setPosition(v.copy(d).multiplyScalar(R + y0)); g.matrixAutoUpdate = false; g.visible = false; level.globe.add(g);
    this.d = d; this.at = d.clone().multiplyScalar(R + y0); this.x = x; this.z = z; this.uOpen = { value: 0 }; this.uGlow = { value: 0 }; this.spot = new THREE.Vector4(this.at.x, this.at.y, this.at.z, 0); const y = (a, b) => high(a, b) - y0 - (a * a + b * b) / (2 * R), light = `vLit = vec2(${[2, 3].map((k) => coverAt(d.x, d.y, d.z, k).toFixed(3)).join()});`;
    const sheet = (n, m, up) => { const pos = [], uv = [], ix = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = (i / n * 2 - 1) * m, b = (j / n * 2 - 1) * m; pos.push(a, y(a, b) + up, b); uv.push(i / n, j / n); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(ix); o.computeVertexNormals(); return o; };
    const own = { ...skin, uSet: { value: new THREE.Matrix3().set(x.x, x.y, x.z, d.x, d.y, d.z, z.x, z.y, z.z) }, uOpen: this.uOpen, uGlow: this.uGlow };
    // Down there. `on` is where one looks through the rim, `into` where the view meets the wall
    const hole = new THREE.Mesh(sheet(6, WIDE, 0.006), lit(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'hollow', { uniforms: own, vertHead: 'varying vec2 vW;', vert: `vW = uv*2. - 1.; ${light}`, head: `varying vec2 vW; uniform mat3 uSet; uniform float uOpen, uGlow; vec3 wG; float hS, hD, ah_; ${GLSL_SKIN}
      float grains(vec2 p, out float own){ vec2 i = floor(p); float b = 0.; own = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y), h = fract(sin(vec2(dot(c, vec2(127.1,311.7)), dot(c, vec2(269.5,183.3))))*43758.5453); float k = smoothstep(.40, .16, length(c + .22 + .56*h - p)); if (k > b) { b = k; own = h.x; } } return b; }`,
      color: /* glsl */`{ vec2 on = vW*${(WIDE / HOLE).toFixed(3)}/max(uOpen, .05) + (texture2D(uNoise, vP.xz*2.1).rg - .5)*.5; vec3 see = uSet*(vB - uEye); vec2 h = see.xz/max(-see.y, .10*length(see)); float rim = length(on), C = ${DEEP}*max(1. - rim*rim, 0.), B = 1. + 2.*${DEEP}*dot(on, h), deep = 2.*C/(B + sqrt(max(B*B + 4.*${DEEP}*dot(h, h)*C, 0.))); vec2 into = on + h*deep; float wR = length(into);
        vec3 at_ = vP*1.6 + vec3(h.x, 0., h.y)*deep*${HOLE.toFixed(3)}, ac; float ah; coat3(1, at_*1.4, dFdx(vP)*1.4, dFdy(vP)*1.4, vec3(0.,1.,0.), 1., ac, wG, ah); vec3 c = vec3(.060,.040,.026)*ac*(.55 + .6*ah)*mix(.35, 1., smoothstep(.2, 1., wR));
        vec2 heap = on + h*.45; float id, s = grains(heap*6.5 + 3., id); s *= step(.45, deep)*smoothstep(.84, .72, length(heap) + (id - .5)*.12); hS = s*(.30 + .70*id*id)*(.80 + .20*sin(uTime*(.9 + id) + id*40.)); hD = exp(-abs(deep - .45)*4.)*(1. - smoothstep(.8, 1., rim)); ah_ = ah*(ac.r + ac.g)*.5; c = mix(c, vec3(.42,.46,.22), s); wG = mix(vec3(into.x, 0., into.y)*2. - wG*.6, vec3(0.), step(.45, deep)); diffuseColor = vec4(c, 1. - smoothstep(.84, 1., rim + (ah - .5)*.16)); }`,
      bump: 'normal = leanN(wG);', after: `gl_FragColor.rgb += vec3(${LIGHT.join()})*uGlow*(hS*.9 + hD*(.012 + .055*ah_));\n` })); hole.receiveShadow = true; hole.renderOrder = 1; g.add(hole);
    // The earth that lies around it, most of it on the side where he stood (+z)
    const r = rng(77), N = 44, K = 9, pos = [], ix = [], lump = Array.from({ length: N }, () => r()); for (let k = 0; k <= K; k++) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, u = k / K, far = 0.10 + 0.10 * smooth(-1, 1, Math.cos(a)) + 0.03 * Math.sin(a * 3 + 1) + 0.022 * lump[i], m = HOLE * 0.78 + u * (far + HOLE * 0.15), h = Math.sin(Math.min(1, u * 1.02) * Math.PI) ** 1.3 * (0.030 + 0.034 * smooth(-0.6, 1, Math.cos(a))) * (0.75 + 0.5 * r()), X = Math.sin(a) * m, Z = Math.cos(a) * m; pos.push(X, y(X, Z) + h - 0.004 - 0.010 * smooth(0.85, 1, u), Z); }
    for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, q = k * N; ix.push(q + i, q + N + i, q + j, q + j, q + N + i, q + N + j); } const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); e.setIndex(ix); e.computeVertexNormals();
    this.earth = new THREE.Mesh(e, lit(new THREE.MeshStandardMaterial({ roughness: 1 }), 'dugout', { uniforms: own, vert: light, head: `uniform float uGlow; vec3 wG; float eA; ${GLSL_SKIN}`, color: `{ vec3 ac; float ah; coat3(1, vP*1.5, dFdx(vP)*1.5, dFdy(vP)*1.5, sides(vNO), 1., ac, wG, ah); diffuseColor.rgb = vec3(.165,.115,.076)*ac*(.6 + .7*ah); eA = (.15 + 1.1*ah)*(ac.r + ac.g)*.5; }`, bump: 'normal = leanN(wG*.9);', after: `gl_FragColor.rgb += vec3(${LIGHT.join()})*uGlow*.034*eA*smoothstep(.22, .08, length(vP.xz))*clamp(dot(normalize(vNO), normalize(vec3(-vP.x, .03, -vP.z)))*.8 + .25, 0., 1.);\n` })); this.earth.castShadow = this.earth.receiveShadow = true; g.add(this.earth);
    { const n = 40, k = 7, m = 0.75, pos = [], uv = [], ix = []; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const c = (i / n) * Math.PI * 2, r = HOLE * 1.3 + (m - HOLE * 1.3) * (j / k), a = Math.sin(c) * r, b = Math.cos(c) * r; pos.push(a, y(a, b) + 0.006, b); uv.push(a / m / 2 + 0.5, b / m / 2 + 0.5); if (j < k && i < n) { const q = j * (n + 1) + i; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(ix); this.pool = pool(o); } g.add(this.pool); this.set(0, 0);
  }
  set(open, glow) { this.open = open; this.glow = glow; this.uOpen.value = open; this.uGlow.value = glow; this.spot.w = 0.30 * open; const k = lerp(0.75, 1, open); this.earth.scale.set(k, Math.max(0.02, open), k); this.pool.material.opacity = 0.011 * glow; this.group.visible = open > 0; }
}

// ---- Light ----
let dot = null; const round = () => { if (dot) return dot; const n = 64, d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.min(1, Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2) / (n / 2)), q = (j * n + i) * 4; d.fill(255 * (1 - r * r) ** 3, q, q + 3); d[q + 3] = 255; } dot = new THREE.DataTexture(d, n, n); dot.magFilter = THREE.LinearFilter; dot.minFilter = THREE.LinearMipmapLinearFilter; dot.generateMipmaps = dot.needsUpdate = true; return dot; };
/** A soft patch of light that lies on the ground */
function pool(shape) { const m = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: round(), color: new THREE.Color(...LIGHT), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.renderOrder = 2; return m; }

/** Seeds as points of light. `life`: when each of them begins to glow, when it goes out, and a number of its own */
function points(n) {
  const g = new THREE.BufferGeometry(), life = new Float32Array(n * 3); for (let i = 0; i < n; i++) life.set([NEVER, NEVER, Math.random()], i * 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('life', new THREE.BufferAttribute(life, 3)); const m = new THREE.Points(g, grain()); m.frustumCulled = false; m.renderOrder = 3; return m;
}
const NEVER = 1e6, look = { uNight: { value: 1 }, uTall: { value: 720 } };
let mat = null; const grain = () => (mat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, ...look },
  vertexShader: /* glsl */`attribute vec3 life; varying float vK; uniform float uTime, uNight, uTall; void main(){ vec4 p = modelViewMatrix*vec4(position, 1.); float t = uTime - life.x; vK = smoothstep(0., .5, t)*smoothstep(0., 6., life.y - uTime)*(.72 + .28*sin(uTime*(1.1 + life.z) + life.z*50.))*(1. + 1.6*exp(-max(t, 0.)*1.6))*uNight; p.z += .012; gl_Position = projectionMatrix*p; gl_PointSize = vK <= 0. ? 0. : clamp((.020 + .016*life.z*life.z)*projectionMatrix[1][1]*uTall*.5/max(-p.z, .05), 2., 60.); }`,
  fragmentShader: /* glsl */`varying float vK; void main(){ float r = length(gl_PointCoord*2. - 1.); if (r > 1. || vK <= 0.) discard; float k = 1. - r; gl_FragColor = vec4(vec3(${LIGHT.join()})*vK*(k*k*k*.55 + 2.6*smoothstep(.26, .10, r)), 1.); }` }));

/** Everything that glows and moves: the seeds on their way from the hollow, and those that lie on a coat until they go out */
export class Shine {
  constructor(level) { this.level = level; this.coats = new Map(); this.air = []; this.on = 0; this.fly = points(110); this.fly.visible = false; this.under = pool(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2)); this.under.visible = false; level.scene.add(this.fly, this.under); }
  /** Places on somebody's coat, on the back, the neck and the crown of the head, each on the bone that carries it. `off`: how far the hairs stand out there */
  #dress(group, n, off) {
    const old = this.coats.get(group); if (old) return old; let mesh = null; group.traverse((o) => { if (o.isSkinnedMesh && !o.geometry.isInstancedBufferGeometry && o.geometry.attributes.skinIndex && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; }); if (!mesh) return null;
    const { position: P, normal: N, skinIndex: I, skinWeight: W } = mesh.geometry.attributes, S = mesh.skeleton, spots = [], all = new Map(), p = new V(), q = new V(), box = new THREE.Box3().setFromBufferAttribute(P), tall = box.max.y - box.min.y, near = tall * 0.045;
    for (let i = 0; i < n * 60 && spots.length < n; i++) {
      const k = Math.floor(Math.random() * P.count); p.fromBufferAttribute(P, k); q.fromBufferAttribute(N, k).normalize(); if (q.y < 0.25 || p.y < box.min.y + tall * 0.36 || (q.z > 0.55 && p.z > box.max.z - tall * 0.35) /* not in the face */ || spots.some((s) => s.p.distanceTo(p) < near)) continue;
      let b = 0, most = 0; for (let j = 0; j < 4; j++) { const g = W.getComponent(k, j); if (g > most) { most = g; b = I.getComponent(k, j); } } if (most < 0.4) continue; const bone = S.bones[b], at = p.clone().addScaledVector(q, off).applyMatrix4(mesh.bindMatrix).applyMatrix4(S.boneInverses[b]); if (!all.has(bone)) all.set(bone, []); spots.push({ p: p.clone(), at, bone, i: all.get(bone).push(at) - 1 });
    }
    const sets = [...all].map(([bone, list]) => { const m = points(list.length); list.forEach((a, i) => m.geometry.attributes.position.setXYZ(i, a.x, a.y, a.z)); bone.add(m); for (const s of spots) if (s.bone === bone) s.set = m; return m; }), c = { spots, sets, out: 0 }; this.coats.set(group, c); return c;
  }
  /** From the hollow up into the air, and down onto everybody who is near. `list` says who: [group, how many, how long the hair is] */
  rise(from, list) {
    const t = this.level.time, A = this.fly.geometry.attributes.life; this.air.length = 0; for (const o of list) { const c = this.#dress(...o); if (c) for (const s of c.spots) if (this.air.length < A.count) this.air.push({ s, c, from: from.clone(), t0: t + rnd(0, 2.2), up: rnd(1.5, 2.5), down: rnd(1.1, 1.9), a: rnd(0, 6.28), r: rnd(0.1, 0.42), h: rnd(0.3, 0.95), long: rnd(200, 260) }); }
    for (let i = 0; i < A.count; i++) { const o = this.air[i]; A.setXYZ(i, o ? o.t0 : NEVER, o ? o.t0 + o.up + o.down + 6 : NEVER, Math.random()); } A.needsUpdate = true; this.fly.visible = true;
  }
  /** Has everything come down? */
  get calm() { return !this.air.length; }
  #move(t) {
    const G = this.level.game, { position: P, life: F } = this.fly.geometry.attributes; let left = 0; this.air.forEach((o, i) => {
      if (o.done) return; left++; const k = t - o.t0; if (k < 0) { P.setXYZ(i, o.from.x, o.from.y, o.from.z); return; } const u = clamp(k / o.up), a = o.a + k * 1.5, m = o.r * smooth(0, 1, u); v.set(o.from.x + Math.sin(a) * m, o.from.y + o.h * (1 - (1 - u) ** 2) + 0.03 * Math.sin(k * 2.6 + o.a), o.from.z + Math.cos(a) * m);
      if (k > o.up) { const f = (k - o.up) / o.down; o.s.bone.localToWorld(w.copy(o.s.at)); if (f >= 1 || w.distanceTo(o.from) > 9) { o.done = true; F.setX(i, NEVER); F.needsUpdate = true; if (f >= 1) this.#lands(o, t, G); return; } v.lerp(w, smooth(0, 1, f)); } P.setXYZ(i, v.x, v.y, v.z);
    }); P.needsUpdate = true; if (!left) { this.air.length = 0; this.fly.visible = false; }
  }
  #lands(o, t, G) { const A = o.s.set.geometry.attributes.life; A.setXYZ(o.s.i, t - 0.4, t + o.long, A.getZ(o.s.i)); A.needsUpdate = true; o.c.out = Math.max(o.c.out, t + o.long); if (Math.random() < 0.3) G.audio.tone({ f: [587, 659, 784, 880, 988][Math.floor(Math.random() * 5)], t: 0.9, g: 0.012, wet: 1, a: 0.01 }); }
  update(dt) {
    const L = this.level, t = L.time, G = L.game, her = L.cat.model?.group; look.uNight.value = lerp(1, 0.12, L.air.day ?? 0); look.uTall.value = G.renderer.getDrawingBufferSize(size).y; if (this.air.length) this.#move(t);
    // Their light on the ground under her
    const c = this.coats.get(her), on = (this.on = c && c.out > t && her.visible ? Math.min(1, this.on + dt / 3, (c.out - t) / 14) : 0); this.under.visible = on > 0.01; if (this.under.visible) { const p = L.cat.pos; this.under.position.set(p.x, L.heightAt(p.x, p.z) + 0.02, p.z); this.under.quaternion.setFromUnitVectors(UP, L.physics.normalAt(p.x, p.z, v)); this.under.material.opacity = 0.012 * on * look.uNight.value; }
    for (const [g, o] of this.coats) if (o.out && o.out < t && this.calm) { for (const m of o.sets) { m.removeFromParent(); m.geometry.dispose(); } this.coats.delete(g); }
  }
}
