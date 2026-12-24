import * as THREE from 'three';
import { dataTex } from './textures.js';

/**
 * Tiling textures drawn by the graphics card while the level loads. Each recipe fills in
 *   h  height 0..1, turned into a normal map and into soft shading in the hollows
 *   c  colour (sRGB)
 *   r  roughness
 * for a point `u` in 0..1. The hash and noise match util.js, so patterns are the same on every computer.
 */
const COMMON = /* glsl */`
precision highp float; precision highp int;
varying vec2 vU;
const float PI = 3.14159265, TAU = 6.2831853;
float hash(ivec2 p){ uint h = uint(p.x)*374761393u ^ uint(p.y)*668265263u; h = (h ^ (h>>13))*1274126177u; return float(h ^ (h>>16)) / 4294967296.; }
ivec2 wrap(ivec2 p, ivec2 n){ return ivec2(((p.x % n.x) + n.x) % n.x, ((p.y % n.y) + n.y) % n.y); }
float noise(vec2 p, ivec2 n){
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p), k = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(wrap(i,n)), hash(wrap(i+ivec2(1,0),n)), k.x), mix(hash(wrap(i+ivec2(0,1),n)), hash(wrap(i+ivec2(1,1),n)), k.x), k.y);
}
float fbm(vec2 p, int oct, ivec2 n){ float s = 0., a = .5, w = 0.; for (int i = 0; i < oct; i++) { s += a*noise(p + vec2(float(i)*17., float(i)*31.), n); w += a; a *= .5; p *= 2.; n *= 2; } return s/w; }
/** x: distance to the nearest cell, y: to the second nearest, z and w: random numbers for the cell. */
vec4 cells(vec2 p, ivec2 n, float jit){
  ivec2 i = ivec2(floor(p)); vec4 o = vec4(9., 9., 0., 0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = i + ivec2(x,y), c = wrap(q, n); vec2 s = vec2(q) + .5 + (vec2(hash(c), hash(c+ivec2(57,113)))-.5)*jit; float d = distance(s, p);
    if (d < o.x) { o.y = o.x; o.x = d; o.z = hash(c+ivec2(7,3)); o.w = hash(c+ivec2(31,71)); } else if (d < o.y) o.y = d;
  } return o;
}
`;

