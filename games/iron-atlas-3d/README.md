# Iron Atlas 3D

Third-person military shooter prototype that runs in the browser (Three.js).

- Commander profile, nation select with perks, 3D hangar lobby
- Armory: 6 weapons, helmet/vest armour shown on the soldier, soldier training
- Garage: supply truck, battle tank, gunship helicopter and fighter jet, all usable as call-ins in battle
- Drivable vehicles: owned truck, tank and helicopter wait at your base; press E (or tap DRIVE) to drive the truck, command the tank (aim turret, fire cannon) or fly the gunship (gun + rockets)
- Shop: diamond packs (test mode), coin packs, daily crate, rewarded-ad stand-in
- Missions: 19 target nations, three enemy waves, then capture the flag

Run locally: serve this folder with any static web server (for example `python3 -m http.server`) and open it in a browser. Opening `index.html` directly from disk will not load the 3D model.

## Credits
- Three.js r170 (MIT) — `lib/`
- Soldier model and animations: `Soldier.glb` from the three.js examples (character from Mixamo), stored as base64 in `assets/soldier.json`
- Grass texture: `grasslight-big.jpg` from the three.js examples
- Vehicles, weapons, armour and buildings are generated in code (`js/models.js`)
