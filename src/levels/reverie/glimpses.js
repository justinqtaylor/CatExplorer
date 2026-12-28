import * as THREE from 'three';
import { clamp } from '../../core/util.js';
import { U, VOID } from './void.js';

// Where she has been. A piece of each place comes out of the white, stands there for a while in its own light, and dissolves again.
// It is the real place: tools/reverie/ looks at the level from several sides and writes down where every spot of it is and what color it has there, with sun and shadow. Here it is put together again out of these grains, a good hundred thousand for each. They drift in out of the white and settle, the ones at the edge never quite, and wherever she goes in among them they give way.

const FILES = import.meta.glob('./data/*.bin', { eager: true, query: '?url', import: 'default' }), V = THREE.Vector3, a = new V(), UP = new V(0, 1, 0);
/** Every place was looked at from one spot, and that is where the eye is when it comes: so it is seen as it was meant. `up`: only that much higher, because the words are at the bottom. `mid`: the middle of it from there (right, up, back), and it turns slowly round that */
const PLACES = {
  farm: { up: 0.35, mid: [0.3, 0, -11.5] },
  alps: { up: 0.5, mid: [3.6, 0, -13.3] },
  beach: { up: 0.8, mid: [-3.5, 0, -12] },
  market: { up: 0.6, mid: [1, 0, -9.4] },
};
const VS = /* glsl */`attribute vec4 grain, tint; uniform vec3 uLo, uSize; uniform float uShow, uPix, uDot, uLit, uWords; uniform vec4 uPuff[4]; uniform vec3 uShe; varying vec3 vC; ${VOID}
void main(){
  vec3 p = uLo + grain.xyz*uSize; float o = tint.a, dot0 = grain.w*uDot*length(p), k = smoothstep(o*.60, o*.60 + .40, uShow), h = vh(grain.xyz*917.), away = (1. - k)*(1. - k); vec3 way = vec3(vh(grain.xyz*431.) - .5, vh(grain.xyz*773.) - .38, vh(grain.xyz*619.) - .5);
  p += (way*1.5 + vec3(sin(p.y*1.6 + p.z + uTime*.3), .4 + sin(p.z*1.8 + p.x*1.2 + uTime*.23), sin(p.x*1.5 + p.y - uTime*.27))*.55)*away; p += way*.012*sin(uTime*(.5 + h) + h*40.);
  vec3 w = (modelMatrix*vec4(p, 1.)).xyz, s = w - uShe; w += s/max(length(s), .05)*.55*exp(-dot(s, s)*1.9)*(.6 + .8*h); for (int i = 0; i < 4; i++) { vec3 q = w - uPuff[i].xyz; w += q/max(length(q), .05)*uPuff[i].w*exp(-dot(q, q)*1.1)*(.5 + h); }
  vec4 m = viewMatrix*vec4(w, 1.); gl_Position = projectionMatrix*(m - vec4(0., 0., dot0*1.3, 0.)); /* the large ones lie a little further back, so that they fill the gaps between the small ones and do not cover them */ vec2 at = gl_Position.xy/gl_Position.w; float seen = k*(1. - smoothstep(.58, 1., o + (h - .5)*.10))*(1. - .93*uWords*(1. - smoothstep(-.60, -.36, at.y + (h - .5)*.16))*(1. - smoothstep(.62, 1., abs(at.x)))), /* where the words are it stays white */ near = smoothstep(.25, 1.1, -m.z); if (seen*near < .01) gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = dot0*(.35 + .65*smoothstep(0., .6, seen))*uPix/max(.1, -m.z);
  vec3 c = tint.rgb; c = c*(c*(c*.305306 + .682171) + .012523); vC = mix(voidAt(normalize(w - cameraPosition)), c*uLit, smoothstep(0., .85, seen)*near);
}`;
const FS = 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2. - 1.; float r = dot(q, q);\n#ifdef SOFT\nfloat e = fwidth(r); gl_FragColor = vec4(vC, 1. - smoothstep(1. - e, 1. + e, r));\n#else\nif (r > 1.) discard; gl_FragColor = vec4(vC, 1.);\n#endif\n}';

