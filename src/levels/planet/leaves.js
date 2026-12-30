import * as THREE from 'three';
import { lit } from './air.js';
import { GLSL_BLOOM, GLSL_BOG, GLSL_TINT } from './ground.js';
import { GLSL_SKIN, skin } from './skin.js';
import { GLSL_LAND, land } from './stone.js';

// How everything looks that grows tall, and the cushions. All leaves are thin: light from behind comes through, which is most of what one sees of a plant against a low star.
// The shapes come from tools/planet/plants.py. uv: across a leaf (or around it) and along it. tone: how open it is, along the whole plant, a number of its own for each leaf, how much the wind moves it.

/** What each of them looks like. `c` is its color, `t` the light that comes through, both may use: a (across, -1 to 1), l (along the leaf), g (along the plant), own (0 to 1 for each leaf), r and night (the region). */
const LOOK = {
  // Veins run out from where the stem sits, and fork before the rim
  sunleaf: `float th = vU.x*14., k = min(fract(th), 1. - fract(th)), w1 = k*6.2832/14.*l, f2 = fract(th + .5), k2 = min(f2, 1. - f2), w2 = abs(k2 - (l - .42)*.42)*.449*l, px = max(fwidth(l), .0004)*1.2, fork = l > .42 ? smoothstep(.0055 + px, .0015, abs(k - (l - .42)*.36)*.449*l) : 0.; float vein = max(smoothstep(.0085 + px, .003, w1*(1. + l*.8))*(1. - .5*l), fork*.6), net = texture2D(uNoise, vec2(vU.x*5., l*.9 + own)).g;
    vec3 young = vec3(.135,.265,.045), old = vec3(.33,.31,.055), low = mix(vec3(.175,.255,.115), vec3(.30,.27,.12), own*own); c = mix(young, old, smoothstep(.72, 1., own + net*.2 - .1)*.8 + smoothstep(.86, 1., l + net*.12)*.35); c = mix(c*(.86 + net*.28), vec3(.30,.36,.14), vein*.55); if (!gl_FrontFacing) c = mix(low, vec3(.34,.16,.10), vein*.7); c = mix(c, vec3(.34,.10,.06), smoothstep(.975, .995, l)*.7);
    t = mix(vec3(.42,.60,.075), vec3(.75,.55,.09), smoothstep(.7, 1., own))*(.75 + net*.4)*(1. - vein*.55);`,
  // Silver above, with a dark line down the middle, rust at the foot
  parasol: `c = mix(vec3(.165,.245,.165), vec3(.345,.415,.310), .25 + .6*own); c = mix(c, vec3(.40,.24,.13), smoothstep(.35, .0, l)*.8); c = mix(c, vec3(.46,.33,.20), step(.93, own)*.8)*(.8 + .3*l) + vec3(.03)*step(.8, abs(a)); t = c*vec3(.9,.95,.55);`,
  // Leaves at the top, catkins below. These are gold where the light comes through
  stilt: `if (g > .55) { c = mix(vec3(.105,.150,.050), vec3(.24,.21,.060), own); t = vec3(.55,.48,.09); } else { c = mix(vec3(.42,.205,.150), vec3(.56,.40,.23), own); c = mix(c, vec3(.60,.50,.36), smoothstep(.2, .5, g)); c *= .7 + .5*abs(sin(l*39.)); t = c*1.25; }`,
  reeds: `if (g < .5) { c = mix(vec3(.20,.21,.095), vec3(.42,.34,.185), smoothstep(.1, .5, g + own*.25)); t = c; } else { c = mix(vec3(.62,.47,.40), vec3(.74,.63,.50), own); c = mix(c, vec3(.80,.74,.66), l*.5); t = c*1.35; }`,
  pad: `float n = 22., th = vU.x*n, k = min(fract(th), 1. - fract(th)); float vein = smoothstep(.10, .0, k)*step(.06, l), net = texture2D(uNoise, vec2(vU.x*6., l*1.3)).g; c = mix(vec3(.13,.185,.070), vec3(.235,.225,.085), net)*(1. - vein*.25); c = mix(c, vec3(.27,.17,.080), smoothstep(.955, .985, l)); if (!gl_FrontFacing) c = vec3(.16,.13,.070); t = vec3(.45,.35,.08);`,
  // Fronds, and flowers that open in the dark
  tier: `if (g > 1.5) { c = mix(vec3(.60,.66,.50), vec3(.86,.86,.82), smoothstep(.05, .45, l)); c *= .88 + .12*cos(vU.x*31.416); t = c*.9; } else { c = mix(vec3(.050,.125,.085), vec3(.150,.235,.125), own*.5 + .5*l); t = vec3(.24,.44,.22); }`,
  // From green through rose to cream, going up
  spire: `if (g < 0.) { c = mix(vec3(.20,.245,.200), vec3(.36,.36,.29), own); c = mix(c, vec3(.46,.12,.09), smoothstep(.45, 1., l)*.75); t = c; } else { float q = clamp(g*1.08 + (own - .5)*.16, 0., 1.); c = mix(vec3(.150,.200,.085), vec3(.56,.150,.165), smoothstep(.10, .36, q)); c = mix(c, vec3(.68,.36,.30), smoothstep(.36, .64, q)); c = mix(c, vec3(.80,.68,.50), smoothstep(.64, .95, q)); c = mix(c*.72, c*1.12, l); t = c*1.1; }`,
  // Dark at the foot and straw above, with a few rusty flowers
  rush: `if (g > 1.2) { c = mix(vec3(.20,.075,.040), vec3(.34,.17,.075), l); t = c*1.2; } else { c = mix(vec3(.085,.105,.045), vec3(.335,.265,.115), clamp(g*.75 + own*.35, 0., 1.)); t = c*1.3; }`,
  // Green stalks, leaves that turn red toward the rim, red hairs, and a clear drop on each
  spoon: `if (g > 2.2) { c = vec3(.30,.145,.105); t = vec3(2.2,1.5,1.05); } else if (g > 1.2) { c = mix(vec3(.42,.055,.050), vec3(.56,.14,.075), l); t = c*1.6; } else if (g > .6) { c = mix(vec3(.210,.215,.060), vec3(.40,.085,.050), smoothstep(.25, 1., l + (own - .5)*.5)); t = c*1.7; } else { c = mix(vec3(.140,.150,.050), vec3(.32,.085,.050), l); t = c*1.3; }`,
  // Frost: nearly clear at the foot, white at the tips
  feather: `c = mix(vec3(.30,.44,.56), vec3(.80,.90,1.), clamp(g*.75 + own*.25, 0., 1.)); t = c*1.5;`,
};
/** All in one program, because every one more has to be made ready when the level begins, and that takes time. */
const ALL = Object.values(LOOK).map((s, i) => `if (uKind == ${i}) { ${s} }`).join(' else ');
const WIND = /* glsl */`{ vec3 root = (uToBall*toW*vec4(0.,0.,0.,1.)).xyz; float q = uTime*1.1 + dot(root, vec3(.07,.05,.06)), k = tone.w; vec3 s = vec3(sin(q) + .4*sin(q*2.7 + position.y), .25*sin(q*3.1 + tone.z*20.), .7*sin(q*.8 + 1.) + .4*sin(q*3.3 + tone.z*12.)); transformed += s*k*uSway; }`;
export const leafMaterial = (name, { rough = 0.62, sway = 0.05 } = {}) => lit(new THREE.MeshStandardMaterial({ roughness: rough, side: THREE.DoubleSide }), 'leaf', { uniforms: { uSway: { value: sway }, uKind: { value: Object.keys(LOOK).indexOf(name) } },
  vertHead: 'attribute vec4 tone; varying vec4 vTone; varying vec2 vU; uniform float uTime, uSway;', vert: `vTone = tone; vU = uv; ${WIND}`, head: 'varying vec4 vTone; varying vec2 vU; vec3 through; uniform int uKind;',
  color: `{ /* a leaf right in front of the camera dissolves */ float eyeD = distance(vB, uEye); if (eyeD < 1.5 && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715)))) > smoothstep(.55, 1.5, eyeD)) discard; float a = vU.x, l = vU.y, g = vTone.y*4. - 1., own = vTone.z; vec3 c, t; ${ALL} float open = mix(.30, 1., vTone.x); diffuseColor.rgb = max(c*open, vec3(.003)); through = t*mix(.45, 1., vTone.x); }`, thin: 'through' });

