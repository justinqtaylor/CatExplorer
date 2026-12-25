import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { shared } from '../../world/materials.js';
import { SEA, SIZE, LOW, HIGH, RUN, edgeAt, outAt } from './layout.js';

// The sea: a tide that comes and goes, waves that roll in and run up the sand, and the sky they mirror.
// The waves are worked out twice, here for the cat's paws and in GLSL for the picture. Change both together.

const V = THREE.Vector3, WAVE = 7.5, LONG = 15;

/** Read by every shader on this beach. uTide: water level, how far out its edge is, the height up to which the sand is still wet, foam left behind. */
export const sea = { uBed: { value: null }, uTide: { value: new THREE.Vector4(HIGH, 1, 1, 0) }, uHaze: { value: new THREE.Color(0.86, 0.72, 0.60) } };

const size = (k, x) => 0.62 + 0.38 * Math.sin(k * 2.399 + x * 0.06), bend = (x) => 0.35 * Math.sin(x * 0.045);
/** How far a wave has run up: quickly up, slowly back. 0 to 1 over one wave. */
const wash = (g) => (g < 0.3 ? Math.sin((g / 0.3) * Math.PI / 2) : 0.5 + 0.5 * Math.cos(((g - 0.3) / 0.7) * Math.PI));

/** The tide. It stands low, comes in, stands high, goes out. */
export class Tide {
  constructor() { this.order = ['out', 'low', 'in', 'high']; this.secs = { low: 90, in: 50, high: 50, out: 40 }; this.phase = 'high'; this.t = 22; this.held = true; this.y = HIGH; this.edge = edgeAt(HIGH); this.wet = HIGH + RUN; this.turns = 0; this.on = {}; }
  when(phase, f) { (this.on[phase] ||= []).push(f); }
  next() { this.phase = this.order[(this.order.indexOf(this.phase) + 1) % 4]; this.t = this.secs[this.phase]; this.turns++; this.on[this.phase]?.forEach((f) => f()); }
  /** Seconds until the water is back at height y (which counts from SEA), or 0 if it is there already. */
  until(y) { if (this.y >= y) return 0; const f = (y - LOW) / (HIGH - LOW), at = 0.5 - Math.sin(Math.asin(clamp(1 - 2 * f, -1, 1)) / 3); if (this.phase === 'in') return Math.max(0, this.t - this.secs.in * (1 - at)); return (this.phase === 'low' ? this.t : this.t + this.secs.low) + this.secs.in * at; }
  update(dt, time) {
    if (!this.held && (this.t -= dt) <= 0) this.next(); const u = 1 - clamp(this.t / this.secs[this.phase]), k = u * u * (3 - 2 * u);
    this.y = { low: LOW, high: HIGH, in: lerp(LOW, HIGH, k), out: lerp(HIGH, LOW, k) }[this.phase]; this.edge = edgeAt(this.y); this.wet = Math.max(this.wet - dt * 0.012, this.y + RUN * 0.85); this.time = time; sea.uTide.value.set(this.y, this.edge, this.wet, 0);
  }
  /** Which wave the edge of the water at x is at, counted, and how far that one has got (0 to 1). */
  beat(x) { const q = this.time / WAVE + this.edge / LONG + bend(x), k = Math.floor(q); return { k, g: q - k, size: size(k, x) }; }
  /** Height of the water at x, z over ground of height h, all counted from SEA. */
  surf(x, z, h) {
    const u = outAt(x, z), t = this.time / WAVE, w = bend(x), ph = t + u / LONG + w, k = Math.floor(ph + 0.5), f = ph - k, d = this.y - h, b = this.beat(x);
    const roll = 0.44 * smooth(-0.1, 0.9, d) * size(k, x) * (1 - smooth(90, 170, u)) * (f > 0 ? Math.exp(-7 * f) : Math.exp(26 * f));
    return this.y + roll + RUN * b.size * wash(b.g) * (1 - smooth(8, 24, u - this.edge)) - 0.015;
  }
  /** The highest point the water reaches at x with the wave that is running now, or with one that comes `later`. */
  reach(x, later = 0) { return this.y + RUN * (later ? size(this.beat(x).k + later, x) : this.beat(x).size); }
  /** How far out the front of the water is at x at this very moment. */
  front(x) { const b = this.beat(x); return edgeAt(this.y + RUN * b.size * wash(b.g)); }
}

