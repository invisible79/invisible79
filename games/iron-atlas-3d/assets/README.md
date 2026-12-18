# 3D assets: what the game needs and how to add it

The game does **not** contain realistic models yet. Every file listed below is missing.
Until it is added, the game uses the old procedural or stand-in model for that slot. It does this openly:

- a red **"N required models missing — placeholders in use"** badge on screen;
- a red **PLACEHOLDER MODEL** tag over each stand-in vehicle;
- a `[assets]` error in the browser console for every missing or rejected file;
- the **3D asset report** (Settings → 3D asset report, or tap the badge), which lists each slot, its status, the path to put the file at, the model's stats and why it was rejected;
- `index.html?strictAssets`, which refuses to start until every required model is present and accepted. Use this before a release build.

`assets/manifest.json` is the single list of slots. The loader (`js/assets.js`) and the
command-line checker (`tools/validate-assets.mjs`) both read it.

## Required files

| Slot (id) | Put the file at | Used in game | Must contain | Mobile budget |
|---|---|---|---|---|
| soldier | `characters/soldier/soldier.glb` | player | rigged human, face, hands, uniform, vest, helmet, PBR textures | ≤ 60k tris, 2K textures |
| soldier clips | `characters/soldier/animations/locomotion.glb`, `combat.glb`, `traversal.glb` | player + enemies | clips on the **same skeleton**: Idle, Walk, Run, Sprint, Jump, CrouchIdle, CrouchWalk, ProneIdle, ProneCrawl, Aim, Fire, Reload, WeaponSwitch, Climb, EnterVehicle, ExitVehicle, Swim, Hit | — |
| 15 commanders (optional, loaded on demand) | `characters/commanders/<id>/<id>.glb` (ids: black, desert, ghillie, arctic, army, naval, airforce, opfemale, officerf, merc, armored, rescue, winter, scarf, sniper) | player, chosen in **Commanders** | the commander's outfit from the reference board; **same skeleton and bone names as the soldier**, so the shared animation files drive it; opfemale/officerf need a female body | ≤ 50k tris, 2K textures |
| enemy (optional) | `characters/enemy/enemy.glb` | enemies | same skeleton as soldier, different uniform | ≤ 40k |
| jeep | `vehicles/jeep/jeep.glb` | playable | separate wheel nodes, steering-wheel node, interior | ≤ 60k |
| truck | `vehicles/truck/truck.glb` | playable | separate wheels | ≤ 80k |
| tank | `vehicles/tank/tank.glb` | playable | separate **turret** and **gun** nodes (gun pivots at the mantlet), road wheels, track meshes with their own material | ≤ 120k |
| heli | `vehicles/helicopter/helicopter.glb` | playable | separate **main rotor** and **tail rotor** nodes, pivots on the rotor hubs | ≤ 100k |
| jet | `vehicles/fighter-jet/fighter-jet.glb` | playable | separate landing-gear nodes, ailerons, elevators, rudder, flaps (each pivoting on its hinge), canopy | ≤ 100k |
| boat | `vehicles/boat/boat.glb` | playable | propeller node, hull with waterline at the bottom | ≤ 60k |
| 21 weapons (optional, loaded on demand) | `weapons/<id>/<id>.glb` (ids in `js/data.js`: ar, ar_kv, ar_m6, ar_ts, ar_bp, ar_fx, smg, smg_k, smg_p, shotgun, sg_db, sg_auto, dmr, sniper, sn_bolt, sn_aw, lmg, rk7, pistol, pi_c, pi_hc) | player (enemy guns stay procedural) | one weapon, barrel along **+Z or −Z**, grip near the origin, PBR textures; a node named `muzzle` (optional) marks the barrel end. It is scaled to the length in the manifest. Fitted attachments are mounted on top of and in front of its bounding box; skins only recolour the procedural models | ≤ 15k tris, 1K textures |
| suv, pickup, apc, motorcycle, buggy, transportHeli, transportPlane, speedboat | see manifest | **planned**: these have no gameplay yet, and adding the model alone does not make them drivable | same rules | see manifest |

Textures go in the `textures/` folder next to each `.glb`, or are embedded in it. Each
model needs base colour, normal, and roughness/metalness maps (ORM preferred). A model
with no base-colour texture is rejected: flat-coloured models are not accepted as realistic.

## Where realistic, legal models can come from

Nothing below is bundled, and I have not downloaded any of it. This build environment
could not reach any asset store. Each option must be checked per item, because licences
differ even within one store.

