// Game content. Prices, stats and perks live here so they are easy to balance.

export const COUNTRIES = [
  { id: 'us', code: 'USA', name: 'United States', c: ['#1f3c88', '#c8102e'], perk: 'air', diff: 3 },
  { id: 'ru', code: 'RUS', name: 'Russia', c: ['#1c57a5', '#d52b1e'], perk: 'armor', diff: 3 },
  { id: 'cn', code: 'CHN', name: 'China', c: ['#de2910', '#ffde00'], perk: 'hp', diff: 3 },
  { id: 'in', code: 'IND', name: 'India', c: ['#ff9933', '#138808'], perk: 'coins', diff: 2 },
  { id: 'gb', code: 'GBR', name: 'United Kingdom', c: ['#012169', '#c8102e'], perk: 'dmg', diff: 2 },
  { id: 'fr', code: 'FRA', name: 'France', c: ['#0055a4', '#ef4135'], perk: 'reload', diff: 2 },
  { id: 'de', code: 'DEU', name: 'Germany', c: ['#222222', '#dd0000'], perk: 'armor', diff: 2 },
  { id: 'jp', code: 'JPN', name: 'Japan', c: ['#ffffff', '#bc002d'], perk: 'speed', diff: 2 },
  { id: 'kr', code: 'KOR', name: 'South Korea', c: ['#003478', '#c60c30'], perk: 'reload', diff: 2 },
  { id: 'tr', code: 'TUR', name: 'Türkiye', c: ['#e30a17', '#ffffff'], perk: 'hp', diff: 2 },
  { id: 'il', code: 'ISR', name: 'Israel', c: ['#0038b8', '#ffffff'], perk: 'cooldown', diff: 2 },
  { id: 'pk', code: 'PAK', name: 'Pakistan', c: ['#01411c', '#ffffff'], perk: 'dmg', diff: 2 },
  { id: 'ir', code: 'IRN', name: 'Iran', c: ['#239f40', '#da0000'], perk: 'cooldown', diff: 2 },
  { id: 'br', code: 'BRA', name: 'Brazil', c: ['#009c3b', '#ffdf00'], perk: 'speed', diff: 1 },
  { id: 'it', code: 'ITA', name: 'Italy', c: ['#009246', '#ce2b37'], perk: 'coins', diff: 1 },
  { id: 'eg', code: 'EGY', name: 'Egypt', c: ['#ce1126', '#000000'], perk: 'hp', diff: 1 },
  { id: 'sa', code: 'SAU', name: 'Saudi Arabia', c: ['#006c35', '#ffffff'], perk: 'coins', diff: 1 },
  { id: 'ua', code: 'UKR', name: 'Ukraine', c: ['#0057b7', '#ffd700'], perk: 'cooldown', diff: 1 },
  { id: 'au', code: 'AUS', name: 'Australia', c: ['#012169', '#e4002b'], perk: 'speed', diff: 1 },
  { id: 'ng', code: 'NGA', name: 'Nigeria', c: ['#008751', '#ffffff'], perk: 'reload', diff: 1 },
];

export const PERKS = {
  air: '+25% helicopter and jet damage',
  armor: '+15% armour protection',
  hp: '+20% soldier health',
  coins: '+25% coins from battles',
  dmg: '+12% weapon damage',
  speed: '+12% movement speed',
  reload: '30% faster reloads',
  cooldown: '25% faster vehicle call-ins',
};

