import * as THREE from 'three';
import { rng } from '../../core/util.js';
import { Bag, drum, rod } from './kit.js';
import { K } from './matter.js';
import { Cars, seat } from './cars.js';
import STALLS from './data/parking.json';

// The lots and the curbs of today, full of cars in summer: painted stalls, arrows on the ground, tall lamps in the big lot by the wharf (tools/town/parking.py).
const PAINT = ['#c9c8c1', '#bdbcb5', '#d2d0c8'], W = 2.72, L = 5.3, LAMPS = [[1190, 565], [930, 870], [608, 592], [865, 262], [290, 300], [150, 462], [380, 865]], ARROWS = [[650, 382, 0], [420, 648, 0], [833, 503, 1], [588, 790, 1], [1027, 600, 0], [748, 925, 0], [1213, 372, 1], [1028, 262, 1]], RUN = [-0.655, 0.755];
const spot = ([x, y]) => [266 + (x - 1615) * 0.0871, 38.5 + (y - 470) * 0.0871];

export class Parking {
  constructor(level, low) {
    const H = level.heightAt, ph = level.physics, R = rng(61), B = new Bag(), poles = new Bag(), col = PAINT.map((t) => new THREE.Color(t).toArray()), spots = [];
    const line = (x0, z0, x1, z1, w, c) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / l) * w / 2, nz = ((x1 - x0) / l) * w / 2, n = Math.max(1, Math.round(l / 1.8)), q = (x, z) => [x, H(x, z) + 0.016, z]; for (let i = 0; i < n; i++) { const a = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n], b = [x0 + ((x1 - x0) * (i + 1)) / n, z0 + ((z1 - z0) * (i + 1)) / n], s = (l * i) / n, e = (l * (i + 1)) / n; B.quad(q(a[0] - nx, a[1] - nz), q(b[0] - nx, b[1] - nz), q(b[0] + nx, b[1] + nz), q(a[0] + nx, a[1] + nz), [[s, 0], [e, 0], [e, w], [s, w]], c, K.mark); } };
    for (const [x, z, yaw, lot, curb] of STALLS) {
      const s = Math.sin(yaw), c = Math.cos(yaw), y = H(x, z); if (y < 1.2 || [[0, 0], [0, 1.9], [0, -1.9], [0.8, 0.9], [-0.8, 0.9], [0.8, -1.4], [-0.8, -1.4]].some(([u, v]) => ph.solid(x + c * u + s * v, H(x + c * u + s * v, z - s * u + c * v) + 0.6, z - s * u + c * v, 0.12))) continue;
      const at = (u, v) => [x + c * u + s * v, z - s * u + c * v], t = col[lot % 3]; if (curb) { const a = at(-1.15, 3.0), b = at(1.15, 3.0); line(...a, ...b, 0.1, t); } else { for (const u of R() < 0.5 ? [W / 2] : [W / 2, -W / 2]) line(...at(u, L / 2), ...at(u, -L / 2 + 0.15), 0.1, t); if (!lot) line(...at(-W / 2, L / 2), ...at(W / 2, L / 2), 0.1, t); }
      if (R() > (lot ? 0.62 : 0.84)) continue; const back = R() < 0.14 ? Math.PI : 0, a = yaw + back + R.range(-0.035, 0.035), d = R.range(-0.25, 0.2), X = x + s * d + c * R.range(-0.12, 0.12), Z = z + c * d; spots.push(seat(H, X, Z, a));
    }
    for (const [px, py, back] of ARROWS) { const [x, z] = spot([px, py]), k = back ? -1 : 1, d = [RUN[0] * k, RUN[1] * k], n = [-d[1], d[0]], p = (u, v) => [x + d[0] * u + n[0] * v, z + d[1] * u + n[1] * v]; line(...p(-1.3, 0), ...p(0.6, 0), 0.16, col[2]); const q = ([a, b]) => [a, H(a, b) + 0.016, b]; B.quad(q(p(0.5, -0.42)), q(p(1.5, 0)), q(p(1.5, 0)), q(p(0.5, 0.42)), [[0, 0], [1, 0], [1, 0.5], [0, 0.5]], col[2], K.mark); }
    for (const at of LAMPS) { const [x, z] = spot(at), y = H(x, z); drum(poles, x, z, 0.3, 0.3, y - 0.2, y + 0.75, '#a9a69d', K.stone, 12); rod(poles, [[x, y + 0.7, z], [x, y + 8.6, z]], 0.075, '#6d6f6c', K.steel, 8); for (const s of [1, -1]) { const e = [x + RUN[0] * s * 1.1, y + 8.75, z + RUN[1] * s * 1.1]; rod(poles, [[x, y + 8.5, z], e], 0.035, '#6d6f6c', K.steel, 6); drum(poles, e[0], e[2], 0.2, 0.24, y + 8.66, y + 8.8, '#57595a', K.steel, 10); } ph.addCylinder({ x, z, r: 0.31, top: y + 0.75, bottom: y - 0.3 }).foot = 'hard'; ph.addCylinder({ x, z, r: 0.09, top: y + 8.6, bottom: y, tag: 'thin' }); }
    for (const [b, cast] of [[B, false], [poles, true]]) { const m = new THREE.Mesh(b.geometry(), level.townMat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; if (!cast) m.userData.noWall = true; level.scene.add(m); }
    this.cars = new Cars(level, spots, { low, seed: 9, kinds: ['suv', 'suv', 'suv', 'suv', 'wagon', 'wagon', 'sedan', 'sedan', 'hatch', 'hatch', 'truck'] }); this.spots = spots; level.parked = spots;
  }
  see(cam) { this.cars.see(cam); }
}
