import * as THREE from 'three';
import { shared, patch, GLSL_BUMP } from '../../world/materials.js';
import { GLSL_SCANS, L, SCAN } from './scan.js';

// What the houses of the town are made of. One material draws them all: each corner carries its color and `aK`, the kind of surface.
// Shops one looks into (`inside`): their color says how high the sill is (red * 4, 0 = a door: nothing stands behind it) and the ceiling (green * 8).
export const K = { paint: 0, shingle: 1, board: 2, roof: 3, brick: 4, pane: 5, goods: 6, stone: 7, plank: 8, gallery: 9, cafe: 10, clothes: 11, leaf: 12, cloth: 13, glow: 14, books: 15, slat: 16, pole: 17, tile: 18, ceil: 19, shade: 20, steel: 21, road: 22, mark: 23 };

/** Everything built. `uv` is in meters along the surface, for windows in panes. */
export function townMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  return patch(m, {
    key: 'town', uniforms: { uNoise: shared.uNoise, uPc: SCAN.uPc, uPn: SCAN.uPn, uGh: SCAN.uGh, uGr: SCAN.uGr },
    vertHead: 'attribute float aK; varying float vK; varying vec2 vM; varying vec3 vWp;', vert: { begin_vertex: 'vK = aK; vM = uv; vWp = (modelMatrix*vec4(position,1.)).xyz;' },
    vertReplace: { uv_pars_vertex: '#include <uv_pars_vertex>\n#ifndef USE_UV\nattribute vec2 uvTown;\n#endif' },
    fragHead: `varying float vK; varying vec2 vM; varying vec3 vWp; uniform sampler2D uNoise; ${GLSL_BUMP} ${GLSL_SCANS()}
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
        vec2 dx = dFdx(vM), dy = dFdy(vM), sl = vec2(0.); float up_ = vWp.y - groundAt(vWp.xz), low = smoothstep(.9, .0, up_ + (nA.g-.5)*.9), drip = texture2D(uNoise, vec2(vM.x*.55, vM.y*.035)).g*.6 + texture2D(uNoise, vec2(vM.x*2.3, vM.y*.11)).r*.4; float shine = 0.; vec3 base = diffuseColor.rgb;
        if (kd == 1.) { /* cedar shingles, each row another one out of the picture */ float y = vM.y/.125, row = floor(y), fy = fract(y), a = clamp(fwidth(y), .02, 1.); vec2 q = vec2(vM.x*1.02 + th(vec2(row,1.))*7., (fy + floor(th(vec2(row,9.))*8.))/8.); Scan s = scanG(q, ${L.shingle}, dx*1.02, dy*1.02);
          diffuseColor.rgb = base*1.12*mix(vec3(1.), s.c, .92)*(.88 + th(vec2(row, floor(vM.x*.5)))*.16)*(.80 + nA.r*.40); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.16,.96,.76), smoothstep(.45,.75,nA.r)*.55); diffuseColor.rgb *= 1.-smoothstep(1.-.10-a, 1., fy)*.5*smoothstep(1.2,.3,a); diffuseColor.rgb *= 1.-smoothstep(.50,.72,drip)*.32; sl = s.n*1.25 + vec2(0., -.10)*smoothstep(1.,.3,a); }
        else if (kd == 2.) { /* painted clapboards */ float y = vM.y/.105, row = floor(y), fy = fract(y), a = clamp(fwidth(y), .02, 1.), sharp = smoothstep(.60,.20,a); vec2 k = vec2(.52, 1.), q = vec2(vM.x*k.x + th(vec2(row,1.))*7., (fy + floor(th(vec2(row,9.))*8.))/8.); Scan s = scanG(q, ${L.board}, dx*vec2(k.x, 1.19), dy*vec2(k.x, 1.19)), p = scanX(vM*vec2(.62,.95), ${L.peel}, nA.r);
          float wear = smoothstep(.60,.80, nA.g*.45 + drip*.35 + low*.34 + nB.r*.12), off = smoothstep(1.02-wear*.75, 1.12-wear*.75, p.h + .06*smoothstep(.75,1.,fy)); vec3 col = base*mix(1., lum(s.c), .30)*(.965 + th(vec2(row, floor(vM.x*.27 + th(vec2(row,4.))*5.)))*.06);
          diffuseColor.rgb = mix(col, vec3(.235,.205,.17)*p.c, off*.85); float under = smoothstep(1.-.09-a*1.1, 1.-.02, fy); diffuseColor.rgb *= 1.-under*.62*sharp; sl = s.n*.55 + vec2(0.,-.13)*sharp + p.n*off*.6; shine = .25*(1.-off); }
        else if (kd == 3.) { /* asphalt shingles */ vec2 k = vec2(1./4.05, 1./3.64); float row = floor(vM.y/.14); vec2 q = vM*k + vec2(th(vec2(row,2.)), 0.); Scan s = scanG(q, ${L.roof}, dx*k, dy*k); diffuseColor.rgb = base*mix(vec3(1.), s.c, .9)*(.72 + nA.r*.5)*(.86 + nB.g*.28)*(1.-smoothstep(.52,.75,drip)*.25); sl = s.n*1.1; }
        else if (kd == 4.) { Scan s = scan(vM/1.5, ${L.brick}); diffuseColor.rgb = base*mix(vec3(1.), s.c, .95)*(.78 + nA.r*.44)*(1.-low*.25); sl = s.n*1.1; }
        else if (kd == 5.) {
          vec2 e = min(fract(vM), 1.-fract(vM)), a = fwidth(vM), b = smoothstep(vec2(.042)+a, vec2(.042)-a*.2, e); float wood = max(b.x, b.y);
          float id = th(floor(vWp.xz*.5) + floor(vWp.y*.4)); vec3 room = mix(vec3(.018,.022,.026), vec3(.085,.070,.050), id*id) * (.7 + .6*nA.r); float curtain = step(.55, id)*smoothstep(.55, .5, fract(vM.y*.25+.13)); room = mix(room, vec3(.34,.33,.30), curtain*.7);
          diffuseColor.rgb = mix(room, diffuseColor.rgb, wood); gloss = 1.-wood; hgt = wood*.012; }
        else if (kd == 6. || kd == 9. || kd == 10. || kd == 11. || kd == 15.) {
          vec3 N = normalize(cross(dFdx(vWp), dFdy(vWp))), V = normalize(vWp-cameraPosition); if (dot(N,V) > 0.) N = -N; vec3 T = normalize(vec3(N.z, 0., -N.x)); lit = inside(vec3(vM, 0.), vec3(dot(V,T), V.y, -dot(V,N)), kd, vColor.r*4., vColor.g*8., max(px.x, px.y))*vec3(.62,.58,.52); diffuseColor.rgb = vec3(.01); gloss = 1.; }
        else if (kd == 12.) { float f = th(floor(vM*26.)), h = th(floor(vM*9.)); diffuseColor.rgb *= mix(.75, .35+.9*f*h+.3*nB.g, near_)*(.8+nA.r*.4); hgt = f*.02; }
        else if (kd == 13.) diffuseColor.rgb *= .92+nB.g*.12;
        else if (kd == 14.) { lit = diffuseColor.rgb*2.2; }
        else if (kd == 16. || kd == 17.) { /* bare or painted posts, slats and poles */ vec2 q = kd == 16. ? vM.yx*vec2(1.,.5) : vM*vec2(1.6,.42), gx = kd == 16. ? dx.yx*vec2(1.,.5) : dx*vec2(1.6,.42), gy = kd == 16. ? dy.yx*vec2(1.,.5) : dy*vec2(1.6,.42); Scan s = scanG(q, ${L.plank}, gx, gy); diffuseColor.rgb = base*mix(vec3(lum(s.c)), s.c, .5)*(.8+nA.r*.4); if (kd == 16.) { float f = fract(vM.y/.09), a = clamp(fwidth(vM.y/.09), .02, 1.); diffuseColor.rgb *= 1.-smoothstep(.88-a, 1., f)*.6*smoothstep(1.,.3,a); } sl = kd == 16. ? s.n.yx : s.n; }
        else if (kd == 7.) { /* granite: rough blocks in a wall, slabs underfoot */ vec3 fN = normalize(cross(dFdx(vWp), dFdy(vWp))); if (abs(fN.y) > .7) { Scan s = scanX(vWp.xz/1.7, ${L.concrete}, nA.r); vec2 e = min(fract(vM/vec2(1.3,.62)), 1.-fract(vM/vec2(1.3,.62)))*vec2(1.3,.62); float g = smoothstep(.012, .004, min(e.x, e.y))*near_; diffuseColor.rgb = base*mix(vec3(1.), s.c, .9)*(.72+nA.r*.4+nB.g*.18)*(.9 + th(floor(vM/vec2(1.3,.62)))*.2)*(1.-g*.55); sl = s.n*.8; }
          else { Scan s = scan(vM/2.5, ${L.stone}); diffuseColor.rgb = base*mix(vec3(lum(s.c)), s.c, .6)*(.74+nA.r*.5)*(1.-smoothstep(.5,.75,drip)*.3)*(1.-low*.2); sl = s.n*1.2; } }
        else if (kd == 8.) { /* decks and steps of boards */ vec2 k = vec2(.95, .47); float b = floor(vM.x/.15); vec2 q = vec2(vM.x*k.x, vM.y*k.y + th(vec2(b,3.))*5.); Scan s = scanG(q, ${L.plank}, dx*k, dy*k); diffuseColor.rgb = base*s.c*(.82 + th(vec2(b, floor(vM.y/3.4 + th(vec2(b,5.)))))*.36)*(.8+nA.r*.4); sl = s.n*1.1; }
        else if (kd == 18.) { /* a floor of vinyl tiles, tan ones between light ones */ vec2 q = vM/.305, c = floor(q), e = min(fract(q), 1.-fract(q)); float chk = mod(c.x+c.y, 2.); diffuseColor.rgb = (chk > .5 ? vec3(.40,.29,.185) : mix(vec3(.62,.54,.41), vec3(.74,.71,.64), step(.5, th(c+3.))))*(.86+.18*th(c+7.))*(.86+.20*nB.g)*(.90+.16*nA.r); diffuseColor.rgb *= 1.-smoothstep(.022, .006, min(e.x,e.y))*.45*near_; shine = .52; }
        else if (kd == 19.) { /* hung ceiling */ vec2 q = vM/vec2(.61,1.22), e = min(fract(q), 1.-fract(q))*vec2(.61,1.22); float bar = smoothstep(.016, .012, min(e.x,e.y)), pit = smoothstep(.62,.75, texture2D(uNoise, vM*5.3).r)*near_; diffuseColor.rgb = base*(1.-pit*.22)*(.95+.07*th(floor(q)))*(1.-bar*.12); }
        else if (kd == 20.) { /* a lampshade of colored glass: fruit and leaves in lead, lit from inside */ vec2 q = vM/vec2(.052,.050), c = floor(q); q.x += .5*mod(c.y,2.); c = floor(q); vec2 e = min(fract(q), 1.-fract(q)); float a = th(c), band = smoothstep(.16,.13, vM.y); vec3 g = mix(vec3(.95,.72,.34), vec3(1.,.86,.55), a); vec3 fr = a < .25 ? vec3(.75,.06,.03) : a < .45 ? vec3(.95,.42,.05) : a < .8 ? vec3(.12,.42,.10) : vec3(.85,.66,.12); g = mix(g, fr, band); lit = g*(1.-.92*smoothstep(.13,.05,min(e.x,e.y)))*(gl_FrontFacing ? 1.15 : 1.5); diffuseColor.rgb = g*.15; shine = .5; }
        else if (kd == 21.) { diffuseColor.rgb *= .92+.10*texture2D(uNoise, vM*vec2(.5,14.)).g; shine = .52; }
        else if (kd == 22. || kd == 23.) { /* asphalt out on the pier, and paint on it that the tires wear off */ Scan s = scanX(vWp.xz/2.7, ${L.asphalt}, nA.r), f = scan(vWp.zx/.83, ${L.asphalt}); vec3 t = vec3(.200,.192,.176)*mix(vec3(1.), s.c, .9)*mix(1., lum(f.c), .35)*(.80+nA.r*.32+nB.g*.10); vec2 cr = vec2(texture2D(uNoise, vWp.xz*.09).g, texture2D(uNoise, vWp.xz*.31+.4).r); t *= 1.-.34*smoothstep(.010,.003,abs(cr.x-.5+(cr.y-.5)*.12))*near_*smoothstep(.48,.62,nA.b); t = mix(t, vec3(.30,.275,.225), smoothstep(.55,.8,nB.r*.4+nA.g*.6)*.35); if (kd == 22.) { float wh = abs(abs(vM.y)-1.75); t *= 1.-.13*smoothstep(1.1,.2,wh)*step(abs(vM.y),3.9); t *= mix(1., .80, step(.93, th(floor(vec2(vM.x/7.3, vM.y/3.7)+3.)))); diffuseColor.rgb = t; } else { float worn = smoothstep(.34,.62, nB.r*.45 + nA.g*.30 + texture2D(uNoise, vWp.xz*5.1).g*.30); diffuseColor.rgb = mix(base*(.80+nB.g*.25), t, clamp(worn*.75,0.,1.)); } sl = s.n*.8 + f.n*.3; }
        else { diffuseColor.rgb *= (.93 + nA.r*.14)*(1.-smoothstep(.56,.78,drip)*.16); }
        if (kd < 3. || kd == 13.) { diffuseColor.rgb *= 1.-low*vec3(.20,.24,.30)*smoothstep(-.2,.25,up_+.3); }
        if (kd < 3.) { float l_ = dot(diffuseColor.rgb, vec3(.3,.6,.1)); diffuseColor.rgb *= 1.-.26*smoothstep(.42,.85,l_); } /* white paint is never quite white */`,
      roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor - shine, .05, gloss);', emissivemap_fragment: 'totalEmissiveRadiance += lit;',
      normal_fragment_maps: 'if (hgt != 0.) normal = bumpN(-vViewPosition, normal, hgt*near_); if (dot(sl, sl) > 0.) normal = bent(-vViewPosition, normal, vM, sl);',
    },
  });
}