const RECIPES = {
  // Rubble wall: mixed fieldstones, sandy mortar, two sorts of lichen
  stone: { bump: 5.5, glsl: `
    vec2 w = (vec2(fbm(u*8.,3,ivec2(8)), fbm(u*8.+5.,3,ivec2(8)))-.5)*.5;
    vec4 v = cells(u*vec2(6.,10.)+w, ivec2(6,10), .75);
    float e = smoothstep(.03,.19,v.y-v.x), n = fbm(u*32.,5,ivec2(32)), g = fbm(u*128.,3,ivec2(128));
    float bed = fbm(u*vec2(8.,64.)+v.zw*40.,3,ivec2(8,64)), pit = smoothstep(.6,.74,fbm(u*48.+7.,3,ivec2(48)));
    vec3 a = v.z<.36 ? mix(vec3(.47,.46,.44),vec3(.60,.57,.52),v.w) : v.z<.74 ? mix(vec3(.61,.56,.47),vec3(.71,.66,.56),v.w) : mix(vec3(.40,.41,.42),vec3(.54,.51,.46),v.w);
    a *= (.66+n*.38+g*.18+bed*.14) * (1.-pit*.24) * mix(.72,1.,smoothstep(.0,.42,v.y-v.x));
    a = mix(a, vec3(.73,.74,.63)*(.8+g*.35), smoothstep(.57,.70,fbm(u*10.+2.,4,ivec2(10)))*smoothstep(.42,.58,g)*.75);
    a = mix(a, vec3(.74,.55,.22), smoothstep(.70,.76,fbm(u*22.+9.,4,ivec2(22)))*.55);
    c = mix(vec3(.43,.39,.33)*(.62+g*.6), a, e);
    h = e*(.58+n*.2+bed*.1+(v.w-.5)*.14-pit*.07) + g*.10; r = mix(.98,.84+pit*.1,e);` },
  // Limewash brushed over lumpy stone, with a few hairline cracks and faint damp
  plaster: { bump: 3.4, glsl: `
    float n = fbm(u*6.,6,ivec2(6)), f = fbm(u*40.,4,ivec2(40)), g = noise(u*340.,ivec2(340));
    float b = mix(fbm(u*vec2(12.,96.),3,ivec2(12,96)), fbm(u*vec2(96.,12.),3,ivec2(96,12)), smoothstep(.42,.58,fbm(u*5.+3.,2,ivec2(5))));
    vec2 w = (vec2(fbm(u*9.,4,ivec2(9)), fbm(u*9.+4.,4,ivec2(9)))-.5)*1.3; vec4 v = cells(u*4.+w, ivec2(4), .9);
    float crack = smoothstep(.011,.0,v.y-v.x)*smoothstep(.63,.74,fbm(u*5.+8.,2,ivec2(5)));
    float s = .885+n*.11+b*.035-smoothstep(.62,.85,n)*.06;
    c = vec3(s, s*.985, s*.94) * (1.-crack*.28); c = mix(c, vec3(.80,.77,.66), smoothstep(.60,.80,fbm(u*3.+6.,5,ivec2(3)))*.22);
    h = n*.52+f*.2+b*.16+g*.02-crack*.3; r = .9+b*.08;` },
  // Water reed: every stalk has its own tone and round profile, in overlapping courses
  thatch: { bump: 4.2, glsl: `
    float bend = (fbm(u*vec2(7.,4.),3,ivec2(7,4))-.5)*.030, x = (u.x+bend)*230.; int id = int(floor(x));
    float a = hash(ivec2(((id%230)+230)%230, 5)), seg = u.y*7.+a*7.; float tone = hash(ivec2(((id%230)+230)%230, int(floor(mod(seg,7.)))+40));
    float rowP = u.y*5. + (noise(vec2(u.x*46.,2.),ivec2(46,8))-.5)*.30, row = fract(rowP), round_ = sin(fract(x)*PI);
    float lip = smoothstep(.0,.16,row), n = fbm(u*vec2(60.,6.),4,ivec2(60,6)), m = fbm(u*5.,4,ivec2(5));
    c = mix(vec3(.40,.31,.18), vec3(.86,.72,.45), clamp(tone*.62+n*.5-.06,0.,1.));
    c = mix(c, vec3(.55,.52,.45), smoothstep(.45,.75,fbm(u*4.+11.,3,ivec2(4)))*.45); c = mix(c, vec3(.35,.39,.20), smoothstep(.57,.78,m)*.55);
    c *= (.62+.38*round_)*(.58+.42*lip)*mix(.86,1.08,row);
    h = round_*.34+tone*.18+n*.2+lip*.26; r = 1.;` },
  // Painted corrugated iron with rust runs under the bolt lines
  tin: { bump: 9.5, glsl: `
    float w = .5+.5*sin(u.x*TAU*14.), n = fbm(u*24.,4,ivec2(24)), streak = fbm(u*vec2(56.,3.),4,ivec2(56,3));
    float rust = smoothstep(.50,.86,fbm(u*vec2(7.,5.),6,ivec2(7,5))*.75+streak*.34);
    vec2 bp = vec2(fract(u.x*14.-.25)-.5, fract(u.y*3.)-.5); float bolt = smoothstep(.20,.14,length(bp*vec2(1.,4.6)));
    float under = smoothstep(.32,.0,abs(bp.x))*smoothstep(-.42,.0,bp.y)*step(bp.y,.0)*streak; rust = clamp(rust+under*.75,0.,1.);
    float chalk = smoothstep(.45,.7,fbm(u*11.+3.,4,ivec2(11)));
    c = mix(vec3(.55+n*.12,.17+n*.06,.13), vec3(.62,.30,.24), chalk*.35); c = mix(c, mix(vec3(.30,.16,.10),vec3(.52,.29,.15),n), rust*.85); c = mix(c, vec3(.45,.42,.40), bolt*.8);
    c *= .72+.28*w; h = w*.58+n*.05+bolt*.18-rust*.05*n; r = mix(.55,.96,rust);` },
  // Planks: growth rings, knots, splits and nail heads
  wood: { bump: 4.6, glsl: `
    float p = u.x*5.; int id = int(floor(p)); float f = fract(p), t = hash(ivec2(((id%5)+5)%5,9)), gap = smoothstep(0.,.035,f)*smoothstep(0.,.035,1.-f);
    vec2 k = vec2(.25+.5*hash(ivec2(((id%5)+5)%5,21)), hash(ivec2(((id%5)+5)%5,33))); vec2 kd = vec2((f-k.x)*.2, fract(u.y-k.y+.5)-.5); float kn = length(kd*vec2(1.,.55)), knot = smoothstep(.030,.012,kn);
    float bow = .016/(kn+.03)*.10, wv = fbm(vec2(f*2.+float(((id%5)+5)%5)*5.,u.y*4.),3,ivec2(25,4));
    float ring = .5+.5*sin((f*7.+wv*7.+bow*26.*sign(kd.x)+t*6.)*TAU*.8), g = fbm(vec2(u.x*150.+t*50.,u.y*7.),4,ivec2(150,7));
    float split = smoothstep(.035,.0,abs(f-.5-(wv-.5)*.5))*smoothstep(.62,.74,fbm(vec2(u.x*5.,u.y*6.)+4.,2,ivec2(5,6)));
    vec2 nl = vec2(min(abs(f-.18),abs(f-.82))*.2, abs(fract(u.y*2.+.25)-.5)*.5); float nail = smoothstep(.0065,.0045,length(nl));
    float s = (.60+g*.34+ring*.13)*(.86+t*.27); c = vec3(.57,.435,.31)*s; c = mix(c, c*vec3(.55,.46,.40), knot*.8); c = mix(c, vec3(.46,.45,.43)*s, smoothstep(.5,.75,fbm(u*vec2(9.,3.),3,ivec2(9,3)))*.35);
    c *= 1.-split*.6; c = mix(c, vec3(.16,.14,.13), nail*.85); c = mix(vec3(.11,.085,.065), c, gap);
    h = gap*.62+g*.2+ring*.09+knot*.05-split*.25-nail*.05; r = .80+g*.16-nail*.25;` },
  bark: { bump: 8., glsl: `
    float w = fbm(u*vec2(6.,5.),3,ivec2(6,5)); float a = abs(fbm(u*vec2(14.,4.)+vec2(w*2.,0.),5,ivec2(14,4))-.5)*2., n = fbm(u*20.,5,ivec2(20)), g = fbm(u*90.,3,ivec2(90));
    float ridge = smoothstep(.02,.34,a), k = .42+ridge*.62+g*.18; c = mix(vec3(.40,.34,.28)*k, vec3(.40,.44,.27)*(.7+g*.6), smoothstep(.54,.72,n)*.5); c = mix(c, vec3(.62,.63,.56)*(.8+g*.3), smoothstep(.66,.74,fbm(u*13.+5.,4,ivec2(13)))*.55);
    h = ridge*.72+g*.2+n*.08; r = .97;` },
  // Loose hay: crossing layers, each strand rounded and shading the ones beneath
  hay: { bump: 6.5, glsl: `
    float best = 0., tone = 0., rnd = 0.; const float A[5] = float[5](.32,-.46,1.11,2.03,-1.25);
    for (int l = 0; l < 5; l++) { vec2 d = vec2(cos(A[l]), sin(A[l])); d = floor(d*9.+.5); vec2 q = vec2(dot(u,d), dot(u,vec2(-d.y,d.x)));
      float wob = noise(q*2.+float(l)*7.,ivec2(2*int(max(abs(d.x),abs(d.y)))+64))*.6; float s = q.y*13.+wob; float i = floor(s), f = fract(s);
      float lift = hash(ivec2(int(i)&1023, l*17+3)), len = noise(vec2(q.x*1.6+lift*40., i),ivec2(4096)); float hh = sin(f*PI)*(.45+.55*lift)*smoothstep(.12,.42,len);
      if (hh > best) { best = hh; tone = hash(ivec2(int(i)&1023, l*17+9)); rnd = f; } }
    float n = fbm(u*7.,3,ivec2(7)); c = mix(vec3(.30,.215,.085), mix(vec3(.84,.66,.31),vec3(.97,.86,.56),tone), smoothstep(.05,.85,best)); c = mix(c, vec3(.60,.61,.32)*(.5+best*.6), step(.86,tone)*.6); c *= .86+n*.26; h = best; r = 1.;` },
  // Worn flagstones for the cottage floor
  flag: { bump: 3.6, glsl: `
    vec2 w = (vec2(fbm(u*7.,3,ivec2(7)), fbm(u*7.+5.,3,ivec2(7)))-.5)*.22; vec4 v = cells(u*vec2(4.,4.)+w, ivec2(4), .62);
    float e = smoothstep(.012,.05,v.y-v.x), n = fbm(u*18.,6,ivec2(18)), g = fbm(u*110.,3,ivec2(110)), worn = smoothstep(.1,.6,v.y-v.x);
    vec3 a = mix(vec3(.50,.46,.41), vec3(.62,.56,.48), v.z); a = mix(a, vec3(.47,.48,.45), step(.72,v.w)); a *= .74+n*.34+g*.12; a *= .86+worn*.2;
    c = mix(vec3(.33,.295,.25)*(.7+g*.6), a, e); h = e*.62+n*.22+g*.06+(v.w-.5)*.1*e; r = mix(.98,.66+n*.25-worn*.08,e);` },
  // Wool cloth: tinted by the material's own colour
  knit: { bump: 5., glsl: `
    vec2 q = u*vec2(44.,60.); float col = floor(q.x), fx = fract(q.x)-.5, sd = sign(fx); float y = q.y - abs(fx)*1.25, f = fract(y); float yarn = sin(f*PI)*smoothstep(.5,.30,abs(abs(fx)-.25)*1.7);
    float ply = .5+.5*sin((f*1.5+abs(fx)*3.*sd)*TAU*1.5), fz = fbm(u*160.,3,ivec2(160)), id = hash(ivec2(int(col), int(mod(floor(y),60.))));
    float s = .52+yarn*.40+ply*yarn*.08+(fz-.5)*.22+(id-.5)*.08; c = vec3(s); h = yarn*.75+ply*.08*yarn+fz*.17; r = 1.;` },
  weave: { bump: 3.5, glsl: `
    vec2 q = u*96.; ivec2 i = ivec2(floor(q)); vec2 f = fract(q)-.5; bool over = ((i.x+i.y)&1)==0; float a = over ? cos(f.x*PI)*(.75+.25*cos(f.y*PI*.9)) : cos(f.y*PI)*(.75+.25*cos(f.x*PI*.9));
    float t = over ? hash(ivec2(i.x,3)) : hash(ivec2(i.y,8)), fz = fbm(u*128.,3,ivec2(128)); c = vec3(.58+a*.30+(t-.5)*.16+(fz-.5)*.2); h = a*.8+fz*.2; r = 1.;` },
};

