import * as THREE from 'three';
import { clamp, rng, smooth } from '../../../core/util.js';
import { shared } from '../../../world/materials.js';
import { SEA } from '../layout.js';

// The white water of the dive boat under way: a low wave that runs along the hull from the bow, the drops it throws off, and what stays behind on the sea. Foam lies still in the water, and the boat goes past it: so its pattern is taken from the place in the world, and nothing slides along.

const LONG = 11.5, STERN = -LONG / 2, FRONT = 4.1, GONE = 13, TOP = 9.5;
/** Half the width of the hull at the water, in the measures of the boat (town/diveboat.js). */
const hull = (z) => { const a = (z - STERN) / LONG, t = Math.min(1, a + 0.1 * smooth(0.5, 1, a)); return 1.68 * (t < 0.5 ? 0.92 + 0.08 * smooth(0, 0.4, t) : Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2.5) ** 0.62); };
/** How far to the side the water has run that was thrown off at the bow `age` seconds ago. k: how fast the boat goes, 0 to 1. The same in GLSL below. */
const REACH = 'float reach(float age, float k){ return .16 + k*(.95*(1. - exp(-1.6*age)) + .36*age); }', reach = (age, k) => 0.16 + k * (0.95 * (1 - Math.exp(-1.6 * age)) + 0.36 * age);

/** foam(p, c, h): how white the water is at p when c of it is covered, 1 is all. First it is thick, then holes open in it, then only a net of lines is left. h: how high the foam stands there, for the light on it. */
const FOAM = /* glsl */`
  uniform sampler2D uNoise;
  vec2 rnd2(vec2 p){ p = mod(p, 289.); return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))))*4375.85); }
  float cells(vec2 p){ vec2 n = floor(p), f = p - n; float a = 9., b = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + rnd2(n + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
  float foam(vec2 p, float c, out float h){
    float w = length(fwidth(p)); vec4 n = texture2D(uNoise, p*.21), m = texture2D(uNoise, p*1.3 + .4); vec2 q = p + (n.rg - .5)*1.1 + (m.rg - .5)*.22; float t = c*.92 + (n.b - .5)*.60*smoothstep(0., .3, c), a = cells(q*1.25) + (m.g - .5)*.30, b = cells(q*3.7 + 5.) + (m.r - .5)*.35;
    float thick = smoothstep(t + .05, t - .16 - w, a), fine = smoothstep(t*1.25 + .05, t*1.25 - .20 - w*2., b); h = clamp(.30 + (t - a)*.55 + (fine - .5)*.40 + (m.b - .5)*.9 + (n.a - .5)*.5, 0., 1.);
    return mix(clamp(thick*(.38 + .62*fine) + fine*smoothstep(.10, .5, t)*.22, 0., 1.), clamp(c*.72, 0., 1.), smoothstep(.25, 1.1, w))*smoothstep(.015, .07, c); }
  // Air bubbles under the surface make the water milky, and the foam lies on top of them
  vec4 white(float f, float h, float milk){ float a = max(f, milk*(1. - f*.4)); return vec4(mix(vec3(.50,.86,.86), mix(vec3(.60,.79,.82), vec3(1.,1.,.985), h), clamp(f/max(a, .001), 0., 1.)), a*.96); }`;
const mat = (o, vert, frag) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNoise: shared.uNoise, ...o.uniforms }, vertexShader: vert, fragmentShader: frag, ...o.more });

