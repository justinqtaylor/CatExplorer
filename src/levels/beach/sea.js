import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { photo } from '../../photo/state.js';
import { SEA, LOW, HIGH, POND, RUN, brineAt, calmAt, edgeAt, outAt } from './layout.js';
import { shelfAt, swellAt } from './island.js';
import { GLSL_LAND, land } from './land.js';

// The sea: a tide that comes and goes, waves that roll in and run up the sand, and the sky they mirror.
// The waves are worked out twice, here for the cat's paws and in GLSL for the picture. Change both together.

const V = THREE.Vector3, WAVE = 7.5, LONG = 15;

/** Read by every shader on this island: the ground, see land.js, and uTide: water level, how far out its edge is, the height up to which the sand is still wet, foam left behind. */
export const sea = { ...land, uTide: { value: new THREE.Vector4(HIGH, 1, 1, 0) }, uHaze: { value: new THREE.Color(0.62, 0.78, 0.92) } };

/** Every sixth wave is a big one. */
export const SET = 6, BIG = 1.75, isBig = (k) => ((k % SET) + SET) % SET === 3;
/** The shape of a wave, f from -.5 before its crest to .5 behind it, in water of depth d: a round swell where it is deep, with a steep front once it feels the ground. */
const shape = (f, d) => Math.max(0, (f > 0 ? Math.exp(-7 * f) : Math.exp(lerp(26, 9, smooth(0.8, 1.7, d)) * f)) - 0.0302) / 0.9698;
const size = (k, x) => (isBig(k) ? 1.6 + 0.15 * Math.sin(x * 0.06 + k) : 0.62 + 0.38 * Math.sin(k * 2.399 + x * 0.06)), bend = (x) => 0.35 * Math.sin(x * 0.045);
/** How far a wave has run up: quickly up, slowly back. 0 to 1 over one wave. */
const wash = (g) => (g < 0.3 ? Math.sin((g / 0.3) * Math.PI / 2) : 0.5 + 0.5 * Math.cos(((g - 0.3) / 0.7) * Math.PI));

/** The tide. It stands low, comes in, stands high, goes out. */
export class Tide {
  constructor() { this.order = ['out', 'low', 'in', 'high']; this.secs = { low: 90, in: 50, high: 50, out: 40 }; this.phase = 'high'; this.t = 22; this.held = true; this.y = HIGH; this.edge = edgeAt(HIGH); this.wet = HIGH + RUN; this.turns = 0; this.on = {}; }
  when(phase, f) { (this.on[phase] ||= []).push(f); }
  next() { this.phase = this.order[(this.order.indexOf(this.phase) + 1) % 4]; this.t = this.secs[this.phase]; this.turns++; this.on[this.phase]?.forEach((f) => f()); }
  /** Seconds until the water is back at height y (which counts from SEA), or 0 if it is there already. */
  until(y) { if (this.y >= y) return 0; const f = (y - LOW) / (HIGH - LOW), at = 0.5 - Math.sin(Math.asin(clamp(1 - 2 * f, -1, 1)) / 3); if (this.phase === 'in') return Math.max(0, this.t - this.secs.in * (1 - at)); return (this.phase === 'low' ? this.t : this.t + this.secs.low) + this.secs.in * at; }
  update(dt, time) {
    if (!this.held && (this.t -= dt) <= 0) this.next(); const u = 1 - clamp(this.t / this.secs[this.phase]), k = u * u * (3 - 2 * u);
    this.y = { low: LOW, high: HIGH, in: lerp(LOW, HIGH, k), out: lerp(HIGH, LOW, k) }[this.phase]; this.edge = edgeAt(this.y); this.wet = Math.max(this.wet - dt * 0.012, this.y + RUN * 1.3); this.time = time; sea.uTide.value.set(this.y, this.edge, this.wet, 0);
  }
  /** Which wave the edge of the water at x is at, counted, and how far that one has got (0 to 1). */
  beat(x) { const q = this.time / WAVE + this.edge / LONG + bend(x), k = Math.floor(q); return { k, g: q - k, size: size(k, x) }; }
  /** Which wave is at x, z. A whole number means that its crest is right there. */
  crest(x, z) { return this.time / WAVE + swellAt(x, z) / LONG + bend(x); }
  /** Height of the water at x, z over ground of height h, all counted from SEA. */
  surf(x, z, h) {
    const u = outAt(x, z), t = this.time / WAVE, w = bend(x), ph = t + swellAt(x, z) / LONG + w, k = Math.floor(ph + 0.5), f = ph - k, d = this.y - h, b = this.beat(x), c = calmAt(x, z);
    const roll = 0.32 * (1 - 0.92 * c) * smooth(-0.1, 0.9, d) * size(k, x) * (1 - smooth(90, 170, u)) * shape(f, d);
    return this.y + roll + RUN * b.size * wash(b.g) * (1 - smooth(8, 24, u - this.edge)) * (1 - 0.8 * c * smooth(1, 6, u - this.edge)) - 0.015;
  }
  /** The highest point the water reaches at x with the wave that is running now, or with one that comes `later`. */
  reach(x, later = 0) { return this.y + RUN * (later ? size(this.beat(x).k + later, x) : this.beat(x).size); }
  /** How far out the front of the water is at x at this very moment. */
  front(x) { const b = this.beat(x); return edgeAt(this.y + RUN * b.size * wash(b.g)); }
}

