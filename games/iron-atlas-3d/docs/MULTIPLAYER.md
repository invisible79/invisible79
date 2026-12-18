# Real multiplayer: design (not implemented)

**Status: not implemented.** This build is single-player. It makes no network
connections and doesn't pretend to have online players. This document is the plan for
adding real multiplayer and a battle royale mode.

## Why a server is required

For a shooter, clients can't be trusted with hits, damage, positions or loot. Otherwise
anyone can edit the JavaScript and give themselves infinite health. An **authoritative
server** runs the simulation. Clients send only their inputs and render what the server
says happened.

## Proposed stack

| Piece | Option | Why |
|---|---|---|
| Game server | Colyseus (Node.js) or Nakama (Go) | Rooms, matchmaking, state sync, WebSocket transport; both are open source |
| Physics on the server | Port `vehicles.js` / `player.js` movement code to run headless (it's plain math on `THREE.Vector3`) | The same code on both sides gives prediction that matches |
| Accounts | Firebase Auth (Google sign-in fits Android) | Ties progress and purchases to a user |
| Persistent data | Firestore or Postgres | Profiles, inventories, purchase receipts |
| Payments | Google Play Billing + server-side receipt verification | Required for Play Store sales |
| Hosting | One region per player area (e.g. a small VM or container per 4–8 rooms) | Latency under about 80 ms is needed for shooting to feel fair |

## Netcode outline

1. **Tick rate:** the server simulates at 30 Hz and sends snapshots at 20 Hz.
2. **Client input:** about 30 inputs a second, each `{seq, move, look, buttons}`.
3. **Client-side prediction:** the local player and vehicle run immediately. When a snapshot arrives, the client rewinds to the server state and replays its unacknowledged inputs.
4. **Interpolation:** other players render about 100 ms in the past, interpolated between snapshots.
5. **Lag compensation:** for hitscan weapons, the server rewinds the other players' hitboxes to the shooter's view time before testing the ray.
6. **Interest management:** each client only receives entities within its visibility radius. This matters on a large battle royale map.
7. **Bandwidth:** quantize positions to cm and angles to 16 bits, and send delta-compressed snapshots.

## Battle royale mode on top of this

- **Lobby → matchmaking:** a queue per mode (solo, duo, squad) and region. A match starts at N players or after a timeout. Bots may fill gaps, but they must be labelled as bots.
- **Drop:** a transport plane crosses the map on a random line, and players jump and parachute down. Parachute physics already exists in `player.js`.
- **Loot:** server-spawned crates in buildings. Inventory is server-authoritative.
- **Zone:** the server shrinks a circle in phases and applies damage outside it. Clients only render it.
- **End:** the last player or team standing wins, and the server writes results to the database.

## Rough effort

| Milestone | Estimate (one experienced developer) |
|---|---|
| Server room with 2–8 players walking and shooting, prediction + interpolation | 3–5 weeks |
| Vehicles in multiplayer (seats, ownership, physics on the server) | 2–4 weeks |
| Accounts, cloud saves, receipts | 2 weeks |
| Battle royale loop (drop, loot, zone, end screen) for ~30–50 players | 4–8 weeks |
| Load testing, anti-cheat basics, deployment | 2–3 weeks |

None of this is started. The single-player game is structured so the movement and physics
modules can be reused on the server.
