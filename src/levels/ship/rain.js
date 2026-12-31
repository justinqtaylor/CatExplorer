import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { pixels } from '../../photo/pixels.js';
import { LIGHT, RAIL, GLSL_HERE } from './light.js';
import { DECK, P } from './plan.js';
import { pane } from './outside.js';
import POND from './data/pond.avif?url';

// The other thing the big window can do. The shutters outside come down, and then they are a screen: a pond on a wet gray day, seen through a pane with the rain running down it. Who starts it, and what is said about it, is in keys.js.
// The picture is a photograph (data/LICENSE.txt). The drops are worked out here, for every pixel: each of them shows what is behind it upside down, as real ones do. What the window lights up in the room was worked out by tools/ship/bake.py.

const B = P.bow, Y = DECK.bridge.y, LONG = Math.hypot(B.z0 - B.z1, B.y1 - B.y0);
const VS = /* glsl */`varying vec3 vP, vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`;
const FS = /* glsl */`varying vec3 vP, vN; uniform sampler2D uMap; uniform float uShut, uShow, uTime, uMain, uSnow; uniform vec3 uRail; ${GLSL_HERE}
float uPx = 0.; // how large a pixel is on the pane, in meters: what is much smaller than that is left out, or it would flicker
vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz)*q.zyx); }
/** Drops that stay where they are, one in every square at the most. n: which way the drop bends the view, k: how much of a drop there is */
void still(vec2 q, float size, float many, inout vec2 n, inout float k){
  float sharp = smoothstep(.30, .09, uPx/size); if (sharp <= 0.) return; vec2 g = q/size, i = floor(g), f = fract(g); vec3 h = h3(i + size*713.); if (h.z > many) return; float r = mix(.10, .34, h.x*h.x*h.y + .15*h.y), a; vec2 d = f - (r + .06 + (1. - 2.*r - .12)*fract(h.xy*7.31)); a = atan(d.y, d.x); r *= 1. + .13*sin(a*2. + h.x*40.) + .07*sin(a*3. + h.y*50.); float l = length(d)/r; if (l > 1.) return; float w = smoothstep(1., .82, l)*sharp; n = mix(n, d/r, w); k = max(k, w); }
/** Drops that run down: each has a lane, waits, and goes on. Above them the pane is wiped clean, and small drops stay behind */
void run(vec2 q, float wide, float id, inout vec2 n, inout float k, inout float clean){
  float i = floor(q.x/wide); vec3 h = h3(vec2(i + 31., id)); float T = mix(9., 19., h.x), c = uTime/T + h.y*7., j = floor(c), t = c - j; vec3 e = h3(vec2(i*1.7 + j*13.1, id + 5.)); if (e.x > .62) return;
  float go = t + .16*.85*sin(t*6.2832*6.)/6. + .10*sin(t*6.2832*2.)/2., y = mix(${(LONG + 0.2).toFixed(2)}, -.25, go*1.04), way = (.5 + .20*sin(q.y*2.1 + e.y*30.) + .07*sin(q.y*7.3 + e.z*30.))*wide, x = q.x - i*wide - way, r = wide*mix(.105, .17, e.z), s = q.y - y;
  vec2 d = vec2(x, s*(s > 0. ? .62 : .95)); float l = length(d)/r; if (l < 1.) { float w = smoothstep(1., .85, l); n = mix(n, d/r, w); k = max(k, w); }
  if (s > 0. && s < 1.7) { float old = s/1.7, w = r*mix(.85, .5, old); clean = max(clean, smoothstep(w, w*.5, abs(x))*(1. - old)*smoothstep(0., r, s));
  #ifndef LOW
    float m = floor(q.y/(r*2.3)); vec3 b = h3(vec2(m, i*3. + id)); vec2 u = vec2(x - (b.x - .5)*r*.7, (fract(q.y/(r*2.3)) - .5)*r*2.3); float p = r*(.18 + .42*b.y)*sqrt(1. - old), o = length(u)/p; if (b.z > .25 && o < 1. && s > r*1.6) { float w = smoothstep(1., .8, o); n = mix(n, u/p, w); k = max(k, w); }
  #endif
  } }
/** One layer of falling snow: how wide its squares are, how fast it falls, how many of them are empty. Far ones are small, slow and soft */
float flakes(vec2 a, float size, float speed, float many, float id){ vec2 g = (a + vec2(.035*sin(uTime*.21 + id*2.1) + .02*uTime*(.5 + .1*id), uTime*speed))/size, i = floor(g), f = fract(g); vec3 h = h3(i + id*57.3); if (h.z > many) return 0.; float r = mix(.055, .125, h.x), p = max(length(vec2(dFdx(a.x), dFdy(a.y)))/size, .004); vec2 c = .22 + .56*h.yx + .10*vec2(sin(uTime*(.7 + h.x) + h.y*40.), .5*cos(uTime*(.9 + h.y) + h.x*40.)); return smoothstep(r + p, r*.3, length(f - c))*mix(.55, 1., h.y)*min(1., r/p*.6); }
vec3 view(vec2 a, float lod){ vec2 u = vec2(a.x/${((150 * Math.PI) / 180).toFixed(4)} + .5, (a.y + ${((14 * Math.PI) / 180).toFixed(4)})/${((70 * Math.PI) / 180).toFixed(4)}); u = clamp(u, .004, .996); vec3 c = textureLod(uMap, u, lod).rgb; return c*c; }
/** The same pond on another day: what was green is white, the air is bright and thick, and it snows */
vec3 snow(vec2 a){
  vec3 b = view(a, 1.2); float l = dot(b, vec3(.3, .6, .1)), white = smoothstep(.004, .05, b.g - b.b)*smoothstep(.02, .10, l); vec3 c = mix(vec3(l), b, .45)*vec3(.96, 1., 1.06); c = mix(c, vec3(.62, .66, .72)*(.55 + 1.5*l), white*.8); c = mix(c, vec3(.50, .54, .60), .22 + .20*smoothstep(-.02, .10, a.y)*smoothstep(.30, .10, a.y)); float s = 0.;
  s += .55*flakes(a, .030, .020, .55, 1.); s += .65*flakes(a, .052, .034, .55, 2.);
  #ifndef LOW
    s += .40*flakes(a, .019, .013, .6, 3.); s += .75*flakes(a, .090, .058, .5, 4.); s += .85*flakes(a, .165, .100, .35, 5.);
  #endif
  return mix(c, vec3(.93, .95, 1.), min(s, 1.)); }
void main(){
  vec3 N = normalize(vN), d = normalize(vP - cameraPosition), t = normalize(vec3(N.z, 0., -N.x)); float s = (vP.y - ${(Y + B.y0).toFixed(3)})/${(B.y1 - B.y0).toFixed(3)}*${LONG.toFixed(3)}, e = ${LONG.toFixed(3)}*(1. - uShut); if (s < e) discard;
  // the shutter from inside: slats of painted metal, and a rubber edge below
  float j = (s - e - .07)/.334, f = fract(j), line = smoothstep(.0, .025, f)*smoothstep(1., .975, f); vec3 A, col = vec3(0.); mat3 D; float R;
  if (uShow < .999) { hereAt(vP + N*1.1, A, D, R); vec3 l = vec3(dot(A, vec3(.3, .6, .1)))*vec3(.62, .60, .56)*(.8 + .4*f)*uMain; col = (s - e < .07 ? vec3(.030) : vec3(.235, .245, .24)*mix(.35, 1., line)*(.94 + .06*h3(vec2(floor(j), 3.)).x))*l; }
  if (uShow > .001) {
    vec2 a = vec2(atan(-d.x, d.z), asin(d.y)), q = vec2(dot(vP, t) + floor(atan(-N.x, -N.z)*2. + .5)*31., s), n = vec2(0.); float k = 0., clean = 0.; uPx = length(vec2(dFdx(q.y), dFdy(q.y)));
    still(q, .055, .55, n, k); still(q + 3.3, .105, .38, n, k);
  #ifndef LOW
    still(q + 7.1, .031, .5, n, k); run(q + 1.9, .21, 2., n, k, clean);
  #endif
    run(q, .30, 1., n, k, clean);
    if (uSnow > .5) k = 0.;
    // a pane that is wet all over: soft where nothing has run down, clear where it has
    float soft = mix(2.2, .5, clean); vec3 back = view(a, soft);
  #ifndef LOW
    vec2 o = vec2(.0044, .0026)*(1. - clean); back = (back + view(a + o, soft) + view(a - o, soft) + view(a + vec2(o.x, -o.y), soft) + view(a - vec2(o.x, -o.y), soft))*.2;
  #endif
    back = mix(back, vec3(.36, .39, .45), .10*(1. - clean)); vec3 c = back; if (k > 0.) { float l = min(length(n), 1.); vec3 g = view(vec2(a.x + n.x*.55, .10 - n.y*(.42 + .2*l)), 3.2); c = mix(back, g*(1. - .45*pow(l, 5.))*1.08, k*.93); }
    if (uSnow > .5) c = snow(a);
    col = mix(col, c*vec3(1.02, 1., .97)*1.25*mix(.93, 1., line), uShow);
  }
  float hash = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); col = pow(max(pow(max(col, 0.), vec3(.4545)) + (hash - .5)*.006, 0.), vec3(2.2)); gl_FragColor = vec4(col, 1.); }`;

