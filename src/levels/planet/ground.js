import * as THREE from 'three';
import { GLSL_AIR, GLSL_HAZE, GLSL_SKY, lit, world } from './air.js';
import { GLSL_SKIN, skin } from './skin.js';
import { GLSL_SALT, saltUniforms } from './salt.js';
import { DUNES } from './forms.js';

// How the ground and the water look. The ground is made of nine surfaces, and at every spot the three that fit best are laid into each other by their height: moss grows out of gravel, sand lies between pebbles.

/** The colors of what lives and lies there, region by region: noon, morning, first light, evening, night. Two for each, and noise goes from one to the other. */
export const TINT = {
  moss: [[[0.250, 0.225, 0.080], [0.370, 0.290, 0.115]], [[0.085, 0.165, 0.026], [0.215, 0.265, 0.050]], [[0.235, 0.040, 0.034], [0.330, 0.150, 0.045]], [[0.190, 0.105, 0.075], [0.265, 0.200, 0.085]], [[0.028, 0.062, 0.044], [0.066, 0.108, 0.076]]],
  low: [[[0.330, 0.245, 0.100], [0.450, 0.330, 0.150]], [[0.170, 0.190, 0.060], [0.260, 0.225, 0.090]], [[0.290, 0.085, 0.045], [0.300, 0.215, 0.095]], [[0.310, 0.190, 0.150], [0.330, 0.260, 0.150]], [[0.050, 0.085, 0.080], [0.100, 0.125, 0.110]]],
  loose: [[[0.345, 0.215, 0.130], [0.430, 0.300, 0.190]], [[0.150, 0.120, 0.085], [0.210, 0.170, 0.120]], [[0.150, 0.118, 0.105], [0.210, 0.165, 0.140]], [[0.400, 0.310, 0.270], [0.470, 0.380, 0.320]], [[0.060, 0.066, 0.076], [0.105, 0.112, 0.125]]],
  rock: [[[0.400, 0.315, 0.225], [0.500, 0.400, 0.290]], [[0.270, 0.245, 0.210], [0.340, 0.310, 0.265]], [[0.150, 0.135, 0.135], [0.215, 0.185, 0.175]], [[0.330, 0.250, 0.215], [0.420, 0.330, 0.285]], [[0.045, 0.048, 0.056], [0.085, 0.090, 0.102]]],
};
const V3 = (v) => `vec3(${v.map((c) => c.toFixed(5)).join()})`;
/** Where the sand is, about as in forms.js, and which way its ripples run. */
export const GLSL_SAND = `float sandAt(vec3 n, float a, float b){ float c = dot(n, ${V3(DUNES.d)}); return c < .8 ? 0. : smoothstep(1.06, .80, acos(min(c, 1.))*RAD/${DUNES.r.toFixed(1)} + (a - .5)*.5 + (b - .5)*.22); }`; const WIND = V3(DUNES.wind);
const REST = '(1. - r.x - r.y - r.z - r.w)', vec = (c) => `vec3(${c.map((v) => v.toFixed(3)).join()})`;
export const GLSL_TINT = Object.entries(TINT).map(([name, L]) => `vec3 ${name}T(vec4 r, float t){ return ${L.map(([a, b], i) => `mix(${vec(a)}, ${vec(b)}, t)*${['r.x', 'r.y', 'r.z', 'r.w', REST][i]}`).join(' + ')}; }`).join('\n');
/** The color of the flowers of a region. A patch of them, seen from afar, is a patch of color. */
export const GLSL_BLOOM = /* glsl */`
vec3 petal(vec4 r, float t){ return mix(vec3(.82,.30,.22), mix(vec3(.70,.20,.42), vec3(.84,.62,.14), step(.62,t)), step(.45,t))*r.x + mix(vec3(.84,.66,.13), mix(vec3(.76,.30,.47), mix(vec3(.36,.30,.72), vec3(.82,.78,.72), step(.64,t)), step(.54,t)), step(.42,t))*r.y + mix(vec3(.84,.27,.13), mix(vec3(.80,.62,.48), vec3(.66,.13,.24), step(.60,t)), step(.48,t))*r.z + mix(vec3(.74,.27,.38), mix(vec3(.80,.47,.13), vec3(.56,.33,.56), step(.60,t)), step(.46,t))*r.w + mix(vec3(.66,.74,.82), vec3(.52,.50,.80), step(.56,t))*${REST}; }`;

