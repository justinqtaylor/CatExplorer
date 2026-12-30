import * as THREE from 'three';
import { clamp, lerp, noise2, rng, smooth } from '../../../core/util.js';
import { patch, shared, GLSL_BUMP } from '../../../world/materials.js';
import { AT, RING, along, onRing } from './place.js';
import STONE from './dugstone.jpg';
import SIGNS from './dugsigns.jpg';

// The ring: nine curved stones of a dark, heavy rock that is not from here, each a little out of line, one of them on the ground. The shape is made here. The carving and what the ages did to it are in two pictures that wrap round the whole of it: dugstone.jpg has the way the surface leans (red, green) and how deep it lies (blue), dugsigns.jpg the signs (red), a glow round them (green) and the long lines (blue).
// Across they show an angle, down the way round the stone: its face, the outer edge, the back, the inner edge.

const V = THREE.Vector3, PI = Math.PI, DEG = PI / 180, { ro, ri, thick, joints, fallen } = RING, HIGH = ro - ri, ROUND = 2 * (HIGH + thick), A0 = joints[0], A1 = joints[joints.length - 1], MID = (ro + ri) / 2;
export const COUNT = joints.length - 1;
/** How bright every stone is, and all of them together with the lines */
export const lit = { uLit: { value: new Float32Array(COUNT) }, uAll: { value: 0 }, uCling: { value: 0 }, uLive: { value: 0 } };

/** Where the stone that fell out lies now: its middle, the way its outer edge points, and up out of its face */
export const FALLEN = (() => { const at = onRing(-1.72, 0, 0, new V()), out = along(-0.72, 0, 0.55, new V()).setY(0.05).normalize(), up = new V(0.16, 1, 0.12).normalize(); at.add(along(0, 0, 1, new V()).setY(0).multiplyScalar(0.74)); at.y = AT.y + 0.12; const t = new V().crossVectors(up, out).normalize(); up.crossVectors(out, t).normalize(); return { at, out, up, t }; })();
const angleOf = (i) => ((joints[i] + joints[i + 1]) / 2) * DEG;
/** The middle of the face of a stone, and the middle of its outer edge */
export function faceOf(i, out) { if (i === fallen) return out.copy(FALLEN.at).addScaledVector(FALLEN.up, thick / 2); const a = angleOf(i); return onRing(Math.cos(a) * MID, Math.sin(a) * MID, thick / 2, out); }
export function edgeOf(i, out) { if (i === fallen) return faceOf(i, out); const a = angleOf(i); return onRing(Math.cos(a) * ro, Math.sin(a) * ro, 0, out); }

/** One corner of the section, before anything has worn it: how far out, how far to the front. s: meters round it */
function edge(s, out) { const H = HIGH / 2, D = thick / 2; s %= ROUND; if (s < HIGH) { out[0] = -H + s; out[1] = D; } else if (s < HIGH + thick) { out[0] = H; out[1] = D - (s - HIGH); } else if (s < 2 * HIGH + thick) { out[0] = H - (s - HIGH - thick); out[1] = -D; } else { out[0] = -H; out[1] = -D + (s - 2 * HIGH - thick); } return out; }
/** Rounds it off by c, and adds which way it looks there */
function section(q, c) { const H = HIGH / 2, D = thick / 2, x = clamp(q[0], -H + c, H - c), y = clamp(q[1], -D + c, D - c), a = q[0] - x, b = q[1] - y, l = Math.hypot(a, b) || 1, m = Math.min(l, c); q[0] = x + (a / l) * m; q[1] = y + (b / l) * m; q[2] = a / l; q[3] = b / l; return q; }
/** Noise on the skin of a stone. It has no seam: it depends on where the point is, along, out and to the front */
const skin = (a, r, d, k, o) => (noise2(a * k + o, r * k + o * 1.7) + noise2(a * k + o + 31, d * k - o)) / 2 + (noise2((r + d) * k * 0.8 + o * 3, (r - d) * k * 0.8 + a * k) - 0.5) * 0.5;
/** The places round the section where there are points: closer together at the edges */
const AROUND = (() => { const L = [], e = [0, HIGH, HIGH + thick, 2 * HIGH + thick, ROUND]; for (let k = 0; k < 4; k++) { const l = e[k + 1] - e[k]; for (const f of [0, 0.012, 0.025, 0.04, 0.06]) L.push(e[k] + f); for (let i = 1; i < 10; i++) L.push(e[k] + 0.06 + ((l - 0.12) * i) / 10); for (const f of [0.06, 0.04, 0.025, 0.012]) L.push(e[k + 1] - f); } L.push(ROUND); return L; })();

