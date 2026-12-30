import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { lit, world } from './air.js';
import { R, apart, heightTo } from './ball.js';
import { SUN } from './hours.js';

// What flies over this world. On the sunny side a flock of slender ones with five pairs of wings, one behind the other, that beat like a wave runs through a row of oars. They circle high up in the warm air, and now and then one comes down and flies along with her for a while. On the night side broad flat ones, seven in a row, that swim through the air with the rim of their bodies. A thin light runs along that rim, and from the first one to the last. If she sits still, the row closes to a ring above her, and when she jumps, the light answers.
// Each kind is one shape drawn several times over, and the graphics card moves the wings. They live where it is their time of day, and follow her around the ball from far off, so that there is mostly somebody in the sky.

const V = THREE.Vector3, v = new V(), w = new V(), t0 = new V(), X = new V(), Y = new V(), Z = new V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), AX = new V(1, 0, 0), AZ = new V(0, 0, 1), one = new V(1, 1, 1), M = new THREE.Matrix4(), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const floor = (d) => Math.max(0, heightTo(d.x, d.y, d.z));

// ---- What they look like ----
/** Corners, triangles, and for every corner what it is part of. */
class Shape {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; }
  put(x, y, z, n, a) { this.p.push(x, y, z); this.n.push(...n); this.a.push(...a); return this.p.length / 3 - 1; }
  grid(I, J, f) { const o = []; for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) o.push(f(i / I, j / J)); for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const c = i * (J + 1) + j; this.i.push(o[c], o[c + 1], o[c + J + 1], o[c + 1], o[c + J + 2], o[c + J + 1]); } return this; }
  done(n) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); g.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(n * 2).fill(1), 2)); g.setAttribute('aDo', (g.do = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage))); g.boundingSphere = new THREE.Sphere(new V(), 1e4); return g; }
}
const along = (list, x) => { let i = 1; while (i < list.length - 1 && x > list[i][0]) i++; const [a, r] = list[i - 1], [b, s] = list[i]; return lerp(r, s, smooth(0, 1, clamp((x - a) / (b - a)))); };
/** A body from nose to tail: `list` says how thick it is how far back. */
const tube = (S, I, J, z0, z1, list, flat, kind) => S.grid(I, J, (i, j) => { const c = i * TAU, u = 1 - Math.cos((j * Math.PI) / 2) ** 1.0, z = lerp(z0, z1, lerp(j, u, 0.5)), k = (z0 - z) / (z0 - z1), r = along(list, k); return S.put(Math.sin(c) * r, Math.cos(c) * r * flat, z, [Math.sin(c), Math.cos(c), 0], [kind, 0, k, c / TAU]); });

