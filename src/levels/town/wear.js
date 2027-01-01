import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import { fetchPeople, NB, WIDE } from '../../entities/crowdfolk.js';
import { CLOTHS, fabrics, FIRST, PRINTS, SPAN } from './fabric.js';

// What the people on Commercial Street are made of (tools/people/summer.py): the picture of a figure says what is cloth or hair, and that is dyed anew for everybody, printed with a pattern, or given something on the chest.

export { B, Crowd, Person } from '../../entities/crowdfolk.js';
let stock = null, cloths = null;
export async function fetchFolk(renderer, small) { stock = await fetchPeople(renderer, small ? 512 : 1024, { base: import.meta.env.BASE_URL + 'town/', file: 'folk.bin', pic: 'f_' }); cloths = fabrics(); return stock; }

const C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, OWN = [-1, 0, 0], CUTS = ['sleeves', 'low', 'band', 'half', 'pocket'];
/** Clothes for a figure. top, legs, shoe, hair, hat, band: a color, or nothing for the one it has. cloth: name of a pattern. print: name of what is on the chest. trunks: a pattern for what is on the legs. two: a second color and where it goes: 'sleeves', 'low' (from the chest down), 'band' (across the chest), 'half' (one side), 'pocket'. side: a stripe down the shorts in that color. socks: their color; the stripes around them have the second color */
export function wear(name, { top, legs, shoe, hair, hat, band, cloth, print, glove, trunks, two, cut, side, socks } = {}) {
  const f = stock.people.find((p) => p.name === name), m = f.mean, dyed = (h, k) => (h ? C(h).map((v) => v / Math.max(0.02, m[k])) : OWN), chest = f.H[3 * 3 + 1] + (f.child ? -0.01 : -0.02);
  return { coat: cloth ? C('#ffffff').map((v) => v / Math.max(0.02, m.top)) : dyed(top, 'top'), trim: dyed(hair, 'hair'), hat: C(hat || '#d8d2c2'), scarf: C(band || '#22242a'), legs: trunks ? C('#ffffff').map((v) => v / Math.max(0.02, m.legs)) : dyed(legs, 'legs'), second: two ? C(two) : [1, 1, 1], cut: (cut ? CUTS.indexOf(cut) + 1 : 0) + (side ? 16 : 0) + (two && socks ? 32 : 0), sock: socks ? C(socks) : OWN, weave: trunks ? CLOTHS.indexOf(trunks) + 1 : 0, shoe: dyed(shoe, 'shoe'), glove: C(glove || '#d9ceb4'), quilt: cloth ? CLOTHS.indexOf(cloth) + 1 : 0, print: print ? PRINTS.indexOf(print) + FIRST + 1 : 0, motif: chest, more: f.child ? 0.23 : f.woman ? 0.235 : 0.30 };
}

const cell = `uniform highp sampler2D uBones; attribute float row; attribute vec4 bone; attribute vec3 pull; attribute vec2 what;\nvec4 cell(int x){ return texelFetch(uBones, ivec2(x, int(row + .5)), 0); }\n`;
const bent = `vec4 pw = vec4(pull, max(0., 1. - pull.x - pull.y - pull.z)); vec4 m0 = vec4(0.), m1 = vec4(0.), m2 = vec4(0.); for (int i = 0; i < 4; i++) { if (pw[i] < .003) continue; int b = int(bone[i] + .5)*3; m0 += pw[i]*cell(b); m1 += pw[i]*cell(b + 1); m2 += pw[i]*cell(b + 2); }`;
const place = (S) => `vec4 q4 = vec4(position*${S.toFixed(3)} - vec3(${(S / 2).toFixed(3)}, .1, ${(S / 2).toFixed(3)}), 1.);`;

