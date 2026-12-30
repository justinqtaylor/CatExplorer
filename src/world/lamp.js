import * as THREE from 'three';

// One small light that moves about: the orb that goes around her (entities/orb.js). It is none of the lights of three.js, because their number is written into every shader, and it throws no shadow.
// Instead every material works it out by itself, per pixel, on top of whatever light its level has, saved or not. As long as it is off (reach 0), that is one comparison.
// So that it does not shine through walls, the orb feels its way around: uLampW says for SIDES directions how far the next wall is at the height of the orb, and what stands behind that stays as it was.
// Whoever has not got the orb pays nothing at all: until light() has been called, no shader knows of it.

export const SIDES = 64;
const wall = new THREE.DataTexture(new Uint8Array(SIDES).fill(255), SIDES, 1, THREE.RedFormat); wall.wrapS = THREE.RepeatWrapping; wall.magFilter = wall.minFilter = THREE.LinearFilter; wall.unpackAlignment = 1; wall.needsUpdate = true;
/** uLamp: where it is, and how far it reaches. uLampC: its color, as the brightness of a white wall a meter away */
export const LAMP = { uLamp: { value: new THREE.Vector4(0, -99, 0, 0) }, uLampC: { value: new THREE.Vector3() }, uLampW: { value: wall } };
export const lamp = { on: false, walls: wall.image.data };

/** lampTo: how much of it arrives over the way v, which leads from a place to the lamp. lampAt: on a surface that faces n, a little around the edge as well, or it would look hard. lampShine: what a smooth one throws back (above the orb a wall may lean back, as rocks do) */
export const GLSL_LAMP = /* glsl */`
uniform vec4 uLamp; uniform vec3 uLampC; uniform sampler2D uLampW;
float lampTo(vec3 v){ float q = dot(v, v), R = uLamp.w*uLamp.w; if (q >= R) return 0.; float k = 1. - q/R, w = texture2D(uLampW, vec2(atan(-v.x, -v.z)*.15915494 + .5, .5)).r*uLamp.w; return k*k/(q + .45)*(1. - smoothstep(w + .08, w + .5, length(v.xz) + min(v.y, 0.)*.7)); }
vec3 lampAt(vec3 p, vec3 n){ vec3 v = uLamp.xyz - p; float k = lampTo(v); return k > 0. ? uLampC*k*max((dot(n, v)*inversesqrt(dot(v, v)) + .25)*.8, 0.) : vec3(0.); }
vec3 lampShine(vec3 p, vec3 n, vec3 v, float ro, vec3 f0){ vec3 w = uLamp.xyz - p; float k = lampTo(w); if (k <= 0.) return vec3(0.); w = normalize(w); vec3 h = normalize(w + v); float a = max(ro*ro, .02), a2 = a*a, nh = max(dot(n, h), 0.), d = nh*nh*(a2 - 1.) + 1.; return uLampC*k*max(dot(n, w), 0.)*min(a2/(d*d), 40.)*.25/max(dot(h, w), .1)*(f0 + (1. - f0)*pow(1. - max(dot(v, h), 0.), 5.)); }`;

// In a standard material: as one more light, so that fur, skin, glaze and wet stones answer to it in their own way
const HEAD = GLSL_LAMP + '\n', MAIN = /* glsl */`
#if defined( RE_Direct )
  if (uLamp.w > 0.) { vec3 lampV = (viewMatrix*vec4(uLamp.xyz, 1.)).xyz + vViewPosition; float lampK = lampTo(lampV*mat3(viewMatrix)); if (lampK > 0.) {
    IncidentLight lampL; lampL.color = uLampC*lampK*PI; lampL.direction = normalize(lampV); lampL.visible = true; RE_Direct(lampL, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    float lampN = dot(geometryNormal, lampL.direction); reflectedLight.directDiffuse += lampL.color*(max((lampN + .25)*.8, 0.) - max(lampN, 0.))*BRDF_Lambert(material.diffuseColor); } }
#endif
`;
function lit(s) {
  if (s.uniforms.uLamp || !/#include <lights_fragment_end>/.test(s.fragmentShader)) return; Object.assign(s.uniforms, LAMP);
  s.fragmentShader = HEAD + s.fragmentShader.replace('#include <lights_fragment_end>', MAIN + '#include <lights_fragment_end>');
}

let mine = null;
/**
 * From now on every standard material knows of the lamp. Called before a level is built, and once more when it stands: some of them change the materials for their own light in between (photo/light.js, market/light.js, ship/light.js), and this goes on top of that.
 * Shaders with a light of their own ask for `lamp.on` when they are made, see `knows`.
 */
export function light(scene) {
  lamp.on = true; const P = THREE.MeshStandardMaterial.prototype, a = Object.getOwnPropertyDescriptor(P, 'onBeforeCompile'), b = Object.getOwnPropertyDescriptor(P, 'customProgramCacheKey'); if (a?.get && a.get === mine) return;
  // Under the same names as in photo/light.js, so that whoever wraps this once more finds everything in its place
  Object.defineProperty(P, 'onBeforeCompile', { configurable: true, get() { const own = a?.get ? a.get.call(this) : this._shape; return (s, r) => { own?.call(this, s, r); lit(s); }; }, set(f) { this._shape = f; } });
  Object.defineProperty(P, 'customProgramCacheKey', { configurable: true, get() { const own = b?.get ? b.get.call(this) : null; return () => 'lamp|' + (own ? own() : this._key ? this._key.call(this) : this._shape ? this._shape.toString() : ''); }, set(f) { this._key = f; } });
  mine = Object.getOwnPropertyDescriptor(P, 'onBeforeCompile').get; scene?.traverse((o) => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial) m.needsUpdate = true; }); // a few have been drawn already, for pictures of the rooms
}
/** For a shader material that has `#ifdef LAMP` in it. */
export function knows(m) { if (lamp.on) { m.defines = { ...m.defines, LAMP: 1 }; Object.assign(m.uniforms, LAMP); } return m; }
