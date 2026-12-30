import * as THREE from 'three';
import { shared, patch, GLSL_BUMP } from '../../world/materials.js';

// What the houses of the town are made of. One material draws them all: each corner carries its color and `aK`, the kind of surface.
export const K = { paint: 0, shingle: 1, board: 2, roof: 3, brick: 4, pane: 5, shop: 6, stone: 7, plank: 8 };

/** Everything built. `uv` is in meters along the surface, for windows in panes. */
export function townMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  return patch(m, {
    key: 'town', uniforms: { uNoise: shared.uNoise },
    vertHead: 'attribute float aK; varying float vK; varying vec2 vM; varying vec3 vWp;', vert: { begin_vertex: 'vK = aK; vM = uv; vWp = (modelMatrix*vec4(position,1.)).xyz;' },
    vertReplace: { uv_pars_vertex: '#include <uv_pars_vertex>\n#ifndef USE_UV\nattribute vec2 uvTown;\n#endif' },
    fragHead: `varying float vK; varying vec2 vM; varying vec3 vWp; uniform sampler2D uNoise; ${GLSL_BUMP}
      float th(vec2 p){ p = fract(p*vec2(.1031,.1130)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
      // Rows of boards or shingles: x height of the surface, y shade of this piece, z shadow in the gaps
      vec3 rows(vec2 p, float rh, float w, float wild, float fade){
        float q0 = p.y/rh, x0 = p.x/w + th(vec2(floor(q0), 3.7))*7.; q0 += (th(vec2(floor(x0), floor(q0)+1.))-.5)*.16*wild; float r = floor(q0), fy = fract(q0), x = p.x/w + th(vec2(r, 3.7))*7., c = floor(x), fx = fract(x);
        float id = th(vec2(c, r)), joint = w > 50. ? 0. : smoothstep(.06, .0, min(fx, 1.-fx));
        float a = clamp(fwidth(p.y)/rh, .02, .5), under = smoothstep(.12+a, .02, fy)*.8 + smoothstep(1.-a, 1., fy)*.8; return vec3(min(1.-fy, fy/max(.12, a*2.5))*.008*smoothstep(.45, .15, a) - joint*.004, mix(.5, id, fade), (under*.6 + joint*.4)*fade);
      }`,
    frag: {
      color_fragment: `
        float kd = floor(vK+.5), hgt = 0., gloss = 0.; vec2 px = fwidth(vM); float near_ = 1.-smoothstep(.03, .16, max(px.x, px.y));
        vec4 nA = texture2D(uNoise, vM*.21 + vWp.xz*.003), nB = texture2D(uNoise, vM*1.7);
        if (kd == 1.) { vec3 r = rows(vM, .125, .135, 1., near_); hgt = r.x; diffuseColor.rgb *= (.74 + r.y*.5)*(1.-r.z*.8); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.12,.98,.82), smoothstep(.45,.75,nA.r)*.6); diffuseColor.rgb *= .86 + nB.g*.28; }
        else if (kd == 2.) { vec3 r = rows(vM, .105, 90., 0., near_); hgt = r.x; diffuseColor.rgb *= (1.-r.z*.75)*(.95 + nA.r*.1); }
        else if (kd == 3.) { vec3 r = rows(vM, .14, .3, .4, near_); hgt = r.x*.6; diffuseColor.rgb *= (.78 + r.y*.42)*(1.-r.z*.7)*(.8 + nB.g*.4)*(.88 + nA.r*.24); }
        else if (kd == 4.) { vec3 r = rows(vM, .075, .21, 0., near_); float j = max(smoothstep(.14,.04,fract(vM.y/.075)), 0.)*near_; hgt = -j*.004; diffuseColor.rgb = mix(diffuseColor.rgb*(.75+r.y*.5), vec3(.42,.39,.35), j*.8); }
        else if (kd == 5. || kd == 6.) {
          vec2 e = min(fract(vM), 1.-fract(vM)), a = fwidth(vM); float bar = kd == 5. ? .042 : .014; vec2 b = smoothstep(vec2(bar)+a, vec2(bar)-a*.2, e); float wood = max(b.x, b.y);
          float id = th(floor(vWp.xz*.5) + floor(vWp.y*.4)); vec3 room = mix(vec3(.018,.022,.026), vec3(.085,.070,.050), id*id) * (.7 + .6*nA.r); if (kd == 6.) room = mix(room*1.6, vec3(.16,.12,.08), .5*smoothstep(.2,.8,nB.r));
          float curtain = kd == 5. ? step(.55, id)*smoothstep(.55, .5, fract(vM.y*.25+.13)) : 0.; room = mix(room, vec3(.34,.33,.30), curtain*.7);
          diffuseColor.rgb = mix(room, diffuseColor.rgb, wood); gloss = 1.-wood; hgt = wood*.012; }
        else if (kd == 7.) { vec3 r = rows(vM, .62, 1.3, 0., near_); diffuseColor.rgb *= (.86+r.y*.26)*(.8+nB.g*.4)*(1.-r.z*.35); hgt = nB.g*.006; }
        else if (kd == 8.) { vec3 r = rows(vM.yx, .15, 3.4, 0., near_); diffuseColor.rgb *= (.7+r.y*.55)*(1.-r.z*.8)*(.8+nB.g*.4); hgt = r.x; }
        else diffuseColor.rgb *= .95 + nA.r*.1;`,
      roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor, .06, gloss);',
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hgt*near_);',
    },
  });
}

