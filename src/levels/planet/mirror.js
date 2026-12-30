import * as THREE from 'three';
import { R } from './ball.js';
import { world } from './air.js';

const V = THREE.Vector3, E = new V(), T = new V(), U = new V(), N = new V(), P = new V(), cam = new THREE.PerspectiveCamera(), m4 = new THREE.Matrix4(), clear = new THREE.Color(), size = new THREE.Vector2();

/** What stands around the water, seen from under it: a second small picture, taken from the other side of the surface. The water looks into it, see ground.js. Only while there is water near enough to see anything in it. */
export class Mirror {
  constructor(level) { this.level = level; this.uniforms = { uShore: { value: null }, uShoreM: { value: new THREE.Matrix4() }, uShoreOn: { value: 0 } }; this.scale = 0.5; this.coats = new Map(); }
  /** The hairs of the cat and the long coats of her buddies. In the water nobody sees them, and they are half of all triangles. */
  fur(model) { if (this.of !== model) { this.of = model; this.hairs = []; model?.group.traverse((o) => { if (o.geometry?.isInstancedBufferGeometry) this.hairs.push(o); }); } const G = this.level.game; return this.clear ? this.hairs : [...this.hairs, ...this.coat(G.pup), ...this.coat(G.kevin)]; }
  /** The strands lie over a body that has the same colors, and only the body throws a shadow. On the salt (`clear`) one would see that they are missing. */
  coat(b) { if (!b?.on || !b.group) return []; if (!this.coats.has(b.group)) { const L = []; b.group.traverse((o) => { if (o.isSkinnedMesh && !o.castShadow) L.push(o); }); if (!L.length) return L; this.coats.set(b.group, L); } return this.coats.get(b.group); }
  /** `on`: is there any water in sight. `hide`: what must not be in the picture. */
  draw(renderer, camera, on, hide) {
    const u = this.uniforms; if (!on) { u.uShoreOn.value = 0; return; } hide = [...hide, ...this.fur(this.level.cat.model)]; renderer.getDrawingBufferSize(size); const w = Math.max(64, Math.round(size.x * this.scale)), h = Math.max(64, Math.round(size.y * this.scale)); if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); u.uShore.value = this.rt.texture; } else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    // The plane that touches the water right under the camera, and the camera on the other side of it
    const f = this.level.frame, eye = world.uEye.value, high = eye.length() - R; f.hereWay(N.copy(eye).normalize(), N); camera.updateMatrixWorld(); E.setFromMatrixPosition(camera.matrixWorld).addScaledVector(N, -2 * high); T.set(0, 0, -1).transformDirection(camera.matrixWorld).reflect(N); U.set(0, 1, 0).transformDirection(camera.matrixWorld).reflect(N).negate();
    cam.position.copy(E); cam.up.copy(U); cam.lookAt(P.copy(E).add(T)); cam.fov = Math.min(100, camera.fov * 1.22); cam.aspect = camera.aspect; cam.near = 0.1; cam.far = 260; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); m4.copy(world.uToBall.value).invert(); u.uShoreM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(m4);
    const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, due = renderer.shadowMap.needsUpdate, a = renderer.getClearAlpha(), seen = hide.map((o) => o.visible); renderer.getClearColor(clear); hide.forEach((o) => (o.visible = false)); renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false; /* the shadows are drawn once, for the real picture */ renderer.setClearColor(0, 0); world.uMirror.value = 1; renderer.setRenderTarget(this.rt); renderer.clear(); this.level.things.plain(true); renderer.render(this.level.scene, cam); this.level.things.plain(false); renderer.setRenderTarget(was); world.uMirror.value = 0; renderer.setClearColor(clear, a); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = due; hide.forEach((o, i) => (o.visible = seen[i])); u.uShoreOn.value = 1;
  }
}
