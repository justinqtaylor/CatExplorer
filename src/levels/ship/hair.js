import { Vector2 } from 'three';
import { damp } from '../../core/util.js';

// Long hair floats while nothing has any weight. It is bent in the shader: what hangs below a line at the back of the head turns up round that line, the ends most of all. (The woman at the rack has a ponytail of her own, see strap.js.)

/** y, z: the line it turns round, in meters on somebody who stands upright; z1: from here on back it is hair and not neck; long: from the line to the ends; turn: how far up they go, in radians; wide: how much they spread */
const LONG = { table2: { y: 1.56, z: -0.10, z1: -0.145, long: 0.27, turn: 0.62, wide: 0.95 }, walk1: { y: 1.575, z: -0.10, z1: -0.115, long: 0.14, turn: 1.05, wide: 0.25 } }, n = (x) => x.toFixed(6);

function bend(S, U, o) {
  const M = S.mid.toArray ? S.mid.toArray() : S.mid, mid = `vec3(${M.map(n)})`;
  for (const m of new Set([...S.near, ...S.far].filter((q) => q.kind === 'head' || q.kind === 'opacity').flatMap((q) => [q.m, q.first]))) {
    const own = m._shape || m.onBeforeCompile, key = m._key; m.customProgramCacheKey = () => `${key ? key.call(m) : ''}|hair-${S.who}`;
    m.onBeforeCompile = (s, r) => { own.call(m, s, r); s.uniforms.uHair = U; s.vertexShader = 'uniform vec2 uHair;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 P = transformed*${n(S.size)} + ${mid}; float w = (1. - smoothstep(${n(o.y - 0.045)}, ${n(o.y)}, P.y))*(1. - smoothstep(${n(o.z1)}, ${n(o.z1 + 0.03)}, P.z)); if (w > 0. && uHair.x > .001) { vec2 d = P.yz - vec2(${n(o.y)}, ${n(o.z)}); float l = clamp(-d.x/${n(o.long)}, 0., 1.2), a = uHair.x*w*${n(o.turn)}*(.25 + .75*l + .10*l*sin(uHair.y*.8 - l*3. + P.x*9.)), c = cos(a), k = sin(a); P.yz = vec2(${n(o.y)}, ${n(o.z)}) + vec2(d.x*c - d.y*k, d.x*k + d.y*c); P.x += uHair.x*w*(P.x*${n(o.wide)}*l + .018*l*sin(uHair.y*.6 - l*3.)); transformed = (P - ${mid})/${n(S.size)}; } }`); }; m.needsUpdate = true;
  }
}

export class Hair {
  constructor(crew) { this.list = Object.entries(LONG).filter(([k]) => crew[k]?.f).map(([k, o]) => { const U = { value: new Vector2() }; bend(crew[k].f.S, U, o); return U; }); this.t = 0; }
  /** k: how much of everybody floats, from 0 to 1. Up it goes slowly, and it falls a little faster */
  update(dt, k) { this.t += dt; for (const U of this.list) U.value.set(damp(U.value.x, k, k > U.value.x ? 1.1 : 3.5, dt), this.t); }
}
