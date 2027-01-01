import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { GLSL_PHOTOSKY, SCAN } from '../town/scan.js';

// The sea at Race Point. Waves come in from the north, stand up over the bar, break, and run up the sand as a thin sheet that slides back again.
// s: meters from the edge of the water at rest, on land positive. The waves are worked out twice, here for her paws and in GLSL for the picture; change both together.

export const SEA = 0.3; const PERIOD = 7.2, PACE = 5, UP = 1.9, DOWN = 4.9, RUN = 6.4;
const amp = (n, x) => 0.66 + 0.26 * Math.sin(n * 2.399 + x * 0.021) + 0.2 * Math.sin(n * 5.1 + x * 0.055 + 1), phase = (s, x, t) => (t - (s + 110) / PACE + 1.3 * Math.sin(x * 0.013 + 0.6) + 0.5 * Math.sin(x * 0.05)) / PERIOD;
const peak = (n, x) => -1.2 + RUN * amp(n, x) * (0.94 + 0.06 * Math.sin(x * 0.31 + n * 3)), slide = (g) => (g < 0 ? 0 : g < UP ? Math.sin((g / UP) * 1.5708) : Math.max(0, 1 - ((g - UP) / DOWN) ** 2));
/** How far up the sand the water reaches right now, and whether it is coming (1) or going (-1) */
export function edgeAt(x, t) { const f = phase(0, x, t), n = Math.floor(f); let e = -1.2, way = -1; for (let i = 0; i < 2; i++) { const g = (f - n + i) * PERIOD, q = -1.2 + (peak(n - i, x) + 1.2) * slide(g); if (q > e) { e = q; way = g < UP ? 1 : -1; } } return { e, way }; }
/** Seconds until the next wave reaches the edge at x */
export const nextAt = (x, t) => { const f = phase(0, x, t); return (1 - (f - Math.floor(f))) * PERIOD; };
/** How high the water stands over its level at rest */
export function swellAt(s, x, t) { const f = phase(s, x, t), n = Math.floor(f + 0.35), g = f - n, A = amp(n, x), b = -(8 + 10 * A), br = smooth(b - 5, b + 3, s), h = (0.2 + 0.85 * smooth(-62, -17, s)) * (1 - 0.7 * smooth(b, b + 11, s)) * (1 - smooth(-4, 0, s)); return h * A * ((g < 0 ? Math.exp(g * (10 + 26 * smooth(-60, -18, s))) : Math.exp(-g * 5.5)) - 0.2) + 0.03 * Math.sin(x * 0.4 + t) * (1 - br); }

export const GLSL_SURF = /* glsl */`
const float PERIOD = ${PERIOD.toFixed(1)}, PACE = ${PACE.toFixed(1)}, UP_ = ${UP.toFixed(1)}, DOWN_ = ${DOWN.toFixed(1)}, RUN_ = ${RUN.toFixed(1)};
float amp(float n, float x){ return .66 + .26*sin(n*2.399 + x*.021) + .2*sin(n*5.1 + x*.055 + 1.); }
float phase(float s, float x, float t){ return (t - (s+110.)/PACE + 1.3*sin(x*.013+.6) + .5*sin(x*.05))/PERIOD; }
float peak(float n, float x){ return -1.2 + RUN_*amp(n, x)*(.94 + .06*sin(x*.31 + n*3.)); }
float slide(float g){ return g < 0. ? 0. : g < UP_ ? sin(g/UP_*1.5708) : max(0., 1. - (g-UP_)*(g-UP_)/(DOWN_*DOWN_)); }
/** x: how far up the water reaches now; y: how wet the sand still shines at s */
vec2 swash(float s, float x, float t){ float f = phase(0., x, t), n = floor(f), e = -1.2, w = 0.; for (int i = 0; i < 3; i++) { float k = n - float(i), g = (f-k)*PERIOD, p = peak(k, x); e = max(e, -1.2 + (p+1.2)*slide(g)); if (s < p && g > 0.) { float gone = UP_ + DOWN_*sqrt(clamp(1. - (s+1.2)/(p+1.2), 0., 1.)); w = max(w, exp(-max(0., g-gone)*.34)*smoothstep(0., .25, p-s)); } } return vec2(e, w); }
/** x: height over rest; y: foam; z: how far broken */
vec3 swell(float s, float x, float t){ float f = phase(s, x, t), n = floor(f+.35), g = f-n, A = amp(n, x), b = -(8.+10.*A), br = smoothstep(b-5., b+3., s), h = (.20 + .85*smoothstep(-62., -17., s))*(1.-.7*smoothstep(b, b+11., s))*(1.-smoothstep(-4., 0., s)); float e = g < 0. ? exp(g*(10.+26.*smoothstep(-60., -18., s))) : exp(-g*5.5); return vec3(h*A*(e-.2) + .03*sin(x*.4+t)*(1.-br), br*(g < 0. ? e : exp(-g*4.2)), br); }`;

