// AssetManager: loads the models listed in assets/manifest.json, validates them,
// normalizes scale/orientation and maps their nodes onto the gameplay hooks the
// physics code drives (wheels, turret, muzzle, rotors, gear, control surfaces, lights).
// A missing or rejected model is never hidden: it is listed in the asset report,
// flagged in the HUD, and its placeholder carries a red "PLACEHOLDER" label.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const params = new URLSearchParams(location.search);
export const STRICT = params.has('strictAssets');           // refuse to start with missing required assets
const ALLOW_UNLICENSED = params.has('allowUnlicensed');      // local testing only

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FWD = { '+z': 0, '-z': Math.PI, '+x': -Math.PI / 2, '-x': Math.PI / 2 };
const AUTO = {
  wheels: /(wheel|tire|tyre|roue|rad)(?!.*(steer|spare|well|arch|cover))/i,
  rotor: /(main.?rotor|rotor.?main|^rotor$|mainblade|rotor_?top|top.?rotor)/i,
  tailRotor: /(tail.?rotor|rotor.?tail|back.?rotor|antitorque)/i,
  gear: /(gear|strut|landing|wheel)/i,
  prop: /(prop|propeller|screw|impeller)/i,
};

export const registry = { manifest: null, byId: {}, ready: false, usedPlaceholders: new Set() };

// ---------- loading ----------
export async function loadAssetManifest(onProgress = () => {}) {
  let manifest;
  try { manifest = await (await fetch('assets/manifest.json', { cache: 'no-cache' })).json(); }
  catch (e) { registry.manifest = { assets: [] }; registry.error = 'assets/manifest.json could not be read: ' + e.message; registry.ready = true; return registry; }
  registry.manifest = manifest;
  // lazy slots (the 15 commanders) are fetched only when previewed or selected
  const list = manifest.assets.filter(a => !a.lazy);
  for (const a of manifest.assets) if (a.lazy) registry.byId[a.id] = { def: a, status: 'notLoaded', issues: ['Loaded on demand when this character is previewed or selected'], stats: {} };
  let done = 0;
  await Promise.all(list.map(a => loadOne(a).finally(() => onProgress(++done / list.length))));
  for (const rec of Object.values(registry.byId)) borrowClips(rec);
  registry.ready = true;
  return registry;
}
async function loadOne(a) {
  const rec = registry.byId[a.id] = { def: a, status: 'loading', issues: [], stats: {} };
  try {
    const gltf = await loadGLB('assets/' + a.file);
    if (!gltf) { rec.status = 'missing'; rec.issues.push(`File not found: assets/${a.file}`); return rec; }
    rec.gltf = gltf;
    if (a.type === 'character') {
      rec.clips = [...gltf.animations];
      for (const f of a.animations || []) {
        const g = await loadGLB('assets/' + f);
        if (!g) { rec.issues.push(`Animation file not found: assets/${f}`); continue; }
        rec.clips.push(...g.animations);
      }
    }
    borrowClips(rec);
    validate(rec);
  } catch (e) { rec.status = 'failed'; rec.issues.push('Load error: ' + (e.message || e)); }
  return rec;
}
// characters can borrow another character's animation set (same skeleton)
function borrowClips(rec) {
  const from = rec.def.useAnimationsFrom && registry.byId[rec.def.useAnimationsFrom];
  if (rec.gltf && from?.clips?.length && !rec.clips?.length) rec.clips = from.clips;
}
const pending = {};
// Load a lazy slot once; resolves to its record (status ok / missing / rejected / failed).
export function ensureAsset(id) {
  const rec = registry.byId[id];
  if (!rec) return Promise.resolve(null);
  if (rec.status !== 'notLoaded') return pending[id] || Promise.resolve(rec);
  rec.status = 'loading';
  return (pending[id] = loadOne(rec.def).then(r => {
    if (r.status !== 'ok') console.warn(`[assets] ${id}: ${r.status} — ${r.issues.join('; ')}`);
    document.dispatchEvent(new CustomEvent('asset-loaded', { detail: id }));
    return r;
  }));
}
function loadGLB(url) {
  return new Promise((res, rej) => loader.load(url, res, undefined, err => {
    const status = err?.target?.status ?? (/404|Not Found/i.test(String(err?.message)) ? 404 : 0);
    if (status === 404 || /Unexpected token '<'|JSON/i.test(String(err?.message))) res(null); else rej(err);
  }));
}

