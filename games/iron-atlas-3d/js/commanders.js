// The 15 playable commanders.
//
// Each commander has its own model slot in assets/manifest.json ("cmd_<id>", file
// characters/commanders/<id>/<id>.glb). When a licensed, rigged model is in that slot it is
// used as-is: the player character, the lobby preview and the gameplay.
//
// Until then the commander is a STAND-IN: the shared rigged soldier, re-textured from its
// own texture with this commander's colours and camouflage, plus simple identification
// pieces (beret, cap, scarf, goggles, ghillie shell). Stand-ins are marked as such in the
// commander menu and the asset report. They are not finished characters.
import * as THREE from 'three';

// palette slots of the stand-in texture: plate (armour panels), cloth, dark (straps / undersuit), metal, accent (stripes)
export const COMMANDERS = [
  { id: 'black', name: 'Black Tactical Commander', role: 'Special forces · night raids', desc: 'All-black plate carrier, gloves and helmet with goggles. Built for close-quarters raids.',
    look: { plate: '#2b2d30', cloth: '#1e2022', dark: '#101112', metal: '#40464c', accent: '#3a3e42', head: ['goggles'], visor: '#0c0d0e' } },
  { id: 'desert', name: 'Desert Camouflage Commander', role: 'Arid operations', desc: 'Desert-pattern combat uniform, coyote vest and goggled helmet.',
    look: { camo: { type: 'blotch', colors: ['#cdb68c', '#a98c62', '#7d6548', '#dccaa3'], on: ['plate', 'cloth'], scale: 46 }, dark: '#5b4a36', metal: '#6c6450', accent: '#8a7350', head: ['goggles'] } },
  { id: 'ghillie', name: 'Ghillie Suit Commander', role: 'Forest reconnaissance', desc: 'Full woodland ghillie suit over a green uniform; hooded, nearly invisible in foliage.',
    look: { camo: { type: 'blotch', colors: ['#4a5a2c', '#33401f', '#6b7436', '#26301a'], on: ['plate', 'cloth'], scale: 30 }, dark: '#1f2616', metal: '#4b5240', accent: '#3d4a26', ghillie: ['#5d6e2f', '#3e4c22', '#7d8840', '#4d3f24'], head: ['hood'], hood: '#3c4a24' } },
  { id: 'arctic', name: 'Arctic Camouflage Commander', role: 'Urban and snow operations', desc: 'Grey-white digital camouflage, black plate carrier and patrol cap.',
    look: { camo: { type: 'digital', colors: ['#e4e6e8', '#b4b9bf', '#6f757c', '#2e3236'], on: ['plate', 'cloth'], scale: 9 }, dark: '#1c1e20', metal: '#50565c', accent: '#2e3236', head: ['patrolCap'], cap: '#9fa5ab', capCamo: true } },
  { id: 'army', name: 'Formal Army Officer', role: 'Army command', desc: 'Dark-green service dress, gold insignia and a regimental beret.',
    look: { plate: '#3e4b34', cloth: '#323d2b', dark: '#18190f', metal: '#c9a74a', accent: '#b8202a', head: ['beret'], beret: '#2f3a26', badge: '#d9b45a' } },
  { id: 'naval', name: 'White Naval Officer', role: 'Fleet command', desc: 'White naval dress uniform with gold rank and a peaked officer cap.',
    look: { plate: '#efefea', cloth: '#e4e4de', dark: '#20232a', metal: '#cfae52', accent: '#cfae52', head: ['peakedCap'], cap: '#f2f2ee', band: '#14161c' } },
  { id: 'airforce', name: 'Blue Air Force Officer', role: 'Air command', desc: 'Air-force blue service dress, gold wings and a peaked cap.',
    look: { plate: '#2d4170', cloth: '#25375f', dark: '#11141d', metal: '#cfae52', accent: '#cfae52', head: ['peakedCap'], cap: '#26375e', band: '#0e1424' } },
  { id: 'opfemale', name: 'Female Tactical Operator', role: 'Infiltration specialist', desc: 'Olive combat trousers, dark top, holster and knee pads.', female: true,
    look: { plate: '#5d5b3d', cloth: '#3e3b31', dark: '#1d1c1a', metal: '#5a5a52', accent: '#4c4a36', head: ['goggles'] } },
  { id: 'officerf', name: 'Female Green Military Officer', role: 'Field officer', desc: 'Green field uniform, rolled sleeves, belt kit and a green beret.', female: true,
    look: { plate: '#57643f', cloth: '#4b5737', dark: '#1d2216', metal: '#9b8a4a', accent: '#b8202a', head: ['beret'], beret: '#3b4a2a', badge: '#d9b45a' } },
  { id: 'merc', name: 'Special Operations Mercenary', role: 'Contractor', desc: 'Brown leather jacket, denim, chest rig, aviator goggles and scarf.',
    look: { plate: '#6e4629', cloth: '#3c4c66', dark: '#2a2420', metal: '#6c6458', accent: '#8b5a34', head: ['goggles', 'scarf'], scarf: '#7a6a52' } },
  { id: 'armored', name: 'Advanced Armored Commander', role: 'Prototype exo-armour', desc: 'Black composite armour with blue light strips and a glowing visor.',
    look: { plate: '#16191f', cloth: '#10131a', dark: '#090b0f', metal: '#2a3442', accent: '#1d6dff', glow: '#2aa8ff', visor: '#2aa8ff', visorGlow: true } },
  { id: 'rescue', name: 'Rescue and Security Commander', role: 'Rescue and security', desc: 'Dark protective suit with hi-vis yellow bands and a yellow helmet.',
    look: { plate: '#202226', cloth: '#25272b', dark: '#121315', metal: '#5a5e64', accent: '#f2d21b', bands: '#f2d21b', head: ['hardHat'], hat: '#e8c31a' } },
  { id: 'winter', name: 'Winter Operations Commander', role: 'Mountain and arctic warfare', desc: 'Snow camouflage parka, fur-lined hood and goggles.',
    look: { camo: { type: 'blotch', colors: ['#f1f2f3', '#d6d9dc', '#a9aeb3', '#6c7177'], on: ['plate', 'cloth'], scale: 40 }, dark: '#3a3e42', metal: '#7a8088', accent: '#9aa0a6', head: ['furHood', 'goggles'], fur: '#d8d2c4' } },
  { id: 'scarf', name: 'Desert Scarf Commander', role: 'Desert long-range patrol', desc: 'Sand-coloured robes, shemagh scarf over the face and a wrapped head.',
    look: { plate: '#c6ae84', cloth: '#b29a70', dark: '#5e4d36', metal: '#857558', accent: '#9a8360', head: ['hood', 'scarf'], hood: '#bfa67a', scarf: '#cdb78f' } },
  { id: 'sniper', name: 'Ghillie Sniper Commander', role: 'Long-range marksman', desc: 'Dry-grass ghillie suit for desert scrub; hooded sniper.',
    look: { camo: { type: 'blotch', colors: ['#8a7a42', '#6a5c30', '#a89a58', '#4c4426'], on: ['plate', 'cloth'], scale: 30 }, dark: '#2e2a1a', metal: '#5e5840', accent: '#6a5c30', ghillie: ['#9c8c48', '#7a6c34', '#b8aa66', '#5a4e2a'], head: ['hood'], hood: '#7a6c38' } },
];
export const DEFAULT_COMMANDER = 'black';
export const commanderById = id => COMMANDERS.find(c => c.id === id) || COMMANDERS[0];
export const slotId = id => 'cmd_' + id;
const HEADGEAR = new Set(['beret', 'peakedCap', 'patrolCap', 'hood', 'furHood', 'hardHat']);
export const hasHeadgear = c => (c.look.head || []).some(h => HEADGEAR.has(h));

