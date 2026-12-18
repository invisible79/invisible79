// Lobby: a lit hangar with the player's soldier and a vehicle showcase.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { renderer, makeSoldier } from './engine.js';
import { ensureAsset } from './assets.js';
import { COMMANDERS, slotId } from './commanders.js';
import { makeVehicle, mat, concrete, makeCrate, makeBarrel } from './models.js';

export function createLobby({ commander = null } = {}) {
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
  let sol = makeSoldier({ commander }); sol.holder.position.y = 0.25; scene.add(sol.holder);
  let loadout = { weapon: 'pistol', helmet: 0, vest: 0 };
  function dressSol() { sol.equip(loadout.weapon, loadout.look); sol.armor(loadout.helmet, loadout.vest); }
  // swap the platform soldier for another commander (loads its licensed model first, if it has one)
  let swapSeq = 0;
  async function showCommander(id) {
    const seq = ++swapSeq;
    await ensureAsset(slotId(id));
    if (seq !== swapSeq) return null;            // a newer request superseded this one
    const rotY0 = sol.holder.rotation.y;
    scene.remove(sol.holder); disposeSoldier(sol);
    sol = makeSoldier({ commander: id }); sol.holder.position.y = 0.25; sol.holder.rotation.y = rotY0; scene.add(sol.holder); dressSol();
    return sol;
  }
  function disposeSoldier(s) { s.holder.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); }); s.mixer.stopAllAction(); }

  // vehicle turntable
  const GX = 22;
  const table = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.2, 0.3, 64), mat('#2d3431', 0.35, 0.8)); table.position.set(GX, 0.15, 0); table.receiveShadow = true; scene.add(table);
  const vSpot = new THREE.SpotLight('#fff2dc', 400, 50, 0.6, 0.6, 1.3); vSpot.position.set(GX + 4, 18, 12); vSpot.target.position.set(GX, 0, 0);
  vSpot.castShadow = true; vSpot.shadow.mapSize.set(2048, 2048); scene.add(vSpot); scene.add(vSpot.target);
  const turn = new THREE.Group(); turn.position.set(GX, 0.3, 0); scene.add(turn);
  let vehicle = null, vehicleId = null, vRadius = 5;

  let mode = 'soldier', spin = 0.35, drag = null, rotY = -0.35, zoom = 0;
  const pts = new Map(); let pinch0 = null;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  function target() {
    const narrow = innerWidth < 760;
    if (mode === 'soldier') {
      wantPos.set(0, narrow ? 1.5 : 1.35, narrow ? 7 : 5.4); wantLook.set(0, narrow ? 0.7 : 1.0, 0);
      key.target.position.set(0, 1, 0);
    } else if (mode === 'commander') {
      // zoom 0 = full body, 1 = head and shoulders
      const short = innerHeight < 520, d = (short ? 4.6 : 4.2) - zoom * 2.9, y = 1.15 + zoom * 0.78;
      wantPos.set(0, y + 0.1, d); wantLook.set(0, y - (short ? 0.12 : 0), 0);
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
    vehicle = makeVehicle(id); vehicleId = id;
    const box = new THREE.Box3().setFromObject(vehicle), size = box.getSize(new THREE.Vector3());
    vRadius = Math.max(size.x, size.z) / 2;
    vehicle.position.y = { heli: 1.4, jet: 1.55, boat: 0.4 }[id] || 0;
    if (id === 'jet') vehicle.userData.flame.visible = false;
    turn.add(vehicle);
    target();
  }

  canvasDrag();
  function canvasDrag() {
    const el = renderer.domElement;
    el.addEventListener('pointerdown', e => { if (!active) return; pts.set(e.pointerId, e.clientX + ',' + e.clientY); drag = e.clientX; spin = 0; if (mode === 'commander') rotY = sol.holder.rotation.y; });
    addEventListener('pointermove', e => {
      if (!active || drag == null) return;
      if (pts.has(e.pointerId)) pts.set(e.pointerId, e.clientX + ',' + e.clientY);
      if (pts.size === 2 && mode === 'commander') { // pinch to zoom
        const [a, b] = [...pts.values()].map(v => v.split(',').map(Number)), dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch0) setZoom(zoom + (dist - pinch0) * 0.004); pinch0 = dist; return;
      }
      rotY += (e.clientX - drag) * 0.01; drag = e.clientX;
    });
    const up = e => { pts.delete(e.pointerId); pinch0 = null; if (!pts.size && drag != null) { drag = null; spin = mode === 'commander' ? 0 : 0.25; } };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!active || mode !== 'commander') return; e.preventDefault(); setZoom(zoom - Math.sign(e.deltaY) * 0.12); }, { passive: false });
  }

  function setZoom(z) { zoom = Math.min(1, Math.max(0, z)); target(); }
  // portraits for the commander cards, rendered in a small side scene and copied to data URLs
  const thumbs = new Map(), queue = [];
  const tScene = new THREE.Scene(); tScene.environment = scene.environment; tScene.background = new THREE.Color('#2b362f');
  tScene.add(new THREE.HemisphereLight('#dfe8ff', '#3a3428', 1.6));
  const tKey = new THREE.DirectionalLight('#fff2dc', 3.6); tKey.position.set(2, 4, 5); tScene.add(tKey);
  const tRim = new THREE.DirectionalLight('#7fb6ff', 1.6); tRim.position.set(-3, 3, -4); tScene.add(tRim);
  const tCam = new THREE.PerspectiveCamera(30, 0.8, 0.1, 50); tCam.position.set(0, 1.2, 3.75); tCam.lookAt(0, 0.98, 0);
  const tCanvas = document.createElement('canvas'), TW = 200, TH = 250;
  function renderThumbs() { // called by the main loop before the lobby frame, so nothing flashes on screen
    if (!queue.length) return;
    const { id, resolve } = queue.shift(), s = makeSoldier({ commander: id });
    s.equip(loadout.weapon, loadout.look); s.holder.rotation.y = -0.35; s.mixer.update(0.6); tScene.add(s.holder);
    const pr = renderer.getPixelRatio(), size = renderer.getSize(new THREE.Vector2()), w = Math.min(TW, size.x), h = Math.min(TH, size.y);
    renderer.setScissorTest(true); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h);
    tCam.aspect = w / h; tCam.updateProjectionMatrix(); renderer.render(tScene, tCam);
    tCanvas.width = w * pr; tCanvas.height = h * pr;
    tCanvas.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - h * pr, w * pr, h * pr, 0, 0, w * pr, h * pr);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y);
    tScene.remove(s.holder); disposeSoldier(s);
    const url = tCanvas.toDataURL('image/jpeg', 0.85); thumbs.set(id, url); resolve(url);
  }
  function thumb(id) { return thumbs.has(id) ? Promise.resolve(thumbs.get(id)) : new Promise(resolve => queue.push({ id, resolve })); }

  let active = false, t = 0, offPx = 0;
  return {
    scene, camera, get soldier() { return sol; },
    showCommander, setZoom, get zoom() { return zoom; }, thumb, renderThumbs,
    setLoadout(w, h, v, look = {}) { loadout = { weapon: w, helmet: h, vest: v, look }; dressSol(); },
    rotateBy(a) { rotY = sol.holder.rotation.y + a; spin = 0; sol.holder.rotation.y = rotY; },
    set active(v) { active = v; }, get active() { return active; },
    setMode(m, vid) { if (m === 'commander' && mode !== 'commander') { rotY = sol.holder.rotation.y; spin = 0.5; zoom = 0; } mode = m; if (vid) showVehicle(vid); target(); },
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
      if (mode === 'soldier') sol.holder.rotation.y = drag != null ? rotY : Math.sin(rotY) * 0.6;
      if (mode === 'commander') sol.holder.rotation.y = rotY;
      turn.rotation.y = mode === 'garage' ? rotY : turn.rotation.y;
      sol.mixer.update(dt);
      if (vehicle?.userData.rotor) { vehicle.userData.rotor.rotation.y += dt * 2; vehicle.userData.tail.rotation.x += dt * 6; }
      ring.material.color.setHSL(0.01, 0.9, 0.5 + Math.sin(t * 3) * 0.08);
      camPos.lerp(wantPos, 1 - Math.exp(-dt * 4)); camLook.lerp(wantLook, 1 - Math.exp(-dt * 4));
      camera.position.copy(camPos); camera.lookAt(camLook);
    },
  };
}
