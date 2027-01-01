import * as THREE from 'three';
import { LOOK } from './matter.js';
import { brightAt } from './light.js';
import { NB, Crowd as People, fetchPeople } from '../../entities/crowdfolk.js';

// What the visitors of the market are made of: twelve figures in winter clothes (tools/people/crowd.py). The bodies and how they are drawn: entities/crowdfolk.js. Where they stand and walk: visitors.js.

export { B, Person } from '../../entities/crowdfolk.js';
let stock = null;
export async function fetchCrowd(renderer, S) { stock = await fetchPeople(renderer, S, { base: import.meta.env.BASE_URL + 'photo/market/', file: 'crowd.bin', pic: 'v_', small: 'm_' }); }

function cloth(bones, near) {
  const P = stock.pieces, m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), list = (f) => P.map(f).join(','); m.envMapIntensity = 0.5; m.alphaToCoverage = true; m.defines = { ...m.defines, MK_FILL: '.60', MK_OWN_SNOW: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBones: { value: bones }, uPics: { value: stock.pics }, uTc: LOOK.uTc, uTn: LOOK.uTn, uMean: LOOK.uMean, uSee: LOOK.uSee });
    s.vertexShader = `uniform highp sampler2D uBones; attribute float row; attribute vec4 bone; attribute vec3 pull; attribute vec2 what; ${near ? 'attribute vec3 jaw, shut;' : ''} varying vec2 vUv2; varying vec3 vTint; varying float vSky, vQuilt; flat varying ivec2 vWhat; const int PART[${P.length}] = int[](${list((p) => p[0])});\nvec4 cell(int x){ return texelFetch(uBones, ivec2(x, int(row + .5)), 0); }\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `vec4 pw = vec4(pull, max(0., 1. - pull.x - pull.y - pull.z)); vec4 m0 = vec4(0.), m1 = vec4(0.), m2 = vec4(0.); for (int i = 0; i < 4; i++) { if (pw[i] < .003) continue; int b = int(bone[i] + .5)*3; m0 += pw[i]*cell(b); m1 += pw[i]*cell(b + 1); m2 += pw[i]*cell(b + 2); }
        vec3 objectNormal = normalize(vec3(dot(m0.xyz, normal), dot(m1.xyz, normal), dot(m2.xyz, normal))); int piece = int(what.x + .5), part = PART[piece]; if (part == 2 && position.y*${stock.size.toFixed(3)} < .52) part = 6; /* the rim of a boot is as dark as the boot */ vec4 c2 = cell(${NB * 3 + 1}); vTint = part == 0 ? vec3(1.) : cell(${NB * 3 - 1} + part).rgb; vQuilt = part == 1 ? cell(${NB * 3}).w : 0.; vWhat = ivec2(piece, int(c2.w + .5)); vSky = what.y/255.; vUv2 = uv;`)
      .replace('#include <begin_vertex>', `vec4 q4 = vec4(position*${stock.size.toFixed(3)} - vec3(${(stock.size / 2).toFixed(3)}, .1, ${(stock.size / 2).toFixed(3)}), 1.); ${near ? `q4.xyz += (jaw*cell(${NB * 3 + 2}).w + shut*cell(${NB * 3 + 3}).w)*.02;` : ''} vec3 transformed = vec3(dot(m0, q4), dot(m1, q4), dot(m2, q4));`);
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uPics, uTc, uTn; uniform vec3 uMean[29]; uniform vec3 uSee; varying vec2 vUv2; varying vec3 vTint; varying float vSky, vQuilt; flat varying ivec2 vWhat; const int LAY[${P.length}] = int[](${list((p) => p[1])}); const float SCL[${P.length}] = float[](${list((p) => p[2].toFixed(1))}), GLO[${P.length}] = float[](${list((p) => p[3].toFixed(3))}); vec2 cuv; int lay; vec4 rel;
      float grainy(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
      /** Whoever stands between the camera and the cat fades away */
      float clearOf(vec3 at){ vec3 a = uSee - cameraPosition, q = at - cameraPosition; float l = length(a), t = dot(q, a)/l, k = smoothstep(.20, .42, length(q - a*t/l)); return max(k, smoothstep(l - .5, l - .2, t))*smoothstep(.50, 1.25, length(q)); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `float show = clearOf(vMkP); if (show < .97 && show < grainy(floor(gl_FragCoord.xy))*.94 + .03) discard; lay = LAY[vWhat.x]; cuv = vUv2*8.*SCL[vWhat.x]; rel = vec4(.50196, .50196, .5, 1.); if (lay == 255) { diffuseColor.rgb = texture(uPics, vec3(vUv2, float(vWhat.y))).rgb; if (vWhat.x == 2) diffuseColor.rgb = vTint*dot(diffuseColor.rgb, vec3(.3,.6,.1))*3.2; } else { diffuseColor.rgb = vTint*texture(uTc, vec3(cuv, float(lay))).rgb/uMean[lay]; rel = texture(uTn, vec3(cuv, float(lay))); } float sky = (gl_FrontFacing ? vSky : vSky*.3)*.68 + .32; diffuseColor.rgb *= mix(.62, 1., sky);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.95 - GLO[vWhat.x]*.9, .1, 1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 a = dFdx(vViewPosition), b = dFdy(vViewPosition), x = cross(b, normal), y = cross(normal, a); if (lay != 255) { vec2 g = (rel.rg - .50196)*(lay == 10 ? 1.9 : lay == 24 ? 1.1 : .8), c = dFdx(cuv), d = dFdy(cuv); vec3 T = x*c.x + y*d.x, B = x*c.y + y*d.y; float k = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); normal = normalize(normal - (T*g.x + B*g.y)*k); }
        if (vQuilt > .01) { float v = vUv2.y*8., w = fwidth(v)/vQuilt, h = pow(abs(sin(3.14159*v/vQuilt)), .45)*.0085*smoothstep(.5, .15, w) + .0022*sin(vUv2.x*8.*46. + floor(v/vQuilt)*2.3)*smoothstep(.3, .1, w); float det = dot(a, x); if (abs(det) > 1e-14) normal = normalize(abs(det)*normal + sign(det)*(dFdx(h)*x + dFdy(h)*y)); diffuseColor.rgb *= .72 + .28*smoothstep(0., .5, abs(sin(3.14159*v/vQuilt))); } }`)
      .replace('#include <aomap_fragment>', '/* out in the wide part there is snow on all sides, and it throws more light back than the coarse grid there knows of */ { float fz = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.), snow = 1. + 1.15*smoothstep(-10., -6., vMkP.z); reflectedLight.indirectDiffuse = (reflectedLight.indirectDiffuse*snow + (snow - 1.)*.0011)*sky*(1. + fz*(lay == 255 ? .1 : .7)); reflectedLight.directDiffuse *= mix(.4, 1., sky)*(1. + fz*(lay == 255 ? .1 : .4)); reflectedLight.indirectSpecular *= sky*sky; }');
  }; m.customProgramCacheKey = () => 'crowd' + near; return m;
}

const at = new THREE.Vector3();
export class Crowd extends People { constructor(level, max) { super(level, max, cloth, (p, out) => brightAt(at.copy(p.pos).setY(p.pos.y + 0.9), out)); } }
