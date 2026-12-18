// Call-in support (keys 1–4): supply truck, AI tank, gunship orbit and an air strike.
import * as THREE from 'three';
import { sfx, tone } from './engine.js';
import * as M from './models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);
const COOLDOWN = { truck: 30, tank: 55, heli: 50, jet: 70 };
const LABEL = { truck: 'Supply', tank: 'Tank', heli: 'Gunship', jet: 'Air strike' };
const ARIA = { truck: 'Supply truck', tank: 'Tank', heli: 'Gunship', jet: 'Air strike' };

export function createSupport(G) {
  const { scene, stats, profile, fx, pl } = G;
  const owned = ['truck', 'tank', 'heli', 'jet'].filter(id => profile.vehicles[id] !== undefined);
  const cd = {}; owned.forEach(id => (cd[id] = 0));
  const lvlMul = id => 1 + 0.2 * (profile.vehicles[id] || 0);
  const nearestEnemy = (p, max = 1e9) => { let b = null, bd = max; for (const e of G.enemies.list) if (!e.dead) { const d = e.o.position.distanceTo(p); if (d < bd) { bd = d; b = e; } } return b; };
  const enemyCentre = () => { const live = G.enemies.list.filter(e => !e.dead); if (!live.length) return V(0, 0, -55); const c = V(); live.forEach(e => c.add(e.o.position)); return c.divideScalar(live.length); };

  function call(i) {
    const id = owned[i]; if (!id || cd[id] > 0 || G.paused || G.ended) return;
    cd[id] = COOLDOWN[id] * stats.cd; tone(520, 0.2, 0.2, 'square');
    const fwd = V(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw));
    if (id === 'truck') {
      const t = M.makeVehicle('truck'); const start = V().copy(pl.pos).setY(0).addScaledVector(fwd, -40); t.position.copy(start); scene.add(t);
      const stop = V().copy(pl.pos).setY(0).addScaledVector(fwd, -6); let st = 'in', wait = 0; fx.feed('Supply truck en route');
      G.units.push(dt => {
        if (st === 'in') {
          const d = V().subVectors(stop, t.position); t.lookAt(stop);
          if (d.length() < 0.5) {
            st = 'wait'; pl.hp = Math.min(stats.maxHp, pl.hp + 60 * lvlMul(id)); G.player.resupply();
            if (G.ride) { G.ride.fuel = 100; G.ride.hp = Math.min(G.ride.max, G.ride.hp + 120); }
            fx.feed(G.ride ? 'Resupplied: health, ammo, fuel and repairs' : 'Resupplied: health and ammo'); tone(990, 0.2);
          } else t.position.addScaledVector(d.normalize(), Math.min(14 * dt, d.length()));
        } else if (st === 'wait') { if ((wait += dt) > 2) st = 'out'; }
        else { t.position.addScaledVector(V().subVectors(start, t.position).normalize(), 16 * dt); t.lookAt(start); if (t.position.distanceTo(start) < 1) { scene.remove(t); return false; } }
        return true;
      });
    }
    if (id === 'tank') {
      const t = M.makeVehicle('tank'); t.position.copy(pl.pos).setY(0).addScaledVector(fwd, -10).add(V(5, 0, 0)); scene.add(t);
      let life = 20, c = 1.5; fx.feed('Battle tank deployed');
      G.units.push(dt => {
        life -= dt; c -= dt; const e = nearestEnemy(t.position, 90);
        if (e) {
          const to = V().subVectors(e.o.position, t.position); const d = to.length();
          const want = Math.atan2(to.x, to.z); t.rotation.y += (want - t.rotation.y) * Math.min(1, dt * 1.5);
          if (d > 28) { const np = V().copy(t.position).add(V(Math.sin(t.rotation.y), 0, Math.cos(t.rotation.y)).multiplyScalar(6 * dt)); if (!G.solid.some(b => b.distanceToPoint(np) < 3)) t.position.copy(np); }
          if (c <= 0 && !G.blocked(V().copy(t.position).setY(2), V().copy(e.o.position).setY(1.2), 1)) {
            c = 1.8; const mz = t.userData.muzzle.getWorldPosition(V()); fx.tracer(mz, e.o.position, false); sfx('cannon', 0.8); fx.puff(mz, '#c8c0b0', 0.6, 0.5); fx.muzzle(mz, 1.5);
            G.explode(V().copy(e.o.position).setY(0.6), 4.5, 95 * lvlMul(id), 'Tank');
          }
        }
        if (life <= 0) { scene.remove(t); return false; }
        return true;
      });
    }
    if (id === 'heli') {
      const h = M.makeVehicle('heli'); h.position.set(pl.pos.x, 30, pl.pos.z + 60); scene.add(h);
      let life = 16, ang = 0, c = 0, rk = 2; fx.feed('Gunship on station');
      G.units.push(dt => {
        life -= dt; h.userData.rotor.rotation.y += dt * 25; h.userData.tail.rotation.x += dt * 40;
        const ctr = enemyCentre(); ang += dt * 0.5;
        const want = life > 0 ? V(ctr.x + Math.cos(ang) * 20, 17, ctr.z + Math.sin(ang) * 20) : V(h.position.x, 40, h.position.z + 200);
        h.position.addScaledVector(V().subVectors(want, h.position), Math.min(1, dt * 0.8));
        const look = life > 0 ? ctr : want; h.rotation.y = Math.atan2(look.x - h.position.x, look.z - h.position.z); h.rotation.x = 0.15;
        c -= dt; rk -= dt;
        const e = nearestEnemy(h.position, 60);
        if (e && life > 0) {
          if (c <= 0) { c = 0.12; const from = V().copy(h.position).add(V(0, -1, 0)); fx.tracer(from, V().copy(e.o.position).setY(1.1), false); G.enemies.hurt(e, 14 * stats.air * lvlMul(id), false, 'Gunship'); sfx('smg', 0.3); }
          if (rk <= 0) { rk = 2.5; G.explode(V().copy(e.o.position).setY(0.4), 3.5, 70 * stats.air * lvlMul(id), 'Gunship'); }
        }
        if (life < -6) { scene.remove(h); return false; }
        return true;
      });
    }
    if (id === 'jet') {
      const j = M.makeVehicle('jet'); j.userData.gear.visible = false; const c = enemyCentre();
      j.position.set(c.x, 38, 160); j.rotation.y = Math.PI; scene.add(j);
      let dropped = 0; fx.feed('Air strike inbound'); tone(200, 1.2, 0.15, 'sawtooth');
      G.units.push(dt => {
        j.position.z -= 95 * dt; j.userData.flame.scale.setScalar(0.8 + Math.random() * 0.4);
        if (j.position.z < c.z + 25 && dropped < 8) { dropped++; G.bomb(V().copy(j.position).add(V((Math.random() - 0.5) * 6, -1, 0)), V(0, 0, -60), 7, 170 * stats.air * lvlMul(id), 'Striker'); }
        if (j.position.z < -260) { scene.remove(j); return false; }
        return true;
      });
    }
  }
  $('hSup').innerHTML = ['truck', 'tank', 'heli', 'jet'].map((id, i) =>
    `<button class="sup" data-s="${id}" ${owned.includes(id) ? '' : 'disabled'} aria-label="${ARIA[id]}"><b>${i + 1}</b><span>${LABEL[id]}</span><i></i></button>`).join('');
  const btns = [...document.querySelectorAll('#hSup .sup')];
  btns.forEach(b => { const go = e => { e.preventDefault(); e.stopPropagation(); call(owned.indexOf(b.dataset.s)); }; b.addEventListener('pointerdown', go); b.addEventListener('touchstart', go, { passive: false }); });
  return {
    call, owned,
    update(dt) { for (const id in cd) cd[id] = Math.max(0, cd[id] - dt); },
    hud() { btns.forEach(b => { const id = b.dataset.s; if (!owned.includes(id)) return; const k = cd[id] / (COOLDOWN[id] * stats.cd); b.querySelector('i').style.height = (k * 100) + '%'; b.classList.toggle('ready', k <= 0); }); },
  };
}
