// Screens, menus, economy and the main loop.
import * as THREE from 'three';
import { renderer, resize, loadAssets, audioOn, setMuted, isMuted, tone, setVolume } from './engine.js';
import { settings, saveSettings, applyRenderer, preset } from './settings.js';
import { createLobby } from './lobby.js';
import { COMMANDERS, commanderById, slotId, DEFAULT_COMMANDER } from './commanders.js';
import { createBattle } from './battle.js';
import * as S from './store.js';
import { loadAssetManifest, registry, requiredMissing, reportRows, STRICT, ensureAsset } from './assets.js';
import { CATS, ATTACH, ATTACH_SLOTS, COMPAT, SKINS, ITEMS } from './data.js';
import { COUNTRIES, PERKS, WEAPONS, ARMOR, SOLDIER, VEHICLES, DIAMOND_PACKS, COIN_PACKS, weaponUpCost, armorCost, soldierCost, vehicleUpCost, MAX_LVL } from './data.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.floor(n).toLocaleString();
const price = ([c, d]) => c ? `<i class="coin"></i>${fmt(c)}` : `<i class="gem"></i>${fmt(d)}`;
function show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id); }
let tt; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2400); }
function ask(title, text, ok = 'OK', cancel = 'Cancel') {
  return new Promise(res => {
    $('dT').textContent = title; $('dP').textContent = text; $('dOk').textContent = ok; $('dNo').textContent = cancel; $('dNo').hidden = !cancel;
    $('dlg').classList.add('on');
    $('dOk').onclick = () => { $('dlg').classList.remove('on'); res(true); };
    $('dNo').onclick = () => { $('dlg').classList.remove('on'); res(false); };
  });
}
function fakeAd(btn, label, done) {
  // Android build: AdMob rewarded ad; reward is granted in its onUserEarnedReward callback.
  btn.disabled = true; let n = 3;
  const tick = () => { if (n > 0) { btn.textContent = `Ad playing… ${n--}`; setTimeout(tick, 1000); } else { btn.disabled = false; btn.textContent = label; done(); } };
  tick();
}

let lobby = null, battle = null, mode = 'boot', target = null;

// ---------- boot ----------
applyRenderer(renderer);
resize();
let pBase = 0, pModels = 0;
const bootProgress = () => { const p = (pBase + pModels) / 2; $('bootBar').style.width = Math.round(p * 100) + '%'; $('bootTxt').textContent = `Loading models and battlefield… ${Math.round(p * 100)}%`; };
Promise.all([loadAssets(p => { pBase = p; bootProgress(); }), loadAssetManifest(p => { pModels = p; bootProgress(); })])
  .then(() => {
    const missing = requiredMissing();
    for (const r of missing) console.error(`[assets] ${r.def.id}: ${r.status} — ${r.issues.join('; ')}`);
    if (STRICT && missing.length) { // development mode: refuse to run on stand-ins
      $('bootTxt').innerHTML = `<b style="color:#ff6a5a">${missing.length} required model(s) missing or rejected.</b><br>${missing.map(r => esc(`${r.def.name}: ${r.issues[0] || r.status}`)).join('<br>')}`;
      $('bootBar').parentElement.hidden = true; openAssetReport(); return;
    }
    syncAssetWarn();
    lobby = createLobby(); lobby.active = true; resize(lobby.camera); lobby.resize();
    const start = d => {
      S.load(d);
      if (!S.P) { show('login'); setTimeout(() => $('callsign').focus(), 50); }
      else if (!S.P.country) pickCountry();
      else enterLobby();
      mode = 'lobby';
    };
    window.claude?.hot?.snapshot?.(() => S.P);
    window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
    requestAnimationFrame(loop);
  })
  .catch(err => { $('bootTxt').textContent = 'Could not load the 3D assets. Please reload.'; console.error(err); });

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (settings.fps === 30 && now - last < 1000 / 30 - 2) return; // frame cap
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (battle) { battle.update(dt); renderer.render(battle.scene, battle.camera); }
  else if (lobby) { lobby.update(dt); lobby.renderThumbs(); renderer.render(lobby.scene, lobby.camera); }
}
addEventListener('resize', () => { resize(battle ? battle.camera : lobby?.camera); battle?.resize(); lobby?.resize(); });

// ---------- login & nation ----------
$('loginForm').addEventListener('submit', e => {
  e.preventDefault(); audioOn();
  const name = $('callsign').value.trim().slice(0, 16); if (!name) return;
  S.create(name); pickCountry();
});
let picked = null;
function pickCountry() {
  show('pick'); picked = S.P.country;
  $('ctryGrid').innerHTML = COUNTRIES.map(c => `<button class="ctry" data-c="${c.id}" aria-pressed="${c.id === picked}">
    <span class="badge" style="background:linear-gradient(135deg,${c.c[0]} 50%,${c.c[1]} 50%)">${c.code}</span>
    <span><b>${esc(c.name)}</b><span>${PERKS[c.perk]}</span></span></button>`).join('');
  $('ctryGrid').querySelectorAll('.ctry').forEach(b => b.onclick = () => {
    picked = b.dataset.c; $('ctryGrid').querySelectorAll('.ctry').forEach(x => x.setAttribute('aria-pressed', x === b));
    const c = COUNTRIES.find(x => x.id === picked); $('pickInfo').textContent = `${c.name}: ${PERKS[c.perk]}`; $('pickGo').disabled = false;
  });
  $('pickGo').disabled = !picked;
}
$('pickGo').onclick = () => {
  if (!picked) return; audioOn();
  const changed = S.P.country && S.P.country !== picked;
  S.P.country = picked; if (changed) S.P.conquered = S.P.conquered.filter(x => x !== picked);
  target = null; S.save(); enterLobby();
};

