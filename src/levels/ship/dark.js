import * as THREE from 'three';
import { smooth } from '../../core/util.js';

/** A soft dark patch on the floor under everybody, because the light of the room was worked out without them. It fades as they rise */
export class Dark {
  constructor(scene, max) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.how = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute vec4 at, how; varying vec2 vU; varying float vK; void main(){ vU = position.xz; vK = at.w; vec2 p = position.xz*how.xy, s = vec2(sin(how.z), cos(how.z)); gl_Position = projectionMatrix*viewMatrix*vec4(at.x + p.x*s.y + p.y*s.x, at.y + .004, at.z - p.x*s.x + p.y*s.y, 1.); }', fragmentShader: 'varying vec2 vU; varying float vK; void main(){ float r = dot(vU, vU); if (r > 1.) discard; float k = pow(1. - r, 1.6)*vK; gl_FragColor = vec4(vec3(1. - k*vec3(.60, .64, .66)), 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 2; scene.add(this.m);
  }
  start() { this.n = 0; }
  add(s) { const i = this.n++ * 4, f = s.f, sit = s.P.sit, k = smooth(1.1, 0, f.rise); this.at.array.set([f.pos.x + Math.sin(f.yaw) * (sit != null ? 0.18 : 0), s.floor, f.pos.z + Math.cos(f.yaw) * (sit != null ? 0.18 : 0), k * (sit != null && sit > 0 ? 0.75 : 1)], i); this.how.array.set([sit != null ? 0.42 : 0.40, sit != null ? 0.52 : 0.36, f.yaw, 0], i); }
  end() { this.m.geometry.instanceCount = this.n; this.m.visible = this.n > 0; this.at.needsUpdate = this.how.needsUpdate = true; }
}
