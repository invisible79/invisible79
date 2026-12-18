# Iron Atlas 3D: inspection report, asset inventory and implementation plan

Status markers used below: **Done** = implemented and tested. **Partial** = works, but not to
the depth in the references. **Stand-in** = works in gameplay, but uses a temporary model or
sound that is labelled as such. **Missing** = not started. **Needs assets** = blocked on
licensed 3D models or audio that are not in the project.

## Phase 1: what the project is today

| Area | What exists | Status |
|---|---|---|
| Engine | Three.js r170 (vendored), plain ES modules, no build step. Runs from any static host and is ready for an Android WebView. | Done |
| Architecture | `main.js` (screens, economy, loop) → `battle.js` builds a shared context `G` used by world, fx, input, player, enemies, vehicles, support and camera. See `ARCHITECTURE.md`. | Done |
| Asset pipeline | `assets/manifest.json` + `assets.js` load, validate, licence-check and hook up GLB models. Missing models are flagged on screen. `?strictAssets` blocks start-up. `tools/validate-assets.mjs` checks files from the command line. | Done |
| Characters | 15 commanders, a selection screen, saved choice, used as the player in battle. All are **stand-ins**: the shared rigged soldier, re-textured per commander. | Partial / Needs assets |
| Animations | Idle, walk and run clips. Jump, crouch, reload, swap and hit are procedural or one-shot hooks that switch to real clips when supplied. No prone or swim clips. | Partial / Needs assets |
| Weapons | **Phase 4:** 21 original-name weapons in 8 categories (assault rifle, SMG, shotgun, marksman, sniper, LMG, launcher, pistol), 3-slot loadout (2 primaries + sidearm), 12 attachments in 5 slots that change gameplay, 6 skins, upgrades. Models are procedural per-weapon builds; licensed GLB slots `wpn_<id>` load on demand. | Done (code) / Needs assets (models) |
| Equipment | **Phase 4:** frag, smoke, flash and molotov grenades with bounce physics and real effects; bandage, first aid, med kit; painkiller and energy-drink boosts; bought in the Armory, used up in battle. | Done |
| Vehicles | Jeep, truck, tank, enemy tank, attack helicopter, jet, boat. Each has its own physics (car, tank, helicopter, fixed-wing with gear and stall, boat), fuel, damage, enter/exit and cameras. Models are procedural stand-ins. | Done (physics) / Needs assets (models) |
| Map | One mission map, about 300 × 300 m for soldiers on foot (wider air space): town, bases, airfield, lake with dock, hills, weather, dusk. | Partial |
| Game modes | Conquest mission: waves, then capture the flag. Call-ins. | Partial |
| Lobby / UI | Login, nation pick, armoury, garage, shop (test-mode purchases), missions, commanders, settings (3 graphics presets, sensitivity, FPS cap), asset report. | Partial |
| Audio | Synthesised with WebAudio: shots, engines, footsteps, UI tones. No recorded audio and no music. | Stand-in |
| Effects | Pooled tracers, smoke puffs, explosions, muzzle flash, damage numbers, rain. | Partial |
| Mobile | Touch joystick and buttons for foot, car, aircraft and boat; landscape layout tested on a Pixel 7 profile. | Done |
| Save | localStorage profile: coins, diamonds, gear, nation, commander. | Done |
| Multiplayer | None. `MULTIPLAYER.md` describes what a real server would need. | Missing |

Known gaps: no prone or swim, no interiors, no loot pickup or backpack capacity (the battle loadout is bought in the Armory), a single small map,
no real multiplayer, no recorded audio, and every 3D model is a stand-in.

## Phase 2: asset inventory from the reference images

Reference images received in this conversation:

1. **A. Commanders Collection** (15 commanders).
2. **B. Complete Game Assets Reference Collection** (animations, expressions, VFX, audio, locations, drops, UI, training, attachments, skins, weather).
3. **C. World & Asset Collection** (map, equipment, buildings, more vehicles, battle-royale UI, aircraft).
4. **D. Military Sandbox & Battle Royale** (map, equipment, buildings, vehicles and drones, lobby, aircraft).
5. **E. Complete Weapon Arsenal** (weapons, attachments, grenades and equipment, vehicles).

