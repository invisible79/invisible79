# Iron Atlas 3D — code architecture

Plain ES modules, no build step. Three.js r170 is vendored in `lib/` and mapped with an
import map in `index.html`, so the game runs from any static web server and inside an
Android WebView.

```
index.html          screens, HUD, touch controls, modals (all CSS inline)
js/
  main.js           GameManager: boot, screens, lobby menus, economy, battle start/end, main loop, frame cap
  settings.js       GraphicsSettings + control/audio settings (presets, saved per device)
  assets.js         AssetManager: loads assets/manifest.json models, validates (tris, PBR maps, skeleton, clips, licence), maps node names to gameplay hooks, asset report
  commanders.js     the 15 commanders: data, stand-in re-texturing, headgear, ghillie shell
  engine.js         renderer, asset loading, soldier (licensed model or labelled stand-in), logical clips + one-shots (animations, gear, crouch pose), synthesized audio + engine sound
  store.js          player profile, currencies, upgrades, loadout, weaponBuild() (weapon + level + attachments + skin → final stats), derived combat stats (localStorage)
  data.js           countries, weapon categories + weapons, attachments + compatibility, skins, equipment items, armour, vehicles, shop packs
  models.js         makeVehicle(): licensed model if present, else labelled procedural stand-in; procedural guns, armour, buildings, props: guns, armour, vehicles, buildings, props
  lobby.js          3D hangar scene for the menus (soldier + vehicle turntable)
  battle.js         battle orchestrator: builds the shared context G, mission rules, HUD
  world.js          map: sky/weather/time of day, terrain, bases, airfield, lake, instanced vegetation
  fx.js             pooled effects: tracers, puffs, explosions, muzzle flash, damage numbers, feed
  input.js          keyboard, mouse (pointer lock + drag fallback), touch joystick and buttons
  player.js         soldier on foot: move, jump, crouch, parachute, weapon slots, recoil, shooting
  vehicles.js       VehicleManager: spawn, enter/exit, per-type physics, fuel, damage, weapons, sound
  enemies.js        enemy soldiers: waves, patrol, cover, flanking, suppression, vehicle dodging
  support.js        call-ins (1–4): supply truck, AI tank, gunship, air strike
  equipment.js      grenades (frag, smoke, flash, molotov) with bounce physics, medical items and boosts, equipment HUD
  camera.js         third-person, vehicle chase and cockpit cameras
assets/             manifest.json + characters/ and vehicles/ slots (see assets/README.md), stand-in soldier, grass texture
tools/              validate-assets.mjs (command-line model checker)
docs/               this file, ROADMAP.md, MULTIPLAYER.md
```

## The shared battle context `G`

`createBattle()` builds one object, `G`, and passes it to every module. Modules talk to
each other only through it:

| Field | Owner | What it is |
|---|---|---|
| `scene`, `camera` | battle | Three.js scene and camera |
| `boxes`, `solid` | world | axis-aligned colliders (all / taller than 0.6 m) |
| `pl`, `me` | battle / player | player state and the soldier rig |
| `ride` | vehicles | the vehicle the player is in, or `null` |
| `input` | input | held keys, joystick, fire/aim flags |
| `fx` | fx | effect pools and HUD feed/banner |
| `enemies`, `vehicles`, `player`, `support`, `equip` | each module | module APIs (`equip.smokeBlocks(a, b)` is checked by enemy sight lines; `enemies.alertNear(p, r)` is called by gunfire) |
| `explode`, `aimPoint`, `blocked`, `hurtPlayer`, `projectile`, `bomb`, `look` | battle | shared combat helpers |

## Vehicle physics (vehicles.js)

Every vehicle has a `kind` that selects its physics model:

| Kind | Vehicles | Model |
|---|---|---|
| `car` | jeep, truck | Bicycle steering (yaw rate = v / wheelbase × tan(steer)), steering that narrows with speed, a tyre-grip limit on lateral g, brakes versus reverse, handbrake slides, and suspension pitch/roll from acceleration. |
| `tank` | your tank, the captured enemy tank | Pivot steering (turns on the spot), counter-rotating track wheels, and a turret with a limited traverse rate that only fires when on target. |
| `heli` | gunship | Rotor spool-up, a collective for climb and sink, attitude-based flight (tilting the disc produces horizontal thrust), hard-landing damage, and bail-out with a parachute. |
| `jet` | F-50 Striker | Throttle, thrust against v² drag, and lift proportional to v² with a stall. Gravity acts along the flight path. It has a take-off roll with rotation speed, banked turns, a landing gear toggle, touchdown checks (sink rate, pitch, roll, gear), crash detection (ground, buildings, hills) and a soft boundary. |
| `boat` | patrol boat | The rudder needs water flow, the hull slides through turns, it bobs and planes, it is confined to the lake, and it leaves a wake. |

Shared mechanics: fuel (drains with load and refuels at fuel points), damage with smoke
below 35 %, destruction, emissive head and brake lights, engine sound with pitch that
follows load, chase and cockpit cameras (V), and a HUD panel (speed, altitude, throttle,
gear, rotor, turret, fuel).

## Performance

- Trees and rocks are `InstancedMesh`: three draw calls for all vegetation.
- Tracers, puffs, explosions and the muzzle flash are pre-allocated pools. Nothing is allocated per shot.
- The shadow camera follows the player, so a small map gives crisp shadows. The shadow map size and on/off follow the preset.
- Presets (Low/Medium/Ultra) control pixel ratio, shadows, tree and rock counts, rain and fog distance. Resolution scale and a 30/60 FPS cap are separate settings.
- Not done yet: LOD meshes, spatial partitioning for colliders, and texture compression (see ROADMAP).

## Testing

Automated checks run in headless Chromium (Playwright) by calling
`window.__ia.battle.update(0.05)` in a loop, so physics can be tested quickly without a
GPU. The checks cover:

- the victory flow (waves, then the flag, then rewards)
- defeat and revive
- each vehicle's drive, fly and sail behaviour, take-off and landing
- the on-foot controls
- mobile touch buttons

Debug hooks: `window.__ia.battle.debug` (`G`, `pl`, `rides`, `ride`, `useVehicle`, `keys`, `input`, `killAll`, `phase`, `weather`).