// ---------- lobby ----------
// put a weapon (default: primary 1) with its attachments and skin, and the armour, on the lobby soldier
function dress(id = S.P.equipped) {
  const b = S.weaponBuild(id), P = S.P;
  lobby.setLoadout(id, P.armor.helmet, P.armor.vest, { fit: b.fit, skin: b.skin });
  const slot = 'wpn_' + id; // load the licensed weapon model if one has been supplied, then redress
  if (registry.byId[slot]?.status === 'notLoaded') ensureAsset(slot).then(() => { if (lobby.soldier && S.P) dress(id); syncAssetWarn(); });
}
function enterLobby() {
  show('lobbyUI'); lobby.active = true; lobby.setMode('soldier'); lobby.offset(0);
  if (!COMMANDERS.some(c => c.id === S.P.commander)) { S.P.commander = DEFAULT_COMMANDER; S.save(); }
  if (lobby.soldier.commander !== S.P.commander) lobby.showCommander(S.P.commander);
  dress();
  if (!target || target.id === S.P.country) target = [...COUNTRIES].sort((a, b) => a.diff - b.diff).find(c => c.id !== S.P.country && !S.P.conquered.includes(c.id)) || COUNTRIES.find(c => c.id !== S.P.country);
  refresh();
  if (!S.P.seenIntro) { S.P.seenIntro = true; S.save(); toast(`Welcome, Commander ${S.P.name}. Upgrade your gear, then press PLAY.`); }
}
function power() {
  const st = S.stats();
  return Math.round(st.dmg * st.weapon.rate * 2 + st.maxHp + st.armor * 400 + Object.keys(S.P.vehicles).length * 120 + S.level() * 20);
}
function refresh() {
  const c = S.country(), P = S.P;
  $('me').innerHTML = `<span class="badge" style="background:linear-gradient(135deg,${c.c[0]} 50%,${c.c[1]} 50%)">${c.code}</span>
    <div><h3>${esc(P.name)}</h3><div class="lbl">Level ${S.level()} · ${esc(c.name)}</div><div class="xp"><i style="width:${S.levelProgress() * 100}%"></i></div></div>`;
  $('tCoins').textContent = fmt(P.coins); $('tGems').textContent = fmt(P.diamonds);
  const st = S.stats();
  $('loadout').innerHTML = `<div class="lbl">Combat power</div><b>${fmt(power())}</b><div>${esc(st.weapon.name)} · Helmet ${P.armor.helmet} · Vest ${P.armor.vest} · ${Object.keys(P.vehicles).length} vehicles</div>`;
  const stars = '★'.repeat(target.diff) + '☆'.repeat(3 - target.diff);
  $('target').innerHTML = `<span class="lbl">Target · ${stars}</span><b>${esc(target.name)}${P.conquered.includes(target.id) ? ' · captured' : ''}</b>`;
  if ($('sheet').classList.contains('on')) renderSheet();
}

