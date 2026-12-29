import * as THREE from 'three';

// The letters: the one that the woman with the gray hair has on her knees, and the one that is not meant to exist yet. Both come out of the same machine, on the same paper (why.js).

const W = 0.112, H = 0.158, PX = 4600, FONT = '"Courier New", Courier, monospace';
export const SHEET = { W, H };
/** What the two of them say. The first one is read aloud, so it is not longer than that */
export const FIRST = ['DAY 4011', '', 'Dear Mama,', '', 'You asked me if the pear', 'tree is still standing.', 'It is, and it\u2019s in bloom.', 'The whole yard is white.', '', 'I\u2019m fine. I still have your', 'blue bowl, and I use it', 'every day. You don\u2019t have', 'to worry about me.'], NEXT = ['DAY 4041', '', 'Dear Mama,', '', 'the pears are so heavy', 'this year that we have', 'to prop up the branches.'];

function print(lines, folds) {
  const c = document.createElement('canvas'); c.width = Math.round(W * PX); c.height = Math.round(H * PX); const x = c.getContext('2d'), w = c.width, h = c.height; let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2; x.fillStyle = '#efe9da'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(120,100,70,${0.02 + 0.03 * Math.abs(rnd())})`; x.fillRect((rnd() + 1) * w / 2, (rnd() + 1) * h / 2, 3, 1.5); }
  // It has been folded twice, and unfolded often
  if (folds) for (const y of [h / 3, (h * 2) / 3]) { const g = x.createLinearGradient(0, y - 12, 0, y + 12); g.addColorStop(0, 'rgba(90,75,50,0)'); g.addColorStop(0.48, 'rgba(90,75,50,.20)'); g.addColorStop(0.52, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, y - 12, w, 24); }
  const px = 27.5; x.textBaseline = 'alphabetic'; lines.forEach((t, i) => { x.font = `700 ${px}px ${FONT}`; x.fillStyle = `rgba(34,34,46,${0.86 + 0.08 * rnd()})`; x.fillText(t, 40, 74 + i * 43 + rnd() * 0.6); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** One of them: a sheet, x to the reader's right, y up, its print toward z. `bend(k)`: hangs down over the front, from flat (0) to quite limp (1) */
export function letter(lines, { folds = false, shade = 0xffffff } = {}) {
  const N = 14, g = new THREE.PlaneGeometry(W, H, 4, N), paper = (l, side) => new THREE.MeshStandardMaterial({ map: print(l, folds), color: shade, roughness: 0.94, envMapIntensity: 0.95, side }), m = new THREE.Mesh(g, paper(lines, THREE.FrontSide)), under = new THREE.Mesh(g, paper([], THREE.BackSide)), P = g.attributes.position, base = P.array.slice(); m.userData.noWall = under.userData.noWall = true; m.add(under); let was = -1;
  m.bend = (k) => { if (k === was) return; was = k; const row = []; let y = 0, z = 0; for (let i = 0; i <= N; i++) { row.push([y, z]); const a = -k * 1.5 * Math.min(1, (i + 0.5) / 5); y -= Math.cos(a + k * 1.35) * (H / N); z += Math.sin(a + k * 1.35) * (H / N); } for (let i = 0; i < P.count; i++) { const [a, b] = row[Math.round((0.5 - base[i * 3 + 1] / H) * N)], u = base[i * 3] / W; P.setXYZ(i, base[i * 3], a + (1 - k) * (H / 2), b - u * u * 0.03 * k); } P.needsUpdate = true; g.computeVertexNormals(); };
  /** It comes out of a slot at its lower edge, the first line first. k: how much of it is out */
  m.feeds = (k) => { was = -1; for (let i = 0; i < P.count; i++) { const r = 0.5 - base[i * 3 + 1] / H, y = Math.max(0, k - r) * H; P.setXYZ(i, base[i * 3], y, 0.012 * (y / H) ** 2); } P.needsUpdate = true; g.computeVertexNormals(); };
  if (folds) for (let i = 0; i < P.count; i++) { const r = 0.5 - base[i * 3 + 1] / H; P.setZ(i, 0.004 * Math.abs(((r * 3 + 0.5) % 1) - 0.5) * 2); } g.computeVertexNormals(); return m;
}
