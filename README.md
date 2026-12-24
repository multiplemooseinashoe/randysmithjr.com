# randysmithjr.com

A static site with no build step.

Push to `main`. GitHub Pages serves the repo root (Settings > Pages > Deploy from branch > main / root).

- `index.html` is the home page. The career entries live only here, in the `career` list.
- `assets/site.css` holds the home page styles.
- `assets/ballpark.js` runs the home run on the ballpark map and marks the matching career entry.
- `assets/viewer.js` opens the published maps, and the ones in `places/`, at full size. The large files are in `img/full/`.
- `tools/home/panoramas.js` takes the home page’s five panorama pictures (`img/panorama-wide`, `-phone`, `-city-park`, `-museum` and `-glasgow`) from the panorama pages. Run it again after a drawing changes. `img/frostbound.webp` is a frame of the game at five times its size.
- `img/` holds the published maps, the Glasgow contours, the paper texture and the sharing images.
- `derby/` is the home run derby, a 3D game. `index.html` and `derby.css` are the page.
  - `js/game.js` runs the round, input and scorekeeping. `js/play.js` has the swing and ball flight, `js/roster.js` the players and ratings.
  - `js/park.js` builds the ballpark, `js/scene.js` the players, ball and cameras, `js/player.js` the moving figures, `js/sound.js` the sound.
  - `js/park-data.js` (outlines) and `js/player-data.js` (body and motion) are generated files.
  - `lib/` holds three.js 0.180.0 and its license.
  - `js/parks.js` lists the parks: Camden Yards plus every full-size field in `diamonds/fields.js`, which the page loads first. `/derby/?field=east-high-school` opens one directly, using the map's field names. Fence heights are assumed to be 8 feet, and fields with no fence use a 350-foot line.
  - `js/denver.js` builds a Denver field in 3D. `js/denver-data.js` is generated: buildings, streets, trees and the mountain horizon around each one.
  - A finished round is saved in the browser as `derby-round`, with where every ball would land at each field, so the Denver map can draw it.
  - Open `/derby/#test` to get a `derby` object for scripted testing.
- `games/frostbound/` is Frostbound, an 8-bit platformer. The files in its `js/` folder are compiled from the TypeScript in `tools/frostbound/src/`, so change those and run `npx -p typescript@6.0.2 tsc -p tools/frostbound`.
  - `config.ts` holds every tuning number, `level.ts` both levels (The Snowflake Trail and The Frozen Sea), `art.ts` the sprites (drawn as text) and `scenery.ts` the backgrounds. `sea.ts` draws what only the second level has: its horizon, floating ice, ship and lighthouse. `sim.ts` runs the rules, floating ice included, and knows nothing about the page.
  - `node --test tools/frostbound/test/*.test.mjs` (Node 22 or later) checks the rules, controllers and touch, that a simple bot can finish, and that all 50 snowflakes in each level can be collected in one run. Those runs are recordings in `test/route.json` and `test/route-sea.json`. After changing a level or how she moves, make new ones with `node tools/frostbound/test/find-route.mjs trail` and `sea`.
  - `cues.ts` decides which small prompt shows along the trail and when it's done with, `demos.ts` draws the animations in How to play, `details.ts` the small scenery and the palace ending, and `sound.ts` makes all the sound and music in the browser. There are no audio files.
  - `sidekick.ts` moves the animal that follows the princess. The rules for riding it and for the charged ice blast are in `sim.ts`. To add one, put its name in `KINDS`, its sprites in `art.ts`, its seat height in `SEAT` and a button in the picker in `index.html`.
  - In the browser, level 1 scores are saved under `frostbound:v1:highScores` (Classic) and `frostbound:v1:adventureScores`, level 2 scores under `frostbound:v1:seaScores` and `frostbound:v1:seaAdventureScores`, whether level 2 is open under `frostbound:v1:secondLevel`, sound choices under `frostbound:v1:sound`, the crown under `frostbound:v1:crown`, the sidekick under `frostbound:v1:sidekick`, and custom controller buttons under `frostbound:v1:padMaps`.
  - Open `/games/frostbound/#test` to get a `frostbound` object for scripted testing.
- `snap-words/` is Snap Words, reading practice with flash cards.
  - `rules.js` holds the session rules (dealing, scoring, undo, clock, results) and knows nothing about the page. `node --test tools/snap-words/rules.test.mjs` checks them.
  - `app.js` draws the screens and `store.js` saves to the browser. Bags, finished sessions, the session in progress, the last rounds and reads picked and a half-edited bag are under `snap-words:v1:`. Nothing leaves the device.
  - iPhone browsers have no full screen for web pages, so `app.webmanifest` lets the page open from the Home Screen without browser bars. Everywhere else a button does it. The `icon-*.png` files are `icon.svg` on a square ground.
