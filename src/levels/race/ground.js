import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import { patch, shared } from '../../world/materials.js';
import { GLSL_SCANS, L, SCAN } from '../town/scan.js';
import { GLSL_SURF } from './surf.js';
import RACE from './data/race.json';
import groundUrl from './data/ground.bin?url';
import waysUrl from './data/ways.png';

// The ground at Race Point: dunes and beach as the laser scan of the coast survey has them (tools/town/race.py), the lot, and the paths through the grass.
export const RECT = RACE.rect, [RX, RZ, RW, RD] = RECT; const N = RW / 2 + 1, D = RD / 2 + 1;

export async function loadGround() {
  const [bin, ways] = await Promise.all([fetch(groundUrl).then((q) => q.arrayBuffer()), new THREE.TextureLoader().loadAsync(waysUrl)]), I = new Int16Array(bin), H = Float32Array.from(I.subarray(0, N * D), (v) => v / 100), line = Float32Array.from(I.subarray(N * D), (v) => v / 50); ways.flipY = false; ways.anisotropy = 8;
  // what grows where, for her paws and for whoever plants something
  const im = ways.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const px = g.getImageData(0, 0, c.width, c.height).data, at = (x, z) => { const i = clamp(Math.round((x - RX) * 2), 0, c.width - 1), j = clamp(Math.round((z - RZ) * 2), 0, c.height - 1); return (j * c.width + i) * 4; };
  const ground = { H, line, ways, road: (x, z) => (px[at(x, z)] / 255 - 0.5) * 8, path: (x, z) => (px[at(x, z) + 1] / 255 - 0.5) * 8, grass: (x, z) => px[at(x, z) + 2] / 255 };
  ground.heightAt = (x, z) => { const u = clamp((x - RX) / 2, 0, N - 1.001), v = clamp((z - RZ) / 2, 0, D - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + N] - H[k]) * b : H[k + N + 1] + (H[k + N] - H[k + N + 1]) * (1 - a) + (H[k + 1] - H[k + N + 1]) * (1 - b); };
  const F = new Uint16Array(N * D), half = THREE.DataUtils.toHalfFloat; for (let i = 0; i < F.length; i++) F[i] = half(H[i]); const t = new THREE.DataTexture(F, N, D, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; SCAN.uGh.value = t; SCAN.uGr.value.set(RX - 1, RZ - 1, N * 2, D * 2);
  const T = new Float32Array(N); T.set(line); const lt = new THREE.DataTexture(T, N, 1, THREE.RedFormat, THREE.FloatType); lt.needsUpdate = true; ground.lineMap = lt; return ground;
}