/** Each pair of wings: how far back it sits, how long, how wide, how far it is swept. */
const PAIRS = [[0.62, 1.72, 0.30, -0.10], [0.33, 2.02, 0.34, 0.10], [0.02, 1.80, 0.33, 0.30], [-0.28, 1.38, 0.29, 0.42], [-0.55, 0.90, 0.23, 0.44]];
/** The slender one, 2.9 m long and 4 m wide. `part`: 0 its body, 1 a wing, 2 an eye; then how far out on the wing (left is less than 0), how far back on it, and which pair. */
function slender(n) {
  const S = new Shape(); tube(S, 7, 13, 1.18, -1.72, [[0, 0.012], [0.05, 0.066], [0.12, 0.082], [0.18, 0.058], [0.30, 0.105], [0.45, 0.098], [0.62, 0.056], [0.80, 0.022], [1, 0.006]], 0.92, 0);
  PAIRS.forEach(([z, l, c, sweep], k) => { for (const s of [-1, 1]) S.grid(7, 2, (i, j) => { const wide = c * (0.80 + 0.35 * Math.sin(i * Math.PI * 0.8)) * Math.sqrt(1 - i ** 3.2 * 0.985), x = 0.05 + i * l, zz = z - sweep * i ** 1.5 + wide * (0.38 - j); return S.put(s * x, 0.045 + 0.035 * wide * Math.sin(j * Math.PI) * 2, zz, [0, 1, 0], [1, s * i, j, k]); }); });
  /* a fin at the end of the tail */ S.grid(3, 2, (i, j) => S.put((i * 2 - 1) * 0.17 * Math.sin(j * Math.PI * 0.72 + 0.12), 0, -1.38 - j * 0.52, [0, 1, 0], [1, (i * 2 - 1) * 0.6, j, 4.6]));
  for (const s of [-1, 1]) S.grid(6, 4, (i, j) => { const a = i * TAU, b = j * Math.PI, x = Math.cos(b), y = Math.sin(b) * Math.cos(a), z = Math.sin(b) * Math.sin(a); return S.put(s * (0.052 + 0.024 * x), 0.022 + 0.026 * y, 0.955 + 0.030 * z, [s * x, y, z], [2, 0, 0, 0]); });
  return S.done(n);
}
/** The flat one, 2.2 m long and 2.8 m wide, with two long threads. `part`: 0 its skin, 1 a thread; then how far out (left is less than 0), how far back, and how wide it is there. */
const halfWide = (t) => 1.22 * Math.sin(Math.PI * t ** 0.94) ** 0.58 * (1 - 0.16 * t);
function flat(n) {
  const S = new Shape(); S.grid(20, 34, (i, j) => { const s = i * 2 - 1, u = Math.sign(s) * Math.abs(s) ** 0.8, t = 0.004 + 0.992 * (1 - Math.cos(j * Math.PI)) / 2, W = halfWide(t); return S.put(u * W, 0, 1.0 - 2.25 * t, [0, 1, 0], [0, u, t, W]); });
  for (const s of [-1, 1]) S.grid(12, 1, (i, j) => S.put(s * (0.10 + 0.10 * i) + (j - 0.5) * 0.030 * (1 - 0.6 * i), 0, -1.10 - 2.3 * i, [0, 1, 0], [1, j * 2 - 1, i, s]));
  return S.done(n);
}

/** `aDo` of the slender one: where in its beat it is, how hard it beats, a number of its own, how far its wings are drawn back. */
const slenderSkin = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide }), 'slender', { ice: true, vertHead: `attribute vec4 part, aDo; varying vec4 vPart; varying float vOwn;
    void beat(inout vec3 p, inout vec3 n){ float k = part.w, z = position.z, sway = .035*sin(aDo.x*.5 - z*1.7); if (part.x > .5 && part.x < 1.5 && k < 4.3) { float l = abs(p.x), s = sign(p.x), o = abs(part.y), a = .10 + .05*k - .10*o*o + aDo.y*(.56*sin(aDo.x - k*.72 - o*1.05)*(.55 + .55*o) + .05) + .045*sin(aDo.x*.31 + k*.9 - o*1.6 + aDo.z*9.); a *= 1. - .3*aDo.w; float tilt = aDo.y*.30*cos(aDo.x - k*.72 - o*1.05)*o; p.z -= aDo.w*o*l*.42; p.y += l*sin(a) - (part.z - .4)*.30*tilt; p.x = s*l*cos(a); n = normalize(vec3(-s*sin(a), cos(a), tilt)); } p.y += sway*(1. + .8*max(0., -z)); }`,
  norm: '{ vec3 p_ = position; beat(p_, objectNormal); }', vert: '{ vec3 n_ = vec3(0.,1.,0.); beat(transformed, n_); } vPart = part; vOwn = aDo.z;', head: 'varying vec4 vPart; varying float vOwn; vec3 through;',
  color: `{ through = vec3(0.); vec3 c; if (vPart.x < .5) { float k = vPart.z, up = cos(vPart.w*6.2832); c = mix(vec3(.62,.44,.28), vec3(.115,.040,.034), smoothstep(-.35, .35, up + .3*sin(k*46.))); c = mix(c, vec3(.70,.52,.30), smoothstep(.55, .9, up)*.45*step(.5, fract(k*15.))); }
    else if (vPart.x < 1.5) { float o = abs(vPart.y), t = vPart.z, rib = abs(fract(o*13. - t*1.7) - .5)*2., f = fwidth(o*13.)*2.; float vein = smoothstep(.80 - f, 1., rib)*(1. - smoothstep(.25, 1.1, f)); vec3 web = mix(vec3(.80,.46,.17), vec3(.72,.13,.07), smoothstep(.30, .95, o + .25*t)); web = mix(web, vec3(.93,.76,.50), smoothstep(.55, .95, t)*.40); web = mix(web, vec3(.95,.86,.66), smoothstep(.10, .03, abs(o - .72))*.7); float lead = 1. - smoothstep(.16, .30, t); c = mix(web, vec3(.105,.036,.032), max(lead, vein*.45)); through = web*web*1.25*(1. - lead)*(1. - vein*.5); c *= .8; }
    else c = vec3(.010); diffuseColor.rgb = c; }`, rough: 'if (vPart.x > 1.5) roughnessFactor = .12;', thin: 'through' });
