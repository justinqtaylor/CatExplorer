import * as THREE from 'three';
import { damp, lerp, rng, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DEN } from './ball.js';
import { SILENT, groundAt } from './cave.js';
import { toGroup } from './cavebake.js';
import { GLSL_GLOWS, glows } from './crystals.js';

// What is written on the wall of the hidden chamber. In the dark it could be cracks in the rock. When she comes close, one sign after the other begins to shine, they stir, come loose and fly to her, and the wall is empty for good: now she knows the spell (src/entities/orb.js). If she leaves before they have come loose, they go dark again and wait.

/**
 * The signs. Each one is like a few crystals that grow out of one spot, seen from the side: the height of that spot, then the blades: which way (in degrees from straight up, to the right), how long, how wide, and how they are drawn: 0 only the outline, 1 with an edge down the middle, 2 filled, 3 with two lines across. Last the dots: which way, how far.
 */
const SIGNS = [
  [-0.75, [[-29, 0.95, 0.12, 0], [4, 1.5, 0.14, 1], [47, 0.7, 0.12, 2]], []], [0.7, [[176, 1.4, 0.13, 0], [128, 0.8, 0.11, 1]], [[-120, 0.42], [-134, 0.78]]], [-0.05, [[-76, 0.8, 0.12, 1], [22, 0.86, 0.12, 0], [118, 0.62, 0.12, 2]], [[202, 0.6]]],
  [-0.72, [[-16, 1.42, 0.14, 3], [36, 0.8, 0.11, 0]], [[72, 0.66]]], [0.66, [[-162, 1.32, 0.12, 1], [146, 0.88, 0.12, 0]], [[172, 0.98]]], [-0.7, [[-46, 0.78, 0.11, 0], [-12, 1.36, 0.12, 2], [27, 1.0, 0.13, 0]], []],
  [0.1, [[-42, 0.78, 0.12, 2], [74, 0.92, 0.12, 0], [172, 0.88, 0.14, 3]], []], [-0.4, [[84, 0.92, 0.12, 0], [-14, 0.62, 0.12, 2]], [[-84, 0.46], [-84, 0.84]]], [-0.74, [[7, 0.92, 0.16, 0]], [[-20, 1.3], [7, 1.42], [34, 1.3]]],
  [0.72, [[166, 1.46, 0.11, 2], [-152, 0.9, 0.13, 0]], [[112, 0.46]]], [-0.2, [[-24, 1.0, 0.12, 0], [-142, 0.66, 0.11, 0], [98, 0.92, 0.13, 1]], [[36, 0.62]]], [-0.7, [[24, 1.4, 0.13, 0], [68, 0.84, 0.11, 2]], [[-26, 0.62], [-14, 1.06]]],
  [0.0, [[-94, 0.72, 0.11, 0], [158, 0.9, 0.13, 0], [28, 0.92, 0.12, 1]], []], [-0.7, [[-32, 1.16, 0.12, 2], [2, 0.76, 0.11, 0], [38, 1.28, 0.12, 3]], []], [0.5, [[-108, 0.72, 0.11, 1], [178, 1.12, 0.14, 0]], [[104, 0.5], [104, 0.86]]], [0.3, [[148, 0.96, 0.13, 2]], [[-64, 0.44], [-84, 0.84], [28, 0.5]]],
];
/** The writing, line by line. Some signs come up again and again, as in any language. */
const LINES = [[0, 6, 15, 9, 4], [5, 15, 2, 11, 1, 8], [10, 4, 15, 13, 7, 3], [12, 14, 0, 15, 6]];
const CELLS = 4;