/** Cushions: thousands of tight little heads. Every head is one cell of a pattern in space; from further away only the lumps are left. */
export const cushionMaterial = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'cushion', { uniforms: { ...skin, ...land },
  vertHead: `attribute vec4 tone; varying vec4 vTone; varying float vFoot, vBig; ${GLSL_LAND}`, vert: 'vBig = length(instanceMatrix[0].xyz); vTone = tone; { vec3 q = (uToBall*toW*vec4(position, 1.)).xyz; float l = length(q); vFoot = l - 250. - groundAt(q/l); }',
  head: `varying vec4 vTone; varying float vFoot, vBig; ${GLSL_SKIN}\n${GLSL_TINT}\n${GLSL_BLOOM}\n${GLSL_BOG}\nvec3 slopeB; vec3 h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }`,
  color: `vec4 r = regionAt(hourAt(normalize(vB))); float night = 1. - r.x - r.y - r.z - r.w; vec3 sp = vP*vBig, n = normalize(vNO), sw = sides(n), dx = dFdx(sp), dy = dFdy(sp); vec4 n1 = tri(sp*.35 + vS*9., sw), n2 = tri(sp*2.1 + vS*5., sw); float d = distance(vB, uEye), close = smoothstep(9., 3.5, d);
    vec3 a = vec3(.285,.335,.085)*r.x + vec3(.140,.245,.055)*r.y + vec3(.300,.070,.060)*r.z + vec3(.265,.235,.185)*r.w + vec3(.050,.125,.095)*night, b = vec3(.390,.390,.150)*r.x + vec3(.235,.300,.080)*r.y + vec3(.400,.200,.080)*r.z + vec3(.360,.270,.205)*r.w + vec3(.095,.175,.130)*night, c = mix(a, b, clamp(n1.g*1.4 - .2 + (n2.r - .5)*.6, 0., 1.)); slopeB = vec3(0.); float bog = r.w > .01 ? r.w*bogAt(normalize(vB), .5) : 0.; if (bog > 0.) c = mix(c, bogMoss(smoothstep(.34, .66, n1.b*.6 + n2.b*.4), n2.g, n1.r), bog); float bed = smoothstep(.40, .62, n1.b*.7 + n2.a*.35), dots = bed*(1. - bog*.9)*(.55*r.y + .35*r.x + .25*r.w + .30*r.z + .28*night);
    if (close > .01) { vec3 q = sp*34., i0 = floor(q - .5), f = q - .5 - i0; float best = 9.; vec3 at_ = vec3(0.), id = at_; for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2)), h = h3(i0 + o + 57.), v = o + (h - .5)*.7 - f; float e = dot(v, v); if (e < best) { best = e; at_ = v; id = h; } } float e = sqrt(best); vec3 side_ = at_ - n*dot(at_, n); slopeB = -side_*close*.9; float bud = smoothstep(.75, .1, e); vec3 h = c*mix(.45, 1.28, bud)*(.86 + .28*id.x);
      float open = step(id.z, dots*1.25), p = length(side_), ang = atan(dot(side_, normalize(cross(n, vec3(.3,.8,.5)))), dot(side_, normalize(cross(cross(n, vec3(.3,.8,.5)), n)))), pet = smoothstep(.40, .34, p/(.72 + .28*cos(ang*5. + id.x*6.))); vec3 fl = mix(petal(r, id.y)*.92, vec3(.62,.42,.08), smoothstep(.09, .06, p)); h = mix(h, fl, open*pet); c = mix(mix(c, petal(r, .3), dots*.45), h, close); } else c = mix(c, mix(petal(r, .3), petal(r, .8), n2.g), dots*.45);
    c *= mix(vec3(1.), vec3(.55,.45,.36), smoothstep(.16, .0, vFoot)); c *= mix(1., .30, bog*smoothstep(.13, .02, length(vB) - 250.)); /* what floats is wet along the edge */ diffuseColor.rgb = max(c*mix(.34, 1., vTone.x), vec3(.003));`,
  bump: 'slopeB -= normalize(vNO)*dot(slopeB, normalize(vNO)); normal = leanN(-slopeB);', after: '{ float lean = 1. - max(dot(normal, normalize(vViewPosition)), 0.); gl_FragColor.rgb *= 1. + .5*pow(lean, 3.); }\n' });
