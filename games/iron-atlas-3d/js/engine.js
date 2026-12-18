// Shared renderer, asset loading, soldier rig and synthesized sound.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { makeGun, makeHelmet, makeVest } from './models.js';
import { settings } from './settings.js';
import { assetOk, instantiateCharacter, notePlaceholder, findBone } from './assets.js';
import { commanderById, slotId, dressStandIn, hasHeadgear } from './commanders.js';

export const canvas = document.getElementById('view');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

export function resize(camera) {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
}

export const assets = { soldier: null, grass: null };

export function loadAssets(onProgress) {
  const parts = { soldier: 0, grass: 0 };
  const report = () => onProgress((parts.soldier * 0.8 + parts.grass * 0.2));
  // The model ships as base64 GLB inside JSON so any static host can serve it.
  const soldier = new Promise((res, rej) => {
    const fl = new THREE.FileLoader(); fl.setResponseType('json');
    fl.load('assets/soldier.json', j => {
      const bin = atob(j.data), buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      parts.soldier = 1; report();
      new GLTFLoader().parse(buf.buffer, 'assets/', res, rej);
    }, e => { const total = e.total || 2900000; parts.soldier = Math.min(0.99, e.loaded / total); report(); }, rej);
  });
  const grass = new Promise((res, rej) => new THREE.TextureLoader().load('assets/grass.jpg', t => { parts.grass = 1; report(); res(t); }, undefined, rej));
  return Promise.all([soldier, grass]).then(([s, g]) => {
    assets.soldier = s;
    g.colorSpace = THREE.SRGBColorSpace; g.wrapS = g.wrapT = THREE.RepeatWrapping; g.anisotropy = 8;
    assets.grass = g;
  });
}

