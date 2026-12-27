import * as THREE from 'three';
import { rng, TAU } from '../core/util.js';
import { shared, patch, GLSL_FIELD, GLSL_GRASS, GLSL_WIND, FOLIAGE_NORMAL, translucency } from './materials.js';

/**
 * Endless-looking grass: a fixed set of blades that wraps around the camera. Every blade reads its
 * height and length from the terrain data, bends in the wind and parts around the cat and her buddies.
 */
export function makeGrass({ count, tile, width, segments = 3, inner = 0 }) {
  const R = rng(tile * 7 + 1), g = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
  for (let i = 0; i < segments; i++) { const y = i / segments; pos.push(-1, y, 0, 1, y, 0); }
  pos.push(0, 1, 0);
  for (let i = 0; i < segments - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const a = (segments - 1) * 2; idx.push(a, a + 1, a + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0), 3)); g.setIndex(idx);
  const off = new Float32Array(count * 4), rnd = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    off[i * 4] = R() * tile; off[i * 4 + 1] = R() * tile; off[i * 4 + 2] = R() * TAU; off[i * 4 + 3] = R.range(0.6, 1.35);
    for (let k = 0; k < 4; k++) rnd[i * 4 + k] = R();
  }
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4)); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  g.instanceCount = count;

  const center = { value: new THREE.Vector2() };
  const mat = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.78, envMapIntensity: 0.8 }), {
    key: 'grass' + tile,
    uniforms: { ...shared, uCenter: center },
    vertHead: `attribute vec4 aOff; attribute vec4 aRnd; uniform vec2 uCenter; uniform vec3 uCat; uniform vec4 uPals[2]; uniform sampler2D uNoise; varying vec3 vCol; varying vec2 vBl; ${GLSL_FIELD}${GLSL_GRASS}${GLSL_WIND}`,
    vertReplace: {
      beginnormal_vertex: 'vec3 objectNormal = vec3(0.,1.,0.);',
      begin_vertex: `
        const float T = ${tile.toFixed(1)};
        vec2 base = aOff.xy + T*floor((uCenter - aOff.xy)/T + .5);
        float dc = length(base - uCenter)/(T*.5);
        float camD = distance(base, cameraPosition.xz);
        vec4 fd = fieldAt(base);
        float len = fd.g * aOff.w * .235 * (1.-smoothstep(.72,1.,dc)) ${inner ? `* smoothstep(${(inner * 0.55).toFixed(1)}, ${inner.toFixed(1)}, camD)` : ''};
        len *= smoothstep(.35, 1.5, distance(vec3(base.x, fd.r, base.y), cameraPosition));
        float wd = ${width.toFixed(4)} * (1. + camD*.035) * (1.-position.y*position.y*.85) * (.7+aRnd.x*.6);
        if (len < .035) wd = 0.;
        vec2 dir = vec2(cos(aOff.z), sin(aOff.z));
        vec2 lean = vec2(-dir.y, dir.x)*(aRnd.y*.55+.12) + windAt(base)*(.55+aRnd.z*.4);
        vec2 away = base - uCat.xz; float ad = length(away);
        float press = smoothstep(.55, .12, ad) * smoothstep(.6, .1, abs(uCat.y - fd.r));
        lean += away/max(ad,.05)*press*1.5; len *= 1.-press*.45;
        // and round whoever is with her, who is smaller, so it has to lie flatter there
        for (int i = 0; i < 2; i++) if (uPals[i].w > 0.) { away = base - uPals[i].xz; ad = length(away); press = smoothstep(.6, .16, ad) * smoothstep(.6, .1, abs(uPals[i].y - fd.r)) * uPals[i].w; lean += away/max(ad,.05)*press*1.4; len *= 1.-press*.66; }
        float yy = position.y;
        vec3 transformed = vec3(base.x + dir.x*position.x*wd + lean.x*yy*yy*len, fd.r + yy*len*(1.-dot(lean,lean)*.12) - .01, base.y + dir.y*position.x*wd + lean.y*yy*yy*len);
        vec3 tint = grassTint(base, uNoise);
        float dry = step(.93, aRnd.w);
        tint = mix(tint, vec3(.36,.31,.12), dry*.55) * (.86+aRnd.x*.30);
        vBl = position.xy; vCol = tint * mix(${inner ? '.72, 1.12' : '.42, 1.32'}, yy) + vec3(.045,.05,.0)*yy*yy;
        vNormal = normalize(normalMatrix * normalize(vec3(dir.y*(aRnd.x-.5)*.9 + lean.x*.25, 1., -dir.x*(aRnd.x-.5)*.9 + lean.y*.25)));`,
    },
    fragHead: 'varying vec3 vCol; varying vec2 vBl; uniform vec3 uSun;',
    fragReplace: { normal_fragment_begin: FOLIAGE_NORMAL },
    frag: { color_fragment: 'float rib = abs(vBl.x); diffuseColor.rgb = vCol * (mix(1.14, .84, smoothstep(.0,.9,rib)) + smoothstep(.16,.02,rib)*.13) * (.96+.08*sin(vBl.y*38.));', lights_fragment_end: translucency(2.2) },
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false; m.receiveShadow = true;
  const f = new THREE.Vector3();
  m.follow = (camera) => { camera.getWorldDirection(f); f.y = 0; f.normalize(); center.value.set(camera.position.x + f.x * tile * 0.33, camera.position.z + f.z * tile * 0.33); };
  return m;
}
