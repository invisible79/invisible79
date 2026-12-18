// Procedural 3D models: weapons, vehicles, armour and battlefield props.
// In the Android build these can be swapped for purchased high-detail models with the same names.
import * as THREE from 'three';
import { assetOk, instantiateVehicle, instantiateProp, notePlaceholder, placeholderLabel } from './assets.js';
import { WEAPONS, SKINS } from './data.js';

const mats = {};
export function mat(color, rough = 0.6, metal = 0.2, extra = {}) {
  const k = color + rough + metal + JSON.stringify(extra);
  return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
}
const GUNMETAL = () => mat('#2b2e31', 0.38, 0.85);
const POLYMER = () => mat('#1d1f1e', 0.7, 0.1);
const GLASS = () => mat('#1b2a33', 0.05, 0.9, { transparent: true, opacity: 0.55 });

function add(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = true; o.receiveShadow = true;
  parent.add(o); return o;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, s = 16) => new THREE.CylinderGeometry(rt, rb, h, s);

// ---------- weapons (barrel points +Z, grip at origin, metres) ----------
// Built from each weapon's `look` in data.js; attachments and skins are visible on it.
// A licensed GLB in assets/weapons/<id>/<id>.glb replaces the body (attachments still mount on it).
const skinMats = {};
function skinMat(skin, base, kind) { // kind: body | wood
  const S = SKINS[skin];
  if (!S || skin === 'std') return kind === 'wood' ? mat('#6b4a2b', 0.75, 0) : mat(base, 0.62, 0.15);
  if (kind === 'wood' && !S.metal && !S.camo) return mat('#6b4a2b', 0.75, 0);
  const k = skin + kind; if (skinMats[k]) return skinMats[k];
  const m = new THREE.MeshStandardMaterial({ color: S.camo ? '#ffffff' : S.tint, roughness: S.rough ?? 0.7, metalness: S.metal ?? 0.1 });
  if (S.camo) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = S.camo[0]; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 46; i++) { x.fillStyle = S.camo[1 + (i % (S.camo.length - 1))]; x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 18, 4 + Math.random() * 10, Math.random() * 3, 0, 7); x.fill(); }
    m.map = new THREE.CanvasTexture(c); m.map.colorSpace = THREE.SRGBColorSpace;
  }
  return (skinMats[k] = m);
}
export function makeGun(id, { fit = {}, skin = 'std' } = {}) {
  const w = WEAPONS.find(x => x.id === id) || WEAPONS[0], L = w.look || { len: 0.6 }, len = L.len;
  const g = new THREE.Group(), m = L.metal ? mat('#9a9ea3', 0.3, 0.9) : GUNMETAL(), p = skinMat(skin, L.color || '#1d1f1e', 'body'), wood = skinMat(skin, '', 'wood');
  const furn = L.wood ? wood : p;
  g.userData.weapon = id;
  let railY = 0.095, railZ = len * 0.2, muzzleZ = len * 0.96, gripZ = len * 0.62, magAt = [0, -0.06, len * 0.22];
  if (assetOk('wpn_' + id)) { // licensed model: attach the body, keep procedural attachment mounts
    const body = instantiateProp('wpn_' + id); g.add(body);
    const bb = new THREE.Box3().setFromObject(body); railY = bb.max.y; muzzleZ = bb.max.z; railZ = (bb.min.z + bb.max.z) * 0.35;
  } else if (w.cat === 'pistol') {
    add(g, B(0.034, 0.036, len), m, 0, 0.06, len * 0.3);                    // slide
    add(g, B(0.03, 0.03, len * 0.8), p, 0, 0.032, len * 0.28);              // frame
    add(g, B(0.03, 0.11, 0.045), p, 0, -0.02, 0, -0.25);                    // grip
    add(g, B(0.006, 0.03, 0.05), p, 0, 0.0, 0.05);                          // trigger guard
    add(g, CY(0.008, 0.008, 0.03, 10), m, 0, 0.06, len * 0.8 + 0.015, Math.PI / 2);
    muzzleZ = len * 0.8 + 0.03; railY = 0.08; railZ = len * 0.2; magAt = null;
  } else if (L.tube) { // rocket launcher
    add(g, CY(0.048, 0.048, len, 16), mat('#3b4230', 0.7, 0.2), 0, 0.08, len * 0.35, Math.PI / 2);
    add(g, CY(0.07, 0.048, 0.14, 16), mat('#3b4230', 0.7, 0.2), 0, 0.08, len * 0.35 - len / 2 - 0.05, Math.PI / 2);  // rear flare
    add(g, CY(0.0, 0.065, 0.24, 16), mat('#4f5a3a', 0.6, 0.3), 0, 0.08, len * 0.35 + len / 2 + 0.17, Math.PI / 2);  // warhead
    add(g, CY(0.065, 0.03, 0.1, 16), mat('#4f5a3a', 0.6, 0.3), 0, 0.08, len * 0.35 + len / 2 + 0.0, Math.PI / 2);
    add(g, B(0.03, 0.11, 0.045), p, 0, -0.01, 0, -0.25); add(g, B(0.03, 0.1, 0.04), p, 0, -0.0, len * 0.3, -0.2);
    add(g, B(0.03, 0.05, 0.08), m, 0.05, 0.12, len * 0.15);                 // sight box
    muzzleZ = len * 0.35 + len / 2 + 0.3; railY = 0.14; magAt = null;
  } else {
    const bull = L.bull;
    if (bull) {
      add(g, B(0.058, 0.1, len * 0.78), p, 0, 0.04, len * 0.12);            // bullpup shell
      add(g, B(0.04, 0.11, 0.045), p, 0, -0.04, len * 0.28, -0.3);          // grip forward of the magazine
      magAt = [0, -0.06, -0.05];
      if (L.handle) add(g, B(0.022, 0.035, len * 0.5), p, 0, 0.12, len * 0.18);
      if (L.mag === 'top') { add(g, B(0.05, 0.03, len * 0.5), mat('#3a3d36', 0.5, 0.1, { transparent: true, opacity: 0.85 }), 0, 0.105, len * 0.1); magAt = null; }
      gripZ = len * 0.45;
    } else {
      add(g, B(0.05, 0.08, len * 0.5), m, 0, 0.05, len * 0.18);             // receiver
      add(g, B(0.04, 0.11, 0.045), p, 0, -0.03, 0, -0.3);                   // pistol grip
      add(g, B(0.047, 0.062, len * 0.32), L.wood ? wood : p, 0, 0.04, len * 0.55); // handguard
      if (L.rails) for (const sx of [-1, 1]) add(g, B(0.006, 0.02, len * 0.3), m, sx * 0.027, 0.04, len * 0.55);
    }
    if (L.db) for (const sx of [-1, 1]) add(g, CY(0.014, 0.014, len * 0.62, 12), m, sx * 0.015, 0.06, len * 0.62, Math.PI / 2);
    else add(g, CY(L.mag === 'tube' ? 0.016 : 0.011, L.mag === 'tube' ? 0.016 : 0.011, len * 0.45, 12), m, 0, 0.05, len * 0.725, Math.PI / 2);
    if (L.mag === 'tube') add(g, CY(0.013, 0.013, len * 0.4, 10), m, 0, 0.02, len * 0.6, Math.PI / 2);
    if (L.pump) add(g, CY(0.022, 0.022, 0.12, 12), furn, 0, 0.02, len * 0.6, Math.PI / 2);
    if (L.bolt) add(g, CY(0.006, 0.006, 0.05, 8), m, 0.035, 0.07, len * 0.1, 0, 0, Math.PI / 2);
    // stock
    if (L.stock === 'fixed') add(g, B(0.04, 0.07, 0.2), p, 0, 0.02, -0.14);
    if (L.stock === 'wood') { add(g, B(0.042, 0.075, 0.25), wood, 0, 0.015, -0.16, 0.08); add(g, B(0.045, 0.09, 0.02), wood, 0, -0.005, -0.28); }
    if (L.stock === 'fold') { for (const y of [0.06, -0.01]) add(g, B(0.012, 0.012, 0.2), m, 0, y, -0.12); add(g, B(0.03, 0.09, 0.015), m, 0, 0.025, -0.22); }
    if (L.stock === 'thin') add(g, B(0.012, 0.012, 0.18), m, 0, 0.04, -0.1);
    if (L.stock === 'thumb') { add(g, B(0.045, 0.06, 0.28), p, 0, 0.04, -0.16); add(g, B(0.045, 0.04, 0.12), p, 0, -0.02, -0.22); add(g, B(0.045, 0.1, 0.025), p, 0, 0.01, -0.3); }
    if (L.rail) add(g, B(0.028, 0.012, len * 0.34), m, 0, 0.095, len * 0.2);
    if (L.bipod) for (const sx of [-1, 1]) add(g, CY(0.005, 0.005, 0.2), m, sx * 0.03, -0.05, len * 0.75, 0.6);
    muzzleZ = len * 0.96; railY = bull ? 0.1 : 0.1;
    if (!fit.sight && !w.zoom) add(g, B(0.006, 0.02, 0.006), m, 0, 0.1, len * 0.75);  // iron sight post
  }
  // magazine (an extended or quick-draw magazine is visibly different)
  if (magAt && L.mag && L.mag !== 'none' && L.mag !== 'tube' && L.mag !== 'top') {
    const ext = fit.mag === 'ext' ? 1.45 : 1, mm = mat('#2a2c2a', 0.55, 0.3);
    const mag = L.mag === 'drum' ? add(g, CY(0.065, 0.065, 0.06, 18), mat('#3f4a2c', 0.8, 0.1), magAt[0] - 0.02, magAt[1], magAt[2], 0, 0, Math.PI / 2)
      : add(g, B(0.034, 0.12 * ext, 0.05), mm, magAt[0], magAt[1] - 0.06 * (ext - 1), magAt[2], L.mag === 'curved' ? 0.35 : 0.12);
    if (fit.mag === 'quick') add(g, B(0.034, 0.12, 0.05), mm, magAt[0] + 0.036, magAt[1], magAt[2] + 0.01, 0.12);
  }
  // sights
  const S = fit.sight || (w.zoom ? (w.zoom >= 4 ? 'x6' : 'x4') : null), glass = GLASS();
  if (S === 'red') { add(g, B(0.03, 0.035, 0.05), m, 0, railY + 0.022, railZ); add(g, new THREE.CircleGeometry(0.012, 12), mat('#ff3b30', 0.3, 0, { emissive: '#ff2a1a', emissiveIntensity: 1 }), 0, railY + 0.028, railZ - 0.026, 0, Math.PI); }
  if (S === 'holo') { add(g, B(0.04, 0.01, 0.07), m, 0, railY + 0.01, railZ); for (const sx of [-1, 1]) add(g, B(0.005, 0.04, 0.07), m, sx * 0.02, railY + 0.03, railZ); add(g, B(0.04, 0.005, 0.07), m, 0, railY + 0.05, railZ); add(g, B(0.035, 0.035, 0.002), glass, 0, railY + 0.03, railZ + 0.03); }
  if (S === 'x4' || S === 'x6') {
    const r = S === 'x6' ? 0.024 : 0.02, l = S === 'x6' ? 0.3 : 0.17;
    add(g, CY(r, r, l, 16), m, 0, railY + 0.035, railZ, Math.PI / 2);
    for (const e of [-1, 1]) add(g, CY(r * 1.35, r, 0.04, 16), m, 0, railY + 0.035, railZ + e * (l / 2), Math.PI / 2);
    add(g, CY(r * 1.25, r * 1.25, 0.004, 16), glass, 0, railY + 0.035, railZ + l / 2 + 0.022, Math.PI / 2);
    for (const e of [-1, 1]) add(g, B(0.012, 0.03, 0.015), m, 0, railY + 0.012, railZ + e * l * 0.28);
  }
  // muzzle devices
  if (fit.muzzle === 'sup') { add(g, CY(0.019, 0.019, 0.16, 14), mat('#1a1b1c', 0.5, 0.6), 0, 0.05, muzzleZ + 0.08, Math.PI / 2); muzzleZ += 0.16; }
  if (fit.muzzle === 'comp') { add(g, CY(0.016, 0.016, 0.055, 8), m, 0, 0.05, muzzleZ + 0.027, Math.PI / 2); muzzleZ += 0.055; }
  // grips
  if (fit.grip === 'fore') add(g, CY(0.014, 0.016, 0.07, 10), p, 0, -0.01, gripZ);
  if (fit.grip === 'vert') add(g, CY(0.016, 0.016, 0.1, 10), p, 0, -0.025, gripZ);
  if (fit.grip === 'angle') add(g, B(0.03, 0.035, 0.08), p, 0, -0.0, gripZ, -0.6);
  if (fit.stock === 'stock' && !L.bull && w.cat !== 'pistol') { add(g, B(0.046, 0.03, 0.12), p, 0, 0.065, -0.17); add(g, B(0.05, 0.11, 0.03), p, 0, 0.02, -0.27); }
  g.userData.muzzle = new THREE.Object3D();
  g.userData.muzzle.position.set(0, L.tube ? 0.08 : 0.05, muzzleZ);
  g.add(g.userData.muzzle);
  return g;
}