/** `aDo` of the flat one: where in its swimming it is, where the light is (1 at the front, 0 past the tail), how bright, a number of its own. */
const flatSkin = () => lit(new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), 'flat', { ice: true, /* the frost of the ground doesn't reach up there */ vertHead: `attribute vec4 part, aDo; varying vec4 vPart, vDo;
    float swim(float o, float t, float s){ return .055*(1. - o*o) + o*o*o*(.15*sin(t*11. - aDo.x*1.5 + s*.5)*smoothstep(0., .25, t + .08) + .07) + .03*sin(aDo.x*.5 - t*3.); }
    void ripple(inout vec3 p, inout vec3 n){ if (part.x < .5) { float o = abs(part.y), t = part.z, s = sign(part.y), W = max(part.w, .06), y = swim(o, t, s); p.y += y; n = normalize(vec3(-s*(swim(min(o + .05, 1.05), t, s) - y)/(.05*W), 1., (swim(o, t + .02, s) - y)/.043)); } else { float i = part.z; p.y += .03*sin(aDo.x*.5 - 3.) + i*(.20*sin(aDo.x*.55 - i*5. + part.w) - .12*i); p.x += i*.22*sin(aDo.x*.37 - i*4. + part.w*2.); } }`,
  norm: '{ vec3 p_ = position; ripple(p_, objectNormal); }', vert: '{ vec3 n_ = vec3(0.,1.,0.); ripple(transformed, n_); } vPart = part; vDo = aDo;', head: 'varying vec4 vPart, vDo; vec3 through, shine;',
  color: `{ vec3 c; float t = vPart.z, o = abs(vPart.y); if (vPart.x < .5) { float in_ = (1. - o)*vPart.w, f = fwidth(in_), run = 1. - vDo.y, d = t - run, wave = exp(-d*d*26.)*vDo.z, r = t*9. + o*o*2.4, vein = smoothstep(.86, 1., abs(fract(r) - .5)*2.)*smoothstep(.12, .5, o)*(1. - smoothstep(.2, .9, fwidth(r)*2.)), spot = smoothstep(.30, .14, length(vec2((fract(t*11.) - .5), (o - .60)*3.2)))*smoothstep(.08,.2,t)*smoothstep(.95,.8,t); float rim = 1. - smoothstep(.016, .026 + f*.9, in_);
      c = mix(vec3(.050,.060,.105), vec3(.115,.085,.130), o)*(.8 + .5*t); c = mix(c, c*.45, vein); c = mix(c, vec3(.30,.26,.30), spot*.5); vec3 warm = mix(vec3(1.,.50,.20), vec3(1.,.74,.42), rim); shine = warm*(rim*(.11 + 2.3*wave) + (vein*.34 + spot*.60 + .060*smoothstep(.1, 1., o))*wave + spot*.030 + .010*o); through = c*.8; }
    else { c = vec3(.10,.085,.12); float bead = smoothstep(.25, .5, fract(t*9.))*smoothstep(1., .75, fract(t*9.)), run = -vDo.y*1. , d = t - run; shine = vec3(1.,.56,.26)*(bead*(.012 + 1.5*exp(-d*d*16.)*vDo.z)*(1. - .5*t) + .006); through = vec3(0.); } diffuseColor.rgb = c; }`, thin: 'through', after: 'gl_FragColor.rgb += shine;' });