/** All signs in one picture, white on black. */
export function picture(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), S = size / CELLS, u = S * 0.35, q = rng(5); g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.strokeStyle = g.fillStyle = '#fff'; g.lineJoin = g.lineCap = 'round';
  const line = (P, w, shut) => { g.lineWidth = w * u; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (shut) g.closePath(); g.stroke(); };
  SIGNS.forEach(([foot, blades, dots], i) => {
    const X = ((i % CELLS) + 0.5) * S, Y = (Math.floor(i / CELLS) + 0.5) * S - foot * u; for (const [deg, len, wide, how] of blades) {
      const a = (deg * Math.PI) / 180, s = Math.sin(a), k = Math.cos(a), at = (l, w) => [X + (s * l + k * w) * u, Y + (-k * l + s * w) * u], b = 0.15, e = (q() - 0.5) * wide * 1.1, n = len - wide * (1.1 + q() * 0.7), m = len - wide * (1.1 + q() * 0.7), P = [at(b, -wide * 0.42), at(b + 0.2, -wide * 0.9), at(n, -wide), at(len, e), at(m, wide), at(b + 0.14, wide * 0.8), at(b, wide * 0.42)];
      if (how === 2) { g.beginPath(); P.forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); } line(P, 0.048, true); if (how === 1) line([at(b + 0.12, wide * 0.15), at((n + m) / 2 + wide * 0.3, -wide * 0.12), at(len, e)], 0.034); if (how === 3) for (const h of [0.36, 0.50, 0.58]) line([at(len * h, -wide), at(len * (h + 0.04), wide)], 0.036);
    }
    for (const [deg, d] of dots) { const a = (deg * Math.PI) / 180; g.beginPath(); g.arc(X + Math.sin(a) * d * u, Y - Math.cos(a) * d * u, 0.07 * u, 0, 7); g.fill(); } g.beginPath(); g.arc(X, Y, 0.055 * u, 0, 7); g.fill();
  }); return c;
}