export function cloth(bones, near) {
  const P = stock.pieces, S = stock.size, m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), list = (f) => P.map(f).join(',');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uBones: { value: bones }, uPics: { value: stock.pics }, uCloths: { value: cloths }, uCatAt: shared.uCat });
    s.vertexShader = `${cell} ${near ? 'attribute vec3 jaw, shut;' : ''} varying vec2 vUv2; varying vec3 vTint, vRest, vRn, vWp; varying float vSky; flat varying ivec4 vWhat; flat varying vec2 vChest; flat varying int vRow; const int PART[${P.length}] = int[](${list((p) => p[0])});\n` + s.vertexShader
      .replace('#include <beginnormal_vertex>', `${bent} vec3 objectNormal = normalize(vec3(dot(m0.xyz, normal), dot(m1.xyz, normal), dot(m2.xyz, normal))); int piece = int(what.x + .5), part = PART[piece]; vTint = part == 0 ? vec3(1.) : cell(${NB * 3 - 1} + part).rgb; vWhat = ivec4(piece, int(cell(${NB * 3 + 1}).w + .5), part == 1 ? int(cell(${NB * 3}).w + .5) : part == 5 ? int(cell(${NB * 3 + 8}).w + .5) : 0, part == 1 ? int(cell(${NB * 3 + 4}).w + .5) : 0); vChest = vec2(cell(${NB * 3 + 5}).w, cell(${NB * 3 + 6}).w); vSky = what.y/255.; vRow = int(row + .5); vUv2 = uv; vRn = normal;`)
      .replace('#include <begin_vertex>', `${place(S)} vRest = q4.xyz; ${near ? `q4.xyz += (jaw*cell(${NB * 3 + 2}).w + shut*cell(${NB * 3 + 3}).w)*.02;` : ''} vec3 transformed = vec3(dot(m0, q4), dot(m1, q4), dot(m2, q4)); vWp = transformed;`);
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uPics, uCloths; uniform vec3 uCatAt; uniform highp sampler2D uBones; flat varying int vRow; varying vec2 vUv2; varying vec3 vTint, vRest, vRn, vWp; varying float vSky; flat varying ivec4 vWhat; flat varying vec2 vChest; const int LAY[${P.length}] = int[](${list((p) => p[1])}); const float GLO[${P.length}] = float[](${list((p) => p[3].toFixed(3))}), SPAN[${CLOTHS.length}] = float[](${SPAN.map((v) => v.toFixed(3)).join(',')}); const vec2 MEAN[${stock.people.length}] = vec2[](${stock.people.map((p) => `vec2(${p.mean.top.toFixed(4)},${p.mean.legs.toFixed(4)})`).join(',')}); int lay; float dyed; vec4 disc = vec4(0.); vec2 strand = vec2(0.);
      float grainy(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
      /** Whoever stands between the camera and the cat fades away */
      float clearOf(vec3 at){ vec3 a = uCatAt + vec3(0.,.25,0.) - cameraPosition, q = at - cameraPosition; float l = length(a), t = dot(q, a)/l, k = smoothstep(.20, .42, length(q - a*t/l)); return max(k, smoothstep(l - .5, l - .2, t))*smoothstep(.45, 1.1, length(q)); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `float show = clearOf(vWp); if (show < .97 && show < grainy(floor(gl_FragCoord.xy))*.94 + .03) discard; lay = LAY[vWhat.x]; dyed = 0.; vec3 an = abs(vRn);
        if (lay == 255) { vec4 pic = texture(uPics, vec3(vUv2, float(vWhat.y))); dyed = clamp((1. - pic.a)*2., 0., 1.); float shade = dot(pic.rgb, vec3(.2126,.7152,.0722)); if (dyed > .02 && vWhat.x > 1 && shade > .5) { float s_ = .5 + (shade - .5)*.25; pic.rgb *= s_/shade; shade = s_; } /* no cloth is whiter than white */ diffuseColor.rgb = pic.rgb; vec3 tint = vTint; vec2 on = an.z > max(an.x, an.y)*.8 ? vec2(vRest.x*sign(vRn.z), vRest.y) : an.x > an.y ? vec2(-vRest.z*sign(vRn.x), vRest.y) : vRest.xz;
          if (vWhat.z > 0) tint *= texture(uCloths, vec3((on - vec2(0., vChest.x))/SPAN[vWhat.z-1] + .5, float(vWhat.z-1))).rgb*.94;
          if (vWhat.x == 2 || vWhat.x == 3) { vec4 two = texelFetch(uBones, ivec2(${NB * 3 + 7}, vRow), 0); int cut = int(two.w + .5); float ax = abs(vRest.x), up = vRest.y - vChest.x, k_ = 0., z_ = vChest.y/.30; vec3 own = two.rgb/max(.02, MEAN[vWhat.y][vWhat.x-2]);
            if (vWhat.x == 2) { int c_ = cut & 15; k_ = c_ == 1 ? smoothstep(0., .004, ax - (.185 - .55*(up - .05*z_))*z_) : c_ == 2 ? smoothstep(.002, -.002, up + .03) : c_ == 3 ? smoothstep(.052, .049, abs(up + .02)) : c_ == 4 ? smoothstep(-.002, .002, vRest.x) : c_ == 5 && vRn.z > .2 ? smoothstep(.002, -.001, max(abs(vRest.x - .088*z_) - .045*z_, abs(up + .015) - .052*z_)) : 0.; }
            else if ((cut & 16) > 0) k_ = smoothstep(.93, .96, abs(normalize(vRn).x));
            if (k_ > 0.) tint = mix(max(tint, 0.), own, k_); }
          if ((vWhat.x == 3 || vWhat.x == 4) && dyed < .6) { vec4 sock = texelFetch(uBones, ivec2(${NB * 3 + 8}, vRow), 0); float top = .235*vChest.y/.27; if (sock.r >= 0. && vRest.y < top) { vec4 two = texelFetch(uBones, ivec2(${NB * 3 + 7}, vRow), 0); float ring = (int(two.w + .5) & 32) > 0 ? max(smoothstep(.009, .0075, abs(vRest.y - top + .030)), smoothstep(.009, .0075, abs(vRest.y - top + .058))) : 0.; diffuseColor.rgb = mix(sock.rgb, two.rgb, ring)*(.80 + .12*sin(atan(vRn.x, vRn.z)*46.)*clamp(1.4 - fwidth(vRest.x)*400., 0., 1.)); } }
          if (tint.r >= 0.) { vec3 c = tint*min(shade, 1.); if (vWhat.x == 0) c = mix(c, c*vec3(1.) + .012, .5); diffuseColor.rgb = mix(diffuseColor.rgb, c, dyed); }
          if (vWhat.w > 0 && vRn.z > .15) { vec2 u = (vRest.xy - vec2(0., vChest.x))/vChest.y + .5; vec4 pr = texture(uCloths, vec3(clamp(u, .002, .998), float(vWhat.w-1))); if (all(lessThan(abs(u - .5), vec2(.498)))) diffuseColor.rgb = mix(diffuseColor.rgb, pr.rgb*(.62 + .38*min(shade/.35, 1.2)), pr.a*dyed*.94); } }
        else if (lay == 253) diffuseColor.rgb = vec3(.006,.007,.009);
        else { diffuseColor.rgb = vTint; if (lay == 252) { float a = atan(vRest.x, vRest.z + .02)*60., b = length(vRest.xz)*420. + vRest.y*420.; float w = clamp(1.4 - fwidth(b)*.45, 0., 1.); diffuseColor.rgb *= 1. - .34*w*(.5 + .5*sin(b))*(.6 + .4*sin(a*2.)); }
          else if (lay == 251) { vec2 g = vUv2*8.*vec2(1., 1.)/.0085; g.x += .5*mod(floor(g.y), 2.); vec2 id = floor(g), q = fract(g) - .5; float fine = clamp(1.5 - fwidth(g.y)*1.1, 0., 1.), h = grainy(id*.137 + 3.1), k = grainy(id*.071 + 9.7); disc = vec4(h - .5, k - .5, smoothstep(.56, .44, length(q)), fine); diffuseColor.rgb *= mix(.62, mix(.16, .45 + .75*h, disc.z), fine); }
          else if (lay == 250) { float u = vUv2.x*8., v = vUv2.y*8., f1 = clamp(1.3 - fwidth(u)*900., 0., 1.), f2 = clamp(1.3 - fwidth(u)*220., 0., 1.); float s1 = grainy(vec2(floor(u*2600. + sin(v*30.)*1.2), 1.7)), s2 = .5 + .5*sin(u*520. + 2.*sin(v*13. + u*90.)), s3 = .5 + .5*sin(u*140. + 1.5*sin(v*7.)); diffuseColor.rgb *= (1. - .42*f1*(1. - s1))*(1. - .38*f2*(1. - s2))*(.62 + .5*s3); strand = vec2(s1*f1 + s2*f2, 1.); }
          else if (lay == 249) diffuseColor.rgb = vec3(.55,.60,.66)*(.35 + .9*grainy(floor(vRest.xy*900.) + floor(vRn.xy*3.))); }
        float sky = (gl_FrontFacing ? vSky : vSky*.3)*.68 + .32; diffuseColor.rgb *= mix(.62, 1., sky);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.95 - GLO[vWhat.x]*(lay == 255 && vWhat.x != 6 ? 1. - dyed*.5 : 1.)*.9, .08, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (lay == 251) normal = normalize(normal + (disc.x*vec3(1.,0.,0.) + disc.y*vec3(0.,1.,0.))*mix(.25, .75, disc.w)*disc.z); if (lay == 251) { /* some of them always catch a bit of sky, others with every step */ vec3 to = normalize(cameraPosition - vWp); float g = fract(disc.x*13.7 + dot(to, vec3(disc.x, .5*disc.y, disc.y))*7.); totalEmissiveRadiance += (diffuseColor.rgb*3.4 + .10)*smoothstep(.86, .98, g)*disc.z*disc.w*(.25 + .75*vSky); } if (lay == 249) normal = normalize(normal + (vec3(grainy(floor(vRest.xy*700.)), grainy(floor(vRest.zy*700. + 5.)), .5) - .5)*1.3);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lay == 251 ? .78*mix(.7, disc.z, disc.w) : lay == 249 ? .6 : 0.;')
      .replace('#include <aomap_fragment>', '{ reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= sky*sky; }');
  }; m.customProgramCacheKey = () => 'folk' + near; return m;
}
/** How they throw their shadow */
export function depth(bones) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.uBones = { value: bones }; s.vertexShader = cell + s.vertexShader.replace('#include <begin_vertex>', `${bent} ${place(stock.size)} vec3 transformed = vec3(dot(m0, q4), dot(m1, q4), dot(m2, q4));`); }; m.customProgramCacheKey = () => 'folkdepth'; return m;
}