/** Behind it: a strip that is laid out along the way it has come. */
const N = 84, ACROSS = [-1.06, -0.9, -0.72, -0.5, -0.27, -0.12, 0, 0.12, 0.27, 0.5, 0.72, 0.9, 1.06], STEP = 1.4;
export class Wake {
  constructor(level) {
    this.level = level; this.list = []; this.k = this.time = 0; const M = ACROSS.length, g = (this.geo = new THREE.BufferGeometry()), ix = []; this.P = new Float32Array(N * M * 3); this.A = new Float32Array(N * M * 4); for (let i = 0; i < N - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aW', new THREE.BufferAttribute(this.A, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    // aW: how far to the side in meters, half the width, age, how strong
    this.mesh = new THREE.Mesh(g, mat({ more: { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 } }, 'attribute vec4 aW; varying vec4 vA; varying vec2 vP; void main(){ vA = aW; vP = position.xz; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }', /* glsl */`varying vec4 vA; varying vec2 vP; ${FOAM}
      void main(){
        float x = abs(vA.x), w = vA.y, age = vA.z, k = vA.w; vec4 n = texture2D(uNoise, vP*.17 + .1); float rag = (n.g - .5)*1.5 + (n.r - .5)*.6;
        // The boil of the screw in the middle, and the wave of the bow on its way out to both sides
        float wide = 1.25 + .17*age, mid = smoothstep(wide + .55, wide - .45, x + rag), band = .55 + .20*age, arm = smoothstep(band, band*.15, abs(x - w + band*.8 + rag*.35));
        float c = max(mid*(.98*exp(-age*.40) + .12*exp(-age*.12)), arm*.60*exp(-age*.45)); c = max(c, smoothstep(w, w - .7, x)*.10*exp(-age*.35))*k; float h, f = foam(vP, c, h), end = 1. - smoothstep(${(GONE - 4).toFixed(1)}, ${GONE.toFixed(1)}, age);
        gl_FragColor = white(f*end, h, end*k*(smoothstep(wide + 1.3, wide - .9, x + rag*.7)*.72*exp(-age*.17) + arm*.26*exp(-age*.35))); }`));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; this.mesh.userData.noWall = true; level.scene.add(this.mesh); this.bow = new Bow(level);
  }
  /** Everything that is drawn. */
  get all() { return [this.mesh, this.bow.sheet, this.bow.drops]; }
  clear() { this.list.length = 0; this.mesh.visible = false; this.k = 0; this.bow.hide(); }
  update(dt, B, speed) {
    const L = this.list, k = clamp(speed / TOP), old = LONG * 0.86 / Math.max(speed, 1.5); for (const o of L) o.age += dt; while (L.length && L.at(-1).age > GONE) L.pop(); const s = Math.sin(B.yaw), c = Math.cos(B.yaw), x = B.x + s * (STERN + 0.12), z = B.z + c * (STERN + 0.12), now = { x, z, s, c, age: 0, k: smooth(0.6, 6.5, speed), v: k, old }; if (speed > 0.5 && (!L.length || Math.hypot(L[0].x - x, L[0].z - z) > STEP)) { L.unshift(now); if (L.length > N - 1) L.pop(); }
    this.bow.update(dt, B, speed, this.level.tide); this.mesh.visible = L.length > 1; if (!this.mesh.visible) return; const M = ACROSS.length, T = this.level.tide;
    for (let i = 0; i < N; i++) { const o = i ? L[Math.min(i - 1, L.length - 1)] : speed > 0.5 ? now : L[0], w = 1.45 + reach(o.age + o.old, o.v), y = SEA + T.surf(o.x, o.z, -4) + 0.035, boil = 0.15 * o.k * Math.exp(-(((o.age - 0.42) / 0.36) ** 2)), roll = 0.07 * o.k * Math.exp(-o.age * 0.5); for (let j = 0; j < M; j++) { const u = ACROSS[j] * w, q = i * M + j; this.P[q * 3] = o.x + o.c * u; this.P[q * 3 + 1] = y + boil * Math.max(0, 1 - (u / 1.7) ** 2) + (Math.abs(ACROSS[j]) === 0.9 ? roll : 0); this.P[q * 3 + 2] = o.z - o.s * u; this.A[q * 4] = u; this.A[q * 4 + 1] = w; this.A[q * 4 + 2] = o.age; this.A[q * 4 + 3] = o.k; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aW.needsUpdate = true;
  }
}

/** Along the hull: the wave it pushes aside, and the drops that fly off it. Both are in the measures of the boat, but level with the sea. */
class Bow {
  constructor(level) {
    const Q = level.game.settings.quality, R = rng(9), rows = 64, wide = 11, P = [], A = [], ix = []; this.U = { uV: { value: 0 }, uK: { value: 0 }, uT: { value: 0 } };
    for (const e of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= rows; i++) { const z = FRONT + (STERN - FRONT) * (i / rows) ** 1.25; for (let j = 0; j <= wide; j++) { P.push(e * (hull(z) - 0.03), 0, z); A.push(j / wide, FRONT - z, e); } } for (let i = 0; i < rows; i++) for (let j = 0; j < wide; j++) { const a = o + i * (wide + 1) + j, b = a + wide + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(ix);
    this.sheet = new THREE.Mesh(g, mat({ uniforms: this.U, more: { depthWrite: true, /* or the picture gets a dark line where the hull meets the sea behind it, see photo/pass.js */ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8 } }, /* glsl */`attribute vec3 aB; uniform float uV, uK, uT; varying vec3 vB; varying vec2 vP; uniform sampler2D uNoise; ${REACH}
      void main(){ float u = aB.x, age = aB.y/max(uV, 1.); vec3 p = position; vec4 w = modelMatrix*vec4(p, 1.); float n = (texture2D(uNoise, w.xz*.31).g - .5) + (texture2D(uNoise, w.xz*1.1 + .2).r - .5)*.6, wide = reach(age, uK), high = uK*(.42*smoothstep(-.02, .22, age)*exp(-age*2.3) + .06)*(1. + n*1.05); float up = high*pow(sin(3.1416*pow(clamp(u*.96 + .04, 0., 1.), .62)), 1.3); p.x += aB.z*(wide*u*(1. + n*.5) + up*.20); p.y += .03 + up; vB = vec3(u, age, high); w = modelMatrix*vec4(p, 1.); vP = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`, /* glsl */`varying vec3 vB; varying vec2 vP; uniform float uK; ${FOAM}
      void main(){ float u = vB.x, age = vB.y; vec4 n = texture2D(uNoise, vP*.5), m = texture2D(uNoise, vP*1.9 + .3); float rag = (n.g - .5)*.9 + (m.g - .5)*.5, k = smoothstep(.06, .6, uK), c = (1.05*exp(-age*.55)*smoothstep(1.02, .55, u + rag*.6) + .75*smoothstep(.45, .1, u))*k*smoothstep(-.02, .34, u + rag*.42)*smoothstep(-.02, .10, age + rag*.06); float h, f = foam(vP*1.35, c, h), body = k*smoothstep(1.02, .72, u + rag*.25)*smoothstep(.02, .30, u + rag*.25)*smoothstep(0., .15, age); vec4 o = white(f, h, body*.9); o.rgb = mix(mix(vec3(.10,.66,.70), vec3(.42,.84,.84), clamp(vB.z*2. + m.r - .4, 0., 1.)), o.rgb, clamp(f*1.05, 0., 1.)); if (o.a < .1) discard; gl_FragColor = o; }`));
    const n = { high: 1100, medium: 600, low: 240 }[Q] ?? 600, d = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), s = new Float32Array(n * 4); d.index = q.index; d.setAttribute('position', q.attributes.position); for (let i = 0; i < n * 4; i++) s[i] = R(); d.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); d.instanceCount = n;
    this.drops = new THREE.Mesh(d, mat({ uniforms: this.U }, /* glsl */`attribute vec4 aS; uniform float uV, uK, uT; varying vec3 vD;
      float r1(float a, float b){ return fract(sin(a*91.7 + b*37.3)*4375.85); }
      void main(){
        // Each drop starts anew when its time is over, somewhere else along the bow
        float life = .38 + .5*aS.y, go = uT/life + aS.x, turn = floor(go), age = fract(go)*life, a = r1(aS.z, mod(turn, 97.)), b = r1(aS.w, mod(turn, 89.) + 3.), c = r1(aS.x, mod(turn, 83.) + 7.), e = aS.z > .5 ? 1. : -1., mist = step(.93, aS.w);
        float z0 = mix(3.5, -.6, a*a), half0 = 1.68*pow(max(0., 1. - pow(clamp((z0 + 5.75)/5.75 - 1. + .16*smoothstep(0., 4.5, z0), 0., 1.), 2.5)), .62), fast = uK*(.55 + .45*smoothstep(-.6, 2.6, z0)); vec3 v = vec3(e*(.9 + 1.9*b)*fast, (.7 + 2.1*c)*fast, -uV*(.55 + .3*aS.y)), p = vec3(e*(half0 + .10 + .25*b), .10, z0) + v*age; p.y += mist*.25 - 4.6*age*age*(1. - .8*mist); v.y -= 9.2*age;
        vec4 at = viewMatrix*modelMatrix*vec4(p, 1.); vec2 dir = normalize((viewMatrix*modelMatrix*vec4(v + vec3(0., 0., uV*.55), 0.)).xy + 1e-4); float size = mix(.012 + .034*b*b*b, .22 + .6*age, mist); vec2 t = position.xy*vec2(1., mix(1.7, 1., mist))*size; at.xy += dir*t.y + vec2(dir.y, -dir.x)*t.x;
        vD = vec3(position.xy*2., smoothstep(.12, .4, uK)*smoothstep(0., .04, age)*smoothstep(life, life*.6, age)*step(0., p.y + .12)*mix(.92, .09, mist)); gl_Position = projectionMatrix*at; }`, 'varying vec3 vD; void main(){ float a = vD.z*pow(max(0., 1. - dot(vD.xy, vD.xy)), 1.2); if (a < .01) discard; gl_FragColor = vec4(.93, .97, .98, a); }'));
    for (const m of [this.sheet, this.drops]) { m.frustumCulled = false; m.visible = false; m.userData.noWall = true; level.scene.add(m); } this.sheet.renderOrder = 3; this.drops.renderOrder = 5;
  }
  hide() { this.sheet.visible = this.drops.visible = false; this.U.uK.value = this.U.uV.value = 0; }
  update(dt, B, speed, tide) { const U = this.U, k = (U.uK.value = clamp(speed / TOP)); U.uV.value = speed; U.uT.value = (U.uT.value + dt) % 600; this.sheet.visible = k > 0.05; this.drops.visible = k > 0.13; if (!this.sheet.visible) return; for (const m of [this.sheet, this.drops]) { m.position.set(B.x, SEA + tide.surf(B.x, B.z, -4), B.z); m.rotation.y = B.yaw; } }
}
