import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { R, SIDES, shape } from '../planet/ball.js';
import { OUTSIDE } from '../planet/air.js';
import { DAWN, GLSL_HOURS, SUN as NOON } from '../planet/hours.js';
import { GLSL_BLOOM, GLSL_TINT } from '../planet/ground.js';
import { Toy } from '../toy.js';
import { OPEN } from '../ship/goal.js';
import { SUN } from './sky.js';

// The small light that is not a scratch in the glass: the small world, as one sees it from the shuttle. It has exactly the shape of the place where she lands (levels/planet/ball.js), and the same hour on every side of it.
// It is 24 kilometers away. What is that far is drawn nearer and smaller, which looks the same.

const V = THREE.Vector3, v = new V(), w = new V(), n = new V(), FAR = 24000, DRAWN = 3000, AIR = 70;
export const PLACE = new V(0.48, 0.10, 0.87).normalize().multiplyScalar(FAR);
const back = OUTSIDE.clone().invert();

/** High hills are drawn lower and rounder than they are, or the highest would be a point on the edge of the ball */
const low = (h) => (h > 12 ? 12 + 9 * (1 - Math.exp((12 - h) / 9)) : h);
/** The ball. Its colors come from the same place as those of the ground she lands on: five regions, each with its hour, and in each of them what grows there, bare ground, flowers, rock on the mountain and on steep slopes, and the shores (levels/planet/ground.js) */
function ball(fine) {
  const N = fine ? 160 : 88, W = N + 1, g = new THREE.BufferGeometry(), pos = new Float32Array(6 * W * W * 3), h = new Float32Array(6 * W * W), ix = []; let k = 0;
  for (const [o, a, b] of SIDES) { const s = k; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++, k++) { const x = Math.tan(((i / N) * 2 - 1) * Math.PI / 4), y = Math.tan(((j / N) * 2 - 1) * Math.PI / 4); v.set(o[0] + a[0] * x + b[0] * y, o[1] + a[1] * x + b[1] * y, o[2] + a[2] * x + b[2] * y).normalize(); h[k] = shape(v.x, v.y, v.z); v.multiplyScalar(R + low(Math.max(0, h[k]))).toArray(pos, k * 3); if (i < N && j < N) { const q = s + j * W + i; ix.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); } } }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('high', new THREE.BufferAttribute(h, 1)); g.setIndex(ix); g.computeVertexNormals(); v.fromBufferAttribute(g.attributes.normal, 0); if (v.dot(w.fromBufferAttribute(g.attributes.position, 0)) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); } g.computeBoundingSphere(); return g;
}
const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n31(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.); return mix(mix(mix(h31(i), h31(i + e.yxx), f.x), mix(h31(i + e.xyx), h31(i + e.yyx), f.x), f.y), mix(mix(h31(i + e.xxy), h31(i + e.yxy), f.x), mix(h31(i + e.xyy), h31(i + e.yyy), f.x), f.y), f.z); }
float fb(vec3 p){ return n31(p)*.5 + n31(p*2.1 + 3.)*.26 + n31(p*4.3 + 7.)*.14 + n31(p*9.1 + 1.)*.10; }`;
function skin() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 }); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSunW: { value: SUN }, uSunB: { value: NOON }, uDawnB: { value: DAWN } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float high; varying float vH; varying vec3 vO, vU, vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = high; vO = position; vU = normal; vW = normalize(mat3(modelMatrix)*position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vO, vU, vW; uniform vec3 uSunW, uSunB;' + NOISE + GLSL_HOURS + GLSL_TINT + GLSL_BLOOM).replace('#include <map_fragment>', /* glsl */`
      vec3 u0 = normalize(vO); float a = fb(vO*.021), b = fb(vO*.075 + 9.), c = fb(vO*.33 + 4.), sun = dot(normalize(vW), uSunW), t = clamp((c - .5)*2.2 + .5, 0., 1.); vec4 r = regionAt(hourAt(u0) + (a - .5)*30. + (b - .5)*9.); float night = 1. - r.x - r.y - r.z - r.w;
      float grows = dot(r, vec4(.60, .88, .80, .62)) + night*.84, soft = smoothstep(.16, -.16, (a*.34 + b*.46 + c*.20 - .33)/.34 - grows), rocky = max(smoothstep(.92, .80, dot(normalize(vU), u0) + (c - .5)*.1), smoothstep(16., 23., vH + (b - .5)*8.)*.85), wet = smoothstep(.12, -.02, vH);
      vec3 col = mix(looseT(r, t), mix(lowT(r, t), mossT(r, t), smoothstep(.42, .58, a*.45 + b*.55)), soft); float d = fb(vO*.12 + 21.); col = mix(col, petal(r, fb(vO*.05 + 33.)*1.5 - .25)*.68, smoothstep(.52, .62, d*.8 + c*.2)*soft*.75*(1. - night*.5)); col = mix(col, rockT(r, t), rocky);
      float shore = smoothstep(1.35, .35, vH + (c - .5)*.75), flats = r.w*smoothstep(2.6, 1., vH + (b - .5)*2.); col = mix(col, looseT(r, .75)*.95, shore*(1. - rocky)); col = mix(col, mix(vec3(.58,.50,.47), vec3(.70,.63,.60), t), flats*(1. - soft*.75)*(1. - rocky)*.8); col *= .72 + .56*c; col = mix(vec3(dot(col, vec3(.3,.5,.2))), col, 1.25); /* the air takes some of it away again */ col = mix(max(col, 0.), vec3(.030,.070,.080), wet); diffuseColor.rgb = col; float haze = 1. - exp(-.55/max(abs(dot(normal0, normalize(vViewPosition))), .16));`.replace('normal0', 'normalize(vNormal)'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .13, wet);').replace('#include <opaque_fragment>', /* glsl */`
      { float day = smoothstep(-.16, .22, sun); vec3 air = mix(vec3(.006,.010,.018), mix(vec3(.62,.27,.13), vec3(.42,.52,.54), smoothstep(-.02, .36, sun)), day); outgoingLight = mix(outgoingLight, air, haze*mix(.62, .40, day)); outgoingLight += diffuseColor.rgb*vec3(.10,.13,.17)*smoothstep(.1, -.2, sun)*.7; }
      #include <opaque_fragment>`);
  }; return m;
}
/** The thin air around it, lit from one side. At the edge of the night it is red */
const halo = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uSunW: { value: SUN }, uMid: { value: new V() }, uR: { value: R } }, vertexShader: 'varying vec3 vW; void main(){ vec4 p = modelMatrix*vec4(position, 1.); vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
  fragmentShader: `varying vec3 vW; uniform vec3 uSunW, uMid; uniform float uR; void main(){ vec3 d = normalize(vW - cameraPosition), m = uMid - cameraPosition; float t = dot(m, d); vec3 q = d*t - m; float h = (length(q) - uR)/(uR*${(AIR / R).toFixed(3)}); vec3 u = normalize(q); float s = dot(u, uSunW), day = smoothstep(-.30, .25, s), a = exp(-max(h, 0.)*4.6)*smoothstep(1., .55, h)*step(0., t); vec3 c = mix(vec3(1.05,.40,.15), vec3(.50,.68,.74), smoothstep(-.12, .34, s))*day; float f = pow(max(dot(d, uSunW), 0.), 6.); c += vec3(1.3,.72,.34)*f*1.6; gl_FragColor = vec4(c*a*.95, 1.); }` });

