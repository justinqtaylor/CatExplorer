import * as THREE from 'three';
import { smooth } from '../../../core/util.js';
import { shared } from '../../../world/materials.js';
import { CELLS, KIND } from '../grown.js';
import { T } from '../tile.js';
import { HUE } from './gate.js';

// The light of the ring on the leaves beside it. The same leaves once more, in the same places, but only with the little that the ring adds to them. Whoever is more than some fifteen metres away sees nothing of it.

/** How far its light reaches. */
const R = 3.4, C2 = CELLS * CELLS, OWN = HUE.replace(/\b(bow|h2|n2)\b/g, 'sh_$1');
/** The leaves as they are, up to the point where the sun would come in: instead of that, the light of the ring. */
function lit(mat, uniforms) {
  const m = mat.clone(), key = mat.customProgramCacheKey(); Object.assign(m, { transparent: true, depthWrite: false, alphaToCoverage: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation }); m.customProgramCacheKey = () => key + '|shine';
  m.onBeforeCompile = (s, r) => {
    mat.onBeforeCompile(s, r); Object.assign(s.uniforms, uniforms); s.vertexShader = 'varying vec3 vShine; uniform vec3 uRing;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vShine = (modelMatrix*instanceMatrix*vec4(transformed, 1.)).xyz - uRing;');
    s.fragmentShader = `varying vec3 vShine; uniform vec3 uRing; uniform float uShine, uNow; ${OWN}\n` + s.fragmentShader.slice(0, s.fragmentShader.indexOf('#include <lights_physical_fragment>')).replace(/void main\(\)\s*\{/, (t) => `${t} if (dot(vShine, vShine) > ${(R * R).toFixed(3)}) discard;`) + `
      { vec3 q = vShine; float r = length(q), t = uNow, a = sh_n2(q.xz*2.1 + vec2(t*.21, q.y*1.7 + t*.14)), b = sh_n2(q.zx*3.3 - vec2(t*.17, q.y*1.3 - t*.23)), net = pow(1. - abs(a - b), 8.); vec3 c = sh_bow(abs(fract(.05 + r*.45 + a*.22 - t*.013)*2. - 1.));
        float face = .4 + .6*abs(dot(normal, normalize((viewMatrix*vec4(-q, 0.)).xyz))); gl_FragColor = vec4(mix(diffuseColor.rgb, vec3(.35), .35)*c*pow(1. - r/${R.toFixed(2)}, 1.3)*(.22 + 1.05*net)*face*uShine, 0.); } }`;
  }; return m;
}

export class Shine {
  constructor(level, gate, lum = 1) {
    this.level = level; this.gate = gate; this.lum = lum; this.turn = -1; const G = (this.group = new THREE.Group()), made = new Map(); this.u = { uRing: { value: new THREE.Vector3(gate.x, gate.y + 0.6, gate.z) }, uShine: { value: 0 }, uNow: shared.uTime };
    // Only bushes. All of them are there from the beginning, though most stay empty: so the graphics card knows them before she comes here
    this.sets = (level.flora?.sets || []).filter((s) => s.kind < KIND.grape && !s.from).map((s) => { if (!made.has(s.mat)) made.set(s.mat, lit(s.mat, this.u)); const m = new THREE.InstancedMesh(s.geo, made.get(s.mat), 24); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 3; m.userData.noWall = true; G.add(m); return { kind: s.kind, m }; }); level.scene.add(G);
  }
  /** Which bushes stand so near to it. Again whenever a square of the ground has come or gone. */
  #find() {
    const { x, z } = this.gate, L = this.level.terrain, near = R + 1.7; for (const s of this.sets) s.m.count = 0;
    for (let j = Math.floor((z - near) / T); j <= Math.floor((z + near) / T); j++) for (let i = Math.floor((x - near) / T); i <= Math.floor((x + near) / T); i++) { const g = L.at(i, j)?.grown; if (!g) continue; for (const s of this.sets) for (let q = g.at[s.kind * C2]; q < g.at[(s.kind + 1) * C2] && s.m.count < 24; q++) if (Math.hypot(g.m[q * 16 + 12] - x, g.m[q * 16 + 14] - z) < near) s.m.instanceMatrix.array.set(g.m.subarray(q * 16, q * 16 + 16), 16 * s.m.count++); }
    for (const s of this.sets) s.m.instanceMatrix.needsUpdate = true;
  }
  /** `seen`: is the ring in the picture at all? */
  update(cam, seen) {
    const g = this.gate, k = seen ? smooth(16, 9, Math.hypot(cam.position.x - g.x, cam.position.z - g.z)) : 0; this.group.visible = k > 0; if (!k) return; const n = this.level.flora.turn; if (n !== this.turn) { this.turn = n; this.#find(); } this.u.uShine.value = this.lum * k * (1 + g.wide * 0.6 + g.flash * 1.5);
  }
}
