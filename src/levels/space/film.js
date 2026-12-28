import * as THREE from 'three';

/** The film of the ship, for everything outside her: the same curve as on board, see levels/ship/picture.js. */
export function film(r) { const C = THREE.ShaderChunk; C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, 'vec3 CustomToneMapping( vec3 color ) { vec3 x = clamp(AgXToneMapping(color), 0., 1.); x = pow(x, vec3(1.28))*1.12; float l = dot(x, vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l), x, 1.14), 0., 1.); }'); r.toneMapping = THREE.CustomToneMapping; }