export const GLSL_SURF = /* glsl */`
uniform sampler2D uBed; uniform vec4 uTide;
float shoreZ(float x){ float X = min(abs(x), 80.); return -.0026*X*X + 1.8*sin(x*.055+.6); }
float bedAt(vec2 p){ return texture2D(uBed, (p + ${(SIZE / 2).toFixed(1)})/${(SIZE + 1).toFixed(1)} + ${(0.5 / (SIZE + 1)).toFixed(7)}).r; }
float sizeOf(float k, float x){ return .62 + .38*sin(k*2.399 + x*.06); }
float washOf(float g){ return g < .3 ? sin(g/.3*1.5708) : .5 + .5*cos((g-.3)/.7*3.14159); }
/** Height of the water. roll: x how high the breaking wave is here, y where on that wave this is, -.5 before it to .5 behind it. run: x how far up the sand, y the time in that wave. */
float surf(vec2 p, float h, float time, out vec2 roll, out vec2 run){
  float u = shoreZ(p.x) - p.y, w = .35*sin(p.x*.045), t = time/${WAVE.toFixed(1)}, ph = t + u/${LONG.toFixed(1)} + w, k = floor(ph+.5), f = ph - k, d = uTide.x - h;
  float A = .44*smoothstep(-.1, .9, d)*sizeOf(k, p.x)*(1.-smoothstep(90., 170., u)), P = f > 0. ? exp(-7.*f) : exp(26.*f);
  float q = t + uTide.y/${LONG.toFixed(1)} + w, kq = floor(q), g = q - kq, R = sizeOf(kq, p.x)*washOf(g)*(1.-smoothstep(8., 24., u - uTide.y));
  roll = vec2(A, f); run = vec2(R, g); return uTide.x + A*P + ${RUN.toFixed(2)}*R - .015;
}`;

/** Late sun over the water: gold where it stands, lilac behind the cat. */
export const GLSL_AIR = /* glsl */`
uniform vec3 uSun; uniform sampler2D uNoise;
vec3 hazeAt(vec3 d){ float a = .5 + .5*dot(normalize(d.xz + 1e-5), normalize(uSun.xz)); return mix(vec3(.75,.72,.73), vec3(1.05,.77,.49), a*a*a); }
vec3 airAt(vec3 d){
  float h = max(d.y, 0.), s = max(dot(d, uSun), 0.); vec3 col = mix(hazeAt(d), vec3(.36,.55,.80), 1.-exp(-h*5.2)); col = mix(col, vec3(.10,.27,.60), smoothstep(.16, .95, h));
  return col + vec3(1.,.60,.26)*pow(s, 7.)*.34*exp(-h*1.2) + vec3(1.,.78,.46)*pow(s, 90.)*.9;
}`;