export const GLSL_SURF = /* glsl */`
${GLSL_LAND}
uniform vec4 uTide;
/** The bed where the fine ground is not there: near the coast by the distance to it, further out from the coarse sheet. */
float farBed(vec2 p){ float u = outSea(p); if (u < 0.) return 2.; float h = mix(.9, .32, clamp(u/6., 0., 1.)); h = mix(h, -.12, clamp((u-6.)/6., 0., 1.)); h = mix(h, -.82, clamp((u-12.)/22., 0., 1.)); h = mix(h, -1.16, clamp((u-34.)/16., 0., 1.)); return mix(h, coarseAt(p).r, smoothstep(16., 44., u)); }
float bedAt(vec2 p){ return loaded(p) ? fineAt(p).r : farBed(p); }
float sizeOf(float k, float x){ return abs(mod(k + .5, 6.) - 3.5) < .25 ? 1.6 + .15*sin(x*.06 + k) : .62 + .38*sin(k*2.399 + x*.06); }
float washOf(float g){ return g < .3 ? sin(g/.3*1.5708) : .5 + .5*cos((g-.3)/.7*3.14159); }
float calmAt(vec2 p){ return loaded(p) ? linesAt(p).b : 0.; }
float shapeOf(float f, float d){ return max(0., (f > 0. ? exp(-7.*f) : exp(mix(26., 9., smoothstep(.8, 1.7, d))*f)) - .0302)/.9698; }
/** Height of the water. roll: x how high the breaking wave is here, y where on that wave this is, -.5 before it to .5 behind it. run: x how far up the sand, y the time in that wave. */
float surf(vec2 p, float h, float time, out vec2 roll, out vec2 run){
  vec4 m = mapAt(p); float u = m.r, w = .35*sin(p.x*.045), t = time/${WAVE.toFixed(1)}, ph = t + m.b/${LONG.toFixed(1)} + w, k = floor(ph+.5), f = ph - k, d = uTide.x - h, c = calmAt(p);
  float A = .32*(1.-.92*c)*smoothstep(-.1, .9, d)*sizeOf(k, p.x)*(1.-smoothstep(90., 170., u)), P = shapeOf(f, d);
  float q = t + uTide.y/${LONG.toFixed(1)} + w, kq = floor(q), g = q - kq, R = sizeOf(kq, p.x)*washOf(g)*(1.-smoothstep(8., 24., u - uTide.y))*(1.-.8*c*smoothstep(1., 6., u - uTide.y));
  roll = vec2(A, f); run = vec2(R, g); return uTide.x + A*P + ${RUN.toFixed(2)}*R - .015;
}`;

/** Trade-wind sky over a flat island: pale at the horizon, deep blue overhead. */
export const GLSL_AIR = /* glsl */`
uniform vec3 uSun; uniform sampler2D uNoise;
vec3 hazeAt(vec3 d){ float a = .5 + .5*dot(normalize(d.xz + 1e-5), normalize(uSun.xz)); return mix(vec3(.50,.70,.90), vec3(.66,.81,.93), a*a); }
vec3 airAt(vec3 d){
  float h = max(d.y, 0.), s = max(dot(d, uSun), 0.); vec3 col = mix(hazeAt(d), vec3(.080,.295,.78), 1.-exp(-h*5.2)); col = mix(col, vec3(.025,.120,.48), smoothstep(.25, 1., h));
  return col + vec3(1.,.93,.80)*(pow(s, 12.)*.12 + pow(s, 220.)*.8);
}`;

