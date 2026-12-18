// Third-person battle: clear three enemy waves, then capture the enemy flag.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { renderer, assets, makeSoldier, sfx, tone } from './engine.js';
import * as M from './models.js';

const $ = id => document.getElementById(id);
const V = () => new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function createBattle({ stats, profile, target, home, onEnd }) {
  const R = rng(target.code.charCodeAt(0) * 999 + target.code.charCodeAt(2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 3000);
  scene.fog = new THREE.Fog('#a9bccb', 70, 300);
  renderer.toneMappingExposure = 0.6;

  // ---------- sky & light ----------
  const sky = new Sky(); sky.scale.setScalar(2500);
  const sun = V().setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(150));
  Object.assign(sky.material.uniforms.turbidity, { value: 6 });
  sky.material.uniforms.rayleigh.value = 1.4; sky.material.uniforms.mieCoefficient.value = 0.004; sky.material.uniforms.mieDirectionalG.value = 0.8;
  sky.material.uniforms.sunPosition.value.copy(sun);
  scene.add(sky);
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(100); sky2.material.uniforms.sunPosition.value.copy(sun); envScene.add(sky2);
  scene.environment = pm.fromScene(envScene).texture;
  scene.add(new THREE.HemisphereLight('#dbe8f5', '#5b5036', 1.1));
  const dl = new THREE.DirectionalLight('#fff1dc', 4.2);
  dl.castShadow = true; dl.shadow.mapSize.set(2048, 2048);
  Object.assign(dl.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 });
  dl.shadow.bias = -0.0005; dl.shadow.normalBias = 0.03;
  scene.add(dl); scene.add(dl.target);

  // ---------- ground ----------
  const grass = assets.grass.clone(); grass.repeat.set(90, 90); grass.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95, color: '#c9c7a8' }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const roadM = new THREE.MeshStandardMaterial({ color: '#5b564b', roughness: 0.95 });
  for (const [w, d, x, z] of [[9, 200, 0, 0], [140, 8, 0, 5], [100, 7, 0, -50]]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadM); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.02, z); r.receiveShadow = true; scene.add(r);
  }
  for (let i = 0; i < 26; i++) { // distant hills
    const a = i / 26 * Math.PI * 2, d = 230 + R() * 60, h = 30 + R() * 50;
    const m = new THREE.Mesh(new THREE.ConeGeometry(40 + R() * 40, h, 7), M.mat('#6f7a69', 1, 0));
    m.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d); scene.add(m);
  }

  // ---------- props & colliders ----------
  const boxes = [];
  function place(obj, x, z, ry = 0, collide = true) {
    obj.position.set(x, obj.position.y, z); obj.rotation.y = ry; scene.add(obj); obj.updateMatrixWorld(true);
    if (collide) boxes.push(new THREE.Box3().setFromObject(obj));
    return obj;
  }
  // enemy base (north)
  const flag = place(M.makeFlag(target.c, target.code), 0, -62, 0, false);
  boxes.push(new THREE.Box3(V().set(-0.15, 0, -62.15), V().set(0.15, 9, -61.85)));
  for (const x of [-16, -8, 8, 16]) place(M.makeSandbags(5), x, -42);
  for (const z of [-50, -60, -70]) { place(M.makeSandbags(5), -26, z, Math.PI / 2); place(M.makeSandbags(5), 26, z, Math.PI / 2); }
  place(M.makeTower(), -22, -45); place(M.makeTower(), 22, -45);
  place(M.makeBuilding(12, 8, 9), -17, -72); place(M.makeBuilding(13, 7, 10), 18, -73); place(M.makeBuilding(18, 6, 8), 0, -86);
  const eTank = M.makeTank('#6a5a3a'); place(eTank, -9, -54, 0.5);
  for (const [x, z, s] of [[6, -52, 1.2], [7.3, -52.2, 1], [6.5, -50.9, 0.9], [-4, -66, 1.2], [12, -62, 1.2]]) place(M.makeCrate(s), x, z, R());
  for (const [x, z] of [[10, -56], [10.9, -56.6], [-13, -63], [-12.2, -62.4]]) place(M.makeBarrel(), x, z);
  // town (middle)
  for (const [x, z, w, h, d] of [[-26, 10, 14, 12, 10], [26, 15, 12, 16, 12], [-28, -16, 10, 9, 10], [27, -19, 10, 8, 14], [-13, 31, 8, 6, 8], [15, 36, 8, 7, 8], [-40, 40, 10, 10, 10], [42, -2, 9, 11, 9]])
    place(M.makeBuilding(w, h, d), x, z, 0);
  for (const [x, z, r] of [[-6, 0, 0], [8, -11, 0.3], [0, 19, 0], [-10, -26, -0.2], [10, -31, 0.1], [-4, 45, 0], [6, 52, 0]]) place(M.makeSandbags(4.5), x, z, r);
  for (const [x, z] of [[-14, 3], [13, 20], [-3, -15], [17, -36], [-18, -38]]) { place(M.makeCrate(1.3), x, z, R()); place(M.makeCrate(1), x + 1.3, z + 0.2, R()); }
  for (const [x, z] of [[4, 8], [-9, 24], [11, -22]]) place(M.makeBarrel('#3f4b33'), x, z);
  // home base (south)
  for (const x of [-12, 12]) place(M.makeSandbags(6), x, 62);
  const parked = M.makeTruck(); place(parked, 24, 80, -0.4);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.12, 40), M.mat('#6b6d68', 0.85, 0.1)); pad.position.set(0, 0.06, 86); pad.receiveShadow = true; scene.add(pad);
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.12, 6, 48), M.mat('#e0b520', 0.6, 0)); padRing.rotation.x = Math.PI / 2; padRing.position.set(0, 0.13, 86); scene.add(padRing);
  // trees and rocks on the flanks
  for (let i = 0; i < 70; i++) {
    const side = R() < 0.5 ? -1 : 1, x = side * (48 + R() * 60), z = -110 + R() * 220, s = 0.8 + R() * 0.7;
    const t = place(M.makeTree(s), x, z, R() * 6, false);
    boxes.push(new THREE.Box3(V().set(x - 0.3, 0, z - 0.3), V().set(x + 0.3, 3, z + 0.3)));
  }
  for (let i = 0; i < 25; i++) place(M.makeRock(0.6 + R() * 1.4), (R() - 0.5) * 110, (R() - 0.5) * 190, R() * 6);
  const solid = boxes.filter(b => b.max.y > 0.6);

  // ---------- player ----------
  const me = makeSoldier(); scene.add(me.holder); me.equip(stats.weapon.id); me.armor(profile.armor.helmet, profile.armor.vest);
  const pl = { pos: V().set(0, 0, 72), yaw: 0, pitch: -0.05, hp: stats.maxHp, mag: stats.weapon.mag, cd: 0, reload: 0, hurtT: 99, moving: false, dead: false };
  const W = stats.weapon;

  // ---------- input ----------
  const keys = {}, touch = { x: 0, y: 0 };
  let ride = null, rocketReq = false, tUp = false, tDown = false;
  let firing = false, aiming = false, locked = false, dragLook = false, lastX = null, lastY = null, paused = false, ended = false;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const onKey = e => {
    const k = e.key.toLowerCase(); keys[k] = e.type === 'keydown';
    if (e.type !== 'keydown') return;
    if (k === 'r' && !ride) startReload();
    if ('1234'.includes(k) && k.length === 1) callSupport(+k - 1);
    if (k === 'e' && !e.repeat) useVehicle();
    if (k === 'q') rocketReq = true;
    if (k === 'f' || (k === ' ' && ride?.id !== 'heli')) firing = true;
    if (k === 'escape' && !locked) api.onPause?.();
    if (/^arrow| /.test(k)) e.preventDefault();
  };
  const onKeyUp = e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === 'f' || (k === ' ' && ride?.id !== 'heli')) firing = false; };
  addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp);
  const cv = renderer.domElement;
  const onDown = e => {
    if (paused || ended || e.pointerType === 'touch') return;
    if (!locked && !dragLook) {
      try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { dragLook = true; }); } catch (err) { dragLook = true; }
    }
    if (e.button === 2) aiming = true; else firing = true;
    lastX = e.clientX; lastY = e.clientY;
  };
  const onUp = e => { if (e.pointerType === 'touch') return; if (e.button === 2) aiming = false; else firing = false; lastX = null; };
  const onMove = e => {
    if (paused || e.pointerType === 'touch') return;
    let dx = 0, dy = 0;
    if (locked) { dx = e.movementX; dy = e.movementY; }
    else if (dragLook && lastX != null) { dx = e.clientX - lastX; dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; }
    const s = aiming ? 0.0012 : 0.0024;
    pl.yaw -= dx * s; pl.pitch = clamp(pl.pitch - dy * s, -0.8, 0.55);
  };
  const onLock = () => { locked = document.pointerLockElement === cv; $('hHint').hidden = locked || coarse; if (!locked && !paused && !ended && !dragLook) api.onPause?.(); };
  const onLockErr = () => { dragLook = true; $('hHint').textContent = 'Drag to aim · hold mouse or Space to fire'; };
  const noMenu = e => e.preventDefault();
  cv.addEventListener('pointerdown', onDown); addEventListener('pointerup', onUp); addEventListener('pointermove', onMove);
  document.addEventListener('pointerlockchange', onLock); document.addEventListener('pointerlockerror', onLockErr);
  cv.addEventListener('contextmenu', noMenu);
  $('hHint').hidden = coarse; $('hHint').textContent = 'Click to aim with the mouse · WASD move · Shift sprint · R reload · E drive a vehicle · 1–4 call-ins';
  const hintT = setTimeout(() => { $('hHint').hidden = true; }, 9000);

  // touch controls
  const tUI = $('touch'); tUI.hidden = !coarse;
  let joyId = null, joyO = null, lookId = null, lookP = null;
  const tStart = e => {
    for (const t of e.changedTouches) {
      const el = t.target.closest?.('[data-t]');
      if (el) { const a = el.dataset.t; if (a === 'fire') firing = true; if (a === 'aim') aiming = !aiming; if (a === 'reload') startReload(); if (a === 'use') useVehicle(); if (a === 'up') tUp = true; if (a === 'down') tDown = true; if (a === 'rocket') rocketReq = true; continue; }
      if (t.clientX < innerWidth * 0.42 && joyId == null) { joyId = t.identifier; joyO = { x: t.clientX, y: t.clientY }; $('joy').style.cssText = `display:block;left:${t.clientX - 60}px;top:${t.clientY - 60}px`; }
      else if (lookId == null) { lookId = t.identifier; lookP = { x: t.clientX, y: t.clientY }; }
    }
    e.preventDefault();
  };
  const tMove = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) { touch.x = clamp((t.clientX - joyO.x) / 50, -1, 1); touch.y = clamp((t.clientY - joyO.y) / 50, -1, 1); $('knob').style.transform = `translate(${touch.x * 36}px,${touch.y * 36}px)`; }
      if (t.identifier === lookId) { const s = aiming ? 0.0028 : 0.0055; pl.yaw -= (t.clientX - lookP.x) * s; pl.pitch = clamp(pl.pitch - (t.clientY - lookP.y) * s, -0.8, 0.55); lookP = { x: t.clientX, y: t.clientY }; }
    }
    e.preventDefault();
  };
  const tEnd = e => {
    for (const t of e.changedTouches) {
      const el = t.target.closest?.('[data-t]'); if (el && el.dataset.t === 'fire') firing = false; if (el && el.dataset.t === 'up') tUp = false; if (el && el.dataset.t === 'down') tDown = false;
      if (t.identifier === joyId) { joyId = null; touch.x = touch.y = 0; $('joy').style.display = 'none'; $('knob').style.transform = ''; }
      if (t.identifier === lookId) lookId = null;
    }
  };
  if (coarse) { tUI.addEventListener('touchstart', tStart, { passive: false }); tUI.addEventListener('touchmove', tMove, { passive: false }); tUI.addEventListener('touchend', tEnd); tUI.addEventListener('touchcancel', tEnd); }

  // ---------- effects ----------
  const fx = [];
  const tracerM = new THREE.LineBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.9 });
  const tracerE = new THREE.LineBasicMaterial({ color: '#ff8a6b', transparent: true, opacity: 0.9 });
  function tracer(a, b, enemy) {
    const g = new THREE.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
    const l = new THREE.Line(g, enemy ? tracerE : tracerM); scene.add(l);
    fx.push({ t: 0.06, o: l, end() { scene.remove(l); g.dispose(); } });
  }
  const flashL = new THREE.PointLight('#ffcc77', 0, 8, 2); scene.add(flashL);
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  function puff(p, col = '#bfb6a3', size = 0.25, life = 0.4) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, depthWrite: false }));
    m.position.copy(p); m.scale.setScalar(size); scene.add(m);
    fx.push({ t: life, max: life, o: m, step(dt, k) { m.scale.multiplyScalar(1 + dt * 3); m.material.opacity = 0.7 * k; m.position.y += dt * 0.5; }, end() { scene.remove(m); m.material.dispose(); } });
  }
  let shake = 0;
  function explode(p, radius, dmg, src) {
    const fire = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 1, depthWrite: false }));
    fire.position.copy(p).setY(Math.max(p.y, 0.5)); fire.scale.setScalar(0.5); scene.add(fire);
    const L = new THREE.PointLight('#ff9a3c', 60, radius * 6, 2); L.position.copy(fire.position); scene.add(L);
    fx.push({ t: 0.6, max: 0.6, o: fire, step(dt, k) { fire.scale.setScalar(radius * (1.2 - k)); fire.material.opacity = k; fire.material.color.setHSL(0.08 * k, 1, 0.5 + k * 0.2); L.intensity = 60 * k; }, end() { scene.remove(fire); scene.remove(L); fire.material.dispose(); } });
    for (let i = 0; i < 6; i++) puff(V().copy(p).add(V().set((Math.random() - 0.5) * radius, 0.5 + Math.random() * 2, (Math.random() - 0.5) * radius)), '#4a4640', radius * 0.35, 1.6);
    const d = p.distanceTo(pl.pos); shake = Math.max(shake, clamp(1 - d / 60, 0, 1) * 0.8);
    sfx('boom', clamp(1.2 - d / 120, 0.2, 1));
    for (const e of enemies) if (!e.dead) { const dd = e.o.position.distanceTo(p); if (dd < radius) hurtEnemy(e, dmg * (1 - dd / radius * 0.6), false, src); }
  }
  // floating damage numbers & kill feed (DOM)
  const fxLayer = $('fxLayer'), nums = [];
  function dmgNum(p, n, head) {
    const el = document.createElement('div'); el.className = 'num' + (head ? ' head' : ''); el.textContent = Math.round(n);
    fxLayer.appendChild(el); nums.push({ el, p: p.clone(), t: 0.8 });
  }
  function feed(text) {
    const el = document.createElement('div'); el.textContent = text; $('hFeed').prepend(el);
    setTimeout(() => el.remove(), 3500);
  }

  // ---------- enemies ----------
  const enemies = [];
  const diff = target.diff, hpMul = 1 + 0.25 * (diff - 1) + 0.03 * (profile.level - 1);
  const waves = [3 + diff, 5 + diff, 6 + diff * 2];
  let wave = -1, waveT = 2.5, kills = 0, heads = 0, phase = 'fight', capT = 0, time = 0;
  const barBg = new THREE.SpriteMaterial({ color: '#000000', opacity: 0.55, transparent: true, depthTest: false });
  function spawnEnemy(x, z) {
    const s = makeSoldier({ tint: '#d9a48c' });
    s.equip(diff >= 3 && Math.random() < 0.3 ? 'lmg' : 'ar'); s.armor(Math.min(5, diff + (Math.random() < 0.5 ? 1 : 0)), diff);
    s.holder.position.set(x, 0, z); scene.add(s.holder);
    const bg = new THREE.Sprite(barBg); bg.scale.set(0.9, 0.09, 1); bg.position.y = 2.15; bg.renderOrder = 9;
    const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ff4a3d', depthTest: false })); fill.center.set(0, 0.5); fill.scale.set(0.86, 0.06, 1); fill.position.set(-0.43, 2.15, 0); fill.renderOrder = 10;
    s.holder.add(bg, fill);
    const e = { s, o: s.holder, hp: 100 * hpMul, max: 100 * hpMul, dead: false, deadT: 0, cd: 1 + Math.random() * 2, burst: 0, los: false, losT: 0, alert: false, goal: V().set(x, 0, z), fill, bg, yaw: 0 };
    enemies.push(e);
  }
  function startWave() {
    wave++; const n = waves[wave];
    $('hWave').textContent = `Wave ${wave + 1} of ${waves.length}`;
    banner(wave === 0 ? `Attack on ${target.name}` : `Wave ${wave + 1} incoming`);
    for (let i = 0; i < n; i++) {
      const flank = wave > 0 && i % 3 === 2;
      const x = flank ? (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 8) : -22 + Math.random() * 44;
      const z = flank ? -10 + Math.random() * 30 : -48 - Math.random() * 30;
      setTimeout(() => !ended && spawnEnemy(x, z), i * 350);
    }
  }
  function hurtEnemy(e, n, head, src = 'you') {
    if (e.dead) return;
    e.hp -= n; e.alert = true; dmgNum(V().copy(e.o.position).setY(head ? 2 : 1.4), n, head);
    if (e.hp <= 0) {
      e.dead = true; e.deadT = 0; kills++; if (head) heads++;
      e.s.play('Idle', 0.1); e.bg.visible = e.fill.visible = false;
      feed(`${src === 'you' ? profile.name : src} ✕ enemy soldier${head ? ' · headshot' : ''}`);
      tone(head ? 880 : 660, 0.12, 0.15, 'triangle');
    }
    e.fill.scale.x = 0.86 * Math.max(0, e.hp / e.max);
  }
  function blocked(a, b, skip = 0) {
    const dir = V().subVectors(b, a), len = dir.length(); dir.divideScalar(len);
    const ray = new THREE.Ray(a, dir), hit = V();
    for (const bx of boxes) if (ray.intersectBox(bx, hit) && a.distanceTo(hit) < len - skip) return true;
    return false;
  }
  function hurtPlayer(n) {
    if (pl.dead) return;
    if (ride) { ride.hp -= n * 0.7; ride.hurtT = 0; $('hDmg').style.opacity = 0.2; if (ride.hp <= 0) destroyRide(); return; }
    pl.hp -= n * (1 - stats.armor); pl.hurtT = 0;
    $('hDmg').style.opacity = clamp(0.25 + n / 40, 0, 0.8);
    if (pl.hp <= 0) { pl.hp = 0; pl.dead = true; finish(false); }
  }

  // ---------- shooting ----------
  const tmp = V(), tmp2 = V(), aimDir = V();
  function shoot() {
    pl.mag--; pl.cd = 1 / W.rate;
    sfx(W.id, 0.9);
    const camDir = camera.getWorldDirection(V());
    const origin = V().copy(camera.position).addScaledVector(camDir, camDist + 0.3);
    me.muzzleWorld(tmp);
    flashL.position.copy(tmp); flashL.intensity = 14;
    const pellets = W.pellets || 1;
    const spread = W.spread * (aiming ? 0.35 : 1) * (pl.moving ? 1.6 : 1);
    let any = false;
    for (let p = 0; p < pellets; p++) {
      aimDir.copy(camDir).add(V().set((Math.random() - 0.5) * 2 * spread, (Math.random() - 0.5) * 2 * spread, (Math.random() - 0.5) * 2 * spread)).normalize();
      const ray = new THREE.Ray(origin, aimDir);
      let best = W.range * 1.6, hitE = null, head = false; const hp = V();
      for (const bx of boxes) if (ray.intersectBox(bx, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; hp.copy(tmp2); } }
      for (const e of enemies) {
        if (e.dead) continue; const c = e.o.position;
        const body = new THREE.Box3(V().set(c.x - 0.32, 0, c.z - 0.32), V().set(c.x + 0.32, 1.55, c.z + 0.32));
        const hd = new THREE.Box3(V().set(c.x - 0.16, 1.55, c.z - 0.16), V().set(c.x + 0.16, 1.88, c.z + 0.16));
        for (const [bx, isHead] of [[hd, true], [body, false]]) if (ray.intersectBox(bx, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; hitE = e; head = isHead; hp.copy(tmp2); } }
      }
      if (best >= W.range * 1.6) hp.copy(origin).addScaledVector(aimDir, W.range * 1.6);
      if (p < 3) tracer(tmp, hp);
      if (hitE) {
        const fall = best > W.range ? 0.5 : 1;
        hurtEnemy(hitE, stats.dmg * (head ? 2 : 1) * fall, head); any = true;
        puff(hp, '#7a1f1a', 0.08, 0.25);
      } else if (best < W.range * 1.6) puff(hp, '#b7ae98', 0.12, 0.35);
    }
    if (any) { const h = $('hHit'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); sfx('hit'); }
    if (pl.mag <= 0) startReload();
  }
  function startReload() {
    if (pl.reload > 0 || pl.mag === W.mag) return;
    pl.reload = stats.reload; sfx('reload');
  }

  // ---------- support vehicles ----------
  const owned = ['truck', 'tank', 'heli', 'jet'].filter(id => profile.vehicles[id] !== undefined);
  const SUP = { truck: 30, tank: 55, heli: 50, jet: 70 };
  const supCd = {}; owned.forEach(id => (supCd[id] = 0));
  const units = [];
  const lvlMul = id => 1 + 0.2 * (profile.vehicles[id] || 0);
  function nearestEnemy(p, max = 1e9) { let b = null, bd = max; for (const e of enemies) if (!e.dead) { const d = e.o.position.distanceTo(p); if (d < bd) { bd = d; b = e; } } return b; }
  function enemyCentre() { const live = enemies.filter(e => !e.dead); if (!live.length) return V().set(0, 0, -55); const c = V(); live.forEach(e => c.add(e.o.position)); return c.divideScalar(live.length); }
  function callSupport(i) {
    const id = owned[i]; if (!id || supCd[id] > 0 || paused || ended) return;
    supCd[id] = SUP[id] * stats.cd; tone(520, 0.2, 0.2, 'square');
    const fwd = V().set(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw));
    if (id === 'truck') {
      const t = M.makeTruck(); const start = V().copy(pl.pos).addScaledVector(fwd, -40); t.position.copy(start); scene.add(t);
      const stop = V().copy(pl.pos).addScaledVector(fwd, -6); let st = 'in', wait = 0; feed('Supply truck en route');
      units.push(dt => {
        if (st === 'in') { const d = V().subVectors(stop, t.position); t.lookAt(stop); if (d.length() < 0.5) { st = 'wait'; pl.hp = Math.min(stats.maxHp, pl.hp + 60 * lvlMul(id)); pl.mag = W.mag; feed('Resupplied: health and ammo'); tone(990, 0.2); } else t.position.addScaledVector(d.normalize(), Math.min(14 * dt, d.length())); }
        else if (st === 'wait') { if ((wait += dt) > 2) st = 'out'; }
        else { t.position.addScaledVector(V().subVectors(start, t.position).normalize(), 16 * dt); t.lookAt(start); if (t.position.distanceTo(start) < 1) { scene.remove(t); return false; } }
        return true;
      });
    }
    if (id === 'tank') {
      const t = M.makeTank(); t.position.copy(pl.pos).addScaledVector(fwd, -10).add(V().set(5, 0, 0)); scene.add(t);
      let life = 20, cd = 1.5; feed('Battle tank deployed');
      units.push(dt => {
        life -= dt; cd -= dt; const e = nearestEnemy(t.position, 90);
        if (e) {
          const to = V().subVectors(e.o.position, t.position); const d = to.length();
          const want = Math.atan2(to.x, to.z); t.rotation.y += (want - t.rotation.y) * Math.min(1, dt * 1.5);
          if (d > 28) { const step = V().set(Math.sin(t.rotation.y), 0, Math.cos(t.rotation.y)).multiplyScalar(6 * dt); const np = V().copy(t.position).add(step); if (!solid.some(b => b.distanceToPoint(np) < 3)) t.position.copy(np); }
          t.userData.turret.rotation.y = 0;
          if (cd <= 0 && !blocked(V().copy(t.position).setY(2), V().copy(e.o.position).setY(1.2), 1)) {
            cd = 1.8; const mz = t.userData.muzzle.getWorldPosition(V()); tracer(mz, e.o.position, false); sfx('cannon', 0.8); puff(mz, '#c8c0b0', 0.6, 0.5);
            explode(V().copy(e.o.position).setY(0.6), 4.5, 95 * lvlMul(id), 'Tank');
          }
        }
        if (life <= 0) { scene.remove(t); return false; }
        return true;
      });
    }
    if (id === 'heli') {
      const h = M.makeHeli(); h.position.set(pl.pos.x, 30, pl.pos.z + 60); scene.add(h);
      let life = 16, ang = 0, cd = 0, rk = 2; feed('Gunship on station');
      units.push(dt => {
        life -= dt; h.userData.rotor.rotation.y += dt * 25; h.userData.tail.rotation.x += dt * 40;
        const c = enemyCentre(); ang += dt * 0.5;
        const want = life > 0 ? V().set(c.x + Math.cos(ang) * 20, 17, c.z + Math.sin(ang) * 20) : V().set(h.position.x, 40, h.position.z + 200);
        const d = V().subVectors(want, h.position); h.position.addScaledVector(d, Math.min(1, dt * 0.8));
        const look = life > 0 ? c : want; h.rotation.y = Math.atan2(look.x - h.position.x, look.z - h.position.z); h.rotation.x = 0.15;
        cd -= dt; rk -= dt;
        const e = nearestEnemy(h.position, 60);
        if (e && life > 0) {
          if (cd <= 0) { cd = 0.12; const from = V().copy(h.position).add(V().set(0, -1, 0)); const to = V().copy(e.o.position).setY(1.1); tracer(from, to, false); hurtEnemy(e, 14 * stats.air * lvlMul(id), false, 'Gunship'); sfx('smg', 0.3); }
          if (rk <= 0) { rk = 2.5; explode(V().copy(e.o.position).setY(0.4), 3.5, 70 * stats.air * lvlMul(id), 'Gunship'); }
        }
        if (life < -6) { scene.remove(h); return false; }
        return true;
      });
    }
    if (id === 'jet') {
      const j = M.makeJet(); const c = enemyCentre(); const x = c.x;
      j.position.set(x, 38, 160); j.rotation.y = Math.PI; scene.add(j);
      let dropped = 0; feed('Air strike inbound');
      tone(200, 1.2, 0.15, 'sawtooth');
      units.push(dt => {
        j.position.z -= 95 * dt; j.userData.flame.scale.setScalar(0.8 + Math.random() * 0.4);
        if (j.position.z < c.z + 25 && dropped < 8) {
          dropped++;
          const bomb = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.9, 4, 8), M.mat('#33362f', 0.5, 0.6));
          bomb.position.copy(j.position).add(V().set((Math.random() - 0.5) * 6, -1, 0)); bomb.rotation.x = Math.PI / 2; scene.add(bomb);
          const vel = V().set(0, 0, -60);
          units.push(dt2 => { vel.y -= 30 * dt2; bomb.position.addScaledVector(vel, dt2); if (bomb.position.y <= 0.3) { scene.remove(bomb); explode(V().copy(bomb.position).setY(0.4), 7, 170 * stats.air * lvlMul(id), 'Striker'); return false; } return true; });
        }
        if (j.position.z < -260) { scene.remove(j); return false; }
        return true;
      });
    }
  }
  $('hSup').innerHTML = ['truck', 'tank', 'heli', 'jet'].map((id, i) => {
    const has = owned.includes(id);
    return `<button class="sup" data-s="${id}" ${has ? '' : 'disabled'} aria-label="${{ truck: 'Supply truck', tank: 'Tank', heli: 'Gunship', jet: 'Air strike' }[id]}"><b>${i + 1}</b><span>${{ truck: 'Supply', tank: 'Tank', heli: 'Gunship', jet: 'Air strike' }[id]}</span><i></i></button>`;
  }).join('');
  const supBtns = [...document.querySelectorAll('#hSup .sup')];
  supBtns.forEach(b => { const go = e => { e.preventDefault(); e.stopPropagation(); callSupport(owned.indexOf(b.dataset.s)); }; b.addEventListener('pointerdown', go); b.addEventListener('touchstart', go, { passive: false }); });

  // ---------- drivable vehicles ----------
  const RIDE = {
    truck: { name: 'Supply truck', hp: 260, r: 2.0, max: 20, acc: 10, turn: 1.5, cam: 9, pivot: 3.4 },
    tank: { name: 'M-90 Battle tank', hp: 650, r: 2.6, max: 9.5, acc: 6, turn: 0.9, cam: 11, pivot: 4.4, gun: true },
    heli: { name: 'AH-8 Gunship', hp: 380, r: 3.4, max: 24, cam: 15, pivot: 4.8, air: true },
  };
  const rides = [];
  for (const [id, x, z] of [['truck', 21, 68], ['tank', -21, 68], ['heli', 0, 86]]) {
    if (profile.vehicles[id] === undefined) continue;
    const obj = M.VEHICLE_MAKERS[id](); obj.rotation.order = 'YXZ';
    obj.position.set(x, id === 'heli' ? 1.4 : 0, z); obj.rotation.y = Math.PI; scene.add(obj);
    const mul = 1 + 0.2 * (profile.vehicles[id] || 0), d = RIDE[id];
    rides.push({ id, obj, def: d, hp: d.hp * mul, max: d.hp * mul, mul, heading: Math.PI, speed: 0, vel: V(), cd: 0, gcd: 0, rockets: 8, rkT: 0, hurtT: 9 });
  }
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function nearRide() {
    let best = null, bd = 3.5;
    for (const r of rides) { const d = Math.hypot(r.obj.position.x - pl.pos.x, r.obj.position.z - pl.pos.z) - r.def.r; if (d < bd) { bd = d; best = r; } }
    return best;
  }
  function freeSpot(p) { return !solid.some(b => b.distanceToPoint(V().copy(p).setY(0.5)) < 0.5); }
  function useVehicle() {
    if (pl.dead || ended || paused) return;
    if (ride) {
      const o = ride.obj;
      if (ride.def.air && o.position.y > 3) { feed('Land the helicopter to get out'); return; }
      const side = V().set(-Math.cos(ride.heading), 0, Math.sin(ride.heading));
      let spot = V().copy(o.position).setY(0).addScaledVector(side, ride.def.r + 1.2);
      if (!freeSpot(spot)) spot = V().copy(o.position).setY(0).addScaledVector(side, -(ride.def.r + 1.2));
      pl.pos.copy(spot); ride.speed = 0; ride.vel.set(0, 0, 0);
      if (ride.def.air) o.position.y = 1.4;
      ride = null; me.holder.visible = true; tone(440, 0.1, 0.15);
    } else {
      const r = nearRide(); if (!r) return;
      ride = r; me.holder.visible = false; aiming = false; firing = false; pl.reload = 0;
      pl.yaw = r.heading + Math.PI; pl.pitch = -0.12; tone(660, 0.1, 0.15); feed(`Driving ${r.def.name}`);
    }
  }
  function destroyRide() {
    const r = ride, p = V().copy(r.obj.position);
    explode(p, 6, 0, r.def.name); scene.remove(r.obj); rides.splice(rides.indexOf(r), 1);
    ride = null; me.holder.visible = true; pl.pos.copy(p).setY(0);
    feed(`${r.def.name} destroyed`); banner('Vehicle destroyed!');
    hurtPlayer(35);
  }
  // what the crosshair points at
  function aimPoint(max, spread = 0) {
    const dir = camera.getWorldDirection(V());
    if (spread) dir.add(V().set((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)).normalize();
    const origin = V().copy(camera.position).addScaledVector(dir, camDist + (ride ? ride.def.r : 0.3));
    const ray = new THREE.Ray(origin, dir), hp = V();
    let best = max, enemy = null, head = false;
    for (const bx of boxes) if (ray.intersectBox(bx, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; hp.copy(tmp2); } }
    for (const e of enemies) {
      if (e.dead) continue; const c = e.o.position;
      const body = new THREE.Box3(V().set(c.x - 0.4, 0, c.z - 0.4), V().set(c.x + 0.4, 1.9, c.z + 0.4));
      if (ray.intersectBox(body, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; enemy = e; head = tmp2.y > 1.55; hp.copy(tmp2); } }
    }
    if (ray.intersectPlane(new THREE.Plane(V().set(0, 1, 0), 0), tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; enemy = null; hp.copy(tmp2); } }
    if (best >= max) hp.copy(origin).addScaledVector(dir, max);
    return { point: hp, enemy, head, dist: best };
  }
  function updateRide(dt) {
    const r = ride, o = r.obj, d = r.def;
    const thr = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) - touch.y;
    const steer = (keys.a ? 1 : 0) - (keys.d ? 1 : 0) - touch.x;
    const fwd = V().set(Math.sin(r.heading), 0, Math.cos(r.heading));
    if (!d.air) {
      r.speed += thr * d.acc * dt;
      if (Math.abs(thr) < 0.1) r.speed *= Math.pow(0.35, dt);
      r.speed = clamp(r.speed, -d.max * 0.45, d.max);
      const grip = r.id === 'tank' ? 1 : clamp(Math.abs(r.speed) / 5, 0, 1);
      r.heading += steer * d.turn * grip * (r.speed < -0.2 ? -1 : 1) * dt;
      fwd.set(Math.sin(r.heading), 0, Math.cos(r.heading));
      const np = V().copy(o.position).addScaledVector(fwd, r.speed * dt);
      let hit = false;
      for (const b of solid) { const cx = clamp(np.x, b.min.x, b.max.x), cz = clamp(np.z, b.min.z, b.max.z); if (Math.hypot(np.x - cx, np.z - cz) < d.r) { hit = true; break; } }
      for (const q of rides) if (q !== r && q.obj.position.y < 3 && Math.hypot(np.x - q.obj.position.x, np.z - q.obj.position.z) < d.r + q.def.r - 0.4) hit = true;
      if (hit) { if (Math.abs(r.speed) > 7) { shake = Math.max(shake, 0.35); sfx('cannon', 0.3); r.hp -= Math.abs(r.speed) * 1.5; } r.speed *= -0.25; }
      else o.position.copy(np);
      o.position.x = clamp(o.position.x, -62, 62); o.position.z = clamp(o.position.z, -98, 98);
      o.rotation.y = r.heading; o.rotation.x = -clamp(r.speed * 0.004, -0.04, 0.04);
      if (Math.abs(r.speed) > 3) for (const e of enemies) if (!e.dead && Math.hypot(e.o.position.x - o.position.x, e.o.position.z - o.position.z) < d.r + 0.4) hurtEnemy(e, 9999, false, d.name);
      if (d.gun) o.userData.turret.rotation.y = angDiff(pl.yaw + Math.PI, r.heading);
      pl.moving = Math.abs(r.speed) > 1;
    } else {
      r.heading += angDiff(pl.yaw + Math.PI, r.heading) * Math.min(1, dt * 2.5);
      const up = ((keys[' '] || tUp) ? 1 : 0) - ((keys.c || keys.control || tDown) ? 1 : 0);
      const kx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + touch.x, kz = (keys.s ? 1 : 0) - (keys.w ? 1 : 0) + touch.y;
      const grounded = o.position.y < 2;
      const want = V().set(kx, 0, kz); if (want.length() > 1) want.normalize();
      want.applyAxisAngle(V().set(0, 1, 0), pl.yaw).multiplyScalar(grounded ? 2 : d.max);
      r.vel.lerp(want, Math.min(1, dt * 1.4));
      o.position.addScaledVector(r.vel, dt);
      o.position.y = clamp(o.position.y + up * 9 * dt, 1.4, 55);
      for (const b of solid) { // keep clear of buildings
        if (o.position.y - 1.3 > b.max.y) continue;
        const cx = clamp(o.position.x, b.min.x, b.max.x), cz = clamp(o.position.z, b.min.z, b.max.z), dx = o.position.x - cx, dz = o.position.z - cz, dd = Math.hypot(dx, dz);
        if (dd < d.r) { if (dd > 1e-3) { o.position.x = cx + dx / dd * d.r; o.position.z = cz + dz / dd * d.r; } r.vel.multiplyScalar(0.3); }
      }
      o.position.x = clamp(o.position.x, -90, 90); o.position.z = clamp(o.position.z, -120, 120);
      const fs = r.vel.dot(fwd), ss = r.vel.dot(V().set(-Math.cos(r.heading), 0, Math.sin(r.heading)));
      o.rotation.set(clamp(fs / d.max * 0.28, -0.3, 0.3), r.heading, clamp(ss / d.max * 0.3, -0.3, 0.3));
      o.userData.rotor.rotation.y += dt * 26; o.userData.tail.rotation.x += dt * 40;
      pl.moving = r.vel.length() > 2;
      r.rkT += dt; if (r.rkT > 6 && r.rockets < 8) { r.rkT = 0; r.rockets++; }
    }
    // weapons
    r.cd -= dt; r.gcd -= dt; r.hurtT += dt;
    if (d.gun && firing && r.cd <= 0) {
      r.cd = 2.2; const mz = o.userData.muzzle.getWorldPosition(V()), a = aimPoint(240);
      tracer(mz, a.point); puff(mz, '#d9d2c0', 0.8, 0.6); sfx('cannon', 0.9); shake = Math.max(shake, 0.25);
      explode(V().copy(a.point).setY(Math.max(0.5, a.point.y)), 5, 160 * r.mul, d.name);
    }
    if (d.air && firing && r.gcd <= 0 && o.position.y > 1.8) {
      r.gcd = 0.09; const from = V().copy(o.position).addScaledVector(fwd, 2.4).add(V().set(0, -1, 0)), a = aimPoint(180, 0.02);
      tracer(from, a.point); sfx('smg', 0.35);
      if (a.enemy) hurtEnemy(a.enemy, 18 * stats.air * r.mul, a.head, d.name); else puff(a.point, '#b7ae98', 0.2, 0.3);
    }
    if (d.air && rocketReq && r.cd <= 0 && r.rockets > 0 && o.position.y > 1.8) {
      r.cd = 0.5; r.rockets--; const a = aimPoint(220), side = r.rockets % 2 ? 1 : -1;
      const from = V().copy(o.position).add(V().set(-Math.cos(r.heading) * 2.2 * side, -0.5, Math.sin(r.heading) * 2.2 * side));
      const rk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 8), M.mat('#dddddd', 0.4, 0.4)); rk.position.copy(from); scene.add(rk);
      const dirR = V().subVectors(a.point, from).normalize(), dist = from.distanceTo(a.point); let gone = 0;
      rk.quaternion.setFromUnitVectors(V().set(0, 1, 0), dirR); sfx('reload', 0.6);
      units.push(dt2 => { const st = 110 * dt2; gone += st; rk.position.addScaledVector(dirR, st); if (Math.random() < 0.6) puff(rk.position, '#cfc8b8', 0.15, 0.5);
        if (gone >= dist) { scene.remove(rk); explode(V().copy(a.point).setY(Math.max(0.4, a.point.y)), 4.5, 120 * stats.air * r.mul, d.name); return false; } return true; });
    }
    rocketReq = false;
    if (r.hurtT > 6 && r.hp < r.max) r.hp = Math.min(r.max, r.hp + dt * 4);
    pl.pos.copy(o.position).setY(0);
  }

  // ---------- HUD ----------
  function banner(t) { const b = $('hBanner'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
  function hud() {
    if (ride) {
      $('hHpF').style.width = (Math.max(0, ride.hp) / ride.max * 100) + '%'; $('hHpT').textContent = `${innerWidth < 760 ? { truck: 'Truck', tank: 'Tank', heli: 'Gunship' }[ride.id] : ride.def.name} ${Math.ceil(Math.max(0, ride.hp))}`;
      $('hArm').textContent = `Soldier ${Math.ceil(pl.hp)}`;
      if (ride.def.gun) { $('hAmmo').textContent = ride.cd > 0 ? ride.cd.toFixed(1) + 's' : 'READY'; $('hMag').textContent = ''; $('hWpn').textContent = '120 mm cannon'; }
      else if (ride.def.air) { $('hAmmo').textContent = ride.rockets; $('hMag').textContent = 'rockets'; $('hWpn').textContent = coarse ? 'Chin gun' : 'Chin gun · Q rockets'; }
      else { $('hAmmo').textContent = Math.round(Math.abs(ride.speed) * 3.6); $('hMag').textContent = 'km/h'; $('hWpn').textContent = 'Run enemies over'; }
    } else {
      $('hHpF').style.width = (pl.hp / stats.maxHp * 100) + '%'; $('hHpT').textContent = Math.ceil(pl.hp);
      $('hArm').textContent = `Armour ${Math.round(stats.armor * 100)}%`;
      $('hAmmo').textContent = pl.reload > 0 ? 'Reloading…' : pl.mag; $('hMag').textContent = pl.reload > 0 ? '' : '/ ' + W.mag;
      $('hWpn').textContent = W.name;
    }
    const near = !ride && !pl.dead && !ended ? nearRide() : null, use = $('hUse');
    use.hidden = !(near || ride);
    if (near) use.textContent = coarse ? `Tap DRIVE to use the ${near.def.name}` : `Press E to drive the ${near.def.name}`;
    else if (ride && !coarse) use.textContent = ride.def.air ? 'WASD fly · Space up · C down · Click gun · Q rockets · E exit (land first)' : `W/S throttle · A/D steer · ${ride.def.gun ? 'Mouse aims turret · Click fire · ' : ''}E exit`;
    else if (ride) use.textContent = ride.def.air && ride.obj.position.y > 3 ? 'Land to get out' : '';
    if (ride && coarse && !use.textContent) use.hidden = true;
    if (coarse) {
      $('tUse').hidden = !(near || ride); $('tUse').textContent = ride ? 'EXIT' : 'DRIVE';
      for (const id of ['tUp', 'tDown', 'tRkt']) $(id).hidden = !ride?.def.air;
      $('tAim').hidden = $('tRel').hidden = !!ride;
    }
    const left = enemies.filter(e => !e.dead).length;
    $('hObj').textContent = phase === 'flag' ? `Capture the flag ${capT > 0 ? Math.round(capT / 4 * 100) + '%' : '— reach the enemy flag'}` : `Enemies left: ${left + (wave < waves.length - 1 ? waves.slice(wave + 1).reduce((a, b) => a + b, 0) : 0)}`;
    supBtns.forEach(b => { const id = b.dataset.s; if (!owned.includes(id)) return; const k = supCd[id] / (SUP[id] * stats.cd); b.querySelector('i').style.height = (k * 100) + '%'; b.classList.toggle('ready', k <= 0); });
    $('hCross').classList.toggle('aim', aiming);
    $('hScope').classList.toggle('on', aiming && W.id === 'sniper');
  }
  function finish(win) {
    if (ended) return; ended = true; firing = false;
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => onEnd({ win, kills, heads, time }), win ? 1200 : 900);
  }

  // ---------- camera ----------
  let camDist = 3.2;
  function updateCamera(dt) {
    const dir = V().set(-Math.sin(pl.yaw) * Math.cos(pl.pitch), Math.sin(pl.pitch), -Math.cos(pl.yaw) * Math.cos(pl.pitch));
    const right = V().set(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw));
    const pivot = ride ? V().copy(ride.obj.position).add(V().set(0, ride.def.pivot, 0)) : V().copy(pl.pos).add(V().set(0, 1.62, 0)).addScaledVector(right, aiming ? 0.55 : 0.62);
    let want = ride ? ride.def.cam : aiming ? 1.5 : 3.2;
    const back = new THREE.Ray(pivot, V().copy(dir).negate());
    for (const b of boxes) if (back.intersectBox(b, tmp2)) want = Math.min(want, Math.max(0.6, pivot.distanceTo(tmp2) - 0.25));
    camDist += (want - camDist) * Math.min(1, dt * 10);
    camera.position.copy(pivot).addScaledVector(dir, -camDist);
    if (shake > 0) { camera.position.add(V().set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0)); shake = Math.max(0, shake - dt * 1.5); }
    camera.lookAt(V().copy(pivot).addScaledVector(dir, 20));
    const fov = ride ? 68 : aiming ? (W.id === 'sniper' ? 18 : 48) : 65;
    if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix(); }
  }

  // ---------- update ----------
  const api = {
    scene, camera,
    get paused() { return paused; },
    pause() { paused = true; firing = false; if (document.pointerLockElement) document.exitPointerLock(); },
    resume() { paused = false; },
    revive() { pl.dead = false; pl.hp = stats.maxHp; ended = false; enemies.forEach(e => { if (!e.dead && e.o.position.distanceTo(pl.pos) < 25) hurtEnemy(e, 9999, false, 'Revive blast'); }); explode(V().copy(pl.pos), 1, 0, 'you'); },
    resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); },
    update(dt) {
      if (paused) return;
      time += dt;
      if (keys.arrowleft) pl.yaw += dt * 2; if (keys.arrowright) pl.yaw -= dt * 2;
      if (keys.arrowup) pl.pitch = clamp(pl.pitch + dt, -0.8, 0.55); if (keys.arrowdown) pl.pitch = clamp(pl.pitch - dt, -0.8, 0.55);
      let sprint = false;
      if (ride && !pl.dead && !ended) updateRide(dt);
      else {
      // movement
      const kx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + touch.x, kz = (keys.s ? 1 : 0) - (keys.w ? 1 : 0) + touch.y;
      const mv = V().set(kx, 0, kz); const ml = Math.min(1, mv.length());
      pl.moving = ml > 0.1 && !pl.dead && !ended;
      sprint = keys.shift && !aiming && kz < 0;
      if (pl.moving) {
        mv.normalize().multiplyScalar(ml).applyAxisAngle(V().set(0, 1, 0), pl.yaw);
        const sp = (sprint ? 7.2 : aiming ? 2.4 : 4.6) * stats.speed;
        pl.pos.addScaledVector(mv, sp * dt);
        for (const b of solid) { // push out of obstacles
          const cx = clamp(pl.pos.x, b.min.x, b.max.x), cz = clamp(pl.pos.z, b.min.z, b.max.z);
          const dx = pl.pos.x - cx, dz = pl.pos.z - cz, d = Math.hypot(dx, dz);
          if (d < 0.4) { if (d > 1e-4) { pl.pos.x = cx + dx / d * 0.4; pl.pos.z = cz + dz / d * 0.4; } else pl.pos.z += 0.4; }
        }
        pl.pos.x = clamp(pl.pos.x, -60, 60); pl.pos.z = clamp(pl.pos.z, -95, 95);
        me.play(sprint ? 'Run' : ml > 0.6 && !aiming ? 'Run' : 'Walk');
        me.setTimeScale(sprint ? 1.1 : aiming ? 0.7 : 1);
      } else { me.play('Idle'); me.setTimeScale(1); }
      }
      me.holder.position.copy(pl.pos);
      me.holder.rotation.y = pl.yaw + Math.PI;
      me.mixer.update(dt);
      for (const r of rides) if (r !== ride && r.def.air && r.obj.position.y > 1.5) { r.obj.position.y = Math.max(1.4, r.obj.position.y - dt * 4); r.obj.userData.rotor.rotation.y += dt * 10; }
      // weapon
      pl.cd -= dt; pl.hurtT += dt;
      if (pl.reload > 0) { pl.reload -= dt; if (pl.reload <= 0) { pl.reload = 0; pl.mag = W.mag; } }
      if (!ride && firing && !sprint && pl.cd <= 0 && pl.mag > 0 && pl.reload <= 0 && !pl.dead && !ended) shoot();
      flashL.intensity = Math.max(0, flashL.intensity - dt * 200);
      if (pl.hurtT > 5 && pl.hp < stats.maxHp && !pl.dead) pl.hp = Math.min(stats.maxHp, pl.hp + dt * 6);
      const dmgEl = $('hDmg'); dmgEl.style.opacity = Math.max(0, +dmgEl.style.opacity - dt * 1.2);

      // waves & objective
      if (phase === 'fight') {
        const alive = enemies.filter(e => !e.dead).length;
        if (wave < 0 || (alive === 0 && enemies.length >= waves.slice(0, wave + 1).reduce((a, b) => a + b, 0))) {
          if (wave >= waves.length - 1) { phase = 'flag'; banner('Base cleared — capture the flag!'); }
          else if ((waveT -= dt) <= 0) { startWave(); waveT = 4; }
        }
      } else if (phase === 'flag' && !ended) {
        const d = Math.hypot(pl.pos.x - flag.position.x, pl.pos.z - flag.position.z);
        if (d < 5 && !(ride?.def.air && ride.obj.position.y > 4)) { capT += dt; if (capT >= 4) { banner(`${target.name} captured!`); finish(true); } } else capT = Math.max(0, capT - dt);
      }

      // enemy AI
      const chest = ride ? V().copy(ride.obj.position).setY(ride.def.air ? ride.obj.position.y : 1.6) : V().copy(pl.pos).setY(1.3);
      for (const e of enemies) {
        e.s.mixer.update(dt);
        if (e.dead) {
          e.deadT += dt;
          e.o.rotation.x = -Math.min(1, e.deadT * 2.5) * Math.PI / 2 * 0.98;
          if (e.deadT > 4) e.o.position.y -= dt * 0.6;
          if (e.deadT > 6 && e.o.parent) scene.remove(e.o);
          continue;
        }
        const pos = e.o.position, to = V().subVectors(chest, pos).setY(0), d = to.length();
        e.losT -= dt;
        if (e.losT <= 0) { e.losT = 0.3 + Math.random() * 0.2; e.los = !blocked(V().copy(pos).setY(1.5), chest); if (d < 65 && e.los) e.alert = true; if (d < 25) e.alert = true; }
        let moveTo = null, speed = 0;
        if (pl.dead || ended) { e.s.play('Idle'); continue; }
        if (e.alert) {
          if (e.los && d < 38) {
            e.s.play('Idle');
            e.cd -= dt;
            if (e.cd <= 0) {
              e.burst++; e.cd = e.burst % 3 === 0 ? 1.1 + Math.random() : 0.18;
              const acc = (0.22 + 0.08 * diff) * clamp(1.1 - d / 60, 0.2, 1) * (pl.moving ? 0.6 : 1);
              const from = V().copy(pos).setY(1.45).addScaledVector(to.clone().normalize(), 0.6);
              const hit = Math.random() < acc * (ride ? 1.4 : 1);
              const end = hit ? chest.clone() : chest.clone().add(V().set((Math.random() - 0.5) * 3, (Math.random() - 0.3) * 2, (Math.random() - 0.5) * 3));
              tracer(from, end, true); sfx('enemy', clamp(1 - d / 80, 0.15, 0.8));
              if (hit) hurtPlayer(5 + 2.5 * diff);
            }
          } else { moveTo = chest; speed = 3.4; }
        } else {
          if (pos.distanceTo(e.goal) < 1.5) e.goal.set(-20 + Math.random() * 40, 0, -45 - Math.random() * 35);
          moveTo = e.goal; speed = 1.3;
        }
        if (moveTo) {
          const dir = V().subVectors(moveTo, pos).setY(0).normalize();
          const np = V().copy(pos).addScaledVector(dir, speed * dt);
          let hitB = null; for (const b of solid) { if (b.distanceToPoint(V().copy(np).setY(0.5)) < 0.45) { hitB = b; break; } }
          if (hitB) { // slide around the obstacle
            const side = V().set(-dir.z, 0, dir.x); const np2 = V().copy(pos).addScaledVector(side, speed * dt * (e.yaw > 0 ? 1 : -1));
            if (!solid.some(b => b.distanceToPoint(V().copy(np2).setY(0.5)) < 0.45)) pos.copy(np2); else e.yaw = -e.yaw || 1;
          } else pos.copy(np);
          e.s.play(speed > 2 ? 'Run' : 'Walk');
          e.o.rotation.y = Math.atan2(dir.x, dir.z);
        } else e.o.rotation.y = Math.atan2(to.x, to.z);
        if (!e.yaw) e.yaw = Math.random() < 0.5 ? 1 : -1;
      }
      // support vehicles
      for (const id in supCd) supCd[id] = Math.max(0, supCd[id] - dt);
      for (let i = units.length - 1; i >= 0; i--) if (!units[i](dt)) units.splice(i, 1);
      // fx
      for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t -= dt; f.step?.(dt, Math.max(0, f.t / (f.max || 1))); if (f.t <= 0) { f.end(); fx.splice(i, 1); } }
      M.waveFlag(flag, time);
      // light follows the player for crisp shadows
      dl.target.position.copy(pl.pos); dl.position.copy(pl.pos).addScaledVector(sun, 80);
      updateCamera(dt);
      // damage numbers
      for (let i = nums.length - 1; i >= 0; i--) {
        const n = nums[i]; n.t -= dt; n.p.y += dt * 1.2; const s = V().copy(n.p).project(camera);
        n.el.style.transform = `translate(${(s.x + 1) / 2 * innerWidth}px,${(1 - s.y) / 2 * innerHeight}px)`; n.el.style.opacity = n.t / 0.8;
        if (n.t <= 0 || s.z > 1) { n.el.remove(); nums.splice(i, 1); }
      }
      hud();
    },
    dispose() {
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp);
      cv.removeEventListener('pointerdown', onDown); removeEventListener('pointerup', onUp); removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerlockchange', onLock); document.removeEventListener('pointerlockerror', onLockErr);
      cv.removeEventListener('contextmenu', noMenu);
      if (coarse) { tUI.removeEventListener('touchstart', tStart); tUI.removeEventListener('touchmove', tMove); tUI.removeEventListener('touchend', tEnd); tUI.removeEventListener('touchcancel', tEnd); }
      clearTimeout(hintT); nums.forEach(n => n.el.remove()); $('hFeed').innerHTML = '';
      if (document.pointerLockElement) document.exitPointerLock();
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      pm.dispose(); renderer.toneMappingExposure = 1.05;
    },
    debug: { pl, enemies, rides, get ride() { return ride; }, useVehicle, keys, aimPoint, killAll() { enemies.forEach(e => hurtEnemy(e, 1e5)); }, callSupport, get phase() { return phase; } },
  };
  updateCamera(0);
  if (rides.length) setTimeout(() => !ended && banner(coarse ? 'Your vehicles wait at base — tap DRIVE' : 'Your vehicles wait at base — press E to drive'), 2800);
  return api;
}