const V = THREE.Vector3, a = new V(), b = new V(), g = new V(), TURN = 0.15, S = Math.sin(TURN), C = Math.cos(TURN), WIDE = 0.35, PITCH = 0.29, ROW = 0.285, TOP = 1.20, FINE = 4, STEP = 0.15, NEAR = 4.8, FAR = 7.4, FLY = 1.75, SCALE = [440, 523.3, 587.3, 659.3, 784];
/** The room the signs fly in is counted in the group of the hollow. aMid: the middle of a sign on the wall. aOff: how far a corner is from there. aDo: when it lights up, when it comes loose, and two numbers of its own. */
const material = (map) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...glows, uMap: { value: map }, uLit: { value: 0 }, uGo: { value: 0 }, uHer: { value: new V() }, uOut: { value: new V() }, uUp: { value: new V() }, uSide: { value: new V() } },
  vertexShader: `attribute vec3 aMid; attribute vec2 aOff; attribute vec4 aDo; uniform float uLit, uGo, uTime; uniform vec3 uHer, uOut, uUp, uSide, uSee; varying vec2 vUv; varying vec3 vP; varying float vOn, vGo, vSeed;
    void main(){ vUv = uv; vSeed = aDo.z; vOn = smoothstep(0., .55, uLit - aDo.x); float t = clamp((uGo - aDo.y)/${FLY.toFixed(2)}, 0., 1.), go = t*t*(3. - 2.*t); vGo = t;
      /* once they all shine they stir a little, each in its own time */ float stir = smoothstep(.4, 1.6, uLit - aDo.x)*(1. - t), w = uTime*(1.7 + aDo.z) + aDo.w*40.; vec3 p = position + uOut*(.018 + .016*sin(w))*stir + uUp*sin(w*.8 + 2.)*.010*stir;
      /* off the wall in a curve, then around her and in */ vec3 A = aMid + uOut*.04, B = uHer, K = A + uOut*(.7 + .5*aDo.z) + uUp*(.25 + .55*aDo.w) + uSide*(aDo.z - .5)*1.5; vec3 at = mix(mix(A, K, go), mix(K, B, go), go); float r = .55*sin(3.1416*go*go)*(1. - go*.4), f = go*7.5 + aDo.z*6.283; at += (uSide*cos(f) + uOut*sin(f))*r + uUp*r*.3*sin(f*.7);
      vec3 cx = vec3(modelViewMatrix[0][0], modelViewMatrix[1][0], modelViewMatrix[2][0]), cy = vec3(modelViewMatrix[0][1], modelViewMatrix[1][1], modelViewMatrix[2][1]); float k = smoothstep(0., .30, t), s = mix(1., .30, go), q = go*(aDo.w - .5)*5.; vec3 X = mix(uSide, cx, k), Y = mix(uUp, cy, k); vec2 o = mat2(cos(q), sin(q), -sin(q), cos(q))*aOff*s;
      p = mix(p, at + X*o.x + Y*o.y, smoothstep(0., .12, t)); p += normalize(uSee - p)*.035; vP = p; gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); }`,
  fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying vec3 vP; varying float vOn, vGo, vSeed; uniform vec3 uOut; ${GLSL_GLOWS}
    void main(){ float m = texture2D(uMap, vUv).r, soft = textureLod(uMap, vUv, 3.2).r, wide = textureLod(uMap, vUv, 4.6).r, edge = smoothstep(0., .10, min(min(vUv.x, 1. - vUv.x)*4., 1.)); if (m + soft + wide < .004 || vGo > .999) discard;
      /* dark: a groove in the rock, and on its lower edge a little light */ float low = max(texture2D(uMap, vUv + dFdx(vUv)*0. + vec2(0., .006)).r - m, 0.); vec3 rock = vec3(.30,.27,.23)*glowAt(vP, uOut, .4)*.35*low*(1. - vOn);
      float wake = vOn*(1. - vOn)*4., breath = .86 + .14*sin(uTime*(2.1 + vSeed*1.6) + vSeed*30.), out_ = 1. - smoothstep(.86, 1., vGo); vec3 tone = mix(vec3(.16,.82,.78), vec3(1.,.74,.40), smoothstep(.05, .75, vGo)), c = (mix(tone, vec3(1.), .42)*m*1.25 + tone*(soft*.55 + wide*.30))*(vOn*breath + wake*.6)*(1. + vGo*.8)*out_;
      gl_FragColor = vec4(dim(c, vP)*step(.002, vOn) + rock, m*.62*(1. - vOn*.6)*(1. - smoothstep(0., .2, vGo))); }` });

export class Script extends Toy {
  constructor(cavern) { super(cavern.level, 'caverns'); this.inside = true; this.c = cavern; this.lit = this.go = this.count = this.home = 0; this.light = 0; this.lamp = new V(); this.later = []; this.#make(); }
  /** Every sign is a small piece of cloth that lies on the rock. */
  #make() {
    const H = this.c.rock, low = this.level.things.low, q = rng(9), floor = groundAt(SILENT.x, SILENT.z), P = [], M = [], O = [], U = [], D = [], I = [], hit = (u, y) => { let t = 1; for (let i = 0; i < 90 && t < 7; i++) { const d = H.at(SILENT.x + C * u - S * t, y, SILENT.z - S * u - C * t); if (d > -0.004) break; t += Math.max(0.008, -d * 0.8); } return toGroup(SILENT.x + C * u - S * t, y, SILENT.z - S * u - C * t, new V()); };
    const mid = floor + TOP - ROW * 1.5, o = hit(0, mid); this.side = hit(0.5, mid).sub(hit(-0.5, mid)).normalize(); this.up = toGroup(SILENT.x, mid + 1, SILENT.z, new V()).sub(toGroup(SILENT.x, mid, SILENT.z, new V())).normalize(); this.out = new V().crossVectors(this.side, this.up).normalize(); this.side.crossVectors(this.up, this.out); this.mid = o; this.place = { x: SILENT.x - S * 3.9, z: SILENT.z - C * 3.9 };
    let n = 0; const all = LINES.flat().length; LINES.forEach((L, j) => { const back = j % 2; for (let i = 0; i < L.length; i++) { const k = back ? L.length - 1 - i : i, u = (k - (L.length - 1) / 2) * PITCH + (q() - 0.5) * 0.05, v = TOP - j * ROW + 0.05 * Math.cos(u * 1.6 + j) + (q() - 0.5) * 0.03, tilt = (q() - 0.5) * 0.12, m = hit(u, floor + v), w = [n * STEP, q() * 1.5, q(), q()], cell = L[k], base = P.length / 3, ct = Math.cos(tilt), st = Math.sin(tilt); n++;
      for (let e = 0; e <= FINE; e++) for (let f = 0; f <= FINE; f++) { const x = (f / FINE - 0.5) * WIDE, y = (e / FINE - 0.5) * WIDE, X = x * ct - y * st, Y = x * st + y * ct; P.push(...hit(u + X, floor + v + Y).toArray()); M.push(m.x, m.y, m.z); O.push(X, Y); U.push(((cell % CELLS) + f / FINE) / CELLS, 1 - (Math.floor(cell / CELLS) + 1 - e / FINE) / CELLS); D.push(...w); }
      for (let e = 0; e < FINE; e++) for (let f = 0; f < FINE; f++) { const r = base + e * (FINE + 1) + f; I.push(r, r + 1, r + FINE + 2, r, r + FINE + 2, r + FINE + 1); } } });
    this.all = all; this.order = LINES.flatMap((L, j) => (j % 2 ? [...L].reverse() : L)); this.full = all * STEP; const G = new THREE.BufferGeometry(); for (const [k, A, s] of [['position', P, 3], ['aMid', M, 3], ['aOff', O, 2], ['uv', U, 2], ['aDo', D, 4]]) G.setAttribute(k, new THREE.Float32BufferAttribute(A, s)); G.setIndex(I);
    const t = new THREE.CanvasTexture(picture(low ? 512 : 1024)); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; const m = (this.mesh = new THREE.Mesh(G, material(t))), u = m.material.uniforms; for (const k in glows) u[k] = glows[k]; u.uOut.value.copy(this.out); u.uUp.value.copy(this.up); u.uSide.value.copy(this.side); m.frustumCulled = false; m.renderOrder = 5; m.name = 'script'; this.c.live.add(m);
  }
  /** A note as soft as breath on glass. The same sign always has the same one. */
  #note(sign, k = 1, at = this.mid) { const A = this.game.audio, f = SCALE[sign % 5] * (sign % 3 ? 1 : 2) * (sign > 11 ? 0.5 : 1); A.from(this.#here(at), () => { for (const [h, l, t] of [[1, 0.026, 2.8], [2.005, 0.010, 1.5], [2.76, 0.005, 0.8]]) A.tone({ f: f * h, t, g: l * k, wet: 1, a: 0.03 }); }); }
  /** From the group of the hollow to her own x, y and z. */
  #here(p) { const { group, level } = this.c; a.copy(p).applyQuaternion(group.quaternion).add(group.position); return level.frame.here(a, a); }

  update(dt) {
    if (this.later.length) this.later = this.later.filter((e) => (e[0] -= dt) > 0 || void e[1]()); const w = glows.uGa.value[6], c = glows.uGc.value[6]; if (this.gone) { if (this.light > 0) { this.light = Math.max(0, this.light - dt * 1.4); c.copy(this.lamp).multiplyScalar(this.light ** 2); } return; }
    const h = this.c.here, d = this.c.in && h ? Math.hypot(h.x - this.place.x, h.z - this.place.z) : 99, m = this.mesh, u = m.material.uniforms; m.visible = this.go > 0 || d < 14; if (!m.visible && !this.lit) return;
    if (!this.go) {
      /* it waits for her, and if she goes away in between it lies dark again until the next time */ if (d < NEAR) this.awake = true; else if (d > FAR) this.awake = false; this.lit = this.awake ? this.lit + dt : Math.max(0, Math.min(this.lit, this.full + 0.6) - dt * 2.4); const n = Math.min(this.all, Math.floor(this.lit / STEP) + (this.lit > 0 ? 1 : 0)); if (n > this.count) this.#note(this.order[n - 1], 0.55 + 0.45 * Math.sin(n * 1.7) ** 2); this.count = n; if (this.lit > this.full + 1.9) this.go = 1e-4;
    } else { this.go += dt; const n = Math.min(this.all, Math.max(0, Math.floor(((this.go - FLY * 0.9) / 1.5) * this.all))); if (n > this.home) { this.home = n; if (n % 2) this.#note(this.order[n - 1] % 12, 0.7, glows.uCat.value); } if (this.go > FLY + 1.62) return this.#known(); }
    const k = Math.min(1, this.count / this.all), f = smooth(0, 1, this.go / (FLY + 1.2)); u.uLit.value = this.lit; u.uGo.value = this.go; u.uHer.value.copy(glows.uCat.value).addScaledVector(this.up, 0.62); this.light = damp(this.light, k * (1 + 0.35 * f), 5, dt); w.copy(b.copy(this.mid).addScaledVector(this.out, 0.65).lerp(u.uHer.value, f)).setW(lerp(1.7, 1.2, f)); this.lamp.set(lerp(0.10, 0.62, f), lerp(0.52, 0.42, f), lerp(0.50, 0.20, f)); c.copy(this.lamp).multiplyScalar(this.light);
  }
  /** The last one has gone out: she knows it now. What it calls comes out of the place where they went. */
  #known() {
    const G = this.game, p = this.cat.pos, m = this.mesh; this.gone = true; m.removeFromParent(); m.geometry.dispose(); m.material.uniforms.uMap.value.dispose(); m.material.dispose(); G.pockets.add('orb'); for (const [i, s] of [[0, 0], [0.12, 2], [0.26, 4]]) this.later.push([0.02 + i, () => this.#note(s, 1.5, glows.uCat.value)]); G.particles.sparkle(g.set(p.x, p.y + 0.62, p.z), 16, [2.4, 1.7, 0.9], 0.3);
    this.later.push([0.5, () => G.orbit?.({ x: this.cat.pos.x, y: this.cat.pos.y + 0.62, z: this.cat.pos.z })], [1.4, () => G.hud.hint('Now you know this spell. Press G for a light that circles around you, and G again to put it out', 9)]);
  }
}