/** `holes`: the same with openings in it, only for the few squares that have one (see cavern.js). */
export const groundMaterial = (holes) => lit(new THREE.MeshStandardMaterial({ roughness: 1 }), holes ? 'groundHole' : 'ground', {
  uniforms: { ...skin, ...holes }, vertHead: 'attribute vec4 cov; varying vec4 vCov;', vert: 'vCov = cov; vLit = cov.zw;',
  head: `varying vec4 vCov; ${GLSL_SKIN}\n${GLSL_TINT}\n${GLSL_BLOOM}\n${GLSL_SAND}\nvec3 slopeB; float wetN, furN;${holes ? ' uniform sampler2D uHole; uniform vec3 uHoleX, uHoleZ; uniform vec4 uHoleAt;' : ''}`,
  color: `${holes ? '{ vec3 q = normalize(vB); vec2 s = vec2(dot(q, uHoleX), dot(q, uHoleZ)); s = (s*RAD*(1. + dot(s, s)/6.) - uHoleAt.xy)*uHoleAt.z + .5; if (dot(q, uHoleX) > 0. && all(greaterThan(s, vec2(0.))) && all(lessThan(s, vec2(1.))) && dot(q, cross(uHoleZ, uHoleX)) > 0. && texture2D(uHole, s).r < .490) discard; }' : ''}
    vec3 u0 = normalize(vB), n0 = normalize(vNB); float eyeD = distance(vB, uEye), gH = length(vB) - RAD, level = dot(n0, u0); vec3 an = abs(u0); float mx = max(an.x, max(an.y, an.z)); vec3 aw = max(pow(an/mx, vec3(44.)) - .03, 0.); aw /= aw.x + aw.y + aw.z;
    vec2 uv[3]; uv[0] = atan(u0.yz/u0.x)*RAD; uv[1] = atan(u0.zx/u0.y)*RAD; uv[2] = atan(u0.xy/u0.z)*RAD; vec3 px = dFdx(vB), py = dFdy(vB); vec2 dx[3], dy[3]; dx[0] = px.yz*sign(u0.x); dy[0] = py.yz*sign(u0.x); dx[1] = px.zx*sign(u0.y); dy[1] = py.zx*sign(u0.y); dx[2] = px.xy*sign(u0.z); dy[2] = py.xy*sign(u0.z);
    vec4 a1 = vec4(0.), a2 = a1, a3 = a1, a4 = a1; for (int i = 0; i < 3; i++) if (aw[i] > 0.) { a1 += textureGrad(uNoise, uv[i]*.0052, dx[i]*.0052, dy[i]*.0052)*aw[i]; a2 += textureGrad(uNoise, uv[i]*.031, dx[i]*.031, dy[i]*.031)*aw[i]; a3 += textureGrad(uNoise, uv[i]*.17, dx[i]*.17, dy[i]*.17)*aw[i]; a4 += textureGrad(uNoise, uv[i]*.93, dx[i]*.93, dy[i]*.93)*aw[i]; }
    vec4 r = regionAt(hourAt(u0) + (a1.r - .5)*22. + (a2.g - .5)*9.); float night = 1. - r.x - r.y - r.z - r.w, soft = clamp(vCov.x + (a3.r - .5)*.75*vCov.x*(1. - vCov.x)*4., 0., 1.), steep = smoothstep(.90, .80, level + (a3.g - .5)*.13), high = smoothstep(16., 23., gH + (a2.r - .5)*8.), rocky = max(steep, high*.8);
    float shore = smoothstep(1.35, .35, gH + (a3.g - .5)*.75), flats = r.w*smoothstep(2.6, 1.0, gH + (a2.r - .5)*1.6 + (a3.r - .5)*.7);
    float w[9]; w[0] = soft*(r.x*.45 + r.y + r.z*.62 + r.w*.62 + night)*(1. - rocky*.8); w[1] = (soft*(r.x*.95 + r.y*.42 + r.z*.75 + r.w*.75 + night*.3) + smoothstep(.45, .75, a2.b)*.35)*(1. - rocky*.85); w[2] = (1. - soft)*(1. - rocky)*(1. - shore)*.95; w[3] = shore*(1. - flats)*.9*(.45 + a2.g*1.1) + smoothstep(.62, .74, a2.a)*.5*(1. - soft); w[4] = shore*.75 + flats*.35*(1. - soft); w[5] = flats*1.25*(1. - soft*.75);
    w[6] = rocky*1.5*(r.x + r.y*.7 + r.w); w[7] = rocky*1.5*(night + r.z*.75); w[8] = rocky*(r.y*.8 + r.z*.75)*1.15;
    float sand = r.x*sandAt(u0, a1.g, a2.r)*(1. - shore); for (int i = 0; i < 9; i++) w[i] *= i == 4 ? 1. : 1. - sand; w[4] += sand*1.2;
    int id[3]; float ws[3]; id[0] = id[1] = id[2] = 0; ws[0] = ws[1] = ws[2] = 0.; for (int i = 0; i < 9; i++) { float k = w[i]; if (k > ws[0]) { ws[2] = ws[1]; id[2] = id[1]; ws[1] = ws[0]; id[1] = id[0]; ws[0] = k; id[0] = i; } else if (k > ws[1]) { ws[2] = ws[1]; id[2] = id[1]; ws[1] = k; id[1] = i; } else if (k > ws[2]) { ws[2] = k; id[2] = i; } }
    float far = smoothstep(7., 26., eyeD), t2 = clamp((a2.g - .5)*2.2 + (a3.b - .5)*.9 + .5, 0., 1.), top = 0.; vec3 cc[3], sl[3]; float hh[3];
    for (int k = 0; k < 3; k++) { cc[k] = sl[k] = vec3(0.); hh[k] = 0.; if (ws[k] < .04 || (k > 0 && ws[k] < ws[0]*.22)) continue; int l = id[k], L = l < 8 ? l : 9; vec3 c = vec3(0.), s = vec3(0.); float h = 0.; for (int i = 0; i < 3; i++) if (aw[i] > 0.) { Coat a = coatAt(L, uv[i], dx[i], dy[i], far); c += a.c*aw[i]; h += a.h*aw[i]; vec2 g = a.g*sign(u0[i])*aw[i]; s += i == 0 ? vec3(0., g) : i == 1 ? vec3(g.y, 0., g.x) : vec3(g, 0.); }
      vec3 tint = l == 0 ? mossT(r, t2) : l == 1 ? lowT(r, t2) : l == 2 ? looseT(r, t2) : l == 3 ? looseT(r, .3)*.95 + .03 : l == 4 ? mix(looseT(r, .75)*.95, mix(vec3(.53,.365,.205), vec3(.64,.475,.290), t2), sand) : l == 5 ? mix(vec3(.58,.50,.47), vec3(.70,.63,.60), t2) : l == 8 ? mix(rockT(r, t2), vec3(.30,.29,.16), .35) : rockT(r, t2);
      cc[k] = tint*mix(vec3(1.), c, l == 0 ? .85 : .95); sl[k] = s*(l == 0 ? 1.15 : l > 5 ? 1.4 : 1.); hh[k] = ws[k]/ws[0]*.62 + h*.55; top = max(top, hh[k]); }
    vec3 col = vec3(0.); slopeB = vec3(0.); float sum = 0.; furN = 0.; for (int k = 0; k < 3; k++) if (hh[k] > 0.) { float q = max(0., hh[k] - top + .16); col += cc[k]*q; slopeB += sl[k]*q; furN += (id[k] < 2 ? q : 0.); sum += q; } col /= sum; slopeB /= sum; furN /= sum;
    if (sand > .05) { /* ripples, across the wind, that fork and run into each other */ vec3 W = ${WIND}; float p = dot(vB, W)*38. + a3.r*9. + a2.b*26., e = sand*smoothstep(15., 3., eyeD); slopeB += W*cos(p)*.30*e; col *= 1. + .10*sin(p)*e; }
    col *= .80 + .40*a3.g*(.6 + .8*a2.r)*(1. - sand*.35) + sand*.14; float bloom = vCov.y*smoothstep(.40, .62, a4.r + (vCov.y - .5)*.35); col = mix(col, petal(r, a2.a)*.68, bloom*smoothstep(6., 19., eyeD)*(.24 + .52*smoothstep(.44, .62, a4.b*.6 + a3.g*.4))*(1. - night*.5));
    wetN = smoothstep(.42, .04, gH + (a4.g - .5)*.12)*(1. - rocky*.5); col *= mix(vec3(1.), vec3(.50,.47,.45), wetN); diffuseColor.rgb = max(col, vec3(.004));`,
  bump: 'slopeB -= normalize(vNB)*dot(slopeB, normalize(vNB)); normal = leanN(-slopeB*1.05*smoothstep(130., 20., distance(vB, uEye)));',
  rough: 'roughnessFactor = mix(.96, .34, wetN);',
  after: '{ float lean = 1. - max(dot(normal, normalize(vViewPosition)), 0.); gl_FragColor.rgb *= 1. + furN*.55*pow(lean, 3.); }\n',
});

