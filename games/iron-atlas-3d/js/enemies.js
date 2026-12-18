// Enemy soldiers: waves, patrol routes, cover use, flanking, suppression and vehicle dodging.
import * as THREE from 'three';
import { makeSoldier, sfx, tone } from './engine.js';
import { inLake } from './world.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PATROL = [[-20, -45], [20, -45], [22, -68], [-20, -70], [0, -78], [0, -40]];

export function createEnemies(G) {
  const { scene, target, profile, fx } = G;
  const list = [];
  const diff = target.diff, hpMul = 1 + 0.25 * (diff - 1) + 0.03 * (profile.level - 1);
  const barBg = new THREE.SpriteMaterial({ color: '#000000', opacity: 0.55, transparent: true, depthTest: false });
  // cover points: low obstacles (sandbags, crates, barrels) you can crouch behind
  const cover = G.boxes.filter(b => b.max.y > 0.6 && b.max.y < 1.7);

  function spawn(x, z, role = 'rifle') {
    const s = makeSoldier({ tint: '#d9a48c', role: 'enemy' });
    s.equip(diff >= 3 && Math.random() < 0.3 ? 'lmg' : 'ar'); s.armor(Math.min(5, diff + (Math.random() < 0.5 ? 1 : 0)), diff);
    s.holder.position.set(x, 0, z); scene.add(s.holder);
    const bg = new THREE.Sprite(barBg); bg.scale.set(0.9, 0.09, 1); bg.position.y = 2.15; bg.renderOrder = 9;
    const fill = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ff4a3d', depthTest: false })); fill.center.set(0, 0.5); fill.scale.set(0.86, 0.06, 1); fill.position.set(-0.43, 2.15, 0); fill.renderOrder = 10;
    s.holder.add(bg, fill);
    const e = {
      s, o: s.holder, hp: 100 * hpMul, max: 100 * hpMul, dead: false, deadT: 0, role,
      cd: 1 + Math.random() * 2, burst: 0, los: false, alert: false, think: Math.random() * 0.4,
      goal: V(x, 0, z), patrol: Math.floor(Math.random() * PATROL.length), cover: null, coverT: 0, side: Math.random() < 0.5 ? 1 : -1, dodge: 0,
      fill, bg,
    };
    list.push(e);
    return e;
  }
  function hurt(e, n, head, src = 'you') {
    if (e.dead) return;
    e.hp -= n; e.alert = true; e.coverT = 0; if (e.hp > 0) e.s.oneShot('hit'); fx.dmgNum(V().copy(e.o.position).setY(head ? 2 : 1.4), n, head);
    if (e.hp <= 0) {
      e.dead = true; e.deadT = 0; G.kills++; if (head) G.heads++;
      e.s.play('idle', 0.1); e.bg.visible = e.fill.visible = false;
      fx.feed(`${src === 'you' ? profile.name : src} ✕ enemy soldier${head ? ' · headshot' : ''}`);
      tone(head ? 880 : 660, 0.12, 0.15, 'triangle');
      // squad reacts: nearby allies become alert and seek cover
      for (const o of list) if (!o.dead && o.o.position.distanceTo(e.o.position) < 25) { o.alert = true; o.coverT = 0; }
    }
    e.fill.scale.x = 0.86 * Math.max(0, e.hp / e.max);
  }
  const free = p => !G.solid.some(b => b.distanceToPoint(V(p.x, 0.5, p.z)) < 0.45) && !inLake(p.x, p.z, 1);
  // best cover box between this enemy and the threat, within 16 m
  function findCover(e, threat) {
    let best = null, bd = 16;
    for (const b of cover) {
      const c = b.getCenter(V()).setY(0), away = V().subVectors(c, threat).setY(0).normalize();
      const size = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
      const spot = V().copy(c).addScaledVector(away, size + 0.75);
      const d = spot.distanceTo(e.o.position);
      if (d < bd && free(spot) && list.every(o => o === e || o.dead || !o.cover || o.cover.distanceTo(spot) > 1.4)) { bd = d; best = spot; }
    }
    return best;
  }
  function step(e, to, speed, dt) {
    const pos = e.o.position, dir = V().subVectors(to, pos).setY(0);
    if (dir.lengthSq() < 0.04) return false;
    dir.normalize();
    let np = V().copy(pos).addScaledVector(dir, speed * dt);
    if (!free(np)) { // slide around obstacles, picking the open side
      const side = V(-dir.z, 0, dir.x).multiplyScalar(e.side);
      np = V().copy(pos).addScaledVector(side, speed * dt);
      if (!free(np)) { e.side = -e.side; return true; }
    }
    pos.copy(np);
    e.s.play(speed > 2 ? 'run' : 'walk');
    e.o.rotation.y = Math.atan2(dir.x, dir.z);
    return true;
  }

  function update(dt) {
    const { pl } = G, ride = G.ride;
    const chest = ride ? V().copy(ride.obj.position).setY(ride.kind === 'heli' || ride.kind === 'jet' ? ride.obj.position.y : 1.6) : V(pl.pos.x, pl.pos.y + (pl.crouch ? 0.9 : 1.3), pl.pos.z);
    const threat = V(chest.x, 0, chest.z);
    const firing = list.filter(e => !e.dead && e.firing).length; // suppression from squad-mates lets others move
    for (const e of list) {
      e.s.mixer.update(dt);
      if (e.dead) {
        e.deadT += dt;
        e.o.rotation.x = -Math.min(1, e.deadT * 2.5) * Math.PI / 2 * 0.98;
        if (e.deadT > 4) e.o.position.y -= dt * 0.6;
        if (e.deadT > 6 && e.o.parent) scene.remove(e.o);
        continue;
      }
      if (pl.dead || G.ended) { e.s.play('idle'); e.firing = false; continue; }
      if (e.stunT > 0) { // blinded by a flashbang: stagger in place, no shooting
        e.stunT -= dt; e.firing = false; e.s.play('idle'); e.o.rotation.y += Math.sin(e.stunT * 9) * dt * 2;
        if (e.stunT <= 0) { e.alert = true; e.think = 0; }
        continue;
      }
      const pos = e.o.position, to = V().subVectors(threat, pos), d = to.length();
      // staggered decision making
      if ((e.think -= dt) <= 0) {
        e.think = 0.3 + Math.random() * 0.25;
        e.los = !G.blocked(V().copy(pos).setY(1.5), chest) && !G.equip?.smokeBlocks(V().copy(pos).setY(1.5), chest);
        if ((d < 70 && e.los) || d < 25) e.alert = true;
        if (e.alert && !e.cover && (e.role === 'rifle' || e.hp < e.max * 0.6) && d < 45) e.cover = findCover(e, threat);
        if (e.cover && (e.cover.distanceTo(threat) < 4 || (e.coverT > 6 && Math.random() < 0.3))) e.cover = null; // flushed out, or reposition
        // dodge a vehicle bearing down on us
        e.dodge = 0;
        for (const r of G.vehicles.rides) {
          if (Math.abs(r.speed) < 4 || r.obj.position.y > 3) continue;
          const rel = V().subVectors(pos, r.obj.position).setY(0), dist = rel.length();
          if (dist < 14 && G.vehicles.fwdOf(r.heading).multiplyScalar(Math.sign(r.speed)).dot(rel.normalize()) > 0.75) e.dodge = 1;
        }
      }
      let moved = false;
      e.firing = false;
      if (e.dodge) {
        moved = step(e, V().copy(pos).add(V(-to.z, 0, to.x).normalize().multiplyScalar(4 * e.side)), 5.5, dt);
      } else if (!e.alert) {
        const wp = PATROL[e.patrol];
        if (!step(e, V(wp[0], 0, wp[1]), 1.3, dt) || pos.distanceTo(V(wp[0], 0, wp[1])) < 1.5) e.patrol = (e.patrol + 1) % PATROL.length;
        moved = true;
      } else if (e.cover && pos.distanceTo(e.cover) > 0.6) {
        moved = step(e, e.cover, 4, dt);
      } else if (e.role === 'flank' && d > 14 && !e.flanked) {
        // swing wide to the side of the player before engaging
        const sideP = V().copy(threat).add(V(-to.z, 0, to.x).normalize().multiplyScalar(18 * e.side));
        moved = step(e, sideP, 3.6, dt);
        if (pos.distanceTo(sideP) < 3) e.flanked = true;
      } else if (!(e.los && d < 40)) {
        moved = step(e, threat, firing > 1 ? 3.8 : 3.2, dt); // advance (faster while squad-mates suppress)
      }
      if (e.cover && pos.distanceTo(e.cover) <= 0.6) e.coverT += dt;
      if (!moved) e.o.rotation.y = Math.atan2(to.x, to.z);
      // shooting
      if (e.alert && e.los && d < 42 && !e.dodge) {
        if (!moved) e.s.play('idle');
        e.cd -= dt;
        if (e.cd <= 0) {
          e.burst++; e.cd = e.burst % 3 === 0 ? 1.1 + Math.random() : 0.18; e.firing = true;
          const acc = (0.22 + 0.08 * diff) * clamp(1.1 - d / 60, 0.2, 1) * (pl.moving ? 0.6 : 1) * (pl.crouch && !ride ? 0.7 : 1) * (moved ? 0.6 : 1);
          const from = V().copy(pos).setY(1.45).addScaledVector(to.clone().normalize(), 0.6);
          const hit = Math.random() < acc * (ride ? 1.4 : 1);
          const end = hit ? chest.clone() : chest.clone().add(V((Math.random() - 0.5) * 3, (Math.random() - 0.3) * 2, (Math.random() - 0.5) * 3));
          fx.tracer(from, end, true); fx.muzzle(from, 0.3); sfx('enemy', clamp(1 - d / 80, 0.15, 0.8));
          if (hit) G.hurtPlayer(5 + 2.5 * diff);
        }
      }
    }
  }
  // gunfire is heard: unsuppressed shots alert enemies far away, suppressed ones only close by
  function alertNear(p, r) { for (const e of list) if (!e.dead && !e.alert && e.o.position.distanceTo(p) < r) { e.alert = true; e.think = Math.min(e.think, 0.2); } }
  return { list, spawn, hurt, update, alertNear, alive: () => list.filter(e => !e.dead).length };
}