const LINE = /* glsl */`uniform highp sampler2D uLine; float lineAt(float x){ float u = clamp((x-(${RX}.))*.5, 0., ${N - 1}.001); int i = int(u); return mix(texelFetch(uLine, ivec2(i,0), 0).r, texelFetch(uLine, ivec2(min(i+1,${N - 1}),0), 0).r, fract(u)); }`;
function material(G) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.96 }), {
    key: 'raceGround', uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uWays: { value: G.ways }, uLine: { value: G.lineMap }, uPc: SCAN.uPc, uPn: SCAN.uPn, uGh: SCAN.uGh, uGr: SCAN.uGr },
    vertHead: 'varying vec3 vWp;', vert: { begin_vertex: 'vWp = position;' },
    fragHead: `varying vec3 vWp; uniform sampler2D uNoise, uWays; uniform float uTime; float wetS = 0.; ${LINE} ${GLSL_SURF} ${GLSL_SCANS()}`,
    frag: {
      color_fragment: `
        vec2 g = vWp.xz; vec3 w = texture2D(uWays, (g-vec2(${RX}.,${RZ}.)+.25)/vec2(${RW}.,${RD}.)).rgb; vec4 a = texture2D(uNoise, g*.043), b = texture2D(uNoise, g*.61), c = texture2D(uNoise, g*2.9), a2 = texture2D(uNoise, g*.011+.3); float px = max(fwidth(g.x), fwidth(g.y)), dist = length(cameraPosition - vWp);
        float dR = (w.r-.5)*8., dP = (w.g-.5)*8., grass = w.b, e = max(px*1.2, .02), s = (g.y - lineAt(g.x))*.985; vec2 sl = vec2(0.); float rough = 0.;
        /* sand, drawn out by the wind up in the dunes, trodden where people walk, smooth and dark where the sea has just been */
        Scan d1 = scanX(g/1.9, ${L.sand}, a.r), d2 = scan(mat2(.8,.6,-.6,.8)*g/.63, ${L.sand}); float tread = smoothstep(-.5, 1., dP)*.8 + smoothstep(9., 15., s)*smoothstep(52., 34., s);
        vec3 col = vec3(.52,.425,.300)*mix(vec3(1.), d1.c, .9)*(.88+a.g*.22)*(.93+.14*lum(d2.c)); sl = d1.n*.75 + d2.n*.4;
        { vec2 q = g*1.35 + (a.rg-.5)*2.; vec4 t1 = texture2D(uNoise, q*.23), t2 = texture2D(uNoise, q.yx*.31+.4); float pit = smoothstep(.56,.72, t1.r*.6+t2.g*.4); vec2 dn = (texture2D(uNoise, q*.23+vec2(.02,0.)).rg - texture2D(uNoise, q*.23-vec2(.02,0.)).rg); sl += dn*1.5*tread*smoothstep(60., 12., dist); col *= 1. - pit*.16*tread; }
        float damp_ = smoothstep(8.6, 5.4, s + (a.r-.5)*2.4 + (b.g-.5)*.7), low = smoothstep(2., -4., s); vec2 sw = swash(s + (b.r-.5)*.4, g.x, uTime); col = mix(col, col*vec3(.56,.52,.49), damp_); wetS = max(sw.y*step(-3., s), low)*damp_; col = mix(col, col*.66, wetS); sl *= 1. - damp_*.72 - wetS*.2;
        /* pebbles in bands along the water, and the line of weed that the last tide has left */
        { float band = smoothstep(.50,.66, a2.r*.5 + texture2D(uNoise, vec2(g.x*.018, s*.09)).g*.5)*smoothstep(-1., 2., s)*smoothstep(17., 10., s); vec2 q = g*6.3; vec4 k = texture2D(uNoise, q*.31), k2 = texture2D(uNoise, q.yx*.47+.2); float stone = smoothstep(.60,.66, k.r*.5+k2.g*.5)*band*smoothstep(40., 9., dist), far_ = band*smoothstep(9., 40., dist)*.3; vec3 sc = mix(vec3(.20,.19,.18), vec3(.42,.36,.30), k.b)*(.7+k2.b*.5); col = mix(col, sc*(1.-damp_*.45), stone*.9+far_); sl += (k.gb-.5)*stone*1.6;
          float wl = s - 9.6 - (a.g-.5)*4. - (b.g-.5)*.9; vec4 f1 = texture2D(uNoise, vec2(g.x*.9 + g.y*.35, g.y*3.1 - g.x*.5)), f2 = texture2D(uNoise, vec2(g.x*2.3 - g.y*1.2, g.y*6.5 + g.x*1.1)); /* thin strands, washed into lines, no spots */ float st = smoothstep(.10,.0, abs(f1.r-.5))*.7 + smoothstep(.09,.0, abs(f2.g-.5))*.7, thick = smoothstep(.34,.60, b.b*.5+a2.b*.5), weed = smoothstep(.55,.05, abs(wl))*clamp(st*(.35+.9*thick) + smoothstep(.62,.80, f1.b*.5+f2.r*.5)*thick, 0., 1.); float wl2 = s - 14.4 - (a.b-.5)*3.; weed = max(weed, .7*smoothstep(.35,.05, abs(wl2))*st*smoothstep(.45,.6, b.r*.5+a.g*.5)); weed *= smoothstep(70., 25., dist)*.55+.45; col = mix(col, mix(vec3(.060,.045,.028), vec3(.15,.105,.055), f2.b)*(.6+c.b), weed*.85); sl += (c.rg-.5)*weed*1.4; }
        /* under the grass: old stalks and dark roots. From farther off it has the color of the grass itself */
        float far2 = smoothstep(26., 120., dist), gr = grass*smoothstep(.02,.30,grass); vec3 litter = mix(vec3(.27,.225,.125), vec3(.165,.150,.070), b.r)*(.7+.6*c.g), tuft = mix(vec3(.165,.205,.062), vec3(.285,.280,.110), a.r*.6+a2.g*.4)*(.72+.5*b.g); col = mix(col, litter, gr*.85*(1.-far2)); col = mix(col, tuft, clamp(gr*1.15,0.,1.)*far2*.92); sl = mix(sl, (c.rg-.5)*.9, gr*.6);
        /* asphalt: pale with age, and sand that the wind carries over it */
        float road = smoothstep(-e, e, dR); if (road > .004) { Scan q = scanX(g/2.7, ${L.asphalt}, a.r*.6+a2.b*.4), f = scan(g.yx/.83, ${L.asphalt}); vec3 t = vec3(.205,.200,.192)*mix(vec3(1.), q.c, .9)*mix(1., lum(f.c), .35)*(.84+a.r*.3+b.g*.08); float cr = smoothstep(.018+px, .0, abs(texture2D(uNoise, g*.027+.1).r-.5)*1.2)*smoothstep(.1,.02,px); t *= 1. - cr*.14; float blow = smoothstep(1.5, .0, dR)*.75 + smoothstep(.58,.80, a.g*.55+b.r*.25+a2.r*.3)*.55; blow *= smoothstep(.25,.75, b.g*.5+c.r*.3+.25); vec3 sand = vec3(.50,.415,.30)*(.9+.2*c.g); col = mix(col, mix(t, sand, clamp(blow, 0., .9)), road); sl = mix(sl, (q.n*.8+f.n*.35)*(1.-blow*.6), road); }
        diffuseColor.rgb = col;`,
      roughnessmap_fragment: 'roughnessFactor = mix(clamp(roughnessFactor + rough, .05, 1.), .14, wetS*.9);',
      normal_fragment_maps: 'normal = bent(-vViewPosition, normal, g, sl);',
    },
  });
}

