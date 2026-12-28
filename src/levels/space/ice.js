import * as THREE from 'three';

// Lumps of ice from a small comet. Each is a ball from which slices have been broken off, with rounded edges, and a rough skin of frost where it has been lying in the light. Where it is freshly broken one looks a little way into it.

const V = THREE.Vector3;
/** Numbers that are the same every time */
export const dice = (s) => () => { s = (s * 16807) % 2147483647; return (s & 0xffffff) / 0x1000000; };
const HEAD = /* glsl */`varying vec3 vO; uniform mat3 normalMatrix;
float h3(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0., k = .5; for (int i = 0; i < 4; i++) { a += k*n3(p); p = p*2.13 + 7.1; k *= .5; } return a; }
float frost;`;
let mat = null;
function skin() {
  if (mat) return mat; mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <map_fragment>', /* glsl */`
      vec3 q = vO*2.1 + 3.; frost = smoothstep(.44, .64, fbm(q*1.6) + .10*(n3(vO*38.) - .5)); float deep = fbm(vO*3.2 + normalize(vViewPosition)*.35), crack = smoothstep(.045, .0, abs(fbm(vO*2.6 + 9.) - .47))*(1. - frost);
      vec3 clear = mix(vec3(.10, .19, .24), vec3(.34, .50, .56), smoothstep(.3, .7, deep)); diffuseColor.rgb = mix(clear + crack*.45, vec3(.80, .84, .86)*(.82 + .3*n3(vO*60.)), .08 + .92*frost); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.23, .20, .17), smoothstep(.60, .78, fbm(vO*1.7 + 20.))*.55); // some of the dust of the comet is still in it`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.16, .88, frost);').replace('#include <normal_fragment_maps>', /* glsl */`{ float e = .012, k = mix(.05, .5, frost); vec3 p = vO*17.; vec3 g = vec3(n3(p + vec3(e*17., 0., 0.)), n3(p + vec3(0., e*17., 0.)), n3(p + vec3(0., 0., e*17.))) - n3(p); vec3 b = normalMatrix*(g/(e*17.)); b -= normal*dot(b, normal); normal = normalize(normal - b*k*.55*smoothstep(26., 6., length(vViewPosition))); }`)
      .replace('#include <emissivemap_fragment>', '{ float f = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 2.5); totalEmissiveRadiance = vec3(.10, .17, .20)*(1. - frost)*(.10 + .30*f); } // the light goes around inside it');
  }; return mat;
}
/** A lump, `r` meters from the middle to its farthest corner */
export function lump(r, seed) {
  const R = dice(seed * 7919 + 13), g = new THREE.SphereGeometry(1, 56, 36), a = g.attributes.position, cut = Array.from({ length: 15 }, () => { const z = R() * 2 - 1, u = R() * 6.2832, s = Math.sqrt(1 - z * z); return [new V(Math.cos(u) * s, z, Math.sin(u) * s), 0.60 + R() * 0.32]; }), d = new V(), long = new V(1, 0.72 + R() * 0.2, 0.66 + R() * 0.24), w = [R() * 6, R() * 6, R() * 6], N = new Float32Array(a.count * 3), at = (p, out) => { let m = 0; for (const [n, h] of cut) { const c = p.dot(n); if (c > 0.05) m += Math.pow(c / h, 34); } let q = Math.min(1.02, Math.pow(m + 1e-9, -1 / 34)); q *= 1 + 0.022 * Math.sin(p.x * 9 + w[0]) * Math.sin(p.y * 8 + w[1]) + 0.014 * Math.sin(p.z * 19 + w[2]) * Math.sin(p.x * 17 + w[1]); return out.copy(p).multiplyScalar(q * r).multiply(long); }, t = new V(), b = new V(), p0 = new V(), p1 = new V(), p2 = new V(), e = 0.012;
  for (let i = 0; i < a.count; i++) { d.fromBufferAttribute(a, i).normalize(); at(d, p0); t.set(-d.z, 0, d.x); if (t.lengthSq() < 1e-5) t.set(1, 0, 0); t.normalize(); b.crossVectors(d, t).normalize(); at(p1.copy(d).addScaledVector(t, e).normalize(), p1); at(p2.copy(d).addScaledVector(b, e).normalize(), p2); a.setXYZ(i, p0.x, p0.y, p0.z); p1.sub(p0); p2.sub(p0); p1.cross(p2).normalize(); if (p1.dot(d) < 0) p1.negate(); p1.toArray(N, i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.deleteAttribute('uv'); g.computeBoundingSphere(); const m = new THREE.Mesh(g, skin()); m.castShadow = m.receiveShadow = true; return m;
}
