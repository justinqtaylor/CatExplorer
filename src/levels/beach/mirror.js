import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { F } from './town/hideaway.js';

// The tall mirror in the apartment of Pirates Hideaway. Whatever is near it is drawn once more, as seen from behind the glass.
// The glass is the window of that second camera, so its picture is exactly as large as the mirror and nothing behind the wall gets into it.

const V = THREE.Vector3, HALF = Math.PI / 2, LAYER = 8, tmp = new V(), SIZE = { high: [360, 1080], medium: [240, 720], low: [150, 450] };
/** Where the cat sits before it, and from where she looks behind it. */
const SEAT = [5.52, -5.12], EDGE = [5.5, -4.66];

export class Mirror extends Toy {
  exit = 'Stop';
  constructor(level, o, k) {
    super(level, 'mirror'); this.k = k; this.o = o.mirror; this.glass = o.mirror.glass; this.group = o.group; this.curtain = o.curtain; this.n = 0; this.t = 0; this.clock = 0; this.mid = k.world(this.o.at.x, this.o.at.y, this.o.at.z); this.eyes = this.mid.clone().setY(k.o.y + F + 0.5); this.seat = k.world(SEAT[0], F, SEAT[1]); this.edge = k.world(EDGE[0], F, EDGE[1]);
    this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(LAYER); this.cam.matrixAutoUpdate = true; this.dull = this.glass.material;
    this.clear = new THREE.ShaderMaterial({ uniforms: { uMap: { value: null } }, vertexShader: 'varying vec2 vP; void main(){ vP = vec2(1.-uv.x, uv.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'uniform sampler2D uMap; varying vec2 vP; void main(){ gl_FragColor = vec4(texture2D(uMap, vP).rgb*vec3(.90, .93, .91), 1.); }' });
  }

  /** Before each picture. Only when somebody can look into the glass, and only what stands around it. */
  draw(r, cam) {
    const q = this.game.settings.quality, m = this.glass; if (!this.group.visible || cam.position.distanceTo(this.mid) > 8) { m.material = this.dull; return; }
    if (!this.n) { m.updateWorldMatrix(true, false); const a = m.geometry.attributes.normal, e = m.matrixWorld; this.N = new V().fromBufferAttribute(a, 0).transformDirection(e); this.R = new V(0, 1, 0).cross(this.N).normalize().negate(); this.U = this.N.clone().cross(this.R).negate(); }
    const E = cam.position, d = tmp.copy(E).sub(this.mid).dot(this.N); if (d < 0.02) return; cam.getWorldDirection(tmp); const to = this.to.copy(this.mid).sub(E), far = to.length(); if (far > 1.6 && to.dot(tmp) / far < 0.25) return;
    if (q === 'low' && this.n++ % 2 && m.material === this.clear) return; if (q !== 'low') this.n++; const S = SIZE[q]; if (!this.film) this.film = new THREE.WebGLRenderTarget(S[0], S[1], { type: THREE.HalfFloatType, samples: q === 'low' ? 0 : 4 }); else if (this.film.width !== S[0]) this.film.setSize(...S); if ((this.n - 1) % 40 < 2 || m.material !== this.clear) this.#near();
    // The camera on the other side, looking straight at the glass. Its frame is the edge of the mirror
    const c = this.cam, { w, h } = this.o, near = d + 0.004, k = near / d; c.position.copy(E).addScaledVector(this.N, -2 * d); const x = this.to.copy(this.mid).sub(c.position).dot(this.R), y = this.to.dot(this.U); c.matrixWorld.makeBasis(this.R, this.U, tmp.copy(this.N).negate()); c.quaternion.setFromRotationMatrix(c.matrixWorld); c.updateMatrix(); c.updateMatrixWorld(true);
    c.projectionMatrix.makePerspective((x - w / 2 - 0.01) * k, (x + w / 2 + 0.01) * k, (y + h / 2 + 0.01) * k, (y - h / 2 - 0.01) * k, near, cam.far, r.coordinateSystem); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const sm = r.shadowMap, auto = sm.autoUpdate, need = sm.needsUpdate, scene = this.level.scene, was = r.getRenderTarget(), wu = scene.matrixWorldAutoUpdate; sm.autoUpdate = sm.needsUpdate = false; m.visible = false; scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; r.setRenderTarget(this.film); r.clear(); r.render(scene, c); r.setRenderTarget(was); scene.matrixWorldAutoUpdate = wu; m.visible = true; sm.autoUpdate = auto; sm.needsUpdate = need; this.clear.uniforms.uMap.value = this.film.texture; m.material = this.clear;
  }
  to = new V();
  /** What can be seen in it: the sky, the lamps, the house, and everybody who is in the room. */
  #near() { const { scene, sky } = this.level; if (!this.lit || this.n - this.lit > 900) { this.lit = this.n; scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); }); } sky?.traverse((o) => o.layers.enable(LAYER)); for (const g of scene.children) if (!g.isMesh && !g.isLight && g.visible && g.position.lengthSq() > 1 && Math.hypot(g.position.x - this.mid.x, g.position.z - this.mid.z) < 9) g.traverse((o) => o.layers.enable(LAYER)); }

  markers() { return [{ pos: this.eyes, label: 'Mirror' }]; }
  #close(p) { const dx = p.pos.x - this.seat.x, dz = p.pos.z - this.seat.z; return Math.hypot(dx, dz) < 0.75 && Math.abs(p.pos.y - this.seat.y) < 0.3; }
  target(p) { return !p.host && p.grounded && this.#close(p) ? { pos: this.eyes, label: 'Look', range: 1.5, act: () => { this.from = p.pos.clone(); this.t = this.step = this.wait = 0; this.told = false; p.attach(this); this.game.hud.hint('Click to touch it. Move to get up', 4); } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), yaw = this.k.yaw + HALF, A = this.game.audio; p.grounded = true; this.wait -= dt;
    if (this.step < 2) {
      p.pos.lerpVectors(this.from, this.seat, smooth(0, 0.5, t)); p.hostSpeed = t < 0.5 ? this.from.distanceTo(this.seat) * 2 : 0; p.yaw = dampAngle(p.yaw, yaw, 9, dt); p.pose = t < 0.6 ? 'walk' : 'sit'; p.gaze = tmp.copy(this.eyes).clone(); if (t > 1.2 && !this.told) { this.told = true; this.earn(3, 'Somebody is in there', this.eyes); }
      if (t > 0.9 && this.wait < 0 && input.hit('act')) { this.wait = 0.7; p.swat(); this.step += 1; if (this.step === 1) { A.tone({ f: 1900, f1: 1500, t: 0.09, g: 0.05, type: 'triangle', delay: 0.12 }); this.earn(2, 'It hits back', this.eyes); } else { this.t = 0; this.from = p.pos.clone(); } return true; }
    } else {
      // There must be somebody behind it
      const u = smooth(0.35, 1.3, t); p.pos.lerpVectors(this.from, this.edge, u); p.hostSpeed = t > 0.35 && t < 1.3 ? 0.8 : 0; p.pose = t < 1.3 ? 'walk' : 'stand'; p.yaw = dampAngle(p.yaw, yaw + (t < 1.1 ? -0.7 : 0.22), 7, dt); p.gaze = this.k.world(6.12, F + 0.32, -4.86); if (t > 1.7 && !this.sniffed) { this.sniffed = true; for (const d of [0, 0.16, 0.34]) A.hiss({ f0: 2600, f1: 3400, t: 0.07, g: 0.05, q: 1.2, delay: d }); } if (t > 2.7) { this.sniffed = false; this.earn(3, 'Nobody behind it', p.pos); p.vel.set(0, 0, 0); return false; }
    }
    if (t > 0.7 && (mv.mag > 0.3 || input.hit('jump'))) { p.vel.set(mv.x * 2, 0, mv.z * 2); return false; } return true;
  }
  released(p) { p.gaze = null; p.hostSpeed = 0; this.sniffed = false; }
  /** The wind at the back window. */
  update(dt) { if (!this.group.visible) return; this.clock += dt; const t = this.clock, want = clamp(0.42 + 0.34 * Math.sin(t * 0.43) + 0.24 * Math.sin(t * 1.07 + 2)); this.wind = damp(this.wind ?? want, want, 2, dt); if (this.level.game.camera.position.distanceTo(this.mid) < 14) this.curtain.blow(t, this.wind); }
  dispose() { this.film?.dispose(); }
}