1. **Soldier and animations**
   - **Mixamo** (mixamo.com, free with an Adobe account): rigged characters and a large military/shooter animation set. Adobe allows royalty-free use in commercial games.
     Export each clip as FBX "without skin" on the same character, then convert it to GLB (see below).
     Its stock soldier characters are mid-quality. For a hero-quality face and gear, combine it with option 2.
   - **Paid realistic soldier packs**: Fab (fab.com, Epic), CGTrader, TurboSquid, Unity Asset Store, Sketchfab Store.
     Search for "rigged military soldier PBR". Buy only listings whose licence allows **use in a commercial game in any engine** and **modification**.
     Some Unity Asset Store and Unreal-only listings forbid other engines.
   - **Reallusion Character Creator / ActorCore**: realistic humans with game export. A separate export licence is needed for game use, so confirm it covers a web/mobile game.
   - **MetaHuman**: check the current MetaHuman licence before use. It historically required Unreal Engine, and the files are far over a mobile web budget.
2. **Vehicles**
   - **Sketchfab** (downloadable, licence **CC-BY 4.0** or **CC0**; attribution required for CC-BY), or the **Sketchfab Store** (Standard licence).
   - **Fab, CGTrader, TurboSquid** "game-ready / low-poly PBR" military vehicles. Typical cost is US$20–150 per vehicle.
   - Avoid real trademarked names and markings, for example "HMMWV/Humvee", "Black Hawk", "Abrams", "F-35" and manufacturer logos, unless you hold the rights. The game uses its own names (Patrol jeep, AH-8 Gunship, F-50 Striker).
3. **Not allowed:** models ripped from PUBG, Free Fire, Call of Duty, Battlefield, Arma, GTA or any other game. The same goes for "free download" re-uploads of those, and any listing with **NoDerivatives**, **NonCommercial** or **Editorial-only** terms.
4. **Ground, rock and building textures**: Poly Haven and ambientCG (both CC0, realistic PBR scans).

## Adding a model

1. Optimise it for mobile. This needs Node 18 or later:

   ```bash
   npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 2048 --join false --flatten false --instance false --palette false
   ```

   Keep the four `false` flags. Without them the optimiser merges the wheels, turret and rotors into one mesh and deletes the node names the game hooks onto. This was verified.
   Use **meshopt**, not Draco or KTX2. The game ships the meshopt decoder only.
   To cut triangles as well, add `--simplify --simplify-ratio 0.5`.
2. Copy it to the path in the table above.
3. List its node and bone names:

   ```bash
   node tools/validate-assets.mjs --nodes assets/vehicles/tank/tank.glb
   ```

4. Edit that slot in `assets/manifest.json`:
   - **`hooks`**: node names for wheels, turret, gun, rotor, gear, ailerons and so on. `*` wildcards work. `"auto"` guesses from common names.
   - **`bones`** and **`clips`** for the soldier.
   - **`transform`**: which way the model faces (`forward`), plus its real `length` or `height` in metres. The game rescales it.
   - **`license`**: `name`, `source`, `author`, `url`, `commercialUse: true`, `modification: true`, `attribution`. A model with no licence recorded is **rejected**. `?allowUnlicensed` overrides this for local testing only.
5. Check it:

   ```bash
   node tools/validate-assets.mjs
   ```

   This checks triangles, texture sizes and missing textures, PBR maps, proportions, the skeleton, clips, hooks and the licence.
6. Open the game, then the 3D asset report. The slot must show **OK**. Drive or fly the vehicle, or walk, crouch and reload as the soldier, and check the wheels, turret, rotors, gear and clips move.
7. Before release, start with `?strictAssets`, and add each CC-BY credit to the in-game credits.

## How each model is used by the code

- **Vehicles.** `models.js → makeVehicle(id)` calls `assets.js → instantiateVehicle(id)`.
  The model is scaled and grounded, then the hooks are turned into the same `userData` handles the old models had:
  `wheels[{pivot, spin, front}]`, `turret`, `barrel`, `muzzle`, `rotor`, `tail`, `prop`, `gear`, `steeringWheel`, `tracks`, and the control surfaces.
  Physics (`vehicles.js`) is unchanged and drives those handles.
- **Soldier.** `engine.js → makeSoldier()` calls `instantiateCharacter('soldier')`, attaches the weapon to the `rightHand` bone, and plays clips by logical name.
  Reload, swap, fire, hit, enter and exit play as upper-body or full-body one-shots.
  A clip that is missing falls back along a chain (for example sprint → run → walk). The report lists every missing clip.

## Checked with test fixtures only

The loading path was tested in a scratch copy of the game, **not shipped**, using Khronos glTF sample models (CC-BY 4.0):

- CesiumMilkTruck was loaded into the jeep slot. Its wheels spun and steered under the existing car physics.
- CesiumMan was loaded into the soldier slot: rigged, scaled to 1.8 m, holding the weapon on the hand bone, walk clip playing.
- Fox was loaded into the enemy slot. It was correctly **rejected** because its bones and licence entry did not match, and the stand-in stayed in use with the warning shown.

These are not military assets and are not part of the game.
