import * as THREE from 'three';
import { shared, patch, GLSL_BUMP } from '../../world/materials.js';

// What the houses of the town are made of. One material draws them all: each corner carries its color and `aK`, the kind of surface.
// Shops one looks into (`inside`): their color says how high the sill is (red * 4, 0 = a door: nothing stands behind it) and the ceiling (green * 8).
export const K = { paint: 0, shingle: 1, board: 2, roof: 3, brick: 4, pane: 5, goods: 6, stone: 7, plank: 8, gallery: 9, cafe: 10, clothes: 11, leaf: 12, cloth: 13, glow: 14, books: 15, slat: 16, pole: 17 };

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
      }
      vec3 hue(float h, float sat, float v){ return v*mix(vec3(1.), clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1., 0., 1.), sat); }
      // What cloth, tins and boxes are dyed in: cream, white, navy, brick, sage, khaki, charcoal, sky, mustard, coral, sea green, brown
      const vec3 DYE[12] = vec3[12](vec3(.70,.60,.44), vec3(.74,.72,.67), vec3(.035,.055,.13), vec3(.34,.055,.045), vec3(.20,.26,.15), vec3(.40,.31,.19), vec3(.06,.06,.065), vec3(.22,.38,.50), vec3(.55,.34,.07), vec3(.58,.21,.14), vec3(.07,.24,.24), vec3(.17,.09,.05));
      vec3 dye(float a, float b){ return DYE[int(min(11., a*12.))]*(.7+.6*b); }
      // The room behind a shop window: P on the glass (x along the wall, y above the floor), d into the room
      vec3 inside(vec3 P, vec3 d, float kd, float sill, float high, float px){
        float deep = kd == 9. ? 4.4 : 2.7, z = max(d.z, .05), tb = deep/z, tf = d.y < -1e-3 ? P.y/-d.y : 1e5, tc = d.y > 1e-3 ? (high-P.y)/d.y : 1e5, t = min(tb, min(tf, tc)); vec3 q = P + d*t, c; float wide = max(px*t*2., .001);
        float shelf = 1.-smoothstep(.05, .22, wide);
        if (t == tb) {
          if (kd == 9.) { c = vec3(.80,.78,.74); vec2 k = vec2(q.x/1.25, (q.y-.95)/1.15); vec2 f = fract(k), id = floor(k); if (id.y == 0.) { float a = th(id+3.1), w = .30+.12*th(id+9.), h = .26+.12*a; vec2 e = abs(f-.5); if (e.x < w && e.y < h) { float y = (f.y-.5)/h*.5+.5, l = .35+.25*th(id+5.); c = y > l ? mix(hue(.55+a*.1,.35,.75), hue(.08+a*.06,.35,.95), smoothstep(l+.5,l,y)) : mix(hue(.5+a*.16,.55,.30), hue(.12,.35,.7), step(.5,th(id+7.))*smoothstep(l,.0,y)); c *= .8+.4*th(floor(q.xy*22.)); if (e.x > w-.02 || e.y > h-.02) c = vec3(.12,.09,.06); } } }
          else if (kd == 10.) { float part = floor(q.x/2.6), u = fract(q.x/2.6)-.5; vec3 wood = mix(vec3(.23,.14,.085), vec3(.32,.21,.13), th(vec2(floor(q.x/.16), 2.)));
            if (th(vec2(part, 5.)) < .4) { c = wood; float b = fract(q.y/.45); if (q.y > 1.1 && q.y < 2.3 && abs(u) < .42) { vec2 k = vec2(floor(q.x/.085), floor(q.y/.45)); float fx = abs(fract(q.x/.085)-.5); c = vec3(.15,.09,.055); if (fx < (b > .42 ? .12 : .34) && b > .06 && b < .52+.2*th(k)) c = mix(c, mix(vec3(.05,.11,.05), vec3(.30,.14,.03), th(k+2.))*(.7+.8*th(k+4.)), shelf); if (b < .06) c = vec3(.4,.28,.17); } }
            else { c = q.y < 1.05 ? wood*1.15 : vec3(.66,.59,.46); if (q.y > 1.02 && q.y < 1.08) c = vec3(.30,.19,.11); vec2 e = abs(vec2(u*2.6, q.y-1.72)), w = vec2(.28+.2*th(vec2(part,6.)), .26); if (e.x < w.x && e.y < w.y) c = max(e.x-w.x, e.y-w.y) > -.03 ? vec3(.10,.07,.05) : mix(vec3(.16,.27,.33), vec3(.55,.55,.50), smoothstep(1.62,1.85,q.y+.1*th(vec2(floor(q.x/.07),part)))); } }
          else if (kd == 11.) { float rowy = floor(q.y/1.25); vec2 k = vec2(floor(q.x/.13), rowy); float f = fract(q.y/1.25), len = .16+.12*th(vec2(floor(q.x/.9), rowy)); c = vec3(.62,.60,.56); if (f > len && f < .9) c = mix(vec3(.27,.24,.21), dye(th(vec2(floor(q.x/.39), rowy+2.)), th(k+5.))*(.75+.5*abs(fract(q.x/.13)-.5)*2.), shelf); if (f > .9 && f < .925) c = vec3(.25); }
          else { float r = kd == 15. ? .33 : .42, w = kd == 15. ? .045 : .15, y = q.y/r, fy = fract(y); vec2 k = vec2(floor(q.x/w), floor(y)); float hgt = .5+.42*th(k+1.3); c = vec3(.34,.27,.20); if (fy < .06) c = vec3(.60,.50,.38); else if (fy < hgt) { vec3 g = dye(th(vec2(floor(q.x/w/3.), k.y+4.)), th(k+3.)); float lab = step(.3,fract(q.x/w))*step(fract(q.x/w),.7)*step(hgt*.35,fy)*step(fy,hgt*.7); g = mix(g, vec3(.62,.57,.47), lab*.6*step(.4,th(k+6.))); c = mix(vec3(.28,.235,.18), g*(abs(fract(q.x/w)-.5) > .44 ? .45 : 1.), 1.-smoothstep(.3,1.2,wide/w)); } }
        } else if (t == tf) c = vec3(.27,.19,.12)*(.8+.4*th(vec2(floor(q.x/.14), 1.))); else { c = vec3(.62,.60,.55); vec2 k = abs(fract(vec2(q.x/1.7, q.z/1.3))-.5); c += vec3(2.6,2.2,1.6)*(1.-smoothstep(.05,.09, max(k.x*.5,k.y))); }
        c *= (kd == 10. ? .42 : .75)*(1.1-.2*q.z/deep);
        // What stands in the window itself
        float s = .34/z; vec3 w = P + d*s; if (sill > .02 && s < t && kd != 9.) { float W = kd == 11. ? .74 : kd == 15. ? .24 : kd == 10. ? 1.6 : .33, id = floor(w.x/W), a = th(vec2(id, kd)), fx = abs(fract(w.x/W)-.5), base = sill+.05, top;
          if (kd == 11.) { float y = w.y-base-.12, X = fx*W, half_ = y < .40 ? .155+.02*smoothstep(.2,.0,y) : y < .62 ? .165+(.62-y)*.42 : .16-(y-.62)*1.1; if (y > .0 && y < .80) { if (y > .60 && X < .045) c = vec3(.52,.43,.34); else if (y < .69 && X < half_) c = dye(a, th(vec2(id,4.)))*(1.05-X*2.2)*(th(vec2(id,9.)) < .35 && fract(y*11.) < .4 ? .55 : 1.); } if (y > -.12 && y < .02 && X < .015) c = vec3(.1); }
          else if (kd == 10.) { float X = fx*W; vec2 l = vec2(X, w.y-min(high-.62, 2.08)); if (w.y > .70 && w.y < .74 && X < .40) c = vec3(.34,.22,.13); else if (w.y < .70 && X < .035) c = vec3(.05); else if (w.y >= .74 && w.y < .83 && abs(X-.17) < .035) c = vec3(.62,.60,.55); else if (abs(X-.62) < .15 && w.y > .44 && w.y < .92 && (w.y > .86 || abs(X-.62) > .125 || w.y < .47)) c = vec3(.10,.065,.04); if (l.x < .13 && l.y > 0. && length(l) < .13) c = vec3(.09,.10,.10); if (l.y <= 0. && length(l) < .055) c = vec3(2.6,1.9,1.05); if (l.y > .1 && l.x < .006) c = vec3(.03); }
          else { top = base + (kd == 15. ? .24 : .12+.3*a); if (w.y < top && fx < .38 - .25*step(.5,th(vec2(id,8.)))*smoothstep(base+.1, top, w.y)) c = dye(th(vec2(id,2.)), th(vec2(id,3.)))*(1.15-fx)*(kd == 15. && w.y > top-.06 ? 1.4 : 1.); } if (w.y < base && kd != 10.) c = vec3(.70,.66,.58)*.55; }
        return c; }`,
    frag: {
      color_fragment: `
        float kd = floor(vK+.5), hgt = 0., gloss = 0.; vec3 lit = vec3(0.); vec2 px = fwidth(vM); float near_ = 1.-smoothstep(.03, .16, max(px.x, px.y));
        vec4 nA = texture2D(uNoise, vM*.21 + vWp.xz*.003), nB = texture2D(uNoise, vM*1.7);
        if (kd == 1.) { vec3 r = rows(vM, .125, .135, 1., near_); hgt = r.x; diffuseColor.rgb *= (.74 + r.y*.5)*(1.-r.z*.8); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.12,.98,.82), smoothstep(.45,.75,nA.r)*.6); diffuseColor.rgb *= .86 + nB.g*.28; }
        else if (kd == 2.) { vec3 r = rows(vM, .105, 90., 0., near_); hgt = r.x; diffuseColor.rgb *= (1.-r.z*.75)*(.95 + nA.r*.1); }
        else if (kd == 3.) { vec3 r = rows(vM, .14, .3, .4, near_); hgt = r.x*.6; diffuseColor.rgb *= (.78 + r.y*.42)*(1.-r.z*.7)*(.8 + nB.g*.4)*(.88 + nA.r*.24); }
        else if (kd == 4.) { vec3 r = rows(vM, .075, .21, 0., near_); float j = max(smoothstep(.14,.04,fract(vM.y/.075)), 0.)*near_; hgt = -j*.0015; diffuseColor.rgb = mix(diffuseColor.rgb*(.75+r.y*.5), vec3(.32,.28,.24), j*.6); }
        else if (kd == 5.) {
          vec2 e = min(fract(vM), 1.-fract(vM)), a = fwidth(vM), b = smoothstep(vec2(.042)+a, vec2(.042)-a*.2, e); float wood = max(b.x, b.y);
          float id = th(floor(vWp.xz*.5) + floor(vWp.y*.4)); vec3 room = mix(vec3(.018,.022,.026), vec3(.085,.070,.050), id*id) * (.7 + .6*nA.r); float curtain = step(.55, id)*smoothstep(.55, .5, fract(vM.y*.25+.13)); room = mix(room, vec3(.34,.33,.30), curtain*.7);
          diffuseColor.rgb = mix(room, diffuseColor.rgb, wood); gloss = 1.-wood; hgt = wood*.012; }
        else if (kd == 6. || kd == 9. || kd == 10. || kd == 11. || kd == 15.) {
          vec3 N = normalize(cross(dFdx(vWp), dFdy(vWp))), V = normalize(vWp-cameraPosition); if (dot(N,V) > 0.) N = -N; vec3 T = normalize(vec3(N.z, 0., -N.x)); lit = inside(vec3(vM, 0.), vec3(dot(V,T), V.y, -dot(V,N)), kd, vColor.r*4., vColor.g*8., max(px.x, px.y))*vec3(.62,.58,.52); diffuseColor.rgb = vec3(.01); gloss = 1.; }
        else if (kd == 12.) { float f = th(floor(vM*26.)), h = th(floor(vM*9.)); diffuseColor.rgb *= mix(.75, .35+.9*f*h+.3*nB.g, near_)*(.8+nA.r*.4); hgt = f*.02; }
        else if (kd == 13.) diffuseColor.rgb *= .92+nB.g*.12;
        else if (kd == 14.) { lit = diffuseColor.rgb*2.2; }
        else if (kd == 16.) { vec3 r = rows(vM, .09, 90., 0., near_); diffuseColor.rgb *= (1.-r.z*.9)*(.8+nB.g*.35)*(.9+nA.r*.2); hgt = r.x; }
        else if (kd == 17.) { float g = texture2D(uNoise, vec2(vM.x*1.9, vM.y*.045)).g, crack = smoothstep(.60,.70, texture2D(uNoise, vec2(vM.x*4.3+.3, vM.y*.09)).r); diffuseColor.rgb *= (.62+g*.62)*(1.-crack*.45*near_); hgt = -crack*.006; }
        else if (kd == 7.) { vec3 r = rows(vM, .62, 1.3, 0., near_); diffuseColor.rgb *= (.86+r.y*.26)*(.8+nB.g*.4)*(1.-r.z*.35); hgt = nB.g*.006; }
        else if (kd == 8.) { vec3 r = rows(vM.yx, .15, 3.4, 0., near_); diffuseColor.rgb *= (.7+r.y*.55)*(1.-r.z*.8)*(.8+nB.g*.4); hgt = r.x; }
        else diffuseColor.rgb *= .95 + nA.r*.1;
        if (kd < 3.) { float l_ = dot(diffuseColor.rgb, vec3(.3,.6,.1)); diffuseColor.rgb *= 1.-.2*smoothstep(.55,.9,l_); } /* white paint is never quite white */`,
      roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor, .06, gloss);', emissivemap_fragment: 'totalEmissiveRadiance += lit;',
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
        vec3 tar = vec3(.135,.129,.120)*(.75+b.g*.35+c.r*.25); tar *= .88 + a.r*.24; tar = mix(tar, vec3(.18,.170,.152)*(.8+c.r*.3), .45);
        vec2 q = vec2(g.x*.77+g.y*.64, -g.x*.64+g.y*.77)/vec2(.21,.105); q.x += .5*step(1., mod(q.y,2.)); vec2 f = fract(q), e = min(f,1.-f)*vec2(2.,1.); float id = fract(sin(dot(floor(q),vec2(12.99,78.23)))*43758.5), j = smoothstep(.12,.04,min(e.x,e.y))*nr;
        vec3 br = mix(vec3(.30,.115,.075), vec3(.38,.18,.12), mix(.5,id,nr))*(.75+b.g*.45); br = mix(br, vec3(.20,.17,.14), j*.8);
        col = mix(col, vec3(.21,.20,.19)*(.75+b.g*.3+c.g*.25), pave); col = mix(col, br, brick); col = mix(col, tar, road); float kerb = smoothstep(.12,0.,abs(w.r-.5)-.06)*smoothstep(.2,.5,w.g+w.r*.5); col = mix(col, vec3(.40,.385,.36), kerb*.55);
        diffuseColor.rgb = col; float hgt = (c.g*.006+b.g*.012)*(1.-brick) - j*brick*.004; `,
      normal_fragment_maps: 'normal = bumpN(-vViewPosition, normal, hgt*nr);',
    },
  });
}
