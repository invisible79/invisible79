# Games

1. storm-wing/      Air combat arcade shooter (open index.html directly)
2. iron-atlas/      World map war strategy (needs a local web server)
3. iron-atlas-3d/   3D third-person shooter with lobby, armory, garage, shop and drivable vehicles (needs a local web server)

## How to run
Games 2 and 3 load files, so browsers block them when opened straight from disk.
In the folder of the game, run:

    python3 -m http.server 8000

then open http://localhost:8000 in your browser.
(No Python? Use any static server, e.g. `npx serve`.)
