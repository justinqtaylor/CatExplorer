import * as THREE from 'three';
import { lit } from './air.js';
import { CUT, FLUFF, LINES, LOOK } from './seedform.js';

// What the seed heads, the pale flowers and the moths are made of here, in the light of Matti’s World. Their shapes are in seedform.js.
export { GLOBE, TALL, flyer, moth, seedHead, speedwell, tuft } from './seedform.js';

// ---- What they are made of ----
/** The same for both materials: how far each plant has opened, how it moves in the wind, and that it bends away from the cat. uForm: does it grow out of the ground (0, 1), how much the wind moves it, how much light it has kept. */
const OPEN = /* glsl */`float age = uTime - birth - tone.z*1.6; vOpen = smoothstep(0., 3.4, age - uForm.x*1.1); `;
const VERT_HEAD = 'attribute vec3 pos2, nor2; attribute vec4 tone; attribute float birth; varying vec4 vTone; varying vec2 vU; varying float vOpen, vPulse; uniform float uTime; uniform vec4 uForm; uniform vec3 uCatB, uCatW;';
const VERT = /* glsl */`vTone = tone; vU = uv; vPulse = exp(-max(age - 2.5, 0.)*.22)*step(-900., birth); transformed = mix(pos2, position, vOpen);
  if (tone.y > 4.5 && uForm.x < 0.) transformed.y += abs(position.x)*sin(uTime*31. + instanceMatrix[3].x*7.)*1.25;
  if (uForm.x > 0.) transformed *= smoothstep(0., 1.7, uTime - birth);
  { mat4 toB = uToBall*toW; vec3 root = toB[3].xyz, d = root - uCatB, n = normalize(root); float q = uTime*1.25 + dot(root, vec3(.21,.17,.19)), up = dot(d, n); transformed.xz += vec2(sin(q) + .45*sin(q*2.6 + 1.), .7*cos(q*.83) + .3*sin(q*3.1))*tone.w*uForm.y;
    if (uForm.x > 0. && abs(up) < .4) { d -= n*up; d -= uCatW*clamp(dot(d, uCatW), -.22, .22); float l = length(d), k = smoothstep(.27, .07, l); if (k > 0.) { float s2 = dot(toB[0].xyz, toB[0].xyz); vec3 away = transpose(mat3(toB))*(d/max(l, .01))/s2*sqrt(s2); transformed.xz += away.xz*k*.10*smoothstep(0., .06, position.y); transformed.y *= 1. - .62*k; } } }`;
const uniforms = (form, cat) => ({ uForm: { value: new THREE.Vector4(...form) }, uCatB: cat.at, uCatW: cat.way });
const HEAD = 'varying vec4 vTone; varying vec2 vU; varying float vOpen, vPulse; vec3 through; uniform vec4 uForm;';
/** By day one does not see that they glow */
const GLOW = 'float dark_ = 1. - dayAt(lE); ';

/** Stalks, leaves, flowers, moths. `blue`: the small ones that grow in her tracks */
export const greenMaterial = (form, cat, blue) => lit(new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide, alphaToCoverage: true }), blue ? 'speedwell' : 'bloom', { uniforms: uniforms(form, cat), vertHead: VERT_HEAD, norm: `${OPEN} objectNormal = normalize(mix(nor2, normal, vOpen));`, vert: VERT, head: HEAD + CUT,
  color: LOOK(blue), thin: 'through',
  after: `{ ${GLOW} float k = vTone.y > .5 && vTone.y < 1.5 ? 1. : vTone.y > 1.5 && vTone.y < 2.5 ? .8 : vTone.y < .5 && uForm.x > 0. ? .045 : vTone.y > 4.5 ? 1. : 0.; gl_FragColor.rgb += vec3(1.,.80,.52)*dark_*vOpen*k*uForm.z*(.35 + .65*vTone.x)*(1. + 8.*vPulse); }\n` });

/** The globes, and what flies away from them: nets of fine hairs, which one sees through. Close by they are lines, from further away the average of them. */
export const fluffMaterial = (form, cat) => { const m = lit(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, transparent: true, depthWrite: false }), 'fluff', { uniforms: uniforms(form, cat), vertHead: VERT_HEAD, norm: `${OPEN} objectNormal = normalize(mix(nor2, normal, vOpen));`, vert: VERT,
  head: `${HEAD} ${LINES}`,
  color: FLUFF, thin: 'through', bump: 'normal = normalize(mix(normal, normalize(vUpV), .45));',
  after: `{ ${GLOW} gl_FragColor.rgb += vec3(1.,.74,.42)*dark_*vOpen*uForm.z*(vTone.y < .5 ? .8 : 1.); }\n` }); m.forceSinglePass = true; return m; };