// ---------- stand-in skin: recolour the shared soldier texture per commander ----------
const skinCache = new Map(); // id -> {map, emissive}; small LRU, these are 1024² canvases
function rgb(h) { const c = new THREE.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; }
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function valueNoise(W, cell, seed) { // smooth value noise sampled on a W×W grid
  const out = new Float32Array(W * W), n = Math.ceil(W / cell) + 2, g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = hash(i % n, (i / n) | 0, seed);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const fx = x / cell, fy = y / cell, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[iy * n + ix], b = g[iy * n + ix + 1], c = g[(iy + 1) * n + ix], d = g[(iy + 1) * n + ix + 1];
    out[y * W + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  return out;
}
function camoIndex(cfg, W) {
  const idx = new Uint8Array(W * W), k = cfg.colors.length;
  if (cfg.type === 'digital') {
    const n1 = valueNoise(W, cfg.scale * 6, 11), n2 = valueNoise(W, cfg.scale * 2.5, 23), b = cfg.scale;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const qx = Math.floor(x / b) * b, qy = Math.floor(y / b) * b, i = qy * W + qx;
      const v = n1[i] * 0.65 + n2[i] * 0.35 + (hash(qx, qy, 5) - 0.5) * 0.18;
      idx[y * W + x] = Math.min(k - 1, Math.max(0, Math.floor((v - 0.2) / 0.6 * k)));
    }
  } else {
    const n1 = valueNoise(W, cfg.scale, 7), n2 = valueNoise(W, cfg.scale * 0.4, 13);
    for (let i = 0; i < W * W; i++) { const v = n1[i] * 0.75 + n2[i] * 0.25; idx[i] = Math.min(k - 1, Math.max(0, Math.floor((v - 0.22) / 0.56 * k))); }
  }
  return idx;
}
export function commanderSkin(c, baseImage) {
  if (skinCache.has(c.id)) { const s = skinCache.get(c.id); skinCache.delete(c.id); skinCache.set(c.id, s); return s; }
  const W = 1024, cv = document.createElement('canvas'); cv.width = cv.height = W;
  const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(baseImage, 0, 0, W, W);
  const img = x.getImageData(0, 0, W, W), d = img.data, L = c.look;
  const col = { plate: rgb(L.plate || '#888'), cloth: rgb(L.cloth || '#666'), dark: rgb(L.dark || '#222'), metal: rgb(L.metal || '#777'), accent: rgb(L.accent || '#a33') };
  const ref = { plate: 178, cloth: 82, dark: 34, metal: 112, accent: 92 };
  const camo = L.camo && camoIndex(L.camo, W), camoCols = L.camo?.colors.map(rgb), camoOn = new Set(L.camo?.on || []);
  const glow = L.glow && rgb(L.glow);
  const em = glow ? x.createImageData(W, W) : null;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), lum = 0.299 * r + 0.587 * g + 0.114 * b, sat = mx ? (mx - mn) / mx : 0;
    let cls;
    if (r > 110 && r > g * 1.7 && r > b * 1.7) cls = 'accent';
    else if (r >= g && g >= b && sat > 0.18 && lum > 105) cls = 'plate';
    else if (g >= r * 0.92 && g > b * 1.08 && sat > 0.12 && lum > 38) cls = 'cloth';
    else if (b >= r * 0.92 && lum > 62 && sat < 0.35) cls = 'metal';
    else cls = 'dark';
    const t = camo && camoOn.has(cls) ? camoCols[camo[p]] : col[cls];
    const f = Math.min(1.45, Math.max(0.35, lum / ref[cls]));
    d[i] = Math.min(255, t[0] * f); d[i + 1] = Math.min(255, t[1] * f); d[i + 2] = Math.min(255, t[2] * f);
    if (em && (cls === 'accent' || cls === 'metal')) { const e = em.data; e[i] = glow[0]; e[i + 1] = glow[1]; e[i + 2] = glow[2]; e[i + 3] = 255; }
  }
  x.putImageData(img, 0, 0);
  const tex = t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; };
  const out = { map: tex(new THREE.CanvasTexture(cv)), emissive: null };
  if (em) { const c2 = document.createElement('canvas'); c2.width = c2.height = W; c2.getContext('2d').putImageData(em, 0, 0); out.emissive = tex(new THREE.CanvasTexture(c2)); }
  skinCache.set(c.id, out);
  while (skinCache.size > 3) { const [k, v] = skinCache.entries().next().value; skinCache.delete(k); v.map.dispose(); v.emissive?.dispose(); }
  return out;
}

