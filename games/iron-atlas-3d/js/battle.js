// Battle orchestrator: builds the shared context G, wires the modules together, runs
// the mission rules (three enemy waves, then capture the flag) and drives the HUD.
import * as THREE from 'three';
import { renderer, makeSoldier, tone } from './engine.js';
import { settings } from './settings.js';
import * as M from './models.js';
import { buildWorld, inLake } from './world.js';
import { createFX } from './fx.js';
import { createInput } from './input.js';
import { createEnemies } from './enemies.js';
import { createVehicles } from './vehicles.js';
import { createPlayer } from './player.js';
import { createSupport } from './support.js';
import { createCameraRig } from './camera.js';
import { createEquipment } from './equipment.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function createBattle({ stats, profile, target, home, onEnd }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 4000);
  const G = {
    scene, camera, stats, profile, target, home,
    R: rng(target.code.charCodeAt(0) * 999 + target.code.charCodeAt(2)),
    boxes: [], solid: [], units: [], groundPlane: new THREE.Plane(V(0, 1, 0), 0),
    pl: { pos: V(0, 0, 72), yaw: 0, pitch: -0.05, hp: stats.maxHp, hurtT: 99, moving: false, dead: false },
    ride: null, paused: false, ended: false, kills: 0, heads: 0, rocketReq: false,
  };
  const { pl } = G;
  G.world = buildWorld(G);
  G.solid = G.boxes.filter(b => b.max.y > 0.6);
  G.fx = createFX(G);
  const fx = G.fx;
  G.me = makeSoldier({ commander: profile.commander }); scene.add(G.me.holder); G.me.equip(stats.weapon.id); G.me.armor(profile.armor.helmet, profile.armor.vest);

  // ---------- shared combat helpers ----------
  const tmp2 = V();
  G.blocked = (a, b, skip = 0) => {
    const dir = V().subVectors(b, a), len = dir.length(); dir.divideScalar(len);
    const ray = new THREE.Ray(a, dir);
    for (const bx of G.boxes) if (ray.intersectBox(bx, tmp2) && a.distanceTo(tmp2) < len - skip) return true;
    return false;
  };
  G.look = (dx, dy, base) => {
    const air = G.ride && (G.ride.kind === 'jet' || G.ride.kind === 'heli');
    const s = base * (G.ride ? settings.vehSens : settings.sens) * (G.input.aiming && !G.ride ? 0.5 : 1);
    pl.yaw -= dx * s; pl.pitch = clamp(pl.pitch - dy * s, air ? -1.2 : -0.8, air ? 1.2 : 0.55);
  };
  G.hurtPlayer = (n, direct) => {
    if (pl.dead) return;
    if (G.ride && !direct) { G.vehicles.damage(G.ride, n * 0.7); $('hDmg').style.opacity = 0.2; return; }
    pl.hp -= n * (1 - stats.armor); pl.hurtT = 0; if (n > 8) G.me.oneShot('hit');
    $('hDmg').style.opacity = clamp(0.25 + n / 40, 0, 0.8);
    if (pl.hp <= 0) { pl.hp = 0; pl.dead = true; finish(false); }
  };
  G.explode = (p, radius, dmg, src) => {
    fx.boom(p, radius);
    if (!dmg) return;
    for (const e of G.enemies.list) if (!e.dead) { const dd = e.o.position.distanceTo(p); if (dd < radius) G.enemies.hurt(e, dmg * (1 - dd / radius * 0.6), false, src); }
    for (const r of G.vehicles.rides.slice()) if (r !== G.ride && r.obj.position.distanceTo(p) < radius + r.def.r) G.vehicles.damage(r, dmg * 0.4);
  };
  // what the crosshair (or a given ray) points at
  G.aimPoint = (max, spread = 0, from = null, dirIn = null) => {
    const dir = dirIn ? dirIn.clone() : camera.getWorldDirection(V());
    if (spread) dir.add(V((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)).normalize();
    const origin = from ? from.clone() : V().copy(camera.position).addScaledVector(dir, G.camDist + (G.ride ? G.ride.def.r : 0.3));
    const ray = new THREE.Ray(origin, dir), hp = V();
    let best = max, enemy = null, head = false;
    for (const bx of G.boxes) if (ray.intersectBox(bx, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; hp.copy(tmp2); } }
    for (const e of G.enemies.list) {
      if (e.dead) continue; const c = e.o.position;
      const body = new THREE.Box3(V(c.x - 0.4, 0, c.z - 0.4), V(c.x + 0.4, 1.9, c.z + 0.4));
      if (ray.intersectBox(body, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; enemy = e; head = tmp2.y > 1.55; hp.copy(tmp2); } }
    }
    if (ray.intersectPlane(G.groundPlane, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; enemy = null; hp.copy(tmp2); } }
    if (best >= max) hp.copy(origin).addScaledVector(dir, max);
    return { point: hp, enemy, head, dist: best };
  };
  const rocketGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 8), bombGeo = new THREE.CapsuleGeometry(0.2, 0.9, 4, 8);
  G.projectile = (from, to, speed, radius, dmg, src) => {
    const rk = new THREE.Mesh(rocketGeo, M.mat('#dddddd', 0.4, 0.4)); rk.position.copy(from); scene.add(rk);
    const dir = V().subVectors(to, from).normalize(), dist = from.distanceTo(to); let gone = 0;
    rk.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    G.units.push(dt => {
      const st = speed * dt; gone += st; rk.position.addScaledVector(dir, st); if (Math.random() < 0.6) fx.puff(rk.position, '#cfc8b8', 0.15, 0.5);
      if (gone >= dist) { scene.remove(rk); G.explode(V().copy(to).setY(Math.max(0.4, to.y)), radius, dmg, src); return false; }
      return true;
    });
  };
  G.bomb = (pos, vel, radius, dmg, src) => {
    const b = new THREE.Mesh(bombGeo, M.mat('#33362f', 0.5, 0.6)); b.position.copy(pos); scene.add(b);
    const v = vel.clone();
    G.units.push(dt => {
      v.y -= 9.8 * dt; v.multiplyScalar(Math.pow(0.97, dt)); b.position.addScaledVector(v, dt);
      b.quaternion.setFromUnitVectors(V(0, 1, 0), V().copy(v).normalize().negate());
      if (b.position.y <= 0.3) { scene.remove(b); if (inLake(b.position.x, b.position.z)) fx.puff(V().copy(b.position).setY(0.5), '#e8f0f2', 3, 1.2, 3); G.explode(V().copy(b.position).setY(0.4), radius, dmg, src); return false; }
      return true;
    });
  };

  // ---------- modules ----------
  G.enemies = createEnemies(G);
  G.vehicles = createVehicles(G);
  G.player = createPlayer(G);
  G.support = createSupport(G);
  G.equip = createEquipment(G);
  G.input = createInput(G, {
    pause: () => api.onPause?.(),
    reload: () => G.player.reload(),
    call: i => G.support.call(i),
    use: () => G.vehicles.use(),
    rocket: () => { G.rocketReq = true; },
    jump: () => { if (!G.ride) G.player.jump(); },
    crouch: () => { if (!G.ride) G.player.crouch(); },
    swap: () => G.player.swap(),
    cam: () => { if (G.ride) G.vehicles.cycleCam(); },
    gear: () => G.vehicles.toggleGear(),
    throwIt: () => G.equip.throwIt(),
    cycleThrow: () => G.equip.cycle(),
    heal: () => G.equip.heal(),
  });
  const rig = createCameraRig(G);
  const coarse = G.input.coarse;

  // ---------- mission: waves then flag ----------
  const diff = target.diff, waves = [3 + diff, 5 + diff, 6 + diff * 2];
  let wave = -1, waveT = 2.5, phase = 'fight', capT = 0, time = 0;
  function startWave() {
    wave++; const n = waves[wave];
    $('hWave').textContent = `Wave ${wave + 1} of ${waves.length}`;
    fx.banner(wave === 0 ? `Attack on ${target.name}` : `Wave ${wave + 1} incoming`);
    for (let i = 0; i < n; i++) {
      const flank = wave > 0 && i % 3 === 2;
      const x = flank ? (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 8) : -22 + Math.random() * 44;
      const z = flank ? -10 + Math.random() * 30 : -48 - Math.random() * 30;
      const role = flank || i % 4 === 3 ? 'flank' : i % 4 === 1 ? 'rush' : 'rifle';
      setTimeout(() => !G.ended && G.enemies.spawn(x, z, role), i * 350);
    }
  }
  function finish(win) {
    if (G.ended) return; G.ended = true; G.input.release();
    G.vehicles.stopEngine();
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => onEnd({ win, kills: G.kills, heads: G.heads, time, used: { ...G.equip.used } }), win ? 1200 : 900);
  }

  // ---------- HUD ----------
  const short = id => G.vehicles.DEF[id]?.short || id;
  function hud() {
    const ride = G.ride, P = G.player, s = P.slot;
    if (ride) {
      $('hHpF').style.width = (Math.max(0, ride.hp) / ride.max * 100) + '%';
      $('hHpT').textContent = `${innerWidth < 760 ? short(ride.id) : ride.def.name} ${Math.ceil(Math.max(0, ride.hp))}`;
      $('hArm').textContent = `Soldier ${Math.ceil(pl.hp)}`;
      if (ride.def.gun) { $('hAmmo').textContent = ride.cd > 0 ? ride.cd.toFixed(1) + 's' : 'READY'; $('hMag').textContent = ''; $('hWpn').textContent = '120 mm cannon'; }
      else if (ride.kind === 'heli') { $('hAmmo').textContent = ride.rockets; $('hMag').textContent = 'rockets'; $('hWpn').textContent = coarse ? 'Chin gun' : 'Chin gun · Q rockets'; }
      else if (ride.kind === 'jet') { $('hAmmo').textContent = ride.bombs; $('hMag').textContent = 'bombs'; $('hWpn').textContent = coarse ? 'Cannon' : 'Cannon · Q bombs'; }
      else { $('hAmmo').textContent = Math.round(Math.abs(ride.speed) * 3.6); $('hMag').textContent = 'km/h'; $('hWpn').textContent = ride.kind === 'boat' ? ride.def.name : 'Run enemies over'; }
    } else {
      $('hHpF').style.width = (pl.hp / stats.maxHp * 100) + '%'; $('hHpT').textContent = Math.ceil(pl.hp);
      $('hArm').textContent = `Armour ${Math.round(stats.armor * 100)}%`;
      $('hAmmo').textContent = pl.reload > 0 ? 'Reloading…' : s.mag; $('hMag').textContent = pl.reload > 0 ? '' : `/ ${s.reserve}`;
      $('hWpn').textContent = `${s.w.name}${P.slots.length > 1 ? (coarse ? '' : ' · X swap') : ''}${pl.crouch ? ' · crouched' : ''}`;
    }
    const veh = $('hVeh'); veh.hidden = !ride; if (ride) veh.innerHTML = G.vehicles.info();
    const near = !ride && !pl.dead && !G.ended && !pl.chute ? G.vehicles.nearest() : null, use = $('hUse');
    const air = ride && (ride.kind === 'heli' || ride.kind === 'jet') && ride.obj.position.y > 6;
    let txt = '';
    if (near) txt = coarse ? `Tap ${near.kind === 'heli' || near.kind === 'jet' ? 'FLY' : 'DRIVE'} to use the ${near.def.name}` : `Press E to ${near.kind === 'heli' || near.kind === 'jet' ? 'fly' : 'drive'} the ${near.def.name}`;
    else if (ride && !coarse) txt = {
      car: 'W/S drive & brake · A/D steer · Space handbrake · V camera · E exit',
      tank: 'W/S drive · A/D pivot · Mouse turns the turret · Click fire · V camera · E exit',
      heli: 'Mouse heading · WASD tilt · Space/C collective · Click gun · Q rockets · E exit (bails out in the air)',
      jet: 'Mouse steers · W/S or Shift/Ctrl throttle · A/D rudder · G gear · Click cannon · Q bombs · V camera · E bail out',
      boat: 'W/S throttle · A/D rudder · V camera · E exit at the shore or dock',
    }[ride.kind];
    else if (air) txt = 'Tap EXIT to bail out';
    use.hidden = !txt; use.textContent = txt;
    if (coarse) {
      $('tUse').hidden = !(near || ride); $('tUse').textContent = ride ? (air ? 'BAIL' : 'EXIT') : near && (near.kind === 'heli' || near.kind === 'jet') ? 'FLY' : 'DRIVE';
      const k = ride?.kind;
      $('tUp').hidden = $('tDown').hidden = !(k === 'heli' || k === 'jet');
      $('tUp').textContent = k === 'jet' ? 'THR+' : 'UP'; $('tDown').textContent = k === 'jet' ? 'THR−' : 'DOWN';
      $('tRkt').hidden = !(k === 'heli' || k === 'jet'); $('tRkt').textContent = k === 'jet' ? 'BOMB' : 'RKT';
      $('tGear').hidden = k !== 'jet'; $('tCam').hidden = !ride;
      $('tAim').hidden = $('tRel').hidden = $('tJump').hidden = $('tCrouch').hidden = $('tThrow').hidden = $('tHeal').hidden = $('tCyc').hidden = !!ride;
      $('tSwap').hidden = !!ride || P.slots.length < 2;
      $('tCrouch').classList.toggle('on', !!pl.crouch);
    }
    const left = G.enemies.alive();
    $('hObj').textContent = phase === 'flag' ? `Capture the flag ${capT > 0 ? Math.round(capT / 4 * 100) + '%' : '— reach the enemy flag'}` : `Enemies left: ${left + (wave < waves.length - 1 ? waves.slice(wave + 1).reduce((a, b) => a + b, 0) : 0)}`;
    G.support.hud();
    $('hCross').classList.toggle('aim', G.input.aiming && !ride);
  }

  // ---------- frame ----------
  const api = {
    scene, camera,
    get paused() { return G.paused; },
    get used() { return { ...G.equip.used }; },
    pause() { G.paused = true; G.input.release(); if (document.pointerLockElement) document.exitPointerLock(); },
    resume() { G.paused = false; },
    revive() { pl.dead = false; pl.hp = stats.maxHp; G.ended = false; G.enemies.list.forEach(e => { if (!e.dead && e.o.position.distanceTo(pl.pos) < 25) G.enemies.hurt(e, 9999, false, 'Revive blast'); }); G.explode(V().copy(pl.pos), 1, 0, 'you'); },
    resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); },
    setShadows(on) { G.world.setShadows(on); },
    update(dt) {
      if (G.paused) return;
      time += dt;
      const k = G.input.keys;
      if (k.arrowleft) pl.yaw += dt * 2; if (k.arrowright) pl.yaw -= dt * 2;
      if (k.arrowup) G.look(0, -dt * 400, 0.0024); if (k.arrowdown) G.look(0, dt * 400, 0.0024);
      G.vehicles.update(dt, time);
      G.sprinting = G.player.update(dt, !!k.shift && !G.ride);
      G.equip.update(dt);
      $('hDmg').style.opacity = Math.max(0, +$('hDmg').style.opacity - dt * 1.2);
      // waves & objective
      if (phase === 'fight') {
        const alive = G.enemies.alive();
        if (wave < 0 || (alive === 0 && G.enemies.list.length >= waves.slice(0, wave + 1).reduce((a, b) => a + b, 0))) {
          if (wave >= waves.length - 1) { phase = 'flag'; fx.banner('Base cleared — capture the flag!'); }
          else if ((waveT -= dt) <= 0) { startWave(); waveT = 4; }
        }
      } else if (phase === 'flag' && !G.ended) {
        const f = G.world.flag.position, d = Math.hypot(pl.pos.x - f.x, pl.pos.z - f.z);
        const high = G.ride && G.ride.obj.position.y > 4;
        if (d < 5 && !high && !pl.chute) { capT += dt; if (capT >= 4) { fx.banner(`${target.name} captured!`); finish(true); } } else capT = Math.max(0, capT - dt);
      }
      G.enemies.update(dt);
      G.support.update(dt);
      for (let i = G.units.length - 1; i >= 0; i--) if (!G.units[i](dt)) G.units.splice(i, 1);
      rig.update(dt);
      fx.update(dt, camera);
      G.world.update(dt, time, G.ride ? G.ride.obj.position : pl.pos, camera.position);
      hud();
    },
    dispose() {
      G.input.dispose(); fx.dispose(); G.equip.dispose(); $('hUseBar').hidden = true; G.vehicles.stopEngine();
      $('hVeh').hidden = true;
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      G.world.pm.dispose(); renderer.toneMappingExposure = 1.05;
    },
    debug: {
      G, pl, get enemies() { return G.enemies.list; }, rides: G.vehicles.rides, get ride() { return G.ride; },
      useVehicle: () => G.vehicles.use(), keys: G.input.keys, input: G.input, aimPoint: G.aimPoint,
      killAll() { G.enemies.list.forEach(e => G.enemies.hurt(e, 1e5)); }, callSupport: i => G.support.call(i),
      get phase() { return phase; }, get weather() { return G.world.describe; },
    },
  };
  rig.update(0);
  setTimeout(() => !G.ended && fx.banner(`${G.world.describe} · ${coarse ? 'tap DRIVE near a vehicle' : 'press E near a vehicle'}`), 2800);
  return api;
}
