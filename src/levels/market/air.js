import * as THREE from 'three';
import { LIGHT, GLSL_WAY } from './light.js';

// Everything that hangs in the air: the lamps, the falling snow, the night itself, and the picture that stands upside down in the wet stones.

const quad = (g) => { g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** All the small lamps, as soft spots that always face the camera. The groups can be dimmed: 0 the stalls, 1 the strings over the square, 2 the great tree */
export function makeBulbs(B) {
  const g = quad(new THREE.InstancedBufferGeometry()); g.setAttribute('at', new THREE.InstancedBufferAttribute(B.at, 3)); g.setAttribute('look', new THREE.InstancedBufferAttribute(B.look, 4, true)); g.setAttribute('grp', new THREE.InstancedBufferAttribute(B.group, 2, true)); g.instanceCount = B.n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uGroup: { value: new THREE.Vector4(1, 1, 0, 0) }, uTime: { value: 0 }, uH: { value: 900 }, uK: { value: 9 } },
    vertexShader: /* glsl */`attribute vec3 at; attribute vec4 look; attribute vec2 grp; uniform vec4 uGroup; uniform float uTime, uH, uK; varying vec2 vU; varying vec3 vC;
      void main(){ vec4 p = viewMatrix*vec4(at, 1.); int i = int(grp.x*255.+.5); float s = look.w*.05*1.35, px = -p.z*2./(projectionMatrix[1][1]*uH), r = max(s*2.4, px*1.6), f = i == 0 ? uGroup.x : i == 1 ? uGroup.y : uGroup.z; f *= .93 + .07*sin(uTime*7. + at.x*31. + at.z*17.);
        vU = position.xy*(r/s); float k = s/r*2.4; vC = look.rgb*look.rgb*uK*f*clamp(k*k, 0., 1.)*exp(p.z*.004); p.xyz += vec3(position.xy*r, s*.7); gl_Position = f < .003 ? vec4(2., 2., 2., 1.) : projectionMatrix*p; }`,
    fragmentShader: /* glsl */`varying vec2 vU; varying vec3 vC; void main(){ float d = length(vU), big = max(fwidth(d), .001), core = smoothstep(1. + big, 1. - big, d), halo = exp(-d*2.4)*.35*smoothstep(2.4, 1.6, d); gl_FragColor = vec4(vC*(core*mix(1.5, .8, d) + halo), 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}

/** Snow clouds over a lit town, and out of the light of the lamps almost black */
export function makeNight() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform float uTime; float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); vec2 p = d.xz/(y + .18)*1.3 + uTime*.006; float c = n(p)*.5 + n(p*2.1+3.)*.3 + n(p*4.3+9.)*.2; vec3 s = mix(vec3(.0042,.0052,.0100), vec3(.0011,.0020,.0062), smoothstep(0., .6, y)); s += vec3(.0050,.0036,.0030)*c*smoothstep(1., .05, y) + vec3(.0085,.0052,.0030)*exp(-y*7.); gl_FragColor = vec4(s, 1.); }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/** Falling snow: a box of flakes that moves along with the camera, each lit by the lamps where it is. None fall under a roof */
export class Snowfall {
  constructor(n, roofs) {
    const g = quad(new THREE.InstancedBufferGeometry()), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; this.n = n; this.t = 0;
    this.roofs = roofs; this.wait = 0; const list = roofs.slice(0, 20), R = list.map(() => new THREE.Vector4()), S = list.map(() => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...LIGHT, uT: { value: 0 }, uEye: { value: new THREE.Vector3() }, uH: { value: 900 }, uR: { value: R }, uS: { value: S }, uWind: { value: new THREE.Vector2(0.35, 0.12) } },
      vertexShader: /* glsl */`attribute vec4 seed; uniform float uT, uH; uniform vec3 uEye; uniform vec2 uWind; uniform vec4 uR[${list.length}], uS[${list.length}]; varying vec2 vU; varying vec4 vC; ${GLSL_WAY}
        void main(){ const vec3 B = vec3(26., 13., 26.); float sp = .75 + seed.w*.55; vec3 p = seed.xyz*B; p.y -= uT*sp; p.xz += uWind*uT*(.6 + seed.w*.8) + vec2(sin(uT*.9 + seed.x*40.), cos(uT*.7 + seed.z*40.))*.22; p = mod(p - uEye + B*.5, B) + uEye - B*.5; p.y += 2.2;
          float hide = step(p.y, .03); for (int i = 0; i < ${list.length}; i++) { vec2 d = p.xz - uR[i].xy; vec2 l = vec2(d.x*uS[i].x - d.y*uS[i].y, d.x*uS[i].y + d.y*uS[i].x); if (abs(l.x) < uR[i].z && abs(l.y) < uR[i].w && p.y < uS[i].z) hide = 1.; }
          vec4 v = viewMatrix*vec4(p, 1.); float dist = -v.z, s = .0055 + .006*seed.y*seed.y, px = dist*2./(projectionMatrix[1][1]*uH), r = max(s, px*.9), k = min(1., s*s/(r*r)*1.2); vec4 w = wayAt(p); vec3 to = normalize(cameraPosition - p); float l = w.w*(1. + .5*length(w.xyz)*pow(max(dot(-to, normalize(w.xyz + 1e-4)), 0.), 2.)) + .010;
          vC = vec4(mix(vec3(.95,.93,.86), vec3(1.,.84,.64), clamp(l*4., 0., 1.))*l*1.5, .85*k*smoothstep(.5, 1.7, dist)*smoothstep(13., 9., dist)); vU = position.xy; float a = seed.x*6.; mat2 T = mat2(cos(a), sin(a), -sin(a), cos(a)); v.xy += T*(position.xy*vec2(1., .8 + .4*seed.z))*r; gl_Position = hide > .5 || dist < .2 ? vec4(2., 2., 2., 1.) : projectionMatrix*v; }`,
      fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float d = dot(vU, vU); if (d > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a*(1.-d*d)); }' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /** Only the 20 roofs nearest to the camera are looked at */
  update(dt, cam) {
    if ((this.wait -= dt) < 0) { const c = cam.position, d = (r) => Math.hypot(r.x - c.x, r.z - c.z), R = this.mat.uniforms.uR.value, S = this.mat.uniforms.uS.value; this.wait = 0.4; this.roofs.map((r) => [d(r), r]).sort((a, b) => a[0] - b[0]).slice(0, R.length).forEach(([, r], i) => { R[i].set(r.x, r.z, r.hx + 0.1, r.hz + 0.1); S[i].set(Math.cos(r.yaw), Math.sin(r.yaw), r.y1, 0); }); }
    this.t += dt; const u = this.mat.uniforms; u.uT.value = this.t; u.uEye.value.copy(cam.position);
  }
}

const R = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector4(), C = new THREE.Vector4(), PL = new THREE.Plane(), T = new THREE.Vector3();
/** The square upside down, drawn a second time and smaller, for the water between the stones. It comes out left for right: the ground turns it back */
export class Mirror {
  constructor() { this.cam = new THREE.PerspectiveCamera(); this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.busy = false; this.hide = []; this.level = 0; }
  size(w, h) { this.target.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); }
  draw(renderer, scene, camera) {
    if (this.busy) return; this.busy = true; const v = this.cam, y = this.level; P.setFromMatrixPosition(camera.matrixWorld); v.position.set(P.x, 2 * y - P.y, P.z); camera.getWorldDirection(T); R.set(P.x + T.x, 2 * y - P.y - T.y, P.z + T.z); N.set(0, 1, 0).applyQuaternion(camera.quaternion); v.up.set(N.x, -N.y, N.z); v.lookAt(R); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert(); v.projectionMatrix.copy(camera.projectionMatrix);
    // Nothing below the ground may get into the picture
    PL.setFromNormalAndCoplanarPoint(N.set(0, 1, 0), P.set(0, y, 0)).applyMatrix4(v.matrixWorldInverse); C.set(PL.normal.x, PL.normal.y, PL.normal.z, PL.constant); const e = v.projectionMatrix.elements; Q.set((Math.sign(C.x) + e[8]) / e[0], (Math.sign(C.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); C.multiplyScalar(2 / C.dot(Q)); e[2] = C.x; e[6] = C.y; e[10] = C.z + 1; e[14] = C.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const was = this.hide.map((o) => o.visible); for (const o of this.hide) o.visible = false; const t = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.target); renderer.state.buffers.depth.setMask(true); renderer.clear(); renderer.render(scene, v); renderer.shadowMap.autoUpdate = sh; renderer.setRenderTarget(t); this.hide.forEach((o, i) => { o.visible = was[i]; }); this.busy = false;
  }
  dispose() { this.target.dispose(); }
}

/** Marks in the snow that are made while she plays: her own paws, and where something hot has rolled. A round of 320, the oldest go first */
export class Prints {
  constructor(world, n = 320) {
    this.w = world; this.n = n; this.i = 0; this.last = {}; this.low = {}; const g = (this.g = new THREE.BufferGeometry()), idx = []; this.p = new Float32Array(n * 12); this.u = new Float32Array(n * 16); for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('look', new THREE.BufferAttribute(this.u, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute vec4 look; varying vec4 vL; varying float vD; void main(){ vL = look; vec4 p = viewMatrix*vec4(position, 1.); vD = -p.z; gl_Position = projectionMatrix*p; }',
      fragmentShader: /* glsl */`varying vec4 vL; varying float vD; float oval(vec2 q, vec2 c, vec2 r, float a){ q -= c; float s = sin(a), k = cos(a); q = vec2(q.x*k + q.y*s, q.y*k - q.x*s)/r; return smoothstep(1.4, .5, length(q)); }
        void main(){ vec2 q = vL.xy; float a; if (vL.z > .5) a = smoothstep(1., .3, length(q)); else a = max(max(max(oval(q, vec2(-.68, .18), vec2(.17, .25), .35), oval(q, vec2(-.25, .62), vec2(.18, .27), .1)), max(oval(q, vec2(.25, .62), vec2(.18, .27), -.1), oval(q, vec2(.68, .18), vec2(.17, .25), -.35))), max(oval(q, vec2(0., -.26), vec2(.36, .28), 0.), max(oval(q, vec2(-.30, -.50), vec2(.27, .18), -.3), oval(q, vec2(.30, -.50), vec2(.27, .18), .3)))); a *= vL.w*smoothstep(12., 5., vD); gl_FragColor = vec4(mix(vec3(1.), vL.z > .5 ? vec3(.42,.46,.55) : vec3(.36,.38,.44), a), 1.); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  add(x, z, yaw, r, kind = 0, k = 1) {
    const h = this.w.snowAt(x, z); if (h < 0.02) return false; const i = this.i; this.i = (i + 1) % this.n; const s = Math.sin(yaw), c = Math.cos(yaw); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => { const X = x + (a * c + b * s) * r, Z = z + (b * c - a * s) * r, o = (i * 4 + j) * 3; this.p[o] = X; this.p[o + 1] = this.w.snowAt(X, Z) + 0.004; this.p[o + 2] = Z; this.u.set([a, b, kind, k], (i * 4 + j) * 4); }); this.g.attributes.position.needsUpdate = this.g.attributes.look.needsUpdate = true; return true;
  }
  /** Her feet: a print wherever one of them has come down in a new place. The joints lie well above the paws, so each foot learns how low it gets */
  walk(p) { const b = p.model.bones; if (!b || !p.grounded || p.host || p.speed < 0.15) return; for (const n of ['fFootL', 'fFootR', 'hFootL', 'hFootR']) { b[n].getWorldPosition(P); const l = (this.last[n] ||= new THREE.Vector3(1e9, 0, 0)), h = P.y - p.pos.y, low = (this.low[n] = Math.min((this.low[n] ?? 1) + 0.0002, h)); if (h > low + 0.014 || Math.hypot(P.x - l.x, P.z - l.z) < 0.13) continue; l.copy(P); const f = n[0] === 'f' ? 0.024 : 0.05; this.add(P.x + Math.sin(p.yaw) * f, P.z + Math.cos(p.yaw) * f, p.yaw + 0.16 * Math.sin(P.x * 40 + P.z * 31), 0.030, 0, 0.72 + 0.22 * Math.sin(P.x * 57)); } }
}