// ---------- validation (runs on every model before it is accepted) ----------
function validate(rec) {
  const a = rec.def, root = rec.gltf.scene, S = rec.stats, I = rec.issues;
  let tris = 0, meshes = 0, skinned = 0, maxTex = 0, missingTex = 0;
  const mats = new Set();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    meshes++; if (o.isSkinnedMesh) skinned++;
    const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    for (const m of [].concat(o.material)) mats.add(m);
  });
  const maps = { map: 0, normalMap: 0, roughnessMap: 0, metalnessMap: 0, aoMap: 0 };
  for (const m of mats) for (const k in maps) {
    const t = m[k]; if (!t) continue; maps[k]++;
    const img = t.image; if (!img) { missingTex++; continue; }
    maxTex = Math.max(maxTex, img.width || 0, img.height || 0);
  }
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(V());
  Object.assign(S, { triangles: Math.round(tris), meshes, skinned, materials: mats.size, maps, maxTexture: maxTex, size: size.toArray().map(v => +v.toFixed(2)) });
  if (!meshes) I.push('No meshes in the file');
  if (missingTex) I.push(`${missingTex} texture(s) failed to load`);
  if (!maps.map) I.push('No base-colour textures (flat colours only)');
  if (!maps.normalMap) I.push('No normal maps');
  if (a.budget && tris > a.budget.maxTriangles) I.push(`Over the mobile triangle budget: ${Math.round(tris)} > ${a.budget.maxTriangles}`);
  if (a.budget && maxTex > a.budget.maxTextureSize) I.push(`Texture larger than ${a.budget.maxTextureSize}px (${maxTex}px) — resize for mobile`);
  if (a.type === 'character') {
    if (!skinned) I.push('Character has no skinned mesh / skeleton');
    const names = new Set(rec.clips.map(c => c.name));
    S.clips = rec.clips.map(c => c.name);
    rec.missingClips = Object.entries(a.clips || {}).filter(([, n]) => !names.has(n)).map(([k]) => k);
    if (rec.missingClips.length) I.push('Missing animation clips: ' + rec.missingClips.join(', '));
    for (const [role, name] of Object.entries(a.bones || {})) if (!findBone(root, name)) I.push(`Bone not found for ${role}: "${name}"`);
  }
  const L = a.license || {};
  rec.licensed = !!(L.name && L.source && L.commercialUse === true);
  if (!rec.licensed) I.push('License not recorded in manifest (name, source, commercialUse: true)');
  const fatal = !meshes || (a.type === 'character' && !skinned) || (!rec.licensed && !ALLOW_UNLICENSED);
  rec.status = fatal ? 'rejected' : 'ok';
}