export function makeBeachSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uSun: shared.uSun, uNoise: shared.uNoise, uTime: shared.uTime, uSunDisc: { value: 1 }, uFog: sea.uHaze },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime; uniform float uSunDisc; ${GLSL_AIR}
      // One row of small fair-weather clouds: flat underneath, heaped up on top. M: places for clouds in the full circle, many: how many of them are taken. x how white, y how lit, z distance from its edge
      float hash(float n){ return fract(sin(n*12.9898)*43758.5453); }
      vec3 row(float a, float e, float base, float M, float seed, float many){
        float size = 3.927/M, u = a/size, v = (e - base)/size, L = 1.6*M; if (v < -.25 || v > 1.5) return vec3(0.); vec2 q = vec2(u, v);
        #define F(f) floor(f*L + .5)/L
        float n = texture2D(uNoise, q*F(.09) + seed).r*.45 + texture2D(uNoise, q*F(.26) + seed*.7).r*.33 + texture2D(uNoise, q*F(.8) + seed).g*.22, best = -1., H = 1.;
        for (int j = -1; j <= 1; j++) { float id = floor(u/1.6) + float(j), k = mod(id, M) + seed*31.; if (hash(k) > many) continue; float w = .40 + .85*hash(k+.37), h = w*(.42 + .34*hash(k+.71)), x = (u - (id + .5 + (hash(k+.13)-.5)*.7)*1.6)/w, r = 1. - sqrt(x*x + pow(max(v,0.)/h, 2.)); if (r > best) { best = r; H = h; } }
        float edge = best + (n-.5)*2.1; return vec3(smoothstep(.02, .30, edge)*smoothstep(-.08 + (n-.5)*.3, .05 + (n-.5)*.3, v)*step(-.9, best), clamp(.30 + v/H*.62 + (n-.5)*2.0, 0., 1.), edge); }
      void main(){ vec3 d = normalize(vD); float s = max(dot(d, uSun), 0.); vec3 col = airAt(d);
        if (d.y > .001) {
          float a = atan(d.x, -d.z), e = asin(clamp(d.y, 0., 1.)), t = uTime*.0011;
          // High wisps, then the rows from far to near
          vec2 p = d.xz/(d.y+.2), f = mat2(.86,.51,-.51,.86)*p; float ci = smoothstep(.56,.86, texture2D(uNoise, f*vec2(.05,.17) + uTime*vec2(.0006,0.)).g*.55 + texture2D(uNoise, f*vec2(.16,.8)).r*.25 + texture2D(uNoise, f*.035+.2).r*.3); col = mix(col, vec3(.86,.93,1.), ci*.34*smoothstep(.1,.35,d.y));
          vec3 lo = mix(vec3(.56,.66,.78), hazeAt(d), .35), hi = vec3(1.24,1.23,1.20);
          for (int i = 0; i < 5; i++) { float k = float(i); vec3 c = i == 0 ? row(a + t, e, .022, 77., 3.1, .60) : i == 1 ? row(a + t*1.3, e, .048, 44., 7.7, .50) : i == 2 ? row(a - t*.4 + 1., e, .105, 25., 1.3, .38) : i == 3 ? row(a + t*2., e, .22, 16., 5.2, .34) : row(a + t*2.6, e, .44, 11., 9.4, .28);
            vec3 cc = mix(lo, hi, smoothstep(.15,.85,c.y)); cc = mix(cc, col, .45*exp(-k*.9)); cc += vec3(.35,.32,.26)*pow(s, 8.)*smoothstep(.35,.0,c.z); col = mix(col, cc, c.x*.94); }
          col += vec3(1.,.95,.84)*smoothstep(.99955,.99975,s)*40.*uSunDisc;
        } else col = mix(hazeAt(d), vec3(.55,.56,.50), smoothstep(0.,-.35,d.y));
        gl_FragColor = vec4(col, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}

/** The water itself: fine near the beach, coarse toward the horizon. */
export function makeSea(q) {
  const step = q === 'low' ? 2 : 1.25, line = (a, b, l, h) => { const out = []; for (let v = a; v <= b + 1e-6; v += step) out.push(v); for (let i = 1, v = a, d = step; v > l; i++) out.unshift((v = Math.max(l, v - (d *= 1.32)))); for (let v = out[out.length - 1], d = step; v < h; ) out.push((v = Math.min(h, v + (d *= 1.32)))); return out; };
  const X = line(-85, 85, -5200, 5200), Z = line(-85, 85, -5200, 5200), pos = [], ix = [], W = X.length; for (const z of Z) for (const x of X) pos.push(x, 0, z); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix);
  const mat = new THREE.ShaderMaterial({
    transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { ...sea, uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uRipple: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, ...(photo.on ? photo.under.uniforms : {}) },
    vertexShader: `uniform float uTime; varying vec3 vW; ${GLSL_SURF} void main(){ vec4 w = modelMatrix*vec4(position,1.); vec2 a, b; bool near = loaded(w.xz); w.y = ${SEA.toFixed(1)} + (near ? surf(w.xz, bedAt(w.xz), uTime, a, b) : uTide.x); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec4 uRipple[6]; ${GLSL_AIR} ${GLSL_SURF} ${photo.on ? photo.under.glsl : ''}
      void main(){
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 p = vW.xz; bool near = dist < 900. && outSea(p) < 190.; float bed = bedAt(p); vec2 roll, run, r2, r3;
        float y = near ? surf(p, bed, uTime, roll, run) : uTide.x; if (!near) { roll = vec2(0., .5); run = vec2(0.); }
        vec4 n1 = texture2D(uNoise, p*.13), n2 = texture2D(uNoise, p*.61 + .3), n0 = texture2D(uNoise, p*.0085), nb = texture2D(uNoise, p*.031 + .2); float rag = (n1.g-.5)*.05 + (n2.g-.5)*.03, depth = y - bed + rag*step(-2., bed); if (depth < .0) discard;
        // Slope of the waves, then smaller ripples in three directions that never line up into a grid
        float e = .3; vec2 sl = vec2(0.); if (near && dist < 160.) sl = vec2(surf(p+vec2(e,0.), bed, uTime, r2, r3) - y, surf(p+vec2(0.,e), bed, uTime, r2, r3) - y)/e;
        vec2 p1 = mat2(.83,.56,-.56,.83)*p, p2 = mat2(.42,-.91,.91,.42)*p, p3 = mat2(.96,-.28,.28,.96)*p; vec2 fl = vec2(.10,.42)*uTime; float open = smoothstep(.1, 2.4, depth);
        vec2 rl = (texture2D(uNoise, p1*.043 + fl*.03).rg - .5)*mix(.05,.12,open) + (texture2D(uNoise, p2*.13 + fl.yx*.05).rg - .5)*mix(.09,.24,open), rp = rl + (texture2D(uNoise, p3*.41 + fl*.13).rg - .5)*mix(.13,.30,open) + (texture2D(uNoise, p1*1.3 - fl*.2).rg - .5)*mix(.10,.20,open)*smoothstep(90., 12., dist) + (texture2D(uNoise, p2*3.7 + fl*.5).rg - .5)*.10*smoothstep(26., 4., dist);
        for (int i=0;i<6;i++){ vec2 d = p-uRipple[i].xy; float age = uTime-uRipple[i].z, l = length(d); rp += d/max(l,.05)*sin((l-age*1.7)*9.)*exp(-abs(l-age*1.7)*2.2)*exp(-age*1.1)*uRipple[i].w*.35; }
        vec2 shift = mix(rl, rp, .07); rp *= mix(1., .35, smoothstep(60., 700., dist)); vec3 N = normalize(vec3(-sl.x*1.1 + rp.x, 1., -sl.y*1.1 + rp.y)); N = normalize(N + V*max(0., .5*V.y + .02 - dot(N, V)));
        // From far off one looks at the near sides of the waves and into the water, so it mirrors the sky much less than a flat sheet would
        float nv = clamp(dot(N,V), 0., 1.), fres = .02 + .98*pow(1.-nv, 5.); fres = min(fres, mix(.60, .20, smoothstep(6., 70., dist))); vec3 R = reflect(-V, N); R.y = abs(R.y)*.96 + .04; float sp = max(dot(R, uSun), 0.);
        vec3 refl = airAt(normalize(R))*.92; vec3 glint = vec3(1.,.96,.88)*(pow(sp, mix(900., 260., smoothstep(10., 300., dist)))*9. + pow(sp, 60.)*.10);
        // Light that goes down through the water, comes back from white sand or dark reef, and loses its red, then its green, on the way
        float D = max(depth, 0.), si = length(V.xz)/1.33; vec2 b = p - V.xz/1.33/sqrt(1. - si*si)*min(D, 7.) + rp*min(D, 3.)*.55*smoothstep(90., 20., dist); vec4 b0 = texture2D(uNoise, b*.0085), bb = texture2D(uNoise, b*.031 + .2), b1 = texture2D(uNoise, b*.13), b2 = texture2D(uNoise, b*.61 + .3);
        float rough = (b1.g-.5)*.30 + (b2.g-.5)*.17, heap = b0.g*.55 + bb.r*.45 + (texture2D(uNoise, b*.0019 + .37).r-.52)*.42, reef = max(smoothstep(.555, .66, heap + rough), smoothstep(.735, .80, b1.r + (b2.r-.5)*.22)*smoothstep(.47, .54, heap)*.8)*smoothstep(1.5, 2.6, D + rough)*smoothstep(9., 5., D);
        vec3 rockC = mix(vec3(.065,.080,.050), vec3(.22,.19,.105), clamp(b2.g*1.3 + b1.b*.5 - .55, 0., 1.)), floorC = mix(vec3(.80,.77,.66)*(1. + (b1.r-.5)*.20 + (b2.r-.5)*.10), rockC, reef*.92);
        float net = 1.-abs(texture2D(uNoise, b*.31 + uTime*.021).g + texture2D(uNoise, b*.37 - uTime*.026).r - 1.)*2.; floorC *= 1. + .5*smoothstep(.72,1.,net)*smoothstep(.05,.5,D)*smoothstep(4.,1.2,D)*smoothstep(60.,10.,dist);
        vec3 body = floorC*exp(-vec3(1.45,.155,.115)*D) + vec3(.004,.085,.235)*(1.-exp(-vec3(.5,.30,.26)*D))*(1. + (n0.r-.5)*.35);
        float solid = 0., hide = 0.; // hide: the picture already shows something behind the water here that is painted anew below
        ${photo.on ? `if (uUnOn > .5 && near && dist < 140.) { // things that stand in the water: follow the ray, bent downward, until it meets one
          vec3 S = vW - cameraPosition; vec4 q = underAt(gl_FragCoord.xy/uUnS.xy); if (q.w > .5) hide = smoothstep(0., .1, S.y - q.y)*step(uCut, q.y + cameraPosition.y)*step(dist*.999, length(q.xyz));
          float cw = sqrt(1. - si*si), len = min(D + .03, 6.)/cw, step1 = len/12., t0 = 0.; vec3 dr = vec3(-V.x, 0., -V.z)/max(length(V.xz), .001)*si; dr.y = -cw; dr.xz += shift*.5; mat3 look = mat3(viewMatrix); bool met = false; vec2 at;
          for (int i = 1; i <= 12; i++) { float t = step1*float(i); vec3 P = S + dr*t, v = look*P; at = .5 + v.xy*uUnS.zw/max(-v.z, .01); q = underAt(at); float gap = length(P) - length(q.xyz); if (q.w > .5 && gap > 0. && gap < step1*1.1 + .22) { float a = t0, b = t; for (int j = 0; j < 5; j++) { float m = (a + b)*.5; P = S + dr*m; v = look*P; vec2 u = .5 + v.xy*uUnS.zw/max(-v.z, .01); q = underAt(u); float g = length(P) - length(q.xyz); if (q.w > .5 && g > 0.) { b = m; at = u; gap = g; } else a = m; } if (gap < .03 + dist*.007) { met = true; break; } /* else it passes behind */ } t0 = t; }
          if (met) { vec3 c = vec3(0.); float n = 0., h = 0.; for (int i = 0; i < 4; i++) { vec2 t = clamp(at + (vec2(i & 1, i >> 1) - .5)*1.7/uUnS.xy, vec2(.001), vec2(.999)); vec4 r = underAt(t); float d = S.y - r.y; if (r.w < .5 || d < 0.) continue; c += texture2D(uUnC, t).rgb; h += d; n += 1.; q = r; }
            if (n > 0.) { c /= n; h /= n; vec2 u = q.xz + cameraPosition.xz + (q.y + cameraPosition.y)*vec2(.4, .7); float De = h*(.55 + .5/cw), nets = 1.-abs(texture2D(uNoise, u*.31 + uTime*.021).g + texture2D(uNoise, u*.37 - uTime*.026).r - 1.)*2.;
              c *= vec3(.86, 1., 1.)*(1. + .55*smoothstep(.72, 1., nets)*smoothstep(.05, .4, h)*smoothstep(4., 1.2, h)*smoothstep(.12, .45, c.g)*smoothstep(60., 10., dist)); solid = n*.25*smoothstep(0., .03, h); body = mix(body, c*exp(-vec3(1.25,.30,.24)*De) + body*(1. - exp(-.40*De)), solid); } } }` : ''}
        float crest = roll.x*shapeOf(roll.y, uTide.x - bed); body += vec3(.02,.22,.20)*smoothstep(.08,.30,crest);
        vec3 col = mix(body, refl, clamp(fres, 0., 1.)) + glint;
        // Foam: a white roller on the breaking front, lace behind it, a bright line at the edge of the run-up, scraps left on the sheet
        float l1 = texture2D(uNoise, p2*.33 + vec2(0.,uTime*.02)).b, l2 = texture2D(uNoise, p1*.95 - vec2(0.,uTime*.03)).b, lace = l1*.55 + l2*.45, fine = texture2D(uNoise, p*2.7 + uTime*.05).g, stat = uTide.x - bed;
        float brk = near ? smoothstep(1.35, .55, stat)*smoothstep(.02, .30, stat)*smoothstep(.05,.2,roll.x) : 0., front = smoothstep(-.085,-.02,roll.y)*smoothstep(.075,.0,roll.y), trail = roll.y > 0. ? exp(-4.2*roll.y) : 0.;
        float foam = brk*max(front*(.62+fine*.6), smoothstep(1.02 - trail*.56, 1.14 - trail*.40, lace + fine*.18)*trail*1.1);
        float edge = smoothstep(.075, .0, depth)*step(-2.,bed)*(.45 + .55*step(run.y,.34))*smoothstep(.30,.55,fine*.6+n2.g*.5 + .12); float sheet = smoothstep(.34,.03,depth)*(1.-run.y*.75)*smoothstep(.62,.86,lace + fine*.12)*step(-2.,bed); foam = clamp(foam + edge*.85 + sheet*.5, 0., 1.);
        col = mix(col, vec3(.97,.98,.97)*(.84+fine*.28), foam*.92);
        // Specks of white far out, where the trade wind catches a crest
        col += vec3(.55)*smoothstep(.86,.96, texture2D(uNoise, p1*.017 - fl*.004).r*.62 + n1.g*.5)*smoothstep(5.,10.,depth)*.7;
        float a = mix(1.-exp(-depth*1.35), 1., max(clamp(fres*1.1,0.,1.), foam*.9)); a = max(a, smoothstep(0.,.02,depth)*.10); a = max(max(a, clamp(glint.g*.5, 0., 1.)), max(solid, hide)); float f = (1.-exp(-dist*dist*1.1e-7))*.75;
        gl_FragColor = vec4(min(mix(col, hazeAt(-V), f), vec3(2.6, 2.5, 2.3)), max(a, max(f, smoothstep(1500., 2300., dist))*step(1., depth)));
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 1; let i = 0; m.ripple = (x, z, s = 1) => mat.uniforms.uRipple.value[i++ % 6].set(x, z, shared.uTime.value, s);
  // The fine part comes along with the camera
  m.follow = (cam) => { m.position.x = Math.round(cam.x / 10) * 10; m.position.z = Math.round(cam.z / 10) * 10; }; return m;
}

/**
 * What happens when a wave catches the cat. It takes over: she bounds up the beach by herself, shakes the water off, and that is all.
 * She can never be stranded, because this carries her from wherever she is to ground that the water does not reach.
 */
export class Soak {
  constructor(level) { this.level = level; this.game = level.game; this.id = 'soak'; this.n = 0; this.told = 0; this.shake = 0; this.ease = 0; this.tmp = new V(); }
  get chase() { return this.state === 'dash'; }
  /** How deep the water is over the cat's paws, in metres. */
  depth(p) { const pool = this.level.pool?.depth(p.pos); if (pool) return pool; if (brineAt(p.pos.x, p.pos.z) > -1) return POND - (p.pos.y - SEA); if (outAt(p.pos.x, p.pos.z) < -25) return -1; const L = this.level, h = L.heightAt(p.pos.x, p.pos.z) - SEA; if (L.sheltered(p.pos.x, p.pos.z)) return L.tide.y - 0.02 - (p.pos.y - SEA); return L.tide.surf(p.pos.x, p.pos.z, h) - (p.pos.y - SEA); }
  update(dt) {
    const p = this.game.player, L = this.level, brine = outAt(p.pos.x, p.pos.z) < -25 || brineAt(p.pos.x, p.pos.z) > -1; this.ease = Math.max(0, this.ease - dt); this.#paws(dt, p); if (this.game.state !== 'play' || p.host || this.level.pool?.depth(p.pos)) return; const d = this.depth(p); this.wade = d;
    if (d > 0.02 && p.grounded && p.speed > 0.5 && Math.random() < dt * 16) { this.game.particles.splash(this.tmp.copy(p.pos).setY(p.pos.y + Math.min(d, 0.1)), 3); if (Math.random() < 0.3) this.game.audio.hiss({ f0: 1800, f1: 3200, t: 0.09, g: 0.05, q: 0.8 }); }
    if (d > 0.05) p.idle = Math.min(p.idle, 4); /* she does not sit down in water */ if (d > 0.05 && !this.damp) { this.damp = true; if (this.told < 2) { this.told++; this.game.hud.hint(brine ? 'Salt water up to the ankles, so no' : 'Wet paws. No', 2.4); } } else if (d < 0 && this.damp && p.grounded) { this.damp = false; this.shiver = 0.75; }
    // Brine is thick, and she lifts every paw out of it. The sea is different: over the knees, and she is off. With something in her mouth her nose is nearer to the water
    if (brine) { this.heavy = d > 0.04 && p.grounded ? 0.45 : d < 0 && p.grounded ? 0 : (this.heavy || 0) - dt; if (this.heavy > 0) { const k = Math.exp(-(p.grounded ? 7 : 2.6) * dt); p.vel.x *= k; p.vel.z *= k; if (p.grounded && p.speed > 0.4 && (this.pat = (this.pat || 0) - dt) < 0) { this.pat = 0.3; L.salina?.drop(p.pos.x, p.pos.z, 0.7); } } return; }
    if (d > 0.21 && p.pos.y - SEA < L.tide.y + 0.5) this.catch(p, d);
  }
  /** Out of the water again: a quick shake from the paws up. */
  #paws(dt, p) { if (!(this.shiver > 0)) return; const G = p.model.group; this.shiver -= dt; if (p.host || this.shiver <= 0) { this.shiver = 0; if (p.host !== this) G.rotation.z = 0; return; } const k = Math.sin((this.shiver / 0.75) * Math.PI); G.rotation.z = Math.sin(this.shiver * 48) * 0.09 * k; if (Math.random() < dt * 40) this.game.particles.splash(this.tmp.copy(p.pos).setY(p.pos.y + 0.05), 1); }
  catch(p) {
    this.state = 'dash'; this.t = 0; this.stuck = 0; this.n++; this.v = Math.max(5, p.speed); p.attach(this); p.happy = 0; const A = this.game.audio, at = this.tmp.set(p.pos.x, this.level.tide.y + SEA + 0.05, p.pos.z); A.splash(); this.game.particles.splash(at, 60); this.level.water.ripple(p.pos.x, p.pos.z, 1.6); this.level.later(0.25, () => A.meow(1.1)); if (this.n < 3) this.game.hud.hint('Cats do not do water!', 2.4); this.way = this.level.wayHome(p.pos); this.last = p.pos.clone(); this.lastT = 0; this.carried = false;
    // In again right after she got out, and in the same place? Then this is no place for a cat, and she is taken further away from it
    this.again = this.left && this.level.time - this.leftT < 6 && this.left.distanceTo(p.pos) < 9 ? this.again + 1 : 0; if (this.again > 1) this.#carry(p);
  }
  /** Where paws do not get her out: the picture goes pale for a moment, and she is on firm ground. */
  #carry(p) {
    if (this.carried) return; this.carried = true; const L = this.level, hud = this.game.hud, s = this.way.safe || this.way[this.way.length - 1]; hud.fade(true, '#e9dcc8');
    L.later(0.35, () => { hud.fade(false, '#e9dcc8'); if (p.host !== this) return; p.pos.set(s.x, L.physics.ground(s.x, s.z, 1e4).y, s.z); this.game.rig.snap(p); this.way = [s]; this.state = 'shake'; this.t = 0; });
  }
  control(dt, p) {
    const L = this.level, ph = L.physics; this.t += dt;
    if (this.state === 'dash') {
      const g0 = this.way[0], dx = g0.x - p.pos.x, dz = g0.z - p.pos.z, far = Math.hypot(dx, dz); if (far < 1.2 && this.way.length > 1) this.way.shift();
      this.v = damp(this.v, 10.5, 3, dt); p.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - p.yaw), Math.cos(Math.atan2(dx, dz) - p.yaw)) * (1 - Math.exp(-9 * dt)); const n = Math.max(1, Math.ceil(this.v * dt / 0.12)), high = shelfAt(p.pos.x, p.pos.z, outAt(p.pos.x, p.pos.z)) ? 3 : 0; /* up a ledge she goes in one leap */ for (let i = 0; i < n; i++) { p.pos.x += Math.sin(p.yaw) * this.v * dt / n; p.pos.z += Math.cos(p.yaw) * this.v * dt / n; ph.resolve(p.pos, 0.2, 0.5, 0.45 + high); }
      const g = ph.ground(p.pos.x, p.pos.z, p.pos.y + 0.5 + high).y, h = L.heightAt(p.pos.x, p.pos.z) - SEA, w = (L.sheltered(p.pos.x, p.pos.z) ? L.tide.y : L.tide.surf(p.pos.x, p.pos.z, h)) + SEA; const swim = Math.max(g, w - 0.27); p.pos.y = damp(p.pos.y, swim + (w - g < 0.3 ? Math.abs(Math.sin(this.t * 11)) * 0.16 : 0), 14, dt); p.pose = w - g > 0.3 ? 'walk' : 'run'; p.hostSpeed = w - g > 0.3 ? 5 : 8.5; p.grounded = false;
      if (w > g && Math.random() < dt * 34) this.game.particles.splash(this.tmp.set(p.pos.x, Math.max(g, w), p.pos.z), 4); if ((this.pat = (this.pat || 0) - dt) < 0 && w > g) { this.pat = 0.22; this.game.audio.hiss({ f0: 1100, f1: 2800, t: 0.14, g: 0.13, q: 0.6 }); }
      // Dry enough here, and on foot? Then shake
      const T = L.tide, safe = Math.max(T.reach(p.pos.x), T.reach(p.pos.x, 1)) + (T.phase === 'in' ? 0.34 : 0.18), dry = (g - SEA > safe || outAt(p.pos.x, p.pos.z) < -25.5) && this.way.length === 1 && far < (this.way.clear ?? Infinity) && (g > SEA + h + 0.05 || L.terrain.slopeAt(p.pos.x, p.pos.z) < 0.85); this.lastT += dt; if (this.lastT > 0.6) { if (p.pos.distanceTo(this.last) < 1.2) this.stuck++; this.last.copy(p.pos); this.lastT = 0; }
      if (dry && far < 40 && !this.carried) { this.state = 'shake'; this.t = 0; p.pos.y = g; } else if (this.stuck > 1 || this.t > 13) this.#carry(p); return true;
    }
    const t = this.t; p.pose = 'stand'; p.hostSpeed = 0; p.grounded = true; p.pos.y = damp(p.pos.y, ph.ground(p.pos.x, p.pos.z, p.pos.y + 0.4).y, 18, dt); const k = smooth(0.25, 0.45, t) * smooth(1.35, 1.1, t), G = p.model.group; G.rotation.z = Math.sin(t * 46) * 0.2 * k;
    if (k > 0.3) { for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, s = 1.4 + Math.random() * 1.8; this.game.particles.emit({ x: p.pos.x, y: p.pos.y + 0.3, z: p.pos.z, vx: Math.cos(a) * s, vy: 0.8 + Math.random() * 1.6, vz: Math.sin(a) * s, g: -9, life: 0.6, size: 0.035 + Math.random() * 0.03, r: 0.9, gr: 0.95, b: 1, a: 0.8 }); } if (!this.shook) { this.shook = true; this.game.audio.rustle(0.3); } }
    if (t > 1.45) { this.shook = false; G.rotation.z = 0; p.vel.set(0, 0, 0); p.safe.copy(p.pos); this.ease = 1.5; p.wet = 1.6; (this.left ||= new V()).copy(p.pos); this.leftT = this.level.time; return false; } return true;
  }
  released(p) { p.model.group.rotation.z = 0; p.grounded = true; }
}