// ---- How they fly ----
/** One animal in the air: a place on the ball `d`, the way it is heading, its height. It leans into its curves and can't turn on the spot. */
class Flyer {
  constructor(i, o = {}) { Object.assign(this, { i, d: new V(0, 1, 0), way: new V(0, 0, 1), h: 30, v: 7, w: 0, vh: 0, roll: 0, pitch: 0, ph: Math.random() * 9, hard: 0.1, own: Math.random(), back: 0, bout: rnd(2, 12), size: rnd(1.05, 1.35), to: new V() }, o); }
  put(d, way, h) { this.d.copy(d); this.way.copy(way).addScaledVector(d, -way.dot(d)).normalize(); this.h = h; this.w = this.vh = 0; }
  /** One moment nearer to a place, a height and a speed. */
  fly(dt, to, h, speed, most = 0.9, sink = 0.42) {
    const { d, way } = this; t0.copy(to).addScaledVector(d, -to.dot(d)); X.crossVectors(d, way); const off = Math.atan2(t0.dot(X), t0.dot(way)); this.w = damp(this.w, clamp(off * 1.5, -most, most), 1.6, dt); this.v = damp(this.v, speed, speed > 9 ? 1.8 : 0.9, dt); const a = this.w * dt; way.multiplyScalar(Math.cos(a)).addScaledVector(X, Math.sin(a)); const b = (this.v * dt) / (R + this.h), c = Math.cos(b), s = Math.sin(b); w.copy(d); d.multiplyScalar(c).addScaledVector(way, s).normalize(); way.multiplyScalar(c).addScaledVector(w, -s); way.addScaledVector(d, -way.dot(d)).normalize();
    this.vh = damp(this.vh, clamp((h - this.h) * 0.8, -this.v * sink, this.v * (h - this.h > 2 ? 0.75 : 0.40)), 1.9, dt); this.h += this.vh * dt; this.roll = damp(this.roll, -Math.atan((this.v * this.w) / 7), 3, dt); this.pitch = damp(this.pitch, Math.atan(this.vh / Math.max(2, this.v)), 2.5, dt);
  }
  /** Where it is and how it lies in the air, for the graphics card. */
  matrix(out) { const { d, way } = this; Y.copy(d); Z.copy(way); X.crossVectors(Y, Z); q0.setFromRotationMatrix(M.makeBasis(X, Y, Z)).multiply(q1.setFromAxisAngle(AX, -this.pitch)).multiply(q1.setFromAxisAngle(AZ, this.roll)); return out.compose(v.copy(d).multiplyScalar(R + this.h), q0, w.copy(one).multiplyScalar(this.size)); }
}
/** A point `m` meters from `c` on the ball, in the direction `a` around it. */
const E = new V(), N = new V(); function around(c, a, m, out) { E.set(c.y, c.z, -c.x).cross(c).normalize(); N.crossVectors(c, E); const b = m / R; return out.copy(c).multiplyScalar(Math.cos(b)).addScaledVector(E, Math.cos(a) * Math.sin(b)).addScaledVector(N, Math.sin(a) * Math.sin(b)); }
const bearing = (c, d) => { E.set(c.y, c.z, -c.x).cross(c).normalize(); N.crossVectors(c, E); return Math.atan2(d.dot(N), d.dot(E)); };
/** Keeps a place where the star stands at least, or at most, so high. */
function hold(d, least, most) { const e = d.dot(SUN), k = clamp(e, least, most); if (k === e) return d; v.copy(d).addScaledVector(SUN, -e).normalize(); return d.copy(SUN).multiplyScalar(k).addScaledVector(v, Math.sqrt(1 - k * k)); }

