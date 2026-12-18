// VehicleManager: spawning, entering/exiting, per-type physics (car, tank, helicopter,
// fixed-wing jet, boat), fuel, damage, weapons, lights and engine sound.
import * as THREE from 'three';
import { sfx, tone, engineSound } from './engine.js';
import * as M from './models.js';
import { MAP, inLake, onDock } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const GRAV = 9.8;

// kind decides the physics model. seat = cockpit camera offset in model space.
export const DEF = {
  jeep: { name: 'Patrol jeep', short: 'Jeep', kind: 'car', hp: 220, r: 1.7, max: 31, rev: 8, acc: 9, brake: 22, wb: 2.7, steer: 0.6, grip: 0.9, cam: 7.5, pivot: 2.6, seat: [0.45, 1.75, -0.05], fuel: 0.25 },
  truck: { name: 'Supply truck', short: 'Truck', kind: 'car', hp: 300, r: 2.0, max: 22, rev: 6, acc: 5.5, brake: 13, wb: 4.0, steer: 0.5, grip: 0.65, cam: 9.5, pivot: 3.4, seat: [0.55, 2.45, 2.4], fuel: 0.3 },
  tank: { name: 'M-90 Battle tank', short: 'Tank', kind: 'tank', hp: 650, r: 2.6, max: 11, rev: 5, acc: 4, brake: 10, turn: 0.85, cam: 11, pivot: 4.4, seat: [0.6, 2.9, -0.3], gun: true, traverse: 0.9, fuel: 0.35 },
  etank: { name: 'Enemy battle tank', short: 'Tank', kind: 'tank', hp: 520, r: 2.6, max: 10, rev: 5, acc: 4, brake: 10, turn: 0.8, cam: 11, pivot: 4.4, seat: [0.6, 2.9, -0.3], gun: true, traverse: 0.8, fuel: 0.35 },
  heli: { name: 'AH-8 Gunship', short: 'Gunship', kind: 'heli', hp: 380, r: 3.4, max: 30, cam: 15, pivot: 4.8, seat: [0, 0.75, 1.75], fuel: 0.4 },
  jet: { name: 'F-50 Striker', short: 'Jet', kind: 'jet', hp: 300, r: 4.6, cam: 19, pivot: 3.6, seat: [0, 1.05, 3.1], fuel: 0.45 },
  boat: { name: 'Patrol boat', short: 'Boat', kind: 'boat', hp: 200, r: 2.2, max: 21, rev: 4, acc: 6, turn: 0.9, cam: 9, pivot: 2.8, seat: [0, 2.0, 0.2], fuel: 0.2 },
};
const JET = { stall: 46, rotate: 52, thrust: 16, drag: 0.0008, gearH: 1.55, bellyH: 0.85 };

