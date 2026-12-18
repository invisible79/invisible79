// Player profile, kept in this browser. The Android build will sync it to an online account.
import { COUNTRIES, WEAPONS, ARMOR, SOLDIER, VEHICLES, ATTACH, COMPAT, ITEMS } from './data.js';

const KEY = 'ironatlas3d';

export function blankProfile(name) {
  return {
    v: 1, name, country: null, coins: 1500, diamonds: 50, xp: 0,
    weapons: { pistol: 0 }, equipped: 'pistol', commander: 'black',
    p2: null, side: 'pistol',                       // loadout: equipped = primary 1, p2 = primary 2, side = sidearm
    att: { own: [], fit: {} }, skins: { own: ['std'], on: {} },
    items: { frag: 2, smoke: 1, bandage: 4, firstaid: 1 },
    armor: { helmet: 0, vest: 0 },
    soldier: { health: 0, speed: 0, reload: 0 },
    vehicles: { truck: 0 },
    conquered: [], wins: 0, kills: 0, lastDaily: 0, lastAd: 0,
  };
}

export let P = null;

export function load(fromHot) {
  let d = fromHot && fromHot.v ? fromHot : null;
  if (!d) { try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; } }
  if (d && d.v === 1) {
    P = Object.assign(blankProfile(d.name), d);
    const b = blankProfile(d.name);
    for (const k of ['att', 'skins', 'items']) P[k] = Object.assign(b[k], d[k] || {});
    if (!WEAPONS.some(w => w.id === P.equipped)) P.equipped = 'pistol';
  }
  return P;
}
export function create(name) { P = blankProfile(name); save(); return P; }
export function save() { try { if (P) localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* storage off */ } }
export function reset() { P = null; try { localStorage.removeItem(KEY); } catch (e) {} }

export const level = () => Math.floor(Math.sqrt(P.xp / 120)) + 1;
export const levelProgress = () => {
  const l = level(), a = 120 * (l - 1) ** 2, b = 120 * l ** 2;
  return (P.xp - a) / (b - a);
};
export const country = () => COUNTRIES.find(c => c.id === P.country);
export const perk = k => country()?.perk === k;

export function canPay([c, d]) { return P.coins >= c && P.diamonds >= d; }
export function pay([c, d]) { if (!canPay([c, d])) return false; P.coins -= c; P.diamonds -= d; save(); return true; }

export const weaponById = id => WEAPONS.find(x => x.id === id);
export const isSidearm = id => weaponById(id)?.cat === 'pistol';
export const attOk = (wid, aid) => (COMPAT[weaponById(wid)?.cat] || []).includes(aid);
// the slots you take into battle: primary 1, primary 2 (optional), sidearm
export function loadoutIds() {
  const ids = [P.equipped];
  if (P.p2 && P.p2 !== P.equipped && P.weapons[P.p2] !== undefined && !isSidearm(P.p2)) ids.push(P.p2);
  if (!isSidearm(P.equipped)) ids.push(P.weapons[P.side] !== undefined && isSidearm(P.side) ? P.side : 'pistol');
  return ids;
}
// one weapon with upgrades, perks, attachments and skin applied
export function weaponBuild(id) {
  const w = weaponById(id), lvl = P.weapons[id] || 0, fit = Object.fromEntries(Object.entries(P.att.fit[id] || {}).filter(([, a]) => attOk(id, a) && P.att.own.includes(a)));
  const A = Object.values(fit).map(a => ATTACH[a]), mul = k => A.reduce((m, a) => m * (a[k] ?? 1), 1);
  const sight = fit.sight && ATTACH[fit.sight];
  return {
    w, lvl, fit, skin: P.skins.on[id] || 'std',
    dmg: w.dmg * (1 + 0.12 * lvl) * (perk('dmg') ? 1.12 : 1),
    reload: w.reload * (1 - 0.08 * P.soldier.reload) * (perk('reload') ? 0.7 : 1) * mul('reload'),
    mag: Math.round(w.mag * mul('mag')),
    recoil: w.recoil * mul('recoil'), aimSpread: mul('aimSpread'), moveSpread: mul('moveSpread'), range: w.range * mul('range'),
    zoom: sight ? sight.zoom : (w.zoom || 1.3),
    scope: (sight ? sight.zoom : w.zoom || 0) >= 2.5, quiet: !!fit.muzzle && !!ATTACH[fit.muzzle].quiet,
  };
}
// derived combat stats
export function stats() {
  const w = WEAPONS.find(x => x.id === P.equipped);
  const wl = P.weapons[w.id] || 0;
  const armor = Math.min(0.75, (P.armor.helmet * ARMOR.helmet.per + P.armor.vest * ARMOR.vest.per) * (perk('armor') ? 1.15 : 1));
  return {
    weapon: w,
    loadout: loadoutIds().map(weaponBuild),
    items: { ...P.items },
    dmg: w.dmg * (1 + 0.12 * wl) * (perk('dmg') ? 1.12 : 1),
    maxHp: (100 + 20 * P.soldier.health) * (perk('hp') ? 1.2 : 1),
    speed: (1 + 0.06 * P.soldier.speed) * (perk('speed') ? 1.12 : 1),
    reload: w.reload * (1 - 0.08 * P.soldier.reload) * (perk('reload') ? 0.7 : 1),
    armor,
    air: perk('air') ? 1.25 : 1,
    cd: perk('cooldown') ? 0.75 : 1,
    coins: perk('coins') ? 1.25 : 1,
  };
}
export { COUNTRIES, WEAPONS, ARMOR, SOLDIER, VEHICLES, ATTACH, COMPAT, ITEMS };
