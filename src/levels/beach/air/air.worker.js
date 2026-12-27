// Fetches and unpacks what the plane sees of the island, and works out the patterns of the sea, beside the page. Everything is handed over in small pieces, so that no picture has to wait for it.

const get = async (url) => { const r = await fetch(url); if (!r.ok || /html/.test(r.headers.get('content-type'))) throw new Error(`${url} (${r.status})`); return r; };
/** The points of a picture as rows from the top, `k` of its size, in strips of `high` rows. */
async function strips(url, k, high, each) {
  const b = await createImageBitmap(await (await get(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), w = Math.round(b.width * k), h = Math.round(b.height * k), c = new OffscreenCanvas(w, Math.min(h, high)), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  for (let y = 0; y < h; y += high) { const n = Math.min(high, h - y); g.drawImage(b, 0, y / k, b.width, n / k, 0, 0, w, n); each(g.getImageData(0, 0, w, n).data, w, h, y, n); } b.close();
}
const F = new Float32Array(1), I = new Int32Array(F.buffer);
/** As a half float. */
const half = (v) => { F[0] = v; const b = I[0], s = (b >> 16) & 0x8000, e = ((b >> 23) & 255) - 112; if (e <= 0) return s; return s | (e << 10) | ((b >> 13) & 0x3ff); };
function heights(raw, at, g) { const n = g.nx * g.nz, lo = raw.subarray(at, at + n), hi = raw.subarray(at + n, at + n * 2), v = new Int32Array(n), out = new Uint16Array(n); for (let k = 0; k < n; k++) v[k] = ((lo[k] | (hi[k] << 8)) << 16) >> 16; for (let k = g.nx; k < n; k++) v[k] += v[k - g.nx]; for (let j = 0; j < g.nz; j++) for (let i = 1, k = j * g.nx + 1; i < g.nx; i++, k++) v[k] += v[k - 1]; for (let k = 0; k < n; k++) out[k] = half(v[k] * g.step); return { v, out }; }
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);

/** Waves on a square that repeats: many trains, most of them running with the trade wind. r, g: slope along x and z; b: how much the crest is squeezed; a: height. */
function waves(S, seed, from, to, spread) {
  const R = rng(seed), H = new Float32Array(S * S), X = new Float32Array(S * S), Z = new Float32Array(S * S), C = new Float32Array(S * S), N = 60;
  for (let n = 0; n < N; n++) {
    const k = from * (to / from) ** ((n + R()) / N), a = -Math.PI / 2 - 0.35 + (R() + R() + R() - 1.5) * spread, kx = Math.round(Math.cos(a) * k), kz = Math.round(Math.sin(a) * k), l = Math.hypot(kx, kz); if (!l) continue; const s = 0.6 + R() * 0.8, ph = R() * 6.2832, dc = Math.cos((kx * 6.2832) / S), ds = Math.sin((kx * 6.2832) / S), ux = (kx / l) * s, uz = (kz / l) * s, amp = s / l;
    for (let j = 0, o = 0; j < S; j++) { let c = Math.cos((kz * j * 6.2832) / S + ph), d = Math.sin((kz * j * 6.2832) / S + ph); for (let i = 0; i < S; i++, o++) { H[o] += c * amp; X[o] -= d * ux; Z[o] -= d * uz; C[o] += c * s; const e = c * dc - d * ds; d = d * dc + c * ds; c = e; } }
  }
  let v = 0, h = 0, q = 0; for (let o = 0; o < S * S; o++) { v += X[o] ** 2 + Z[o] ** 2; h += H[o] ** 2; q += C[o] ** 2; } v = Math.sqrt(v / S / S / 2); h = Math.sqrt(h / S / S); q = Math.sqrt(q / S / S); const out = new Uint8ClampedArray(S * S * 4), b = (x, u) => 127.5 + (x / u) * 40; // one step of the mean slope is 40
  for (let o = 0; o < S * S; o++) { out[o * 4] = b(X[o], v); out[o * 4 + 1] = b(Z[o], v); out[o * 4 + 2] = b(C[o], q); out[o * 4 + 3] = b(H[o], h); } return out;
}
/** Soft noise on a square that repeats. */
function soft(S, cells, seed, rounds = 3) { const out = new Float32Array(S * S); let k = 1; for (let r = 0; r < rounds; r++, cells *= 2, k *= 0.5) { const R = rng(seed + r * 7), g = Float32Array.from({ length: cells * cells }, R), f = cells / S; for (let j = 0, o = 0; j < S; j++) { const y = j * f, b = Math.floor(y), v = y - b, vv = v * v * (3 - 2 * v), r0 = b * cells, r1 = ((b + 1) % cells) * cells; for (let i = 0; i < S; i++, o++) { const x = i * f, a = Math.floor(x), u = x - a, uu = u * u * (3 - 2 * u), a1 = (a + 1) % cells, p = g[r0 + a] + (g[r0 + a1] - g[r0 + a]) * uu, q = g[r1 + a] + (g[r1 + a1] - g[r1 + a]) * uu; out[o] += (p + (q - p) * vv) * k; } } } return out; }
/** Lumps: the distance to the nearest of many points, on a square that repeats. */
function lumps(S, cells, seed) { const R = rng(seed), px = Float32Array.from({ length: cells * cells }, R), pz = Float32Array.from({ length: cells * cells }, R), sz = Float32Array.from({ length: cells * cells }, () => 0.55 + R() * 0.9), out = new Float32Array(S * S), f = cells / S; for (let j = 0, o = 0; j < S; j++) for (let i = 0; i < S; i++, o++) { const x = i * f, y = j * f, a = Math.floor(x), b = Math.floor(y); let m = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = ((b + q + cells) % cells) * cells + ((a + p + cells) % cells), dx = a + p + px[k] - x, dy = b + q + pz[k] - y; m = Math.min(m, (dx * dx + dy * dy) / sz[k]); } out[o] = -Math.sqrt(m); } return out; }
/** Every value as often as every other: then a threshold of .3 leaves exactly three tenths. */
function even(a) { let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const N = 4096, n = new Uint32Array(N), k = (N - 1) / (hi - lo); for (const v of a) n[((v - lo) * k) | 0]++; for (let i = 1; i < N; i++) n[i] += n[i - 1]; const out = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) out[i] = (n[((a[i] - lo) * k) | 0] / a.length) * 255; return out; }
/** r: patches with ragged edges. g: coral heads. b: a net of light, or lace. a: streaks. */
function spots(S) {
  const p = soft(S, 7, 3, 6), l = lumps(S, 26, 5), l2 = lumps(S, 61, 9), n = soft(S, 40, 21, 3), m1 = soft(S, 14, 31, 3), m2 = soft(S, 17, 41, 3), s1 = soft(S, 24, 51, 4), g = new Float32Array(S * S), b = new Float32Array(S * S); for (let o = 0; o < S * S; o++) { g[o] = Math.max(l[o], l2[o] * 1.25 - 0.12) + n[o] * 0.32; b[o] = -Math.abs(m1[o] - m2[o]); }
  const A = [even(p), even(g), even(b), even(s1)], out = new Uint8Array(S * S * 4); for (let o = 0; o < S * S; o++) for (let q = 0; q < 4; q++) out[o * 4 + q] = A[q][o]; return out;
}