/** What both kinds have in common: a middle that stays somewhere around her, but only where it is their time of day. */
class Flock {
  constructor(air, n, shape, skin, least, most) { this.air = air; this.level = air.level; this.game = air.game; this.g = shape; this.n = n; this.mesh = new THREE.InstancedMesh(shape, skin, n); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.least = least; this.most = most; this.c = new V(0, 1, 0); this.goal = new V(); this.t = 0; this.new = 0; this.set = false; this.near = []; }
  /** Is their side of the world near enough to be seen from here? */
  get there() { const e = this.air.top.dot(SUN), k = clamp(e, this.least, this.most); return Math.abs(Math.asin(clamp(e, -1, 1)) - Math.asin(k)) * R < 165; }
  /** Moves the middle. `far`: how far from her it likes to be. If it has been left behind it comes again from beyond the edge of the ground. */
  roam(dt, far, pace) {
    const top = this.air.top, m = apart(this.c, top); if ((this.new -= dt) < 0 || !this.set) { this.new = rnd(18, 34); this.off = this.air.look + rnd(-0.9, 0.9); this.dist = rnd(...far); } around(top, this.off, this.dist, this.goal); hold(this.goal, this.least, this.most); if (!this.set || m > 230) { hold(around(top, this.off, this.set ? 178 : this.dist * 1.2, this.c), this.least, this.most); this.set = true; this.begin(); }
    const g = apart(this.c, this.goal); if (g > 1) { const s = Math.min(1, (Math.min(pace, g * 0.2) * dt) / g); this.c.lerp(this.goal, s).normalize(); }
  }
  /** What stands around there and is higher than a cat: where, how wide and how high up. */
  things(d) { this.near.length = 0; for (const t of this.level.things.list) { if (!t.p || t.r < 1 || Math.abs(t.p.x - d.x * R) > 45 || t.p.distanceTo(v.copy(d).multiplyScalar(R)) > 45) continue; const [wide, high] = this.#box(t.kind), l = t.p.length(), y = l + high * t.size - R, n = v.copy(t.p).divideScalar(l).clone(); if (high * t.size > 1.5) this.near.push({ d: n, r: wide * t.size, y }); } }
  /** How wide a kind of thing is, from its middle, and how high. */
  #box(k) { if (!k.box) { const b = new THREE.Box3(); for (const m of k.sets?.[0]?.meshes || []) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); } k.box = b.isEmpty() ? [k.r, k.r] : [Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 0.9, b.max.y]; } return k.box; }
  /** How high up one has to be to pass over the trees there. */
  over(d, room) { let y = floor(d); for (const t of this.near) if (apart(d, t.d) < t.r + room) y = Math.max(y, t.y + 1.4); return y; }
  /** Where to circle: a little way off in front of the camera, so that one sees it, and where the fewest trees are in the way. `m`: how far off, `r`: how wide. */
  room(m, r) { let bad = 1e9; const look = this.air.look, now = this.at || look; for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) { around(this.air.top, look + o, m, w); let b = Math.abs(o) + Math.min(1, Math.abs(Math.atan2(Math.sin(look + o - now), Math.cos(look + o - now)))) * 0.5; for (const t of this.near) if (apart(w, t.d) < r + t.r) b += 2; if (b < bad) { bad = b; this.at = look + o; } } }
  draw() { this.mesh.instanceMatrix.needsUpdate = this.g.do.needsUpdate = true; }
}

class Sunny extends Flock {
  constructor(air) { const n = 11; super(air, n, slender(n), slenderSkin(), 0.10, 1); this.all = Array.from({ length: n }, (_, i) => new Flyer(i, { r: 8 + 13 * ((i * 0.618) % 1), up: rnd(-7, 6) })); this.turn = 1; this.next = rnd(16, 28); this.guest = null; this.call = rnd(6, 20); this.mid = new V(0, 1, 0); this.at = 0; }
  begin() { this.guest = null; for (const a of this.all) { const b = rnd(0, TAU); around(this.c, b, a.r, a.d); around(this.c, b + 0.2 * this.turn, a.r, w); a.put(v.copy(a.d), w.sub(a.d), floor(a.d) + 27 + a.up); a.v = 7; } }
  /** Where to fly to go around a place. */
  circle(a, c, r, out) { const m = apart(a.d, c); if (m > r * 2.6) return out.copy(c); return around(c, bearing(c, a.d) + this.turn * (0.35 + (a.v * 0.9) / Math.max(r, 3)), r, out); }
  /** Over the ground, over the trees it will be above in a moment, and never close over the camera. */
  clear(a, over) { let y = 0; X.crossVectors(a.d, a.way); for (const m of [0, 3, 6, 10, 15, 21]) { const c = clamp((a.w * m) / a.v / 2, -1.2, 1.2); v.copy(a.d).addScaledVector(a.way, (Math.cos(c) * m) / R).addScaledVector(X, (Math.sin(c) * m) / R).normalize(); y = Math.max(y, floor(v), this.over(v, 1.8) - over); } const e = this.air.eye, k = e.length(); if (apart(a.d, v.copy(e).divideScalar(k)) < 4.5) y = Math.max(y, k - R - over + 1.9); return y + over; }
  #visit(dt) {
    const A = this.air, p = A.cat, top = A.top, a = this.guest; if (!a) { if (A.open && top.dot(SUN) > 0.14 && (this.next -= dt) < 0) { let best = null, bd = 85; for (const b of this.all) { const m = apart(b.d, top); if (m < bd) { bd = m; best = b; } } if (best) { this.guest = best; best.st = 'come'; best.t = 0; best.side = Math.random() < 0.5 ? -1 : 1; this.stay = rnd(16, 26); this.look = 0; this.mid.copy(top); this.at = A.look; } else this.next = 5; } return; }
    a.t += dt; if ((this.look -= dt) < 0) { this.look = 0.5; this.things(top); this.room(8.5, 7.5); } const m = apart(a.d, top), fast = p.speed > 3.6 || p.host, hit = (p.swatT > 0 || p.lunging) && m < 4.5; if (a.st === 'come' && m < 10) { a.st = 'with'; a.t = 0; this.voice(a, 0.8); } if (!A.open || (a.st === 'come' && a.t > 40) || (a.st === 'with' && (a.t > this.stay || m > 45)) || hit) { a.st = null; a.up = rnd(-3, 9); if (hit) a.hard = 1; this.guest = null; this.next = rnd(55, 110); return; }
    this.level.frame.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), t0); if (fast) { v.copy(t0); a.to.copy(top).addScaledVector(v, 10 / R).addScaledVector(w.crossVectors(top, v), (3 * a.side) / R).normalize(); const ahead = w.copy(a.d).sub(top).dot(v) * R; a.fly(dt, this.#lead(a, v), this.clear(a, a.st === 'come' && m > 25 ? 7 : 2.7), clamp(p.speed + (10 - ahead) * 0.5, 4.6, 19), 1.3); } else if (a.st === 'come' && m > 16) a.fly(dt, top, this.clear(a, lerp(3.4, 9, smooth(14, 45, m))), 10.5, 1.1, 0.95); else { this.mid.lerp(around(top, this.at, 8.5, v), 1 - Math.exp(-1.2 * dt)).normalize(); this.circle(a, this.mid, 6, a.to); a.fly(dt, a.to, this.clear(a, 3.2), 5.2, 1.3, 0.8); }
  }
  /** Beside her, at her pace: not to the point itself, which it would circle, but to one a little farther on. */
  #lead(a, way) { return a.to.addScaledVector(way, 8 / R).normalize(); }
  update(dt) {
    this.t += dt; this.roam(dt, [50, 80], 5.5); this.#visit(dt); const A = this.air; let close = 999;
    for (const a of this.all) {
      const guest = a === this.guest; if (!guest) { const m = apart(a.d, this.c); this.circle(a, this.c, a.r, a.to); a.fly(dt, a.to, Math.max(floor(a.d), floor(this.c)) + 26 + a.up + 3.5 * Math.sin(this.t * 0.09 + a.own * 9), m > 45 ? 10 : 6.6 + a.own * 1.2, 0.75); }
      // It beats its wings when it climbs or has to hurry, and otherwise lies on the air
      const need = clamp(a.vh * 0.34 + Math.max(0, a.v - 8.5) * 0.10 + (guest && a.v < 5.6 ? 0.22 : 0)); if ((a.bout -= dt) < 0) a.bout = rnd(5, 14); a.hard = damp(a.hard, Math.max(need, a.bout < 1.6 ? 0.55 : 0.05), 2.2, dt); a.ph += dt * (2.2 + 3.6 * a.hard); a.back = damp(a.back, smooth(9, 17, a.v) * 0.8 + smooth(1.5, 6, -a.vh) * 0.9, 1.5, dt); close = Math.min(close, apart(a.d, A.top)); this.mesh.setMatrixAt(a.i, a.matrix(M2)); this.g.do.setXYZW(a.i, a.ph, a.hard, a.own, a.back);
    }
    this.mesh.castShadow = close < 24 && !this.level.things.low; if ((this.call -= dt) < 0) { this.call = rnd(14, 38); this.voice(this.all[Math.floor(Math.random() * this.all.length)], 0.7, true); } this.draw();
  }
  /** Two thin notes, the second one lower, from far up. */
  voice(a, k, answer) { const m = apart(a.d, this.air.top); if (m > 95 || !this.air.open) return; const G = this.game.audio, f = 1240 * (1.06 - a.size * 0.12) * rnd(0.97, 1.03), g = 0.020 * k * clamp(1.1 - m / 100); this.air.from(a, () => { G.tone({ f: f * 1.10, f1: f * 1.24, t: 0.34, g, a: 0.07, wet: 0.9 }); G.tone({ f: f * 1.22, f1: f * 0.86, t: 0.62, g: g * 0.9, a: 0.05, delay: 0.30, wet: 0.9 }); G.tone({ f: f * 2.2, f1: f * 1.75, t: 0.5, g: g * 0.12, a: 0.08, delay: 0.32, wet: 0.9 }); }); if (answer && Math.random() < 0.6) this.call = rnd(0.9, 1.6); }
}
const M2 = new THREE.Matrix4(), GAP = 6.6;

