import * as THREE from 'three';
import { rng } from '../../../core/util.js';
import { shared } from '../../../world/materials.js';
import { AREA, AT, F, RING, TOP, W, onRing } from './place.js';

// Loose sand, grain by grain. Four kinds, all moved by the graphics card:
//   0  what lies on the floor. When the stone sounds it hops, rises into the opening of the ring and hangs there like a skin, until the sound stops. She can walk through it
//   1  what rolls down the slopes while the hollow opens
//   2  what runs off the stones, in threads
//   3  what flies from under Kevin's paws
// pit.js gives them the ground as a picture, so that every grain lies on it.

const V = THREE.Vector3, TAU = Math.PI * 2;

export class Grains {
  constructor(level, pit) {
    const low = level.game.settings.quality === 'low', k = low ? 0.5 : 1, n = [6500, 5000, 5000, 6500].map((c) => Math.round(c * k)), all = n.reduce((a, b) => a + b, 0), R = rng(77), a = new Float32Array(all * 3), b = new Float32Array(all * 3), r = new Float32Array(all * 4), kind = new Float32Array(all), v = new V(), { ro, ri, thick, joints, fallen, sunk } = RING; let i = 0;
    const put = (what, x, y) => { x.toArray(a, i * 3); y.toArray(b, i * 3); r.set([R(), R(), R(), R()], i * 4); kind[i++] = what; }, t = new V();
    for (let c = 0; c < n[0]; c++) { const u = R.range(-1.75, 1.75), d = R.range(-1.1, 1.25), s = Math.sqrt(R()) * (ri - 0.03), q = R.range(0.02, 0.98) * Math.PI, y = Math.sin(q) * s, x = Math.cos(q) * s; v.set(AT.x + W.x * u + F.x * d, 0, AT.z + W.z * u + F.z * d); if (y < sunk + 0.02) { c--; continue; } onRing(x, y, R.range(-0.012, 0.012), t); put(0, v, t); }
    for (let c = 0; c < n[1]; c++) put(1, v.set(0, 0, 0), t.set(0, 0, 0));
    // Threads: a few places along the edges where much comes down, and a little everywhere
    const at = Array.from({ length: 26 }, () => [R.range(16, 134), R() < 0.55 ? 1 : 0, R.range(0.4, 1)]); for (let c = 0; c < n[2]; c++) { const [w, e, m] = at[Math.floor(R() * at.length)], loose = R() < 0.3, q = ((loose ? R.range(14, joints[fallen]) : w + (R() - 0.5) * 3.2) * Math.PI) / 180, o = (loose ? R() < 0.5 : e) ? ro : ri, d = (R() < 0.7 ? 1 : -1) * (thick / 2 + 0.015) + (R() - 0.5) * 0.012; onRing(Math.cos(q) * o, Math.sin(q) * o, d, v); put(2, v, t.set(m, o === ro ? 1 : 0, 0)); }
    for (let c = 0; c < n[3]; c++) put(3, v.set(TOP.x + R.range(-0.13, 0.13), 0, TOP.z + R.range(-0.13, 0.13)), t.set(R() * 2 - 1, R(), R()));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aTo', new THREE.BufferAttribute(b, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4)); g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
    this.u = { uT: { value: 0 }, uPx: { value: 900 }, uHum: { value: 0 }, uRise: { value: 0 }, uDrop: { value: -1 }, uSlide: { value: 0 }, uPour: { value: 0 }, uTeal: { value: 0 }, uSunny: { value: 1 }, uBout: { value: new THREE.Vector4(-9, -9, 0, 0) }, uHard: { value: 1 }, uGround: { value: pit.tex }, uCat: shared.uCat, uSunD: shared.uSun };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: /* glsl */`
        attribute vec3 aTo; attribute vec4 aR; attribute float aKind; uniform float uT, uPx, uHum, uRise, uDrop, uSlide, uPour, uTeal, uSunny, uHard; uniform vec4 uBout; uniform vec3 uCat, uSunD; uniform sampler2D uGround; varying vec3 vC;
        const vec2 F = vec2(${F.x.toFixed(4)}, ${F.z.toFixed(4)}), W = vec2(${W.x.toFixed(4)}, ${W.z.toFixed(4)}); const vec3 O = vec3(${AT.x.toFixed(2)}, ${AT.y.toFixed(2)}, ${AT.z.toFixed(2)});
        vec2 ground(vec2 p){ vec2 q = clamp((p - vec2(${AREA.x0.toFixed(1)}, ${AREA.z0.toFixed(1)}))*10., vec2(0.), vec2(${(AREA.size * 10 - 0.001).toFixed(3)})); ivec2 i = ivec2(q); vec2 f = fract(q); return mix(mix(texelFetch(uGround, i, 0).rg, texelFetch(uGround, i+ivec2(1,0), 0).rg, f.x), mix(texelFetch(uGround, i+ivec2(0,1), 0).rg, texelFetch(uGround, i+ivec2(1,1), 0).rg, f.x), f.y); }
        void main(){
          vec3 p = position; float on = 0., size = .0026 + .0042*aR.w*aR.w*aR.w, glow = 0., least = 1.3, dark = 0.;
          if (aKind < .5) {
            vec2 g = ground(p.xz); p.y = O.y + g.x + .004; float k = smoothstep(aR.x*.72, aR.x*.72+.28, uRise); on = step(aR.y, uHum*1.6);
            // The ground shakes: it hops, and gathers where the pattern leaves it alone
            p.y += abs(sin(uT*(17.+aR.y*11.) + aR.z*6.28))*(.012+.05*aR.z*aR.z)*uHum*(1.-k);
            vec3 to = aTo; float r = length(vec2(dot(to.xz-O.xz, W), to.y-O.y+.6)); vec3 out_ = vec3(F.x*.936, .352, F.y*.936); to += out_*(sin(r*15. - uT*8.5)*.030 + sin(uT*3.1 + r*4. + aR.z*2.)*.012)*uHum; to += (vec3(sin(uT*23.*aR.x + aR.y*9.), sin(uT*19.*aR.y + aR.z*9.), sin(uT*21.*aR.z + aR.x*9.)))*.0045;
            // She goes through, and it makes way for her
            vec3 c = to - (uCat + vec3(0., .25, 0.)); float d = length(c*vec3(1.,.85,1.)), push = 1.-smoothstep(.16, .62, d); to += (c/max(d,.05)*.34 + out_*sin(aR.w*50.)*.12)*push;
            vec3 up = mix(p, to, k*k*(3.-2.*k)); up.y += sin(k*3.14159)*.22*aR.z; up.xz += W*sin(k*3.14159)*(aR.w-.5)*.5;
            if (uDrop >= 0.) { float t = max(0., uDrop - aR.x*.16); up.y -= 4.9*t*t; up += out_*t*(aR.z-.5)*.35; float fl = O.y + ground(up.xz).x + .004; if (up.y < fl) { up.y = fl; on *= step(uDrop, .9 + aR.y*2.2); k = 0.; } }
            p = up; glow = k*uTeal; size *= mix(1., 1.25, k);
          } else if (aKind < 1.5) {
            // Round and round: it starts somewhere up the slope, gets faster, and is gone in the middle
            float life = fract(aR.w + uT*(.26 + .22*aR.z)), a = aR.x*6.2832, s = mix(4.6, .5, life*life*.55 + life*.45)*(.55+.45*aR.y); vec2 dir = vec2(cos(a), sin(a)); vec2 q = W*dir.x*(s + .9) + F*dir.y*s*.92; q += (W*dir.y - F*dir.x)*sin(life*9. + aR.z*20.)*.05; vec2 g = ground(O.xz + q);
            p = vec3(O.x + q.x, O.y + g.x + .006 + abs(sin(uT*(9.+aR.y*13.) + aR.x*40.))*.045*aR.z, O.z + q.y); on = step(aR.y*.98+.01, uSlide)*step(.05, g.y)*smoothstep(0.,.06,life); size *= 1.25;
          } else if (aKind > 2.5) {
            // Stroke by stroke, the left paw and the right paw: every stroke throws a sheet of sand of its own. What is in the air when he stops still comes down
            float per = 1.15 + aR.x*.35, b = uT - fract((uT + aR.y*per)/per)*per, n = floor(b*6.5), h1 = fract(sin(n*12.99)*437.5), h2 = fract(sin(n*78.23)*193.1), paw = mod(n, 2.)*2.-1.; b = n/6.5 + aTo.y*.045; float t = max(0., uT - b), z = aR.z, up = (2.7 + 2.0*h1)*(.42 + .62*z) + (aR.w-.5)*.5, far = (1.3 + 1.3*h2)*(.55 + .5*z) + (aTo.z-.5)*.35; on = step(uBout.x, b)*step(b, uBout.y);
            vec2 back = -uBout.zw, side = vec2(back.y, -back.x); float slow = 1. - .16*t; p.y = O.y + ground(p.xz).x + .03; p.xz += side*paw*.06 + (back*far + side*(paw*.16 + (h2-.5)*.5 + aTo.x*(.10 + .30*z)))*t*slow*uHard; p.y += (up*t*slow - 4.9*t*t)*mix(.55, 1., uHard); float fl = O.y + ground(p.xz).x + .003; on *= step(t, 1.3); p.y = max(p.y, fl); size = size*2. + .0040*aTo.y*aTo.y; least = 2.4; dark = .16 + .22*step(.5, aTo.y);
          } else {
            float per = .62 + aR.z*.25, c = floor((uT + aR.x*per)/per), t = fract((uT + aR.x*per)/per)*per; vec2 g = ground(p.xz); float top = p.y; p.y -= 4.9*t*t*.9 + .02; p.xz += (F*(aR.y-.5) + W*(aR.w-.5))*t*.10; float seen = O.y + g.x; on = step(fract(aR.w*7.13 + c*.37), uPour*aTo.x*(.55 + .45*sin(c*1.7 + aR.x*4.)))*step(seen, p.y)*step(seen + .03, top); size *= .95;
          }
          vec4 m = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*m; float s = uPx*size/max(.1, -m.z); gl_PointSize = clamp(s, least, 8.); if (on < .5) gl_Position = vec4(2., 2., 2., 1.);
          vC = mix(vec3(.42,.36,.28), vec3(.98,.91,.79), aR.z)*(1.-dark)*uSunny + vec3(.10,.86,.80)*glow*(.35 + .9*aR.x*aR.x);
        }`,
      fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if (r > 1.) discard; gl_FragColor = vec4(vC*(1.05 - .45*max(0., q.y*.8 + q.x*.3)), 1.); }',
    })); this.points.frustumCulled = false; this.points.visible = false; level.scene.add(this.points);
  }
  /** He digs, or he has stopped. yaw: the way he looks */
  bout(on, yaw = 0, hard = 1) { const b = this.u.uBout.value, t = this.u.uT.value; if (on) { if (b.y < t) b.x = t; b.y = t + 0.05; b.z = Math.sin(yaw); b.w = Math.cos(yaw); this.u.uHard.value = hard; } }
  update(dt, camera, height) { const u = this.u; u.uT.value += dt; u.uPx.value = height / (2 * Math.tan((camera.fov * Math.PI) / 360)); this.points.visible = u.uHum.value > 0.01 || u.uDrop.value >= 0 || u.uSlide.value > 0.01 || u.uPour.value > 0.01 || u.uT.value - u.uBout.value.y < 1.4; }
}