const FULL = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/** Draws small full-screen passes and copies the result back as ordinary texture data. */
class Synth {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); this.mats = [];
  }
  target(size, type) { return new THREE.WebGLRenderTarget(size, size, { type, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); }
  draw(target, body, uniforms = {}) {
    const m = new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: COMMON + body, uniforms, depthTest: false, depthWrite: false, toneMapped: false }); this.mats.push(m);
    this.quad.material = m; const prev = this.r.getRenderTarget(); this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); this.r.setRenderTarget(prev);
  }
  read(target, size) { const d = new Uint8Array(size * size * 4); this.r.readRenderTargetPixels(target, 0, 0, size, size, d); return d; }
  dispose() { this.mats.forEach((m) => m.dispose()); this.quad.geometry.dispose(); }
}

/** Four channels of tiling noise at different scales, shared by terrain, water, clouds, rock and detail shaders. */
export function makeNoiseTexture(renderer) {
  const n = 512, s = new Synth(renderer), rt = s.target(n, THREE.UnsignedByteType);
  s.draw(rt, 'void main(){ gl_FragColor = vec4(fbm(vU*8.,6,ivec2(8)), fbm(vU*16.+vec2(3.,9.),5,ivec2(16)), min(1.,cells(vU*24.,ivec2(24),.85).x*1.1), noise(vU*64.,ivec2(64))); }');
  const t = dataTex(s.read(rt, n), n, false); rt.dispose(); s.dispose(); return t;
}