export class World extends Toy {
  /** Nobody flies there before the satellite dish, the air bubble maker and Tomek's outlets are done, and until then it is no goal anywhere. The way back to the ship is always open (rush.js) */
  get open() { return OPEN(this.game); }
  /** What comes before it */
  get first() { const L = this.level; return L.log.get(!this.game.noted('dish') ? 'space:dish' : !L.around?.walk?.has && L.log.get('space:bubble') ? 'space:bubble' : 'space:vents'); }
  /** What a quest that leads there says, and where it points */
  next(text) { return this.open ? text : this.first.next(); }
  marks() { return this.open ? [{ x: PLACE.x, y: PLACE.y, z: PLACE.z, near: R + 600, label: 'The small light' }] : this.first.marks(); }
  constructor(level) {
    super(level, 'light'); this.pos = PLACE; const g = (this.group = new THREE.Group()), b = new THREE.Mesh(ball(level.photo), skin()); this.air = new THREE.Mesh(new THREE.SphereGeometry(R + AIR, 64, 40), halo()); this.air.renderOrder = 1; b.quaternion.copy(back); g.add(b, this.air); g.traverse((o) => { o.userData.noWall = true; o.frustumCulled = false; }); level.scene.add(g); { /* far away from her the ship is a light too, a warm one */ const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, 'rgba(255,246,226,1)'); f.addColorStop(0.16, 'rgba(255,214,150,.85)'); f.addColorStop(0.4, 'rgba(255,176,96,.16)'); f.addColorStop(1, 'rgba(255,160,80,0)'); x.fillStyle = f; x.fillRect(0, 0, 64, 64); this.ship = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: false })); this.ship.scale.setScalar(0.022); this.ship.frustumCulled = false; level.scene.add(this.ship); } this.high = FAR; this.glow = this.#fire();
    level.solids.push((p, out) => this.far(p, out)); level.spots.push({ pos: PLACE, r: R, near: 900, on: () => !this.dive && this.open, label: () => 'Go down and land', act: () => this.down() });
    level.log.add({ id: 'space:light', main: true, title: 'The small light', from: 'Matti\u2019s map', act: 'light', about: 'There\u2019s a small light far away from the ship, on the side of the planet with the ring. Matti\u2019s map is the only one that shows it, and the clicks on his radio come from there.', begun: () => this.open, done: () => this.game.noted('map_on') /* she has got there, and not only flown toward it */, next: () => 'Turn toward the small light, on the side of the planet with the ring, and click. Tern 2 gets there in a few seconds', marks: () => [{ x: PLACE.x, y: PLACE.y, z: PLACE.z, near: R + 600, label: 'The small light' }] });
    { const G = this.game; level.log.add({ id: 'space:map', get title() { return G.noted('map_name') ? 'The finished map' : 'An unfinished map'; }, from: 'Matti', main: true, first: true, about: 'Matti drew nine places from far away, through the glass, and put a question mark next to each of them. Juno has the map in front of her. She crosses them out, one after the other.', begun: () => G.noted('map_on') && G.noted('mat_home'), done: () => G.noted('portal'), count: () => (G.noted('map_name') ? [Math.floor(G.fulfillment), G.goal] : null), next: () => this.next(G.noted('map_name') && G.fulfillment >= G.goal ? 'The meter is full. Land on the small world and go up to its highest point, because the portal\u2019s there' : G.noted('map_name') ? 'The portal opens on the small world as soon as the meter is full. The small world is the small light, on the side of the planet with the ring' : 'The rest of his map is on the small world. It\u2019s the small light, on the side of the planet with the ring. Turn toward it and click'), marks: () => this.marks() }); }
  }
  /** Meters above its ground, as a thing one can bump into */
  far(p, out) { w.copy(p).sub(PLACE); const l = w.length(); w.divideScalar(l || 1); out?.copy(w); let h = 0; if (l < R + 90) { n.copy(w).applyQuaternion(OUTSIDE); h = Math.max(0, shape(n.x, n.y, n.z)); } return l - R - h; }
  /** The air in front of the nose begins to shine */
  #fire() { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uTime: shared.uTime, uWide: { value: 1.6 } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vP; uniform float uK, uTime, uWide; ${NOISE} void main(){ vec2 p = vP*vec2(uWide, 1.); p.y += .10; float r = length(p), a = atan(p.x, p.y); float s = n31(vec3(cos(a)*5., sin(a)*5., r*2.2 - uTime*7.))*.6 + n31(vec3(cos(a)*13., sin(a)*13., r*3.4 - uTime*13.))*.4; float f = smoothstep(.10, 1.25, r)*(.35 + .9*s*s*1.7); vec3 c = mix(vec3(1.5,.42,.09), vec3(1.6,1.05,.58), s*s); gl_FragColor = vec4(c*f*uK, 1.); }` })); m.renderOrder = 60; m.frustumCulled = false; m.visible = false; m.userData.noWall = true; this.level.scene.add(m); return m; }
  /** Down through the air. It takes a few seconds, and then the small world is loaded */
  down() {
    const L = this.level, F = L.flight, G = this.game, a = { p: F.pos.clone(), q: L.tern.group.quaternion.clone() }; if (this.dive) return; this.dive = 0.001; L.beam.let(true); F.want = 0; const u = a.p.clone().sub(PLACE), l0 = u.length(); u.divideScalar(l0); const side = v.set(0, 1, 0).cross(u).normalize().clone(), ahead = u.clone().cross(side).normalize(); G.audio.whump(0.6); if (!L.radio.busy) L.radio.say(['Captain Okoro', 'We won\u2019t be able to hear you for a moment. Don\u2019t worry, that\u2019s just the air around you.']); G.note('o_world'); if (G.noted('dish')) L.log.ended('space:light'); /* otherwise nobody has asked her to fly here yet */
    F.held = (dt) => { const t = (this.dive += dt), k = smooth(0, 6.4, t), ang = k * 0.42, h = l0 + (R + 95 - l0) * k; w.copy(u).multiplyScalar(Math.cos(ang)).addScaledVector(ahead, Math.sin(ang)); F.pos.copy(PLACE).addScaledVector(w, h); /* first she looks straight at it, then more and more along the ground */ v.copy(ahead).multiplyScalar(Math.cos(ang)).addScaledVector(u, -Math.sin(ang)); const tip = 1.57 - 0.92 * smooth(0.6, 5.6, t); v.multiplyScalar(Math.cos(tip)).addScaledVector(w, -Math.sin(tip)); const yaw = Math.atan2(v.x, v.z), pitch = -Math.asin(clamp(v.y, -1, 1)), j = smooth(0, 2.6, t); F.yaw = F.toYaw = F.yaw + Math.atan2(Math.sin(yaw - F.yaw), Math.cos(yaw - F.yaw)) * Math.min(1, j * 0.12); F.pitch = F.toPitch = F.pitch + (pitch - F.pitch) * Math.min(1, j * 0.12); F.vel.set(0, 0, 0); F.push.set(0, 0, 0); const heat = smooth(2.2, 5, t); G.rig.shake = Math.max(G.rig.shake || 0, heat * 0.5); if (heat > 0.05 && (this.hum = (this.hum || 0) - dt) <= 0) { this.hum = 0.28; G.audio.hiss({ f0: 300 + heat * 500, f1: 240 + heat * 700, t: 0.7, g: 0.10 * heat, q: 0.5, type: 'lowpass' }); } if (t > 5.4 && !this.dark) { this.dark = true; G.hud.fade(true, '#f4d9b4'); } if (t > 6.7 && !this.gone) { this.gone = true; try { sessionStorage.setItem('catexplorer.by', 'tern'); } catch { /* then she simply stands there */ } G.go('planet'); } };
  }
  update(dt) {
    this.level.found.way = this.open; const F = this.level.flight; this.high = this.far(F.pos); if (!this.dive && this.high < 190) this.down(); const k = this.dive ? smooth(1.6, 5.4, this.dive) : 0; this.glow.visible = k > 0.01; this.glow.material.uniforms.uK.value = k * 0.9; this.glow.material.uniforms.uWide.value = this.game.camera.aspect;
  }
  /** Right before the picture: far away it is drawn nearer and smaller */
  look(camera) { v.copy(PLACE).sub(camera.position); const d = v.length(), s = Math.min(1, DRAWN / d); this.group.position.copy(camera.position).addScaledVector(v, s); this.group.scale.setScalar(s); this.group.updateMatrixWorld(true); { const m = this.level.middle, l = v.copy(m).sub(camera.position).length(), a = smooth(900, 2600, l); this.ship.visible = a > 0; if (a) { this.ship.position.copy(camera.position).addScaledVector(v, DRAWN / l); this.ship.material.opacity = a; } } const u = this.air.material.uniforms; u.uMid.value.copy(this.group.position); u.uR.value = R * s; }
  markers() { if (!this.open) return []; const far = this.high < 3000; return [{ pos: far ? this.level.middle : PLACE, label: far ? 'The Kittiwake' : 'A small light' }]; }
}
