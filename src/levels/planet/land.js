import * as THREE from 'three';
import { rng, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { N, R, SIDES, TAN, W, heightTo, lean, noise3, survey } from './ball.js';
import { GLSL_AIR, GLSL_HAZE, lit, world } from './air.js';

// The ground and the water, in squares of 32 by 32 meters. A square is drawn when it can be seen over the curve of the ball, and further away with a sixteenth of its triangles.
// Every square hangs down a little at its edges, so that no gap opens between a fine one and a plain one.

const C = 32, M = N / C, Q = C + 3, V = THREE.Vector3, tmp = new V(), up = new V(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), yq = new THREE.Quaternion(), Y = new V(0, 1, 0), sc = new V();

/** Dry lichen, dark moss in the valleys, pale dust, slate where it is steep, and sand by the water. Placeholder, but in the colors that are meant. */
const groundMaterial = () => lit(new THREE.MeshStandardMaterial({ roughness: 1 }), 'ground', {
  color: `
    vec3 nB = normalize(vNB), uB = normalize(vB), tw = pow(abs(uB), vec3(6.)); tw /= tw.x+tw.y+tw.z; float gH = length(vB) - RAD, near = smoothstep(34., 5., distance(vB, uEye));
    vec4 a1 = tri(vB*.0093, tw), a2 = tri(vB*.047, tw), a3 = tri(vB*.31, tw), a4 = tri(vB*1.7, tw), a5 = tri(vB*5.9, tw); float level = dot(nB, uB);
    vec3 lichen = mix(vec3(.335,.285,.165), vec3(.275,.265,.185), a2.r), moss = mix(vec3(.060,.098,.074), vec3(.120,.150,.078), a3.g), dust = mix(vec3(.46,.40,.32), vec3(.38,.335,.29), a3.r), slate = mix(vec3(.070,.072,.082), vec3(.205,.195,.190), a3.g*.7+a4.r*.4);
    float wetland = smoothstep(5.5, 1.2, gH + (a1.r-.5)*9. + (a3.g-.5)*2.2); vec3 col = mix(lichen, moss, smoothstep(.30,.62, wetland*.75 + (a2.g-.45)*.9 + (a3.r-.5)*.5));
    col = mix(col, dust, smoothstep(.58,.72, a1.g*.55 + a2.b*.12 + a3.r*.42)*.8); col = mix(col, vec3(.27,.150,.115), smoothstep(.60,.70, a2.r*.5+a3.b*.18+a4.g*.32)*.55);
    float high = smoothstep(15., 24., gH + (a2.r-.5)*8.), steep = smoothstep(.90,.80, level + (a3.g-.5)*.12); col = mix(col, slate, max(steep, high*.85));
    col = mix(col, mix(vec3(.30,.265,.215), vec3(.40,.36,.30), a4.g)*mix(.55,1.,smoothstep(.05,.55,gH)), smoothstep(1.15,.45, gH + (a3.g-.5)*.7));
    float grain = (a3.g-.5)*.35 + (a4.g-.5)*.55 + (a5.g-.5)*.8*near; col *= .92 + grain; float peb = smoothstep(.27,.17,a5.b)*near; col = mix(col, mix(vec3(.17,.16,.155), vec3(.40,.37,.33), a5.a), peb*.5); diffuseColor.rgb = max(col, vec3(.005));`,
  bump: 'normal = leanN(triG(vB*.047, tw)*.45 + triG(vB*.31, tw)*.62 + (triG(vB*1.7, tw)*.85 + triG(vB*5.9, tw)*.95*near)*smoothstep(90., 12., distance(vB, uEye)));',
});

/** Shallow and clear. It shows the sky, the more the flatter one looks, and its waves are small and slow. */
const waterMaterial = () => new THREE.ShaderMaterial({ transparent: true, fog: false, uniforms: { ...world, uRipple: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, -99)) } },
  vertexShader: 'attribute float aD; varying vec3 vB; varying float vD; void main(){ vB = position; vD = aD; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vB; varying float vD; uniform sampler2D uNoise; uniform vec4 uRipple[6]; ${GLSL_AIR}${GLSL_HAZE}
    void main(){ if (vD < -.25) discard; vec3 up = normalize(vB), v = uEye - vB; float d = length(v); v /= d; float t = uTime, far = smoothstep(90., 8., d);
      vec3 p = vB, w = pow(abs(up), vec3(6.)); w /= w.x+w.y+w.z; vec2 a = (texture2D(uNoise, p.zy*.11 + t*.010)*w.x + texture2D(uNoise, p.xz*.11 + t*.010)*w.y + texture2D(uNoise, p.xy*.11 + t*.010)*w.z).rg + (texture2D(uNoise, p.zy*.37 - t*.021)*w.x + texture2D(uNoise, p.xz*.37 - t*.021)*w.y + texture2D(uNoise, p.xy*.37 - t*.021)*w.z).gr - 1.;
      vec3 ax = normalize(cross(up, vec3(.31,.2,.93))), ay = cross(up, ax); vec3 n = up + (ax*a.x + ay*a.y)*.075*far; for (int i = 0; i < 6; i++) { vec3 r = vB - uRipple[i].xyz; float l = length(r), age = t - uRipple[i].w; n += (r/max(l,.05))*sin((l - age*1.7)*9.)*exp(-abs(l - age*1.7)*2.2)*exp(-age*1.1)*.5; } n = normalize(n);
      float e = dot(up, uSunB), g = dot(up, uBigB), f = .03 + .97*pow(clamp(1. - dot(n, v), 0., 1.), 5.); vec3 r = reflect(-v, n); float mu = max(dot(r, up), 0.), dy = dayAt(e); vec3 lev = normalize(r - up*mu + up*1e-4);
      vec3 zen = mix(vec3(.0035,.006,.013), mix(vec3(.030,.040,.085), vec3(.040,.115,.165), smoothstep(-.02,.45,e)), dy), sky = mix(zen, rimAir(lev, e), exp(-mu*4.2)) + sunLight(e)*pow(max(dot(r, uSunB), 0.), 700.)*24. + bigLight(g, e)*pow(max(dot(r, uBigB), 0.), 90.)*1.6;
      vec3 deep = mix(vec3(.045,.085,.080), vec3(.012,.045,.052), smoothstep(.1,1.,vD))*(sunLight(e)*max(e,0.)*.5 + mix(vec3(.05,.07,.10), vec3(.6,.7,.72), dy)); float lap = smoothstep(.10,.0,abs(vD - .03 - .02*sin(t*.8 + a.x*9.)))*.35;
      float al = clamp(smoothstep(-.02,.75,vD)*.72 + f, 0., 1.)*smoothstep(-.03,.05,vD); vec3 c = mix(deep, sky, f) + vec3(.55,.55,.5)*lap*(dy*.8+.05); gl_FragColor = vec4(hazed(c, vB), max(al, lap)); }` });

export class Land {
  constructor(level) { this.level = level; this.group = new THREE.Group(); this.list = []; this.tufts = []; this.low = false; this.r = 0; }
  /** All six sides, one after the other. `rest` gives the browser a moment in between. */
  async build(rest) {
    const mat = groundMaterial(), full = [], thin = [], id = (i, j) => j * Q + i; for (let j = 0; j < Q - 1; j++) for (let i = 0; i < Q - 1; i++) { const a = id(i, j); full.push(a, a + 1, a + Q, a + 1, a + Q + 1, a + Q); } const st = [0, ...Array.from({ length: C / 4 + 1 }, (_, i) => 1 + i * 4), Q - 1]; for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < st.length - 1; i++) { const a = id(st[i], st[j]), b = id(st[i + 1], st[j]), c = id(st[i], st[j + 1]), d = id(st[i + 1], st[j + 1]); thin.push(a, b, c, b, d, c); }
    this.full = new THREE.BufferAttribute(new Uint16Array(full), 1); this.thin = new THREE.BufferAttribute(new Uint16Array(thin), 1); this.wet = waterMaterial(); this.ripples = 0;
    for (let s = 0; s < 6; s++) {
      const H = survey(s), [n, u, v] = SIDES[s], P = new Float32Array(W * W * 3), G = new Float32Array(W * W * 3); for (let j = 0, k = 0; j < W; j++) for (let i = 0; i < W; i++, k++) { const a = TAN[i], b = TAN[j], l = (R + H[k]) / Math.sqrt(1 + a * a + b * b); for (let c = 0; c < 3; c++) P[k * 3 + c] = (n[c] + u[c] * a + v[c] * b) * l; }
      for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) { const k = (j * W + i) * 3, e = k + 3, o = k - 3, f = k + W * 3, g = k - W * 3, ax = P[e] - P[o], ay = P[e + 1] - P[o + 1], az = P[e + 2] - P[o + 2], bx = P[f] - P[g], by = P[f + 1] - P[g + 1], bz = P[f + 2] - P[g + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = 1 / Math.hypot(x, y, z); G[k] = x * l; G[k + 1] = y * l; G[k + 2] = z * l; }
      for (let cj = 0; cj < M; cj++) for (let ci = 0; ci < M; ci++) this.#square(s, ci, cj, H, P, G, mat); await rest((s + 1) / 6);
    }
  }
  #square(s, ci, cj, H, P, G, mat) {
    const pos = new Float32Array(Q * Q * 3), nor = new Float32Array(Q * Q * 3), sea = new Float32Array(Q * Q * 3), dep = new Float32Array(Q * Q), g = new THREE.BufferGeometry(), at = (i) => Math.max(0, Math.min(C, i - 1)); let lo = 1e9, hi = -1e9;
    for (let j = 0, k = 0; j < Q; j++) for (let i = 0; i < Q; i++, k++) { const edge = !i || !j || i === Q - 1 || j === Q - 1, o = (cj * C + at(j) + 1) * W + ci * C + at(i) + 1, h = H[o], w = edge ? 1 - 1.6 / R : 1, t = R / (R + h); if (h < lo) lo = h; if (h > hi) hi = h; dep[k] = -h; for (let c = 0; c < 3; c++) { pos[k * 3 + c] = P[o * 3 + c] * w; nor[k * 3 + c] = G[o * 3 + c]; sea[k * 3 + c] = P[o * 3 + c] * t; } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(this.full); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false; this.group.add(m); const mid = g.boundingSphere.center.clone().normalize(), o = { m, mid, wide: g.boundingSphere.radius / R, hi: Math.max(hi, 0), lo, n: this.list.length };
    if (lo < 0.15) { const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.BufferAttribute(sea, 3)); w.setAttribute('aD', new THREE.BufferAttribute(dep, 1)); w.setIndex(this.full); w.computeBoundingSphere(); o.sea = new THREE.Mesh(w, this.wet); o.sea.matrixAutoUpdate = false; o.sea.renderOrder = 2; this.group.add(o.sea); }
    this.list.push(o);
  }
  /** Rings on the water where something fell in. Called with her own x and z, as the game does everywhere. */
  ripple(x, z) { const r = this.wet.uniforms.uRipple.value[this.ripples++ % 6], b = this.level.frame.ball(x, 0, z, tmp); r.set(b.x, b.y, b.z, shared.uTime.value); }

  /** `eye`: where the camera is, on the ball. What lies behind the curve is left out, for the shadows too. */
  update(eye) {
    const r = eye.length(), a = Math.acos(Math.min(1, (R - 1.1) / r)), d = up.copy(eye).divideScalar(r); for (const o of this.list) { const w = Math.acos(Math.max(-1, Math.min(1, d.dot(o.mid)))), on = w < a + Math.acos((R - 1.1) / (R + o.hi)) + o.wide; o.m.visible = on; if (o.sea) o.sea.visible = on; if (on) { const far = (w - o.wide) * R + (r - R - o.hi) > (o.m.geometry.index === this.thin ? 118 : 126); const ix = far ? this.thin : this.full; if (o.m.geometry.index !== ix) o.m.geometry.setIndex(ix); } o.w = w; }
    this.#grow(d);
  }

  // ---- Low plants, only round about her ----
  plant() {
    const g = blades(), n = this.low ? 90 : 210; this.tufts.forEach((t) => { t.removeFromParent(); t.dispose(); }); this.tufts = []; this.free = []; this.each = n; const mat = (this.leaf ||= lit(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), 'tuft', { uniforms: {},
      vertHead: 'uniform vec3 uEye; uniform float uTime;', vert: `vec3 rootB = (uToBall*toW*vec4(0.,0.,0.,1.)).xyz; transformed *= smoothstep(${this.low ? '30., 22.' : '44., 32.'}, distance(rootB, uEye)); { float sw = sin(uTime*1.3 + rootB.x*.35 + rootB.z*.27) + .5*sin(uTime*2.9 + rootB.y*.9); transformed.xz += vec2(.8,.5)*sw*position.y*position.y*.16; }`,
      color: 'diffuseColor.rgb = mix(mix(vec3(.115,.120,.070), vec3(.24,.20,.115), vS), vec3(.42,.335,.20), smoothstep(.10,.42,vP.y)*(.45+.55*fract(vS*7.)));', bump: 'normal = normalize(mix(normal, normalize(vUpV), .72));' })); this.leafLow = this.low;
    for (let i = 0; i < (this.low ? 12 : 20); i++) { const t = new THREE.InstancedMesh(g, mat, n); t.frustumCulled = true; t.visible = false; t.receiveShadow = true; t.matrixAutoUpdate = false; this.group.add(t); this.tufts.push(t); this.free.push(t); } for (const o of this.list) o.t = null;
  }
  /** One square at a time, so that no picture has to wait for it. */
  #grow(d) {
    const reach = (this.low ? 30 : 44) / R; for (const o of this.list) if (o.t && o.w > o.wide + reach + 0.03) { o.t.visible = false; this.free.push(o.t); o.t = null; } let best = null; for (const o of this.list) if (!o.t && !o.bare && o.w < o.wide + reach && (!best || o.w < best.w)) best = o; if (!best || !this.free.length) return; const o = best, t = (o.t = this.free.pop()), r = rng(o.n * 977 + 13), side = Math.floor(o.n / (M * M)), k = o.n % (M * M), ci = k % M, cj = Math.floor(k / M), [n, u, v] = SIDES[side]; let c = 0;
    for (let i = 0; i < this.each * 2 && c < this.each; i++) { const a = Math.tan((((ci + r()) / M) * 2 - 1) * Math.PI / 4), b = Math.tan((((cj + r()) / M) * 2 - 1) * Math.PI / 4), yaw = r() * 6.28, big = 0.6 + r() * r() * 1.1; tmp.set(n[0] + u[0] * a + v[0] * b, n[1] + u[1] * a + v[1] * b, n[2] + u[2] * a + v[2] * b).normalize(); const h = heightTo(tmp.x, tmp.y, tmp.z), thick = noise3(tmp.x * 17, tmp.y * 17, tmp.z * 17); if (h < 0.7 || h > 19 || thick < -0.12 + r() * 0.3) continue; lean(tmp, up); if (up.dot(tmp) < 0.86) continue; q4.setFromUnitVectors(Y, up).multiply(yq.setFromAxisAngle(Y, yaw)); t.setMatrixAt(c++, m4.compose(tmp.multiplyScalar(R + h - 0.02), q4, sc.setScalar(big * (0.8 + smooth(-0.1, 0.4, thick) * 0.5)))); }
    t.count = c; if (!c) { o.bare = true; o.t = null; this.free.push(t); return; } t.instanceMatrix.needsUpdate = true; t.boundingSphere = o.m.geometry.boundingSphere; t.visible = true;
  }
  sizes(low) { if (low === this.low && this.tufts.length) return; this.low = low; if (this.leaf) { this.leaf.dispose(); this.leaf = null; } this.plant(); }
}

/** A tuft of eleven narrow blades that bend outward. */
function blades() {
  const r = rng(3), p = [], nn = [], ix = []; for (let i = 0; i < 11; i++) { const a = i * 2.4 + r() * 0.6, d = 0.02 + r() * 0.09, h = 0.20 + r() * 0.24, w = 0.010 + r() * 0.006, out = 0.05 + r() * 0.16, s = Math.sin(a), c = Math.cos(a), b = p.length / 3; for (let k = 0; k < 4; k++) { const t = k / 3, o = d + out * t * t, e = w * (1 - t * t); if (k < 3) { p.push(s * o + c * e, h * t, c * o - s * e, s * o - c * e, h * t, c * o + s * e); nn.push(s, 0.6, c, s, 0.6, c); } else { p.push(s * o, h * t * 0.95, c * o); nn.push(s, 0.6, c); } } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4, b + 4, b + 3, b + 5, b + 4, b + 5, b + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); return g;
}