// ---------- name matching ----------
const clean = s => String(s).replace(/[^a-z0-9*]/gi, '').toLowerCase();
function matcher(pattern) {
  if (pattern instanceof RegExp) return n => pattern.test(n);
  const re = new RegExp('^' + clean(pattern).split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
  return n => re.test(clean(n));
}
function findAll(root, pattern) {
  if (!pattern) return [];
  const m = matcher(pattern), out = [];
  root.traverse(o => { if (o !== root && m(o.name || '') && !out.some(p => isAncestor(p, o))) out.push(o); });
  return out;
}
const findOne = (root, p) => findAll(root, p)[0] || null;
function isAncestor(a, o) { for (let p = o.parent; p; p = p.parent) if (p === a) return true; return false; }
export function findBone(root, name) {
  const n = clean(name); let hit = null;
  root.traverse(o => { if (!hit && (o.isBone || o.type === 'Object3D' || o.isGroup) && (clean(o.name) === n || clean(o.name).endsWith(n))) hit = o; });
  return hit;
}

// ---------- status helpers ----------
export const assetOk = id => registry.byId[id]?.status === 'ok';
export function requiredMissing() {
  return Object.values(registry.byId).filter(r => r.status !== 'ok' && !r.def.optional && r.def.gameplay !== 'planned');
}
export function notePlaceholder(id) { registry.usedPlaceholders.add(id); document.dispatchEvent(new CustomEvent('asset-placeholder', { detail: id })); }

// ---------- normalization ----------
// Wrap the model so that: forward = +Z, origin at the ground centre, size from the manifest.
function normalize(obj, t = {}) {
  const inner = new THREE.Group(); inner.add(obj);
  inner.rotation.y = FWD[t.forward || '+z'] ?? 0;
  if (t.rotation) obj.rotation.set(...t.rotation);
  inner.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(inner), size = box.getSize(V());
  const s = t.scale || (t.length ? t.length / Math.max(size.z, 1e-3) : t.height ? t.height / Math.max(size.y, 1e-3) : 1);
  inner.scale.setScalar(s); inner.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(inner);
  const c = box.getCenter(V());
  inner.position.set(-c.x, t.groundAlign === false ? 0 : -box.min.y, -c.z);
  const holder = new THREE.Group(); holder.add(inner); holder.updateMatrixWorld(true);
  return holder;
}
// Re-parent a node under a pivot placed at `at` (holder space) so it rotates about that point.
function pivotFor(holder, node, at) {
  const pivot = new THREE.Group(); pivot.position.copy(at); holder.add(pivot); holder.updateMatrixWorld(true);
  pivot.attach(node); return pivot;
}
const localBox = (holder, node) => { holder.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(node); const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert(); return b.applyMatrix4(inv); };
const visGroup = nodes => ({ nodes, set visible(v) { for (const n of nodes) n.visible = v; }, get visible() { return nodes[0]?.visible ?? false; } });

// ---------- vehicles ----------
export function instantiateVehicle(id) {
  const rec = registry.byId[id]; const a = rec.def, H = a.hooks || {};
  const model = rec.gltf.scene.clone(true);
  model.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  const holder = normalize(model, a.transform);
  const u = holder.userData = { asset: id };
  const lb = n => localBox(holder, n);
  // wheels: {pivot (steer about y), spin (roll about x), r, front}
  const wheelNodes = H.wheels === 'auto' ? findAll(model, AUTO.wheels) : (H.wheels || []).flatMap(w => findAll(model, w.node || w));
  u.wheels = wheelNodes.map(n => {
    const b = lb(n), c = b.getCenter(V()), sz = b.getSize(V());
    const pivot = pivotFor(holder, n, c), spin = new THREE.Group(); pivot.add(spin); spin.attach(n);
    return { pivot, spin, r: Math.max(0.1, sz.y / 2), front: a.kind !== 'tank' && c.z > 0.3 };
  });
  // tank tracks: scroll the track texture along the hull
  u.tracks = (H.tracks || []).flatMap(p => findAll(model, p)).map(n => {
    const side = Math.sign(lb(n).getCenter(V()).x) || 1, mats = [];
    n.traverse(o => { if (o.isMesh && o.material.map) { o.material = o.material.clone(); o.material.map = o.material.map.clone(); o.material.map.wrapS = o.material.map.wrapT = THREE.RepeatWrapping; mats.push(o.material); } });
    return { side, mats };
  });
  if (H.steeringWheel) { const n = findOne(model, H.steeringWheel); if (n) u.steeringWheel = pivotFor(holder, n, lb(n).getCenter(V())); }
  if (H.turret) {
    const t = findOne(model, H.turret);
    if (t) {
      u.turret = pivotFor(holder, t, lb(t).getCenter(V()).setY(lb(t).min.y));
      const bar = H.barrel && findOne(t, H.barrel);
      if (bar) u.barrel = bar;
      u.muzzle = new THREE.Object3D();
      const bb = bar ? lb(bar) : lb(t);
      u.muzzle.position.set((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, bb.max.z);
      holder.add(u.muzzle); holder.updateMatrixWorld(true); u.turret.attach(u.muzzle);
    }
  }
  const spinPivot = (pattern, auto) => { const n = pattern === 'auto' ? findOne(model, auto) : findOne(model, pattern); return n ? pivotFor(holder, n, lb(n).getCenter(V())) : null; };
  if (H.rotor) u.rotor = spinPivot(H.rotor, AUTO.rotor);
  if (H.tailRotor) u.tail = spinPivot(H.tailRotor, AUTO.tailRotor);
  if (H.prop) u.prop = spinPivot(H.prop, AUTO.prop);
  if (H.gear) u.gear = visGroup(H.gear === 'auto' ? findAll(model, AUTO.gear) : H.gear.flatMap(p => findAll(model, p)));
  // control surfaces: rotate about a hinge on the leading (front) or trailing edge
  for (const key of ['ailerons', 'elevators', 'rudder', 'flaps']) {
    u[key] = (H[key] || []).flatMap(h => findAll(model, h.node || h).map(n => {
      const b = lb(n), c = b.getCenter(V()); c.z = (h.hinge === 'back' ? b.min.z : b.max.z);
      return { pivot: pivotFor(holder, n, c), axis: h.axis || (key === 'rudder' ? 'y' : 'x'), sign: h.sign || (c.x < 0 ? -1 : 1) };
    }));
  }
  // lights: clone materials so each vehicle can brake independently
  const emissive = (patterns, col) => {
    const m = new THREE.MeshStandardMaterial({ color: '#fff', emissive: col, emissiveIntensity: 0.2 });
    for (const n of (patterns || []).flatMap(p => findAll(model, p))) n.traverse(o => { if (o.isMesh) o.material = m; });
    return m;
  };
  u.headMat = emissive(H.headLights, '#fff1c4'); u.brakeMat = emissive(H.brakeLights, '#ff2a1a');
  // afterburner glow is an effect, not part of the model
  if (a.kind === 'jet') {
    const box = lb(model), glow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 16), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.75 }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(0, (box.min.y + box.max.y) / 2, box.min.z - 1); holder.add(glow); u.flame = glow;
    if (!u.gear) u.gear = visGroup([]);
  }
  return holder;
}