// Throwables and items (used in battle and in the lobby equipment view)
export function makeItem(id) {
  const g = new THREE.Group();
  if (id === 'frag') { add(g, new THREE.SphereGeometry(0.045, 12, 10), mat('#4a5530', 0.7, 0.2)); add(g, CY(0.015, 0.015, 0.03), GUNMETAL(), 0, 0.05, 0); add(g, B(0.01, 0.05, 0.015), GUNMETAL(), 0.015, 0.035, 0); }
  else if (id === 'molotov') { add(g, CY(0.03, 0.035, 0.14, 12), mat('#6a4a1f', 0.2, 0.1, { transparent: true, opacity: 0.85 })); add(g, CY(0.012, 0.025, 0.06, 10), mat('#6a4a1f', 0.2, 0.1), 0, 0.1, 0); add(g, B(0.03, 0.05, 0.01), mat('#d8d2c0', 1, 0), 0, 0.14, 0); }
  else { add(g, CY(0.03, 0.03, 0.12, 12), mat(id === 'smoke' ? '#7a7f84' : '#3c4a5a', 0.5, 0.3)); add(g, CY(0.015, 0.015, 0.03), GUNMETAL(), 0, 0.075, 0); add(g, B(0.04, 0.015, 0.03), mat(id === 'smoke' ? '#e6e8ea' : '#e8c31a', 0.6, 0), 0, 0.0, 0.03); }
  return g;
}

