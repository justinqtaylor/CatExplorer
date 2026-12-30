import * as THREE from 'three';
import { url } from './skin.js';

// Reads what tools/planet made: shapes with less and less detail (level 0 is for near). See tools/planet/pack.py for how they are written down.

/** { head, shapes: { name: { levels: [geometry], high, ... } } } */
export async function fetchShapes(file) {
  const raw = new Uint8Array(await new Response((await fetch(url(file))).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(raw.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = 4 + n, shapes = {};
  const rows = ([o, len, wide, bytes], A) => { const a = new A(len * wide); o += base; if (bytes === 1) { const s = A === Int8Array ? new Int8Array(raw.buffer) : raw; for (let c = 0; c < wide; c++, o += len) for (let i = 0; i < len; i++) a[i * wide + c] = s[o + i]; } else for (let c = 0; c < wide; c++, o += len * 2) for (let i = 0; i < len; i++) a[i * wide + c] = raw[o + i] | (raw[o + len + i] << 8); return a; };
  const geometry = (h) => {
    const g = new THREE.BufferGeometry(), q = rows(h.p, Uint16Array), p = new Float32Array(q.length), ix = rows(h.i, Uint16Array); for (let i = 0; i < p.length; i++) { const c = i % 3; p[i] = h.lo[c] + (q[i] / 65535) * h.size[c]; } for (let i = 1; i < ix.length; i++) ix[i] += ix[i - 1];
    const m = h.n[1], s = rows(h.n, Int8Array), nor = new Int8Array(m * 4); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) nor[i * 4 + c] = s[i * 3 + c]; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    if (h.uv) { const u = rows(h.uv, Uint16Array), a = new Float32Array(u.length); for (let i = 0; i < a.length; i++) a[i] = h.uvAt[i % 2] + (u[i] / 65535) * h.uvAt[2 + (i % 2)]; g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); } if (h.tone) g.setAttribute('tone', new THREE.BufferAttribute(rows(h.tone, Uint8Array), 4, true)); if (h.si) for (const [k, n, A, norm] of [['skinIndex', 'si', Uint8Array, false], ['skinWeight', 'sw', Uint8Array, true], ['lay', 'lay', Int8Array, true]]) { const a = rows(h[n], A), w = h[n][2]; let b = a; if (w === 3) { b = new A(h[n][1] * 4); for (let i = 0; i < h[n][1]; i++) for (let c = 0; c < 3; c++) b[i * 4 + c] = a[i * 3 + c]; } g.setAttribute(k, new THREE.BufferAttribute(b, 4, norm)); } return g;
  };
  for (const [name, s] of Object.entries(head.shapes)) shapes[name] = { ...s, levels: s.levels.map(geometry) }; return { head, shapes };
}