class Nightly extends Flock {
  constructor(air) { const n = 7; super(air, n, flat(n), flatSkin(), -1, -0.09); this.all = Array.from({ length: n }, (_, i) => new Flyer(i, { size: 1.75 - i * 0.07 })); this.path = []; this.run = Array(n).fill(9); this.wait = 3; this.ring = 0; this.turn = 1; this.mid = new V(0, 1, 0); this.at = 0; this.ahead = 9; }
  begin() { const a = this.all[0]; around(this.c, rnd(0, TAU), 24, a.d); w.copy(this.c).sub(a.d); a.put(v.copy(a.d), w, floor(a.d) + 17); this.path.length = 0; /* as if they had come straight here */ v.copy(a.d); for (let i = 0; i < 2 * GAP * this.n + 4; i++) { const b = -(i * 0.5) / R; this.path.push({ d: new V().copy(a.d).multiplyScalar(Math.cos(b)).addScaledVector(a.way, Math.sin(b)), h: a.h, roll: 0 }); } this.gone = 0; }
  /** The light begins at one of them and runs to the others on both sides. */
  pulse(from, step) { this.all.forEach((a, i) => { a.wait = Math.abs(i - from) * step; }); this.wait = rnd(7, 11); }
  update(dt) {
    this.t += dt; const A = this.air, p = A.cat, top = A.top, a = this.all[0], dark = top.dot(SUN) < -0.03; this.roam(dt, [16, 44], apart(this.c, top) > 60 ? 9 : 3.4); const here = apart(a.d, top); this.ring = damp(this.ring, dark && A.open && A.calm > 3.5 && here < 75 ? 1 : 0, 1, dt); const over = this.ring > 0.5, r = over ? 9.5 : 25; /* a little ahead of her, so that one side of the ring is in the picture and the other above her, and farther off where trees keep them higher up */ if (!over) this.mid.copy(top); else { this.ahead = damp(this.ahead, clamp((a.h - floor(top) - 1.5) / 0.27 - 14, 7, 32), 0.6, dt); this.mid.lerp(around(top, this.at, this.ahead, v), 1 - Math.exp(-0.35 * dt)).normalize(); } const c = over ? this.mid : this.c;
    { const m = apart(a.d, c); if (m > r * 2.4) a.to.copy(c); else around(c, bearing(c, a.d) + this.turn * (0.30 + 2.4 / r), r * (over ? 1 : 0.75 + 0.45 * Math.sin(this.t * 0.11)), a.to); if (!over && m < 5) this.turn = Math.random() < 0.5 ? -1 : 1; } if ((this.look = (this.look || 0) - dt) < 0) { this.look = 1; this.things(over ? top : a.d); if (over) this.room(this.ahead, 10); else this.at = A.look; } const up_ = over ? 7.5 : 16 + 2 * Math.sin(this.t * 0.13); let y = 0; for (const m of [0, 6, 12, 18]) { v.copy(a.d).addScaledVector(a.way, m / R).normalize(); y = Math.max(y, floor(v) + up_, this.over(v, 2)); } a.fly(dt, a.to, y, here > 70 ? 9 : over && here > 25 ? 5 : 3.3, 0.62);
    /* the others fly where the first one has been */ this.gone += a.v * dt; while (this.gone >= 0.5) { this.gone -= 0.5; const o = this.path.length > 2 * GAP * this.n + 6 ? this.path.pop() : { d: new V() }; o.d.copy(a.d); o.h = a.h; o.roll = a.roll; this.path.unshift(o); }
    if ((this.wait -= dt) < 0) this.pulse(0, 0.42); const up = !p.grounded; if (up && !this.up && dark && A.open && here < 70 && this.t - (this.said || -9) > 1.6) { let n = 0, nd = 1e9; for (const b of this.all) { const m = apart(b.d, top); if (m < nd) { nd = m; n = b.i; } } this.said = this.t; this.pulse(n, 0.16); } this.up = up;
    for (const b of this.all) {
      if (b.i) { const s = Math.max(0, b.i * GAP - this.gone) * 2, i = Math.min(this.path.length - 2, Math.floor(s)), f = Math.min(1, s - i), q = this.path[i], o = this.path[i + 1]; v.copy(b.d); b.d.copy(q.d).lerp(o.d, f).normalize(); b.way.copy(q.d).sub(o.d); b.way.addScaledVector(b.d, -b.way.dot(b.d)).normalize(); const h = lerp(q.h, o.h, f); b.pitch = damp(b.pitch, Math.atan((q.h - o.h) / 0.5), 2, dt); b.h = h + 0.35 * Math.sin(this.t * 0.7 - b.i * 0.8); b.roll = lerp(q.roll, o.roll, f); b.v = a.v; }
      b.ph += dt * (2.6 + 0.25 * b.v); if (b.wait !== undefined && (b.wait -= dt) < 0) { b.wait = undefined; b.lamp = 0; } if (b.lamp !== undefined && (b.lamp += dt * 0.95) > 2.4) b.lamp = undefined; const l = b.lamp; this.mesh.setMatrixAt(b.i, b.matrix(M2)); this.g.do.setXYZW(b.i, b.ph, l === undefined ? 1.6 : 1.15 - l * 1.0, l === undefined ? 0 : smooth(0, 0.12, l) * smooth(2.4, 2.0, l), b.own);
    }
    this.draw();
  }
}