// ---------- panels ----------
let sheet = null, tab = null, preview = null, wcat = null, cw = null;
document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openSheet(b.dataset.open); });
$('sheetX').onclick = closeSheet;
function openSheet(name) {
  audioOn(); sheet = name; tab = { armory: 'weapons', shop: 'diamonds' }[name] || null;
  if (name === 'garage') { preview = preview || 'truck'; lobby.setMode('garage', preview); } else lobby.setMode('soldier');
  document.querySelectorAll('.nav').forEach(n => n.setAttribute('aria-current', n.dataset.open === name));
  $('sheet').classList.add('on'); lobby.offset($('sheet').offsetWidth); renderSheet();
}
function closeSheet() {
  $('sheet').classList.remove('on'); sheet = null; lobby.offset(0); lobby.setMode('soldier');
  dress();
  document.querySelectorAll('.nav').forEach(n => n.setAttribute('aria-current', false));
}
function bar(label, v, max, txt) { return `<div class="sb">${label}<i><b style="width:${Math.min(100, v / max * 100)}%"></b></i><span>${txt ?? Math.round(v)}</span></div>`; }
const pips = l => `<div class="pips">${Array.from({ length: MAX_LVL }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>`;
function tabs(list) {
  $('sheetTabs').innerHTML = list.map(([k, t]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('');
  $('sheetTabs').querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.tab; renderSheet(); });
}
function renderSheet() {
  const P = S.P, body = $('sheetBody'); let h = '';
  $('sheetTabs').innerHTML = '';
  if (sheet === 'armory') {
    $('sheetT').textContent = 'Armory';
    tabs([['weapons', 'Weapons'], ['custom', 'Customize'], ['equip', 'Equipment'], ['armor', 'Armour'], ['soldier', 'Soldier']]);
    const nm = id => esc(S.weaponById(id)?.name || '—'), ids = S.loadoutIds();
    const card = `<div class="item lo"><h4>Battle loadout</h4><p>${ids.map((id, i) => `<b>${i === 0 ? 'Primary 1' : S.isSidearm(id) ? 'Sidearm' : 'Primary 2'}</b> ${nm(id)}`).join(' · ')}${P.p2 ? '' : ' · <b>Primary 2</b> empty'}</p>
      <p>Swap weapons in battle with X or the mouse wheel.</p>${P.p2 ? '<div class="acts"><button class="btn alt" data-a="p2X">Clear primary 2</button></div>' : ''}</div>`;
    if (tab === 'weapons') {
      wcat = wcat || S.weaponById(P.equipped).cat;
      h = card + `<div class="chips">${CATS.map(([k, t]) => `<button data-a="cat" data-c="${k}" aria-pressed="${wcat === k}">${t}</button>`).join('')}</div>` +
        WEAPONS.filter(w => w.cat === wcat).map(w => {
          const own = P.weapons[w.id] !== undefined, l = P.weapons[w.id] || 0, up = weaponUpCost(l), inL = ids.indexOf(w.id), side = w.cat === 'pistol';
          const b = own ? S.weaponBuild(w.id) : null, dmg = (b ? b.dmg : w.dmg) * (w.pellets || 1);
          const nAtt = b ? Object.keys(b.fit).length : 0;
          return `<div class="item ${inL >= 0 ? 'sel' : ''}" data-w="${w.id}"><h4>${esc(w.name)} <small>${inL === 0 ? 'Primary 1' : inL > 0 ? (side ? 'Sidearm' : 'Primary 2') : w.type}</small></h4>
          ${w.info ? `<p>${esc(w.info)}</p>` : ''}
          ${bar('Damage', dmg, 150, Math.round(dmg) + (w.blast ? ' blast' : ''))}${bar('Fire rate', w.rate, 14, w.rate + '/s')}${bar('Range', w.range, 160, w.range + ' m')}${bar('Magazine', b ? b.mag : w.mag, 100, b ? b.mag : w.mag)}${bar('Recoil', (b ? b.recoil : w.recoil) * 1000, 40, Math.round((b ? b.recoil : w.recoil) * 1000))}
          ${own ? pips(l) : ''}<div class="acts">
          ${!own ? `<button class="btn" data-a="buyW" ${S.canPay(w.price) ? '' : 'disabled'}>Buy · ${price(w.price)}</button>` :
            `<button class="btn ${inL === 0 ? 'alt' : ''}" data-a="eqW" ${inL === 0 ? 'disabled' : ''}>${inL === 0 ? 'Primary 1' : 'Set primary 1'}</button>
             ${side ? `<button class="btn ${P.side === w.id && inL > 0 ? 'alt' : ''}" data-a="sideW" ${P.side === w.id ? 'disabled' : ''}>${P.side === w.id ? 'Sidearm' : 'Set sidearm'}</button>`
               : `<button class="btn ${P.p2 === w.id ? 'alt' : ''}" data-a="p2W" ${P.p2 === w.id || inL === 0 ? 'disabled' : ''}>${P.p2 === w.id ? 'Primary 2' : 'Set primary 2'}</button>`}
             ${COMPAT[w.cat].length ? `<button class="btn alt" data-a="cust">Customize${nAtt ? ` (${nAtt})` : ''}</button>` : ''}
             <button class="btn gold" data-a="upW" ${l >= MAX_LVL || P.coins < up ? 'disabled' : ''}>${l >= MAX_LVL ? 'Max level' : `Upgrade · ${price([up, 0])}`}</button>`}</div></div>`;
        }).join('');
    }
    if (tab === 'custom') {
      const owned = WEAPONS.filter(w => P.weapons[w.id] !== undefined);
      if (!cw || P.weapons[cw] === undefined) cw = P.equipped;
      const w = S.weaponById(cw), b = S.weaponBuild(cw), ok = COMPAT[w.cat];
      h = `<div class="chips">${owned.map(x => `<button data-a="cw" data-c="${x.id}" aria-pressed="${cw === x.id}">${esc(x.name)}</button>`).join('')}</div>
        <div class="item sel"><h4>${esc(w.name)} <small>${w.type}</small></h4><p>Attachments are bought once and can be fitted to any compatible weapon. Changes show on the soldier.</p>
        ${bar('Aim zoom', b.zoom, 5, b.zoom.toFixed(1) + '×' + (b.scope ? ' scope' : ''))}${bar('Recoil', b.recoil * 1000, 40, Math.round(b.recoil * 1000))}${bar('Magazine', b.mag, 100)}${bar('Reload', b.reload, 5, b.reload.toFixed(1) + ' s')}${bar('Aim spread', b.aimSpread * 100, 100, Math.round(b.aimSpread * 100) + '%')}${bar('Range', b.range, 160, Math.round(b.range) + ' m')}${b.quiet ? '<p>Suppressed: quiet shots, no muzzle flash.</p>' : ''}</div>` +
        (ok.length ? ATTACH_SLOTS.filter(([sl]) => ok.some(id => ATTACH[id].slot === sl)).map(([sl, t]) => `<h3 class="sec">${t}</h3>` + ok.filter(id => ATTACH[id].slot === sl).map(id => {
          const A = ATTACH[id], own = P.att.own.includes(id), on = b.fit[sl] === id;
          return `<div class="item ${on ? 'sel' : ''}"><h4>${A.name} <small>${on ? 'Fitted' : own ? 'Owned' : ''}</small></h4><p>${A.info}</p><div class="acts">
            <button class="btn ${on ? 'alt' : own ? '' : 'gold'}" data-a="att" data-k="${id}" ${!own && !S.canPay(A.price) ? 'disabled' : ''}>${on ? 'Remove' : own ? 'Fit' : `Buy & fit · ${price(A.price)}`}</button></div></div>`;
        }).join('')).join('') : '<p class="lbl">This weapon takes no attachments.</p>') +
        `<h3 class="sec">Skins</h3><div class="packs">${Object.entries(SKINS).map(([id, K]) => {
          const own = P.skins.own.includes(id), on = b.skin === id;
          return `<div class="pack skin ${on ? 'sel' : ''}"><i style="background:${K.camo ? `linear-gradient(135deg,${K.camo.join(',')})` : K.tint || '#3a3d40'}"></i><b>${K.name}</b>
            <button class="btn ${on ? 'alt' : own ? '' : 'gold'}" data-a="skin" data-k="${id}" ${on || (!own && !S.canPay(K.price)) ? 'disabled' : ''}>${on ? 'Applied' : own ? 'Apply' : price(K.price)}</button></div>`;
        }).join('')}</div>`;
    }
    if (tab === 'equip') {
      h = `<p class="lbl" style="margin:0 0 10px">Carried into every battle and used up when you use them. In battle: T throw · B next throwable · H heal (cancelled if you sprint or fire).</p>` +
        [['throw', 'Throwables'], ['heal', 'Medical'], ['boost', 'Boosts']].map(([k, t]) => `<h3 class="sec">${t}</h3>` + Object.entries(ITEMS).filter(([, it]) => it.kind === k).map(([id, it]) => {
          const n = P.items[id] || 0;
          return `<div class="item"><h4>${it.name} <small>${n} / ${it.max}</small></h4><p>${it.info}</p><div class="acts">
            <button class="btn" data-a="item" data-k="${id}" ${n >= it.max || !S.canPay(it.price) ? 'disabled' : ''}>${n >= it.max ? 'Full' : `Buy · ${price(it.price)}`}</button></div></div>`;
        }).join('')).join('');
    }
    if (tab === 'armor') h = Object.entries(ARMOR).map(([k, a]) => {
      const l = P.armor[k], cost = armorCost(l);
      return `<div class="item"><h4>${a.name} <small>Level ${l}</small></h4><p>${a.info}. Shown on your soldier.</p>${pips(l)}
        ${bar('Protection', l * a.per * 100, 45, Math.round(l * a.per * 100) + '%')}
        <div class="acts"><button class="btn gold" data-a="upA" data-k="${k}" ${l >= MAX_LVL || !S.canPay(cost) ? 'disabled' : ''}>${l >= MAX_LVL ? 'Max level' : `${l ? 'Upgrade' : 'Buy'} · ${price(cost)}`}</button></div></div>`;
    }).join('') + `<p class="lbl">Total damage blocked: ${Math.round(S.stats().armor * 100)}%</p>`;
    if (tab === 'soldier') h = Object.entries(SOLDIER).map(([k, s]) => {
      const l = P.soldier[k], cost = soldierCost(l);
      return `<div class="item"><h4>${s.name} <small>Level ${l}</small></h4><p>${s.info}</p>${pips(l)}
        <div class="acts"><button class="btn gold" data-a="upS" data-k="${k}" ${l >= MAX_LVL || P.coins < cost ? 'disabled' : ''}>${l >= MAX_LVL ? 'Max level' : `Train · ${price([cost, 0])}`}</button></div></div>`;
    }).join('') + (() => { const st = S.stats(); return `<div class="item"><h4>Current stats</h4>${bar('Health', st.maxHp, 260)}${bar('Speed', st.speed * 100, 160, Math.round(st.speed * 100) + '%')}${bar('Reload', st.reload, 4, st.reload.toFixed(1) + ' s')}</div>`; })();
  }
  if (sheet === 'garage') {
    $('sheetT').textContent = 'Garage';
    h = `<p class="lbl" style="margin:0 0 10px">Call vehicles into battle with keys 1–4 or the buttons at the bottom of the screen.</p>` + VEHICLES.map(v => {
      const own = P.vehicles[v.id] !== undefined, l = P.vehicles[v.id] || 0, up = vehicleUpCost(l);
      return `<div class="item ${preview === v.id ? 'sel' : ''}" data-v="${v.id}"><h4>${esc(v.name)} <small>${own ? 'Level ' + l : 'Locked'}</small></h4><p>${v.role} Cooldown ${v.cd} s.</p>
        ${own ? pips(l) + bar('Power', 100 + 20 * l, 200, '+' + 20 * l + '%') : ''}
        <div class="acts"><button class="btn alt" data-a="view">${preview === v.id ? 'On display' : 'View'}</button>
        ${!own ? `<button class="btn" data-a="buyV" ${S.canPay(v.price) ? '' : 'disabled'}>Buy · ${price(v.price)}</button>` :
          `<button class="btn gold" data-a="upV" ${l >= MAX_LVL || P.coins < up ? 'disabled' : ''}>${l >= MAX_LVL ? 'Max level' : `Upgrade · ${price([up, 0])}`}</button>`}</div></div>`;
    }).join('');
  }
  if (sheet === 'shop') {
    $('sheetT').textContent = 'Shop';
    const now = Date.now(), daily = now - (P.lastDaily || 0) > 20 * 3600e3, adReady = now - (P.lastAd || 0) > 180e3;
    h = `<h3 class="sec">Diamonds</h3><div class="packs">${DIAMOND_PACKS.map((p, i) => `<div class="pack"><b><i class="gem"></i>${fmt(p.d)}</b>${p.tag ? `<span class="tag">${p.tag}</span>` : '<span class="tag" style="visibility:hidden">-</span>'}<button class="btn gold" style="width:100%;margin-top:6px" data-a="iap" data-i="${i}">${p.price}</button></div>`).join('')}</div>
      <p class="lbl">Test mode: buying adds diamonds for free. The Play Store version charges through Google Play billing.</p>
      <h3 class="sec">Coins</h3>${COIN_PACKS.map((p, i) => `<div class="item"><h4><span><i class="coin"></i>${fmt(p.coins)} coins</span></h4><div class="acts"><button class="btn" data-a="coins" data-i="${i}" ${P.diamonds < p.d ? 'disabled' : ''}>Buy · ${price([0, p.d])}</button></div></div>`).join('')}
      <h3 class="sec">Free rewards</h3>
      <div class="item"><h4>Daily supply crate</h4><p>500 coins and 15 diamonds every day.</p><div class="acts"><button class="btn gold" data-a="daily" ${daily ? '' : 'disabled'}>${daily ? 'Claim' : 'Come back tomorrow'}</button></div></div>
      <div class="item"><h4>Watch an ad</h4><p>300 free coins. Available every 3 minutes.</p><div class="acts"><button class="btn alt" id="adB" data-a="ad" ${adReady ? '' : 'disabled'}>${adReady ? 'Watch ad' : 'Recharging'}</button></div></div>`;
  }
  if (sheet === 'missions') {
    $('sheetT').textContent = 'Missions';
    h = `<p class="lbl" style="margin:0 0 10px">Captured ${P.conquered.length} of ${COUNTRIES.length - 1} nations. Pick a target, then press PLAY.</p>` +
      COUNTRIES.filter(c => c.id !== P.country).map(c => {
        const done = P.conquered.includes(c.id), sel = target.id === c.id;
        return `<div class="item ${sel ? 'sel' : ''}"><h4><span style="display:flex;gap:10px;align-items:center"><span class="badge" style="width:44px;height:32px;font-size:12px;background:linear-gradient(135deg,${c.c[0]} 50%,${c.c[1]} 50%)">${c.code}</span>${esc(c.name)}</span><small>${'★'.repeat(c.diff)}${'☆'.repeat(3 - c.diff)}</small></h4>
          <p>${done ? 'Captured · replay for coins' : `First capture: about ${fmt(260 * c.diff + 300)} coins + ${10 * c.diff} diamonds`}</p>
          <div class="acts"><button class="btn ${sel ? 'alt' : ''}" data-a="tgt" data-c="${c.id}" ${sel ? 'disabled' : ''}>${sel ? 'Selected' : 'Select target'}</button></div></div>`;
      }).join('');
  }
  body.innerHTML = h;
}
$('sheetBody').addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const P = S.P, a = b.dataset.a, w = b.closest('[data-w]')?.dataset.w, v = b.closest('[data-v]')?.dataset.v;
  const ok = msg => { tone(880, 0.12, 0.15, 'triangle'); toast(msg); S.save(); refresh(); };
  if (a === 'buyW') { const W = WEAPONS.find(x => x.id === w); if (S.pay(W.price)) { P.weapons[w] = 0; if (W.cat === 'pistol' && P.equipped !== 'pistol') P.side = w; else { if (P.p2 === w) P.p2 = null; P.equipped = w; } dress(); ok(`${W.name} unlocked and added to your loadout`); } }
  if (a === 'eqW') { if (P.p2 === w) P.p2 = null; P.equipped = w; dress(); ok('Set as primary 1'); }
  if (a === 'p2W') { P.p2 = w; ok('Set as primary 2'); }
  if (a === 'p2X') { P.p2 = null; ok('Primary 2 cleared'); }
  if (a === 'sideW') { P.side = w; ok('Set as sidearm'); }
  if (a === 'cust') { cw = w; tab = 'custom'; dress(w); renderSheet(); }
  if (a === 'cat') { wcat = b.dataset.c; renderSheet(); }
  if (a === 'cw') { cw = b.dataset.c; dress(cw); renderSheet(); }
  if (a === 'att') {
    const id = b.dataset.k, A = ATTACH[id], fit = P.att.fit[cw] || (P.att.fit[cw] = {});
    if (!P.att.own.includes(id)) { if (!S.pay(A.price)) return; P.att.own.push(id); }
    if (fit[A.slot] === id) delete fit[A.slot]; else fit[A.slot] = id;
    dress(cw); ok(fit[A.slot] === id ? `${A.name} fitted` : `${A.name} removed`);
  }
  if (a === 'skin') {
    const id = b.dataset.k, K = SKINS[id];
    if (!P.skins.own.includes(id)) { if (!S.pay(K.price)) return; P.skins.own.push(id); }
    P.skins.on[cw] = id; dress(cw); ok(`${K.name} skin applied`);
  }
  if (a === 'item') { const id = b.dataset.k; if ((P.items[id] || 0) < ITEMS[id].max && S.pay(ITEMS[id].price)) { P.items[id] = (P.items[id] || 0) + 1; ok(`${ITEMS[id].name} ×${P.items[id]}`); } }
  if (a === 'upW') { if (S.pay([weaponUpCost(P.weapons[w]), 0])) { P.weapons[w]++; ok(`Upgraded to level ${P.weapons[w]}`); } }
  if (a === 'upA') { const k = b.dataset.k; if (S.pay(armorCost(P.armor[k]))) { P.armor[k]++; dress(tab === 'custom' && cw ? cw : P.equipped); ok(`${ARMOR[k].name} level ${P.armor[k]}`); } }
  if (a === 'upS') { const k = b.dataset.k; if (S.pay([soldierCost(P.soldier[k]), 0])) { P.soldier[k]++; ok(`${SOLDIER[k].name} trained to level ${P.soldier[k]}`); } }
  if (a === 'view') { preview = v; lobby.showVehicle(v); lobby.setMode('garage'); renderSheet(); }
  if (a === 'buyV') { const V = VEHICLES.find(x => x.id === v); if (S.pay(V.price)) { P.vehicles[v] = 0; preview = v; lobby.showVehicle(v); ok(`${V.name} added to your garage`); } }
  if (a === 'upV') { if (S.pay([vehicleUpCost(P.vehicles[v]), 0])) { P.vehicles[v]++; ok(`Upgraded to level ${P.vehicles[v]}`); } }
  if (a === 'iap') {
    const p = DIAMOND_PACKS[+b.dataset.i];
    if (await ask('Test purchase', `Add ${p.d} diamonds? This prototype does not charge you. In the Play Store version this button opens Google Play billing for ${p.price}.`, 'Add diamonds')) { P.diamonds += p.d; ok(`+${p.d} diamonds`); }
  }
  if (a === 'coins') { const p = COIN_PACKS[+b.dataset.i]; if (S.pay([0, p.d])) { P.coins += p.coins; ok(`+${fmt(p.coins)} coins`); } }
  if (a === 'daily') { P.lastDaily = Date.now(); P.coins += 500; P.diamonds += 15; ok('+500 coins, +15 diamonds'); }
  if (a === 'ad') fakeAd(b, 'Watch ad', () => { P.lastAd = Date.now(); P.coins += 300; ok('+300 coins'); });
  if (a === 'tgt') { target = COUNTRIES.find(c => c.id === b.dataset.c); refresh(); }
});

