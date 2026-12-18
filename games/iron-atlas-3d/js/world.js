// World builder: sky, light, weather, terrain, the three bases, the airfield, the lake
// and instanced vegetation. Fills G.boxes (colliders) and returns helpers.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { renderer, assets } from './engine.js';
import { preset } from './settings.js';
import * as M from './models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Map layout (metres). +Z is south (your side), -Z is north (enemy side).
export const MAP = {
  foot: { x: 150, z: 145 },                 // soldier / ground-vehicle bounds
  air: { heli: 260, jet: 650 },             // flight bounds (soft for the jet)
  lake: { x: -112, z: 30, rx: 36, rz: 52 }, // ellipse
  dock: { x0: -80, x1: -66, z0: 28.5, z1: 31.5 },
  runway: { x: 125, z0: -115, z1: 112, w: 18 },
  fuel: [[14, 78], [138, 98], [-70, 36]],   // refuel points (home base, airfield, dock)
};

export function inLake(x, z, margin = 0) {
  const L = MAP.lake, a = L.rx + margin, b = L.rz + margin;
  if (a <= 0 || b <= 0) return false;
  const dx = (x - L.x) / a, dz = (z - L.z) / b;
  return dx * dx + dz * dz < 1;
}
export function onDock(x, z) { const D = MAP.dock; return x > D.x0 && x < D.x1 && z > D.z0 && z < D.z1; }
export function onRunway(x, z, pad = 0) { const R = MAP.runway; return Math.abs(x - R.x) < R.w / 2 + pad && z > R.z0 - pad && z < R.z1 + pad; }