// ---------- armour ----------
const ARMOR_COL = ['#4a5236', '#4a5236', '#5a5f3c', '#6b6a4a', '#3a3f45', '#1f2326'];
export function makeHelmet(lvl) {
  const g = new THREE.Group(), m = mat(ARMOR_COL[lvl], 0.75, 0.15);
  add(g, new THREE.SphereGeometry(0.135, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), m, 0, 0.02, 0);
  add(g, new THREE.TorusGeometry(0.128, 0.012, 8, 24), m, 0, 0.0, 0, Math.PI / 2);
  if (lvl >= 3) add(g, B(0.06, 0.04, 0.05), mat('#111', 0.5, 0.6), 0, 0.09, 0.1);     // night-vision mount
  if (lvl >= 5) add(g, B(0.2, 0.05, 0.03), GLASS(), 0, -0.03, 0.13);                 // visor
  return g;
}
export function makeVest(lvl) {
  const g = new THREE.Group(), m = mat(ARMOR_COL[lvl], 0.85, 0.05), pouch = mat('#3b3f2b', 0.9, 0);
  add(g, B(0.36, 0.36, 0.07), m, 0, 0, 0.13);
  add(g, B(0.36, 0.36, 0.07), m, 0, 0, -0.13);
  add(g, B(0.07, 0.3, 0.2), m, 0.18, -0.02, 0);
  add(g, B(0.07, 0.3, 0.2), m, -0.18, -0.02, 0);
  for (let i = -1; i <= 1; i++) add(g, B(0.09, 0.11, 0.05), pouch, i * 0.11, -0.1, 0.18);
  if (lvl >= 3) add(g, B(0.3, 0.08, 0.05), pouch, 0, 0.1, 0.18);
  return g;
}

