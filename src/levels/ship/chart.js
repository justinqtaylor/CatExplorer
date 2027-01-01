import * as THREE from 'three';
import { patch } from '../../world/materials.js';
import { clamp, damp } from '../../core/util.js';
import { LIGHT } from './light.js';
import HOW from './chart.json';

// The map of the man with the little ship: a large sheet that comes out of a roll and rolls itself up again. What is on it was drawn beforehand (tools/ship/chart.py), and so was the nebula. How much of it is there already is up to him.
// Places on it are in meters from its upper left corner, as whoever reads it sees it. Its upper edge lies in front of his knees.

const FILES = import.meta.glob(['./data/chart.avif', './data/island.png'], { eager: true, query: '?url', import: 'default' }), [W, H] = HOW.size, N = 112, V3 = THREE.Vector3, R = 0.031;
export const CHART = { W, H, cat: HOW.cat, way: HOW.way };
async function sheet(name, color, renderer, width) { const b = await (await fetch(FILES['./data/' + name])).blob(), i = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(width ? { resizeWidth: width, resizeHeight: Math.round((width * H) / W), resizeQuality: 'high' } : {}) }), t = new THREE.Texture(i); t.flipY = false; t.anisotropy = Math.min(12, renderer.capabilities.getMaxAnisotropy()); if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; renderer.initTexture(t); return t; }

export class Chart {
  constructor(level) { this.level = level; this.open = 0; this.want = 0; this.isle = { value: 0 }; this.group = new THREE.Group(); this.shown = -1; }
  async load() {
    const { level } = this, r = level.game.renderer, [map, isle] = await Promise.all([sheet('chart.avif', true, r, level.photo ? 0 : 1364), sheet('island.png', false, r)]), [x, y, w, h] = HOW.isle, g = (this.g = new THREE.BufferGeometry()), uv = [], ix = [];
    for (let i = 0; i <= N; i++) { uv.push(0, i / N, 1, i / N); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new V3(0, 0, H / 2), 0.8);
    const m = patch(new THREE.MeshStandardMaterial({ map, color: 0xd9d6cf, roughness: 0.93, envMapIntensity: 0.5, side: THREE.DoubleSide }), {
      uniforms: { uIsle: { value: isle }, uAt: { value: new THREE.Vector4(x / W, y / H, W / w, H / h) }, uDone: this.isle, uBody: LIGHT.uBody, uBodies: LIGHT.uBodies }, fragHead: 'uniform sampler2D uIsle; uniform vec4 uAt; uniform float uDone; uniform vec4 uBody[12]; uniform int uBodies;',
      frag: { map_fragment: '{ vec2 q = (vMapUv - uAt.xy)*uAt.zw; vec4 t = texture2D(uIsle, q); float here = step(0., q.x)*step(q.x, 1.)*step(0., q.y)*step(q.y, 1.), on = here*step(t.g, uDone)*step(.001, uDone); if (gl_FrontFacing) { diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .50, .74), t.b*here*smoothstep(.84, 1., uDone)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.034, .031, .031), t.r*on*.86); } else diffuseColor.rgb = vec3(.66, .60, .47); }',
        aomap_fragment: '{ float a = 1.; for (int i = 0; i < 12; i++) { if (i >= uBodies) break; vec3 v = uBody[i].xyz - vMkP; float r = uBody[i].w, d = max(length(v), 1e-3), q = min(r/max(d, r*.5), 1.); a *= 1. - clamp(v.y/d*.85 + .15, 0., 1.)*q*q*.85; } a = pow(a, 1.4); reflectedLight.indirectDiffuse *= a; reflectedLight.directDiffuse *= a; }' },
      key: 'ship-chart' });
    this.m = new THREE.Mesh(g, m); this.m.userData.noWall = true; this.m.name = 'chart'; this.group.add(this.m); level.scene.add(this.group); this.#shape(this.open); return this;
  }
  /** From a place on the sheet to one in the room */
  at(x, y, out = new V3()) { return this.group.localToWorld(out.set(x - W / 2, 0.004, y)); }
  /** How far the roll is from the upper edge */
  get edge() { return this.open * H * 0.985; }
  /** The part that lies flat, and the rest as a roll on top of it, narrower with every turn */
  #shape(k) {
    if (k === this.shown) return; this.shown = k; const p = this.g.attributes.position, n = this.g.attributes.normal, s0 = k * H * 0.985; let z = s0, y = 0, a = 0; const step = H / N;
    for (let i = 0; i <= N; i++) { const s = (i / N) * H; let Z = s, Y = 0, A = 0; if (s > s0) { const d = Math.min(step, s - s0); a += d / Math.max(0.011, R - 0.00055 * a); z += Math.cos(a - (d * 0.5) / R) * d; y += Math.sin(a - (d * 0.5) / R) * d; Z = z; Y = y; A = a; } for (const e of [0, 1]) { const j = i * 2 + e; p.setXYZ(j, (e - 0.5) * W, Y + 0.004, Z); n.setXYZ(j, 0, Math.cos(A), -Math.sin(A)); } }
    p.needsUpdate = n.needsUpdate = true;
  }
  /** It never lies quite still: the last bit stands up a little */
  update(dt) { const d = this.want - this.open; if (d) { this.v = damp(this.v || 0, clamp(d * 2.6, -0.75, 0.62), 6, dt); this.open = Math.abs(d) < 0.003 ? this.want : clamp(this.open + this.v * dt); if (this.open === this.want) this.v = 0; } this.#shape(this.open); }
}