- `diamonds/` is the Baseball in Denver map. `fields.js` holds the diamonds and `parks.js` the 30 big-league parks to compare with. To mark a field as played on, add its `id` from `fields.js` to the `PLAYED` list at the top of `map.js`. `base.js` and `near.js` hold the map itself, and `photo/` the 2022 aerial photos. Keep the credits in its footer. The home page shows it with `img/diamonds.webp`, or `img/diamonds-small.webp` on phones.
- `places/` is Everywhere I've Lived: nine SVG maps in `places/maps/`, each 2 km square, 1000 units wide, north up. Entries 05 and 07 share `glover-park.svg`. Frames are centered on public place labels. Never add dates, addresses or the current neighborhood. The home page shows three unlabeled crops, `img/places-*.svg`.
- `panorama/` is Front Range from City Park. `panorama.js` draws the labels, compass and cross-sections over the terrain drawing.
  - `museum/` has the same title and is drawn from the west side of the Denver Museum of Nature & Science. It uses the same script, styles and data folder, and adds the trees and buildings in front of the range.
  - `glasgow/` is Glasgow from Gilmorehill, a full circle. It uses the same script with its own settings (`<script id="scene">` in each page) and its own sentences in `glasgow/words.js`. The drawing is in 30 degree pieces in `data/glasgow-tower/`, with one file per sightline in `lines/`. `data/glasgow-sources.json` has the datasets, dates and checks.
  - `data/` has one `.json` (skyline, summits, sightlines, outlines of hidden ranges) and one `.svg` (the drawing) per viewpoint. `prints/` has low-resolution watermarked previews only, as PDFs and framed mockups. The ground-level museum print is on hold, so that view links to the terrace print (`prints` in the page's scene settings). The prints are for sale: never commit the clean files or the script that makes them. `index.html`, `data/` and `prints/` are generated, so change `tools/panorama/` instead.
  - `data/sources.json` lists the datasets, dates and settings. The numbers in it are typed by hand; update it after a rebuild.
- `tools/panorama/` makes the panorama. It needs Python with numpy, numba, pyproj, rasterio, shapely and pillow. The terrain is about 4 GB and stays out of the repo.
  1. `mkdir data && python3 fetch_dem.py` saves the USGS terrain in `./data`, and `python3 fetch_near.py data` adds the 1 meter lidar around the diamond. Get the Colorado names file from the link in `sources.json`.
  2. `python3 test_model.py` checks the sightlines against made-up terrain with known answers.
  3. `python3 surface.py DEM_FOLDER` saves the laser points for the museum views, `python3 buildings.py DEM_FOLDER` gets the building outlines, and `surface.py` again draws both (these also need laspy, lazrs and pyarrow).
  4. `python3 build.py DEM_FOLDER NAMES_FILE` writes `panorama/data/`, then `python3 make_page.py` writes both pages.
  - `viewpoints.json` sets where each view stands: `back` is how far behind home plate. `labels.json` lists the peaks that get a permanent label. `trim` leaves trees closer than that many meters out of the drawing without changing what counts as hidden, and `see` draws them see-through. `heights.json` has the summit heights to show in place of the terrain model's, and `elevation-register.json` (also in `panorama/data/`) says where each one comes from.
  - The trees and buildings in `panorama/data/museum-terrace.json` (`front`) are drawn by a private script. After `build.py`, put them back from the committed file, or the older trees return. `opens` in `make_page.py` gives the bearings the museum's own walls leave open, and `shop` is where a store link goes once there is one.
- Panorama scales: with “True proportions” off, `panorama.js` draws land four times taller than life (`LAND`) and the city and trees 1.5 times (`CITY`), like print No. 1. The two scales meet at `hinge`: the foot of the drawing in Denver, half a degree below level in Glasgow, where the hills end and the city begins. Glasgow opens at true proportions and has its own pictures for the stretched view (`tall-city`, `tall-land`, from `tiles.py`). The museum's ground level keeps one scale (`even`), because there the trees in the way are the point. None of this touches angles or visibility. The terrace's drawing comes from the private prints repo.
- `tools/panorama/glasgow/` makes the Glasgow data and page. `glasgow.py` holds the eye position and the sightline math. Run in this order: `region`, `cop`, `os50`, `city`, `mid`, `wires`, `names`, `infra`, `ids`, `vis`, `solids`, `land`, `marks`, `draw`, `city_draw`, `targets`, `scene`, `tiles`, then `page.py` and `pictures.py`. `tiles.py` turns the SVG pieces into WebP pictures at four sizes, which the page shows because the SVGs are too heavy to redraw while turning; run it again whenever a piece changes. The SVGs still draw the "Closer" picture and the print. Intermediate files are several GB and land in the folder you run from. `second.py` compares the skyline with the radar survey. `wires.py` takes overhead power lines out of the laser surface, because each cable otherwise hides what is behind it like a wall. To change wording or label lists, only `page.py` is needed.
- `404.html` is shown for any missing page.
- `CNAME` holds the custom domain. Keep it.

The ballpark map is in feet, north up, with the origin at 39.2839, -76.6217. Streets and buildings come from OpenStreetMap by way of Overture Maps, and the Glasgow contours from Mapzen Terrain Tiles. Keep both credits in the footer. The field, building and warehouse outlines are real; the seating, dugouts and roof details are illustrative.

The derby's outlines come from the same OpenStreetMap and Overture data. Its movement comes from the CMU Graphics Lab Motion Capture Database, its figures from MakeHuman (CC0). Keep the credits in the derby footer. No team logos or player photos.