// ---------- asset report ----------
function syncAssetWarn() {
  const n = requiredMissing().length, el = $('assetWarn');
  el.hidden = !n; el.textContent = `⚠ ${n} required model${n === 1 ? '' : 's'} missing — placeholders in use`;
}
document.addEventListener('asset-placeholder', syncAssetWarn);
$('assetWarn').onclick = () => openAssetReport();
$('assetB').onclick = () => { $('setM').classList.remove('on'); openAssetReport(); };
$('assetX').onclick = () => $('assetM').classList.remove('on');
function openAssetReport() {
  const rows = reportRows(), ok = rows.filter(r => r.status === 'ok').length;
  $('assetSum').textContent = `${ok} of ${rows.length} models loaded and accepted.${registry.error ? ' ' + registry.error : ''}`;
  $('assetList').innerHTML = rows.map(r => {
    const s = r.stats || {}, m = s.maps || {};
    const facts = (r.status === 'missing' || r.status === 'notLoaded') ? `Put the file at <code>${esc(r.file)}</code>` :
      s.triangles != null ? `${fmt(s.triangles)} tris · ${s.materials} materials · maps: colour ${m.map || 0}, normal ${m.normalMap || 0}, rough ${m.roughnessMap || 0}, metal ${m.metalnessMap || 0}, AO ${m.aoMap || 0} · max texture ${s.maxTexture}px${s.clips ? ' · clips: ' + esc(s.clips.join(', ')) : ''}` : '';
    const lic = r.license?.name ? `${esc(r.license.name)} — ${esc(r.license.source)}` : 'not recorded';
    return `<div class="arow ${r.status}"><div><b>${esc(r.name)}</b><span class="tag">${r.status.toUpperCase()}</span>${r.gameplay === 'planned' ? '<span class="tag">not in gameplay yet</span>' : ''}</div>
      <small>${facts}</small><small>License: ${lic}</small>${r.issues.length ? `<ul>${r.issues.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}</div>`;
  }).join('');
  $('assetM').classList.add('on');
}

// ---------- settings ----------
function openSettings(inBattle) {
  $('setP').textContent = `Commander ${S.P.name} · ${S.country().name} · Level ${S.level()}`;
  $('nationB').hidden = $('resetB').hidden = inBattle;
  syncSound(); syncSettings(); $('setM').classList.add('on');
}
$('settingsB').onclick = () => openSettings(false);
$('setB2').onclick = () => { $('pauseM').classList.remove('on'); openSettings(true); };
$('setX').onclick = () => { $('setM').classList.remove('on'); if (battle?.paused) $('pauseM').classList.add('on'); };
function syncSettings() {
  document.querySelectorAll('#qSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.q === settings.quality));
  document.querySelectorAll('#fSeg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.f === settings.fps));
  for (const [id, key, fmtV] of [['Res', 'resScale', v => Math.round(v * 100) + '%'], ['Sens', 'sens', v => v.toFixed(1) + '×'], ['Veh', 'vehSens', v => v.toFixed(1) + '×'], ['Vol', 'volume', v => Math.round(v * 100) + '%']]) {
    $('s' + id).value = settings[key]; $('o' + id).textContent = fmtV(settings[key]);
  }
}
function changed() { saveSettings(); applyRenderer(renderer); battle?.setShadows(preset().shadows); resize(battle ? battle.camera : lobby?.camera); syncSettings(); }
$('qSeg').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  settings.quality = b.dataset.q; changed();
  // shadow on/off changes shader programs: recompile what is on screen
  (battle ? battle.scene : lobby?.scene)?.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
};
$('fSeg').onclick = e => { const b = e.target.closest('button'); if (b) { settings.fps = +b.dataset.f; changed(); } };
$('sRes').oninput = e => { settings.resScale = +e.target.value; changed(); };
$('sSens').oninput = e => { settings.sens = +e.target.value; changed(); };
$('sVeh').oninput = e => { settings.vehSens = +e.target.value; changed(); };
$('sVol').oninput = e => { setVolume(+e.target.value); changed(); };
function syncSound() { $('soundB').textContent = $('soundB2').textContent = `Sound: ${isMuted() ? 'off' : 'on'}`; }
$('soundB').onclick = $('soundB2').onclick = () => { audioOn(); setMuted(!isMuted()); syncSound(); };
$('nationB').onclick = async () => { $('setM').classList.remove('on'); if (await ask('Change nation?', 'Your gear and coins stay. Your nation bonus changes.', 'Choose nation')) { closeSheet(); pickCountry(); } };
$('resetB').onclick = async () => { $('setM').classList.remove('on'); if (await ask('Erase progress?', 'This deletes your commander, coins, diamonds and gear on this device.', 'Erase', 'Keep')) { S.reset(); closeSheet(); show('login'); } };

// ---------- commander selection ----------
let cmdPreview = null;
const cmdPos = () => innerWidth <= 900 || innerHeight <= 560 ? ((Math.min(300, innerWidth * 0.4) + 10) - 66) / 2 : (Math.min(430, innerWidth * 0.44) + 12 - Math.min(360, innerWidth * 0.34) - 16) / 2;
function openCommanders() {
  audioOn(); closeSheet(); show('cmdUI'); lobby.setMode('commander');
  lobby.offset(-2 * cmdPos());
  $('cmdList').innerHTML = COMMANDERS.map((c, i) => `<button class="ccard" role="option" data-id="${c.id}"><span class="ph"></span><b>${i + 1}. ${esc(c.name)}</b></button>`).join('');
  for (const el of $('cmdList').children) lobby.thumb(el.dataset.id).then(url => { const ph = el.querySelector('.ph'); if (ph) { const im = new Image(); im.alt = ''; im.src = url; ph.replaceWith(im); } });
  previewCommander(S.P.commander, true);
}
async function previewCommander(id, scroll) {
  cmdPreview = id; syncCommanders(scroll);
  await lobby.showCommander(id);
  if (cmdPreview === id) syncCommanders();
}
function syncCommanders(scroll) {
  const c = commanderById(cmdPreview), P = S.P, rec = registry.byId[slotId(c.id)], ok = rec?.status === 'ok';
  $('cmdCount').textContent = `${COMMANDERS.findIndex(x => x.id === c.id) + 1} / ${COMMANDERS.length}`;
  $('cmdRole').textContent = c.role; $('cmdName').textContent = c.name; $('cmdDesc').textContent = c.desc;
  const st = $('cmdStatus'); st.className = ok ? 'ok' : '';
  st.innerHTML = ok ? `✓ Licensed 3D model · ${fmt(rec.stats.triangles)} triangles`
    : rec?.status === 'loading' ? 'Loading model…'
    : `<b>Stand-in model.</b> Re-coloured shared soldier, not the final character${c.female ? ' (needs a female body model)' : ''}. Final model goes in <code>assets/${esc(rec?.def.file || '')}</code>`;
  const sel = P.commander === c.id; $('cmdSelect').disabled = sel; $('cmdSelect').textContent = sel ? 'Selected ✓' : 'Select';
  for (const el of $('cmdList').children) {
    const id = el.dataset.id, r = registry.byId[slotId(id)];
    el.classList.toggle('sel', P.commander === id); el.setAttribute('aria-current', id === c.id); el.setAttribute('aria-selected', P.commander === id);
    el.querySelector('.tag')?.remove(); el.querySelector('.si')?.remove();
    if (P.commander === id) el.insertAdjacentHTML('beforeend', '<span class="tag">SELECTED</span>');
    el.insertAdjacentHTML('beforeend', r?.status === 'ok' ? '<span class="si ok">3D</span>' : '<span class="si">STAND-IN</span>');
    if (scroll && id === c.id) el.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
}
$('cmdB').onclick = openCommanders;
$('cmdList').addEventListener('click', e => { const b = e.target.closest('.ccard'); if (b) { tone(520, 0.05, 0.08, 'triangle'); previewCommander(b.dataset.id); } });
$('cmdSelect').onclick = () => { S.P.commander = cmdPreview; S.save(); tone(880, 0.12, 0.15, 'triangle'); toast(`${commanderById(cmdPreview).name} selected`); syncCommanders(); };
$('cmdBack').onclick = () => { if (lobby.soldier.commander !== S.P.commander) lobby.showCommander(S.P.commander); enterLobby(); };
$('cmdTools').addEventListener('click', e => {
  const a = e.target.closest('[data-ct]')?.dataset.ct; if (!a) return;
  if (a === 'zi') lobby.setZoom(lobby.zoom + 0.25); if (a === 'zo') lobby.setZoom(lobby.zoom - 0.25);
  if (a === 'rl') lobby.rotateBy(-0.6); if (a === 'rr') lobby.rotateBy(0.6);
});
addEventListener('keydown', e => {
  if (!$('cmdUI').classList.contains('on')) return;
  const i = COMMANDERS.findIndex(c => c.id === cmdPreview);
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') previewCommander(COMMANDERS[(i + 1) % COMMANDERS.length].id, true);
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') previewCommander(COMMANDERS[(i + COMMANDERS.length - 1) % COMMANDERS.length].id, true);
  if (e.key === 'Enter' && !$('cmdSelect').disabled) $('cmdSelect').click();
  if (e.key === 'Escape') $('cmdBack').click();
});
addEventListener('resize', () => { if ($('cmdUI').classList.contains('on')) lobby.offset(-2 * cmdPos()); });

// ---------- battle ----------
$('play').onclick = async () => {
  audioOn(); closeSheet();
  const b = $('play'); b.disabled = true;
  await Promise.all([ensureAsset(slotId(S.P.commander)), ...S.loadoutIds().map(id => ensureAsset('wpn_' + id))]); b.disabled = false; syncAssetWarn();
  lobby.active = false; show('hud');
  const st = S.stats();
  battle = createBattle({ stats: st, profile: { ...S.P, level: S.level() }, target, home: S.country(), onEnd: endBattle });
  resize(battle.camera); battle.resize();
  battle.onPause = pause;
  revived = false;
};
let revived = false;
function pause() { if (!battle || battle.paused) return; battle.pause(); syncSound(); $('pauseM').classList.add('on'); }
$('pauseB').onclick = pause;
$('resumeB').onclick = () => { $('pauseM').classList.remove('on'); battle?.resume(); };
$('quitB').onclick = () => { $('pauseM').classList.remove('on'); leaveBattle(); };
function endBattle(r) {
  const P = S.P, st = S.stats(), first = r.win && !P.conquered.includes(target.id);
  const coins = Math.round((r.win ? 260 * target.diff + 300 : 0) + r.kills * 30 + r.heads * 20) * (first || !r.win ? 1 : 0.6) * st.coins;
  const gems = r.win ? (first ? 10 * target.diff : 2) : 0, xp = r.kills * 12 + (r.win ? 120 * target.diff : 20);
  pending = { coins: Math.round(coins), gems, xp, kills: r.kills, win: r.win, first, id: target.id };
  $('rT').textContent = r.win ? 'Victory' : 'Defeated';
  $('rP').textContent = r.win ? `${target.name} has been captured.` : `Your soldier fell in ${target.name}.`;
  $('rKV').innerHTML = `<div><b>${r.kills}</b><span>Kills</span></div><div><b>${r.heads}</b><span>Headshots</span></div><div><b>${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}</b><span>Time</span></div>`;
  $('rRew').innerHTML = `<span><i class="coin"></i>+${fmt(coins)}</span>${gems ? `<span><i class="gem"></i>+${gems}</span>` : ''}<span>+${xp} XP</span>`;
  $('reviveB').hidden = r.win || revived;
  $('resultM').classList.add('on');
  if (r.win) tone(660, 0.3, 0.2, 'triangle');
}
$('reviveB').onclick = () => fakeAd($('reviveB'), 'Revive · watch ad', () => {
  revived = true; pending = null; $('resultM').classList.remove('on');
  battle.revive();
});
$('baseB').onclick = () => { $('resultM').classList.remove('on'); leaveBattle(); };
let pending = null;
function grant() {
  if (!pending) return; const P = S.P, g = pending, lvl0 = S.level(); pending = null;
  P.coins += g.coins; P.diamonds += g.gems; P.xp += g.xp; P.kills += g.kills;
  if (g.win) { P.wins++; if (g.first) P.conquered.push(g.id); }
  S.save();
  if (S.level() > lvl0) setTimeout(() => toast(`Level up! You are now level ${S.level()}`), 400);
}
function leaveBattle() {
  grant();
  const used = battle?.used || {}; for (const k in used) S.P.items[k] = Math.max(0, (S.P.items[k] || 0) - used[k]); S.save(); battle?.dispose(); battle = null; $('touch').hidden = true;
  resize(lobby.camera); lobby.resize(); enterLobby();
}
// expose for automated testing
window.__ia = { get battle() { return battle; }, get lobby() { return lobby; }, S };