**If there are other reference images from earlier conversations, they are not visible to me. Please upload them again.**

### 1. Characters and commanders (A, B §9)
15 commanders: black tactical, desert camo, ghillie, arctic camo, army officer, naval officer,
air-force officer, female operator, female officer, mercenary, advanced armoured, rescue, winter,
desert scarf and ghillie sniper. Image B §9 adds 6 uniform skins (black, desert, white,
ghillie, blue-armour, red-armour) and 6 helmet/mask cosmetics.
*Today:* 15 stand-ins, selectable and playable. *Needs:* 15 rigged GLBs on one shared skeleton, two of them female.

### 2. Weapons and attachments (E, B §8)
- **Assault rifles:** 6.
- **SMGs:** 3.
- **Shotguns:** 3.
- **Sniper rifles:** 3.
- **DMR:** 1.
- **LMG:** 1.
- **Rocket launcher:** 1.
- **Pistols:** 3.
- **Attachments:**
  - Sights: scope, red dot, holographic, 4×, 6×.
  - Muzzle: suppressor.
  - Grips: foregrip, vertical, angled.
  - Magazine: extended.
  - Other: quick-draw, stock.

**Naming caution.** The weapon board uses real manufacturer and trademark names, such as Glock, Desert Eagle, FAMAS, AUG and SCAR. Several of its names (M416, S686, S12K, P92, Kar98k, Mini14) match one existing battle-royale game's arsenal one for one. Shipping that exact line-up and those names would invite trademark and "clone" complaints on the Play Store. The plan keeps the **categories and looks** but uses original names, as the game already does (AR-7 Ranger, Vanta SMG, Longshot .50…).

### 3. Land vehicles (C, D, E)
Jeep, recon jeep, SUV, buggy, motorcycle, quad bike, transport truck, command truck, radar truck,
APC 8×8, amphibious vehicle, tank, ambulance, military bus, cargo van.
*Today:* jeep, truck and tank are drivable; the others are model slots or missing.

### 4. Aircraft and helicopters (C §6, D)
Fighter jet, stealth jet, transport/cargo aircraft, turboprop transport, attack helicopter,
gunship helicopter, transport helicopter (twin-rotor), utility helicopter, 3 fixed-wing drones.
*Today:* one helicopter and one jet are flyable.

### 5. Boats and submarines (C, D, E)
Patrol boat, speedboat, submarine.
*Today:* one boat is drivable. A submarine needs underwater rendering and a dive model, which is a new system.

### 6. Military equipment (C §2, D, E)
- **Protection:** helmets (6 styles), plate carriers (4), backpacks (3 levels), gloves, boots.
- **Gear:** radios, headset.
- **Medical:** med kit, first aid, bandage, painkiller, energy drink.
- **Grenades:** frag, smoke, flash, molotov.
- **Crates:** ammo and supply crates.

*Today:* helmet and vest levels exist as stats with stand-in models. Grenades, medical items and backpacks are missing.

### 7. Maps and environments (C §1, D)
An island map with:
- a mountain range, a dense city and suburbs;
- an airport, a military base, a port or shipyard and a desert region;
- rivers and lakes, coastline and small islets;
- roads and bridges.

### 8. Buildings and interiors (B §4, C §3, D)
- **Buildings:** city blocks, houses, warehouses, hangars, bunkers, a watch tower, a fuel station, a hospital, a shipyard and ruins.
- **Infrastructure:** a bridge (truss and concrete), containers, a water tower, fences and barriers.
- **Interiors:** bunker, warehouse, underground tunnels.

### 9. Interfaces (B §6, C §5, D)
- **Lobby:** profile header with level, coins and diamonds; side menu (Play, Inventory, Missions, Shop, Achievements, Settings).
- **Social:** friends list (online status), squad panel, world chat.
- **Matchmaking:** game-mode picker (Battle Royale solo, duo or squad; Open World; Team Deathmatch; Zombie mode).
- **In-match:** inventory grid, minimap, mission list.
- **Results:** match results screen.