function build() {
  const pos = [], nor = [], tan = [], uv = [], info = [], ix = [], q = [0, 0, 0, 0], p = new V(), v = new V(), n = new V(), t = new V(), nv = AROUND.length;
  for (let s = 0; s < COUNT; s++) {
    const R = rng(900 + s * 7), a0 = joints[s] * DEG, a1 = joints[s + 1] * DEG, gap = 0.0016, open = [s === fallen || s === fallen + 1, s === fallen || s === fallen - 1], down = s === fallen, mid = (a0 + a1) / 2;
    // Every one has moved a little since they were set
    const off = [R.range(-0.006, 0.007), R.range(-0.010, 0.010)], twist = R.range(-0.012, 0.012), len = (a1 - a0 - 2 * gap) * MID, steps = [0, 0.004, 0.010, 0.020, 0.036]; for (let k = 1; k < 18; k++) steps.push(0.036 + ((len - 0.072) * k) / 18); for (const e of [0.036, 0.020, 0.010, 0.004, 0]) steps.push(len - e); const nu = steps.length;
    /** A point of its surface: x along the ring, y outward, z out of its face, from the middle of the ring */
    let slid = 0; const at = (g, w, k, out, flat) => {
      const a = a0 + gap + g / MID, m = a * MID, e = Math.min(g, len - g), broken = g < len / 2 ? open[0] : open[1]; edge(w, q); const R0 = q[0], D0 = q[1], N = (f, o) => skin(m, R0, D0, f, o + s * 5.3), chip = smooth(0.57, 0.72, N(4.2, 1)) * (0.6 + 0.8 * N(15, 9)); section(q, 0.012 + 0.03 * N(3, 2) ** 2 + 0.085 * chip); const f = q[2], h = q[3];
      // Worn hollows, and edges that are gone where two stones meet
      let into = (N(1.6, 3) - 0.5) * 0.034 + (N(6, 4) - 0.5) * 0.013 + chip * 0.004; const wear = broken ? 0.012 + 0.02 * N(6, 5) : 0.004 + 0.05 * smooth(0.5, 0.75, N(5, g < len / 2 ? 6 : 7)) ** 2, z = clamp(e / wear); into -= wear * (1 - Math.sqrt(1 - (1 - z) ** 2)) * 0.7;
      let slip = 0; if (broken) slip = (g < len / 2 ? 1 : -1) * smooth(0.13, 0, e) * (0.095 * smooth(0.3, 0.7, N(3.4, 8)) + 0.03 * N(13, 11));
      const r = q[0] * k + f * into * k, d = q[1] * k + h * into * k + off[1] + (a - mid) * twist, rr = MID + r + off[0], b = a + (flat ? 0 : slip) / MID; slid = slip; return out.set(Math.cos(b) * rr, Math.sin(b) * rr, d);
    };
    const cm = Math.cos(mid), sm = Math.sin(mid), F = FALLEN; /** Into the world */
    const world = (a, dir) => { if (!down) return dir ? along(a.x, a.y, a.z, a) : onRing(a.x, a.y, a.z, a); const x = dir ? a.x : a.x - cm * MID, y = dir ? a.y : a.y - sm * MID, o = x * cm + y * sm, l = -x * sm + y * cm, z = a.z; a.set(0, 0, 0).addScaledVector(F.out, o).addScaledVector(F.t, l).addScaledVector(F.up, z); return dir ? a : a.add(F.at); };
    const push = (P, N, Tn, U, W, cap, e) => { world(P); world(N, true); world(Tn, true); pos.push(P.x, P.y, P.z); nor.push(N.x, N.y, N.z); tan.push(Tn.x, Tn.y, Tn.z); uv.push(U, W); info.push(s, cap, e); };
    const base = pos.length / 3; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const g = steps[i], w = AROUND[j], e = 0.007; at(g, w, 1, p); at(Math.min(len, g + e), w, 1, t); at(Math.max(0, g - e), w, 1, v); t.sub(v).normalize(); at(g, (w + e) % ROUND, 1, v); const u = at(g, (w - e + ROUND) % ROUND, 1, n); v.sub(u).normalize(); n.crossVectors(v, t).normalize();
      const end = Math.min(g, len - g); push(p, n, t, (a0 / DEG + ((a1 - a0) / DEG) * (g / len) - A0) / (A1 - A0), w / ROUND, 0, end);
    }
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = base + i * nv + j, b = a + nv; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    // Its two ends: smooth where another stone lies against it (a little inside they touch, or one would look through between them), rough where it broke
    for (const end of [0, 1]) { const rough = open[end], g = end ? len : 0, o = pos.length / 3, K = [1, 0.94, 0.87, 0.79, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0.01], sg = end ? 1 : -1, pt = (k, j, out) => { if (k === 1) return at(g, AROUND[j], 1, out); at(g, AROUND[j], k, out, true); const a = end ? a1 : a0, r = Math.hypot(out.x, out.y) - MID, x = r * 6 + s * 3, y = out.z * 6 + end * 5, ridge = (f, o) => 1 - Math.abs(noise2(x * f + o, y * f) - 0.5) * 3, push = rough ? lerp(-sg * 0.045, slid, k ** 3) + sg * (1 - k ** 5) * (0.05 * (ridge(0.8, 0) - 0.45) + 0.03 * (ridge(2.1, 4) - 0.45) + 0.012 * (ridge(6, 8) - 0.45)) : sg * 0.0045 * smooth(1, 0.9, k); out.x += -Math.sin(a) * push; out.y += Math.cos(a) * push; return out; };
      for (let i = 0; i < K.length; i++) for (let j = 0; j < nv; j++) { pt(K[i], j, p); const i2 = Math.min(K.length - 1, i + 1), i1 = Math.max(0, i - 1); pt(K[i2], j, t); pt(K[i1], j, v); t.sub(v); pt(K[i], (j + 1) % (nv - 1), v); const u = pt(K[i], (j - 1 + nv - 1) % (nv - 1), n); v.sub(u); n.crossVectors(t, v).normalize(); const a = end ? a1 : a0; if ((n.x * -Math.sin(a) + n.y * Math.cos(a)) * sg < 0) n.negate(); t.set(Math.cos(a), Math.sin(a), 0); push(p, n, t, 0, 0, 1, rough ? 1 : 0); }
      for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = o + i * nv + j, b = a + nv; end ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); } }
  }
  const g = new THREE.BufferGeometry(), put = (k, d, m) => g.setAttribute(k, new THREE.Float32BufferAttribute(d, m)); put('position', pos, 3); put('normal', nor, 3); put('aT', tan, 3); put('uv', uv, 2); put('aInfo', info, 3); g.setIndex(ix); g.computeBoundingSphere(); return g;
}

