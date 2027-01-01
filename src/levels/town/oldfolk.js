import * as THREE from 'three';
import { Crowd, fetchPeople, NB, Person } from '../../entities/crowdfolk.js';
import { clamp, dampAngle, wrapAngle } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { along } from './street.js';
import { sitting } from './sit.js';

// The people of October 1937: the figures in winter clothes from the Christmas market, in the dark wool of a fishing town. They are only fetched when the fog comes in for the first time.

const V3 = THREE.Vector3, C = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const wear = ([coat, trim, hat, scarf, legs, shoe = '#1d1712'], gray = 0) => ({ coat: C(coat), trim: C(trim), hat: C(hat), scarf: C(scarf), legs: C(legs), shoe: C(shoe), glove: C('#2a2522'), more: gray });

function cloth(stock) {
  return (bones, near) => {
    const P = stock.pieces, S = stock.size, h = stock.people.find((p) => p.name === 'w4').H, LIPS = [h[15], h[16] + 0.022, h[17] + 0.125].map((v) => v.toFixed(4)).join(','), m = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), list = (f) => P.map(f).join(',');
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uBones: { value: bones }, uPics: { value: stock.pics }, uCatAt: shared.uCat });
      s.vertexShader = `uniform highp sampler2D uBones; attribute float row; attribute vec4 bone; attribute vec3 pull; attribute vec2 what; ${near ? 'attribute vec3 jaw, shut;' : ''} varying vec2 vUv2; varying vec3 vTint, vWp, vRest; varying float vSky, vGray; flat varying ivec2 vWhat; const int PART[${P.length}] = int[](${list((p) => p[0])});\nvec4 cell(int x){ return texelFetch(uBones, ivec2(x, int(row + .5)), 0); }\n` + s.vertexShader
        .replace('#include <beginnormal_vertex>', `vec4 pw = vec4(pull, max(0., 1. - pull.x - pull.y - pull.z)); vec4 m0 = vec4(0.), m1 = vec4(0.), m2 = vec4(0.); for (int i = 0; i < 4; i++) { if (pw[i] < .003) continue; int b = int(bone[i] + .5)*3; m0 += pw[i]*cell(b); m1 += pw[i]*cell(b + 1); m2 += pw[i]*cell(b + 2); }
          vec3 objectNormal = normalize(vec3(dot(m0.xyz, normal), dot(m1.xyz, normal), dot(m2.xyz, normal))); int piece = int(what.x + .5), part = PART[piece]; vTint = part == 0 ? vec3(1.) : cell(${NB * 3 - 1} + part).rgb; vWhat = ivec2(piece, int(cell(${NB * 3 + 1}).w + .5)); vGray = cell(${NB * 3 + 6}).w; vSky = what.y/255.; vUv2 = uv;`)
        .replace('#include <begin_vertex>', `vec4 q4 = vec4(position*${S.toFixed(3)} - vec3(${(S / 2).toFixed(3)}, .1, ${(S / 2).toFixed(3)}), 1.); vRest = q4.xyz; ${near ? `q4.xyz += (jaw*cell(${NB * 3 + 2}).w + shut*cell(${NB * 3 + 3}).w)*.02;` : ''} vec3 transformed = vec3(dot(m0, q4), dot(m1, q4), dot(m2, q4)); vWp = transformed;`);
      s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uPics; uniform vec3 uCatAt; varying vec2 vUv2; varying vec3 vTint, vWp, vRest; varying float vSky, vGray; flat varying ivec2 vWhat; const int LAY[${P.length}] = int[](${list((p) => p[1])}); const float GLO[${P.length}] = float[](${list((p) => p[3].toFixed(3))}); int lay;
        float grainy(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
        float clearOf(vec3 at){ vec3 a = uCatAt + vec3(0.,.25,0.) - cameraPosition, q = at - cameraPosition; float l = length(a), t = dot(q, a)/l, k = smoothstep(.20, .42, length(q - a*t/l)); return max(k, smoothstep(l - .5, l - .2, t))*smoothstep(.45, 1.1, length(q)); }\n` + s.fragmentShader
        .replace('#include <map_fragment>', `float show = clearOf(vWp); if (show < .97 && show < grainy(floor(gl_FragCoord.xy))*.94 + .03) discard; lay = LAY[vWhat.x]; if (vGray > .5 && (vWhat.x == 2 || vWhat.x == 3 || (vRest.y > .1 && vRest.y < .5))) discard; /* Martha: what the skirt covers */ if (lay == 255) { diffuseColor.rgb = texture(uPics, vec3(vUv2, float(vWhat.y))).rgb; float l = dot(diffuseColor.rgb, vec3(.3,.6,.1)); if (vWhat.x == 2) diffuseColor.rgb = vTint*l*3.2; else if (vWhat.x == 1 || vRest.y > 1.46) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95,.93,.90)*(.18 + l*1.5), vGray*(vWhat.x == 1 ? 1. : max(smoothstep(.16,.07,l)*step(1.58, vRest.y), smoothstep(-.22,-.02, (2.*diffuseColor.g - diffuseColor.r - diffuseColor.b)/max(l, .02)))));
            if (vGray > .5 && vWhat.x != 1 && vRest.z > 0.) { /* an old face: folds from the nose to the mouth, lines on the forehead and beside the eyes, paler skin. Measured from the lips */ vec3 f = vRest - vec3(${LIPS}); float x = abs(f.x), y = f.y, skin = 1. - smoothstep(-.22,-.02, (2.*diffuseColor.g - diffuseColor.r - diffuseColor.b)/max(l, .02)), a = 0.; a += .55*smoothstep(.0042, 0., abs(x - (.019 + .3*(.034 - y))))*smoothstep(-.016, 0., y)*smoothstep(.036, .026, y); for (int i = 0; i < 4; i++) { float h = .098 + .0105*float(i) + .003*sin(x*70. + float(i)*2.); a += .34*smoothstep(.0022, 0., abs(y - h))*smoothstep(.046, .03, x); } for (int i = 0; i < 3; i++) a += .4*smoothstep(.0018, 0., abs(y - .066 - (x - .05)*(float(i) - 1.)*.7))*smoothstep(.046, .052, x)*smoothstep(.07, .06, x); a += .4*smoothstep(.0035, 0., abs(y - .046 + .004*cos(x*60.)))*smoothstep(.016, .022, x)*smoothstep(.046, .038, x); a += .25*smoothstep(.0016, 0., abs(fract(x*130.) - .5)*.012)*smoothstep(.012, .007, abs(y - .003))*smoothstep(.022, .015, x); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33)))*vec3(1.16,.99,.88), .38*skin); diffuseColor.rgb *= 1. - clamp(a, 0., .6)*skin; } }
          else { /* wool, woven or knitted: a fine twill, and lint */ vec2 q = vUv2*8.*vec2(260., 260.); float near_ = clamp(1.4 - fwidth(q.x)*.8, 0., 1.), t = sin((q.x + q.y)*1.1)*.5 + .5, n = grainy(floor(q*.5)); diffuseColor.rgb = vTint*(.86 + near_*(.20*t + .22*n - .16)); } float sky = (gl_FrontFacing ? vSky : vSky*.3)*.68 + .32; diffuseColor.rgb *= mix(.62, 1., sky);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.95 - GLO[vWhat.x]*.9, .1, 1.);')
        .replace('#include <aomap_fragment>', '{ reflectedLight.indirectDiffuse *= sky; reflectedLight.indirectSpecular *= sky*sky; }');
    }; m.customProgramCacheKey = () => 'oldfolk' + near; return m;
  };
}

