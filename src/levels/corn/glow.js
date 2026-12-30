import * as THREE from 'three';
import { smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { HUE } from '../beach/corn/gate.js';

// So that she finds it again where she left it: a very faint band of colors that stands over it, with a few specks rising in it. Seen only from farther away.

/** How high it is from close by, and from far away, where hills and trees are in between. */
const HIGH = 8, FAR = 30;
/** How far away she is when it begins to show, and when all of it does. */
const FROM = [17, 34];
export class Glow {
  constructor(parent, lum = 1) {
    this.far = FAR; this.from = FROM;
    const g = new THREE.PlaneGeometry(1, 1, 1, 8); g.translate(0, 0.5, 0); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
    this.u = { uTime: shared.uTime, uK: { value: 0 }, uLum: { value: lum } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, uniforms: this.u,
      vertexShader: 'varying vec2 vU; void main(){ vU = vec2(position.x*2., position.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec2 vU; uniform float uTime, uK, uLum; ${HUE}
        void main(){ float x = vU.x, y = vU.y, t = uTime, w = (n2(vec2(y*2.6 - t*.22, t*.10)) - .5)*.34; x += w*y; float s = x*.5 + .5, side = pow(max(0., 1. - x*x), 1.6), up = smoothstep(0., .10, y)*pow(max(0., 1. - y), 1.05), veil = .55 + .45*n2(vec2(x*2.2 + t*.05, y*3.4 - t*.30));
          vec2 c = vec2(s*7., y*30. - t*1.1), i = floor(c), f = fract(c) - .5; float r = h2(i), tw = .5 + .5*sin(t*(1.1 + r*1.7) + r*40.), mote = step(.80, r)*tw*smoothstep(.34, 0., length(f + (vec2(h2(i + 3.1), h2(i + 7.7)) - .5)*.35)); float a = (veil*.66 + mote*.80)*side*up*uK; if (a < .003) discard; gl_FragColor = vec4(bow(s)*a*uLum, a*.62); }` }));
    this.mesh.renderOrder = 5; this.mesh.visible = false; this.mesh.userData.noWall = true; parent.add(this.mesh);
  }
  /** P: where it stands. eye: the camera. d: how far away she is. dim: how much of it there is. */
  update(P, eye, d, dim = 1) { const k = smooth(...this.from, d) * dim; this.mesh.visible = k > 0; if (!k) return; this.u.uK.value = k; const m = this.mesh, l = Math.hypot(eye.x - P.x, eye.z - P.z); m.position.set(P.x, P.y + 0.5, P.z); m.rotation.set(0, Math.atan2(eye.x - P.x, eye.z - P.z), 0); m.scale.set(Math.max(0.9, l * 0.024), HIGH + (this.far - HIGH) * smooth(20, 60, l), 1); }
}