### 10. Animations (B §1)
Idle, walk, run, sprint, jump, crouch, prone, aim, shoot and reload. Also 6 facial states: normal, angry, happy, surprised, injured, dead.

### 11. Visual effects (B §2)
Explosion, smoke, dust, muzzle flash, sparks, blood, fire, bullet impact, grenade blast.

### 12. Audio (B §3)
Gun shots, reload, explosion, footsteps, vehicle, helicopter, jet, ambience, rain, thunder,
plus a volume slider.

### 13. Weather (B §10)
Sunny, rainy, snowy, night, fog, sandstorm.
*Today:* clear, rain and dusk.

### 14. Parachutes and drops (B §5)
Player parachute, supply drop with parachute, loot crates (ammo, medical, weapons, rare).
*Today:* the player parachute after bailing out of an aircraft. No drops or loot.

### 15. Training (B §7)
Shooting range, obstacle course, target practice, vehicle training.

## What only code can do, and what needs outside assets

Code can build the **systems** behind everything in the references: the rules, the user interface, the physics, the effects, and procedural or stand-in visuals. That part I can do.
The **realistic look**, meaning human faces, uniforms, gun models, vehicles, building interiors and recorded audio, needs licensed assets. This environment cannot reach any asset store, so I cannot download or buy them.
`assets/README.md` lists every slot, path, size limit and licence rule. Each model you drop in replaces its stand-in with no code change.

**Real online multiplayer** (Battle Royale against other people, friends, squads, chat) needs a game server and hosting. Nothing like that exists in the project. Until it does:
- Solo / Duo / Squad would be played with **AI teammates and AI opponents**, and labelled that way.
- Friends and chat are not built, because they would be fake.

## Implementation plan (one phase at a time, each tested and committed)

| # | Phase | Code work I can do | Needs from you |
|---|---|---|---|
| 3 | Characters | **Done:** 15 commanders, selection, preview, gameplay. **Next:** skins and helmet cosmetics (B §9), prone and swim hooks. | 15 rigged commander GLBs; an animation set (Mixamo-style) including prone, crouch walk, swim and reload |
| 4 | Weapons and equipment | **Done** (see ROADMAP, "Weapons and equipment"); backpack capacity moves to Phase 7 with loot. Was: Weapon categories, about 20 original-name weapons, attachment system (sights with real zoom, suppressor that changes sound and flash, grips that change recoil, extended magazine, stock), weapon skins, grenades (frag, smoke, flash, molotov) with physics, medical items, backpack capacity, loadout UI | Weapon and attachment GLBs |
| 5 | Vehicles | New physics kinds: motorcycle and quad (lean), APC 8×8 with turret, transport helicopter, transport plane, drone (remote camera), amphibious vehicle (land and water); ambulance and bus on car physics; submarine (surface and dive) as a later stage | Vehicle GLBs |
| 6 | Open world | A larger island map split into streamed chunks with LOD: city and suburbs, village, port, airport, base, forest, mountains, river and bridges, desert; enterable interiors (houses, warehouse, bunker, hospital) with simple collision; training ground | Building, prop and terrain-texture assets for a realistic look |
| 7 | Gameplay | Battle Royale vs AI (plane drop, parachute, loot, shrinking safe zone, supply drops, placement results); Open World mode with missions; training mode; achievements; AI squadmates for duo and squad | — |
| 8 | Lobby and UI | Re-laid lobby per references: side menu, mode picker, inventory grid, minimap and full map, mission tracker, achievements, results, control remapping, loading screen | — |
| 9 | Animation, audio, effects | New effects (dust, sparks, blood toggle, fire, molotov, snow, fog, sandstorm, night with lights); audio manager with categories and volumes; music hooks | Licensed recorded audio (weapons, engines, ambience, music); facial expressions need a face-rigged character |
| 10 | Graphics and performance | 4 presets (Low, Medium, High, Ultra), a day/night cycle, LOD and instancing, a texture budget, a performance overlay | — |
| 11 | Full testing | Automated play-tests per system on desktop and on a phone profile, plus fixes | — |

Each phase ends with a list of what was implemented, the changed files, the missing assets, what is still incomplete, and the test results.
