#!/usr/bin/env node
// Validates every model listed in assets/manifest.json before it is accepted into the game.
// No dependencies. Usage:
//   node tools/validate-assets.mjs              report on all assets
//   node tools/validate-assets.mjs --nodes FILE list the node / bone names inside one GLB (to fill in hooks)
// Exit code 1 when a required asset is missing or fails a hard check.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const A = p => path.join(root, 'assets', p);

function readGLB(file) {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('Not a binary glTF (.glb) file');
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4), data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8')); else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  return { json, bin, size: buf.length };
}
function imageSize(b) {
  if (!b) return null;
  if (b[0] === 0x89 && b[1] === 0x50) return [b.readUInt32BE(16), b.readUInt32BE(20)];                    // PNG
  if (b[0] === 0xff && b[1] === 0xd8) {                                                                       // JPEG
    let i = 2; while (i < b.length) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + l; }
  }
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {                      // WebP
    const k = b.toString('ascii', 12, 16);
    if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (k === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  }
  return null;
}
const clean = s => String(s).replace(/[^a-z0-9*]/gi, '').toLowerCase();
const match = (pat, name) => new RegExp('^' + clean(pat).split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(clean(name));
const AUTO = { wheels: /(wheel|tire|tyre|roue|rad)(?!.*(steer|spare|well|arch|cover))/i, rotor: /(main.?rotor|rotor.?main|^rotor$|mainblade|rotor_?top|top.?rotor)/i, tailRotor: /(tail.?rotor|rotor.?tail|back.?rotor|antitorque)/i, gear: /(gear|strut|landing|wheel)/i, prop: /(prop|propeller|screw|impeller)/i };

function inspect(file, dir) {
  const { json: g, bin, size } = readGLB(file);
  const acc = g.accessors || [], views = g.bufferViews || [];
  let tris = 0;
  for (const m of g.meshes || []) for (const p of m.primitives) {
    const mode = p.mode ?? 4; if (mode !== 4) continue;
    tris += (p.indices != null ? acc[p.indices].count : acc[p.attributes.POSITION].count) / 3;
  }
  // world-ish bounds from POSITION min/max (ignores node transforms, enough for a sanity check)
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const m of g.meshes || []) for (const p of m.primitives) { const a = acc[p.attributes.POSITION]; if (a?.min) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a.min[i]); hi[i] = Math.max(hi[i], a.max[i]); } }
  const images = (g.images || []).map((im, i) => {
    let bytes = null, where = 'embedded';
    if (im.bufferView != null && bin) { const v = views[im.bufferView]; bytes = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); }
    else if (im.uri && !im.uri.startsWith('data:')) { where = im.uri; const f = path.join(dir, decodeURIComponent(im.uri)); bytes = fs.existsSync(f) ? fs.readFileSync(f) : null; }
    else if (im.uri) bytes = Buffer.from(im.uri.split(',')[1], 'base64');
    return { i, where, missing: !bytes, size: imageSize(bytes), mime: im.mimeType || path.extname(im.uri || '') };
  });
  const texImg = t => g.textures?.[t?.index]?.source ?? g.textures?.[t?.index]?.extensions?.EXT_texture_webp?.source;
  const mats = (g.materials || []).map(m => ({
    name: m.name, base: m.pbrMetallicRoughness?.baseColorTexture != null, mr: m.pbrMetallicRoughness?.metallicRoughnessTexture != null,
    normal: m.normalTexture != null, ao: m.occlusionTexture != null, metal: m.pbrMetallicRoughness?.metallicFactor ?? 1, rough: m.pbrMetallicRoughness?.roughnessFactor ?? 1,
    imgs: [m.pbrMetallicRoughness?.baseColorTexture, m.normalTexture, m.pbrMetallicRoughness?.metallicRoughnessTexture, m.occlusionTexture].map(texImg).filter(x => x != null),
  }));
  return {
    size, tris: Math.round(tris), meshes: (g.meshes || []).length, nodes: (g.nodes || []).map(n => n.name || ''),
    skins: (g.skins || []).map(s => s.joints.length), animations: (g.animations || []).map((a, i) => a.name || 'animation_' + i),
    images, mats, bounds: hi.map((h, i) => +(h - lo[i]).toFixed(2)), extensions: g.extensionsRequired || [], generator: g.asset?.generator,
  };
}

const args = process.argv.slice(2);
if (args[0] === '--nodes') {
  const r = inspect(path.resolve(args[1]), path.dirname(path.resolve(args[1])));
  console.log(`${args[1]}: ${r.tris} triangles, ${r.meshes} meshes, skins ${JSON.stringify(r.skins)}, clips ${JSON.stringify(r.animations)}`);
  console.log('Nodes:\n  ' + r.nodes.filter(Boolean).join('\n  '));
  process.exit(0);
}