// ---------- vehicles (face +Z) ----------
// Wheel = steer pivot (rotate .y) > spinning hub (rotate .x)
function wheel(parent, r, w, x, y, z, hubCol = '#55583f') {
  const pivot = new THREE.Group(); pivot.position.set(x, y, z); parent.add(pivot);
  const spin = new THREE.Group(); pivot.add(spin);
  add(spin, CY(r, r, w, 18), mat('#1a1a1a', 0.9, 0), 0, 0, 0, 0, 0, Math.PI / 2);
  add(spin, CY(r * 0.55, r * 0.55, w + 0.02, 12), mat(hubCol, 0.6, 0.3), 0, 0, 0, 0, 0, Math.PI / 2);
  add(spin, B(w + 0.04, r * 0.25, r * 0.25), mat('#2a2a2a', 0.7, 0.4)); // hub bolt bar shows rotation
  return { pivot, spin, r };
}

export function makeTank(col = '#5b6236') {
  const g = new THREE.Group(), hull = mat(col, 0.8, 0.25), dark = mat('#2a2b25', 0.85, 0.3), wheels = [];
  add(g, B(3.0, 0.9, 6.2), hull, 0, 1.05, 0);
  add(g, B(3.0, 0.5, 1.2), hull, 0, 1.0, 3.35, -0.55);                     // glacis
  add(g, B(3.0, 0.5, 0.8), hull, 0, 1.05, -3.3, 0.4);
  for (const s of [-1, 1]) {
    add(g, B(0.75, 0.95, 6.8), dark, s * 1.75, 0.55, 0);                    // track
    add(g, B(0.85, 0.08, 6.9), hull, s * 1.75, 1.1, 0);                     // fender
    for (let i = 0; i < 7; i++) wheels.push(wheel(g, 0.36, 0.5, s * 1.75, 0.45, -2.7 + i * 0.9));
    for (let i = 0; i < 4; i++) add(g, B(0.5, 0.35, 0.8), mat('#4b5130', 0.9, 0), s * 1.2, 1.6, -2.2 + i * 1.1); // stowage
  }
  const tur = new THREE.Group(); tur.position.set(0, 1.5, -0.2); g.add(tur);
  add(tur, B(2.4, 0.75, 2.9), hull, 0, 0.38, 0);
  add(tur, B(2.2, 0.6, 0.9), hull, 0, 0.35, 1.7, 0.35);
  add(tur, B(0.9, 0.5, 0.5), dark, 0, 0.4, 1.9);                          // mantlet
  const bar = add(tur, CY(0.11, 0.13, 4.6), dark, 0, 0.42, 4.2, Math.PI / 2);
  add(tur, CY(0.17, 0.17, 0.5), dark, 0, 0.42, 4.6, Math.PI / 2);          // bore evacuator
  add(tur, CY(0.38, 0.38, 0.25), hull, 0.6, 0.85, -0.3);                  // hatch
  add(tur, CY(0.03, 0.03, 0.9), dark, 0.6, 1.1, 0.1, Math.PI / 2);         // roof MG
  add(tur, B(1.2, 0.4, 0.9), mat('#4b5130', 0.9, 0), 0, 0.3, -1.7);        // bustle rack
  const mz = new THREE.Object3D(); mz.position.set(0, 0.42, 6.5); tur.add(mz);
  g.userData = { turret: tur, barrel: bar, muzzle: mz, wheels };
  return g;
}