async function open(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} (${r.status})`); const d = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), f = new Float32Array(d, 0, 8), n = new Uint32Array(d, 32, 4); // where it begins, how large it is, the size of the largest grain, how bright; how many grains there are, how many are enough for Low, and how many for something slower still (not used)
  // Neighbors follow each other in there, and only the difference from the one before is written down: first the three places, in two halves each, then size, color and order
  const N = n[0], b = new Uint8Array(d, 48), p = new Uint16Array(N * 4), c = new Uint8Array(N * 4); let at = 0; for (let x = 0; x < 3; x++, at += 2 * N) for (let i = 0, v = 0; i < N; i++) { v = (v + b[at + i] + (b[at + N + i] << 8)) & 0xffff; p[i * 4 + x] = v * 4; } for (let x = 0; x < 5; x++, at += N) for (let i = 0, v = 0; i < N; i++) { v = (v + b[at + i]) & 255; if (x) c[i * 4 + x - 1] = v; else p[i * 4 + 3] = v * 257; }
  return { lo: f.slice(0, 3), size: f.slice(3, 6), dot: f[6], lit: f[7], n: N, some: n[1], few: n[2], p, c };
}

export class Glimpses {
  constructor(level) { this.level = level; this.list = {}; this.now = []; this.pix = level.void.uPix; this.words = { value: 1 }; }
  has(id) { return !!FILES[`./data/${id}.bin`]; }
  /** Fetches one of them, unless it is there already. If that does not work, there is nothing to see, and nothing else happens */
  load(id) { const k = (this.list[id] ||= { id, show: 0, want: 0, t: 0 }); return (k.coming ||= open(FILES[`./data/${id}.bin`]).then((d) => this.#make(k, d)).catch((e) => console.warn('No picture of ' + id, e))); }
  #make(k, d) {
    const g = new THREE.BufferGeometry(), L = this.level, soft = L.game.settings.quality !== 'low'; const p = new THREE.BufferAttribute(d.p, 4, true); g.setAttribute('position', p); g.setAttribute('grain', p); /* where it is, and how large */ g.setAttribute('tint', new THREE.BufferAttribute(d.c, 4, true)); k.d = d;
    k.u = { ...U, uPix: this.pix, uWords: this.words, uPuff: L.void.puffs, uShe: { value: L.float.c }, uLo: { value: new V(...d.lo) }, uSize: { value: new V(...d.size) }, uShow: { value: 0 }, uDot: { value: d.dot }, uLit: { value: d.lit } }; k.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: k.u, vertexShader: VS, fragmentShader: FS, alphaToCoverage: soft, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, /* the edge of a grain must not make a hole in the picture */ defines: soft ? { SOFT: 1 } : {} })); k.mesh.frustumCulled = false; k.mesh.visible = !L.begun; /* drawn once while everything is being loaded, with nothing to see of it: otherwise the picture would stop for a moment when it comes for the first time */ k.mesh.userData.noWall = true; k.mesh.renderOrder = 1; this.#fit(k); this.level.scene.add(k.mesh);
  }
  /** As many grains as this computer should draw. Fewer of them are larger */
  #fit(k) { const { d } = k, q = this.level.game.settings.quality, n = q === 'low' ? d.some : d.n; k.mesh.geometry.setDrawRange(0, n); k.u.uDot.value = d.dot * 2.15 * Math.sqrt(d.n / n); }
  quality() { for (const k of Object.values(this.list)) if (k.d) this.#fit(k); }
  /** It comes, in front of whoever is looking, after `wait` seconds and for `stay` of them. `pace`: how much of it comes in a second. One place has to go before the next one can come */
  come(id, { wait = 0, stay = 9, pace = 0.3 } = {}) { this.load(id); const k = this.list[id]; Object.assign(k, { want: 1, wait, stay, pace, t: 0, placed: false, quick: false }); if (!this.now.includes(k)) this.now.push(k); }
  /** All of them go, because she is thinking of something else */
  leave(quick) { for (const k of this.now) { k.want = 0; k.quick = quick; } }
  #place(k) { const P = PLACES[k.id], F = this.level.float; k.yaw = F.toYaw; k.mid = a.set(...P.mid).clone(); k.at = k.mid.clone().applyAxisAngle(UP, k.yaw); k.at.add(F.fresh ? F.c : F.eye).y += P.up; const s = k.mid.clone().applyAxisAngle(UP, F.toYaw).setY(0).normalize(); k.drift = s.multiplyScalar(-0.10).setY(-0.02); k.placed = true; }
  update(dt) {
    const calm = this.level.calm; for (const k of this.now) {
      if (k.wait > 0) { k.wait -= dt; if (k.want) continue; } if (k.want && !k.placed && this.now.some((o) => o !== k && o.show > 0.3)) continue; if (!k.mesh) { if (!k.want) k.show = 0; continue; } if (!k.placed) { if (!k.want) continue; this.#place(k); this.level.arrives(k.id); } k.t += dt; if (k.t > k.stay) k.want = 0;
      const v = k.quick ? 0.8 : k.pace; k.show = clamp(k.show + (k.want ? v : -v) * dt); k.at.addScaledVector(k.drift, dt * (calm ? 0.3 : 1)); k.yaw += dt * 0.012; const m = k.mesh; m.visible = k.show > 0; m.rotation.y = k.yaw; m.position.copy(k.at).sub(a.copy(k.mid).applyAxisAngle(UP, k.yaw)); k.u.uShow.value = k.show;
    }
    this.now = this.now.filter((k) => k.want || (k.show > 0 && k.placed));
  }
  /** Now it begins, and nothing is there yet */
  ready() { for (const k of Object.values(this.list)) if (k.mesh) k.mesh.visible = false; }
  /** How much of a place is there just now, 0 to 1 */
  amount(id) { return this.list[id]?.show || 0; }
  /** Something of it to look at, or nothing */
  look(out) { let best = null; for (const k of this.now) if (k.mesh && k.placed && k.show > 0.3 && (!best || k.show > best.show)) best = k; return best && out.copy(best.at); }
}