/** The ground in squares. What lies beyond it: town/far.js */
export function groundMesh(G) {
  const { H, line } = G, g = new THREE.Group(), mat = material(G), C = 40, pos = new Float32Array(N * D * 3), nor = new Float32Array(N * D * 3); for (let j = 0; j < D; j++) for (let i = 0; i < N; i++) { const k = j * N + i, a = H[j * N + Math.max(0, i - 1)] - H[j * N + Math.min(N - 1, i + 1)], b = H[Math.max(0, j - 1) * N + i] - H[Math.min(D - 1, j + 1) * N + i], l = 1 / Math.hypot(a, 4, b); pos.set([RX + i * 2, H[k], RZ + j * 2], k * 3); nor.set([a * l, 4 * l, b * l], k * 3); }
  const P = new THREE.BufferAttribute(pos, 3), Q = new THREE.BufferAttribute(nor, 3); for (let cj = 0; cj < D - 1; cj += C) for (let ci = 0; ci < N - 1; ci += C) { const ix = [], box = new THREE.Box3(), p = new THREE.Vector3(); let top = -99; for (let j = cj; j <= Math.min(D - 1, cj + C); j++) for (let i = ci; i <= Math.min(N - 1, ci + C); i++) { const a = j * N + i; top = Math.max(top, H[a]); box.expandByPoint(p.set(RX + i * 2, H[a], RZ + j * 2)); if (j < Math.min(D - 1, cj + C) && i < Math.min(N - 1, ci + C)) ix.push(a, a + N, a + 1, a + 1, a + N, a + N + 1); } if (top < -4) continue; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', P); geo.setAttribute('normal', Q); geo.setIndex(ix); geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); geo.boundingSphere.radius += 2; const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); }
  return g;
}