export function makeHeli(col = '#3d4639') {
  const g = new THREE.Group(), body = mat(col, 0.65, 0.35), dark = mat('#1f2320', 0.7, 0.4);
  add(g, new THREE.SphereGeometry(1, 24, 16), body, 0, 0, 0).scale.set(1.05, 1.05, 2.7);
  add(g, new THREE.SphereGeometry(0.85, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), GLASS(), 0, 0.25, 1.6).scale.set(0.85, 0.9, 1.4);
  add(g, CY(0.18, 0.42, 6, 12), body, 0, 0.35, -4.6, Math.PI / 2);         // tail boom
  add(g, B(0.12, 1.6, 0.9), body, 0, 1.0, -7.4, -0.3);                     // fin
  add(g, B(2.2, 0.08, 0.6), body, 0, 0.35, -6.6);                          // stabiliser
  add(g, B(0.6, 0.5, 1.6), body, 0, 1.15, -0.3);                           // engine
  for (const s of [-1, 1]) {
    add(g, B(1.6, 0.1, 0.7), body, s * 1.6, -0.2, 0.2);                    // stub wing
    add(g, CY(0.18, 0.18, 1.3, 12), dark, s * 2.2, -0.45, 0.3, Math.PI / 2); // rocket pod
    add(g, CY(0.05, 0.05, 3.2), dark, s * 0.8, -1.35, 0, Math.PI / 2);     // skid
    add(g, CY(0.04, 0.04, 0.7), dark, s * 0.72, -1.05, 0.8, 0, 0, s * 0.3);
    add(g, CY(0.04, 0.04, 0.7), dark, s * 0.72, -1.05, -0.8, 0, 0, s * 0.3);
  }
  add(g, CY(0.06, 0.06, 1.0), dark, 0, -0.95, 2.1, Math.PI / 2);           // chin gun
  const rotor = new THREE.Group(); rotor.position.set(0, 1.55, -0.2); g.add(rotor);
  add(rotor, CY(0.18, 0.18, 0.3), dark);
  for (let i = 0; i < 4; i++) { const b = add(rotor, B(0.32, 0.04, 6.2), dark, 0, 0.1, 0); b.rotation.y = i * Math.PI / 2; b.position.set(Math.sin(i * Math.PI / 2) * 3.1, 0.1, Math.cos(i * Math.PI / 2) * 3.1); }
  const tail = new THREE.Group(); tail.position.set(0.15, 1.1, -7.5); g.add(tail);
  for (let i = 0; i < 2; i++) { const b = add(tail, B(0.04, 1.3, 0.14), dark); b.rotation.x = i * Math.PI / 2; }
  g.userData = { rotor, tail };
  return g;
}

export function makeJet(col = '#7f8a93') {
  const g = new THREE.Group(), body = mat(col, 0.45, 0.55), dark = mat('#2c3136', 0.5, 0.6);
  add(g, CY(0.75, 0.85, 9, 20), body, 0, 0, 0, Math.PI / 2);
  add(g, new THREE.ConeGeometry(0.75, 3.2, 20), body, 0, 0, 6.1, Math.PI / 2);
  add(g, new THREE.SphereGeometry(0.6, 20, 12), GLASS(), 0, 0.55, 3.2).scale.set(0.8, 0.7, 2.2);
  const wing = new THREE.Shape(); wing.moveTo(0, 2.5); wing.lineTo(5, -2.2); wing.lineTo(5, -3.2); wing.lineTo(0, -3.4);
  const wg = new THREE.ExtrudeGeometry(wing, { depth: 0.12, bevelEnabled: false });
  for (const s of [-1, 1]) {
    const w = add(g, wg, body, s * 0.5, -0.1, 0, Math.PI / 2, 0, 0); w.scale.x = s;
    const tail = new THREE.Shape(); tail.moveTo(0, 0); tail.lineTo(0.4, 2.2); tail.lineTo(1.5, 2.2); tail.lineTo(2.2, 0);
    add(g, new THREE.ExtrudeGeometry(tail, { depth: 0.08, bevelEnabled: false }), body, s * 0.6, 0.5, -4.4, 0, -Math.PI / 2, s * -0.35);
    const hs = add(g, wg, body, s * 0.5, 0, -4.2, Math.PI / 2, 0, 0); hs.scale.set(s * 0.45, 0.45, 1);
    add(g, CY(0.1, 0.1, 2.4, 10), mat('#d9dde0', 0.4, 0.3), s * 3.0, -0.35, -0.8, Math.PI / 2); // missile
    add(g, B(0.6, 0.35, 2.5), dark, s * 0.95, -0.35, 1.2);                   // intake
  }
  add(g, CY(0.7, 0.6, 0.8, 20), dark, 0, 0, -4.9, Math.PI / 2);             // nozzle
  const flame = add(g, new THREE.ConeGeometry(0.5, 2.4, 16), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.8 }), 0, 0, -6.4, -Math.PI / 2);
  flame.castShadow = false;
  const gear = new THREE.Group(); g.add(gear);
  for (const [x, z] of [[0, 4.5], [1.4, -1], [-1.4, -1]]) {
    add(gear, CY(0.06, 0.06, 1.3), mat('#333', 0.5, 0.6), x, -0.95, z);
    add(gear, CY(0.28, 0.28, 0.2, 16), mat('#111', 0.9, 0), x, -1.5, z, 0, 0, Math.PI / 2);
  }
  g.userData = { flame, gear };
  return g;
}