const picture = (url, low, r) => new Promise((done) => new THREE.TextureLoader().load(url, (t) => {
  if (low) { const c = document.createElement('canvas'), i = t.image; c.width = i.width / 2; c.height = i.height / 2; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); t.dispose(); t = new THREE.CanvasTexture(c); }
  t.flipY = false; t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; r.initTexture(t); done(t);
}, undefined, () => done(null)));

function stoneMaterial(maps) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 1 }), {
    key: 'dugstone', uniforms: { ...lit, ...maps, uNoise: shared.uNoise, uTime: shared.uTime },
    vertHead: 'attribute vec3 aT, aInfo; varying vec3 vT3, vI, vW, vN3; varying vec2 vU;', vert: { begin_vertex: 'vW = (modelMatrix*vec4(position,1.)).xyz; vN3 = normal; vT3 = normalMatrix*aT; vI = aInfo; vU = uv;' },
    fragHead: /* glsl */`varying vec3 vT3, vI, vW, vN3; varying vec2 vU; uniform sampler2D uStone, uSigns, uNoise; uniform float uLit[${COUNT}], uAll, uCling, uLive, uTime; ${GLSL_BUMP}
      vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }`,
    frag: {
      color_fragment: /* glsl */`
        vec3 wn = normalize(vN3), tw = pow(abs(wn), vec3(4.)); tw /= tw.x+tw.y+tw.z; float cap = max(vI.y, 1.-smoothstep(.003,.018,vI.z)), dist = length(vViewPosition), close = 1.-smoothstep(.8, 6., dist);
        vec3 tx = mix(texture2D(uStone, vU).rgb, vec3(.5,.5,.60), cap), sg = texture2D(uSigns, vU).rgb*(1.-cap); vec4 A = tri(vW*.27, tw), B = tri(vW*.95 + .3, tw), C = tri(vW*3.7, tw), D = tri(vW*15., tw), E = tri(vW*47., tw);
        // Dark, dense rock with a trace of green, a little lighter where the sand has polished it
        vec3 rock = mix(vec3(.040,.049,.051), vec3(.150,.166,.160), smoothstep(.30,.70, A.g*.40 + B.r*.35 + C.g*.25)); rock *= .82 + .36*fract(vI.x*.618 + .2); rock = mix(rock, vec3(.150,.105,.070), smoothstep(.56,.70, B.b*.6+C.r*.4)*.45); rock *= .80 + D.g*.40; rock = mix(rock, vec3(.30,.32,.31), smoothstep(.70,.80, E.r)*.35*close);
        float high = smoothstep(.58,.82,tx.b); rock = mix(rock, rock*1.75 + .012, high*(.35+.5*B.g)*(1.-cap*.6)); rock *= mix(.50, 1., smoothstep(.22,.60,tx.b)); if (vI.y > .5) rock = mix(rock*.85, vec3(.105,.120,.118)*(.7+C.g*.6), .55);
        float y = vW.y - ${AT.y.toFixed(2)};
        // Salt has come out of it in gray crusts, most of all where the sand was damp, and in lines where it stood for a long time
        float line = 1.-smoothstep(.0,.10, abs(y - .34 - (A.r-.5)*.5 - (B.g-.5)*.12)), crust = smoothstep(.50,.66, B.g*.34 + C.b*.30 + A.b*.24 + D.r*.12 + line*.10 - smoothstep(.3,1.3,y)*.06); vec3 salt = vec3(.52,.51,.47)*(.72 + D.b*.5); float saltK = crust*(.55 + .35*D.g);
        rock = mix(rock, salt, saltK*.82);
        // Sand sticks in everything that lies deep, and on what is level
        float lies = smoothstep(.35,.95,wn.y), sandK = smoothstep(.0,.16, (.50-tx.b)*.62 + lies*.24 + (1.-smoothstep(-.05,.55,y))*.20 + (B.b-.5)*.42 + (C.g-.5)*.40 + (D.b-.5)*.22 - .185 + uCling*(.62 + (B.r-.5)*.8 + cap*.35)); vec3 sand = mix(vec3(.62,.555,.455), vec3(.74,.685,.59), C.r)*(.82 + E.g*.34);
        sandK *= 1. - .75*max(uAll, uLit[int(vI.x+.5)])*sg.r; diffuseColor.rgb = mix(rock, sand, sandK);`,
      roughnessmap_fragment: 'roughnessFactor = mix(mix(.62, .86, B.g), .97, max(sandK, saltK));',
      normal_fragment_maps: /* glsl */`
        { vec3 T = normalize(vT3 - normal*dot(vT3, normal)), Bt = normalize(cross(T, normal)); vec2 e = (tx.rg - .50196)*2.*(1.-cap)*mix(1., .45, sandK); normal = normalize(normal*sqrt(max(.05, 1.-dot(e,e))) + T*e.x + Bt*e.y); normal = bumpN(-vViewPosition, normal, (C.g*.008*cap + D.g*.0009 + E.g*.0005*close + crust*.0010 + sandK*.0012)*(1.-smoothstep(2., 9., dist))); }`,
      // The seams are dark, and so is what lies low
      lights_fragment_end: 'float shut = mix(.35, 1., smoothstep(0., .022, vI.z))*mix(.45, 1., smoothstep(.15,.62,tx.b)); if (vI.y > .5) shut = mix(.25, .85, vI.z); shut = mix(shut, 1., uCling*sandK*.8); reflectedLight.indirectDiffuse *= shut*mix(.62, 1., smoothstep(-.05,.9,y)); reflectedLight.indirectSpecular *= shut; reflectedLight.directDiffuse *= mix(.55, 1., smoothstep(.18,.5,tx.b));',
      emissivemap_fragment: /* glsl */`
        { float k = max(uLit[int(vI.x+.5)], uAll*.92); if (k > .001 || uLive > .001) { float w = texture2D(uNoise, vec2(vU.x*9. - uTime*.10, vU.y*3.+.2)).g, w2 = texture2D(uNoise, vec2(vU.x*31. + uTime*.23, vU.y*7.)).r, run = .55 + .9*smoothstep(.35,.70, w*.65+w2*.35);
          float s = smoothstep(.18,.62,sg.r); vec3 teal = vec3(.10,.86,.80); totalEmissiveRadiance += k*(teal*s*3.4*run + vec3(.65,1.,.96)*pow(s,3.)*1.6*run*k + teal*sg.g*sg.g*.55); totalEmissiveRadiance += uAll*teal*smoothstep(.25,.75,sg.b)*1.1*(.25 + 1.3*smoothstep(.45,.75,w2)); } }`,
    },
  });
}

/** Makes the ring. It stands there from the beginning, in the sand. */
export async function makeStone(level) {
  const r = level.game.renderer, low = level.game.settings.quality === 'low', [a, b] = await Promise.all([picture(STONE, low, r), picture(SIGNS, low, r)]); const m = new THREE.Mesh(build(), stoneMaterial({ uStone: { value: a }, uSigns: { value: b } })); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.noWall = true; level.scene.add(m); return m;
}