export function buildWorld(G) {
  const { scene, R, target } = G, P = preset();
  // ---------- time of day & weather (seeded by target, varies per battle) ----------
  const roll = Math.random();
  const weather = roll < 0.6 ? 'clear' : roll < 0.82 ? 'overcast' : 'rain';
  const dusk = Math.random() < 0.3;
  const sun = V().setFromSphericalCoords(1, THREE.MathUtils.degToRad(dusk ? 82 : 60), THREE.MathUtils.degToRad(150));
  const grey = weather !== 'clear';
  const fogCol = dusk ? (grey ? '#7d7a78' : '#c9a888') : grey ? '#8f9aa3' : '#a9bccb';
  scene.fog = new THREE.Fog(fogCol, grey ? 50 : 80, grey ? P.fogFar * 0.7 : P.fogFar);
  renderer.toneMappingExposure = dusk ? 0.55 : 0.6;

  const sky = new Sky(); sky.scale.setScalar(4000);
  const U = sky.material.uniforms;
  U.turbidity.value = grey ? 14 : 6; U.rayleigh.value = grey ? 0.6 : dusk ? 2.4 : 1.4;
  U.mieCoefficient.value = grey ? 0.02 : 0.004; U.mieDirectionalG.value = 0.8; U.sunPosition.value.copy(sun);
  scene.add(sky);
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(100);
  Object.assign(sky2.material.uniforms.sunPosition, { value: sun.clone() });
  sky2.material.uniforms.turbidity.value = U.turbidity.value; sky2.material.uniforms.rayleigh.value = U.rayleigh.value;
  envScene.add(sky2);
  scene.environment = pm.fromScene(envScene).texture;
  scene.add(new THREE.HemisphereLight(grey ? '#c5ccd2' : '#dbe8f5', '#5b5036', grey ? 1.5 : 1.1));
  const dl = new THREE.DirectionalLight(dusk ? '#ffc58f' : '#fff1dc', grey ? 1.6 : dusk ? 3.2 : 4.2);
  dl.castShadow = P.shadows; dl.shadow.mapSize.set(P.shadowSize, P.shadowSize);
  Object.assign(dl.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
  dl.shadow.bias = -0.0005; dl.shadow.normalBias = 0.03;
  scene.add(dl, dl.target);

  // ---------- ground, roads, hills ----------
  const grass = assets.grass.clone(); grass.repeat.set(260, 260); grass.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95, color: grey ? '#b3b498' : '#c9c7a8' }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const flat = (w, d, x, z, m, y = 0.02, ry = 0) => { const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); r.rotation.set(-Math.PI / 2, 0, ry); r.position.set(x, y, z); r.receiveShadow = true; scene.add(r); return r; };
  const roadM = new THREE.MeshStandardMaterial({ color: grey ? '#4d4a43' : '#5b564b', roughness: grey ? 0.55 : 0.95 });
  for (const [w, d, x, z] of [[9, 230, 0, 0], [240, 8, 0, 5], [100, 7, 0, -50], [8, 60, 112, 80], [16, 7, -40, 30]]) flat(w, d, x, z, roadM);
  const hills = [];
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2, d = 420 + R() * 120, h = 40 + R() * 70, r = 55 + R() * 50;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), M.mat(grey ? '#6a7268' : '#6f7a69', 1, 0));
    m.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d); scene.add(m);
    hills.push({ x: m.position.x, z: m.position.z, r, h });
  }

  // ---------- props & colliders ----------
  const boxes = G.boxes;
  function place(obj, x, z, ry = 0, collide = true) {
    obj.position.set(x, obj.position.y, z); obj.rotation.y = ry; scene.add(obj); obj.updateMatrixWorld(true);
    if (collide) boxes.push(new THREE.Box3().setFromObject(obj));
    return obj;
  }
  // enemy base (north)
  const flag = place(M.makeFlag(target.c, target.code), 0, -62, 0, false);
  boxes.push(new THREE.Box3(V(-0.15, 0, -62.15), V(0.15, 9, -61.85)));
  for (const x of [-16, -8, 8, 16]) place(M.makeSandbags(5), x, -42);
  for (const z of [-50, -60, -70]) { place(M.makeSandbags(5), -26, z, Math.PI / 2); place(M.makeSandbags(5), 26, z, Math.PI / 2); }
  place(M.makeTower(), -22, -45); place(M.makeTower(), 22, -45);
  place(M.makeBuilding(12, 8, 9), -17, -72); place(M.makeBuilding(13, 7, 10), 18, -73); place(M.makeBuilding(18, 6, 8), 0, -86);
  for (const [x, z, s] of [[6, -52, 1.2], [7.3, -52.2, 1], [6.5, -50.9, 0.9], [-4, -66, 1.2], [12, -62, 1.2]]) place(M.makeCrate(s), x, z, R());
  for (const [x, z] of [[10, -56], [10.9, -56.6], [-13, -63], [-12.2, -62.4]]) place(M.makeBarrel(), x, z);
  // town (middle)
  for (const [x, z, w, h, d] of [[-26, 10, 14, 12, 10], [26, 15, 12, 16, 12], [-28, -16, 10, 9, 10], [27, -19, 10, 8, 14], [-13, 31, 8, 6, 8], [15, 36, 8, 7, 8], [-40, 40, 10, 10, 10], [42, -2, 9, 11, 9], [55, 20, 10, 9, 10], [60, -14, 12, 12, 9]])
    place(M.makeBuilding(w, h, d), x, z, 0);
  for (const [x, z, r] of [[-6, 0, 0], [8, -11, 0.3], [0, 19, 0], [-10, -26, -0.2], [10, -31, 0.1], [-4, 45, 0], [6, 52, 0]]) place(M.makeSandbags(4.5), x, z, r);
  for (const [x, z] of [[-14, 3], [13, 20], [-3, -15], [17, -36], [-18, -38]]) { place(M.makeCrate(1.3), x, z, R()); place(M.makeCrate(1), x + 1.3, z + 0.2, R()); }
  for (const [x, z] of [[4, 8], [-9, 24], [11, -22]]) place(M.makeBarrel('#3f4b33'), x, z);
  // home base (south)
  for (const x of [-12, 12]) place(M.makeSandbags(6), x, 62);
  const parked = M.makeVehicle('truck'); parked.userData.headMat.emissiveIntensity = 0; place(parked, 30, 84, -0.4);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.12, 40), M.mat('#6b6d68', 0.85, 0.1)); pad.position.set(0, 0.06, 86); pad.receiveShadow = true; scene.add(pad);
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.12, 6, 48), M.mat('#e0b520', 0.6, 0)); padRing.rotation.x = Math.PI / 2; padRing.position.set(0, 0.13, 86); scene.add(padRing);

  // ---------- airfield (east) ----------
  const RW = MAP.runway, rwLen = RW.z1 - RW.z0, rwZ = (RW.z0 + RW.z1) / 2;
  flat(RW.w + 6, rwLen + 10, RW.x, rwZ, M.mat('#6d6b62', 0.95, 0), 0.015);
  flat(RW.w, rwLen, RW.x, rwZ, new THREE.MeshStandardMaterial({ color: '#3b3b39', roughness: grey ? 0.45 : 0.85 }), 0.025);
  const markM = M.mat('#e8e6dc', 0.7, 0);
  for (let z = RW.z0 + 14; z < RW.z1 - 14; z += 12) flat(0.5, 5, RW.x, z, markM, 0.03);
  for (const zEnd of [RW.z0 + 4, RW.z1 - 4]) for (let i = -3; i <= 3; i++) if (i) flat(0.9, 5, RW.x + i * 2.2, zEnd, markM, 0.03);
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff0c0', emissive: '#ffd27a', emissiveIntensity: dusk || grey ? 2 : 0.5 });
  const lampGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.3, 8);
  const lamps = new THREE.InstancedMesh(lampGeo, lampM, 2 * Math.ceil(rwLen / 15));
  let li = 0; const m4 = new THREE.Matrix4();
  for (let z = RW.z0; z <= RW.z1 && li < lamps.count - 1; z += 15) for (const s of [-1, 1]) lamps.setMatrixAt(li++, m4.makeTranslation(RW.x + s * (RW.w / 2 + 1), 0.15, z));
  lamps.count = li; scene.add(lamps);
  // hangar (open to the runway) + control tower
  const hgM = M.mat('#8b8f86', 0.7, 0.4), hx = 150, hz = 62;
  for (const [w, h, d, x, y, z] of [[1, 9, 26, hx + 11, 4.5, hz], [22, 9, 1, hx, 4.5, hz - 13], [22, 9, 1, hx, 4.5, hz + 13]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hgM); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    m.updateMatrixWorld(); boxes.push(new THREE.Box3().setFromObject(m));
  }
  for (const s of [-1, 1]) { const roof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.5, 27), hgM); roof.position.set(hx + s * 5.6, 9.9, hz); roof.rotation.z = -s * 0.22; roof.castShadow = true; scene.add(roof); }
  place(M.makeTower(), 146, 20); place(M.makeBuilding(8, 5, 8), 147, 6);
  for (const [x, z] of [[138, 98], [139.4, 98.6]]) place(M.makeBarrel('#b8862b'), x, z);
  const windsock = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.5, 10, 1, true), M.mat('#ff6a1a', 0.8, 0)); windsock.rotation.z = Math.PI / 2; windsock.position.set(140, 6, -40); scene.add(windsock);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6), M.mat('#bbb', 0.4, 0.6)); pole.position.set(138.8, 3, -40); scene.add(pole);

  // ---------- lake & dock (west) ----------
  const L = MAP.lake;
  const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 48), M.mat('#b9a77c', 0.95, 0)); sand.rotation.x = -Math.PI / 2; sand.scale.set(L.rx + 5, L.rz + 5, 1); sand.position.set(L.x, 0.012, L.z); sand.receiveShadow = true; scene.add(sand);
  const waterM = new THREE.MeshStandardMaterial({ color: grey ? '#3c5562' : '#2f6178', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.92 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48, 0, Math.PI * 2), waterM);
  water.rotation.x = -Math.PI / 2; water.scale.set(L.rx, L.rz, 1); water.position.set(L.x, 0.06, L.z); water.receiveShadow = true; scene.add(water);
  // slow ripple: perturb normals with a scrolling canvas normal map
  const nc = document.createElement('canvas'); nc.width = nc.height = 128; const nx = nc.getContext('2d');
  for (let i = 0; i < 600; i++) { nx.fillStyle = `rgb(${110 + Math.random() * 40},${110 + Math.random() * 40},255)`; nx.beginPath(); nx.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 0, 7); nx.fill(); }
  const nt = new THREE.CanvasTexture(nc); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(6, 8);
  waterM.normalMap = nt; waterM.normalScale.set(0.35, 0.35);
  const D = MAP.dock, dockM = M.mat('#7a5c3c', 0.9, 0);
  const dock = new THREE.Mesh(new THREE.BoxGeometry(D.x1 - D.x0, 0.25, D.z1 - D.z0), dockM); dock.position.set((D.x0 + D.x1) / 2, 0.2, (D.z0 + D.z1) / 2); dock.receiveShadow = dock.castShadow = true; scene.add(dock);
  for (let x = D.x0 + 1; x < D.x1; x += 3) for (const z of [D.z0, D.z1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2), dockM); p.position.set(x, 0.3, z); scene.add(p); }
  place(M.makeBuilding(7, 4, 6), -62, 44);

  // ---------- vegetation (instanced: two draw calls for all trees, one for rocks) ----------
  const keepOut = (x, z) => inLake(x, z, 6) || onRunway(x, z, 14) || (x > 132 && x < 165 && z > 40 && z < 85) || (Math.abs(x) < 50 && z > -95 && z < 95) || (x > 50 && x < 70 && z > -25 && z < 30) || (x > 100 && x < 125 && z > 60 && z < 115) || (x < -55 && x > -75 && z > 25 && z < 50);
  const spots = [];
  for (let tries = 0; spots.length < P.trees && tries < P.trees * 20; tries++) {
    const x = (R() - 0.5) * 2 * 158, z = (R() - 0.5) * 2 * 152;
    if (!keepOut(x, z)) spots.push([x, z, 0.8 + R() * 0.7, R() * 6]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 2.4, 7).translate(0, 1.2, 0);
  const leafGeo = mergeGeometries([0, 1, 2].map(i => new THREE.ConeGeometry(1.9 - i * 0.45, 2.2, 8).translate(0, 2.4 + i * 1.1, 0)));
  const trunks = new THREE.InstancedMesh(trunkGeo, M.mat('#5a4330', 0.95, 0), spots.length);
  const leaves = new THREE.InstancedMesh(leafGeo, M.mat(grey ? '#38502a' : '#3d5a2a', 0.9, 0), spots.length);
  const q = new THREE.Quaternion(), sc = V(), pos = V(), up = V(0, 1, 0);
  spots.forEach(([x, z, s, r], i) => {
    m4.compose(pos.set(x, 0, z), q.setFromAxisAngle(up, r), sc.setScalar(s)); trunks.setMatrixAt(i, m4); leaves.setMatrixAt(i, m4);
    boxes.push(new THREE.Box3(V(x - 0.3, 0, z - 0.3), V(x + 0.3, 3, z + 0.3)));
  });
  for (const im of [trunks, leaves]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  const rockN = P.rocks, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0).translate(0, 0.5, 0), M.mat('#77756d', 0.95, 0), rockN);
  let ri = 0;
  for (let tries = 0; ri < rockN && tries < rockN * 20; tries++) {
    const x = (R() - 0.5) * 290, z = (R() - 0.5) * 280, s = 0.6 + R() * 1.4;
    if (inLake(x, z, 3) || onRunway(x, z, 6)) continue;
    m4.compose(pos.set(x, 0, z), q.setFromAxisAngle(up, R() * 6), sc.set(s, s * 0.6, s * 0.8)); rocks.setMatrixAt(ri++, m4);
    if (s > 1.1) boxes.push(new THREE.Box3(V(x - s * 0.7, 0, z - s * 0.6), V(x + s * 0.7, s * 0.6, z + s * 0.6)));
  }
  rocks.count = ri; rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);

  // ---------- rain ----------
  let rain = null;
  if (weather === 'rain' && P.rain) {
    const n = P.particles >= 1 ? 2200 : 900, a = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60; a.set([x, y, z, x + 0.05, y - 0.6, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#c8d4de', transparent: true, opacity: 0.45 }));
    rain.frustumCulled = false; scene.add(rain);
  }

  return {
    flag, dl, sun, pm, hills, weather, dusk, water,
    describe: `${dusk ? 'Dusk' : 'Day'} · ${weather === 'clear' ? 'Clear' : weather === 'overcast' ? 'Overcast' : 'Rain'}`,
    update(dt, t, focus, cam) {
      M.waveFlag(flag, t);
      nt.offset.set(t * 0.01, t * 0.013);
      dl.target.position.copy(focus); dl.position.copy(focus).addScaledVector(sun, 90);
      windsock.rotation.y = Math.sin(t * 0.4) * 0.2;
      if (rain) {
        rain.position.set(cam.x, 0, cam.z);
        const p = rain.geometry.attributes.position, arr = p.array;
        for (let i = 0; i < arr.length; i += 6) { arr[i + 1] -= dt * 26; arr[i + 4] -= dt * 26; if (arr[i + 4] < cam.y - 15 || arr[i + 4] < 0) { const y = cam.y + 12 + Math.random() * 12; arr[i + 1] = y; arr[i + 4] = y - 0.6; } }
        p.needsUpdate = true;
      }
    },
    setShadows(on) { dl.castShadow = on; },
  };
}
