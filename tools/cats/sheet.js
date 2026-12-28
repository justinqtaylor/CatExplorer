// Shows cats made out of recipes from all sides, on the test server: /tools/cats/?set=basic&cell=360. Each row is one cat. Sets are in recipes.js; ?set=game shows Cali and Tabby.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CatModel } from '../../src/entities/catModel.js';
import { FACES } from '../../src/entities/cats.js';
import { putOwn } from '../../src/entities/ownCat.js';
import { SETS } from './recipes.js';

const Q = new URLSearchParams(location.search), cell = +(Q.get('cell') || 340), set = Q.get('set') || 'basic', from = +(Q.get('from') || 0), list = set === 'game' ? ['cali', 'tabby'] : SETS[set].slice(from, from + +(Q.get('n') || 4)), shells = +(Q.get('shells') || 14);
/** [pose, turn, what the camera looks at, its height, distance, opening] */
const VIEWS = [['stand', 1.15, [0, 0.33, 0], 0.62, 2.4, 25], ['stand', -1.75, [0, 0.33, -0.05], 0.55, 2.4, 25], ['sit', 0.25, [0, 0.4, 0], 0.62, 2.3, 24], ['stand', 0.0, [0, 0.58, 0.35], 0.66, 1.4, 17], ['stand', 2.75, [0, 0.33, 0], 0.95, 2.4, 25]];
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(cell * VIEWS.length, cell * list.length); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; r.shadowMap.enabled = true; r.setScissorTest(true); document.body.appendChild(r.domElement);
const S = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); S.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; S.environmentIntensity = 0.6; S.background = new THREE.Color(0x707c5c); const sun = new THREE.DirectionalLight(0xfff0da, 2.4); sun.position.set(-1, 2.3, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; c.left = c.bottom = -1; c.right = c.top = 1; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.004; const back = new THREE.DirectionalLight(0xd9e6ff, 1); back.position.set(1.6, 1.2, -1.4); S.add(sun, back, new THREE.HemisphereLight(0xffffff, 0x9a8f78, 0.7));
const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28 })); floor.receiveShadow = true; S.add(floor); const cam = new THREE.PerspectiveCamera(25, 1, 0.1, 10), took = [];
list.forEach((q, row) => {
  const key = typeof q === 'string' ? q : 'own' + row, t = performance.now(); if (key !== q) putOwn(key, q); const m = new CatModel({ look: key, shells }); took.push(Math.round(performance.now() - t)); S.add(m.group);
  document.getElementById('f').insertAdjacentHTML('beforeend', `<span><svg viewBox="0 0 64 60">${FACES[key].replace(/<g id="eyes"([^>]*)>/, (_, a) => { const [R, L] = a.match(/data-look="([^"]+)"/)?.[1].split(',') || ['#cfe36a', '#cfe36a']; return `<g${a}><ellipse cx="21" cy="31" rx="4.6" ry="5.4" fill="${R}"/><ellipse cx="21" cy="31" rx="1.7" ry="4.6"/><ellipse cx="43" cy="31" rx="4.6" ry="5.4" fill="${L}"/><ellipse cx="43" cy="31" rx="1.7" ry="4.6"/>`; }).replace('id="mouth"', 'd="M26 45q3 2 6-1q3 3 6 1"').replaceAll('own-face', 'own-face' + row)}</svg> ${q.name || q}</span>`);
  VIEWS.forEach(([pose, turn, at, high, far, fov], i) => { m.group.rotation.y = turn; for (let k = 0; k < 90; k++) m.update(1 / 30, { pose, speed: 0, grounded: true }); cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(0, high, far); const f = new THREE.Vector3(...at); f.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn); cam.lookAt(f); const y = (list.length - 1 - row) * cell; r.setViewport(i * cell, y, cell, cell); r.setScissor(i * cell, y, cell, cell); r.render(S, cam); }); S.remove(m.group);
});
window.done = took;
