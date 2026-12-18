# Iron Atlas 3D

An open-world military shooter prototype that runs in the browser (Three.js). It is
single-player only. Online multiplayer and battle royale are designed but not built: see
`docs/MULTIPLAYER.md` and `docs/ROADMAP.md`.

- Commander profile, nation select with perks, and a 3D hangar lobby.
- **Armory:** 6 weapons, helmet and vest armour shown on the soldier, and soldier training.
- **Garage:** supply truck, battle tank, gunship helicopter and fighter jet. They spawn at your base or the airfield, and also work as call-ins.
- **World:** your base, a town, the enemy base, an airfield with a runway and hangar, and a lake with a dock. Weather (clear, overcast or rain) and time of day (day or dusk) are rolled per battle.
- **Vehicles, each with its own physics:**
  - Jeep (×3, free) and truck.
  - Tank, plus the enemy tank, which you can capture.
  - Helicopter.
  - Fighter jet, with take-off, landing gear, stall and landing.
  - Patrol boat (free).
  - Shared systems: fuel, damage, engine sounds, lights, and chase and cockpit cameras.
- **Soldier:** jump, crouch, parachute, primary and sidearm slots, reserve ammo, recoil.
- **Enemy AI:** patrols, takes cover, flanks, and dodges vehicles.
- **Settings:** Low/Medium/Ultra graphics, resolution scale, 30/60 FPS, sensitivity and volume.
- **Shop:** diamond packs (test mode, no real charge), coin packs, a daily crate, and a rewarded-ad stand-in.
- **Missions:** 19 target nations. Each has three enemy waves, then you capture the flag.

## Controls

| | Keyboard / mouse | Touch |
|---|---|---|
| Move / look | WASD / mouse (click to lock) | left joystick / drag right side |
| Fire / aim | left click or F / right click | FIRE / AIM |
| Jump / crouch | Space / C | JUMP / CROUCH |
| Swap weapon / reload | X or wheel / R | SWAP / R |
| Enter / exit vehicle | E (in aircraft above 6 m: bail out) | DRIVE · FLY / EXIT · BAIL |
| Camera | V (chase / cockpit) | CAM |
| Car / boat | W/S throttle & brake, A/D steer, Space handbrake | joystick |
| Tank | W/S, A/D pivot, mouse turns the turret, click fires | joystick, drag, FIRE |
| Helicopter | mouse sets heading, WASD tilt, Space/C climb/descend, click gun, Q rockets | joystick, UP/DOWN, FIRE, RKT |
| Jet | mouse steers, W/S or Shift/Ctrl throttle, A/D rudder, G gear, click cannon, Q bombs | drag steers, THR+/THR−, GEAR, FIRE, BOMB |
| Call-ins | 1–4 | buttons |

**Flying the jet:** throttle up, keep it straight down the runway, and pull the view up
once the HUD says "Rotate now". Raise the gear after take-off. To land, line up with the
runway at low speed and sink gently with the gear down.

## Run locally

Serve this folder with any static web server (for example `python3 -m http.server`) and
open it in a browser. Opening `index.html` directly from disk won't load the 3D model.

## Docs

- `docs/ARCHITECTURE.md`: modules, the shared battle context, the vehicle physics models, and testing.
- `docs/ROADMAP.md`: what is done, partial and not started, and which external assets are needed.
- `docs/MULTIPLAYER.md`: the authoritative-server design for real multiplayer and battle royale (not implemented).

## Credits

- Three.js r170 (MIT): `lib/`.
- Soldier model and animations: `Soldier.glb` from the three.js examples (character from Mixamo), stored as base64 in `assets/soldier.json`.
- Grass texture: `grasslight-big.jpg` from the three.js examples.
- Vehicles, weapons, armour, buildings, the airfield and the lake are generated in code (`js/models.js`, `js/world.js`).
- All sounds are synthesized at runtime (`js/engine.js`). There are no audio files.
