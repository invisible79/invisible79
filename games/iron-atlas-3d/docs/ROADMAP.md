# Iron Atlas 3D — feature status

This list is kept honest. "Done" means the feature is in the code and was exercised by the
automated browser tests or checked in screenshots. "Partial" means it works, but not to
the depth asked for. "Not started" means there is no code for it yet.

## Done

### Phase 1 — architecture and performance
- Battle code split into modules (see ARCHITECTURE.md).
- Graphics presets Low / Medium / Ultra, plus a resolution scale, a 30/60 FPS cap, look and vehicle sensitivity, and volume. Saved per device.
- Instanced vegetation and pooled effects.

### Phase 2 — world (partial, see below)
- The map is about 300 × 290 m for soldiers and ground vehicles. The jet has a 650 m radius of airspace.
- Three bases (yours, the town, the enemy's), an airfield with a runway, markings, edge lights, a hangar, a tower and a windsock, and a lake with a dock and a beach.
- Weather and time of day are rolled per battle: clear, overcast or rain, at day or dusk. Rain particles follow the camera. Wet roads look shinier. Water has animated ripples.

### Phase 3 — vehicles
- Jeep ×3 and the patrol boat are free world vehicles. Your garage truck, tank, helicopter and jet spawn at base or the airfield. The enemy's tank can be captured.
- Each vehicle type has its own physics (see ARCHITECTURE.md).
- Enter/exit (E or DRIVE/FLY), bail-out with a parachute from aircraft, chase and cockpit cameras (V or CAM), and jet landing gear (G or GEAR).
- Fuel, refuel points, damage and smoke, destruction, engine sounds, and head and brake lights.
- A vehicle HUD panel.

### Phase 4 — soldier (partial)
- Jump (Space or JUMP), crouch (C or CROUCH; slower, steadier aim, harder for enemies to hit), and a parachute.
- Two weapon slots (primary + sidearm; X, mouse wheel or SWAP), reserve ammo with reloads drawn from it, and resupply by the truck call-in.
- Recoil with recovery, a muzzle flash, and footstep sounds.

### Phase 5 — AI (partial)
- Patrol routes, cover seeking behind low obstacles, flankers, advancing under squad-mates' fire, squad alerts when a friend dies, dodging vehicles, and staggered decision timers.

## Partial — works, but not to the depth requested

| Area | What exists | What is missing |
|---|---|---|
| Terrain | Flat ground with distant hills | Height-mapped terrain, roads that follow it, real mountains |
| City | Box buildings with windows | Enterable interiors, varied architecture, street furniture |
| Day/night | Day and dusk | A full night cycle with working headlight beams |
| Character animation | Idle, walk and run clips, plus a procedural crouch pose | Jump, prone, climb, vault, swim, reload and enter-vehicle clips (need licensed animation files) |
| Customization | Armour levels visible on the model | Outfits, faces, skins |
| Weapons | 21 guns, 3-slot loadout, attachments, skins, grenades, meds (see below) | Licensed weapon models, melee, a weapon wheel, per-weapon recoil patterns, reload clips per weapon |
| Vehicles | 6 types, one seat each | Passenger seats and gunners, APC, motorcycle, buggy, transport aircraft, real suspension raycasts |
| AI | Infantry squads | Enemy vehicles, enemy pilots, formal squad orders |
| Audio | Synthesized SFX and engines | Recorded audio, 3D positional audio, music |
| Mobile controls | Joystick, look-drag, context buttons, sensitivity | Drag-to-rearrange layout editor, gyro aiming |
| Performance | Instancing, pooling, presets | LOD meshes, collider spatial grid, compressed textures |

## Not started

These need either a server or assets this project doesn't have. They are listed so
nobody mistakes them for finished.

- **Real online multiplayer.** This needs an authoritative game server (see MULTIPLAYER.md). Nothing in this build talks to a network. There are no fake "online" players.
- **Battle royale** (lobby, matchmaking, plane drop, shrinking zone, solo/duo/squad). This is built on top of multiplayer. The parachute and the large map are groundwork, but the mode itself isn't there.
- **Accounts and cloud saves.** Progress is stored on the device only.
- **Real payments.** The diamond shop is a test stand-in that charges nothing. A Play Store build needs Google Play Billing.
- **Real ads.** The rewarded-ad button is a 3-second stand-in. A Play Store build needs an ad SDK (for example AdMob).
- **Mission mode** beyond the current conquest mission (waves, then capture the flag).
- **Anti-cheat and server-side validation.**

## Weapons and equipment (Phase 4)

Done and play-tested:

- **21 weapons in 8 categories**, all with original names: 6 assault rifles, 3 SMGs, 3 shotguns (pump, double-barrel, auto), a marksman rifle, 3 sniper rifles, an LMG, a rocket launcher (real explosive projectile) and 3 pistols. Each has its own damage, fire rate, range, spread, recoil, reload, magazine and firing sound. Each has its own procedural model (length, stock, magazine, barrel, scope, bullpup or tube layout).
- **Loadout:** primary 1, primary 2 and a sidearm. Swap with X, the wheel or SWAP.
- **12 attachments in 5 slots** (sight, muzzle, grip, magazine, stock). Each is bought once and fits any compatible weapon. They change gameplay, not only looks:
  - sights set the aim zoom; the 4× and 6× scopes give a scope view that hides the soldier;
  - the suppressor gives quiet shots with no muzzle flash, and enemies further than 12 m don't hear them (unsuppressed fire alerts enemies up to 110 m);
  - the compensator and grips reduce recoil; grips and the stock also reduce spread;
  - the extended magazine gives +50%; the quick-draw magazine reloads 30% faster.
- **6 weapon skins** (factory, desert, woodland camo, arctic camo, carbon, gold), applied per weapon and shown on the soldier.
- **Throwables (T to throw, B to pick):**
  - frag: 2.2 s fuse, 7 m blast, it can hurt you too;
  - smoke: 14 s cloud that blocks enemy sight lines;
  - flashbang: stuns enemies who can see it for 3.5 s and whites out your screen if you look at it;
  - molotov: bursts on impact, 3.5 m fire for 8 s.

  Grenades bounce off the ground and walls.
- **Medical (H):** bandage, first aid kit and med kit, chosen by how hurt you are. Using one takes time and slows you; sprinting, firing or entering a vehicle cancels it.
- **Boosts:** painkiller and energy drink fill a boost bar that regenerates health; a high boost also runs faster.
- **Equipment** is bought in Armory → Equipment, carried into battle, and used up.
- **Touch:** FRAG/SMOKE/FLASH/FIRE throw button, ⇄ next throwable, HEAL.

Not done: licensed weapon models (the `wpn_<id>` slots are empty), melee, weapon reload clips per weapon, loot pickup and backpack capacity (Phase 7), and a weapon wheel.

## Commanders (15)

Done and tested:

- The **Commanders** lobby screen: 15 cards with rendered portraits, a large 3D preview you can drag or tap to rotate and wheel, pinch or tap to zoom, plus Select.
- The chosen commander is saved in the profile and becomes the player in battle. Move, jump, fire, reload, vehicle enter/exit and the camera were tested for all 15, on desktop and on a phone in landscape.

Still a **stand-in** for every commander: the shared rigged soldier, re-textured per commander, with simple headgear and a ghillie shell.
It is not the final character. The two female commanders use the male-proportioned body.
A licensed model dropped at `assets/characters/commanders/<id>/<id>.glb` replaces the stand-in automatically, and is loaded only when that commander is previewed or picked.

## External assets you would need to supply

**Realistic models are not in the game yet.** The soldier and all vehicles are still the
old procedural or stand-in models. On screen they are marked **PLACEHOLDER**, and the
3D asset report lists every missing file.

The asset pipeline is done:

- `assets/manifest.json` lists the slots;
- `js/assets.js` loads, validates, licence-checks and hooks up each model;
- `tools/validate-assets.mjs` checks the files from the command line;
- `?strictAssets` mode blocks start-up while models are missing.

Dropping a licensed GLB at the listed path replaces the stand-in with no code change.
`assets/README.md` has the exact file list, licence rules, sourcing options and
optimisation command.

Other assets you would need to supply:

| Asset | Where it plugs in | Notes |
|---|---|---|
| PBR terrain and building textures | `world.js` | 1K–2K, CC0 sources such as Poly Haven or ambientCG |
| Recorded weapon, engine and ambient audio | `engine.js` `sfx()` / `engineSound()` | Licensed for commercial use |
| Weapon models with attachment points | `models.js` `makeGun()` | Not yet in the manifest |

Don't use ripped or copyrighted game assets, names or branding from other games.