/** Colour, normal and shading/roughness maps for every surface, ready to spread into a standard material. */
export function makeSurfaces(renderer, size = 1024) {
  const s = new Synth(renderer), raw = s.target(size, THREE.HalfFloatType), out = s.target(size, THREE.UnsignedByteType), half = size / 2, small = s.target(half, THREE.UnsignedByteType), res = {};
  for (const name in RECIPES) {
    const { bump, glsl } = RECIPES[name], tex = { value: raw.texture }, px = { value: 1 / size };
    const pair = `uniform sampler2D tRaw; uniform float uPx; float H(vec2 o){ return texture2D(tRaw, vU + o*uPx).a; }\n`;
    s.draw(raw, `uniform float uR; void surf(vec2 u, out float h, out vec3 c, out float r){ ${glsl} } void main(){ float h, r; vec3 c; surf(vU, h, c, r); gl_FragColor = uR > .5 ? vec4(vec3(r), h) : vec4(c, h); }`, { uR: { value: 0 } });
    s.draw(out, pair + 'void main(){ gl_FragColor = vec4(clamp(texture2D(tRaw, vU).rgb, 0., 1.), 1.); }', { tRaw: tex, uPx: px }); const map = dataTex(s.read(out, size), size, true);
    // Slopes are measured over one texel and over three, which keeps both fine grain and broad shape
    s.draw(out, pair + `void main(){ vec2 g = vec2(H(vec2(1.,0.))-H(vec2(-1.,0.)), H(vec2(0.,1.))-H(vec2(0.,-1.)))*.65 + vec2(H(vec2(3.,0.))-H(vec2(-3.,0.)), H(vec2(0.,3.))-H(vec2(0.,-3.)))*.12; vec3 n = normalize(vec3(-g*${(bump * size / 512).toFixed(3)}, 1.)); gl_FragColor = vec4(n*.5+.5, 1.); }`, { tRaw: tex, uPx: px }); const normalMap = dataTex(s.read(out, size), size, false);
    s.quad.material = s.mats[s.mats.length - 3]; s.quad.material.uniforms.uR.value = 1; renderer.setRenderTarget(raw); renderer.render(s.scene, s.cam); renderer.setRenderTarget(null);
    s.draw(small, pair + `void main(){ float h = H(vec2(0.)), o = 0.; for (int i = 0; i < 12; i++) { float a = float(i)*2.4, d = 2.+float(i)*1.1; o += max(0., H(vec2(cos(a),sin(a))*d) - h); } gl_FragColor = vec4(clamp(1.-o*.22, .25, 1.), clamp(texture2D(tRaw, vU).r, 0., 1.), 0., 1.); }`, { tRaw: tex, uPx: px }); const orm = dataTex(s.read(small, half), half, false);
    res[name] = { map, normalMap, aoMap: orm, roughnessMap: orm };
  }
  raw.dispose(); out.dispose(); small.dispose(); s.dispose(); return res;
}