// price: [coins, diamonds]; one of them is 0.
// Original names. `look` drives the procedural stand-in model (models.js makeGun) until a
// licensed GLB is supplied in assets/weapons/<id>/<id>.glb. `snd` picks the shot sound,
// `recoil` is the vertical kick per shot (radians).
export const CATS = [['ar', 'Assault rifles'], ['smg', 'SMGs'], ['shotgun', 'Shotguns'], ['dmr', 'Marksman'], ['sniper', 'Sniper rifles'], ['lmg', 'Machine guns'], ['launcher', 'Launchers'], ['pistol', 'Pistols']];
export const WEAPONS = [
  { id: 'ar', cat: 'ar', name: 'AR-7 Ranger', type: 'Assault rifle', dmg: 24, rate: 9, mag: 30, range: 75, spread: 0.016, reload: 2.0, recoil: 0.009, snd: 'ar', price: [2500, 0], look: { len: 0.62, stock: 'fixed', mag: 'straight', rail: true } },
  { id: 'ar_kv', cat: 'ar', name: 'KV-47 Steppe', type: 'Assault rifle · heavy round', dmg: 30, rate: 7.5, mag: 30, range: 75, spread: 0.022, reload: 2.3, recoil: 0.013, snd: 'ar', price: [2200, 0], look: { len: 0.64, stock: 'wood', mag: 'curved', wood: true } },
  { id: 'ar_m6', cat: 'ar', name: 'M6 Atlas Carbine', type: 'Assault rifle · stable', dmg: 24, rate: 10, mag: 30, range: 75, spread: 0.014, reload: 2.0, recoil: 0.008, snd: 'ar', price: [3200, 0], look: { len: 0.6, stock: 'fixed', mag: 'straight', rail: true, rails: true } },
  { id: 'ar_ts', cat: 'ar', name: 'TS-16 Talon', type: 'Assault rifle · tan', dmg: 27, rate: 8.5, mag: 30, range: 80, spread: 0.015, reload: 2.1, recoil: 0.009, snd: 'ar', price: [3600, 0], look: { len: 0.66, stock: 'fold', mag: 'straight', rail: true, color: '#b39a6e' } },
  { id: 'ar_bp', cat: 'ar', name: 'B-9 Bullpup', type: 'Assault rifle · bullpup', dmg: 24, rate: 9.5, mag: 30, range: 85, spread: 0.012, reload: 2.4, recoil: 0.007, snd: 'ar', price: [0, 140], look: { len: 0.6, bull: true, mag: 'straight', color: '#59603f', rail: true } },
  { id: 'ar_fx', cat: 'ar', name: 'FX-2 Clarion', type: 'Assault rifle · fast bullpup', dmg: 22, rate: 12, mag: 25, range: 70, spread: 0.017, reload: 2.3, recoil: 0.009, snd: 'ar', price: [0, 180], look: { len: 0.58, bull: true, mag: 'straight', handle: true } },
  { id: 'smg', cat: 'smg', name: 'Vanta SMG', type: 'Submachine gun', dmg: 14, rate: 13, mag: 36, range: 40, spread: 0.03, reload: 1.6, recoil: 0.006, snd: 'smg', price: [1200, 0], look: { len: 0.42, stock: 'fold', mag: 'straight', rail: true } },
  { id: 'smg_k', cat: 'smg', name: 'K-9 Hornet', type: 'Submachine gun · compact', dmg: 13, rate: 14, mag: 30, range: 38, spread: 0.026, reload: 1.7, recoil: 0.006, snd: 'smg', price: [1500, 0], look: { len: 0.4, stock: 'thin', mag: 'curved' } },
  { id: 'smg_p', cat: 'smg', name: 'PDW-50 Wasp', type: 'Personal defence weapon · 50 rounds', dmg: 12, rate: 15, mag: 50, range: 42, spread: 0.028, reload: 2.2, recoil: 0.005, snd: 'smg', price: [0, 120], look: { len: 0.46, bull: true, mag: 'top', color: '#2b2d2f' } },
  { id: 'shotgun', cat: 'shotgun', name: 'Breacher 12', type: 'Pump shotgun', dmg: 13, pellets: 8, rate: 1.3, mag: 7, range: 24, spread: 0.07, reload: 2.4, recoil: 0.03, snd: 'shotgun', price: [3000, 0], look: { len: 0.7, stock: 'fixed', mag: 'tube', pump: true } },
  { id: 'sg_db', cat: 'shotgun', name: 'Twin-Bore 20', type: 'Double-barrel shotgun', dmg: 15, pellets: 9, rate: 2.5, mag: 2, range: 22, spread: 0.075, reload: 2.0, recoil: 0.035, snd: 'shotgun', price: [900, 0], look: { len: 0.72, stock: 'wood', mag: 'none', wood: true, db: true } },
  { id: 'sg_auto', cat: 'shotgun', name: 'Riot-8 Auto', type: 'Magazine shotgun · semi-auto', dmg: 11, pellets: 8, rate: 3.5, mag: 8, range: 24, spread: 0.072, reload: 2.6, recoil: 0.028, snd: 'shotgun', price: [0, 150], look: { len: 0.7, stock: 'fixed', mag: 'straight', rail: true } },
  { id: 'dmr', cat: 'dmr', name: 'Ridge DMR', type: 'Designated marksman rifle', dmg: 52, rate: 3, mag: 15, range: 120, spread: 0.006, reload: 2.4, recoil: 0.025, snd: 'sniper', price: [4500, 0], look: { len: 0.8, stock: 'wood', mag: 'straight', wood: true, rail: true } },
  { id: 'sniper', cat: 'sniper', name: 'Longshot .50', type: 'Anti-materiel sniper rifle', dmg: 140, rate: 0.9, mag: 5, range: 160, spread: 0.002, reload: 2.8, recoil: 0.045, snd: 'sniper', price: [0, 160], zoom: 4, look: { len: 0.95, stock: 'fixed', mag: 'straight', rail: true, bipod: true } },
  { id: 'sn_bolt', cat: 'sniper', name: 'Kestrel 7.62', type: 'Bolt-action rifle', dmg: 110, rate: 1.1, mag: 5, range: 140, spread: 0.003, reload: 2.6, recoil: 0.04, snd: 'sniper', price: [3800, 0], zoom: 3.4, look: { len: 0.9, stock: 'wood', mag: 'none', wood: true, rail: true, bolt: true } },
  { id: 'sn_aw', cat: 'sniper', name: 'Warden .338', type: 'Magnum sniper rifle', dmg: 160, rate: 0.8, mag: 5, range: 180, spread: 0.0015, reload: 3.0, recoil: 0.05, snd: 'sniper', price: [0, 260], zoom: 4.5, look: { len: 0.98, stock: 'thumb', mag: 'straight', color: '#4c5a34', rail: true, bolt: true } },
  { id: 'lmg', cat: 'lmg', name: 'Hammer LMG', type: 'Light machine gun', dmg: 26, rate: 11, mag: 100, range: 80, spread: 0.028, reload: 3.6, recoil: 0.008, snd: 'lmg', price: [0, 220], look: { len: 0.78, stock: 'fixed', mag: 'drum', rail: true, bipod: true } },
  { id: 'rk7', cat: 'launcher', name: 'RK-7 Launcher', type: 'Rocket launcher · explosive', dmg: 220, blast: 6, rate: 0.5, mag: 1, range: 120, spread: 0.004, reload: 3.2, recoil: 0.06, snd: 'cannon', price: [0, 300], reserveMags: 4, look: { len: 0.95, tube: true } },
  { id: 'pistol', cat: 'pistol', name: 'M-17 Sidearm', type: 'Pistol', dmg: 20, rate: 3.5, mag: 12, range: 45, spread: 0.012, reload: 1.2, recoil: 0.016, snd: 'pistol', price: [0, 0], look: { len: 0.2 } },
  { id: 'pi_c', cat: 'pistol', name: 'C-9 Compact', type: 'Pistol · 17 rounds', dmg: 17, rate: 5, mag: 17, range: 40, spread: 0.014, reload: 1.1, recoil: 0.012, snd: 'pistol', price: [700, 0], look: { len: 0.19, color: '#232527' } },
  { id: 'pi_hc', cat: 'pistol', name: 'Hand-Cannon .50', type: 'Magnum pistol', dmg: 48, rate: 1.8, mag: 7, range: 55, spread: 0.01, reload: 1.6, recoil: 0.05, snd: 'sniper', price: [1600, 0], look: { len: 0.26, color: '#9a9ea3', metal: true } },
];

