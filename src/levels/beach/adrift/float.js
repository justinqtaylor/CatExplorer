import * as THREE from 'three';
import { damp } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { SEA } from '../layout.js';

// A glass float from a fishing net, adrift behind the breakwater. It bobs away the first time she gets to it, and the second time her claws are in the net. What it is good for: levels/alps/melt.js

const V = THREE.Vector3, tmp = new V(), AT = [2, -93], R = 0.095;
/** The glass ball with its net, for here and for the other place where it goes. `r`: its radius */
export function glassFloat(r = R) {
  const g = new THREE.Group(), glass = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 24), new THREE.MeshPhysicalMaterial({ color: 0x8fd0a8, roughness: 0.04, transparent: true, opacity: 0.5, envMapIntensity: 1.6, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false })); glass.renderOrder = 3; g.add(glass);
  const water = new THREE.Mesh(new THREE.SphereGeometry(r * 0.94, 30, 12, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44), new THREE.MeshStandardMaterial({ color: 0x3f8f78, roughness: 0.1, transparent: true, opacity: 0.5, depthWrite: false })); water.renderOrder = 2; g.add(water); const seal = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 14, 10).scale(1, 0.4, 1).translate(0, r * 0.98, 0), glass.material); seal.renderOrder = 3; g.add(seal);
  // The net: rings round it, and cords from knot to knot
  const P = [], rows = 6, many = 9, knot = (i, j) => { const a = ((j + (i % 2) * 0.5) / many) * Math.PI * 2, b = (i / rows) * Math.PI, q = r * 1.035; return new V(Math.sin(b) * Math.cos(a) * q, Math.cos(b) * q, Math.sin(b) * Math.sin(a) * q); }, M = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.95 }), tube = new THREE.CylinderGeometry(0.0021, 0.0021, 1, 5), list = [], up = new V(0, 1, 0);
  for (let i = 0; i < rows; i++) for (let j = 0; j < many; j++) for (const k of [0, i % 2 ? 1 : -1]) { const a = knot(i, j), b = knot(i + 1, j + k), m = a.clone().add(b).multiplyScalar(0.5); m.setLength(r * 1.03); for (const [p, q] of [[a, m], [m, b]]) list.push([p, q]); }
  const net = new THREE.InstancedMesh(tube, M, list.length), O = new THREE.Object3D(); list.forEach(([a, b], i) => { O.position.copy(a).add(b).multiplyScalar(0.5); O.scale.set(1, a.distanceTo(b) * 1.04, 1); O.quaternion.setFromUnitVectors(up, tmp.copy(b).sub(a).normalize()); O.updateMatrix(); net.setMatrixAt(i, O.matrix); }); net.castShadow = true; g.add(net); return g;
}
export class Float extends Toy {
  constructor(level, board) { super(level, 'adrift'); this.board = board; if (this.game.pockets.has('float')) return; this.g = glassFloat(); this.g.visible = false; level.scene.add(this.g); this.pos = new V(AT[0], SEA, AT[1]); this.vel = new V(); this.n = 0; this.t = 0; this.turn = 0; }
  markers() { return []; }
  update(dt) {
    if (!this.g) return; const cam = this.game.camera.position, P = this.pos, far = Math.hypot(P.x - cam.x, P.z - cam.z); this.g.visible = far < 90; if (far > 110 || this.game.pockets.has('float')) { this.g.visible = this.g.visible && !this.game.pockets.has('float'); return; }
    const L = this.level, t = L.time, B = this.board; this.t -= dt; P.addScaledVector(this.vel, dt); this.vel.multiplyScalar(Math.exp(-0.7 * dt)); if (this.vel.lengthSq() < 0.01) { P.x += (AT[0] + Math.sin(t * 0.11) * 3 - P.x) * 0.04 * dt; P.z += (AT[1] + Math.cos(t * 0.09) * 2 - P.z) * 0.04 * dt; }
    const w = B.water(P.x, P.z); P.y = damp(P.y, w + 0.03, 9, dt); this.turn += (0.15 + this.vel.length() * 5) * dt; this.g.position.copy(P); this.g.rotation.set(Math.sin(t * 1.3) * 0.25, this.turn, Math.cos(t * 1.7) * 0.25 + 0.3); if (far < 60 && Math.random() < dt * 0.7) this.game.particles.sparkle(tmp.copy(P).setY(P.y + 0.1), 2, [1.6, 2.2, 1.8], 0.12); // the sun on the glass
    if (this.cat.host !== B || this.game.state !== 'play' || this.t > 0) return; const d = B.seat(tmp).distanceTo(P), s = Math.sin(B.yaw), c = Math.cos(B.yaw), nx = B.pos.x + s * 1.2, nz = B.pos.z + c * 1.2, near = Math.min(d - 0.45, Math.hypot(P.x - nx, P.z - nz), B.from_(P) - 0.2); if (near > 0.5) return;
    this.game.player.model.startSwat(); L.water.ripple(P.x, P.z, 0.6); if (this.n++ < 1) { const a = Math.atan2(P.x - B.pos.x, P.z - B.pos.z) + 0.5; this.vel.set(Math.sin(a) * 1.9, 0, Math.cos(a) * 1.9); this.t = 1.6; this.game.audio.tone({ f: 1250, f1: 1240, t: 0.5, g: 0.06, wet: 0.6, a: 0.002 }); return; }
    this.g.visible = false; this.game.audio.tone({ f: 1480, f1: 1470, t: 0.6, g: 0.06, wet: 0.6, a: 0.002 }); this.game.found({ icon: 'float', title: 'A glass float', text: 'A glass ball that once held up a fishing net. It has come a long way, and some of the sea has got in.', then: () => { this.game.keep('float'); this.game.treat(4, 'Her claws are in the net', this.cat.pos); } });
  }
}