self.onmessage = async ({ data: { base, low } }) => {
  try {
    const post = (m, move) => self.postMessage(m, move), raw = new Uint8Array(await new Response((await get(base + 'air.bin')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(raw.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), at = [4 + n]; for (const p of head.parts) at.push(at[at.length - 1] + p);
    const near = heights(raw, at[0], head.near), far = heights(raw, at[1], head.far), many = head.ni * head.nj, count = new Uint32Array(raw.slice(at[2], at[3]).buffer), U = (k) => new Uint16Array(raw.slice(at[k], at[k + 1]).buffer), A = U(3), B = U(4), C = raw.subarray(at[5], at[6]), plants = new Uint16Array(head.plants * 4), squares = [], N = head.near, S = head.square;
    for (let k = 0, o = 0; k < many; k++) {
      // The highest and the lowest ground of a square: where there is only sea nothing is drawn
      const i0 = Math.round((head.ground.x0 + (k % head.ni) * S - N.x0) / N.cell), j0 = Math.round((head.ground.z0 + Math.floor(k / head.ni) * S - N.z0) / N.cell), m = S / N.cell; let hi = -1e9; for (let j = Math.max(0, j0); j <= Math.min(N.nz - 1, j0 + m); j++) for (let i = Math.max(0, i0); i <= Math.min(N.nx - 1, i0 + m); i++) hi = Math.max(hi, near.v[j * N.nx + i]); squares.push([hi * N.step, o, count[k]]);
      for (let q = 0; q < count[k]; q++, o++) { plants[o * 4] = A[o]; plants[o * 4 + 1] = B[o]; plants[o * 4 + 2] = (C[o] & 31) | (Math.floor((q / count[k]) * 256) << 8); plants[o * 4 + 3] = k; } // the large ones come first: how far down the list it is decides from how far off it is drawn
    }
    post({ kind: 'head', head, near: near.out, far: far.out, squares, plants }, [near.out.buffer, far.out.buffer, plants.buffer]);
    const P = low ? 256 : 512, tex = (name, d) => post({ kind: 'square', name, d, S: P }, [d.buffer]); tex('chop', new Uint8Array(waves(P, 11, 3, P / 5, 1.5).buffer)); tex('swell', new Uint8Array(waves(P, 77, 3, 26, 0.7).buffer)); tex('spots', spots(P));
    await strips(base + 'sea.avif', 1, 1024, (d, w, h) => post({ kind: 'sea', d, w, h }, [d.buffer]));
    { const all = [], c = head.crown; await strips(base + 'crowns.avif', 1, 128, (d) => all.push(d)); const w = c.w, h = c.h, out = new Uint8Array(w * h * 4), line = w * 4 * 128; for (let y = 0; y < h; y++) { const a = all[Math.floor((y * w * 4) / line)], ao = (y * w * 4) % line, b = all[Math.floor(((y + h) * w * 4) / line)], bo = ((y + h) * w * 4) % line; for (let i = 0; i < w * 4; i += 4) { const o = y * w * 4 + i; out[o] = a[ao + i]; out[o + 1] = a[ao + i + 1]; out[o + 2] = a[ao + i + 2]; out[o + 3] = b[bo + i]; } } post({ kind: 'crowns', d: out, w, h }, [out.buffer]); }
    await strips(base + 'ground.avif', low ? 0.5 : 1, low ? 64 : 32, (d, w, h, y, n2) => post({ kind: 'ground', d, w, h, y, n: n2 }, [d.buffer])); post({ kind: 'done' });
  } catch (e) { self.postMessage({ kind: 'fail', why: String(e?.stack || e) }); }
};
