import * as THREE from 'three';
import { damp, lerp, smooth, TAU } from '../../../core/util.js';
import { shared } from '../../../world/materials.js';

// A ring of colored light, about twice as high as a cat, with white behind it. There are two of them, one in the brush and one on the other side. It opens wider for somebody bigger.

const HUE = /* glsl */`
/** The colors of a rainbow from red (0) to violet (1), a little paler than in a paint box. */
vec3 bow(float h){ h = clamp(h, 0., 1.)*.80; vec3 c = clamp(abs(fract(h + vec3(0., .6667, .3333))*6. - 3.) - 1., 0., 1.); c = c*c*(3. - 2.*c); return mix(vec3(dot(c, vec3(.3, .5, .2))), c, .82) + .06; }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }`;
export { HUE };

/** Half as wide and half as high as it is for a cat, and for something with a cat on its back. */
const CAT = [0.44, 0.62], BIG = [0.90, 1.24], EDGE = 1.75, R = 3.8;
/** How high the specks of color rise, in the void and in the brush: there they come out above the bushes, and that is what one sees of it from farther away */
const RISE = 1.3, OVER = 4.2;

/** The shaders are made once for both of them. */
function look() {
  if (look.made) return look.made; const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, premultipliedAlpha: true };
  const ring = () => new THREE.ShaderMaterial({ ...over, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime, uFlash: { value: 0 }, uLum: { value: 1 }, uWide: { value: 0 }, uThru: { value: 0 } }, vertexShader: 'varying vec2 vQ; varying float vNear; void main(){ vQ = position.xy*2.; vec4 m = modelViewMatrix*vec4(position, 1.); vNear = mix(.22, 1., smoothstep(1.0, 2.6, length((modelViewMatrix*vec4(0., 0., 0., 1.)).xyz))); gl_Position = projectionMatrix*m; }',
    fragmentShader: `varying vec2 vQ; varying float vNear; uniform float uTime, uFlash, uLum, uWide, uThru; ${HUE}
      void main(){ vec2 q = vQ*${EDGE.toFixed(2)}; float t = uTime, r = length(q), a = atan(q.y, q.x); vec2 s = vec2(cos(a), sin(a)); float slow = n2(s*1.7 + vec2(t*.21, -t*.17)) - .5, fine = n2(s*4.3 + vec2(-t*.33, t*.27) + r*2.) - .5; r += (slow*.10 + fine*.045)*smoothstep(.35, .9, r);
        float k = (1. - r)/.50, in1 = smoothstep(1.03, .90, r); vec3 c = bow(k*.98 + fine*.16 + slow*.10); c = mix(c, vec3(1.02, 1., .98), .14 + .30*smoothstep(-.1, .45, fine + slow*.6)); c *= .86 + .40*n2(vec2(a*1.9 - t*.35, r*5. + t*.2));
        // Behind the colors it is white, and the white moves slowly, like milk in water, with a breath of the colors in it
        vec2 w = q*1.6; w += vec2(n2(w*1.3 + t*.16), n2(w*1.3 - t*.13 + 7.))*1.1; float m = n2(w + vec2(t*.10, -t*.08)); vec3 milk = mix(vec3(1.), .5 + .75*bow(abs(fract(m*.9 + r*.2 - t*.02)*2. - 1.)), .30 + .22*smoothstep(.2, .9, r))*(.86 + .22*m); vec3 body = mix(c*1.05, milk*1.18, smoothstep(.50, 1.20, k + slow*.45));
        body += c*.28*exp(-pow((r - .90)*11., 2.)); float out1 = exp(-max(0., r - .97)*6.5)*(1. - in1)*smoothstep(${EDGE.toFixed(2)}, 1.25, r); vec3 halo = bow(.02 + (r - 1.)*-.4 + .10*slow)*.55 + bow(abs(fract(a*.159 + t*.02)*2. - 1.))*.30;
        vec3 col = body*in1 + halo*out1*.55; float al = in1*.97 + out1*.10; col += vec3(2.2)*uFlash*(in1 + out1); gl_FragColor = vec4(col*uLum, al)*vNear*(1. - uThru); }` });
  const glow = () => new THREE.ShaderMaterial({ ...over, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uTime: shared.uTime, uFlash: { value: 0 }, uLum: { value: 1 }, uWide: { value: 0 } }, vertexShader: 'attribute vec2 at; varying vec2 vA; void main(){ vA = at; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 vA; uniform float uTime, uFlash, uLum, uWide; ${HUE}
      void main(){ float r = length(vA), t = uTime, a = n2(vA*2.6 + vec2(t*.22, t*.15)), b = n2(vA*2.6*1.7 - vec2(t*.19, -t*.24)); float net = pow(1. - abs(a - b), 9.); vec3 c = bow(abs(fract(.05 + r*.55 + a*.18 - t*.013)*2. - 1.)); float k = pow(max(0., 1. - r), 1.7); gl_FragColor = vec4(c*k*(.20 + .62*net + uFlash*.9)*uLum*(1. + uWide*.7), 0.); }` });
  const motes = () => new THREE.ShaderMaterial({ ...over, uniforms: { uTime: shared.uTime, uFlash: { value: 0 }, uLum: { value: 1 }, uWide: { value: 0 }, uH: { value: 900 }, uRise: { value: RISE }, uThick: { value: new THREE.Vector2(1, .12) } }, vertexShader: `attribute vec4 seed; uniform float uTime, uH, uWide, uRise; uniform vec2 uThick; varying vec3 vC; varying float vA; ${HUE}
      void main(){ float t = uTime*(.05 + .05*seed.w) + seed.x, f = fract(t), a = seed.y*6.283 + t*1.7; float w = mix(.60, 1.0, uWide)*(.5 + .8*seed.z), up = f*max(uRise*(.45 + .55*seed.z), 2.2*uWide); w *= 1. + .35*max(0., up - 1.2); vec3 p = vec3(cos(a)*w, .06 + up, sin(a)*w*.55); vC = bow(fract(seed.w*3.1 + f*.4)); vA = sin(f*3.1416)*(.55 + .45*sin(uTime*1.7 + seed.y*40.)); vec4 m = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*m; gl_PointSize = max(.034*(.6 + seed.z)*uH/max(.1, -m.z), uH*uThick.y*.0135*(.7 + .6*seed.z)*(1. - smoothstep(35., 100., -m.z))); }`,
    fragmentShader: 'varying vec3 vC; varying float vA; uniform float uLum; uniform vec2 uThick; void main(){ vec2 q = gl_PointCoord*2. - 1.; float a = pow(max(0., 1. - dot(q, q)), 2.2)*vA; if (a < .01) discard; gl_FragColor = vec4(vC*a*uLum*uThick.x, a*uThick.y); }' });
  return (look.made = { ring, glow, motes });
}

export class Gate {
  /** `floor(x, z)`: how high the ground is there. `lum`: how bright it is beside what is round it. */
  constructor(parent, { x, z, yaw }, floor, { lum = 1, over = false } = {}) {
    this.x = x; this.z = z; this.yaw = yaw; this.s = Math.sin(yaw); this.c = Math.cos(yaw); this.y = floor(x, z); this.wide = 0; this.want = 0; this.flash = 0; this.last = null; const M = look(), g = (this.group = new THREE.Group()); g.position.set(x, this.y, z); g.rotation.y = yaw; parent.add(g);
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.ring()); this.ring.renderOrder = 4; g.add(this.ring);
    // The light on the ground follows the ground
    { const A = 40, B = 9, P = [], T = [], ix = []; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = (i / A) * TAU, r = (j / B) ** 1.3, u = Math.sin(a) * r, v = Math.cos(a) * r, lx = u * R, lz = v * R, wx = x + lx * this.c + lz * this.s, wz = z - lx * this.s + lz * this.c; P.push(lx, floor(wx, wz) - this.y + 0.012, lz); T.push(u, v); if (i && j) { const q = j * (A + 1) + i, o = q - A - 1; ix.push(o - 1, q - 1, q, o - 1, q, o); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('at', new THREE.Float32BufferAttribute(T, 2)); q.setIndex(ix); this.glow = new THREE.Mesh(q, M.glow()); this.glow.renderOrder = 2; g.add(this.glow); }
    { const n = over ? 34 : 14, S = []; for (let i = 0; i < n; i++) S.push((i * 0.618) % 1, (i * 0.381) % 1, (i * 0.733) % 1, (i * 0.271) % 1); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('seed', new THREE.Float32BufferAttribute(S, 4)); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 5); this.motes = new THREE.Points(q, M.motes()); this.motes.renderOrder = 5; if (over) { const U = this.motes.material.uniforms; U.uRise.value = OVER; U.uThick.value.set(1.15, .92); /* in front of a bright sky they keep their color */ } g.add(this.motes); }
    this.all = [this.ring, this.glow, this.motes].map((m) => m.material.uniforms); this.lum(lum); this.update(0, 900);
  }
  lum(v) { for (const u of this.all) u.uLum.value = v; }
  /** Half the width and half the height it has now. */
  get size() { const k = smooth(0, 1, this.wide); return [lerp(CAT[0], BIG[0], k), lerp(CAT[1], BIG[1], k)]; }
  /** Where a place is, seen from it: to the side, and in front (above 0) or behind it. */
  local(q) { const dx = q.x - this.x, dz = q.z - this.z; return [dx * this.c - dz * this.s, dx * this.s + dz * this.c]; }
  far(q) { return Math.hypot(q.x - this.x, q.z - this.z); }
  /** Has somebody at `q` just gone through? 1 toward the near side, -1 toward the far side, 0 not. */
  through(q, more = 0.05) {
    const [u, w] = this.local(q), l = this.last, [a, b] = this.size, up = q.y - this.y; this.last = [u, w]; if (!l || Math.abs(w) > 4 || Math.abs(l[1]) > 4 || l[1] > 0 === w > 0) return 0; const k = l[1] / (l[1] - w), at = l[0] + (u - l[0]) * k; return Math.abs(at) < a + more && up > -0.4 && up < b * 2 ? (w > 0 ? 1 : -1) : 0;
  }
  /** Does one look through it at somebody? From `eye` to `q`. 0: past it, 1: right through the middle. */
  thru(eye, q) { const [u, w] = this.local(eye), [v, z] = this.local(q); if (w > 0 === z > 0) return 0; const k = w / (w - z), [a, b] = this.size; return smooth(1.75, 1.05, Math.hypot((u + (v - u) * k) / a, (lerp(eye.y, q.y + 0.25, k) - this.y - b) / b)); }
  /** `h`: how many pixels high the picture is, for the size of the specks. `eye`: the camera, `q`: the cat. When she stands behind it one sees her through it, and not a green cat in a fog. */
  update(dt, h, eye, q) {
    if (eye) { const U = this.ring.material.uniforms.uThru; U.value = damp(U.value, this.thru(eye, q) * 0.9, 7, dt); }
    this.wide = this.want > this.wide ? Math.min(this.want, this.wide + dt * 1.9) : Math.max(this.want, this.wide - dt * 0.9); this.flash = damp(this.flash, 0, 3.2, dt); const [a, b] = this.size; this.ring.scale.set(a * 2 * EDGE, b * 2 * EDGE, 1); this.ring.position.y = b + 0.035; for (const u of this.all) { u.uFlash.value = this.flash; u.uWide.value = this.wide; } this.motes.material.uniforms.uH.value = h;
  }
}