export function makeTruck(col = '#59603a') {
  const g = new THREE.Group(), body = mat(col, 0.8, 0.2), canvasM = mat('#6f6a4b', 0.95, 0);
  add(g, B(2.4, 1.4, 1.9), body, 0, 1.6, 2.3);                              // cab
  add(g, B(2.3, 0.9, 1.2), body, 0, 1.3, 3.75);                             // hood
  add(g, B(2.0, 0.6, 0.05), GLASS(), 0, 2.0, 3.27);                         // windscreen
  add(g, B(2.5, 0.25, 5.2), mat('#2b2d27', 0.8, 0.3), 0, 0.95, -0.9);       // chassis
  add(g, B(2.5, 0.7, 4.6), body, 0, 1.45, -1.1);                            // bed
  add(g, new THREE.CylinderGeometry(1.25, 1.25, 4.6, 20, 1, false, -Math.PI / 2, Math.PI), canvasM, 0, 1.8, -1.1, -Math.PI / 2); // canvas cover
  const wheels = [];
  for (const s of [-1, 1]) for (const z of [3.4, -0.6, -2.3]) { const w = wheel(g, 0.55, 0.45, s * 1.15, 0.55, z); w.front = z > 3; wheels.push(w); }
  const lights = lightSet(g, [[-0.85, 1.25, 4.36], [0.85, 1.25, 4.36]], [[-1.05, 1.15, -3.52], [1.05, 1.15, -3.52]]);
  g.userData = { wheels, ...lights };
  add(g, B(0.6, 0.6, 0.6), mat('#a23b2b', 0.7, 0), 0, 2.9, -1.1);           // red cross crate
  return g;
}

// head lights (emissive) and brake lights (emissive, brightened while braking)
function lightSet(g, heads, brakes) {
  const hm = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#fff1c4', emissiveIntensity: 0.6 });
  const bm = new THREE.MeshStandardMaterial({ color: '#5a0d0d', emissive: '#ff2a1a', emissiveIntensity: 0.15 });
  for (const p of heads) add(g, CY(0.14, 0.14, 0.08, 14), hm, ...p, Math.PI / 2).castShadow = false;
  for (const p of brakes) add(g, B(0.3, 0.14, 0.06), bm, ...p).castShadow = false;
  return { headMat: hm, brakeMat: bm };
}

export function makeJeep(col = '#4e5a35') {
  const g = new THREE.Group(), body = mat(col, 0.75, 0.25), dark = mat('#22251f', 0.8, 0.3), seat = mat('#2e2a22', 0.9, 0);
  add(g, B(1.9, 0.5, 4.1), body, 0, 0.85, 0);                                // tub
  add(g, B(1.8, 0.35, 1.4), body, 0, 1.15, 1.35, -0.06);                      // hood
  add(g, B(1.95, 0.12, 0.6), dark, 0, 0.75, 2.15);                            // bumper
  add(g, B(1.2, 0.35, 0.06), mat('#1b1b1b', 0.6, 0.3), 0, 1.0, 2.06);         // grille
  add(g, B(1.8, 0.6, 0.06), dark, 0, 1.6, 0.62, -0.25);                       // windscreen frame
  add(g, B(1.6, 0.45, 0.02), mat('#1b2a33', 0.05, 0.9, { transparent: true, opacity: 0.45 }), 0, 1.62, 0.64, -0.25);
  for (const x of [-0.45, 0.45]) { add(g, B(0.55, 0.15, 0.55), seat, x, 1.18, -0.05); add(g, B(0.55, 0.55, 0.12), seat, x, 1.45, -0.32); }
  add(g, B(1.5, 0.15, 0.6), seat, 0, 1.18, -1.2);
  for (const x of [-0.88, 0.88]) { add(g, CY(0.04, 0.04, 1.0), dark, x, 1.6, -0.6); add(g, CY(0.04, 0.04, 1.0), dark, x, 1.6, -1.6); }
  add(g, CY(0.04, 0.04, 1.8), dark, 0, 2.1, -0.6, 0, 0, Math.PI / 2); add(g, CY(0.04, 0.04, 1.8), dark, 0, 2.1, -1.6, 0, 0, Math.PI / 2);
  add(g, CY(0.36, 0.36, 0.24, 16), mat('#1a1a1a', 0.9, 0), 0, 1.2, -2.15, Math.PI / 2); // spare wheel
  for (const s of [-1, 1]) add(g, B(0.3, 0.1, 1.2), body, s * 1.0, 1.08, 1.4);            // fenders
  const wheels = [];
  for (const s of [-1, 1]) for (const z of [1.35, -1.35]) { const w = wheel(g, 0.42, 0.32, s * 0.98, 0.42, z, '#3a3d33'); w.front = z > 0; wheels.push(w); }
  const lights = lightSet(g, [[-0.65, 1.12, 2.08], [0.65, 1.12, 2.08]], [[-0.8, 0.95, -2.06], [0.8, 0.95, -2.06]]);
  g.userData = { wheels, ...lights };
  return g;
}