const manifest = JSON.parse(fs.readFileSync(A('manifest.json'), 'utf8'));
let hardFail = 0;
for (const a of manifest.assets) {
  const file = A(a.file), label = `${a.id.padEnd(15)} ${a.name}`;
  const need = !a.optional && a.gameplay !== 'planned';
  if (!fs.existsSync(file)) { console.log(`${need ? '✗ MISSING ' : '· missing '} ${label}\n           → put it at assets/${a.file}`); if (need) hardFail++; continue; }
  const errs = [], warns = [];
  let r;
  try { r = inspect(file, path.dirname(file)); } catch (e) { console.log(`✗ BROKEN   ${label}: ${e.message}`); hardFail++; continue; }
  if (!r.meshes) errs.push('no meshes');
  if (r.extensions.some(e => !['KHR_mesh_quantization', 'EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_texture_transform', 'KHR_materials_emissive_strength'].includes(e))) errs.push('requires unsupported extension(s): ' + r.extensions.join(', ') + ' (re-export with meshopt + WebP, not Draco/KTX2)');
  const miss = r.images.filter(i => i.missing); if (miss.length) errs.push(`${miss.length} missing texture file(s): ${miss.map(i => i.where).join(', ')}`);
  const maxTex = Math.max(0, ...r.images.map(i => Math.max(...(i.size || [0]))));
  if (!r.mats.some(m => m.base)) errs.push('no base-colour textures — flat-coloured models are not accepted as realistic');
  if (!r.mats.some(m => m.normal)) warns.push('no normal maps');
  if (!r.mats.some(m => m.mr)) warns.push('no roughness/metallic maps');
  if (!r.mats.some(m => m.ao)) warns.push('no ambient-occlusion maps');
  const shiny = r.mats.filter(m => !m.mr && m.rough < 0.25 && m.metal < 0.5); if (shiny.length) warns.push(`${shiny.length} glossy non-metal material(s) (plastic look?): ${shiny.map(m => m.name).slice(0, 4).join(', ')}`);
  if (r.tris > a.budget.maxTriangles) warns.push(`${r.tris} triangles > mobile budget ${a.budget.maxTriangles} (simplify / LOD)`);
  if (maxTex > a.budget.maxTextureSize) warns.push(`texture ${maxTex}px > ${a.budget.maxTextureSize}px (resize for mobile)`);
  if (r.size > 25e6) warns.push(`file is ${(r.size / 1e6).toFixed(1)} MB — too heavy for a mobile download`);
  // proportions: compare bounding box with the target size in the manifest
  const [bx, by, bz] = r.bounds, t = a.transform || {};
  if (a.type === 'vehicle' && bx && bz) { const ratio = Math.max(bx, bz) / Math.max(by, 1e-3); if (ratio < 1 || ratio > 8) warns.push(`odd proportions ${r.bounds.join(' × ')} (check orientation / units)`); }
  if (a.type === 'character') {
    if (!r.skins.length) errs.push('no skeleton (skin) — characters must be rigged');
    const have = new Set(r.animations);
    for (const f of a.animations || []) if (fs.existsSync(A(f))) { try { inspect(A(f), path.dirname(A(f))).animations.forEach(n => have.add(n)); } catch (e) { errs.push(`animation file ${f}: ${e.message}`); } } else warns.push(`animation file missing: assets/${f}`);
    const missingClips = Object.entries(a.clips || {}).filter(([, n]) => !have.has(n)).map(([k]) => k);
    if (missingClips.length) warns.push('missing clips: ' + missingClips.join(', '));
    for (const [role, b] of Object.entries(a.bones || {})) if (!r.nodes.some(n => clean(n) === clean(b) || clean(n).endsWith(clean(b)))) errs.push(`bone for ${role} not found: "${b}"`);
    if (t.height && by && (by < 0.5 || by > 300)) warns.push(`height in file is ${by} — check units (cm vs m)`);
  } else {
    const H = a.hooks || {};
    for (const [k, v] of Object.entries(H)) {
      if (v == null || v === '' || (Array.isArray(v) && !v.length) || k === 'seat') continue;
      const pats = v === 'auto' ? [AUTO[k]] : [].concat(v).map(x => x.node || x);
      const found = r.nodes.filter(n => pats.some(p => p instanceof RegExp ? p.test(n) : match(p, n)));
      if (!found.length) (['wheels', 'turret', 'rotor', 'tailRotor', 'gear', 'prop'].includes(k) ? errs : warns).push(`hook "${k}" matches no node (${v === 'auto' ? 'auto' : JSON.stringify(v)}) — run --nodes and set it in the manifest`);
    }
  }
  const L = a.license || {};
  if (!(L.name && L.source && L.commercialUse === true)) errs.push('license not recorded (license.name, license.source, license.commercialUse: true)');
  const st = errs.length ? (need ? '✗ REJECTED' : '· rejected') : warns.length ? '~ OK*    ' : '✓ OK     ';
  if (errs.length && need) hardFail++;
  console.log(`${st} ${label}  ${r.tris} tris · ${r.mats.length} mats · ${r.images.length} textures (max ${maxTex}px) · ${(r.size / 1e6).toFixed(1)} MB · bounds ${r.bounds.join('×')}${r.skins.length ? ' · bones ' + r.skins.join('/') : ''}${r.animations.length ? ' · clips ' + r.animations.length : ''}`);
  for (const e of errs) console.log('           ✗ ' + e);
  for (const w of warns) console.log('           ! ' + w);
}
console.log(hardFail ? `\n${hardFail} required asset(s) missing or rejected.` : '\nAll required assets present and accepted.');
process.exit(hardFail ? 1 : 0);
