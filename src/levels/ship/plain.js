import * as THREE from 'three';

// The ship as plain blocks: everything that stops her. Nobody sees them (layer 30); the camera keeps out of them.

const m0 = new THREE.MeshStandardMaterial();
export function plain(level) {
  const { scene, physics } = level, g = new THREE.BoxGeometry(1, 1, 1), by = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); for (const c of physics.colliders) if (!c.hidden) { const k = c.cage ? 'cage' : c.tag; if (!by.has(k)) by.set(k, []); by.get(k).push(c); }
  for (const [tag, list] of by) { const o = new THREE.InstancedMesh(g, m0, list.length); list.forEach((c, i) => o.setMatrixAt(i, m.compose(new THREE.Vector3(c.x, (c.t0 + c.b0) / 2, c.z), q.setFromAxisAngle(up, Math.atan2(c.sin, c.cos)), new THREE.Vector3(c.hx * 2, c.t0 - c.b0, c.hz * 2)))); o.userData.tag = tag; o.userData.wall = tag !== 'nocam'; o.userData.noWall = tag === 'nocam' || tag === 'cage'; o.layers.set(30); scene.add(o); }
}
