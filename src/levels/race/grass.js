import * as THREE from 'three';
import { rng } from '../../core/util.js';
import { patch, shared } from '../../world/materials.js';
import { SCAN } from '../town/scan.js';
import { RD, RW, RX, RZ } from './ground.js';

// Beach grass. Nobody plants it one by one: a square lattice of tufts is carried along with the camera, and each tuft looks up in the map of the ground whether anything grows where it stands, and how high the ground is there.
// Three lattices lie inside each other: blades close by, broader ones behind them, whole tufts far away.

/** One tuft: n blades that bend outward, each of `seg` pieces. aB: along the blade, across it, which blade */
function tuft(seed, n, seg, wide, spread) {
  const R = rng(seed), p = [], q = [], ix = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * spread, lean = R.range(0.12, 0.62), h = R.range(0.55, 1), t = a + R.range(-0.9, 0.9), w = wide * R.range(0.7, 1.25), base = p.length / 3, bx = Math.cos(a) * r, bz = Math.sin(a) * r, face = R() * 6.283; for (let k = 0; k <= seg; k++) { const u = k / seg, y = h * (u - 0.22 * lean * u * u), o = h * lean * u * u * 0.9, ww = w * (1 - u ** 1.6) * 0.5; for (const e of k === seg ? [0] : [-1, 1]) { p.push(bx + Math.cos(t) * o + Math.cos(face) * ww * e, y, bz + Math.sin(t) * o + Math.sin(face) * ww * e); q.push(u, e, R() * 0 + i / n); } } for (let k = 0; k < seg; k++) { const a0 = base + k * 2; if (k < seg - 1) ix.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); else ix.push(a0, a0 + 1, a0 + 2); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); return g;
}
/** `town`: { rect, near } for the lawns and the harbor beach of Provincetown, where the picture holds in red how sandy it is and in blue whether anything can grow (town/blades.js) */
export class Grass {
  constructor(level, ways, low, town = null) {
    this.rings = []; this.near = town?.near; const k = low ? 0.62 : 1, rect = town ? town.rect : [RX, RZ, RW, RD], sets = [[tuft(1, low ? 11 : 20, 3, 0.0125, 0.2), 0.36, 0, 14 * k], [tuft(2, low ? 9 : 15, 2, 0.030, 0.36), 0.68, 14 * k, 48 * k], [tuft(3, low ? 9 : 14, 1, 0.11, 0.95), 1.9, 48 * k, (town ? 100 : 190) * k]]; if (town) { sets[0][3] = sets[1][2] = 12 * k; sets[1][3] = sets[2][2] = 36 * k; sets.push([tuft(5, low ? 22 : 46, 1, 0.0105, 0.25), 0.3, 0, 7.5 * k, 1], [tuft(6, low ? 16 : 34, 1, 0.022, 0.5), 0.62, 7.5 * k, 22 * k, 1]); }
    sets.forEach(([geo, cell, from, to, lawn = 0], i) => {
      const n = Math.ceil(to / cell) * 2 + 1; geo.instanceCount = n * n; const U = { uNoise: shared.uNoise, uTime: shared.uTime, uCat: shared.uCat, uWays: { value: ways }, uGh: SCAN.uGh, uGr: SCAN.uGr, uGx: { value: new THREE.Vector4(0, 0, cell, n) }, uGe: { value: new THREE.Vector3() }, uGf: { value: new THREE.Vector4(from, to, 0, 0) }, uEye: { value: new THREE.Vector4() } };
      const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), { key: lawn ? 'townlawn' : town ? 'townblades' : 'marram', uniforms: U,
        vertHead: `attribute vec3 aB; varying float vK; varying vec3 vG; varying vec2 vT; uniform sampler2D uNoise, uWays; uniform highp sampler2D uGh; uniform vec4 uGr, uGx, uGf, uEye; uniform vec3 uCat, uGe; uniform float uTime;
          float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }`,
        vertReplace: { begin_vertex: `
          float id = float(gl_InstanceID), ny = floor(id/uGx.w), nx = id - ny*uGx.w; vec2 c = uGx.xy + vec2(nx, ny) - floor(uGx.w*.5); float r1 = h1(c), r2 = h1(c+17.3), r3 = h1(c+51.7); vec2 at = (c + vec2(r1, r2))*uGx.z; vec2 to = at - uGe.xz; float d = length(to);
          vec3 transformed = vec3(0.); vG = aB; vT = vec2(0.); vK = 1.; bool behind = d > 6. && dot(to/d, uEye.xy) < uEye.z; vec2 uv = (at-vec2(${rect[0]}.,${rect[1]}.)+.25)/vec2(${rect[2]}.,${rect[3]}.);
          if (behind || d < uGf.x - 2. || d > uGf.y || any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) transformed = vec3(0., -900., 0.);
          else { float grow = textureLod(uWays, uv, 0.).b; vec4 big = textureLod(uNoise, at*.031, 0.), mid = textureLod(uNoise, at*.17, 0.); float want = grow*(.72+.75*smoothstep(.28,.60,mid.r)); ${town ? `vK = smoothstep(.3,.7,textureLod(uWays, uv, 0.).r); { float t_ = smoothstep(.49,.60, textureLod(uNoise, at*.011+.3, 0.).r*.5+textureLod(uNoise, at*.043, 0.).b*.35+textureLod(uNoise, at*.61, 0.).g*.15); want = grow*${lawn ? '1.1*step(vK, .5)' : 't_*vK'}; }` : ''}
            if (want < r3*.95 + .05) transformed = vec3(0., -900., 0.);
            else { float g = textureLod(uGh, (at-uGr.xy)/uGr.zw, 0.).r, tall = mix(.55, 1.05, r2)*(.78+.60*big.g)*(.5+.5*grow), edge = smoothstep(uGf.y, uGf.y*.86, d)*smoothstep(uGf.x-2., uGf.x+.5, d + (r1-.5)*2.);
              tall *= edge*mix(.35, 1., smoothstep(.55, 1.5, d)); float a = r1*6.283, cs = cos(a), sn = sin(a); vec3 p = position; p.xz = mat2(cs, -sn, sn, cs)*p.xz; ${lawn ? 'tall = (.042+.036*r2+.03*big.g)*edge*mix(.5, 1., smoothstep(.3, .8, d)); p.xz *= vec2(1.);' : town ? 'tall *= .72; p.xz *= .9;' : ''} p *= vec3(1., tall, 1.);
              /* the wind comes from the sea in gusts that run over the dunes */ float gust = textureLod(uNoise, at*.012 - uTime*vec2(-.018,.045), 0.).r; float w = (.10 + .38*smoothstep(.35,.75,gust))*aB.x*aB.x*tall, fl = sin(uTime*(2.6+r1) + at.x*.7 + aB.z*9.)*.05*aB.x*(.4+gust); p.xz += vec2(-.25, 1.)*w + vec2(fl, fl*.5); p.y -= w*w*.5;
              /* and it makes way for a cat */ vec2 m = at + p.xz - uCat.xz; float cd = length(m), push = smoothstep(.62, .12, cd)*step(abs(g - uCat.y), 1.2); p.xz += m/(cd+.05)*push*.34*aB.x; p.y *= 1. - push*.62;
              transformed = vec3(at.x + p.x, g - .03 + p.y, at.y + p.z); vT = vec2(big.r*.6 + r2*.4, mid.g); } }` },
        vert: { beginnormal_vertex: 'objectNormal = normalize(vec3(position.x*.5, 1.1, position.z*.5));' },
        fragHead: 'varying vec3 vG; varying vec2 vT; varying float vK;',
        frag: { color_fragment: 'float u_ = vG.x; vec3 green = mix(vec3(.135,.190,.045), vec3(.285,.300,.090), vT.x), straw = vec3(.50,.40,.21); float old = step(.74, fract(vG.z*7.31 + vT.y*3.)); diffuseColor.rgb = mix(mix(green*vec3(.9,.75,.6), green, smoothstep(0.,.45,u_)), straw, max(old*.85, smoothstep(.80,1.,u_)*.45))*(.50 + .68*u_); diffuseColor.rgb *= 1. + .12*vG.y;' + (lawn ? 'diffuseColor.rgb = mix(vec3(.098,.138,.038), vec3(.185,.215,.070), vT.x*.6+fract(vG.z*5.7)*.4)*(.60+.75*u_); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26,.23,.12), step(.93, fract(vG.z*17.3+vT.y))*.7);' : ''), ...(lawn ? { normal_fragment_maps: 'normal = normalize((viewMatrix*vec4(normalize(vec3(.25*(vG.y), 1., .2*(fract(vG.z*9.)-.5))), 0.)).xyz);' } : {}), lights_fragment_end: 'reflectedLight.directDiffuse += diffuseColor.rgb*vec3(.9,1.,.55)*.60*u_*' + (lawn ? '.35;' : '1.;') } });
      mat.normalMatrix = null; const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.userData.noWall = true; level.scene.add(m); this.rings.push({ m, U, cell, lawn });
    });
  }
  see(cam) { const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, wide = Math.cos(Math.min(3.1, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.12)), up = Math.abs(e[9]); for (const { m, U, cell, lawn } of this.rings) { if (this.near && !(m.visible = this.near(cam.position.x, cam.position.z, U.uGf.value.y, lawn))) continue; U.uGe.value.copy(cam.position); U.uGx.value.x = Math.floor(cam.position.x / cell); U.uGx.value.y = Math.floor(cam.position.z / cell); U.uEye.value.set(-e[8] / l, -e[10] / l, up > 0.6 ? -2 : wide - up * 0.4, 0); } }
}
