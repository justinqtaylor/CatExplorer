import * as THREE from 'three';

// Broken stone laid into a wall, as on the walls of the island: no courses, big ones and small ones that fill the gaps between them.

/** One side of a wall from (0, 0) to (w, h), looking along +z. Gives { g, k } for every stone, k: a number from 0 to 1 for its color. size: how far apart the middles of the large ones are. */
export function rubbleFace(R, w, h, size = 0.24, deep = 0.075) {
  const P = [], out = [], far = (x, y, d) => P.every((p) => Math.hypot(p.x - x, (p.y - y) * 1.25) > Math.min(d, p.d) * 0.5 + d * 0.5);
  for (const [d, n] of [[1.45, 0.5], [1, 2.4], [0.62, 6], [0.4, 14]]) for (let i = 0, m = (w * h) / (size * size) * n; i < m; i++) { const x = R.range(-0.05, w + 0.05), y = R.range(-0.03, h + 0.03); if (far(x, y, d * size)) P.push({ x, y, d: d * size }); }
  // Every stone gets the ground that is nearer to it than to the others (a larger one counts as nearer), less the gap
  for (const a of P) {
    let q = [[Math.max(-0.02, a.x - 0.5), 0], [Math.min(w + 0.02, a.x + 0.5), 0], [Math.min(w + 0.02, a.x + 0.5), h], [Math.max(-0.02, a.x - 0.5), h]];
    for (const b of P) { if (b === a) continue; const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); if (l > 1.1) continue; const nx = dx / l, ny = dy / l, c = (l * l + (a.d * a.d - b.d * b.d) * 0.22) / (2 * l) - R.range(0.003, 0.010), r = []; for (let i = 0; i < q.length; i++) { const u = q[i], v = q[(i + 1) % q.length], du = (u[0] - a.x) * nx + (u[1] - a.y) * ny - c, dv = (v[0] - a.x) * nx + (v[1] - a.y) * ny - c; if (du <= 0) r.push(u); if (du * dv < 0) { const t = du / (du - dv); r.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); } } q = r; if (q.length < 3) break; }
    if (q.length < 3) continue; let area = 0, cx = 0, cy = 0; q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % q.length], k = x * v - u * y; area += k / 2; cx += (x + u) * k; cy += (y + v) * k; }); if (area < 0.0009) continue; cx /= 6 * area; cy /= 6 * area;
    // Corners knocked off, then a sloping side up to a broken face that is never quite flat
    const ring = []; q.forEach((c, i) => { const p = q[(i + q.length - 1) % q.length], n = q[(i + 1) % q.length]; for (const [o, t] of [[p, R.range(0.10, 0.26)], [n, R.range(0.10, 0.26)]]) ring.push([c[0] + (o[0] - c[0]) * t, c[1] + (o[1] - c[1]) * t]); });
    const N = ring.length, sx = R.range(-0.16, 0.16), sy = R.range(-0.12, 0.16), z = deep * R.range(0.45, 1), lift = (x, y, k) => z * k + (x - cx) * sx + (y - cy) * sy, pos = [], uv = [], ou = R() * 5, ov = R() * 5, tri = (...v) => { for (const p of v) { pos.push(...p); uv.push(p[0] * 0.5 + ou, p[1] * 0.5 + ov + p[2] * 0.4); } };
    const at = (f, k, rough) => ring.map(([x, y]) => { const X = cx + (x - cx) * f, Y = cy + (y - cy) * f; return [X, Y, k === 0 ? -0.05 : lift(X, Y, k) + R.range(-rough, rough)]; }), A = at(1, 0, 0), B = at(0.985, 0.55, 0.006), C = at(0.80, 0.98, 0.007), M = [cx, cy, lift(cx, cy, 1.08) + R.range(-0.006, 0.010)];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; tri(A[i], A[j], B[j], A[i], B[j], B[i]); tri(B[i], B[j], C[j], B[i], C[j], C[i]); tri(C[i], C[j], M); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); out.push({ g, k: R() });
  } return out;
}