// ---------- soldier rig ----------
// Uses the realistic character from assets/manifest.json when it is present and valid.
// Otherwise it uses the bundled stand-in (Soldier.glb) and registers it as a placeholder,
// which the asset report and the HUD warning show.
const FALLBACK = {
  bones: { rightHand: 'RightHand', head: 'Head', spine: 'Spine2', hips: 'Hips' },
  weapon: { position: [0.02, 0.09, 0.03], rotation: [Math.PI / 2 + 0.15, Math.PI, Math.PI / 2], scale: 1 },
  clips: { idle: 'Idle', walk: 'Walk', run: 'Run' }, upperBodyRoot: 'Spine',
};
// if a logical clip is missing, try these instead
const CHAIN = { sprint: ['run'], crouchWalk: ['walk'], crouchIdle: ['idle'], proneCrawl: ['crouchWalk', 'walk'], prone: ['crouchIdle', 'idle'], swim: ['walk'] };
// `commander`: one of the 15 commander ids. Its own licensed model is used when loaded and valid
// (assets.js ensureAsset), otherwise the stand-in soldier dressed in that commander's colours.
export function makeSoldier({ tint = null, role = 'soldier', commander = null } = {}) {
  const cmd = commander ? commanderById(commander) : null;
  const id = cmd && assetOk(slotId(cmd.id)) ? slotId(cmd.id) : role === 'enemy' && assetOk('enemy') ? 'enemy' : 'soldier';
  let holder, model, clips, def, placeholder = false, standIn = false;
  if (assetOk(id)) {
    ({ holder, model, clips, def } = instantiateCharacter(id));
    if (!clips.length) clips = assets.soldier.animations; // last resort: stand-in clips (matching bone names only)
  } else {
    placeholder = true; standIn = !!cmd; notePlaceholder(cmd ? slotId(cmd.id) : 'soldier');
    model = SkeletonUtils.clone(assets.soldier.scene);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    model.rotation.y = Math.PI; // the stand-in faces -Z
    holder = new THREE.Group(); holder.add(model); clips = assets.soldier.animations; def = FALLBACK;
  }
  holder.updateMatrixWorld(true);

  const mixer = new THREE.AnimationMixer(model);
  const byName = Object.fromEntries(clips.map(c => [c.name, c]));
  const actions = {};
  for (const [logical, name] of Object.entries(def.clips || {})) if (byName[name]) actions[logical] = mixer.clipAction(byName[name]);
  const has = k => !!actions[k];
  const resolve = k => has(k) ? k : (CHAIN[k] || []).find(has) || null;
  let current = null;
  function play(name, fade = 0.25) {
    const k = resolve(name); if (!k || current === k) return;
    const next = actions[k];
    next.reset().setEffectiveWeight(1).play();
    if (current) actions[current].crossFadeTo(next, fade, false);
    current = k;
  }
  play('idle', 0);

  // upper-body layer: one-shot clips (reload, fire, swap, hit) masked to the spine and above,
  // so the legs keep walking while the arms reload
  const bone = n => findBone(model, n);
  const upRoot = bone(def.upperBodyRoot || 'Spine'), upper = new Set();
  upRoot?.traverse(o => upper.add(o.name));
  const masked = {};
  function oneShot(name, { full = false, speed = 1 } = {}) {
    if (!has(name)) return 0;
    let act;
    if (full) { act = actions[name]; }
    else {
      if (!masked[name]) {
        const c = actions[name].getClip().clone();
        c.tracks = c.tracks.filter(t => upper.has(t.name.split('.')[0]));
        masked[name] = mixer.clipAction(c);
      }
      act = masked[name];
    }
    act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = false; act.timeScale = speed;
    act.setEffectiveWeight(full ? 1 : 4).fadeIn(0.1).play();
    if (full && current) { actions[current].crossFadeTo(act, 0.15, false); current = null; }
    return act.getClip().duration / speed;
  }

  const hand = bone(def.bones.rightHand), head = bone(def.bones.head), spine = bone(def.bones.spine);
  const inv = o => { const s = new THREE.Vector3(); o.getWorldScale(s); return 1 / s.x; };
  const sHand = inv(hand), sHead = inv(head), sSpine = inv(spine);
  const W = def.weapon;
  if (standIn) { let base = null; model.traverse(o => { if (!base && o.isMesh && o.material.map) base = o.material.map.image; }); dressStandIn(model, cmd, { bone, inv, head, baseImage: base }); }
  const ownHeadgear = cmd && (!placeholder || hasHeadgear(cmd));

  let gun = null, helmet = null, vest = null;
  function equip(wid, look = {}) {
    if (gun) hand.remove(gun);
    gun = makeGun(wid, look);
    gun.scale.setScalar(sHand * (W.scale || 1));
    gun.position.set(W.position[0] * sHand, W.position[1] * sHand, W.position[2] * sHand);
    gun.rotation.set(...W.rotation);
    gun.traverse(o => { if (o.isMesh) o.castShadow = true; });
    hand.add(gun);
  }
  // the realistic character ships its own helmet and vest; armour levels only add parts to the stand-in
  function armor(h, v) {
    if (!placeholder) return;
    if (helmet) head.remove(helmet); if (vest) spine.remove(vest);
    helmet = vest = null;
    if (h > 0 && !ownHeadgear) { helmet = makeHelmet(h); helmet.scale.setScalar(sHead * 1.05); helmet.position.set(0, 0.1 * sHead, 0.01 * sHead); head.add(helmet); }
    if (v > 0) { vest = makeVest(v); vest.scale.setScalar(sSpine * 0.95); vest.position.set(0, 0.02 * sSpine, 0.0); spine.add(vest); }
  }
  // procedural crouch for the stand-in only (a real crouch clip replaces it)
  const legs = ['Left', 'Right'].map(sd => ({ up: bone(sd + 'UpLeg'), low: bone(sd + 'Leg'), foot: bone(sd + 'Foot') }));
  const spine1 = bone('Spine'), root = placeholder ? model : holder.children[0];
  function pose(crouch) {
    if (has('crouchIdle') || !legs[0].up) return;
    model.position.y = -0.42 * crouch;
    if (crouch <= 0.001) return;
    for (const l of legs) { l.up.rotateX(-1.25 * crouch); l.low.rotateX(1.9 * crouch); l.foot?.rotateX(-0.55 * crouch); }
    spine1?.rotateX(0.25 * crouch);
  }
  return {
    holder, mixer, play, oneShot, has, clipDuration: k => has(k) ? actions[k].getClip().duration : 0, equip, armor, pose, model, placeholder, standIn, commander: cmd?.id || null, asset: placeholder ? null : id, root,
    muzzleWorld(target) { return gun ? gun.userData.muzzle.getWorldPosition(target) : holder.getWorldPosition(target).setY(1.4); },
    setTimeScale(s) { mixer.timeScale = s; },
  };
}