/** Clear and still, and in one place covered with a skin of salt, which mirrors better still (see salt.js). What stands on the shore is drawn once more, upside down (see mirror.js), and the sky is worked out for every spot, because the water is round like the ground under it. */
export const waterMaterial = (mirror) => new THREE.ShaderMaterial({ transparent: true, fog: false, uniforms: { ...world, ...mirror, ...saltUniforms, uRipple: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, -99)) } },
  vertexShader: 'attribute float aD; varying vec3 vB; varying float vD; void main(){ vB = position; vD = aD; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vB; varying float vD; uniform sampler2D uNoise, uShore; uniform mat4 uShoreM; uniform float uShoreOn; uniform vec4 uRipple[6]; ${GLSL_AIR}${GLSL_SKY}${GLSL_HAZE}${GLSL_SALT}
    vec2 wave(vec2 p){ return (texture2D(uNoise, p*.071 + uTime*.0061).rg + texture2D(uNoise, p.yx*.23 - uTime*.0112).gr*.55 + texture2D(uNoise, p*.83 + uTime*.021).rg*.16)/1.71 - .5; }
    void main(){ if (vD < -.25) discard; vec3 up = normalize(vB), v = uEye - vB; float d = length(v); v /= d;
      vec3 p = vB, w = pow(abs(up), vec3(8.)); w /= w.x + w.y + w.z; vec2 a = wave(p.zy)*w.x + wave(p.xz)*w.y + wave(p.xy)*w.z; float calm = texture2D(uNoise, (p.xz + p.y)*.012 + uTime*.0011).b;
      bool dry = inLake(up); vec3 crust = vec3(0.), ax = normalize(cross(up, vec3(.31,.2,.93))), ay = cross(up, ax), n = up; if (dry) crust = salt(vB, up, vD, d, n); else { n += (ax*a.x + ay*a.y)*mix(.012, .070, smoothstep(.46, .66, calm))*smoothstep(110., 6., d); for (int i = 0; i < 6; i++) { vec3 r = vB - uRipple[i].xyz; float l = length(r), age = uTime - uRipple[i].w; n += (r/max(l,.05))*sin((l - age*1.7)*9.)*exp(-abs(l - age*1.7)*2.2)*exp(-age*1.1)*.5; } n = normalize(n); }
      float e = dot(up, uSunB), g = dot(up, uBigB), lay = clamp(1. - max(dot(n, v), 0.), 0., 1.), f = dry ? (.16 + .84*lay*lay*lay)*(1. - crust.y*.88) : .022 + .978*pow(lay, 5.), dy = dayAt(e); vec3 r = reflect(-v, n); r = normalize(r + up*max(0., .012 - dot(r, up))); vec3 back = skyFrom(vB + up*.02, r); back = min(back, vec3(6.));
      if (uShoreOn > .5) { vec4 q = uShoreM*vec4(vB + r*mix(dry ? .35 : 4., 16., smoothstep(4., 30., d)), 1.); vec2 s = q.xy/q.w*.5 + .5; vec2 m = smoothstep(vec2(0.), vec2(.03), s)*smoothstep(vec2(1.), vec2(.97), s); if (q.w > 0. && m.x*m.y > 0.) { vec4 k = texture2D(uShore, s); back = back*(1. - k.a*m.x*m.y) + k.rgb*m.x*m.y; } }
      vec3 day = sunLight(e)*max(e, 0.)*.6 + skyLight(e, g)*.55; vec3 deep = mix(vec3(.060,.105,.088), vec3(.016,.058,.062), smoothstep(.1, 1., vD))*day; float body = 1. - exp(-max(vD, 0.)*(.9 + .5/max(dot(v, up), .15))), full = clamp(body + f*(1. - body), 0., 1.);
      if (dry) { full = 1.; deep = mix(deep*.8, vec3(.62,.60,.585)*day, max(crust.z, crust.y)); body = 1.; back *= 1. + crust.x*.9; }
      vec3 c = mix(deep*body, back, f)/max(full, .02); if (dry) { vec3 white = sunLight(e)*(.10 + max(e, 0.)*.7) + skyLight(e, g)*.62; c = mix(c, white*(.95 + .7*texture2D(uNoise, vB.xz*2.3 + vB.y).r), keptN*.92); c += (sunLight(e)*.10 + skyLight(e, g)*.12)*crust.x*crust.x; } gl_FragColor = vec4(hazed(c, vB), full*smoothstep(-.015, .02, vD)); }` });
