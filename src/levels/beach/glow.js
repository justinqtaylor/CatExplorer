import * as THREE from 'three';
import { shared } from '../../world/materials.js';

// A soft light round something small, so that she can see from far off where it is. It faces the camera, it never gets smaller on the screen than a certain size, and it swells and sinks slowly.
// Close by it is only a rim, so that the thing itself stays clear. It lies a little in front of what it belongs to, or, with `look`, shines through every bush, but not through a house or a hill, and never over the cat. Its lower half lies flat on the ground, or the ground would cut it off.

export const GOLD = [2.4, 1.25, 0.12], GREEN = [0.35, 2.0, 0.55];
const VS = /* glsl */`uniform vec3 uSize; varying vec2 vP; varying float vFar; void main(){ vec4 v = viewMatrix*vec4(modelMatrix[3].xyz, 1.); vec3 up = (viewMatrix*vec4(0., 1., 0., 0.)).xyz; float d = length(v.xyz), r = max(uSize.x, d*uSize.y), h = dot(v.xyz, up); vP = position.xy; vFar = smoothstep(5., 16., d); v.xy += position.xy*r; float g = dot(v.xyz, up); if (h < 0. && g < h) v.xyz *= max(.3, h/g); v.xyz *= 1. - min(uSize.z, max(d - 4.6, d*.12))/d; gl_Position = projectionMatrix*v; }`;
const FS = /* glsl */`uniform vec3 uColor; uniform vec2 uHow; uniform float uTime; varying vec2 vP; varying float vFar; void main(){ float r = length(vP); if (r > 1.) discard; float beat = .72 + .28*sin(uTime*2.6 + uHow.y), rim = smoothstep(.08, .42, r)*pow(1. - r, 1.5)*1.7, full = pow(1. - r, 1.9); gl_FragColor = vec4(uColor, min(.92, mix(rim, full*1.15, vFar)*beat*uHow.x)); }`;
let quad = null, n = 0;

export class Glow {
  /** `r`: how wide in meters. `least`: how wide it still is on the screen, as a part of the distance. `k`: how strong */
  constructor(scene, color = GOLD, { r = 0.34, least = 0.011, k = 1, front = 0.5 } = {}) {
    if (!quad) { quad = new THREE.PlaneGeometry(2, 2, 1, 2); quad.computeBoundingSphere(); }
    this.k = k; this.front = front; this.now = 0; this.how = new THREE.Vector2(0, (n++ * 2.4) % 6.28);
    this.m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, uniforms: { uColor: { value: new THREE.Vector3(...color) }, uSize: { value: new THREE.Vector3(r, least, front) }, uHow: { value: this.how }, uTime: shared.uTime } })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.visible = false; scene.add(this.m);
  }
  /** Now and then: does only something green stand between the eye and it? Then it shines through. */
  look(level, eye, walls, dt) {
    if (!this.m.visible || (this.wait = (this.wait || 0) - dt) > 0) return; this.wait = 0.2 + Math.random() * 0.1; const p = this.m.position, x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z, l = Math.hypot(x, y, z), n = Math.ceil(l / 1.5); let free = !walls || walls.ray(eye.x, eye.y, eye.z, x / l, y / l, z / l, l) > l - 0.3;
    for (let i = 1; free && i < n - 1; i++) { const u = i / n; free = level.heightAt(eye.x + x * u, eye.z + z * u) < eye.y + y * u + 0.1; } this.m.material.uniforms.uSize.value.z = free ? 1e3 : this.front;
  }
  /** With every picture: where it is, and whether it is lit. It comes and goes softly. */
  at(pos, on, dt) { this.now = Math.max(0, Math.min(1, this.now + (on ? dt : -dt) * 2.2)); this.m.visible = this.now > 0; if (!this.m.visible) return; this.how.x = this.now * this.k; if (on) this.m.position.copy(pos); }
}