/** Those who are out in the fog: figure, clothes, from where to where along the street, on which side, how fast */
const OUT = [
  ['m4', ['#20242c', '#14161a', '#23262b', '#3a3f45', '#2b2926'], 5.5, 13, -2.2, 0.95], ['m2', ['#3a3226', '#1d1a16', '#2b2926', '#54503f', '#24221f'], 14.5, 21, 2.3, 1.05], ['w3', ['#2c2f38', '#191a1e', '#3b2d2f', '#5a5148', '#25232a'], 21.5, 15, -2.3, 0.85],
  ['m5', ['#31332a', '#1a1a17', '#1c1f26', '#3d3a33', '#33302b'], 27.5, 22, 2.1, 0.9], ['m1', ['#1b2230', '#12151b', '#1b2230', '#2a2e36', '#27282b'], 9.5, 4.5, 2.2, 1.1], ['w5', ['#4a3b34', '#241c18', '#2a2322', '#6b6355', '#2a2724'], 24.5, 28, -2.0, 0.9],
];
/** And those who stand together and talk: two at the corner by the beach, two by the shops */
const STAND = [[['m3', ['#24211d', '#161412', '#2d3138', '#4b4a44', '#2b2b2c']], ['m4', ['#33372f', '#1b1c19', '#20242c', '#2f3338', '#29251f']], [[25.4, 4.6], [25.9, -4.4], [26.6, 3.6]]], [['w1', ['#3a2a30', '#1e1719', '#3a2a30', '#675d50', '#262329']], ['m2', ['#262b35', '#15181d', '#2b2926', '#3e4046', '#2c2a27']], [[10.9, -4.2], [11.9, 3.7], [13.2, -4.2], [9.6, 3.6]]]];

