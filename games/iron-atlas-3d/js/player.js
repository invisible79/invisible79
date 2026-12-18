// The player soldier on foot: movement, jump, crouch, parachute, two weapon slots
// with reserve ammo, recoil, footsteps and hitscan shooting.
import * as THREE from 'three';
import { sfx, tone } from './engine.js';
import { MAP, inLake, onDock } from './world.js';
import * as M from './models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPlayer(G) {
  const { stats, profile, fx, me } = G;
  const pl = G.pl;
  // weapon slots from the loadout (primary 1, optional primary 2, sidearm), with attachments applied
  const slots = stats.loadout.map(b => {
    const w = b.w, full = w.reserveMags ? w.reserveMags * b.mag : b.mag * (w.cat === 'pistol' ? 5 : 4);
    return { b, w, dmg: b.dmg, reload: b.reload, cap: b.mag, mag: b.mag, reserve: full, full };
  });
  if (slots.length === 1) slots[0].reserve = slots[0].full = slots[0].cap * 6;
  let slot = 0, swapT = 0, stepT = 0, recoilDebt = 0;
  Object.assign(pl, { vy: 0, crouch: false, crouchK: 0, chute: false, reload: 0, cd: 0 });
  const cur = () => slots[slot];

  // parachute canopy (shown while descending after a bail-out)
  const chute = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), M.mat('#5d6b45', 0.9, 0, { side: THREE.DoubleSide }));
  canopy.position.y = 4.2; canopy.scale.y = 0.55; chute.add(canopy);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([[-2.6, 0], [2.6, 0], [0, -2.6], [0, 2.6]].flatMap(([x, z]) => [V(0, 1.6, 0), V(x, 4.4, z)])), new THREE.LineBasicMaterial({ color: '#333' }));
  chute.add(lines); chute.visible = false; G.scene.add(chute);

  function reload() {
    const s = cur();
    if (G.ride || pl.reload > 0 || s.mag === s.cap || swapT > 0) return;
    if (s.reserve <= 0) { fx.feed('No reserve ammo — call the supply truck (1)'); sfx('click'); return; }
    pl.reload = s.reload; sfx('reload');
    const d = me.clipDuration('reload'); if (d) me.oneShot('reload', { speed: d / s.reload }); // stretch the clip to the reload time
  }
  function swap() {
    if (G.ride || slots.length < 2 || swapT > 0) return;
    slot = (slot + 1) % slots.length; pl.reload = 0; swapT = 0.45;
    equipCur(); sfx('reload', 0.6); me.oneShot('swap');
  }
  function jump() {
    if (G.ride || pl.dead || pl.chute) return;
    if (pl.crouch) { pl.crouch = false; return; }
    if (pl.pos.y <= 0.001) { pl.vy = 5.4; sfx('step', 1.4); me.oneShot('jump', { full: true }); }
  }
  function crouch() { if (!G.ride && !pl.chute && pl.pos.y <= 0.01) pl.crouch = !pl.crouch; }
  function resupply() { for (const s of slots) { s.reserve = s.full; s.mag = s.cap; } pl.reload = 0; }
  function equipCur() { const b = cur().b; me.equip(b.w.id, { fit: b.fit, skin: b.skin }); }
  equipCur();

  const tmp = V(), tmp2 = V(), aimDir = V();
  function shoot() {
    const s = cur(), W = s.w;
    const b = s.b;
    s.mag--; pl.cd = 1 / W.rate;
    sfx(b.quiet ? 'sup' : W.snd, 0.9);
    const camDir = G.camera.getWorldDirection(V());
    const origin = V().copy(G.camera.position).addScaledVector(camDir, G.camDist + 0.3);
    me.muzzleWorld(tmp); me.oneShot('fire');
    if (b.quiet) fx.puff(tmp, '#9a978f', 0.05, 0.25); else fx.muzzle(tmp, W.cat === 'pistol' ? 0.3 : 0.45);
    G.enemies.alertNear?.(pl.pos, b.quiet ? 12 : 110);   // gunfire gives your position away unless suppressed
    if (W.blast) { // rocket launcher: a real projectile with splash damage
      const aim = G.aimPoint(W.range * 1.5, W.spread);
      G.projectile(tmp.clone(), aim.point, 75, W.blast, s.dmg, 'player');
      kick(b.recoil); if (s.mag <= 0) reload(); return;
    }
    const pellets = W.pellets || 1;
    const spread = W.spread * (G.input.aiming ? 0.35 * b.aimSpread : 1) * (pl.moving ? 1.6 * b.moveSpread : 1) * (pl.crouch ? 0.7 : 1) * (pl.pos.y > 0.05 ? 2.5 : 1);
    let any = false;
    for (let p = 0; p < pellets; p++) {
      aimDir.copy(camDir).add(V((Math.random() - 0.5) * 2 * spread, (Math.random() - 0.5) * 2 * spread, (Math.random() - 0.5) * 2 * spread)).normalize();
      const ray = new THREE.Ray(origin, aimDir), max = b.range * 1.6;
      let best = max, hitE = null, head = false; const hp = V();
      for (const bx of G.boxes) if (ray.intersectBox(bx, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; hp.copy(tmp2); } }
      for (const e of G.enemies.list) {
        if (e.dead) continue; const c = e.o.position;
        const body = new THREE.Box3(V(c.x - 0.32, 0, c.z - 0.32), V(c.x + 0.32, 1.55, c.z + 0.32));
        const hd = new THREE.Box3(V(c.x - 0.16, 1.55, c.z - 0.16), V(c.x + 0.16, 1.88, c.z + 0.16));
        for (const [bx, isHead] of [[hd, true], [body, false]]) if (ray.intersectBox(bx, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; hitE = e; head = isHead; hp.copy(tmp2); } }
      }
      if (ray.intersectPlane(G.groundPlane, tmp2)) { const d = origin.distanceTo(tmp2); if (d < best) { best = d; hitE = null; hp.copy(tmp2); } }
      if (best >= max) hp.copy(origin).addScaledVector(aimDir, max);
      if (p < 3) fx.tracer(tmp, hp);
      if (hitE) { G.enemies.hurt(hitE, s.dmg * (head ? 2 : 1) * (best > b.range ? 0.5 : 1), head); any = true; fx.puff(hp, '#7a1f1a', 0.08, 0.25); }
      else if (best < max) fx.puff(hp, inLake(hp.x, hp.z) ? '#dfe9ee' : '#b7ae98', 0.12, 0.35);
    }
    if (any) { const h = document.getElementById('hHit'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); sfx('hit'); }
    // recoil: kick up with a little sideways wander, most of it recovers
    kick(b.recoil);
    if (s.mag <= 0) reload();
  }
  function kick(r) {
    const k = r * (G.input.aiming ? 0.6 : 1) * (pl.crouch ? 0.7 : 1);
    pl.pitch = clamp(pl.pitch + k, -0.8, 0.55); pl.yaw += (Math.random() - 0.5) * k * 0.6; recoilDebt += k * 0.7;
  }

  function update(dt, sprintKey) {
    const I = G.input, k = I.keys, s = cur(), W = s.w;
    let sprint = false;
    // recoil recovery
    if (recoilDebt > 0) { const r = Math.min(recoilDebt, dt * 0.25); pl.pitch -= r; recoilDebt -= r; }
    if (!G.ride) {
      const kx = (k.d ? 1 : 0) - (k.a ? 1 : 0) + I.touch.x, kz = (k.s ? 1 : 0) - (k.w ? 1 : 0) + I.touch.y;
      const mv = V(kx, 0, kz), ml = Math.min(1, mv.length());
      const alive = !pl.dead && !G.ended;
      pl.moving = ml > 0.1 && alive;
      sprint = sprintKey && !I.aiming && kz < 0 && !pl.chute;
      if (sprint && pl.crouch) pl.crouch = false;
      const air = pl.pos.y > 0.001 || pl.vy > 0;
      if (pl.moving) {
        mv.normalize().multiplyScalar(ml).applyAxisAngle(V(0, 1, 0), pl.yaw);
        const sp = pl.chute ? 5 : (sprint ? 7.2 : I.aiming ? 2.4 : 4.6) * stats.speed * (pl.crouch ? 0.5 : 1) * (G.equip?.speedMul() ?? 1);
        const prev = V().copy(pl.pos);
        pl.pos.addScaledVector(mv, sp * dt);
        if (pl.pos.y < 2.5) for (const b of G.solid) { // push out of obstacles
          if (pl.pos.y > b.max.y) continue;
          const cx = clamp(pl.pos.x, b.min.x, b.max.x), cz = clamp(pl.pos.z, b.min.z, b.max.z);
          const dx = pl.pos.x - cx, dz = pl.pos.z - cz, d = Math.hypot(dx, dz);
          if (d < 0.4) { if (d > 1e-4) { pl.pos.x = cx + dx / d * 0.4; pl.pos.z = cz + dz / d * 0.4; } else pl.pos.z += 0.4; }
        }
        if (inLake(pl.pos.x, pl.pos.z, -1.2) && !onDock(pl.pos.x, pl.pos.z) && pl.pos.y < 1) { pl.pos.x = prev.x; pl.pos.z = prev.z; }
        pl.pos.x = clamp(pl.pos.x, -MAP.foot.x, MAP.foot.x); pl.pos.z = clamp(pl.pos.z, -MAP.foot.z, MAP.foot.z);
        if (!air) {
          me.play(pl.crouch ? 'crouchWalk' : sprint ? 'sprint' : ml > 0.6 && !I.aiming ? 'run' : 'walk');
          me.setTimeScale(sprint ? 1.1 : I.aiming || pl.crouch ? 0.7 : 1);
          if ((stepT -= dt) <= 0) { stepT = sprint ? 0.32 : pl.crouch ? 0.6 : 0.45; sfx('step', pl.crouch ? 0.4 : 0.8); }
        }
      } else if (!air) { me.play(pl.crouch ? 'crouchIdle' : 'idle'); me.setTimeScale(1); }
      // vertical: jump arc, parachute descent, fall damage
      if (air) {
        pl.vy -= (pl.chute ? 4 : 15) * dt;
        if (pl.chute) pl.vy = Math.max(pl.vy, -5);
        pl.pos.y += pl.vy * dt;
        if (pl.chute) me.play('idle');
        if (pl.pos.y <= 0) {
          if (!pl.chute && pl.vy < -12) G.hurtPlayer((-pl.vy - 12) * 6, true);
          if (pl.chute) fx.feed('Landed');
          if (inLake(pl.pos.x, pl.pos.z, -0.5) && !onDock(pl.pos.x, pl.pos.z)) { // swim to shore
            const L = MAP.lake, a = Math.atan2((pl.pos.z - L.z) / L.rz, (pl.pos.x - L.x) / L.rx);
            pl.pos.x = L.x + Math.cos(a) * (L.rx + 1); pl.pos.z = L.z + Math.sin(a) * (L.rz + 1); sfx('splash');
          }
          pl.pos.y = 0; pl.vy = 0; pl.chute = false; sfx('step', 1.2);
        }
      }
      chute.visible = pl.chute;
      if (pl.chute) { chute.position.copy(pl.pos); chute.rotation.y = pl.yaw; }
    } else chute.visible = false;
    pl.crouchK += ((pl.crouch && !G.ride ? 1 : 0) - pl.crouchK) * Math.min(1, dt * 10);
    if (!G.ride) { me.holder.position.copy(pl.pos); me.holder.rotation.y = pl.yaw + Math.PI; } // in a vehicle the body stays where it got in (hidden after the get-in clip)
    me.mixer.update(dt);
    me.pose(pl.crouchK);
    // weapon timers
    pl.cd -= dt; pl.hurtT += dt;
    if (swapT > 0) swapT -= dt;
    if (pl.reload > 0) { pl.reload -= dt; if (pl.reload <= 0) { pl.reload = 0; const take = Math.min(s.reserve, s.cap - s.mag); s.mag += take; s.reserve -= take; } }
    if (!G.ride && I.firing && !sprint && !pl.chute && pl.cd <= 0 && s.mag > 0 && pl.reload <= 0 && swapT <= 0 && !pl.dead && !G.ended) shoot();
    if (!G.ride && I.firing && s.mag <= 0 && s.reserve <= 0 && pl.cd <= 0) { pl.cd = 0.4; sfx('click'); }
    if (pl.hurtT > 5 && pl.hp < stats.maxHp && !pl.dead) pl.hp = Math.min(stats.maxHp, pl.hp + dt * 6);
    return sprint;
  }
  return { slots, get slot() { return cur(); }, get busy() { return pl.reload > 0 || swapT > 0; }, reload, swap, jump, crouch, resupply, update, chute };
}