/** The ground: road, brick, sand and grass, from the picture of the ways (red road, green brick, blue other paving). */
export function groundMaterial(ways, rect) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'townGround', uniforms: { uNoise: shared.uNoise, uWays: { value: ways }, uRect: { value: new THREE.Vector4(...rect) } },
    vertHead: 'varying vec3 vWp;', vert: { begin_vertex: 'vWp = position;' },
    fragHead: `varying vec3 vWp; uniform sampler2D uNoise; uniform sampler2D uWays; uniform vec4 uRect; ${GLSL_BUMP}`,
    frag: {
      color_fragment: `
        vec2 g = vWp.xz; vec3 w = texture2D(uWays, (g-uRect.xy)/uRect.zw).rgb; vec4 a = texture2D(uNoise, g*.043), b = texture2D(uNoise, g*.61), c = texture2D(uNoise, g*2.9); float px = max(fwidth(g.x), fwidth(g.y)), nr = 1.-smoothstep(.02,.12,px);
        vec3 grass = mix(vec3(.085,.125,.035), vec3(.17,.165,.07), smoothstep(.35,.7,a.r))*(.6+b.g*.8), sand = vec3(.52,.435,.31)*(.82+b.r*.2+c.g*.16), dirt = vec3(.30,.255,.19)*(.7+b.g*.6);
        float beach = smoothstep(2.6, 1.7, vWp.y + (a.g-.5)*.8); vec3 col = mix(mix(grass, dirt, smoothstep(.56,.74,a.g+b.r*.18)*.7), sand, beach); col *= mix(1., .55, smoothstep(.75,.3,vWp.y)*beach);
        float road = smoothstep(.42,.58,w.r), brick = smoothstep(.3,.5,w.g)*(1.-road), pave = smoothstep(.4,.6,w.b)*(1.-road)*(1.-brick);
        vec3 tar = vec3(.125,.125,.13)*(.75+b.g*.35+c.r*.25); tar *= .88 + a.r*.24; tar = mix(tar, vec3(.17,.165,.155)*(.8+c.r*.3), .45);
        vec2 q = vec2(g.x*.77+g.y*.64, -g.x*.64+g.y*.77)/vec2(.21,.105); q.x += .5*step(1., mod(q.y,2.)); vec2 f = fract(q), e = min(f,1.-f)*vec2(2.,1.); float id = fract(sin(dot(floor(q),vec2(12.99,78.23)))*43758.5), j = smoothstep(.12,.04,min(e.x,e.y))*nr;
        vec3 br = mix(vec3(.30,.115,.075), vec3(.38,.18,.12), mix(.5,id,nr))*(.75+b.g*.45); br = mix(br, vec3(.20,.17,.14), j*.8);
        col = mix(col, vec3(.21,.20,.19)*(.75+b.g*.3+c.g*.25), pave); col = mix(col, br, brick); col = mix(col, tar, road); float kerb = smoothstep(.12,0.,abs(w.r-.5)-.06)*smoothstep(.2,.5,w.g+w.r*.5); col = mix(col, vec3(.40,.385,.36), kerb*.55);
        diffuseColor.rgb = col; float hgt = (c.g*.006+b.g*.012)*(1.-brick) - j*brick*.004; `,
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hgt*nr);',
    },
  });
}