// Attachments: bought once, fitted to any compatible weapon. Effects are multipliers.
export const ATTACH = {
  red: { slot: 'sight', name: 'Red dot', zoom: 1.45, aimSpread: 0.85, price: [600, 0], info: '1.45× aim zoom, steadier aim' },
  holo: { slot: 'sight', name: 'Holographic', zoom: 1.6, aimSpread: 0.8, price: [900, 0], info: '1.6× aim zoom, wide view' },
  x4: { slot: 'sight', name: '4× scope', zoom: 3, aimSpread: 0.6, price: [1800, 0], info: '3× zoom with scope view' },
  x6: { slot: 'sight', name: '6× scope', zoom: 4.6, aimSpread: 0.5, price: [0, 60], info: '4.6× zoom with scope view' },
  sup: { slot: 'muzzle', name: 'Suppressor', quiet: true, range: 0.92, price: [1400, 0], info: 'Quiet shots, no muzzle flash, enemies far away are not alerted; −8% range' },
  comp: { slot: 'muzzle', name: 'Compensator', recoil: 0.75, price: [900, 0], info: '−25% recoil' },
  fore: { slot: 'grip', name: 'Foregrip', recoil: 0.85, moveSpread: 0.9, price: [700, 0], info: '−15% recoil, −10% spread while moving' },
  vert: { slot: 'grip', name: 'Vertical grip', recoil: 0.78, price: [900, 0], info: '−22% recoil' },
  angle: { slot: 'grip', name: 'Angled grip', recoil: 0.9, aimSpread: 0.85, price: [900, 0], info: '−10% recoil, steadier aim' },
  ext: { slot: 'mag', name: 'Extended mag', mag: 1.5, price: [1200, 0], info: '+50% magazine' },
  quick: { slot: 'mag', name: 'Quick-draw mag', reload: 0.7, price: [1000, 0], info: '−30% reload time' },
  stock: { slot: 'stock', name: 'Tactical stock', moveSpread: 0.75, recoil: 0.92, price: [800, 0], info: '−25% spread while moving, −8% recoil' },
};
export const ATTACH_SLOTS = [['sight', 'Sight'], ['muzzle', 'Muzzle'], ['grip', 'Grip'], ['mag', 'Magazine'], ['stock', 'Stock']];
const ALL = ['red', 'holo', 'x4', 'x6', 'sup', 'comp', 'fore', 'vert', 'angle', 'ext', 'quick', 'stock'];
export const COMPAT = {
  ar: ['red', 'holo', 'x4', 'sup', 'comp', 'fore', 'vert', 'angle', 'ext', 'quick', 'stock'],
  smg: ['red', 'holo', 'sup', 'comp', 'fore', 'vert', 'angle', 'ext', 'quick', 'stock'],
  shotgun: ['red', 'holo', 'stock'],
  dmr: ALL,
  sniper: ['x4', 'x6', 'sup', 'ext', 'quick', 'stock'],
  lmg: ['red', 'holo', 'x4', 'comp', 'fore', 'vert', 'angle', 'stock'],
  launcher: [],
  pistol: ['red', 'sup', 'ext', 'quick'],
};

