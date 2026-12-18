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

// price: [coins, diamonds]; one of them is 0
export const WEAPONS = [
  { id: 'pistol', name: 'M-17 Sidearm', type: 'Pistol', dmg: 20, rate: 3.5, mag: 12, range: 45, spread: 0.012, reload: 1.2, price: [0, 0] },
  { id: 'smg', name: 'Vanta SMG', type: 'Submachine gun', dmg: 14, rate: 13, mag: 36, range: 40, spread: 0.03, reload: 1.6, price: [1200, 0] },
  { id: 'ar', name: 'AR-7 Ranger', type: 'Assault rifle', dmg: 24, rate: 9, mag: 30, range: 75, spread: 0.016, reload: 2.0, price: [2500, 0] },
  { id: 'shotgun', name: 'Breacher 12', type: 'Shotgun', dmg: 13, pellets: 8, rate: 1.3, mag: 7, range: 24, spread: 0.07, reload: 2.4, price: [3000, 0] },
  { id: 'lmg', name: 'Hammer LMG', type: 'Light machine gun', dmg: 26, rate: 11, mag: 100, range: 80, spread: 0.028, reload: 3.6, price: [0, 220] },
  { id: 'sniper', name: 'Longshot .50', type: 'Sniper rifle', dmg: 140, rate: 0.9, mag: 5, range: 160, spread: 0.002, reload: 2.8, price: [0, 160] },
];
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