export function makeBoat(col = '#e9e6dc') {
  const g = new THREE.Group(), hullM = mat(col, 0.45, 0.1), stripe = mat('#2b5a78', 0.5, 0.1), dark = mat('#22262a', 0.6, 0.4);
  const sh = new THREE.Shape(); sh.moveTo(-1.1, -3); sh.lineTo(1.1, -3); sh.lineTo(1.15, 1.2); sh.quadraticCurveTo(0.9, 2.8, 0, 3.6); sh.quadraticCurveTo(-0.9, 2.8, -1.15, 1.2); sh.closePath();
  const hull = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  add(g, hull, hullM, 0, 0.9, 0, Math.PI / 2);                                // hull (extruded downward)
  const st = add(g, hull, stripe, 0, 0.5, 0, Math.PI / 2); st.scale.set(0.97, 0.97, 0.35);
  add(g, B(1.9, 0.05, 4.6), mat('#b9a27c', 0.8, 0), 0, 0.92, -0.3);           // deck
  add(g, B(0.9, 0.8, 0.7), mat('#d8d4c8', 0.5, 0.1), 0, 1.3, 0.6);            // console
  add(g, B(1.0, 0.5, 0.05), mat('#1b2a33', 0.05, 0.9, { transparent: true, opacity: 0.5 }), 0, 1.9, 0.95, -0.4);
  add(g, B(0.7, 0.2, 0.6), mat('#2e2a22', 0.9, 0), 0, 1.05, -0.4);            // seat
  add(g, B(0.4, 0.9, 0.4), dark, 0, 0.9, -3.15);                              // outboard
  const prop = new THREE.Group(); prop.position.set(0, 0.25, -3.25); g.add(prop);
  for (let i = 0; i < 3; i++) { const b = add(prop, B(0.05, 0.3, 0.08), dark); b.rotation.z = i * 2.1; }
  for (const s of [-1, 1]) add(g, CY(0.025, 0.025, 3.2), mat('#c9c9c9', 0.3, 0.8), s * 1.0, 1.25, 0.8, Math.PI / 2);
  g.userData = { prop };
  return g;
}

// Procedural stand-ins. They are only used when the real model in assets/ is missing or was
// rejected, and they always carry a red PLACEHOLDER label (see makeVehicle).
export const VEHICLE_MAKERS = { tank: makeTank, heli: makeHeli, jet: makeJet, truck: makeTruck, jeep: makeJeep, boat: makeBoat };

// The one entry point for vehicle models: the licensed asset when it is present and valid,
// otherwise the labelled stand-in (reported in the asset report).
export function makeVehicle(id, { tint = null, label = true } = {}) {
  if (assetOk(id)) {
    const inner = instantiateVehicle(id), v = new THREE.Group();
    // physics places these origins at skid / gear / waterline height; real models are ground-aligned
    inner.position.y = -({ heli: 1.4, jet: 1.55, boat: 0.4 }[id] || 0);
    v.add(inner); v.userData = inner.userData;
    if (tint) v.traverse(o => { if (o.isMesh && !o.material.emissive?.getHex()) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); } });
    return v;
  }
  const maker = VEHICLE_MAKERS[id];
  if (!maker) throw new Error(`No model and no stand-in for vehicle "${id}" — add assets/ for it`);
  notePlaceholder(id);
  const g = maker(tint && id === 'tank' ? '#6a5a3a' : undefined);
  g.userData.placeholder = true;
  if (label) { const l = placeholderLabel(), b = new THREE.Box3().setFromObject(g); l.position.set(0, b.max.y + 0.9, 0); g.add(l); }
  return g;
}

// ---------- textures ----------
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 4; return t;
}
let winTex, crateTex, concreteTex;
function windows() {
  return winTex || (winTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#b8ad97'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      x.fillStyle = '#8a816f'; x.fillRect(c * 64 + 10, r * 64 + 12, 44, 40);
      x.fillStyle = Math.random() < 0.3 ? '#2a2f33' : '#3e5463'; x.fillRect(c * 64 + 14, r * 64 + 16, 36, 32);
      x.fillStyle = '#ffffff22'; x.fillRect(c * 64 + 14, r * 64 + 16, 36, 6);
    }
  }));
}
function crate() {
  return crateTex || (crateTex = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#7a5b34'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#6d5030' : '#84643b'; x.fillRect(0, i * 22, w, 20); }
    x.strokeStyle = '#4a3520'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
    x.beginPath(); x.moveTo(8, 8); x.lineTo(w - 8, h - 8); x.stroke();
  }));
}
export function concrete() {
  return concreteTex || (concreteTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#5d6063'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { const v = 70 + Math.random() * 40; x.fillStyle = `rgba(${v},${v},${v + 4},.35)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    x.strokeStyle = '#3f4245'; x.lineWidth = 2; x.strokeRect(0, 0, w, h);
  }, [20, 20]));
}