export class Rain {
  constructor(level) {
    this.level = level; this.shut = this.show = this.time = this.want = this.moves = 0; this.day = new THREE.Color(0, 0, 0); // what it sends into the room
    const m = (this.mat = new THREE.ShaderMaterial({ defines: level.photo ? {} : { LOW: 1 }, uniforms: { ...LIGHT, ...RAIL, uMap: { value: null }, uShut: { value: 0 }, uShow: { value: 0 }, uTime: { value: 0 }, uSnow: { value: 0 } }, vertexShader: VS, fragmentShader: FS }));
    this.mesh = new THREE.Mesh(pane(0.17), m); this.mesh.renderOrder = -2; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.userData.noWall = true; level.scene.add(this.mesh);
  }
  /** Fetched the first time somebody asks for it. The shutters take longer than that */
  async fetch() {
    if (this.asked) return; this.asked = true; try { const S = this.level.photo ? 1 : 2, { d, W, H } = await pixels(POND, { w: 2048 / S, h: 956 / S, straight: true }), t = new THREE.DataTexture(new Uint8Array(d.buffer), W, H); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.level.game.renderer.initTexture(t); t.image.data = null; this.mat.uniforms.uMap.value = t; } catch { this.asked = false; this.want = 0; }
  }
  on() { this.want = 1; this.fetch(); }
  off() { this.want = 0; }
  /** The other film, or the window again, because a key was pressed: the picture changes within a second */
  next() { this.quick = 1.6; if (this.snowy) this.off(); else this.kind(true); }
  /** Rain, or snow. While one of them is there it fades away first */
  kind(snow) { this.snowy = !!snow; }
  /** Is it still, or again, only a window? */
  get rests() { return this.shut < 0.001 && !this.want; }
  update(dt) {
    const U = this.mat.uniforms, was = this.shut; if (this.want ? this.shut < 1 : this.show < 0.02 && this.shut > 0) { this.v = damp(this.v || 0, 1, 2.2, dt); this.shut = clamp(this.shut + ((this.want ? 1 : -1) * this.v * dt) / 5.2); } else this.v = 0; this.moves = damp(this.moves, this.shut !== was ? 1 : 0, 6, dt);
    if (this.show < 0.02) U.uSnow.value = this.snowy ? 1 : 0; const lit = this.want && U.uMap.value && this.shut > 0.97 && !!U.uSnow.value === !!this.snowy; this.show = clamp(this.show + (lit ? dt / 5 : -dt / (this.quick > 0 ? 0.7 : 4))); const k = smooth(0, 1, this.show); this.mesh.visible = this.shut > 0.002; this.day.setRGB(0.42, 0.45, 0.50).multiplyScalar(k); if (!this.mesh.visible) return;
    this.time += dt; this.quick -= dt; U.uShut.value = this.shut; U.uShow.value = k; U.uTime.value = 40 + this.time;
  }
}
