// Pooled visual effects: tracers, smoke/blood puffs, explosions, muzzle flash,
// floating damage numbers, kill feed and banner. Nothing is allocated per shot.
import * as THREE from 'three';
import { sfx } from './engine.js';
import { preset } from './settings.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createFX(G) {
  const { scene } = G, P = preset();
  // ---- tracers: one pooled line each, reused round-robin ----
  const TR = 48, tracers = [];
  const trM = [new THREE.LineBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.9 }), new THREE.LineBasicMaterial({ color: '#ff8a6b', transparent: true, opacity: 0.9 })];
  for (let i = 0; i < TR; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const l = new THREE.Line(g, trM[0]); l.visible = false; l.frustumCulled = false; scene.add(l); tracers.push({ l, t: 0 });
  }
  let trI = 0;
  function tracer(a, b, enemy) {
    const T = tracers[trI = (trI + 1) % TR], p = T.l.geometry.attributes.position;
    p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true;
    T.l.material = trM[enemy ? 1 : 0]; T.l.visible = true; T.t = 0.06;
  }
  // ---- puffs ----
  const PF = Math.round(90 * P.particles), puffs = [], puffGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let i = 0; i < PF; i++) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false })); m.visible = false; scene.add(m);
    puffs.push({ m, t: 0, max: 1, grow: 3, rise: 0.5, op: 0.7 });
  }
  let pfI = 0;
  function puff(p, col = '#bfb6a3', size = 0.25, life = 0.4, rise = 0.5) {
    if (!PF) return;
    const F = puffs[pfI = (pfI + 1) % PF];
    F.m.position.copy(p); F.m.scale.setScalar(size); F.m.material.color.set(col); F.m.material.opacity = F.op = 0.7;
    F.m.visible = true; F.t = F.max = life; F.rise = rise;
  }
  // ---- explosions: fireball + light pool ----
  const EX = 6, booms = [];
  for (let i = 0; i < EX; i++) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, depthWrite: false })); m.visible = false; scene.add(m);
    const L = new THREE.PointLight('#ff9a3c', 0, 30, 2); scene.add(L);
    booms.push({ m, L, t: 0, r: 1 });
  }
  let exI = 0;
  function fireball(p, radius) {
    const B = booms[exI = (exI + 1) % EX];
    B.m.position.copy(p).setY(Math.max(p.y, 0.5)); B.m.visible = true; B.t = 0.6; B.r = radius;
    B.L.position.copy(B.m.position); B.L.distance = radius * 6; B.L.intensity = 60;
    for (let i = 0; i < 6; i++) puff(new THREE.Vector3(p.x + (Math.random() - 0.5) * radius, p.y + 0.5 + Math.random() * 2, p.z + (Math.random() - 0.5) * radius), '#4a4640', radius * 0.35, 1.6);
  }
  // ---- muzzle flash: additive sprite + light ----
  const fc = document.createElement('canvas'); fc.width = fc.height = 64; const fx2 = fc.getContext('2d');
  const gr = fx2.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.3, '#ffcc55cc'); gr.addColorStop(1, '#ff880000');
  fx2.fillStyle = gr; fx2.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 12 : 31; fx2.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } fx2.fill();
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  flash.visible = false; scene.add(flash);
  const flashL = new THREE.PointLight('#ffcc77', 0, 8, 2); scene.add(flashL);
  let flashT = 0;
  function muzzle(p, size = 0.45) {
    flash.position.copy(p); flash.scale.setScalar(size * (0.8 + Math.random() * 0.4)); flash.material.rotation = Math.random() * 6; flash.visible = true; flashT = 0.045;
    flashL.position.copy(p); flashL.intensity = 14;
  }
  // ---- DOM: damage numbers, feed, banner ----
  const fxLayer = $('fxLayer'), nums = [];
  function dmgNum(p, n, head) {
    const el = document.createElement('div'); el.className = 'num' + (head ? ' head' : ''); el.textContent = Math.round(n);
    fxLayer.appendChild(el); nums.push({ el, p: p.clone(), t: 0.8 });
    if (nums.length > 24) nums.shift().el.remove();
  }
  function feed(text) { const el = document.createElement('div'); el.textContent = text; $('hFeed').prepend(el); setTimeout(() => el.remove(), 3500); }
  function banner(t) { const b = $('hBanner'); b.textContent = t; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }

  const api = {
    shake: 0, tracer, puff, muzzle, dmgNum, feed, banner,
    // damage is resolved by the caller (G.explode) — this is the visual + audio part
    boom(p, radius) {
      fireball(p, radius);
      const d = p.distanceTo(G.camera.position);
      api.shake = Math.max(api.shake, clamp(1 - d / 60, 0, 1) * 0.8);
      sfx('boom', clamp(1.2 - d / 120, 0.2, 1));
    },
    update(dt, camera) {
      for (const T of tracers) if (T.l.visible && (T.t -= dt) <= 0) T.l.visible = false;
      for (const F of puffs) {
        if (!F.m.visible) continue;
        F.t -= dt; if (F.t <= 0) { F.m.visible = false; continue; }
        F.m.scale.multiplyScalar(1 + dt * 3); F.m.material.opacity = F.op * (F.t / F.max); F.m.position.y += dt * F.rise;
      }
      for (const B of booms) {
        if (!B.m.visible) continue;
        B.t -= dt; const k = Math.max(0, B.t / 0.6);
        if (B.t <= 0) { B.m.visible = false; B.L.intensity = 0; continue; }
        B.m.scale.setScalar(B.r * (1.2 - k)); B.m.material.opacity = k; B.m.material.color.setHSL(0.08 * k, 1, 0.5 + k * 0.2); B.L.intensity = 60 * k;
      }
      if (flashT > 0 && (flashT -= dt) <= 0) flash.visible = false;
      flashL.intensity = Math.max(0, flashL.intensity - dt * 200);
      for (let i = nums.length - 1; i >= 0; i--) {
        const n = nums[i]; n.t -= dt; n.p.y += dt * 1.2; const s = n.p.clone().project(camera);
        n.el.style.transform = `translate(${(s.x + 1) / 2 * innerWidth}px,${(1 - s.y) / 2 * innerHeight}px)`; n.el.style.opacity = n.t / 0.8;
        if (n.t <= 0 || s.z > 1) { n.el.remove(); nums.splice(i, 1); }
      }
    },
    dispose() { nums.forEach(n => n.el.remove()); $('hFeed').innerHTML = ''; },
  };
  return api;
}