// Weapon skins: owned once, applied per weapon.
export const SKINS = {
  std: { name: 'Factory', price: [0, 0] },
  desert: { name: 'Desert', tint: '#c8ad7e', price: [800, 0] },
  wood: { name: 'Woodland', tint: '#5e6a3c', camo: ['#4a5a2c', '#2e3a1c', '#6b7436'], price: [800, 0] },
  arctic: { name: 'Arctic', tint: '#d9dde0', camo: ['#e4e6e8', '#9aa0a6', '#5c6268'], price: [1000, 0] },
  carbon: { name: 'Carbon', tint: '#1b1d20', metal: 0.5, rough: 0.35, price: [0, 60] },
  gold: { name: 'Gold', tint: '#d9b45a', metal: 1, rough: 0.25, price: [0, 200] },
};

// Throwables and medical items carried into battle (consumed when used).
export const ITEMS = {
  frag: { kind: 'throw', name: 'Frag grenade', info: 'Explodes after 2.2 s; 7 m blast', price: [250, 0], max: 6 },
  smoke: { kind: 'throw', name: 'Smoke grenade', info: '14 s smoke screen that blocks enemy sight lines', price: [180, 0], max: 4 },
  flash: { kind: 'throw', name: 'Flashbang', info: 'Stuns enemies who can see it for 3.5 s', price: [200, 0], max: 4 },
  molotov: { kind: 'throw', name: 'Molotov', info: 'Burns a 3.5 m area for 8 s', price: [220, 0], max: 4 },
  bandage: { kind: 'heal', name: 'Bandage', info: '+15 health, 2 s', heal: 15, time: 2, price: [60, 0], max: 10 },
  firstaid: { kind: 'heal', name: 'First aid kit', info: '+50 health, 4 s', heal: 50, time: 4, price: [180, 0], max: 4 },
  medkit: { kind: 'heal', name: 'Med kit', info: 'Full health, 6 s', heal: 999, time: 6, price: [0, 15], max: 2 },
  painkiller: { kind: 'boost', name: 'Painkiller', info: 'Boost +60: health regenerates over time', boost: 60, time: 3, price: [240, 0], max: 3 },
  energy: { kind: 'boost', name: 'Energy drink', info: 'Boost +40: regenerates health, faster running when high', boost: 40, time: 2, price: [160, 0], max: 4 },
};
export const THROW_ORDER = ['frag', 'smoke', 'flash', 'molotov'];
export const weaponUpCost = lvl => Math.round(400 * (lvl + 1) ** 1.6);
export const MAX_LVL = 5;

