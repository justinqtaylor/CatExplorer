import * as THREE from 'three';
import { DEN, R } from './ball.js';
import { POOLS, groundAt } from './cave.js';
import { direct, soft, toGroup } from './cavebake.js';
import { GLSL_GLOWS, glows } from './crystals.js';

// The still water in the hollow. What stands around it is seen in it: a second small picture from under the surface, like mirror.js does it outside, only for the pool she is at.

const V = THREE.Vector3, E = new V(), T = new V(), U = new V(), N = new V(), P = new V(), C = new V(), Q = new V(), cam = new THREE.PerspectiveCamera(), m4 = new THREE.Matrix4(), plane = new THREE.Plane(), clip = new THREE.Vector4(), size = new THREE.Vector2(), v = new V(), clear = new THREE.Color();

export class Ponds {
  constructor(cavern) {
    this.c = cavern; this.list = []; this.rings = 0; this.t = 2; const u = (this.uniforms = { ...glows, uBack: { value: null }, uBackM: { value: new THREE.Matrix4() }, uBackOn: { value: 0 }, uDrop: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, -99)) } });
    const mat = (this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false /* the fish are drawn after it */, fog: false, uniforms: u, vertexShader: 'attribute vec4 aW; varying vec3 vP; varying vec4 vW; void main(){ vP = position; vW = aW; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP; varying vec4 vW; uniform sampler2D uBack; uniform mat4 uBackM; uniform float uBackOn; uniform vec4 uDrop[6]; ${GLSL_GLOWS}
        void main(){ if (vW.w < -.02) discard; vec3 v = uSee - vP; float d = length(v); v /= d; vec2 a = texture2D(uNoise, vP.xz*.13 + uTime*.004).rg + texture2D(uNoise, vP.zx*.41 - uTime*.007).gr*.5 - .75; vec3 n = vec3(a.x*.016, 1., a.y*.016);
          for (int i = 0; i < 6; i++) { vec3 r = vP - uDrop[i].xyz; float l = length(r.xz), age = uTime - uDrop[i].w; if (age > 5. || abs(r.y) > 1.) continue; float w = l - age*.95; n.xz += (r.xz/max(l, .05))*sin(w*15.)*exp(-abs(w)*4.)*exp(-age*.9)*.24/(1. + l*.5); } n = normalize(n);
          float f = .025 + .975*pow(1. - max(dot(n, v), 0.), 5.), deep = max(vW.w, 0.), body = 1. - exp(-deep*(.8 + .5/max(v.y, .15))); vec3 light = vW.rgb*vW.rgb*8. + glowAt(vP - vec3(0., .4, 0.), vec3(0., 1., 0.), 1.); vec3 back = light*.05;
          if (uBackOn > .5) { vec4 q = uBackM*vec4(vP + vec3(n.x, 0., n.z)*(1.2 + d*.35), 1.); vec2 s = q.xy/q.w*.5 + .5; if (q.w > 0.) back = texture2D(uBack, clamp(s, .002, .998)).rgb; }
          vec3 own = mix(vec3(.055,.105,.095), vec3(.010,.050,.056), smoothstep(.1, 1.1, deep))*light; float full = clamp(body + f*(1. - body), 0., 1.); vec3 c = mix(own*body, back, f)/max(full, .02); gl_FragColor = vec4(dim(c, vP), full*smoothstep(-.01, .03, vW.w)); }` }));
    const o = {}, s = {}; for (const p of Object.values(POOLS)) {
      const pos = [], w = [], ix = [], A = 40, B = 14, c = Math.cos(p.w), e = Math.sin(p.w); for (let i = 0; i <= B; i++) for (let j = 0; j < A; j++) { const k = (i / B) * 1.45, a = (j / A) * Math.PI * 2, X = Math.sin(a) * p.a * k, Z = Math.cos(a) * p.b * k, x = p.x + X * c + Z * e, z = p.z - X * e + Z * c, y = p.y; toGroup(x, y, z, v); pos.push(v.x, v.y, v.z); direct(cavern.rock, x, y + 0.3, z, undefined, 0, 0, o); soft(cavern.soft, x, y + 0.6, z, s); w.push(...['r', 'g', 'b'].map((q) => Math.sqrt(Math.min(8, o[q] * 0.7 + s[q]) / 8)), y - groundAt(x, z)); if (i < B) { const q = i * A + j, r = i * A + ((j + 1) % A); ix.push(q, q + A, r, r, q + A, r + A); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = 3; cavern.group.add(m); this.list.push({ ...p, m, r: Math.max(p.a, p.b) * 1.3, on: DEN.from(p.x, p.y, p.z, new V()) });
    }
  }
  /** How deep the water is at a place on the map. */
  depth(c) { for (const p of this.list) if (Math.hypot(c.x - p.x, c.z - p.z) < p.r && c.y < p.y) return p.y - c.y; return 0; }
  at(c) { return this.list.find((p) => Math.hypot(c.x - p.x, c.z - p.z) < p.r); }
  /** Rings where something has touched it: a place on the map. */
  ring(x, z, p) { const q = this.uniforms.uDrop.value[this.rings++ % 6]; toGroup(x, p.y, z, v); q.set(v.x, v.y, v.z, glows.uTime.value); }
  /** Now and then a drop falls from the roof. */
  update(dt, here) { if ((this.t -= dt) > 0) return; this.t = 2.2 + Math.random() * 5; const p = this.list.reduce((a, b) => (Math.hypot(a.x - here.x, a.z - here.z) < Math.hypot(b.x - here.x, b.z - here.z) ? a : b)), a = Math.random() * 6.283, k = Math.sqrt(Math.random()) * 0.6; const x = p.x + Math.sin(a) * p.a * k, z = p.z + Math.cos(a) * p.b * k; this.ring(x, z, p); const far = Math.hypot(x - here.x, z - here.z); if (far < 34) this.c.game.audio.drip(0.9 / (1 + far * 0.09)); }

  /** The picture that the water shows. `hide`: what is left out of it. */
  draw(renderer, camera, hide, low) {
    const u = this.uniforms, f = this.c.level.frame, c = DEN.to(f.ball(camera.position.x, camera.position.y, camera.position.z, Q), C); let best = null, bd = low ? 22 : 34; for (const p of this.list) { const d = Math.hypot(c.x - p.x, c.z - p.z) - p.r * 0.5; if (d < bd && c.y > p.y) { bd = d; best = p; } } u.uBackOn.value = best ? 1 : 0; if (!best) return;
    renderer.getDrawingBufferSize(size); const k = low ? 0.4 : this.c.level.photo ? 0.75 : 0.55, w = Math.max(64, Math.round(size.x * k)), h = Math.max(64, Math.round(size.y * k)); if (!this.rt) { this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); u.uBack.value = this.rt.texture; } else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    f.hereWay(N.copy(best.on).normalize(), N); f.here(best.on, P); camera.updateMatrixWorld(); E.setFromMatrixPosition(camera.matrixWorld); const high = v.subVectors(E, P).dot(N); if (high < 0.02) { u.uBackOn.value = 0; return; } E.addScaledVector(N, -2 * high); T.set(0, 0, -1).transformDirection(camera.matrixWorld).reflect(N); U.set(0, 1, 0).transformDirection(camera.matrixWorld).reflect(N).negate();
    cam.position.copy(E); cam.up.copy(U); cam.lookAt(v.copy(E).add(T)); cam.fov = Math.min(100, camera.fov * 1.15); cam.aspect = camera.aspect; cam.near = 0.05; cam.far = 90; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); m4.copy(this.c.root.matrixWorld).multiply(this.c.group.matrix); u.uBackM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(m4);
    // Only what is above the water: the front of the picture lies in its surface
    plane.setFromNormalAndCoplanarPoint(N, v.copy(P).addScaledVector(N, -0.03)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = cam.projectionMatrix.elements, qx = (Math.sign(clip.x) + e[8]) / e[0], qy = (Math.sign(clip.y) + e[9]) / e[5], qw = (1 + e[10]) / e[14], s = 2 / (clip.x * qx + clip.y * qy - clip.z + clip.w * qw); e[2] = clip.x * s; e[6] = clip.y * s; e[10] = clip.z * s + 1; e[14] = clip.w * s; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, a = renderer.getClearAlpha(), list = [...hide, ...this.list.map((p) => p.m)], seen = list.map((o) => o.visible), eye = v.copy(glows.uSee.value).clone(); renderer.getClearColor(clear); list.forEach((o) => (o.visible = false)); renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 1); f.ball(E.x, E.y, E.z, Q); glows.uSee.value.set(Q.dot(DEN.ex), Q.dot(DEN.d) - R, Q.dot(DEN.ez)); renderer.setRenderTarget(this.rt); renderer.clear(); glows.uThin.value = 0; renderer.render(this.c.level.scene, cam); glows.uThin.value = 1; renderer.setRenderTarget(was); glows.uSee.value.copy(eye); renderer.setClearColor(clear, a); renderer.shadowMap.autoUpdate = auto; list.forEach((o, i) => (o.visible = seen[i]));
  }
}