// ---------- props (each returns {obj, box?}) ----------
export function makeBuilding(w, h, d) {
  const t = windows().clone(); t.repeat.set(w / 8, h / 8); t.needsUpdate = true;
  const t2 = t.clone(); t2.repeat.set(d / 8, h / 8); t2.needsUpdate = true;
  const roof = mat('#55524a', 0.9, 0), side = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }), side2 = new THREE.MeshStandardMaterial({ map: t2, roughness: 0.85 });
  const g = new THREE.Group();
  const m = new THREE.Mesh(B(w, h, d), [side2, side2, roof, roof, side, side]);
  m.position.y = h / 2; m.castShadow = m.receiveShadow = true; g.add(m);
  add(g, B(w + 0.3, 0.5, 0.3), roof, 0, h + 0.25, d / 2); add(g, B(w + 0.3, 0.5, 0.3), roof, 0, h + 0.25, -d / 2);
  add(g, B(0.3, 0.5, d), roof, w / 2, h + 0.25, 0); add(g, B(0.3, 0.5, d), roof, -w / 2, h + 0.25, 0);
  add(g, B(1.4, 0.9, 1.4), mat('#8d9195', 0.5, 0.6), w * 0.2, h + 0.45, d * 0.15);     // AC unit
  return g;
}
export function makeCrate(s = 1.2) { const g = new THREE.Group(); add(g, B(s, s, s), new THREE.MeshStandardMaterial({ map: crate(), roughness: 0.85 }), 0, s / 2, 0); return g; }
export function makeBarrel(col = '#7a2a1f') {
  const g = new THREE.Group(), m = mat(col, 0.55, 0.5);
  add(g, CY(0.4, 0.4, 1.2, 18), m, 0, 0.6, 0);
  for (const y of [0.25, 0.95]) add(g, new THREE.TorusGeometry(0.405, 0.025, 6, 20), m, 0, y, 0, Math.PI / 2);
  return g;
}
export function makeSandbags(len = 4) {
  const g = new THREE.Group(), m = mat('#9c8b62', 0.95, 0), geo = new THREE.CapsuleGeometry(0.22, 0.45, 4, 8);
  for (let row = 0; row < 3; row++) for (let i = 0; i < len / 0.72; i++) {
    const s = add(g, geo, m, -len / 2 + i * 0.72 + (row % 2) * 0.36, 0.2 + row * 0.36, 0, 0, 0, Math.PI / 2);
    s.scale.set(1, 1, 0.7);
  }
  return g;
}
export function makeTower() {
  const g = new THREE.Group(), wood = mat('#5a4630', 0.9, 0);
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) add(g, B(0.25, 6, 0.25), wood, x, 3, z);
  add(g, B(3.2, 0.25, 3.2), wood, 0, 6, 0);
  for (const [x, z, ry] of [[0, 1.5, 0], [0, -1.5, 0], [1.5, 0, Math.PI / 2], [-1.5, 0, Math.PI / 2]]) add(g, B(3.2, 1, 0.12), wood, x, 6.6, z, 0, ry);
  add(g, new THREE.ConeGeometry(2.6, 1.4, 4), mat('#3f4a2c', 0.9, 0), 0, 8.4, 0, 0, Math.PI / 4);
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) add(g, B(0.12, 1.6, 0.12), wood, x, 7.3, z);
  return g;
}
export function makeTree(s = 1) {
  const g = new THREE.Group();
  add(g, CY(0.15 * s, 0.25 * s, 2.4 * s, 8), mat('#5a4330', 0.95, 0), 0, 1.2 * s, 0);
  const leaf = mat('#3d5a2a', 0.9, 0);
  for (let i = 0; i < 3; i++) add(g, new THREE.ConeGeometry((1.9 - i * 0.45) * s, 2.2 * s, 9), leaf, 0, (2.4 + i * 1.1) * s, 0);
  return g;
}
export function makeRock(s = 1) {
  const g = new THREE.Group(); const r = add(g, new THREE.DodecahedronGeometry(s, 0), mat('#77756d', 0.95, 0), 0, s * 0.5, 0);
  r.scale.set(1, 0.6, 0.8); r.rotation.y = Math.random() * 6; return g;
}
export function makeFlag(colors, code) {
  const g = new THREE.Group();
  add(g, CY(0.07, 0.09, 9, 10), mat('#c9c9c9', 0.3, 0.8), 0, 4.5, 0);
  const tex = canvasTex(256, 160, (x, w, h) => {
    x.fillStyle = colors[0]; x.fillRect(0, 0, w, h / 2); x.fillStyle = colors[1]; x.fillRect(0, h / 2, w, h / 2);
    x.fillStyle = '#fff'; x.strokeStyle = '#0008'; x.lineWidth = 6; x.font = 'bold 64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.strokeText(code, w / 2, h / 2); x.fillText(code, w / 2, h / 2);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const geo = new THREE.PlaneGeometry(3.2, 2, 16, 4); geo.translate(1.6, 0, 0);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
  cloth.position.y = 7.8; cloth.castShadow = true; g.add(cloth);
  g.userData.cloth = cloth; g.userData.base = geo.attributes.position.array.slice();
  return g;
}
export function waveFlag(f, t) {
  const pos = f.userData.cloth.geometry.attributes.position, b = f.userData.base;
  for (let i = 0; i < pos.count; i++) { const x = b[i * 3]; pos.setZ(i, Math.sin(x * 2 - t * 5) * 0.15 * x / 3.2); }
  pos.needsUpdate = true;
}