// ---------- sound (synthesized, no files) ----------
let ac = null, master = null, muted = false;
export function audioOn() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = settings.volume; master.connect(ac.destination); } catch (e) { ac = null; }
  }
  ac?.resume?.();
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : settings.volume; }
export function setVolume(v) { settings.volume = v; if (master && !muted) master.gain.value = v; }
export const isMuted = () => muted;
const noiseBuf = {};
function noise(sec) {
  if (noiseBuf[sec]) return noiseBuf[sec];
  const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return (noiseBuf[sec] = b);
}
export function sfx(kind, vol = 1) {
  if (!ac || muted) return;
  const t = ac.currentTime, src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  const P = {
    pistol: [0.18, 'bandpass', 1400, 0.5], smg: [0.12, 'bandpass', 1800, 0.35], ar: [0.2, 'bandpass', 1100, 0.5],
    shotgun: [0.4, 'lowpass', 900, 0.8], lmg: [0.22, 'bandpass', 900, 0.55], sniper: [0.7, 'lowpass', 1300, 0.9],
    enemy: [0.16, 'bandpass', 1200, 0.18], boom: [1.6, 'lowpass', 300, 1.2], cannon: [0.9, 'lowpass', 500, 1],
    hit: [0.05, 'highpass', 3000, 0.25], reload: [0.08, 'highpass', 2500, 0.2],
    step: [0.06, 'lowpass', 700, 0.22], sup: [0.09, 'lowpass', 800, 0.3], pin: [0.04, 'highpass', 5000, 0.25], fire: [1.2, 'lowpass', 600, 0.35], flash: [0.3, 'highpass', 2000, 0.9], splash: [0.5, 'lowpass', 1400, 0.35], click: [0.03, 'highpass', 4000, 0.2],
  }[kind] || [0.2, 'bandpass', 1000, 0.4];
  src.buffer = noise(P[0]); f.type = P[1]; f.frequency.value = P[2];
  g.gain.setValueAtTime(P[3] * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + P[0]);
  src.connect(f).connect(g).connect(master); src.start(t);
  if (kind === 'boom' || kind === 'cannon') {
    const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.6);
    og.gain.setValueAtTime(0.8 * vol, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.8); o.connect(og).connect(master); o.start(t); o.stop(t + 0.8);
  }
}
export function tone(freq, dur = 0.15, vol = 0.2, type = 'sine') {
  if (!ac || muted) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}

// Continuous engine sound for the vehicle you are in: an oscillator for the engine note,
// filtered noise for intake/rotor wash, and an LFO for rotor thump. Pitch follows load.
const ENGINE = {
  jeep: { wave: 'sawtooth', f0: 55, f1: 150, cut: 900, noise: 0.05, nf: 500, lfo: 0, vol: 0.18 },
  truck: { wave: 'sawtooth', f0: 40, f1: 105, cut: 700, noise: 0.06, nf: 400, lfo: 0, vol: 0.2 },
  tank: { wave: 'sawtooth', f0: 32, f1: 70, cut: 500, noise: 0.12, nf: 300, lfo: 0, vol: 0.24 },
  heli: { wave: 'triangle', f0: 70, f1: 110, cut: 600, noise: 0.25, nf: 700, lfo: 5, vol: 0.22 },
  jet: { wave: 'sawtooth', f0: 180, f1: 620, cut: 2600, noise: 0.35, nf: 1800, lfo: 0, vol: 0.16 },
  boat: { wave: 'square', f0: 60, f1: 170, cut: 800, noise: 0.08, nf: 900, lfo: 0, vol: 0.14 },
};
export function engineSound(kind) {
  const P = ENGINE[kind] || ENGINE.jeep;
  if (!ac) return { set() {}, stop() {} };
  const t = ac.currentTime, out = ac.createGain(); out.gain.value = 0; out.connect(master);
  const o = ac.createOscillator(), f = ac.createBiquadFilter(); o.type = P.wave; o.frequency.value = P.f0; f.type = 'lowpass'; f.frequency.value = P.cut;
  o.connect(f).connect(out); o.start(t);
  const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain();
  n.buffer = noise(2); n.loop = true; nf.type = 'bandpass'; nf.frequency.value = P.nf; ng.gain.value = P.noise;
  n.connect(nf).connect(ng).connect(out); n.start(t);
  let lfo = null;
  if (P.lfo) { lfo = ac.createOscillator(); const lg = ac.createGain(); lfo.frequency.value = P.lfo; lg.gain.value = 0.5; lfo.connect(lg).connect(out.gain); lfo.start(t); }
  out.gain.linearRampToValueAtTime(P.vol, t + 0.6);
  return {
    // load 0..1 = engine rpm; on = engine running
    set(load, on = true) {
      const k = Math.max(0, Math.min(1, load)), now = ac.currentTime;
      o.frequency.setTargetAtTime(P.f0 + (P.f1 - P.f0) * k, now, 0.12);
      nf.frequency.setTargetAtTime(P.nf * (0.7 + k * 0.8), now, 0.12);
      if (lfo) lfo.frequency.setTargetAtTime(P.lfo * (0.4 + k * 0.8), now, 0.2);
      out.gain.setTargetAtTime(on ? P.vol * (0.7 + k * 0.5) : 0, now, 0.2);
    },
    stop() { const now = ac.currentTime; out.gain.cancelScheduledValues(now); out.gain.setTargetAtTime(0, now, 0.15); setTimeout(() => { try { o.stop(); n.stop(); lfo?.stop(); out.disconnect(); } catch (e) {} }, 800); },
  };
}