export function createVehicles(G) {
  const { scene, pl, fx, profile } = G;
  const rides = [];
  let engine = null, camMode = 'chase', hideT = 0;

  function spawn(id, x, z, heading, opts = {}) {
    const def = DEF[id], model = id === 'etank' ? 'tank' : id;
    const obj = M.makeVehicle(model, { tint: id === 'etank' ? '#b8a27a' : null });
    obj.rotation.order = 'YXZ';
    const mul = opts.mul || 1;
    const r = {
      id, model, obj, def, kind: def.kind, hp: def.hp * mul, max: def.hp * mul, mul, owner: opts.owner || 'world',
      heading, speed: 0, vel: V(), cd: 0, gcd: 0, rockets: 8, bombs: 6, rkT: 0, hurtT: 9, fuel: 100,
      steer: 0, throttle: 0, gear: true, pitch: 0, roll: 0, sink: 0, vy: 0, rotor: 0, bodyP: 0, bodyR: 0,
      airborne: false, braking: false, stall: false, msg: '', smokeT: 0, wakeT: 0,
    };
    obj.position.set(x, id === 'heli' ? 1.4 : id === 'jet' ? JET.gearH : id === 'boat' ? 0.05 : 0, z);
    obj.rotation.y = heading; scene.add(obj);
    if (id === 'jet') obj.userData.flame.visible = false;
    rides.push(r);
    return r;
  }
  // garage-owned vehicles at your base / airfield
  const lvl = id => 1 + 0.2 * (profile.vehicles[id] || 0);
  for (const [id, x, z, h] of [['truck', 21, 68, Math.PI], ['tank', -21, 68, Math.PI], ['heli', 0, 86, Math.PI], ['jet', 125, 100, Math.PI]])
    if (profile.vehicles[id] !== undefined) spawn(id, x, z, h, { mul: lvl(id), owner: 'you' });
  // free world vehicles
  spawn('jeep', -3, 79, Math.PI); spawn('jeep', -5, 22, 0); spawn('jeep', 112, 96, Math.PI);
  spawn('boat', -84, 30, -Math.PI / 2);
  spawn('etank', -9, -54, 0.5, { owner: 'enemy' });

  // ---------- helpers ----------
  const fwdOf = (h, p = 0) => V(Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p));
  function nearest() {
    let best = null, bd = 3.5;
    for (const r of rides) {
      if (r.dead || r.obj.position.y > 4) continue;
      const d = Math.hypot(r.obj.position.x - pl.pos.x, r.obj.position.z - pl.pos.z) - r.def.r;
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  }
  // circle-vs-world test for ground and water vehicles
  function blockedAt(r, np) {
    const rad = r.def.r;
    for (const b of G.solid) { const cx = clamp(np.x, b.min.x, b.max.x), cz = clamp(np.z, b.min.z, b.max.z); if (Math.hypot(np.x - cx, np.z - cz) < rad) return true; }
    for (const q of rides) if (q !== r && !q.dead && q.obj.position.y < 3 && Math.hypot(np.x - q.obj.position.x, np.z - q.obj.position.z) < rad + q.def.r - 0.4) return true;
    if (r.kind === 'boat') { if (!inLake(np.x, np.z, -rad)) return true; const D = MAP.dock; if (np.x > D.x0 - rad && np.x < D.x1 && np.z > D.z0 - rad && np.z < D.z1 + rad) return true; }
    else if (inLake(np.x, np.z, rad * 0.5)) return true;
    if (Math.abs(np.x) > MAP.foot.x || Math.abs(np.z) > MAP.foot.z) return true;
    return false;
  }
  function freeSpot(p) { return !G.solid.some(b => b.distanceToPoint(V(p.x, 0.5, p.z)) < 0.5) && (!inLake(p.x, p.z, -0.5) || onDock(p.x, p.z)); }
  function crashDamage(r, speed) { if (Math.abs(speed) > 7) { fx.shake = Math.max(fx.shake, 0.35); sfx('cannon', 0.3); damage(r, Math.abs(speed) * 1.5); } }
  function useFuel(r, load, dt) { r.fuel = Math.max(0, r.fuel - r.def.fuel * (0.15 + Math.abs(load)) * dt); }
  function refuel(r, dt) {
    if (Math.abs(r.speed) > 2 || r.obj.position.y > 3 || r.fuel >= 100) return false;
    for (const [x, z] of MAP.fuel) if (Math.hypot(r.obj.position.x - x, r.obj.position.z - z) < 10) { r.fuel = Math.min(100, r.fuel + 12 * dt); return true; }
    return false;
  }
  function ram(r) {
    if (Math.abs(r.speed) < 4) return;
    for (const e of G.enemies.list) if (!e.dead && Math.hypot(e.o.position.x - r.obj.position.x, e.o.position.z - r.obj.position.z) < r.def.r + 0.4) G.enemies.hurt(e, 9999, false, r.def.name);
  }
  function spinWheels(r, dt, sideSpeed = null) {
    for (const w of r.obj.userData.wheels || []) {
      const v = sideSpeed ? sideSpeed(Math.sign(w.pivot.position.x)) : r.speed;
      w.spin.rotation.x += v / w.r * dt;
      if (w.front) w.pivot.rotation.y = r.steer;
    }
  }
  function lights(r) {
    const u = r.obj.userData;
    if (u.brakeMat) u.brakeMat.emissiveIntensity = r.braking ? 2.6 : 0.25;
    if (u.headMat) u.headMat.emissiveIntensity = G.ride === r ? (G.world.dusk || G.world.weather !== 'clear' ? 2.2 : 0.9) : 0.15;
  }

  // ---------- physics models ----------
  function car(r, dt, thr, steerIn, hand) {
    const d = r.def, o = r.obj, noFuel = r.fuel <= 0, prev = r.speed;
    r.braking = false;
    if (thr > 0.05) {
      if (r.speed < -0.3) { r.speed = Math.min(0, r.speed + d.brake * thr * dt); r.braking = true; }
      else if (!noFuel) r.speed += d.acc * thr * (1 - (r.speed / d.max) ** 2) * dt;
    } else if (thr < -0.05) {
      if (r.speed > 0.3) { r.speed = Math.max(0, r.speed + d.brake * thr * dt); r.braking = true; }
      else if (!noFuel) r.speed = Math.max(-d.rev, r.speed + d.acc * 0.6 * thr * dt);
    } else { r.speed *= Math.pow(0.7, dt); r.speed -= Math.sign(r.speed) * Math.min(Math.abs(r.speed), 1.2 * dt); }
    if (hand) { r.speed -= Math.sign(r.speed) * Math.min(Math.abs(r.speed), d.brake * 0.8 * dt); r.braking = true; }
    useFuel(r, thr, dt);
    // bicycle model: steering angle shrinks with speed, yaw rate = v / wheelbase * tan(steer)
    const want = steerIn * d.steer / (1 + Math.abs(r.speed) / 18);
    r.steer += (want - r.steer) * Math.min(1, dt * 5);
    // tyres can only supply about grip × 1 g sideways; past that the car understeers
    const maxYaw = d.grip * GRAV / Math.max(Math.abs(r.speed), 1) * (hand ? 1.5 : 1);
    const yawRate = clamp(r.speed / d.wb * Math.tan(r.steer) * (hand ? 1.4 : 1), -maxYaw, maxYaw);
    r.heading += yawRate * dt;
    const np = V().copy(o.position).addScaledVector(fwdOf(r.heading), r.speed * dt);
    if (blockedAt(r, np)) { crashDamage(r, r.speed); r.speed *= -0.25; } else o.position.copy(np);
    // suspension: pitch with acceleration, roll with lateral g
    const acc = (r.speed - prev) / Math.max(dt, 1e-3), lat = r.speed * yawRate;
    r.bodyP += (clamp(acc * 0.012, -0.07, 0.07) - r.bodyP) * Math.min(1, dt * 6);
    r.bodyR += (clamp(lat * 0.01, -0.08, 0.08) - r.bodyR) * Math.min(1, dt * 6);
    o.rotation.set(-r.bodyP, r.heading, r.bodyR);
    spinWheels(r, dt);
    if (o.userData.steeringWheel) o.userData.steeringWheel.rotation.z = -r.steer * 3;
    ram(r);
  }
  function tank(r, dt, thr, steerIn) {
    const d = r.def, o = r.obj, noFuel = r.fuel <= 0, prev = r.speed;
    r.braking = false;
    if (thr > 0.05 && !noFuel) r.speed += (r.speed < 0 ? d.brake : d.acc) * thr * dt;
    else if (thr < -0.05 && !noFuel) r.speed += (r.speed > 0 ? d.brake : d.acc * 0.7) * thr * dt;
    else r.speed *= Math.pow(0.25, dt);
    r.speed = clamp(r.speed, -d.rev, d.max);
    useFuel(r, Math.max(Math.abs(thr), Math.abs(steerIn) * 0.5), dt);
    // pivot steering: tracks counter-rotate, so it turns on the spot
    const yawRate = noFuel ? 0 : steerIn * d.turn * (r.speed < -0.2 ? -1 : 1);
    r.heading += yawRate * dt;
    const np = V().copy(o.position).addScaledVector(fwdOf(r.heading), r.speed * dt);
    if (blockedAt(r, np)) { crashDamage(r, r.speed); r.speed *= -0.2; } else o.position.copy(np);
    const acc = (r.speed - prev) / Math.max(dt, 1e-3);
    r.bodyP += (clamp(acc * 0.01, -0.04, 0.04) - r.bodyP) * Math.min(1, dt * 5);
    o.rotation.set(-r.bodyP, r.heading, 0);
    spinWheels(r, dt, s => r.speed - s * yawRate * 1.75);
    for (const t of o.userData.tracks || []) for (const m of t.mats) m.map.offset.y += (r.speed - t.side * yawRate * 1.75) * dt * 0.25;
    // turret traverses toward the camera at a limited rate
    const tur = o.userData.turret, tgt = angDiff(pl.yaw + Math.PI, r.heading), err = angDiff(tgt, tur.rotation.y);
    tur.rotation.y += clamp(err, -d.traverse * dt, d.traverse * dt);
    r.onTarget = Math.abs(err) < 0.06;
    ram(r);
  }
  function heli(r, dt, I) {
    const d = r.def, o = r.obj, k = I.keys;
    r.rotor = clamp(r.rotor + (r.fuel > 0 ? 0.35 : -0.25) * dt, 0, 1);
    const up = ((k[' '] || I.tUp) ? 1 : 0) - ((k.c || k.control || I.tDown) ? 1 : 0);
    const kx = (k.d ? 1 : 0) - (k.a ? 1 : 0) + I.touch.x, kz = (k.s ? 1 : 0) - (k.w ? 1 : 0) + I.touch.y;
    const grounded = o.position.y <= 1.41;
    r.heading += angDiff(pl.yaw + Math.PI, r.heading) * Math.min(1, dt * 2.2);
    // attitude: stick input tilts the rotor disc; tilt produces horizontal acceleration
    const want = V(kx, 0, kz); if (want.length() > 1) want.normalize();
    const lift = r.rotor > 0.85 && r.fuel > 0;
    const tiltMax = lift && !grounded ? 0.32 : 0;
    const wdir = want.applyAxisAngle(V(0, 1, 0), pl.yaw);
    const fwd = fwdOf(r.heading), right = V(-Math.cos(r.heading), 0, Math.sin(r.heading));
    r.pitch += (-wdir.dot(fwd) * tiltMax - r.pitch) * Math.min(1, dt * 2.5); // nose down to go forward
    r.roll += (wdir.dot(right) * tiltMax - r.roll) * Math.min(1, dt * 2.5);  // bank toward the side you slide to
    const acc = V().addScaledVector(fwd, -Math.tan(r.pitch) * GRAV * 1.6).addScaledVector(right, Math.tan(r.roll) * GRAV * 1.6);
    r.vel.addScaledVector(acc, dt); r.vel.multiplyScalar(Math.pow(0.85, dt));
    if (grounded) r.vel.multiplyScalar(Math.pow(0.02, dt));
    if (r.vel.length() > d.max) r.vel.setLength(d.max);
    // collective
    const vyWant = lift ? up * 9 : -6;
    r.vy += (vyWant - r.vy) * Math.min(1, dt * (lift ? 1.6 : 0.6));
    o.position.addScaledVector(r.vel, dt); o.position.y += r.vy * dt;
    if (o.position.y <= 1.4) {
      if (r.vy < -7.5) { damage(r, (-r.vy - 7.5) * 28); fx.shake = Math.max(fx.shake, 0.5); G.fx.feed('Hard landing!'); }
      o.position.y = 1.4; r.vy = Math.max(0, r.vy);
    }
    o.position.y = Math.min(o.position.y, 90);
    for (const b of G.solid) {
      if (o.position.y - 1.3 > b.max.y) continue;
      const cx = clamp(o.position.x, b.min.x, b.max.x), cz = clamp(o.position.z, b.min.z, b.max.z), dx = o.position.x - cx, dz = o.position.z - cz, dd = Math.hypot(dx, dz);
      if (dd < d.r) { if (dd > 1e-3) { o.position.x = cx + dx / dd * d.r; o.position.z = cz + dz / dd * d.r; } if (r.vel.length() > 8) damage(r, r.vel.length() * 2); r.vel.multiplyScalar(0.3); }
    }
    o.position.x = clamp(o.position.x, -MAP.air.heli, MAP.air.heli); o.position.z = clamp(o.position.z, -MAP.air.heli, MAP.air.heli);
    o.rotation.set(-r.pitch, r.heading, r.roll);
    useFuel(r, lift ? 0.5 + Math.abs(up) * 0.3 : 0, dt);
    r.speed = r.vel.length(); r.airborne = o.position.y > 1.5;
  }
  function jet(r, dt, I) {
    const o = r.obj, k = I.keys, J = JET;
    const thrIn = ((k.w || k.shift || I.tUp) ? 1 : 0) - ((k.s || k.control || I.tDown) ? 1 : 0) - I.touch.y;
    r.throttle = clamp(r.throttle + thrIn * 0.55 * dt, 0, 1);
    const rudder = (k.a ? 1 : 0) - (k.d ? 1 : 0) - I.touch.x;
    const thrust = r.fuel > 0 ? r.throttle * J.thrust : 0;
    const groundH = r.gear ? J.gearH : J.bellyH;
    const onGround = o.position.y <= groundH + 0.02;
    r.braking = false;
    if (onGround) {
      // take-off roll: nose-wheel steering, wheel brakes, rotate above JET.rotate m/s
      let fric = 0.4 + (r.gear ? 0 : 6);
      if (r.throttle < 0.02 && (k.s || k.control || I.tDown || I.touch.y > 0.3)) { fric += 14; r.braking = true; }
      r.speed += (thrust - J.drag * r.speed * r.speed) * dt;
      r.speed = Math.max(0, r.speed - fric * dt);
      r.heading += rudder * 0.5 * clamp(r.speed / 8, 0, 1) * (r.speed < 30 ? 1 : 0.3) * dt;
      const wantP = r.speed > J.rotate ? clamp(pl.pitch, 0, 0.3) : 0;
      r.pitch += clamp(wantP - r.pitch, -0.5 * dt, 0.5 * dt);
      r.roll *= Math.pow(0.01, dt);
      if (!r.gear && r.speed > 3) { damage(r, r.speed * 0.8 * dt); if (Math.random() < 0.4) fx.puff(V().copy(o.position).setY(0.3), '#e8d9a8', 0.4, 0.4); }
      if (r.speed > 15) pl.yaw += angDiff(r.heading + Math.PI, pl.yaw) * Math.min(1, dt * 1.5); // keep the view down the runway
      if (r.pitch > 0.03 && r.speed > J.stall) { r.airborne = true; r.sink = 0; G.fx.feed('Airborne — G raises the gear'); }
    } else {
      // flight: the nose chases the camera direction (mouse/drag), with authority from airspeed
      const auth = clamp(r.speed / J.stall, 0.15, 1);
      pl.yaw += rudder * 0.6 * dt;
      const yawErr = angDiff(pl.yaw + Math.PI, r.heading), maxTurn = 0.85 * auth;
      const yawRate = clamp(yawErr * 1.4, -maxTurn, maxTurn);
      r.heading += yawRate * dt;
      r.wantRoll = clamp(-yawRate * 1.4, -1.25, 1.25);
      r.roll += (r.wantRoll - r.roll) * Math.min(1, dt * 3);
      const pErr = pl.pitch - r.pitch;
      r.pitch += clamp(pErr * 1.6, -0.75 * auth, 0.75 * auth) * dt;
      r.pitch = clamp(r.pitch, -1.2, 1.2);
      r.speed += (thrust - J.drag * r.speed * r.speed - GRAV * Math.sin(r.pitch)) * dt;
      r.speed = Math.max(0, r.speed);
      // lift ~ v^2: below stall speed the wings stop carrying the aircraft and the nose drops
      const lf = clamp((r.speed / J.stall) ** 2, 0, 1);
      r.stall = lf < 0.92;
      if (r.stall) { r.sink += GRAV * (1 - lf) * dt; r.pitch -= (1 - lf) * 0.7 * dt; pl.pitch = Math.min(pl.pitch, r.pitch + 0.2); }
      else r.sink *= Math.pow(0.15, dt);
      r.airborne = true;
    }
    if (onGround && !r.airborne) r.stall = false;
    const fwd = fwdOf(r.heading, r.pitch);
    r.vel.copy(fwd).multiplyScalar(r.speed); r.vel.y -= r.sink;
    if (onGround && !r.airborne) r.vel.y = 0;
    o.position.addScaledVector(r.vel, dt);
    // ground contact
    if (o.position.y <= groundH) {
      const vy = r.vel.y;
      if (r.airborne) {
        const ok = r.gear && vy > -7 && Math.abs(r.roll) < 0.45 && r.pitch > -0.12 && !inLake(o.position.x, o.position.z);
        if (!ok) return crash(r, r.gear ? 'Crash landing!' : 'Belly landing — the jet broke apart');
        G.fx.feed(vy > -2.5 ? 'Smooth touchdown' : 'Firm touchdown'); fx.shake = Math.max(fx.shake, clamp(-vy / 10, 0.1, 0.5));
      }
      o.position.y = groundH; r.airborne = false; r.sink = 0; if (r.pitch < 0) r.pitch = 0;
      if (inLake(o.position.x, o.position.z) && r.speed > 2) return crash(r, 'Ditched in the lake');
    }
    // obstacles and terrain
    for (const b of G.solid) if (o.position.y < b.max.y + 1 && b.distanceToPoint(o.position) < 2.5) return crash(r, 'The jet hit a building');
    for (const h of G.world.hills) { const dd = Math.hypot(o.position.x - h.x, o.position.z - h.z); if (dd < h.r && o.position.y < (h.h - 2) * (1 - dd / h.r)) return crash(r, 'The jet flew into a hill'); }
    // soft boundary: steer back toward the combat area
    const out = Math.hypot(o.position.x, o.position.z);
    r.msg = '';
    if (out > MAP.air.jet) { const home = Math.atan2(-o.position.x, -o.position.z); pl.yaw += angDiff(home + Math.PI, pl.yaw) * Math.min(1, dt * 0.8); r.msg = 'Leaving the combat area — turning back'; }
    if (o.position.y > 700) { pl.pitch = Math.min(pl.pitch, -0.1); r.msg = 'Service ceiling'; }
    if (!r.airborne && r.speed > J.rotate && r.pitch < 0.03) r.msg = 'Rotate now — pull up';
    if (!r.airborne && r.speed < 5 && r.throttle < 0.05) r.msg = 'Throttle up to take off';
    o.rotation.set(-r.pitch, r.heading, r.roll);
    o.userData.gear.visible = r.gear;
    // control surfaces follow the stick: ailerons roll, elevators pitch, rudder yaw, flaps on approach
    const u = o.userData, surf = (list, ang) => { for (const s of list || []) s.pivot.rotation[s.axis] = ang * s.sign; };
    surf(u.ailerons, clamp((r.wantRoll ?? 0) - r.roll, -0.35, 0.35));
    surf(u.elevators, clamp(r.pitch - pl.pitch, -0.35, 0.35));
    surf(u.rudder, clamp(rudder * 0.3, -0.3, 0.3));
    surf(u.flaps, r.gear && r.speed < 90 ? 0.3 : 0);
    const fl = o.userData.flame; fl.visible = r.throttle > 0.05 && r.fuel > 0; fl.scale.setScalar(0.4 + r.throttle * 0.8 + Math.random() * 0.15);
    useFuel(r, r.throttle, dt);
  }
  function boat(r, dt, thr, steerIn, t) {
    const d = r.def, o = r.obj, noFuel = r.fuel <= 0;
    if (!noFuel) r.speed += (thr > 0 ? d.acc : d.acc * 0.6) * thr * dt;
    r.speed -= r.speed * 0.45 * dt + Math.sign(r.speed) * Math.min(Math.abs(r.speed), 0.4 * dt);
    r.speed = clamp(r.speed, -d.rev, d.max);
    useFuel(r, thr, dt);
    // the rudder only bites with water flowing past it; the hull slides through turns
    const yawRate = steerIn * d.turn * clamp(Math.abs(r.speed) / 6, 0, 1) * Math.sign(r.speed || 1);
    r.heading += yawRate * dt; r.steer = steerIn;
    r.vel.lerp(fwdOf(r.heading).multiplyScalar(r.speed), Math.min(1, dt * 1.3));
    const np = V().copy(o.position).addScaledVector(r.vel, dt);
    if (blockedAt(r, np)) { crashDamage(r, r.speed); r.speed *= -0.3; r.vel.multiplyScalar(-0.3); } else o.position.copy(np);
    idleBoat(r, t);
    r.obj.rotation.x -= Math.min(0.13, Math.max(0, r.speed) * 0.007);
    r.obj.rotation.z = -yawRate * Math.abs(r.speed) * 0.02;
    o.userData.prop.rotation.z += r.speed * dt * 4;
    if ((r.wakeT -= dt) <= 0 && Math.abs(r.speed) > 4) { r.wakeT = 0.08; fx.puff(V().copy(o.position).addScaledVector(fwdOf(r.heading), -3.4).setY(0.2), '#f4f7f8', 0.35, 0.9, 0.1); }
  }
  function idleBoat(r, t) {
    const o = r.obj;
    o.position.y = 0.05 + Math.sin(t * 1.7 + o.position.x * 0.3) * 0.06;
    o.rotation.set(Math.sin(t * 1.3) * 0.02, r.heading, Math.sin(t * 1.1 + 1) * 0.025);
  }

  // ---------- damage & destruction ----------
  function damage(r, n) {
    if (r.dead) return;
    r.hp -= n; r.hurtT = 0;
    if (r.hp <= 0) destroy(r, `${r.def.name} destroyed`);
  }
  function crash(r, why) { G.fx.feed(why); destroy(r, why); }
  function destroy(r, why) {
    if (r.dead) return;
    r.dead = true;
    const p = V().copy(r.obj.position), mine = G.ride === r;
    G.explode(p, 6, mine ? 0 : 60, r.def.name);
    scene.remove(r.obj); rides.splice(rides.indexOf(r), 1);
    if (mine) {
      stopEngine(); G.ride = null; G.me.holder.visible = true;
      pl.pos.set(p.x, Math.max(0, p.y - 1), p.z); pl.vy = 0;
      if (inLake(pl.pos.x, pl.pos.z, -0.5)) { const L = MAP.lake, a = Math.atan2((pl.pos.z - L.z) / L.rz, (pl.pos.x - L.x) / L.rx); pl.pos.set(L.x + Math.cos(a) * (L.rx + 1), 0, L.z + Math.sin(a) * (L.rz + 1)); }
      if (p.y > 8) pl.chute = true; // bailed out high enough to deploy a chute
      G.fx.banner('Vehicle destroyed!'); G.hurtPlayer(35, true);
    }
  }
  function stopEngine() { engine?.stop(); engine = null; }

  // ---------- enter / exit ----------
  function use() {
    if (pl.dead || G.ended || G.paused) return;
    const r = G.ride;
    if (r) {
      const o = r.obj, air = r.kind === 'heli' || r.kind === 'jet';
      if (air && o.position.y > 6) { // bail out with a parachute
        G.ride = null; stopEngine(); G.me.holder.visible = true;
        pl.pos.copy(o.position).y -= 2; pl.vy = 4; pl.chute = true; r.pilotless = true;
        G.fx.feed('Bailed out — parachute deployed'); tone(300, 0.3, 0.2, 'sawtooth');
        return;
      }
      if (r.kind === 'jet' && r.speed > 8) { G.fx.feed('Slow down before getting out'); return; }
      const side = V(-Math.cos(r.heading), 0, Math.sin(r.heading));
      const cands = [1, -1].map(s => V().copy(o.position).setY(0).addScaledVector(side, s * (r.def.r + 1.2)))
        .concat([1, -1].map(s => V().copy(o.position).setY(0).addScaledVector(fwdOf(r.heading), s * (r.def.r + 3))));
      const spot = cands.find(freeSpot);
      if (!spot) { G.fx.feed(r.kind === 'boat' ? 'Steer to the shore or the dock to get out' : 'No room to get out here'); return; }
      pl.pos.copy(spot); pl.vy = 0; r.speed = 0; r.vel.set(0, 0, 0); r.throttle = 0; r.braking = false;
      G.ride = null; G.me.holder.visible = true; clearTimeout(hideT); G.me.oneShot('exitVehicle', { full: true }); stopEngine(); tone(440, 0.1, 0.15); lights(r);
    } else {
      const n = nearest(); if (!n) return;
      G.ride = n; G.input.release();
      // play the get-in clip (if the character has one) before the soldier disappears into the seat
      const d = G.me.oneShot('enterVehicle', { full: true }); clearTimeout(hideT);
      if (d) { hideT = setTimeout(() => { if (G.ride === n) G.me.holder.visible = false; }, Math.min(1200, d * 1000)); } else G.me.holder.visible = false; pl.reload = 0; pl.crouch = false;
      n.pilotless = false;
      pl.yaw = n.heading + Math.PI; pl.pitch = n.kind === 'jet' ? 0 : -0.12;
      if (n.owner === 'enemy') { n.owner = 'you'; G.fx.feed('Enemy tank captured!'); }
      engine = engineSound(n.model === 'tank' ? 'tank' : n.model);
      tone(660, 0.1, 0.15); G.fx.feed(`${n.kind === 'heli' || n.kind === 'jet' ? 'Flying' : 'Driving'} the ${n.def.name}`);
    }
  }

  // ---------- weapons ----------
  function weapons(r, dt) {
    const d = r.def, o = r.obj, I = G.input;
    r.cd -= dt; r.gcd -= dt;
    if (d.gun && I.firing && r.cd <= 0 && r.onTarget) {
      r.cd = 2.2; const mz = o.userData.muzzle.getWorldPosition(V()), a = G.aimPoint(260);
      fx.tracer(mz, a.point); fx.puff(mz, '#d9d2c0', 0.8, 0.6); fx.muzzle(mz, 1.6); sfx('cannon', 0.9); fx.shake = Math.max(fx.shake, 0.25);
      G.explode(V().copy(a.point).setY(Math.max(0.5, a.point.y)), 5, 160 * r.mul, d.name);
    }
    if (r.kind === 'heli' && r.airborne) {
      const fwd = fwdOf(r.heading);
      if (I.firing && r.gcd <= 0) {
        r.gcd = 0.09; const from = V().copy(o.position).addScaledVector(fwd, 2.4).add(V(0, -1, 0)), a = G.aimPoint(200, 0.02);
        fx.tracer(from, a.point); fx.muzzle(from, 0.5); sfx('smg', 0.35);
        if (a.enemy) G.enemies.hurt(a.enemy, 18 * G.stats.air * r.mul, a.head, d.name); else fx.puff(a.point, '#b7ae98', 0.2, 0.3);
      }
      if (G.rocketReq && r.cd <= 0 && r.rockets > 0) {
        r.cd = 0.5; r.rockets--; const a = G.aimPoint(240), side = r.rockets % 2 ? 1 : -1;
        const from = V().copy(o.position).add(V(-Math.cos(r.heading) * 2.2 * side, -0.5, Math.sin(r.heading) * 2.2 * side));
        G.projectile(from, a.point, 110, 4.5, 120 * G.stats.air * r.mul, d.name);
      }
      if (r.rockets < 8 && (r.rkT += dt) > 6) { r.rkT = 0; r.rockets++; }
    }
    if (r.kind === 'jet') {
      const fwd = fwdOf(r.heading, r.pitch);
      if (I.firing && r.gcd <= 0 && r.airborne) {
        r.gcd = 0.07; const from = V().copy(o.position).addScaledVector(fwd, 7), a = G.aimPoint(500, 0.012, from, fwd);
        fx.tracer(from, a.point); fx.muzzle(from, 0.6); sfx('lmg', 0.3);
        if (a.enemy) G.enemies.hurt(a.enemy, 24 * G.stats.air * r.mul, a.head, d.name); else if (a.dist < 500) fx.puff(a.point, '#b7ae98', 0.3, 0.3);
      }
      if (G.rocketReq && r.cd <= 0 && r.bombs > 0 && r.airborne) {
        r.cd = 0.6; r.bombs--; G.bomb(V().copy(o.position).add(V(0, -1.2, 0)), V().copy(r.vel), 7, 170 * G.stats.air * r.mul, d.name);
        G.fx.feed(`Bomb away · ${r.bombs} left`);
      }
      if (!r.airborne && r.speed < 2 && r.bombs < 6) { r.rkT += dt; if (r.rkT > 2) { r.rkT = 0; r.bombs++; } }
    }
    G.rocketReq = false;
  }

  // ---------- per-frame ----------
  function update(dt, t) {
    const r = G.ride, I = G.input, k = I.keys;
    if (r && !pl.dead && !G.ended) {
      const thr = (k.w ? 1 : 0) - (k.s ? 1 : 0) - I.touch.y;
      const steer = (k.a ? 1 : 0) - (k.d ? 1 : 0) - I.touch.x;
      r.hurtT += dt;
      if (r.kind === 'car') car(r, dt, thr, steer, !!k[' ']);
      else if (r.kind === 'tank') tank(r, dt, thr, steer);
      else if (r.kind === 'heli') heli(r, dt, I);
      else if (r.kind === 'jet') jet(r, dt, I);
      else if (r.kind === 'boat') boat(r, dt, thr, steer, t);
      if (G.ride !== r) return; // destroyed this frame
      weapons(r, dt);
      r.refuelling = refuel(r, dt);
      if (r.hurtT > 6 && r.hp < r.max) r.hp = Math.min(r.max, r.hp + dt * 4);
      pl.pos.copy(r.obj.position).setY(0);
      pl.moving = Math.abs(r.speed) > 1;
      const load = r.kind === 'jet' ? r.throttle : r.kind === 'heli' ? r.rotor * (0.6 + Math.min(1, r.speed / 30) * 0.4) : Math.min(1, Math.abs(r.speed) / (r.def.max || 20)) * 0.8 + Math.abs(thr) * 0.2;
      engine?.set(load, r.fuel > 0 || (r.kind === 'heli' && r.rotor > 0.05));
    }
    // everything nobody is driving
    for (const q of rides.slice()) {
      if (q === G.ride) { lights(q); continue; }
      const o = q.obj;
      if (q.kind === 'heli') {
        q.rotor = Math.max(0, q.rotor - dt * 0.25);
        if (o.position.y > 1.41) { q.vy -= GRAV * (q.pilotless ? 1 : 0.4) * dt; o.position.addScaledVector(q.vel, dt); o.position.y += q.vy * dt; q.vel.multiplyScalar(Math.pow(0.6, dt)); if (o.position.y <= 1.4) { if (q.vy < -8) { destroy(q, `${q.def.name} crashed`); continue; } o.position.y = 1.4; q.vy = 0; } }
      } else if (q.kind === 'jet' && q.airborne) {
        q.throttle = 0; q.pitch = Math.max(-0.9, q.pitch - dt * 0.3); q.speed = Math.max(20, q.speed - dt * 6);
        o.position.addScaledVector(fwdOf(q.heading, q.pitch), q.speed * dt); o.rotation.set(-q.pitch, q.heading, q.roll += dt * 0.4);
        if (o.position.y <= JET.gearH) { destroy(q, `${q.def.name} crashed`); continue; }
      } else if (q.kind === 'boat') idleBoat(q, t);
      else if (q.kind === 'jet') o.userData.flame.visible = false;
      if (q.speed && q.kind !== 'jet' && q.kind !== 'heli') q.speed = 0;
      lights(q);
    }
    for (const q of rides) {
      if (q.kind === 'heli') { o2(q).rotor.rotation.y += dt * 30 * q.rotor; o2(q).tail.rotation.x += dt * 45 * q.rotor; }
      if (q.hp < q.max * 0.35 && (q.smokeT -= dt) <= 0) { q.smokeT = 0.15; fx.puff(V().copy(q.obj.position).setY(q.obj.position.y + 1.5), '#2d2a27', 0.5, 1.4, 1.5); }
    }
  }
  const o2 = q => q.obj.userData;

  function toggleGear() {
    const r = G.ride; if (r?.kind !== 'jet') return;
    if (!r.airborne) { G.fx.feed('Gear stays down on the ground'); return; }
    r.gear = !r.gear; tone(r.gear ? 520 : 380, 0.15, 0.15); G.fx.feed(r.gear ? 'Gear down' : 'Gear up');
  }
  function cycleCam() { camMode = camMode === 'chase' ? 'cockpit' : 'chase'; G.fx.feed(camMode === 'chase' ? 'Chase camera' : 'Cockpit camera'); }

  // HUD panel for the current vehicle
  function info() {
    const r = G.ride; if (!r) return '';
    const kmh = Math.round(Math.abs(r.kind === 'heli' ? r.vel.length() : r.speed) * 3.6);
    const row = (a, b, warn) => `<div${warn ? ' class="warn"' : ''}><span>${a}</span><b>${b}</b></div>`;
    let h = row('Speed', `${kmh} km/h`);
    if (r.kind === 'heli' || r.kind === 'jet') h += row('Altitude', `${Math.round(r.obj.position.y - (r.kind === 'jet' ? JET.gearH : 1.4))} m`);
    if (r.kind === 'jet') h += row('Throttle', `${Math.round(r.throttle * 100)}%`) + row('Gear', r.gear ? 'DOWN' : 'UP', !r.gear && r.obj.position.y < 30) + (r.stall && r.airborne ? row('STALL', 'speed up', true) : '');
    if (r.kind === 'heli') h += row('Rotor', `${Math.round(r.rotor * 100)}%`, r.rotor < 0.85);
    if (r.kind === 'tank') h += row('Turret', r.onTarget ? 'on target' : 'traversing', !r.onTarget);
    h += row('Fuel', r.refuelling ? `${Math.round(r.fuel)}% ⛽` : `${Math.round(r.fuel)}%`, r.fuel < 15);
    if (r.msg) h += row(r.msg, '', true);
    return h;
  }

  return {
    rides, DEF, JET, use, update, nearest, damage, destroy, toggleGear, cycleCam, info, stopEngine,
    get camMode() { return camMode; },
    fwdOf,
  };
}