/** Both of them, and what they know of her. */
export class Flyers extends Toy {
  constructor(level) { super(level, 'wild'); this.top = new V(0, 1, 0); this.eye = new V(); this.calm = 0; this.look = 0; this.group = new THREE.Group(); this.group.visible = false; this.day = new Sunny(this); this.night = new Nightly(this); this.group.add(this.day.mesh, this.night.mesh); level.globe.add(this.group); this.ready = level.prime(this.group).then(() => { this.on = true; }); }
  /** Out under the sky, and nothing is going on that wants silence. */
  get open() { return !this.level.cavern.in && !this.level.story?.hush.on; }
  /** A sound from where one of them is, but from no farther than one hears it. */
  from(a, make) { const p = this.cat.pos, F = this.level.frame; F.here(v.copy(a.d).multiplyScalar(R + a.h), w); const k = Math.min(1, 14 / Math.max(1, w.distanceTo(p))); this.game.audio.from(new V(p.x + (w.x - p.x) * k, p.y + (w.y - p.y) * k, p.z + (w.z - p.z) * k), make); }
  update(dt) {
    const L = this.level, p = this.cat, F = L.frame; if (!this.on || dt <= 0) return; dt = Math.min(dt, 0.05); this.top.copy(L.top); this.eye.copy(world.uEye.value); const under = this.eye.length() - R < 60; this.group.visible = under && !L.cavern.in; if (!under) return; this.calm = !p.host && p.grounded && p.speed < 0.3 ? this.calm + dt : 0; const y = this.game.rig?.yaw ?? 0; F.ballWay(-Math.sin(y), 0, -Math.cos(y), v); this.look = bearing(this.top, v);
    for (const f of [this.day, this.night]) { if (!f.there) { f.mesh.visible = f.set = false; if (f.guest) f.guest = null; continue; } f.update(dt); /* nobody sees them beyond the edge of the ground */ f.mesh.visible = apart(f.c, this.top) < 190; }
  }
}