/** A long wool skirt over her lap and down to the ankles. Its own directions: origin on the ground under the chair, +z to the front */
function skirt() {
  const N = 44, M = 30, pos = [], idx = [], way = [[0.66, -0.02, 0.17, 0.12], [0.625, 0.08, 0.215, 0.15], [0.60, 0.24, 0.25, 0.17], [0.58, 0.39, 0.265, 0.19], [0.52, 0.475, 0.265, 0.20], [0.38, 0.505, 0.27, 0.23], [0.21, 0.51, 0.285, 0.26], [0.075, 0.505, 0.30, 0.28]], lerp4 = (k) => { const f = k * (way.length - 1), i = Math.min(way.length - 2, Math.floor(f)), t = f - i, c = (j, n) => { const a = way[Math.max(0, i - 1)][n], b = way[i][n], d = way[i + 1][n], e = way[Math.min(way.length - 1, i + 2)][n]; void j; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3); }; return [c(0, 0), c(0, 1), c(0, 2), c(0, 3)]; };
  for (let j = 0; j <= M; j++) { const k = j / M, [y, z, w, d] = lerp4(k), q = lerp4(Math.min(1, k + 0.02)), p = lerp4(Math.max(0, k - 0.02)), ty = q[0] - p[0], tz = q[1] - p[1], l = Math.hypot(ty, tz), ny = -tz / l, nz = ty / l; for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * 2, x = Math.sin(a * 1.57) * w, e = (1 - Math.cos(a * 1.57)) * d, dip = 0.022 * Math.exp(-((a / 0.2) ** 2)) * (k < 0.72 ? 1 : 0.4), fold = (0.004 + 0.016 * k * k) * Math.sin(a * 17 + 2.1 * Math.sin(k * 3.1)) + 0.006 * k * Math.sin(a * 31 + k * 5), s = e + dip - fold; pos.push(x + fold * a * 0.5, Math.max(0.015, y + ny * s), z + nz * s); } }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export class OldFolk {
  constructor(level) { this.level = level; this.on = false; }
  /** chair: where Martha Atkins sits: { x, y, z, yaw } */
  async fetch(chair) {
    if (this.asked) return; this.asked = true; const L = this.level, low = L.game.settings.quality === 'low', S = await fetchPeople(L.game.renderer, low ? 512 : 1024, { base: import.meta.env.BASE_URL + 'photo/market/', file: 'crowd.bin', pic: 'v_', small: 'm_', aside: true }), make = cloth(S), old = L.scene.children.length;
    const crowd = (this.crowd = new Crowd(L, 16, make, null, null, S)); crowd.reachNear = 9; for (const f of crowd.meshes) for (const l of f) l.m.receiveShadow = true; const body = () => { const b = L.physics.addCylinder({ x: 0, z: 0, r: 0.17, top: 60, bottom: -5, tag: 'nocam' }); b.soft = true; b.on = false; return b; };
    const add = (fig, w, tall = 1, gray = 0) => { const p = crowd.add(new Person(crowd, fig, wear(w, gray), tall)); p.body = body(); p.on = false; return p; };
    const M = (this.martha = add('w4', ['#4b3a44', '#221a1e', '#3b3034', '#a59a88', '#3a3136'], 0.96, 0.95)); M.pos.set(chair.x, chair.y, chair.z); M.yaw = chair.yaw; M.play('rest', true); sitting(M, 0.46, { knees: 0.05, feet: [0.1, 0.02] }); M.arms = { L: { at: new V3(0.085, 0.63, 0.30), z: new V3(-0.75, -0.2, 0.62), y: new V3(0, 1, 0.15), out: 0.9 }, R: { at: new V3(-0.045, 0.655, 0.315), z: new V3(0.8, -0.2, 0.55), y: new V3(0, 1, 0.15), out: 0.9 } }; { const s = new THREE.Mesh(skirt(), new THREE.MeshStandardMaterial({ color: '#2f2a31', roughness: 1, side: THREE.DoubleSide })); s.position.copy(M.pos); s.rotation.y = M.yaw; s.castShadow = s.receiveShadow = true; s.userData.noWall = true; L.scene.add(s); } M.body.r = 0.26; M.body.t0 = chair.y + 1.3; M.body.b0 = chair.y;
    this.walk = OUT.slice(0, low ? 3 : 6).map(([fig, w, a, b, o, v]) => { const p = add(fig, w, 0.97 + Math.random() * 0.06); Object.assign(p, { from: a, to: b, o, pace: v, k: Math.random() }); p.play('walk', true); return p; });
    this.pairs = STAND.map(([a, b, spots]) => { const clear = (x, z) => [0, 1, 2, 3, 4, 5, 6, 7].every((n) => !L.physics.solid(x + Math.cos(n * 0.785) * 0.4, L.heightAt(x, z) + 0.9, z + Math.sin(n * 0.785) * 0.4, 0.05)), q = spots.map(([i, o]) => along(i, o)).find((q) => [-0.45, 0, 0.45].every((s) => clear(q.x + Math.cos(q.yaw) * s, q.z - Math.sin(q.yaw) * s))) || along(...spots[0]), two = [a, b].map(([fig, w], n) => { const p = add(fig, w), s = n ? 1 : -1; p.pos.set(q.x + Math.cos(q.yaw) * s * 0.42, 0, q.z - Math.sin(q.yaw) * s * 0.42); p.pos.y = L.heightAt(p.pos.x, p.pos.z); p.yaw = p.home = q.yaw - (Math.PI / 2) * s; p.play(n ? 'chat' : 'rest', true); return p; }); two[0].pal = two[1]; two[1].pal = two[0]; return two; });
    this.objs = L.scene.children.slice(old); this.show(this.on);
  }
  show(on) { this.on = on; if (!this.crowd) return; for (const p of this.crowd.list) { p.on = on; p.body.on = on; L_(p, this.level); } for (const o of this.objs) o.visible = on; }
  update(dt) {
    if (!this.crowd || !this.on) return; const L = this.level, cat = this.level.game.player, sees = (p, far) => { const d = Math.hypot(p.pos.x - cat.pos.x, p.pos.z - cat.pos.z); return d < far ? (p.eye_ ||= new V3()).copy(cat.pos).setY(cat.pos.y + 0.25) : null; };
    for (const p of this.walk) { const a = along(p.from, p.o), b = along(p.to, p.o), l = Math.hypot(a.x - b.x, a.z - b.z); const way = p.to > p.from ? 1 : -1, i = p.from + (p.to - p.from) * p.k, q = along(i, p.o * way), n = along(i + way * 0.08, p.o * way), near = Math.hypot(q.x - cat.pos.x, q.z - cat.pos.z) < 0.8 && Math.abs(cat.pos.y - p.pos.y) < 0.8, go = near ? 0 : p.pace * dt; p.k += go / l; if (p.k >= 1) { p.k = 0; [p.from, p.to] = [p.to, p.from]; } if (near !== p.held) { p.held = near; p.play(near ? 'look' : 'walk'); }
      p.pos.set(q.x, L.heightAt(q.x, q.z), q.z); p.yaw = dampAngle(p.yaw, Math.atan2(n.x - q.x, n.z - q.z), 4, dt); p.look = sees(p, 3.2); L_(p, L); p.tick(dt, go); }
    for (const two of this.pairs) { const t = L.time, n = Math.floor(t / 5) % 2; two.forEach((p, i) => { p.talk = i === n ? 1 : 0; if (i === n !== p.turn_) { p.turn_ = i === n; p.play(i === n ? 'chat' : 'rest'); } p.look = sees(p, 2.4) || p.pal.lips((p.eye2 ||= new V3())); p.tick(dt, 0); }); }
    const M = this.martha; M.look = sees(M, 7); if ((M.idle = (M.idle || 3) - dt) < 0) { M.idle = 5 + Math.random() * 5; M.play(Math.random() < 0.6 ? 'rest' : 'wait'); } M.tick(dt, 0);
  }
  see(cam) { if (!this.crowd || !this.on) return; const t = this.level.time, dt = Math.min(0.1, Math.max(0, t - (this.seen ?? t))); this.seen = t; this.crowd.update(dt, cam); }
}
const L_ = (p, L) => { if (p.body.on) L.physics.move(p.body, p.pos.x, p.pos.z); };
void clamp; void wrapAngle;