export const RIPPLES = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) };
/** line: where the edge of the water is at rest, by x; rect: of the map */
export function buildSea(level, line, [X0, , W], low) {
  const zs = (x) => { const u = clamp((x - X0) / 2, 0, line.length - 1.001), i = u | 0; return line[i] + (line[i + 1] - line[i]) * (u - i); }, tilt = (x) => 1 / Math.hypot(1, (zs(x + 2) - zs(x - 2)) / 4);
  const rows = [-7000, -3000, -1500, -800, -450, -300, -220, -170, -140, -120]; for (let s = -105; s < -42; s += low ? 3.5 : 2.2) rows.push(s); for (let s = -42; s < -8; s += low ? 1.4 : 0.7) rows.push(s); for (let s = -8; s < 10; s += low ? 0.9 : 0.45) rows.push(s); rows.push(10);
  const cols = [-7000, -3500, -1800, -1000, -700, -540]; for (let x = X0; x <= X0 + W; x += low ? 4 : 2) cols.push(x); cols.push(X0 + W + 120, X0 + W + 300, X0 + W + 700, X0 + W + 1500, X0 + W + 3500, X0 + W + 7000);
  const pos = [], sh = [], ix = []; rows.forEach((s, j) => cols.forEach((x, i) => { pos.push(x, 0, zs(x) + s / tilt(x)); sh.push(s); if (i && j) { const a = (j - 1) * cols.length + i - 1, b = a + cols.length; ix.push(a, b, a + 1, a + 1, b, b + 1); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sh, 1)); g.setIndex(ix);
  const mat = new THREE.ShaderMaterial({ transparent: true, uniforms: { uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uFog: { value: level.haze }, uFogD: { value: level.scene.fog.density }, uGh: SCAN.uGh, uGr: SCAN.uGr, uSky: SCAN.uSky, uSkyA: SCAN.uSkyA, uRipple: RIPPLES },
    vertexShader: `attribute float aS; varying vec3 vW; varying float vS; uniform float uTime; uniform highp sampler2D uGh; uniform vec4 uGr; ${GLSL_SURF}
      void main(){ vec3 p = position; vS = aS; float y = ${SEA.toFixed(2)} + (aS > -115. ? swell(aS, p.x, uTime).x : 0.); if (aS > -7.) { float e = swash(aS, p.x, uTime).x, g = texture2D(uGh, (p.xz-uGr.xy)/uGr.zw).r; float film = g + .012 + .075*clamp((e-aS)/3., 0., 1.); y = aS > e + .5 ? g - .15 : mix(y, max(y, film), smoothstep(-7., -3., aS)); } p.y = y; vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
    fragmentShader: `varying vec3 vW; varying float vS; uniform float uTime, uFogD; uniform sampler2D uNoise; uniform highp sampler2D uGh; uniform vec4 uGr; uniform vec3 uSun, uFog; uniform vec4 uRipple[6]; ${GLSL_PHOTOSKY} ${GLSL_SURF}
      void main(){ vec2 p = vW.xz; vec2 wob = (texture2D(uNoise, p*.11).rg-.5); float s = vS + wob.x*.9*smoothstep(-9., 0., vS) + (texture2D(uNoise, p*.9).r-.5)*.3*smoothstep(-5.,0.,vS); vec2 sw = swash(s, p.x, uTime); if (vS > -6. && s > sw.x) discard;
        float ground = texture2D(uGh, (p-uGr.xy)/uGr.zw).r, depth = vS < -150. ? 9. : max(vW.y - ground, 0.); vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
        vec3 wv = swell(s, p.x, uTime); float ds = (swell(s+.35, p.x, uTime).x - swell(s-.35, p.x, uTime).x)/.7, near = smoothstep(260., 40., dist);
        vec2 fl = vec2(.16,.42)*uTime; vec2 n = (texture2D(uNoise, mat2(.95,.31,-.31,.95)*p*.0131 - fl*.02).rg - .5)*.8 + texture2D(uNoise, p*.045 - fl*.05).rg + texture2D(uNoise, mat2(.42,-.91,.91,.42)*p*.13 + fl*.09).rg - 1.; n += (texture2D(uNoise, mat2(.83,.56,-.56,.83)*p*.47 - fl*.26).rg - .5)*.7; n += (texture2D(uNoise, p*1.7 + fl*.3).rg - .5)*.35*near; n *= mix(1., .55+.9*texture2D(uNoise, p*.0023).r, smoothstep(60., 300., dist));
        for (int i = 0; i < 6; i++) { vec4 r = uRipple[i]; float age = uTime - r.z; if (r.w > 0. && age < 3.5) { vec2 q = p - r.xy; float d = length(q) + .001, k = d - age*1.7; n += q/d*sin(k*8.)*exp(-abs(k)*2.2)*(1. - age/3.5)*r.w*2.; } }
        float calm = smoothstep(-2., 2., vS); n *= mix(1., .25, calm); vec3 N = normalize(vec3(-n.x*.34, 1., -n.y*.34 - ds*1.1)); N = normalize(mix(N, vec3(0.,1.,0.), smoothstep(120., 2500., dist)*.82));
        float fres = .022 + .978*pow(clamp(1.-dot(N,V), 0., 1.), 5.); fres *= mix(1., .62, smoothstep(80., 900., dist)); vec3 R = reflect(-V, N); R.y = abs(R.y) + .02; vec3 refl = skyPhoto(normalize(R))*.9 + vec3(1.,.88,.66)*pow(max(dot(R, uSun), 0.), 420.)*14.;
        /* deep and blue outside, green where the sand comes up; light shines through the back of a wave that stands up */
        vec3 body = mix(vec3(.150,.225,.215), vec3(.032,.110,.128), smoothstep(.1, 1.7, depth)); body = mix(body, vec3(.012,.062,.115), smoothstep(1.6, 6., depth)); body += vec3(.03,.13,.105)*clamp(wv.x*1.5, 0., 1.)*clamp(.35+ds*.9, 0., 1.)*(1.-wv.z*.6);
        vec3 col = mix(body, refl, clamp(fres, 0., 1.));
        /* foam: thick on the crest that breaks, torn into a net behind it, a white seam at the edge that runs up */
        vec2 q = p + vec2(0., -uTime*.35); float a = texture2D(uNoise, q*.34 + wob*.3).g, b = texture2D(uNoise, mat2(.8,.6,-.6,.8)*q*1.05 + vec2(a*.3)).r, c = texture2D(uNoise, q*3.7).b, net = 1.-abs(a*.9 + b*.55 - .72)*3.2; net = clamp(net*.75 + (c-.5)*.7, 0., 1.);
        float foam = wv.y*smoothstep(.75-wv.y*.9, 1.1-wv.y*.55, a*.45+b*.45+c*.25) + net*wv.z*.42*smoothstep(-26., -10., vS)*smoothstep(-1., -5., vS)*smoothstep(.35,.62,a*.6+texture2D(uNoise, p*.05).b*.5);
        float lace = sw.x - s; foam = max(foam, step(-7., vS)*(smoothstep(.34, .02, lace)*(.55+c*.7) + net*smoothstep(3., .2, lace)*.6*smoothstep(-6.,-2.,vS)));
        float caps = smoothstep(.72, .80, texture2D(uNoise, p*vec2(.021,.055) + uTime*vec2(.002,.012)).r)*smoothstep(.5,.75, texture2D(uNoise, p*.31 + fl*.1).g)*smoothstep(-60., -130., vS)*smoothstep(1500., 200., dist); foam = clamp(max(foam, caps*.75), 0., 1.);
        col = mix(col, vec3(1.28,1.30,1.30)*(.78+c*.34)*(.82 + .3*clamp(N.y*.5 + dot(N, uSun)*.5, 0., 1.)), foam);
        float f = 1.-exp(-uFogD*uFogD*dist*dist); f *= .86; float al = mix(smoothstep(0., .9, depth)*.90 + .05, 1., max(fres, foam)); gl_FragColor = vec4(mix(col, uFog, f), max(al, f*step(1., depth))); }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; m.matrixAutoUpdate = false; m.userData.noWall = true; let i = 0; m.ripple = (x, z, k = 1) => RIPPLES.value[i++ % 6].set(x, z, shared.uTime.value, k); m.zs = zs; m.tilt = tilt; level.scene.add(m); return m;
}
