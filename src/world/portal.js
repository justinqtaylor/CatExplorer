import * as THREE from 'three';
import { shared } from './materials.js';
import { damp, TAU } from '../core/util.js';
import { STAR } from '../core/particles.js';

/** The way to the next level. Sleeps until `open()` is called. With `ice` it is round and blue instead of square and green. */
export class Portal {
  constructor(game, scene, { pos, yaw = 0, w = 2.3, h = 2.85, ice = false }) {
    this.ice = ice; const tint = ice ? 'c = c.rbg;' : '', edge = ice ? 'length(vU)' : 'max(abs(vU.x),abs(vU.y))';
    this.game = game; this.pos = pos.clone(); this.center = pos.clone(); this.center.y += h / 2; this.amount = 0; this.isOpen = false; this.t = 0; this.w = w;
    this.nx = Math.sin(yaw); this.nz = Math.cos(yaw);
    this.mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uTime: shared.uTime, uA: { value: 0 }, uNoise: shared.uNoise },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 vU; uniform float uTime; uniform float uA; uniform sampler2D uNoise;
        void main(){ vec2 p=vU*vec2(.85,1.); float r=length(p), a=atan(p.y,p.x);
          float sw = a + 2.6*log(r+.06) + uTime*1.5; vec2 q=vec2(cos(sw),sin(sw))*r;
          float n = texture2D(uNoise,q*.35+uTime*.03).r*.6 + texture2D(uNoise,q*.9-uTime*.05).g*.4;
          float arms = pow(.5+.5*sin(sw*3.), 2.);
          vec3 c = mix(vec3(.02,.22,.16), vec3(.12,1.15,.62), n*1.1) + vec3(1.5,1.15,.35)*arms*n*(1.-r)*1.3 + vec3(2.2,2.,1.3)*exp(-r*r*14.);
          float ed = ${edge}; float mask = smoothstep(1.,.86,ed + (n-.5)*.18);
          c += vec3(.4,1.6,.8)*smoothstep(.70,.93,ed)*n; ${tint}
          float grow = smoothstep(0.,.25,uA*1.3 - r*.8);
          gl_FragColor = vec4(c*uA, mask*grow*min(1.,uA*1.4)*.96); }` });
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat); this.disc.position.copy(this.center); this.disc.rotation.y = yaw; this.disc.renderOrder = 4; this.disc.visible = false; scene.add(this.disc);
    this.beamMat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uA: { value: 0 } },
      vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU=uv; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec2 vU; varying vec3 vN; varying vec3 vV; uniform float uTime; uniform float uA; void main(){ float f=pow(abs(dot(vN,vV)),2.5); float s=.75+.25*sin(vU.x*40.+uTime*2.+vU.y*18.); gl_FragColor=vec4(vec3(${ice ? '.45,.72,1.' : '.45,1.,.62'})*f*s*pow(max(1.-vU.y,0.),1.6)*uA*.55,1.); }` });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.5, 90, 40, 1, true), this.beamMat); this.beam.position.set(pos.x, pos.y + 45, pos.z); this.beam.visible = false; this.beam.renderOrder = 3; scene.add(this.beam);
    this.light = new THREE.PointLight(ice ? 0x7fbcff : 0x7dffb0, 0, 22, 1.6); this.light.position.copy(this.center); this.light.position.z += this.nz * 0.8; scene.add(this.light);
  }
  open() { this.isOpen = true; this.disc.visible = this.beam.visible = true; }
  update(dt, player) {
    if (!this.isOpen) return false; this.t += dt; this.amount = damp(this.amount, 1, 1.1, dt);
    this.mat.uniforms.uA.value = this.amount; this.beamMat.uniforms.uA.value = this.amount; this.light.intensity = this.amount * (24 + Math.sin(this.t * 5) * 4);
    if (Math.random() < dt * 34) { const a = Math.random() * TAU, r = 0.5 + Math.random() * 1.6; this.game.particles.emit({ x: this.pos.x + Math.cos(a) * r, y: this.pos.y + 0.1, z: this.pos.z + Math.sin(a) * r * 0.6, vx: -Math.sin(a) * 0.7, vy: 0.8 + Math.random() * 1.6, vz: Math.cos(a) * 0.7, life: 1.8, size: 0.13, r: 0.7, gr: this.ice ? 1.2 : 2.2, b: this.ice ? 2.4 : 1.1, shape: STAR, spin: 2 }); }
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z, along = dx * this.nx + dz * this.nz, side = dx * this.nz - dz * this.nx;
    return this.amount > 0.6 && Math.abs(along) < 0.32 && Math.abs(side) < this.w / 2 && player.pos.y < this.pos.y + 2.4;
  }
}