/** The ground: road, brick, sand and grass, from the picture of the ways: how far it is to the edge of the road (red), the brick (green) and other paving (blue). */
export function groundMaterial(ways, rect) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'townGround', uniforms: { uNoise: shared.uNoise, uWays: { value: ways }, uRect: { value: new THREE.Vector4(...rect) }, uPc: SCAN.uPc, uPn: SCAN.uPn, uGh: SCAN.uGh, uGr: SCAN.uGr },
    vertHead: 'varying vec3 vWp;', vert: { begin_vertex: 'vWp = position;' },
    fragHead: `varying vec3 vWp; uniform sampler2D uNoise; uniform sampler2D uWays; uniform vec4 uRect; ${GLSL_BUMP} ${GLSL_SCANS()}`,
    frag: {
      color_fragment: `
        if (roomAt(vWp - vec3(0.,.5,0.)).x >= 0.) discard; vec2 g = vWp.xz; vec3 w = texture2D(uWays, (g-uRect.xy)/uRect.zw).rgb; vec4 a = texture2D(uNoise, g*.043), b = texture2D(uNoise, g*.61), c = texture2D(uNoise, g*2.9), a2 = texture2D(uNoise, g*.011+.3); float px = max(fwidth(g.x), fwidth(g.y));
        const mat2 T = mat2(.77,-.64,.64,.77); vec2 gt = T*g; /* along the street */
        float shore = 0., e = max(px*1.2, .012), dR = (w.r-.5)*4., dB = (w.g-.5)*4., dP = (w.b-.5)*4.; /* how many meters inside the road, the brick, the other paving */
        float road = smoothstep(-e, e, dR), brick = smoothstep(-e, e, dB + (b.r-.5)*.05)*(1.-road), pave = smoothstep(-e, e, dP)*(1.-road)*(1.-brick), green; { vec2 q_ = g-vec2(216.,-20.); float sh_ = smoothstep(-3.,7., dot(q_, vec2(.92,.386)))*smoothstep(.5,-1.5, dot(q_, vec2(-.49,.87))-7.8); brick *= 1.-sh_; pave *= 1.-sh_; shore = sh_; } green = (1.-road)*(1.-brick)*(1.-pave); vec3 col = vec3(0.); vec2 sl = vec2(0.); float rough = 0.;
        if (green > .004) { float beach = smoothstep(1.9, 1.2, vWp.y - shore*2.2 + (a.g-.5)*.6), dry = smoothstep(.50,.74, a.r*.55 + a2.g*.45 + (b.r-.5)*.2); vec3 cc = vec3(0.); vec2 ss = vec2(0.);
          if (beach < .996) { Scan l = scanX(g/1.5, ${L.lawn}, a.b), s = scanX(g/2.6, ${L.soil}, a.g); vec3 turf = l.c*mix(vec3(.070,.098,.030), vec3(.115,.128,.050), a.r), soil = s.c*vec3(.205,.180,.110); float m = smoothstep(.35,.65, dry + (s.h-l.h)*.3); cc = mix(turf, soil, m*.85)*(.8+b.g*.4); ss = mix(l.n, s.n, m)*.9; }
          if (beach > .004) { Scan s = scanX(g/1.9, ${L.sand}, a.r); cc = mix(cc, s.c*vec3(.50,.415,.30)*(.85+a.g*.3)*mix(1., .55, smoothstep(.75,.3,vWp.y)), beach); ss = mix(ss, s.n, beach); } col += cc*green; sl += ss*green; }
        if (road > .004) { /* old asphalt: worn pale where the wheels go, patched, with tar in the seams */ Scan s = scanX(gt/2.7, ${L.asphalt}, a.r*.6+a2.b*.4), f = scan(gt.yx/.83, ${L.asphalt}); vec2 q = gt/vec2(5.3,3.1); vec2 id = floor(q); float hp = fract(sin(dot(id,vec2(41.3,17.7)))*4375.85); vec2 pe = min(fract(q), 1.-fract(q))*vec2(5.3,3.1); float patch_ = step(.86, hp)*smoothstep(.55,.6,min(pe.x,pe.y)+hp*.3), seam = patch_*(1.-smoothstep(.0,.05,abs(min(pe.x,pe.y)+hp*.3-.60)));
          vec3 t = vec3(.172,.167,.158)*mix(vec3(1.), s.c, .92)*mix(1., lum(f.c), .35)*(.80+a.r*.34+b.g*.10); t *= mix(1., .66, patch_); t = mix(t, vec3(.025), seam*.8); t = mix(t, vec3(.20,.185,.155), smoothstep(.45,.0,dR)*.4*(.5+b.r)); col += t*road; sl += (s.n*.8 + f.n*.35)*road; rough = -.08*patch_; }
        if (brick > .004) { Scan s = scan(gt/2.15, ${L.paver}); float m = lum(s.c); vec3 t = vec3(.235,.118,.082)*mix(vec3(m), s.c, .85)*(.74+a.r*.36+a2.g*.22+b.g*.10); t = mix(t, vec3(.17,.15,.125)*m, smoothstep(.50,.78,b.r*.4+a.b*.6)*.45); col += t*brick; sl += s.n*brick; }
        if (pave > .004) { Scan s = scanX(gt/1.9, ${L.concrete}, a.g); vec2 q = gt/1.5, pe = min(fract(q), 1.-fract(q))*1.5; float j = smoothstep(.008+px, .002, min(pe.x,pe.y))*smoothstep(.06,.02,px); col += vec3(.265,.255,.232)*mix(vec3(1.),s.c,.9)*(.78+b.g*.24+a.r*.22)*(.92+fract(sin(dot(floor(q),vec2(12.9,78.2)))*437.5)*.16)*(1.-j*.6)*pave; sl += s.n*.7*pave; }
        /* a granite curb between road and sidewalk, with sand and dirt in the gutter beside it */ float near = 1.-smoothstep(.05,.25,px), kd_ = -dR, hard = smoothstep(-.1,.1,max(dB,dP) + kd_*.2), curb = smoothstep(-e*.5,e*.5,kd_)*smoothstep(.15+e*.5,.15-e*.5,kd_)*hard; float cj = smoothstep(.985,.995, fract(gt.x/1.9))*near; col = mix(col, vec3(.20,.193,.18)*(.62+b.g*.4+c.g*.4)*(1.-cj*.6), curb); sl *= 1.-curb*.6; col *= 1.-hard*near*.55*(1.-smoothstep(.0,.035+px,abs(kd_+.012)));
        diffuseColor.rgb = col;`,
      roughnessmap_fragment: 'roughnessFactor = clamp(roughnessFactor + rough, .05, 1.);',
      normal_fragment_maps: 'normal = bent(-vViewPosition, normal, road+brick > .5 ? gt : g, sl);',
    },
  });
}