// ---------- ghillie shell: alpha-tested strand layers that follow the skeleton ----------
const strandTex = {};
function strands(colors) {
  const key = colors.join(); if (strandTex[key]) return strandTex[key];
  const W = 512, cv = document.createElement('canvas'); cv.width = cv.height = W; const x = cv.getContext('2d');
  x.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const px = Math.random() * W, py = Math.random() * W, a = Math.random() * Math.PI * 2, l = 6 + Math.random() * 16;
    x.strokeStyle = colors[(Math.random() * colors.length) | 0]; x.lineWidth = 1.5 + Math.random() * 2.5;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
  return (strandTex[key] = t);
}
function addGhillie(model, colors) {
  const skinned = []; model.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); });
  for (const m of skinned) {
    const s = new THREE.Vector3(); m.getWorldScale(s); const unit = 1 / (s.x || 1);
    for (let k = 1; k <= 3; k++) {
      const mat = new THREE.MeshStandardMaterial({ map: strands(colors), alphaTest: 0.5, roughness: 1, metalness: 0, side: THREE.DoubleSide });
      const amt = 0.018 * k * unit;
      mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n  transformed += normalize(objectNormal) * ${amt.toFixed(5)} * (0.7 + 0.6 * fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453));`); };
      mat.customProgramCacheKey = () => 'ghillie' + amt.toFixed(5);
      const shell = new THREE.SkinnedMesh(m.geometry, mat);
      shell.bind(m.skeleton, m.bindMatrix); shell.castShadow = k === 3; shell.frustumCulled = false; shell.userData.ghillie = true;
      m.parent.add(shell); shell.position.copy(m.position); shell.quaternion.copy(m.quaternion); shell.scale.copy(m.scale);
    }
  }
}

// ---------- identification pieces (stand-in only) ----------
const M = (c, r = 0.85, m = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
function part(g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; }
// Positions are in head-bone space (metres): the stand-in helmet spans x ±0.10, y −0.06…0.26, z −0.10…0.18 (front).
const HEAD = {
  goggles(g) {
    const lens = M('#1a2a33', 0.12, 0.7), frame = M('#1c1c1c', 0.6, 0.2);
    const strap = part(g, new THREE.TorusGeometry(0.108, 0.01, 6, 36), frame, 0, 0.2, 0.035, Math.PI / 2); strap.scale.set(1, 1.32, 1);
    for (const s of [-1, 1]) {
      part(g, new THREE.CylinderGeometry(0.034, 0.034, 0.03, 20), frame, s * 0.045, 0.215, 0.163, Math.PI / 2 - 0.55);
      part(g, new THREE.CircleGeometry(0.027, 20), lens, s * 0.045, 0.224, 0.177, -0.55);
    }
  },
  beret(g, L) {
    const b = part(g, new THREE.SphereGeometry(0.135, 28, 14), M(L.beret, 0.95), -0.025, 0.25, 0.02, -0.05, 0, 0.25); b.scale.set(1, 0.4, 1.3);
    const band = part(g, new THREE.TorusGeometry(0.104, 0.012, 8, 32), M('#1a1a14', 0.9), 0, 0.225, 0.035, Math.PI / 2); band.scale.set(1, 1.35, 1);
    part(g, new THREE.CylinderGeometry(0.022, 0.022, 0.006, 16), M(L.badge || '#d9b45a', 0.3, 0.9), 0.055, 0.25, 0.165, Math.PI / 2 - 0.4);
  },
  peakedCap(g, L) {
    const cap = M(L.cap, 0.6), band = M(L.band || '#111', 0.7), gold = M('#d6b25a', 0.3, 0.9), peak = M('#0c0c0c', 0.2, 0.3);
    const c = new THREE.Group(); c.position.set(0, 0, 0.035); c.scale.set(1, 1, 1.32); g.add(c);
    part(c, new THREE.CylinderGeometry(0.11, 0.108, 0.06, 32), band, 0, 0.245, 0);
    part(c, new THREE.CylinderGeometry(0.15, 0.112, 0.06, 32), cap, 0, 0.3, -0.008, -0.08);
    part(c, new THREE.CylinderGeometry(0.1, 0.1, 0.008, 24, 1, false, -Math.PI / 2, Math.PI), peak, 0, 0.222, 0.05, -0.18);
    part(c, new THREE.TorusGeometry(0.112, 0.005, 6, 32, Math.PI), gold, 0, 0.226, 0.0, Math.PI / 2);
    part(g, new THREE.CylinderGeometry(0.024, 0.024, 0.006, 16), gold, 0, 0.27, 0.183, Math.PI / 2 - 0.15);
  },
  patrolCap(g, L) {
    const m = M(L.cap, 0.95), c = new THREE.Group(); c.position.set(0, 0, 0.035); c.scale.set(1, 1, 1.3); g.add(c);
    part(c, new THREE.CylinderGeometry(0.11, 0.112, 0.09, 28), m, 0, 0.26, 0);
    part(c, new THREE.CylinderGeometry(0.085, 0.085, 0.008, 20, 1, false, -Math.PI / 2, Math.PI), m, 0, 0.222, 0.07, -0.12);
  },
  hardHat(g, L) {
    const m = M(L.hat, 0.45, 0.05);
    const dome = part(g, new THREE.SphereGeometry(0.135, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), m, 0, 0.16, 0.04); dome.scale.set(1, 0.95, 1.35);
    const rim = part(g, new THREE.TorusGeometry(0.14, 0.018, 8, 32), m, 0, 0.16, 0.04, Math.PI / 2); rim.scale.set(1, 1.35, 1);
    part(g, new THREE.BoxGeometry(0.02, 0.04, 0.3), m, 0, 0.29, 0.04);
    part(g, new THREE.BoxGeometry(0.16, 0.05, 0.01), M('#d8d8d8', 0.3, 0.4), 0, 0.2, 0.215, -0.35);
  },
  hood(g, L) {
    // open-faced hood: a sphere with the front quarter cut away, opening facing +z
    const h = part(g, new THREE.SphereGeometry(0.128, 30, 18, Math.PI * 0.84, Math.PI * 1.32, 0, Math.PI * 0.8), M(L.hood, 1, 0, { side: THREE.DoubleSide }), 0, 0.115, 0.03);
    h.scale.set(0.95, 1.12, 1.22);
  },
  furHood(g, L) {
    HEAD.hood(g, { hood: '#c9ccd0' });
    part(g, new THREE.TorusGeometry(0.11, 0.035, 10, 32), M(L.fur, 1), 0, 0.11, 0.17, -0.1);
  },
  scarf(g, L) {
    const m = M(L.scarf, 1, 0, { side: THREE.DoubleSide });
    const s = part(g, new THREE.CylinderGeometry(0.12, 0.13, 0.1, 24, 1, true), m, 0, -0.02, 0.03); s.scale.z = 1.3;
    part(g, new THREE.BoxGeometry(0.08, 0.22, 0.02), m, 0.06, -0.14, -0.12, 0.2, 0, 0.1);
  },
};
function bands(model, bone, color, inv) {
  const m = M(color, 0.35, 0, { emissive: color, emissiveIntensity: 0.25 });
  for (const [b, r, at] of [['LeftArm', 0.07, 0.15], ['RightArm', 0.07, 0.15], ['LeftLeg', 0.075, 0.2], ['RightLeg', 0.075, 0.2], ['LeftUpLeg', 0.1, 0.15], ['RightUpLeg', 0.1, 0.15]]) {
    const n = bone(b); if (!n) continue; const s = inv(n);
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 6, 24), m); t.rotation.x = Math.PI / 2; t.position.y = at; t.scale.setScalar(s); t.position.multiplyScalar(s);
    n.add(t);
  }
}

// Dress the shared stand-in soldier as commander `c`. Returns the head-gear group (for hiding in first person).
export function dressStandIn(model, c, { bone, inv, head, baseImage }) {
  const L = c.look, skin = commanderSkin(c, baseImage);
  model.traverse(o => {
    if (!o.isMesh) return;
    const visor = /visor/i.test(o.material.name || o.name);
    const m = o.material.clone(); m.map = skin.map;
    if (visor && L.visor) { m.color.set(L.visor); m.roughness = 0.15; m.metalness = 0.6; }
    if (visor && L.visorGlow) { m.emissive.set(L.visor); m.emissiveIntensity = 1.4; }
    if (!visor && skin.emissive) { m.emissiveMap = skin.emissive; m.emissive.set('#ffffff'); m.emissiveIntensity = 1.6; }
    if (L.plate === '#efefea' || L.camo?.colors[0] === '#f1f2f3') m.roughness = 0.9;
    o.material = m;
  });
  if (L.ghillie) addGhillie(model, L.ghillie);
  if (L.bands) bands(model, bone, L.bands, inv);
  const g = new THREE.Group(), s = inv(head); g.scale.setScalar(s); head.add(g);
  for (const h of L.head || []) HEAD[h]?.(g, L);
  return g;
}
