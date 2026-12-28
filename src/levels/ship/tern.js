import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { DECK, P } from './plan.js';
import { material } from './matter.js';
import { PROBES } from './picture.js';

// What passes outside the round window on the day of the farewell: the other shuttle, and later a point of light. Neither of them makes a sound.
// The shuttle flies where whoever looks can see it: in line with the eye and the middle of the pane, from right to left.

const V = THREE.Vector3, W = P.window, PANE = new V(0, DECK.commons.y + W.y, P.hull + 0.38), FAR = 21.5, COME = 6.5, LAMP = [2.56, -0.13, 0], a = new V(), b = new V();
/** Her lamp: off and on, twice. In seconds after she has got to the middle */
const WINK = [[0.5, 0.95], [1.5, 1.95]], OVER = 2.6;
const VS = /* glsl */`uniform vec3 uWay; uniform float uSize; void main(){ gl_PointSize = uSize; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*uWay*29., 1.); }`;
const FS = /* glsl */`uniform vec2 uHow; void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = length(q), e = smoothstep(1., .55, r); gl_FragColor = vec4((vec3(1., .97, .90)*uHow.x*exp(-r*r*uHow.y) + vec3(.80, .74, .62)*uHow.x*.05*exp(-r*5.))*e, 1.); }`;
function halo() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [k, o] of [[0, 1], [0.05, 0.95], [0.10, 0.42], [0.22, 0.15], [0.5, 0.035], [1, 0]]) g.addColorStop(k, `rgba(255,246,226,${o})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

export class Tern {
  constructor(level) {
    this.level = level; const pic = level.picture, from = pic.outside.disc.material.uniforms.uFrom; this.group = new THREE.Group(); this.t = -1; this.at = new V(); this.v = 0; this.flash = -1;
    for (const n of ['tern', 'ternsign']) { const p = pic.world.loose[n], o = new THREE.Mesh(p.list[0], material(p, PROBES.commons[1], undefined, from)); o.renderOrder = n === 'tern' ? 0 : 1; o.userData.noWall = true; this.group.add(o); }
    this.lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: new THREE.Color(3.4, 3.2, 2.7), blending: THREE.AdditiveBlending, depthWrite: false })); this.lamp.position.set(...LAMP); this.lamp.scale.setScalar(1.9); this.lamp.renderOrder = 3; this.lamp.userData.noWall = true; this.group.add(this.lamp); this.group.visible = false;
    this.how = new THREE.Vector2(0, 30); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)); this.star = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uWay: { value: new V(0, 0, 1) }, uSize: { value: 90 }, uHow: { value: this.how } }, vertexShader: VS, fragmentShader: FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.star.frustumCulled = false; this.star.renderOrder = 3; this.star.visible = false; this.star.userData.noWall = true; level.scene.add(this.group, this.star);
  }
  /** Drawn once before the level begins, so that nothing stands still when she comes */
  warm() { const r = this.level.game.renderer, t = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 60), G = this.group; cam.position.set(0, PANE.y, FAR - 9); cam.lookAt(0, PANE.y, FAR); G.position.set(0, PANE.y, FAR); G.visible = this.star.visible = true; cam.updateMatrixWorld(); r.setRenderTarget(t); r.render(this.level.scene, cam); r.setRenderTarget(null); G.visible = this.star.visible = false; t.dispose(); }
  /** Where the line from the eye through the middle of the pane gets to out there */
  #aim(cam, out) { a.copy(PANE).sub(cam); const k = (FAR - cam.z) / Math.max(1.2, a.z); return out.set(clamp(cam.x + a.x * k, -5, 5), clamp(cam.y + a.y * k, PANE.y - 1.8, PANE.y + 1.2), FAR); }
  pass() { this.t = 0; this.v = 0; this.off = null; this.winked = this.done = false; this.#aim(this.level.game.camera.position, this.at); this.group.visible = true; }
  stop() { this.t = -1; this.group.visible = this.star.visible = false; }
  /** The other thing one can see out there, on a dark piece of the sky */
  light() {
    const cam = this.level.game.camera.position, O = this.level.picture.outside, q = O.mat.uPlanet.value, sun = O.sun, way = this.star.material.uniforms.uWay.value; let best = -1; for (const [x, y] of [[-0.02, 0.34], [0.2, 0.05], [-0.12, -0.42], [0.36, -0.2], [0.5, 0.2], [0.05, -0.2]]) { a.copy(PANE).add(b.set(-x, y, 0)).sub(cam).normalize(); const k = Math.min(Math.acos(clamp(a.x * q.x + a.y * q.y + a.z * q.z, -1, 1)) - 0.115, a.angleTo(sun) - 0.05, 0.12); if (k > best + 0.005) { best = k; way.copy(a); } } this.flash = 0; this.star.visible = true;
  }
  update(dt) {
    const { group: G, at } = this, seen = this.level.picture.outside.disc.visible; if (this.flash >= 0) { const t = (this.flash += dt), px = (this.level.game.renderer.domElement.height || 900) / 900, up = smooth(0, 0.16, t); this.how.set(up * (7 * Math.exp(-t * 1.1) + 0.9 * (1 - smooth(3.5, 6.5, t))), 34 + 260 * smooth(0.2, 3.5, t)); this.star.material.uniforms.uSize.value = 110 * px; this.star.visible = seen; if (t > 6.6) { this.flash = -1; this.star.visible = false; } }
    if (this.t < 0) return; const t = (this.t += dt), k = clamp(t / COME), s = t - COME; if (k < 0.75) { this.#aim(this.level.game.camera.position, a); for (const i of ['x', 'y']) at[i] = damp(at[i], a[i], 2.5, dt); }
    if (s < OVER) { const u = 1 - k; G.position.set(at.x - 0.9 - 11 * u * u - 1.2 * u + 0.16 * Math.max(0, s), at.y - 1.5 * u * u + Math.sin(t * 0.6) * 0.03, at.z - 2.2 * u); G.rotation.set(0.10 + 0.16 * u, 0.30 * u + 0.12, 0.05, 'YXZ'); }
    else {
      // Then she turns away from the ship and flies straight out, and one sees her get small in the upper half of the pane
      const q = s - OVER, A = (this.off ||= new V().copy(PANE).add(b.set(0.12, 0.34, 0)).sub(this.level.game.camera.position).normalize()), k = smooth(0, 3.6, q), w = 0.12 + (Math.atan2(-A.z, A.x) - 0.12) * k, up = Math.asin(A.y) * k, go = 0.16 + 0.55 * smooth(0, 2, q) + 5 * Math.max(0, q - 2); G.rotation.set(0.10 - 0.5 * k * (1 - k) * 2, w, 0.05 * (1 - k) + up, 'YXZ'); G.position.x += Math.cos(w) * Math.cos(up) * go * dt; G.position.y += Math.sin(up) * go * dt; G.position.z -= Math.sin(w) * Math.cos(up) * go * dt;
    }
    const off = WINK.some(([x, y]) => s > x && s < y); this.lamp.material.color.setRGB(3.4, 3.2, 2.7).multiplyScalar(off ? 0.0 : 1); G.visible = seen; if (s > OVER) this.winked = true; if (s > OVER + 7) this.done = true; if (s > OVER + 20) this.stop();
  }
}