export const ARMOR = {
  helmet: { name: 'Combat helmet', per: 0.06, info: 'Each level blocks 6% of damage' },
  vest: { name: 'Ballistic vest', per: 0.09, info: 'Each level blocks 9% of damage' },
};
// level 1-3 cost coins, 4-5 cost diamonds
export const armorCost = lvl => (lvl < 3 ? [Math.round(800 * (lvl + 1) ** 1.5), 0] : [0, 60 * (lvl - 1)]);

export const SOLDIER = {
  health: { name: 'Health', info: '+20 max health per level' },
  speed: { name: 'Speed', info: '+6% movement speed per level' },
  reload: { name: 'Reload', info: '−8% reload time per level' },
};
export const soldierCost = lvl => Math.round(600 * (lvl + 1) ** 1.55);

export const VEHICLES = [
  { id: 'truck', name: 'Supply truck', role: 'Drive it from your base, or call it in to heal 60 and refill ammo.', cd: 30, price: [800, 0] },
  { id: 'tank', name: 'M-90 Battle tank', role: 'Drive it from your base and fire the 120 mm cannon, or call it in to shell enemies.', cd: 55, price: [4000, 0] },
  { id: 'heli', name: 'AH-8 Gunship', role: 'Fly it from your helipad with gun and rockets, or call it in to circle and fire.', cd: 50, price: [0, 150] },
  { id: 'jet', name: 'F-50 Striker', role: 'Fly it from the airfield (cannon + bombs, landing gear, real take-off and landing), or call in a bombing run.', cd: 70, price: [0, 250] },
];
export const vehicleUpCost = lvl => Math.round(900 * (lvl + 1) ** 1.6);

export const DIAMOND_PACKS = [
  { d: 100, price: '$0.99' },
  { d: 550, price: '$4.99', tag: '+10%' },
  { d: 1200, price: '$9.99', tag: '+20%' },
  { d: 2600, price: '$19.99', tag: 'Best value' },
];
export const COIN_PACKS = [
  { coins: 5000, d: 50 },
  { coins: 12000, d: 100 },
  { coins: 30000, d: 220 },
];
