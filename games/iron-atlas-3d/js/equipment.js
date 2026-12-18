// Throwables (frag, smoke, flash, molotov), medical items and boosts used in battle.
// Counts come from the profile; what is used is reported back at the end of the battle.
import * as THREE from 'three';
import { sfx, tone } from './engine.js';
import { ITEMS, THROW_ORDER } from './data.js';
import { inLake } from './world.js';
import * as M from './models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);

function softTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createEquipment(G) {
  const { scene, fx, pl, stats } = G;
  const have = { ...stats.items }, used = {};
  let sel = THROW_ORDER.find(k => have[k] > 0) || 'frag', throwCd = 0, use = null, boost = 0;
  const live = [], smokes = [], fires = [];
  const smokeTex = softTex('#d8dadcff', '#d8dadc00'), fireTex = softTex('#fff2b0ff', '#ff5a0000');

  // ---------- throwing ----------
  function cycle() {
    const avail = THROW_ORDER.filter(k => have[k] > 0); if (!avail.length) { fx.feed('No throwables — buy them in the Armory'); return; }
    sel = avail[(avail.indexOf(sel) + 1) % avail.length]; tone(600, 0.05, 0.08, 'triangle'); hud();
  }
  function throwIt() {
    if (G.ride || pl.dead || G.ended || pl.chute || throwCd > 0 || use) return;
    if (!(have[sel] > 0)) { cycle(); if (!(have[sel] > 0)) return; }
    const k = sel; have[k]--; used[k] = (used[k] || 0) + 1; throwCd = 0.9;
    G.me.oneShot('throw') || G.me.oneShot('swap'); sfx('pin');
    const dir = G.camera.getWorldDirection(V()); dir.y += 0.28; dir.normalize();
    const o = M.makeItem(k); o.scale.setScalar(1.3);
    o.position.copy(pl.pos).add(V(0, 1.55, 0)).addScaledVector(dir, 0.5); scene.add(o);
    live.push({ k, o, v: dir.multiplyScalar(17).add(V(0, 1.5, 0)), t: 0, fuse: k === 'frag' ? 2.2 : k === 'molotov' ? 99 : 1.6, rest: false });
    if (!(have[sel] > 0)) { const n = THROW_ORDER.find(x => have[x] > 0); if (n) sel = n; }
    hud();
  }
  function detonate(g) {
    const p = g.o.position.clone().setY(Math.max(0.2, g.o.position.y)); scene.remove(g.o);
    if (g.k === 'frag') { G.explode(p, 7, 120, 'player'); const d = p.distanceTo(pl.pos); if (d < 7 && !G.ride) G.hurtPlayer(120 * (1 - d / 7) * 0.8, true); }
    if (g.k === 'smoke') { smokes.push({ p, t: 14, r: 0, parts: Array.from({ length: 16 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 })); s.userData.off = V((Math.random() - 0.5) * 6, Math.random() * 3.5, (Math.random() - 0.5) * 6); scene.add(s); return s; }) }); sfx('splash', 0.6); }
    if (g.k === 'flash') {
      fx.boom(p, 1.2); sfx('flash');
      for (const e of G.enemies.list) if (!e.dead && e.o.position.distanceTo(p) < 14 && !G.blocked(V().copy(e.o.position).setY(1.5), V().copy(p).setY(0.5))) e.stunT = 3.5;
      const cam = G.camera, toP = V().subVectors(p, cam.position), d = toP.length();
      if (d < 16 && cam.getWorldDirection(V()).dot(toP.normalize()) > 0.2 && !G.blocked(cam.position, p)) { const f = $('hFlash'); f.style.transition = 'none'; f.style.opacity = Math.min(1, 1.3 - d / 16); void f.offsetWidth; f.style.transition = 'opacity 2.5s ease-in'; f.style.opacity = 0; }
    }
    if (g.k === 'molotov') {
      const L = new THREE.PointLight('#ff8a3a', 30, 14, 2); L.position.copy(p).setY(1); scene.add(L);
      fires.push({ p, t: 8, tick: 0, L, parts: Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); const a = Math.random() * 6.28, r = Math.random() * 3; s.userData.off = V(Math.cos(a) * r, 0, Math.sin(a) * r); s.userData.ph = Math.random() * 6; scene.add(s); return s; }) });
      sfx('fire', 0.7);
    }
  }
  // blocks a sight line (enemy LOS) if it passes through an active smoke cloud
  function smokeBlocks(a, b) {
    if (!smokes.length) return false;
    const ab = V().subVectors(b, a), len = ab.length(); ab.divideScalar(len);
    for (const s of smokes) {
      if (s.r < 1.5) continue;
      const c = V().copy(s.p).setY(1.5), t = Math.max(0, Math.min(len, V().subVectors(c, a).dot(ab)));
      if (V().copy(a).addScaledVector(ab, t).distanceTo(c) < s.r) return true;
    }
    return false;
  }

  // ---------- medical ----------
  function heal() {
    if (G.ride || pl.dead || G.ended || use) return;
    const missing = stats.maxHp - pl.hp;
    let k = null;
    if (missing > 60 && have.medkit > 0) k = 'medkit';
    else if (missing > 20 && have.firstaid > 0) k = 'firstaid';
    else if (missing > 1 && have.bandage > 0) k = 'bandage';
    else if (missing > 1 && have.firstaid > 0) k = 'firstaid';
    else if (missing > 1 && have.medkit > 0) k = 'medkit';
    else if (boost < 80 && have.energy > 0) k = 'energy';
    else if (boost < 80 && have.painkiller > 0) k = 'painkiller';
    if (!k) { fx.feed(missing > 1 ? 'No medical items — buy them in the Armory' : 'Health is full'); return; }
    use = { k, t: ITEMS[k].time, max: ITEMS[k].time }; sfx('reload', 0.7); hud();
  }
  function finishUse() {
    const k = use.k, it = ITEMS[k]; have[k]--; used[k] = (used[k] || 0) + 1; use = null;
    if (it.heal) pl.hp = Math.min(stats.maxHp, pl.hp + it.heal);
    if (it.boost) boost = Math.min(100, boost + it.boost);
    tone(760, 0.12, 0.12, 'triangle'); fx.feed(`${it.name} used`); hud();
  }

  // ---------- HUD ----------
  function hud() {
    const t = $('hEq'); if (!t) return;
    const meds = (have.bandage || 0) + (have.firstaid || 0) + (have.medkit || 0), boosts = (have.painkiller || 0) + (have.energy || 0);
    t.innerHTML = `<span>${ITEMS[sel].name} ×${have[sel] || 0}</span><span>Meds ×${meds}${boosts ? ` · Boost ×${boosts}` : ''}</span>` + (boost > 0 ? `<i style="width:${boost}%"></i>` : '');
    const tt = $('tThrow'); if (tt) tt.textContent = { frag: 'FRAG', smoke: 'SMOKE', flash: 'FLASH', molotov: 'FIRE' }[sel];
  }
  hud();

  function update(dt) {
    throwCd -= dt;
    // using a medical item: cancelled by sprinting, firing, getting in a vehicle or dying
    if (use) {
      if (G.ride || pl.dead || G.input.firing || G.sprinting) { use = null; fx.feed('Cancelled'); }
      else if ((use.t -= dt) <= 0) finishUse();
    }
    const ub = $('hUseBar');
    if (ub) { ub.hidden = !use; if (use) { ub.firstChild.textContent = `${ITEMS[use.k].name} ${use.t.toFixed(1)} s`; ub.lastChild.style.width = (1 - use.t / use.max) * 100 + '%'; } }
    if (boost > 0) { boost = Math.max(0, boost - dt * 1.2); if (!pl.dead) pl.hp = Math.min(stats.maxHp, pl.hp + dt * (boost > 60 ? 1.6 : 1)); }
    // grenades in flight: gravity, bounce off ground and walls
    for (let i = live.length - 1; i >= 0; i--) {
      const g = live[i], o = g.o; g.t += dt;
      if (!g.rest) {
        g.v.y -= 15 * dt; const prev = o.position.clone(); o.position.addScaledVector(g.v, dt); o.rotation.x += dt * 8;
        for (const b of G.solid) if (b.containsPoint(o.position)) {
          o.position.copy(prev);
          if (g.k === 'molotov') { g.fuse = 0; break; }
          if (prev.x < b.min.x || prev.x > b.max.x) g.v.x *= -0.35; else if (prev.z < b.min.z || prev.z > b.max.z) g.v.z *= -0.35; else g.v.y *= -0.3;
          break;
        }
        if (o.position.y <= 0.06) {
          o.position.y = 0.06;
          if (g.k === 'molotov') g.fuse = 0;
          if (inLake(o.position.x, o.position.z, -0.5)) { fx.puff(o.position, '#e8f0f2', 0.4, 0.6); if (g.k === 'molotov') { scene.remove(o); live.splice(i, 1); continue; } }
          g.v.y *= -0.3; g.v.x *= 0.55; g.v.z *= 0.55; if (Math.abs(g.v.y) < 1 && g.v.length() < 1.2) g.rest = true; else sfx('step', 0.5);
        }
      }
      if (g.t >= g.fuse) { live.splice(i, 1); detonate(g); }
    }
    for (let i = smokes.length - 1; i >= 0; i--) {
      const s = smokes[i]; s.t -= dt; s.r = Math.min(5, s.r + dt * 3);
      const op = Math.min(1, (14 - s.t) * 1.5) * Math.min(1, s.t / 3) * 0.85;
      for (const sp of s.parts) { const k = s.r / 5; sp.position.copy(s.p).addScaledVector(sp.userData.off, k).add(V(0, 0.8 + dt, 0)); sp.scale.setScalar(2.6 + 3 * k); sp.material.opacity = op; }
      if (s.t <= 0) { s.parts.forEach(p => scene.remove(p)); smokes.splice(i, 1); }
    }
    for (let i = fires.length - 1; i >= 0; i--) {
      const f = fires[i]; f.t -= dt; f.tick -= dt;
      const k = Math.min(1, f.t / 1.5);
      for (const sp of f.parts) { const ph = (sp.userData.ph += dt * 6); sp.position.copy(f.p).add(sp.userData.off).setY(0.5 + Math.abs(Math.sin(ph)) * 0.5); sp.scale.set(1.3 * k, (1.6 + Math.sin(ph * 1.7) * 0.4) * k, 1); }
      f.L.intensity = (24 + Math.random() * 14) * k;
      if (Math.random() < 0.3) fx.puff(V().copy(f.p).add(V((Math.random() - 0.5) * 4, 1.4, (Math.random() - 0.5) * 4)), '#3a3632', 0.6, 1.4, 1.5);
      if (f.tick <= 0) {
        f.tick = 0.5;
        for (const e of G.enemies.list) if (!e.dead && e.o.position.distanceTo(f.p) < 3.6) G.enemies.hurt(e, 14, false, 'player');
        if (!G.ride && pl.pos.distanceTo(f.p) < 3.6) G.hurtPlayer(9, true);
      }
      if (f.t <= 0) { f.parts.forEach(p => scene.remove(p)); scene.remove(f.L); fires.splice(i, 1); }
    }
  }
  return {
    throwIt, cycle, heal, select(k) { if (have[k] > 0) { sel = k; hud(); } }, update, smokeBlocks, hud,
    speedMul: () => (boost > 60 ? 1.08 : 1) * (use ? 0.55 : 1),
    get using() { return use?.k || null; }, get boost() { return boost; }, get selected() { return sel; }, have, used,
    dispose() { for (const g of live) scene.remove(g.o); for (const s of smokes) s.parts.forEach(p => scene.remove(p)); for (const f of fires) { f.parts.forEach(p => scene.remove(p)); scene.remove(f.L); } },
  };
}