// ---------- props (weapons): scaled to their real length, centred, no ground alignment ----------
export function instantiateProp(id) {
  const rec = registry.byId[id], model = rec.gltf.scene.clone(true);
  model.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const h = normalize(model, { ...rec.def.transform, groundAlign: false });
  const inner = h.children[0]; inner.position.y = 0.05 - (new THREE.Box3().setFromObject(inner).getCenter(V()).y);
  inner.position.z += (rec.def.transform?.length || 0.6) * 0.22; // grip near the origin, not the middle of the gun
  return h;
}

// ---------- characters ----------
export function instantiateCharacter(id) {
  const rec = registry.byId[id]; const a = rec.def;
  const model = SkeletonUtils.clone(rec.gltf.scene);
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  const holder = normalize(model, a.transform);
  return { holder, model, clips: rec.clips || [], def: a };
}

// ---------- placeholder label (shown above any procedural stand-in) ----------
let labelTex = null;
export function placeholderLabel() {
  if (!labelTex) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
    x.fillStyle = '#b3160bdd'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#fff'; x.font = 'bold 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('PLACEHOLDER MODEL', 256, 50); labelTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, depthTest: false, transparent: true }));
  s.scale.set(3.2, 0.6, 1); s.renderOrder = 20; s.userData.placeholderLabel = true;
  return s;
}

// ---------- human-readable report ----------
export function reportRows() {
  return Object.values(registry.byId).map(r => ({
    id: r.def.id, name: r.def.name, type: r.def.type, gameplay: r.def.gameplay || (r.def.optional ? 'optional' : 'playable'),
    status: r.status, file: 'assets/' + r.def.file, stats: r.stats, issues: r.issues, license: r.def.license,
  }));
}
