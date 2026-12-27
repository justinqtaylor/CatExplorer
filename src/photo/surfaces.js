import { GLSL_BUMP } from '../world/materials.js';

// How the scans are laid on the island. The files in public/photo hold colour (even light taken out) and relief: slope in x and y, height in blue.

export const GLSL_SCAN = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uPc; uniform sampler2DArray uPn;
struct Scan { vec3 c; vec2 n; float h; };
Scan scan(vec2 uv, float l){ vec4 q = texture(uPn, vec3(uv, l)); return Scan(texture(uPc, vec3(uv, l)).rgb, (q.xy-.50196)*2., q.z); }
Scan scanG(vec2 uv, float l, vec2 gx, vec2 gy){ vec4 q = textureGrad(uPn, vec3(uv, l), gx, gy); return Scan(textureGrad(uPc, vec3(uv, l), gx, gy).rgb, (q.xy-.50196)*2., q.z); }
/** The same without the repeat: k (0 to 1, a slow noise) moves the picture about and fades from one place in it to the next. */
Scan scanX(vec2 uv, float l, float k){
  vec2 gx = dFdx(uv), gy = dFdy(uv); float i = k*9., f = fract(i); i = floor(i); vec2 a = uv + sin(vec2(3.,7.)*i)*3.1, b = uv + sin(vec2(3.,7.)*(i+1.))*3.1;
  vec4 na = textureGrad(uPn, vec3(a,l), gx, gy), nb = textureGrad(uPn, vec3(b,l), gx, gy); float m = smoothstep(.25, .75, f + (nb.z-na.z)*.35);
  vec4 q = mix(na, nb, m); return Scan(mix(textureGrad(uPc, vec3(a,l), gx, gy).rgb, textureGrad(uPc, vec3(b,l), gx, gy).rgb, m), (q.xy-.50196)*2., q.z);
}
/** Which way the surface of a rock leans, in the world: set by the rock below, laid over the normal at the end by leant(). Worked out from the slopes in the scan and not from one pixel to the next, or steep faces would fall apart into squares. */
vec3 rockS = vec3(0.);
vec3 leant(vec3 n, float k){ vec3 s = (viewMatrix*vec4(rockS, 0.)).xyz; return normalize(n + (s - n*dot(s, n))*k); }
vec3 lean3(vec3 p, vec3 w, float l){ vec2 a = texture(uPn, vec3(p.zy, l)).xy, b = texture(uPn, vec3(p.xz, l)).xy, c = texture(uPn, vec3(p.xy, l)).xy; return (vec3(0., a.y, a.x)*w.x + vec3(b.x, 0., b.y)*w.y + vec3(c.x, c.y, 0.)*w.z - .50196*(vec3(0.,1.,1.)*w.x + vec3(1.,0.,1.)*w.y + vec3(1.,1.,0.)*w.z))*2.; }
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
/** Bends a normal by a slope measured along the texture. */
vec3 bent(vec3 eye, vec3 N, vec2 uv, vec2 d){
  vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, N), b = cross(N, q0); vec3 T = a*s0.x + b*s1.x, B = a*s0.y + b*s1.y; float m = max(dot(T,T), dot(B,B)); float k = m == 0. ? 0. : inversesqrt(m); return normalize(T*(d.x*k) + B*(d.y*k) + N);
}`;

const v3 = (m) => `vec3(${m.map((v) => v.toFixed(4)).join(',')})`;

/** The sand, in place of the painted one. Leaves behind the same names: dry, slope, relief, up. */
export const groundGlsl = (M) => /* glsl */`
  float up = smoothstep(.75,1.3,y); float broad = n1.g*.55 + n2.r*.45; vec2 pr = mat2(.86,.51,-.51,.86)*p;
  Scan g0 = scanX(p/1.9, 0., n1.r), g1 = scanX(pr/8.5, 1., n1.b*.7 + n2.b*.3); float fineK = smoothstep(9.,1.5,dist); vec3 r0 = g0.c/${v3(M[0])}, r1 = g1.c/${v3(M[1])};
  // White sand ground from shell and coral. The scan gives grains, dents and small shadows, not the colour
  vec3 dry = mix(vec3(.700,.640,.548), vec3(.775,.725,.645), broad); dry *= mix(vec3(1.), mix(vec3(lum(r0)), r0, .6), .95); slope = -g0.n*(.55 + .35*nearK);
  if (fineK > 0.) { Scan gf = scan(pr/.52, 0.); dry *= mix(vec3(1.), gf.c/${v3(M[0])}, .55*fineK); slope -= gf.n*.40*fineK; }
  // Trodden by people and animals, where the waves do not come
  float inl = smoothstep(-3.,3.,inland), trod = up*(.35 + .65*smoothstep(.42,.62,n1.a*.5+n2.g*.5))*(1.-bare*.35); dry *= mix(1., lum(r1), .62*trod); slope -= g1.n*(1.15*trod*smoothstep(45.,18.,dist));
  // Ripples where the wind has been at work
  float dune = smoothstep(1.9,2.5,y)*smoothstep(26.,16.,inland)*smoothstep(.44,.60,n1.g*.6+n2.a*.4)*(1.-bare); if (dune > .01) { Scan g2 = scanX(mat2(.42,.91,-.91,.42)*p/3.6, 2., n1.r); slope -= g2.n*(1.5*dune*smoothstep(30.,8.,dist)); dry *= mix(1., lum(g2.c/${v3(M[2])}), dune); }
  // Shell grit left by high tides, and along the foot of the dunes
  float grit = smoothstep(.46,.66, n2.b*.45 + n3.g*.25 + n1.a*.3 - abs(y-1.15)*.35 + .10*smoothstep(1.7,2.1,y)); if (grit > .01) { Scan g4 = scanX(p/2.3, 4., n2.r); float gk = grit*smoothstep(.35,.62,g4.h+grit*.35); dry = mix(dry, dry*g4.c/${v3(M[4])}*vec3(1.02,.98,.93), gk*.85); slope -= g4.n*(.8*gk*nearK); }
  // Behind the beach: trodden limestone dust with coral rubble in it
  float waste = max(smoothstep(9., 17., inland + (n1.r-.5)*9.), smoothstep(3.4,4.4,y)*.55)*(1.-bare)*(1.-sal);
  if (waste > .01) { Scan g3 = scanX(pr/2.7, 3., n1.b*.55 + n2.r*.45); float farK = smoothstep(7., 26., dist);
    if (farK > .01) { Scan gw = scanX(mat2(.31,.95,-.95,.31)*p/7.3, 3., n1.g*.6 + n2.b*.4); g3.c = mix(g3.c, (g3.c + gw.c*1.4)/2.4, farK); g3.n = mix(g3.n, (g3.n + gw.n*1.2)*.45, farK); g3.h = mix(g3.h, (g3.h + gw.h*1.4)/2.4, farK); } // two sizes on top of each other, or one would see the same stones in rows
    g3.c = mix(g3.c, vec3(lum(g3.c)*1.02, lum(g3.c), lum(g3.c)*.86), .38); vec3 rub = pow(g3.c/${v3(M[3])}, vec3(.80,.85,.92))*mix(vec3(.500,.440,.355), vec3(.640,.580,.490), broad); rub = mix(rub, mix(vec3(.500,.440,.355), vec3(.640,.580,.490), broad), smoothstep(22.,85.,dist)*.8); // from far away the scan would show as a pattern
    float rk3 = smoothstep(.30,.70, waste + (g3.h-.5)*.7 + (n2.g-.5)*.7); vec3 dust = dry*vec3(.90,.87,.82); dry = mix(dry, mix(dust, rub, smoothstep(.36,.62,n2.b*.5+n1.g*.5 + (g3.h-.5)*.4)), rk3); slope = mix(slope, slope*.35 - g3.n*.95*smoothstep(40.,14.,dist), rk3); }
  // Roads and lanes: white sand pressed hard, two paler tracks where the wheels go
  float rd = roadOff(p), wheel = smoothstep(.40,.10, abs(abs(rd + (n1.r-.5)*.8) - .72)), road = smoothstep(.15,.6,bare + (n2.g-.5)*.4 + (n3.g-.5)*.2);
  if (road > .01) { vec3 lane = mix(vec3(.640,.590,.510), vec3(.750,.708,.635), n2.g*.45 + n1.g*.25 + wheel*.35)*mix(vec3(1.), r0, .95)*mix(1., lum(r1), .40); Scan g4 = scan(p/2.3, 4.); float st = smoothstep(.62,.80,g4.h)*(1.-wheel*.7); lane = mix(lane, g4.c*2.1, st*.55); dry = mix(dry, lane, road); slope = mix(slope, -g0.n*.50 - g1.n*.45 - g4.n*.35*(1.-wheel*.6), road); }`;

/** Coral limestone from a scan, seen from three sides. Leaves behind rc, its color around 1, and rh, its height. */
export const grainGlsl = (M) => /* glsl */`
    vec3 rg = cross(dFdx(vViewPosition), dFdy(vViewPosition))*mat3(viewMatrix), rf = min(max(abs(rg)*inversesqrt(clamp(dot(rg, rg), 1e-20, 1e20)), 0.), 1.); if (rf.x+rf.y+rf.z < .9) rf = abs(tn); // how the face really lies. On a small step that is not what the normal of its corners says
    vec3 rw = pow(mix(abs(tn), rf, smoothstep(.18, .42, abs(abs(tn.y) - rf.y))), vec3(5.)); rw /= rw.x+rw.y+rw.z; vec3 rp3 = vW/2.3; Scan ga = scan(rp3.zy, 5.), gb = scanX(rp3.xz, 5., texture2D(uNoise, vW.xz*.037).r), gc = scan(rp3.xy, 5.); vec3 rc = (ga.c*rw.x + gb.c*rw.y + gc.c*rw.z)/${v3(M[5])}; float rh = ga.h*rw.x + gb.h*rw.y + gc.h*rw.z; rockS = vec3(0., ga.n.y, ga.n.x)*rw.x + vec3(gb.n.x, 0., gb.n.y)*rw.y + vec3(gc.n.x, gc.n.y, 0.)*rw.z;`;
/** Old coral rock: gray where the sun has bleached and the salt has eaten it, warm where a face has broken off. Nothing is left of the relief of the painted rock. */
export const rockGlsl = (M) => /* glsl */`
  { ${grainGlsl(M)} vec4 rA = tri(vW*.045, rw), rB = tri(vW*.21, rw), rC = tri(vW*.9, rw); vec3 skin = mix(vec3(.385,.355,.305), vec3(.565,.525,.450), smoothstep(.32,.66, rB.g*.6 + rA.b*.4)); skin = mix(skin, vec3(.235,.222,.200), smoothstep(.50,.64, rA.r*.5 + rB.b*.5)*.60*smoothstep(.2,.8,tn.y)); skin = mix(skin, vec3(.520,.425,.300), smoothstep(.46,.66, rB.r)*.5*(1.-smoothstep(.3,.85,tn.y)));
    st = skin*mix(vec3(1.), mix(vec3(lum(rc)), rc, .45), .88)*(.68 + rh*.60)*(.88 + rC.g*.24); rockS = rockS*mix(.45, 1.15, smoothstep(40.,8.,dist)) + lean3(vW/8.7 + .37, rw, 5.)*1.25; rr = 0.; rockH = rh; }`;

const H = (M) => ({
  // Limewash over coral stone. k: below 0.1 only weather; above that the plaster has come off too
  lime: /* glsl */`
    vec2 m = vT*2.; vec4 A = tri(vP*.10, w), B = tri(vP*.47, w), C = tri(vP*2.1, w); float bad = clamp((k-.1)/.9, 0., 1.), t = k < .1 ? .92-k*1.9 : mix(.64,.30,bad);
    Scan p0 = scanX(m/2.6, 0., A.r), p1 = scanX(m/1.6, 1., B.r*.6+A.b*.4), s2 = scanX(m/1.25, 2., A.b), s3 = scanX(m/1.5, 3., B.b); float grime = clamp(k*9., 0., 1.);
    float bare = smoothstep(t, t+.035, A.g*.5 + B.r*.5 + (C.g-.5)*.10 + (s2.h-.5)*.10 + (p1.h-.5)*.05);
    vec3 st = mix(s2.c*2.05, s3.c*1.65, smoothstep(.42,.60,A.b*.6+B.g*.4)); st = mix(st, vec3(lum(st))*vec3(1.04,1.,.93), .55)*mix(vec3(1.), vColor.rgb*1.45, .55);
    // Paint that has chipped off the plaster in small places
    float chip = smoothstep(.30,.18,lum(p1.c))*smoothstep(.36,.56, B.g*.55+A.r*.45)*grime*clamp(k*7.,.25,.85); vec3 wash = vColor.rgb*(.93+.09*B.g)*mix(vec3(1.), p0.c/${v3(M[0])}, .55)*mix(vec3(1.), p1.c/vec3(.60,.595,.56), .16*grime); wash = mix(wash, vec3(.46,.42,.35)*(.7+p1.h*.6), chip);
    float run = tri(vP*vec3(.17,.022,.17), w).g*.40 + A.r*.30 + B.r*.30; wash *= mix(vec3(1.), vec3(.68,.64,.57), smoothstep(.47,.64,run)*grime*.55); wash *= mix(vec3(1.), vec3(.58,.55,.50), smoothstep(.50,.68,B.g*.5+A.g*.25+C.r*.25)*grime*.5);
    wash = mix(wash, vec3(.58,.49,.375)*(.7+B.g*.5), smoothstep(.85,.0,vP.y + B.g*.8 - .30)*(1.-w.y)*.6*step(.03,k));
    float edge = bare*(1.-bare)*4.; diffuseColor.rgb = mix(wash, st, bare)*(1.-edge*.35); puv = m; pn = mix(p0.n*.55 + p1.n*(.35+chip)*grime, mix(s2.n, s3.n, .4)*1.5, bare); relief = A.g*.006 + B.g*.004 - smoothstep(t-.05, t+.09, A.g*.5 + B.r*.5)*.018; sheen = mix(.88, .96, bare);`,
  wood: /* glsl */`
    vec4 B = tri(vP*.9, w), C = tri(vP*vec3(5.), w); float t = mix(.86,.30,k), bareW = k > .95 ? 1. : 0.;
    /* each board shows another part of the picture. A whole wall counts its boards from 198 on and has joints between them; single pieces lie 1.32 apart, see TownKit */ float wl = step(190., vT.x), bw = mix(1.32, .165, wl), bx = vT.x/bw, bi = floor(bx), be = min(fract(bx), 1.-fract(bx))*bw, bp = fwidth(vT.x)*.5+.0004, joint = wl*clamp((.0016+bp-be)/(2.*bp), 0., 1.)*min(1., .0016/bp);
    vec2 gu = vT + vec2(h1(vec2(bi, 3.)), h1(vec2(bi, 11.))*4.), gd = vec2(1., .5)/mix(.55, .95, wl); Scan g5 = scanG(gu*gd, 5., dFdx(vT)*gd, dFdy(vT)*gd), g4 = scanX(vec2(vT.x, vT.y)/1.5, 4., B.r); vec3 rg = g5.c/${v3(M[5])}, rp = g4.c/${v3(M[4])};
    /* paint comes off along the grain, and where it has begun it goes on */ float long1 = texture2D(uNoise, vec2(gu.x*2.3, gu.y*.36)).g, place = tri(vP*.27 + .4, w).g; float off = bareW > .5 ? 1. : smoothstep(t, t+.05, B.g*.32 + long1*.34 + g5.h*.26 + C.g*.10 + (place-.5)*.40); vec3 raw = (bareW > .5 ? vColor.rgb*.92 : vec3(.32,.295,.26))*mix(vec3(1.), rg, .95)*mix(vec3(1.), rp, .25); vec3 col = vColor.rgb*(.86+.16*B.r)*mix(vec3(1.), vec3(lum(rg)), .38);
    diffuseColor.rgb = mix(col, raw, off); float edge = off*(1.-off)*4.*(1.-bareW); diffuseColor.rgb *= (1.-edge*.3)*(1.-joint*.8)*(1. + (h1(vec2(bi, 23.))-.5)*mix(.05, .22, off)); puv = vT; pn = g5.n*mix(.35, .95, off) + g4.n*.25; relief = 0.; sheen = mix(.60,.93,off) + (C.r-.5)*.12;`,
  paint: /* glsl */`
    vec4 B = tri(vP*2.2, w), C = tri(vP*9., w); iron = step(1.5,k); sheen = k - 2.*iron + (B.g+C.r-1.)*.18; vec4 L = tri(vP*.6, w); diffuseColor.rgb = vColor.rgb*(1.+((B.r-.5)*.8+(C.g-.5)*.5+(L.g-.5)*.6)*.24); float wear = smoothstep(.66,.74,B.g*.6+C.g*.4)*.35*step(.3,k)*(1.-iron); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*.55+.05, wear); puv = vT; pn = vec2(0.); relief = (B.g*.5+C.g*.35)*.0007;`,
  tin: /* glsl */`
    float u = vT.x*2./.076, f = smoothstep(.55,.12,fwidth(u)), wv = sin(u*6.2832); vec2 sh = vec2(vT.x*2./.80, vT.y*2./1.9); sh.y += h1(vec2(floor(sh.x),2.))*.12; float id = h1(floor(sh)); vec2 e = fract(sh); float seam = smoothstep(.02,.0,e.y)*.8 + smoothstep(.02,.0,e.x)*.4;
    vec4 A = texture2D(uNoise, vT*.33), B = texture2D(uNoise, vT*vec2(3.1,.42)), C = texture2D(uNoise, vT*3.7); Scan r6 = scan(vT*2./vec2(1.9,2.6) + id*3.7, 6.); float rusty = smoothstep(1.15, 2.2, r6.c.r/max(r6.c.b,.01));
    float r = smoothstep(.56-k*.53, .80-k*.40, A.g*.34+B.g*.24+rusty*.34+C.g*.12+(id-.5)*.18+seam*.12+smoothstep(.16,.0,e.y)*.08); vec3 rust = mix(r6.c*vec3(1.35,1.2,1.05), vec3(.20,.075,.035)*(.6+C.g), .30); vec3 clean = vColor.rgb*(.86+.20*B.g+(id-.5)*.12)*(1.-.18*smoothstep(.45,.7,A.r));
    diffuseColor.rgb = mix(clean, rust, r*step(.001,k)); diffuseColor.rgb *= (1.-seam*.5)*(1.+wv*.10*f); puv = vT; pn = r6.n*.35*r; relief = wv*.0085*f; sheen = mix(.36, .93, r) + (C.g-.5)*.2; iron = (1.-r)*.35;`,
});
const more = (M) => ({
  // Painted boards in a room, and a floor of them: the same as in parts.js, with the grain of real wood
  boards: /* glsl */`
    vec2 m = vT*2.; float flo = step(1., k), wide = mix(.172, .205, flo), v = m.y/wide, row = floor(v), id = h1(vec2(row, 5.)), e = min(fract(v), 1.-fract(v))*wide, p = fwidth(m.y)*.5+.0005, u = m.x/3.4+id*5., q = min(fract(u), 1.-fract(u))*3.4, p2 = fwidth(m.x)*.5+.0005; id = mix(id, h1(vec2(row, floor(u)+9.)), flo);
    float gap = mix(.0016, .0026, flo), seam = clamp((gap+p-e)/(2.*p), 0., 1.)*min(1., gap/p); seam = max(seam, flo*clamp((.001+p2-q)/(2.*p2), 0., 1.)*min(1., .001/p2)); float near = smoothstep(.020, .004, p), fine = smoothstep(.005, .0012, p);
    vec4 A = tri(vP*.31, w), B = tri(vP*1.3, w), C = tri(vP*7., w); vec2 gx = dFdx(m), gy = dFdy(m), dx = vec2(gx.y, gx.x*.5)/.62, dy = vec2(gy.y, gy.x*.5)/.62; vec3 su = vec3((m.y+floor(id*31.)*.23)/.62, (m.x+id*9.)*.5/.62, 5.); vec4 gn = textureGrad(uPn, su, dx, dy); vec3 rg = textureGrad(uPc, su, dx, dy).rgb/${v3(M[5])}; float G = clamp(lum(rg)*.5, 0., 1.), L = texture2D(uNoise, vec2(m.x*1.3+id*3., m.y*5.1)).g*.6+C.g*.15+gn.z*.10+A.r*.35;
    float worn = smoothstep(.40, .64, A.g*.35+B.r*.35+gn.z*.3)*clamp(k-1., 0., 1.)*flo, flake = (1.-flo)*smoothstep(0., .012, L+smoothstep(.035, .0, e)*.10*step(.02, k)-(1.02-k*.62)), rim = flake*(1.-flake)*4.; vec3 c = vColor.rgb*(1.+(id-.5)*mix(.04, .30, flo))*(.95+(B.g-.5)*.10)*mix(vec3(1.), rg, mix(.10, .85, flo)); c = mix(c, (vColor.rgb*1.5+vec3(.050,.047,.043))*mix(vec3(1.), rg, .6), worn*.75); c = mix(c, vec3(.150,.110,.076)*rg, flake)*(1.-rim*.25);
    diffuseColor.rgb = c*(1.-seam*mix(.50, .86, flo)); relief = -smoothstep(mix(.006,.005,flo), 0., e)*.0022*fine - flake*.0006*near; puv = vec2(m.y, m.x); pn = (gn.xy-.50196)*2.*mix(.16+flake*.5, .60, flo)*near; sheen = mix(.62+(C.g-.5)*.12+flake*.25, mix(.40, .78, worn)+(G-.5)*.22, flo);`,
  // Polished furniture
  varnish: /* glsl */`
    vec4 B = tri(vP*1.7, w), C = tri(vP*6.5, w); Scan g5 = scan(vec2(vT.x, vT.y*.5)/.60, 5.); vec3 rg = g5.c/${v3(M[5])}; float dust = clamp(normalize(vO).y, 0., 1.)*(.35+.65*B.r); diffuseColor.rgb = vColor.rgb*(.78+B.g*.42)*mix(vec3(1.), rg, .55); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.38,.32), dust*.10*(.4+k)); puv = vT; pn = g5.n*.07; relief = 0.; sheen = .22+k*.42+dust*.14+(C.g-.5)*.14+(1.-lum(rg))*.08;`,
  // Shingles in rows of 14 cm. Each row is one out of the scan, moved sideways by chance
  shingle: /* glsl */`
    vec2 m = vT*2.; float y = m.y/.14, row = floor(y), fy = fract(y), f = smoothstep(.8,.25,fwidth(y)), warm = smoothstep(.02,.10,vColor.r-vColor.b*1.18), L = warm > .5 ? 11. : 10.; vec2 gx = dFdx(m)/1.12, gy = dFdy(m)/1.12, q = vec2(m.x/1.12 + h1(vec2(row,1.))*7., (fy + floor(h1(vec2(row,9.))*8.))/8.);
    vec3 sc = textureGrad(uPc, vec3(q,L), gx, gy).rgb; vec4 sn = textureGrad(uPn, vec3(q,L), gx, gy); vec4 A = texture2D(uNoise, vT*.3), G = texture2D(uNoise, vec2(vT.x*4.1, row*.37)); float id = G.r; vec3 mean = warm > .5 ? ${v3(M[11])} : ${v3(M[10])};
    diffuseColor.rgb = vColor.rgb*mix(vec3(lum(sc/mean)), sc/mean, .7)*(.72+id*.34+A.g*.22); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.40,.37)*lum(sc/mean), smoothstep(.50,.70,A.r)*.45); diffuseColor.rgb *= 1. - smoothstep(.93,1.,fy)*.55*f; puv = m; pn = (sn.xy-.50196)*2.4; relief = (1.-fy)*.010*f; sheen = .93;`,
});
export const townGlsl = (M) => { const h = { ...H(M), ...more(M) }; h.quay = h.lime.replace('float edge = bare', 'bare = max(bare, .0); float edge = bare').replace(/smoothstep\(\.85,\.0,vP\.y/, 'smoothstep(-9.,-10.,vP.y') + ` Scan c7 = scanX(m/2.4, 7., A.r); diffuseColor.rgb = mix(diffuseColor.rgb, c7.c*2.1*mix(vec3(1.), vColor.rgb*1.3, .5), (1.-bare)*.75); pn = mix(pn, c7.n*1.1, (1.-bare)*.75);
    float wet = smoothstep(1.15,.35,vP.y+(B.g-.5)*.9); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*mix(vec3(.42,.36,.26), vec3(.26,.27,.17), smoothstep(.5,.1,vP.y)), wet); sheen = mix(sheen, .45, wet);`; return h; };
export { GLSL_BUMP };