export function makeBeachSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uSun: shared.uSun, uNoise: shared.uNoise, uTime: shared.uTime, uSunDisc: { value: 1 }, uFog: sea.uHaze },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime; uniform float uSunDisc; ${GLSL_AIR}
      void main(){ vec3 d = normalize(vD); float s = max(dot(d, uSun), 0.); vec3 col = airAt(d);
        if (d.y > .003) {
          // High feathers of ice, combed one way, lit from below by the low sun
          vec2 p = d.xz/(d.y+.13), f = mat2(.80,.60,-.60,.80)*p; vec2 w = f + (texture2D(uNoise, f*.05 + uTime*.0005).rg-.5)*vec2(1.6,.6); float n = texture2D(uNoise, w*vec2(.05,.19) + uTime*vec2(.0009,0.)).g*.5 + texture2D(uNoise, w*vec2(.13,.9)).r*.3 + texture2D(uNoise, f*.03+.2).r*.32;
          float ci = smoothstep(.55, .86, n); vec3 lit = mix(vec3(1.02,.90,.88), vec3(1.30,.92,.56), pow(s, 3.)); col = mix(col, lit, ci*.72*smoothstep(.02,.24,d.y));
          // A low bank far out over the water
          float a = atan(d.x, -d.z), hp = texture2D(uNoise, vec2(a*.9 + uTime*.0002, d.y*2.6)).r*.6 + texture2D(uNoise, vec2(a*2.6, d.y*7.)+.4).g*.4, bank = smoothstep(.47,.60, hp + .22*smoothstep(.13,.03,d.y) - .10)*smoothstep(.012,.035,d.y)*smoothstep(.20,.08,d.y);
          vec3 body = mix(vec3(.58,.52,.62), vec3(1.10,.80,.62), clamp((hp-.5)*3.2 + d.y*5., 0., 1.)); col = mix(col, body + vec3(.9,.45,.15)*pow(s,10.), bank*.72);
          col += vec3(1.,.84,.56)*smoothstep(.99945,.99970,s)*30.*uSunDisc;
        } else col = mix(hazeAt(d), vec3(.42,.33,.22), smoothstep(0.,-.35,d.y));
        gl_FragColor = vec4(col, 1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}

/** The water itself: fine near the beach, coarse toward the horizon. */
export function makeSea(terrain, q) {
  const N = terrain.N, bed = new Uint16Array(N * N); for (let i = 0; i < N * N; i++) bed[i] = THREE.DataUtils.toHalfFloat(terrain.H[i] - SEA);
  // Heights counted from the water, because half floats are only fine enough near zero
  const tex = new THREE.DataTexture(bed, N, N, THREE.RedFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; sea.uBed.value = tex;
  const step = q === 'low' ? 2 : 1.25, line = (a, b, l, h) => { const out = []; for (let v = a; v <= b + 1e-6; v += step) out.push(v); for (let i = 1, v = a, d = step; v > l; i++) out.unshift((v = Math.max(l, v - (d *= 1.32)))); for (let v = out[out.length - 1], d = step; v < h; ) out.push((v = Math.min(h, v + (d *= 1.32)))); return out; };
  const X = line(-85, 85, -3600, 3600), Z = line(-112, 14, -3600, 40), pos = [], ix = [], W = X.length; for (const z of Z) for (const x of X) pos.push(x, 0, z); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix);
  const mat = new THREE.ShaderMaterial({
    transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { ...sea, uTime: shared.uTime, uSun: shared.uSun, uNoise: shared.uNoise, uRipple: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) } },
    vertexShader: `uniform float uTime; varying vec3 vW; ${GLSL_SURF} void main(){ vec4 w = modelMatrix*vec4(position,1.); vec2 a, b; bool near = max(abs(w.x),abs(w.z)) < 122.; w.y = ${SEA.toFixed(1)} + (near ? surf(w.xz, bedAt(w.xz), uTime, a, b) : uTide.x); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec4 uRipple[6]; ${GLSL_AIR} ${GLSL_SURF}
      void main(){
        vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; vec2 p = vW.xz; bool near = max(abs(p.x),abs(p.y)) < 122.; float bed = near ? bedAt(p) : -9.; vec2 roll, run, r2, r3;
        float y = near ? surf(p, bed, uTime, roll, run) : uTide.x; if (!near) { roll = vec2(0., .5); run = vec2(0.); }
        vec4 n1 = texture2D(uNoise, p*.13), n2 = texture2D(uNoise, p*.61 + .3); float rag = (n1.g-.5)*.05 + (n2.g-.5)*.03, depth = y - bed + rag*step(-2., bed); if (depth < .0) discard;
        // Slope of the waves, then smaller ripples in three directions that never line up into a grid
        float e = .3; vec2 sl = vec2(0.); if (near && dist < 160.) sl = vec2(surf(p+vec2(e,0.), bed, uTime, r2, r3) - y, surf(p+vec2(0.,e), bed, uTime, r2, r3) - y)/e;
        vec2 p1 = mat2(.83,.56,-.56,.83)*p, p2 = mat2(.42,-.91,.91,.42)*p, p3 = mat2(.96,-.28,.28,.96)*p; vec2 fl = vec2(.10,.42)*uTime; float open = smoothstep(.1, 2.4, depth);
        vec2 rp = (texture2D(uNoise, p1*.043 + fl*.03).rg + texture2D(uNoise, p2*.13 + fl.yx*.05).rg - 1.)*mix(.10,.34,open) + (texture2D(uNoise, p3*.41 + fl*.13).rg - .5)*mix(.12,.24,open) + (texture2D(uNoise, p1*1.3 - fl*.2).rg - .5)*.10*smoothstep(60., 8., dist);
        for (int i=0;i<6;i++){ vec2 d = p-uRipple[i].xy; float age = uTime-uRipple[i].z, l = length(d); rp += d/max(l,.05)*sin((l-age*1.7)*9.)*exp(-abs(l-age*1.7)*2.2)*exp(-age*1.1)*uRipple[i].w*.35; }
        rp *= mix(1., .35, smoothstep(60., 700., dist)); vec3 N = normalize(vec3(-sl.x*1.1 + rp.x, 1., -sl.y*1.1 + rp.y));
        float nv = clamp(dot(N,V), 0., 1.), fres = .02 + .98*pow(1.-nv, 5.); vec3 R = reflect(-V, N); R.y = abs(R.y)*.96 + .04; float sp = max(dot(R, uSun), 0.);
        vec3 refl = airAt(normalize(R))*.94 + vec3(1.,.80,.50)*(pow(sp, mix(700., 160., smoothstep(10., 300., dist)))*7. + pow(sp, 40.)*.30);
        // Light that has been through the water: sand colour at the edge, green in the shallows, blue further out
        vec3 deep = vec3(.006,.060,.095), mid = vec3(.020,.215,.225), shoal = vec3(.115,.36,.31); vec3 body = mix(shoal, mid, smoothstep(.1, 1.3, depth)); body = mix(body, deep, smoothstep(1.2, 6.5, depth + (n1.r-.5)*1.4));
        float crest = roll.x*(roll.y > 0. ? exp(-7.*roll.y) : exp(26.*roll.y)); body += vec3(.05,.34,.25)*smoothstep(.10,.40,crest)*(.35 + 1.1*pow(max(dot(-V, normalize(vec3(uSun.x,.05,uSun.z))), 0.), 2.));
        vec3 col = mix(body, refl, clamp(fres, 0., 1.));
        // Foam: a white roller on the breaking front, lace behind it, a bright line at the edge of the run-up, scraps left on the sheet
        float l1 = texture2D(uNoise, p2*.33 + vec2(0.,uTime*.02)).b, l2 = texture2D(uNoise, p1*.95 - vec2(0.,uTime*.03)).b, lace = l1*.55 + l2*.45, fine = texture2D(uNoise, p*2.7 + uTime*.05).g, stat = uTide.x - bed;
        float brk = near ? smoothstep(1.55, .55, stat)*smoothstep(.02, .30, stat)*smoothstep(.05,.2,roll.x) : 0., front = smoothstep(-.085,-.02,roll.y)*smoothstep(.075,.0,roll.y), trail = roll.y > 0. ? exp(-4.2*roll.y) : 0.;
        float foam = brk*max(front*(.72+fine*.6), smoothstep(1.02 - trail*.62, 1.14 - trail*.42, lace + fine*.18)*trail*1.25);
        float edge = smoothstep(.075, .0, depth)*step(-2.,bed)*(.45 + .55*step(run.y,.34))*smoothstep(.30,.55,fine*.6+n2.g*.5 + .12); float sheet = smoothstep(.34,.03,depth)*(1.-run.y*.75)*smoothstep(.62,.86,lace + fine*.12)*step(-2.,bed); foam = clamp(foam + edge*.85 + sheet*.55, 0., 1.);
        col = mix(col, vec3(.96,.93,.88)*(.80+fine*.28), foam*.92);
        // Specks of white far out, where the wind catches a crest
        col += vec3(.5,.46,.40)*smoothstep(.86,.97, texture2D(uNoise, p1*.017 - fl*.004).r*.62 + n1.g*.5)*smoothstep(2.,5.,depth)*.7;
        float a = mix(1.-exp(-depth*2.1), 1., max(clamp(fres*1.15,0.,1.), foam*.9)); a = max(a, smoothstep(0.,.02,depth)*.12); float f = 1.-exp(-dist*dist*7.5e-7);
        gl_FragColor = vec4(min(mix(col, hazeAt(-V), f), vec3(2.6, 2.2, 1.7)), max(a, f*step(1., depth)));
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 1; let i = 0; m.ripple = (x, z, s = 1) => mat.uniforms.uRipple.value[i++ % 6].set(x, z, shared.uTime.value, s); return m;
}

/**
 * What happens when a wave catches the cat. It takes over: she bounds up the beach by herself, shakes the water off, and that is all.
 * She can never be stranded, because this carries her from wherever she is to ground that the water does not reach.
 */
export class Soak {
  constructor(level) { this.level = level; this.game = level.game; this.id = 'soak'; this.n = 0; this.told = 0; this.shake = 0; this.ease = 0; this.tmp = new V(); }
  get chase() { return this.state === 'dash'; }
  /** How deep the water is over the cat's paws, in metres. */
  depth(p) { const L = this.level, h = L.heightAt(p.pos.x, p.pos.z) - SEA; if (L.sheltered(p.pos.x, p.pos.z)) return L.tide.y - 0.02 - (p.pos.y - SEA); return L.tide.surf(p.pos.x, p.pos.z, h) - (p.pos.y - SEA); }
  update(dt) {
    const p = this.game.player, L = this.level; this.ease = Math.max(0, this.ease - dt); if (this.game.state !== 'play' || p.host) return; const d = this.depth(p); this.wade = d;
    if (d > 0.02 && p.grounded && p.speed > 0.5 && Math.random() < dt * 16) { this.game.particles.splash(this.tmp.copy(p.pos).setY(p.pos.y + Math.min(d, 0.1)), 3); if (Math.random() < 0.3) this.game.audio.hiss({ f0: 1800, f1: 3200, t: 0.09, g: 0.05, q: 0.8 }); }
    if (d > 0.05 && !this.damp) { this.damp = true; if (this.told < 2) { this.told++; this.game.hud.hint('Wet paws. No', 2); } } else if (d < 0) this.damp = false;
    if (d > 0.21 && p.pos.y - SEA < L.tide.y + 0.35) this.catch(p, d);
  }
  catch(p) {
    this.state = 'dash'; this.t = 0; this.stuck = 0; this.n++; this.v = Math.max(5, p.speed); p.attach(this); p.happy = 0; const A = this.game.audio, at = this.tmp.set(p.pos.x, this.level.tide.y + SEA + 0.05, p.pos.z); A.splash(); this.game.particles.splash(at, 60); this.level.water.ripple(p.pos.x, p.pos.z, 1.6); this.level.later(0.25, () => A.meow(1.1)); if (this.n < 3) this.game.hud.hint('Cats do not do water!', 2.4); this.way = this.level.wayHome(p.pos); this.last = p.pos.clone(); this.lastT = 0;
  }
  control(dt, p) {
    const L = this.level, ph = L.physics; this.t += dt;
    if (this.state === 'dash') {
      const g0 = this.way[0], dx = g0.x - p.pos.x, dz = g0.z - p.pos.z, far = Math.hypot(dx, dz); if (far < 1.2 && this.way.length > 1) this.way.shift();
      this.v = damp(this.v, 10.5, 3, dt); p.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - p.yaw), Math.cos(Math.atan2(dx, dz) - p.yaw)) * (1 - Math.exp(-9 * dt)); const n = Math.max(1, Math.ceil(this.v * dt / 0.12)); for (let i = 0; i < n; i++) { p.pos.x += Math.sin(p.yaw) * this.v * dt / n; p.pos.z += Math.cos(p.yaw) * this.v * dt / n; ph.resolve(p.pos, 0.2, 0.5, 0.45); }
      const g = ph.ground(p.pos.x, p.pos.z, p.pos.y + 0.5).y, h = L.heightAt(p.pos.x, p.pos.z) - SEA, w = (L.sheltered(p.pos.x, p.pos.z) ? L.tide.y : L.tide.surf(p.pos.x, p.pos.z, h)) + SEA; const swim = Math.max(g, w - 0.27); p.pos.y = damp(p.pos.y, swim + (w - g < 0.3 ? Math.abs(Math.sin(this.t * 11)) * 0.16 : 0), 14, dt); p.pose = w - g > 0.3 ? 'walk' : 'run'; p.hostSpeed = w - g > 0.3 ? 5 : 8.5; p.grounded = false;
      if (w > g && Math.random() < dt * 34) this.game.particles.splash(this.tmp.set(p.pos.x, Math.max(g, w), p.pos.z), 4); if ((this.pat = (this.pat || 0) - dt) < 0 && w > g) { this.pat = 0.22; this.game.audio.hiss({ f0: 1100, f1: 2800, t: 0.14, g: 0.13, q: 0.6 }); }
      // Dry enough here, and on foot? Then shake
      const dry = g - SEA > L.tide.reach(p.pos.x) + (L.tide.phase === 'in' ? 0.34 : 0.18) && this.way.length === 1; this.lastT += dt; if (this.lastT > 0.6) { if (p.pos.distanceTo(this.last) < 1.2) this.stuck++; this.last.copy(p.pos); this.lastT = 0; }
      if (this.stuck > 1) { this.stuck = 0; const s = this.way[this.way.length - 1]; this.game.hud.fade(true, '#e9dcc8'); L.later(0.35, () => { p.pos.set(s.x, ph.ground(s.x, s.z, 1e4).y, s.z); this.game.rig.snap(p); this.game.hud.fade(false, '#e9dcc8'); }); this.lastT = -1; }
      if ((dry && far < 40) || this.t > 14) { this.state = 'shake'; this.t = 0; p.pos.y = g; } return true;
    }
    const t = this.t; p.pose = 'stand'; p.hostSpeed = 0; p.grounded = true; p.pos.y = damp(p.pos.y, ph.ground(p.pos.x, p.pos.z, p.pos.y + 0.4).y, 18, dt); const k = smooth(0.25, 0.45, t) * smooth(1.35, 1.1, t), G = p.model.group; G.rotation.z = Math.sin(t * 46) * 0.2 * k;
    if (k > 0.3) { for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, s = 1.4 + Math.random() * 1.8; this.game.particles.emit({ x: p.pos.x, y: p.pos.y + 0.3, z: p.pos.z, vx: Math.cos(a) * s, vy: 0.8 + Math.random() * 1.6, vz: Math.sin(a) * s, g: -9, life: 0.6, size: 0.035 + Math.random() * 0.03, r: 0.9, gr: 0.95, b: 1, a: 0.8 }); } if (!this.shook) { this.shook = true; this.game.audio.rustle(0.3); } }
    if (t > 1.45) { this.shook = false; G.rotation.z = 0; p.vel.set(0, 0, 0); p.safe.copy(p.pos); this.ease = 1.5; p.wet = 1.6; return false; } return true;
  }
  released(p) { p.model.group.rotation.z = 0; p.grounded = true; }
}
