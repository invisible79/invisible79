// Lobby: a lit hangar with the player's soldier and a vehicle showcase.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { renderer, makeSoldier } from './engine.js';
import { VEHICLE_MAKERS, mat, concrete, makeCrate, makeBarrel } from './models.js';

export function createLobby() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#141a16');
  scene.fog = new THREE.Fog('#141a16', 30, 70);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);

  // floor + walls
  const ct = concrete().clone(); ct.repeat.set(16, 16); ct.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.8, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = mat('#202823', 0.9, 0.1);
  const back = new THREE.Mesh(new THREE.BoxGeometry(80, 18, 1), wallM); back.position.set(10, 9, -12); back.receiveShadow = true; scene.add(back);
  for (let i = 0; i < 9; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.6, 18, 1.2), mat('#2b352e', 0.7, 0.4)); rib.position.set(-20 + i * 7, 9, -11.4); scene.add(rib);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(5, 0.12, 0.1), new THREE.MeshBasicMaterial({ color: '#ffe7b3' })); strip.position.set(-16.5 + i * 7, 11, -10.9); scene.add(strip);
  }
  // hazard stripe on floor
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.4), mat('#d8a521', 0.7, 0)); stripe.rotation.x = -Math.PI / 2; stripe.position.set(10, 0.01, -6); scene.add(stripe);

  // props
  for (const [x, z, s] of [[-6, -7, 1.3], [-7.4, -7.2, 1.1], [-6.6, -5.6, 0.9], [-6.6, -7, 1]]) { const c = makeCrate(s); c.position.set(x, s === 1 ? 1.3 : 0, z); scene.add(c); }
  for (const [x, z] of [[5, -8], [5.9, -8.4], [5.4, -7.3]]) { const b = makeBarrel('#3e4a2d'); b.position.set(x, 0, z); scene.add(b); }

  // lights
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#2a2418', 0.6));
  const key = new THREE.SpotLight('#fff2dc', 120, 40, 0.5, 0.6, 1.4);
  key.position.set(4, 12, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004;
  scene.add(key); scene.add(key.target);
  const rim = new THREE.SpotLight('#7fb6ff', 60, 30, 0.6, 0.8, 1.5); rim.position.set(-6, 6, -6); scene.add(rim); scene.add(rim.target);

  // soldier platform
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.25, 48), mat('#2d3431', 0.35, 0.8)); plat.position.y = 0.125; plat.receiveShadow = true; scene.add(plat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.025, 8, 64), new THREE.MeshBasicMaterial({ color: '#ff4a3d' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.26; scene.add(ring);
  const sol = makeSoldier(); sol.holder.position.y = 0.25; scene.add(sol.holder);

  // vehicle turntable
  const GX = 22;
  const table = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.2, 0.3, 64), mat('#2d3431', 0.35, 0.8)); table.position.set(GX, 0.15, 0); table.receiveShadow = true; scene.add(table);
  const vSpot = new THREE.SpotLight('#fff2dc', 400, 50, 0.6, 0.6, 1.3); vSpot.position.set(GX + 4, 18, 12); vSpot.target.position.set(GX, 0, 0);
  vSpot.castShadow = true; vSpot.shadow.mapSize.set(2048, 2048); scene.add(vSpot); scene.add(vSpot.target);
  const turn = new THREE.Group(); turn.position.set(GX, 0.3, 0); scene.add(turn);
  let vehicle = null, vehicleId = null, vRadius = 5;

  let mode = 'soldier', spin = 0.35, drag = null, rotY = -0.35;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  function target() {
    const narrow = innerWidth < 760;
    if (mode === 'soldier') {
      wantPos.set(0, narrow ? 1.5 : 1.35, narrow ? 7 : 5.4); wantLook.set(0, narrow ? 0.7 : 1.0, 0);
      key.target.position.set(0, 1, 0);
    } else {
      const d = vRadius * (narrow ? 3.2 : 2.3) + 2;
      wantPos.set(GX + d * 0.55, vRadius * 0.6 + 2.2, d * 0.85); wantLook.set(GX, narrow ? -vRadius * 0.35 : 1.2, 0);
    }
  }
  target(); camPos.copy(wantPos); camLook.copy(wantLook);

  function showVehicle(id) {
    if (vehicleId === id) return;
    if (vehicle) turn.remove(vehicle);
    vehicle = VEHICLE_MAKERS[id](); vehicleId = id;
    const box = new THREE.Box3().setFromObject(vehicle), size = box.getSize(new THREE.Vector3());
    vRadius = Math.max(size.x, size.z) / 2;
    vehicle.position.y = id === 'heli' ? 1.5 : id === 'jet' ? 1.6 : 0;
    if (id === 'jet') { // landing gear
      for (const [x, z] of [[0, 4.5], [1.4, -1], [-1.4, -1]]) {
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3), mat('#333', 0.5, 0.6)); s.position.set(x, -0.95, z); vehicle.add(s);
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16), mat('#111', 0.9, 0)); w.rotation.z = Math.PI / 2; w.position.set(x, -1.5, z); vehicle.add(w);
      }
      vehicle.userData.flame.visible = false;
    }
    if (id === 'heli') { // stand on skids
      vehicle.position.y = 1.4;
    }
    turn.add(vehicle);
    target();
  }

  canvasDrag();
  function canvasDrag() {
    const el = renderer.domElement;
    el.addEventListener('pointerdown', e => { if (!active) return; drag = e.clientX; spin = 0; });
    addEventListener('pointermove', e => { if (!active || drag == null) return; rotY += (e.clientX - drag) * 0.01; drag = e.clientX; });
    addEventListener('pointerup', () => { if (drag != null) { drag = null; spin = 0.25; } });
  }

  let active = false, t = 0, offPx = 0;
  return {
    scene, camera, soldier: sol,
    set active(v) { active = v; }, get active() { return active; },
    setMode(m, vid) { mode = m; if (vid) showVehicle(vid); target(); },
    showVehicle,
    resize() { camera.aspect = innerWidth / innerHeight; this.offset(offPx); target(); },
    offset(px) { // keep the subject in the part of the screen not covered by the side panel
      offPx = px; const w = innerWidth, h = innerHeight;
      if (px && w >= 760) camera.setViewOffset(w, h, px / 2, 0, w, h); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    update(dt) {
      t += dt;
      rotY += spin * dt * 0.4;
      sol.holder.rotation.y = mode === 'soldier' ? Math.sin(rotY) * 0.6 + (drag != null ? 0 : 0) : sol.holder.rotation.y;
      if (mode === 'soldier' && drag != null) sol.holder.rotation.y = rotY;
      turn.rotation.y = mode === 'garage' ? rotY : turn.rotation.y;
      sol.mixer.update(dt);
      if (vehicle?.userData.rotor) { vehicle.userData.rotor.rotation.y += dt * 2; vehicle.userData.tail.rotation.x += dt * 6; }
      ring.material.color.setHSL(0.01, 0.9, 0.5 + Math.sin(t * 3) * 0.08);
      camPos.lerp(wantPos, 1 - Math.exp(-dt * 4)); camLook.lerp(wantLook, 1 - Math.exp(-dt * 4));
      camera.position.copy(camPos); camera.lookAt(camLook);
    },
  };
}
