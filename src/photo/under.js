import * as THREE from 'three';
import { SEA, outAt } from '../levels/beach/layout.js';

// Things that stand in the sea: piers, posts, blocks, the hulls of boats. The water is painted over the picture and knows only how deep the ground lies, so without this they would look like glass.
// They are drawn once by themselves before the picture, and the water looks up which of them is behind it, how far down, and in what color.

const LAYER = 7, NEAR = 140;
/** What the shader of the sea reads. uUnR: the turn of the camera. uUnP: from a point on the screen back to the way it lies in. */
export const under = { uUnC: { value: null }, uUnD: { value: null }, uUnP: { value: new THREE.Matrix4() }, uUnR: { value: new THREE.Matrix4() }, uUnS: { value: new THREE.Vector4(1, 1, 1, 1) }, uUnOn: { value: 0 }, /** the height below which the picture leaves these things out */ uCut: { value: -1e6 } };

export const GLSL_UNDER = /* glsl */`
uniform sampler2D uUnC, uUnD; uniform mat4 uUnP, uUnR; uniform vec4 uUnS; uniform float uUnOn, uCut;
/** The nearest of those things at s on the screen, seen from the camera, in the directions of the world. w is 0 if there is none. */
vec4 underAt(vec2 s){ float z = texture2D(uUnD, s).r; if (z > .999999) return vec4(0.); vec4 q = uUnP*vec4(s*2.-1., z*2.-1., 1.); return vec4(mat3(uUnR)*(q.xyz/q.w), 1.); }`;

const NEVER = -1e6;
/** The same material, but nothing of it is drawn below uCut. The sea paints that part, bent and tinted; what the picture itself shows there is the ground behind it. */
function twin(m) {
  const k = new m.constructor(), data = m.userData; m.userData = {}; k.copy(m); m.userData = k.userData = data; k._key = () => m.customProgramCacheKey() + '|cut';
  k._shape = (s, r) => { m._shape?.call(m, s, r); s.uniforms.uCut = under.uCut; s.fragmentShader = 'uniform float uCut;\n' + s.fragmentShader.replace(/void main\(\)\s*\{/, (t) => t + ' if (vGIp.y < uCut) discard;'); }; return k;
}

export class Under {
  constructor(level) { this.level = level; this.target = null; this.known = new WeakSet(); this.twins = new Map(); this.n = 0; level.scene.updateMatrixWorld(true); this.#look(); }
  /** Finds everything that reaches into the sea. */
  #look() {
    const { level } = this, box = new THREE.Box3(), one = new THREE.Box3(), m = new THREE.Matrix4(), size = new THREE.Vector3(), H = level.heightAt, skip = /beach|leaf|fur|print|flock|canal|coast/; // coast: the scanned rocks along the shore, see ground.js. They look right without it, and with it there was a dark, striped foot under the edge of the water
    const wet = (b) => { if (b.min.y > SEA - 0.12 || b.max.y < SEA - 9) return false; b.getSize(size); if (size.x > 400 || size.z > 400) return false; const n = Math.min(8, 1 + Math.ceil(Math.max(size.x, size.z) / 3)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const x = b.min.x + (size.x * i) / n, z = b.min.z + (size.z * j) / n; if (outAt(x, z) > -14 && H(x, z) < SEA - 0.35) return true; } return false; };
    level.scene.traverse((o) => {
      if (o.isLight) o.layers.enable(LAYER); if (!o.isMesh || this.known.has(o) || o.count === 0) return; this.known.add(o); if (o.isSkinnedMesh || !o.geometry?.attributes?.position || Array.isArray(o.material)) return; const mat = o.material; if (!mat.isMeshStandardMaterial || mat.transparent || skip.test(mat.customProgramCacheKey())) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); let hit = false; if (o.isInstancedMesh) { for (let i = 0; i < o.count && !hit; i += Math.max(1, o.count >> 5)) { o.getMatrixAt(i, m); hit = wet(one.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld))); } } else hit = wet(box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
      if (!hit) return; if (!this.twins.has(mat)) this.twins.set(mat, twin(mat)); o.material = this.twins.get(mat); o.layers.enable(LAYER);
    });
  }
  /** Draws them as the camera sees them now, a little coarser than the picture. */
  draw(r, cam) {
    const p = cam.position, U = under; if (++this.n === 60 || this.n === 900) this.#look(); /* some come in late */ U.uUnOn.value = 0; U.uCut.value = NEVER; if (this.off || outAt(p.x, p.z) < -NEAR) return; const s = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.ceil(s.x * 0.75), h = Math.ceil(s.y * 0.75);
    if (!this.target) { this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); U.uUnC.value = this.target.texture; U.uUnD.value = this.target.depthTexture; } else if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const sm = r.shadowMap, auto = sm.autoUpdate, need = sm.needsUpdate, mask = cam.layers.mask, scene = this.level.scene, bg = scene.background; sm.autoUpdate = sm.needsUpdate = false; cam.layers.set(LAYER); scene.background = null; r.setRenderTarget(this.target); r.clear(); r.render(scene, cam); const any = r.info.render.calls > 0;
    r.setRenderTarget(null); scene.background = bg; cam.layers.mask = mask; sm.autoUpdate = auto; sm.needsUpdate = need; if (!any) return; U.uUnOn.value = 1; U.uCut.value = SEA + this.level.tide.y - 0.3; U.uUnP.value.copy(cam.projectionMatrixInverse); U.uUnR.value.copy(cam.matrixWorld); const e = cam.projectionMatrix.elements; U.uUnS.value.set(s.x, s.y, e[0] * 0.5, e[5] * 0.5);
  }
  dispose() { this.target?.depthTexture.dispose(); this.target?.dispose(); under.uUnOn.value = 0; under.uCut.value = NEVER; }
}
