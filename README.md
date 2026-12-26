# randysmithjr.com

A static site with no build step.

Push to `main`. GitHub Pages serves the repo root (Settings > Pages > Deploy from branch > main / root).

- `index.html` is the home page. The career entries live only here, in the `career` list.
- `assets/site.css` holds the home page styles.
- `assets/ballpark.js` runs the home run on the ballpark map and marks the matching career entry.
- `assets/viewer.js` opens the published maps, and the ones in `places/`, at full size. The large files are in `img/full/`.
- `tools/home/panoramas.js` takes the home page’s six panorama pictures (`img/panorama-wide`, `-phone`, `-museum`, `-breckenridge`, `-acadia` and `-glasgow`) from the panorama pages at kelvinandplatte.com. Run it again after a drawing changes. `img/frostbound.webp` is a frame of the game at five times its size.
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
- `games/frostbound/` is A Snowflake Trail, an 8-bit platformer. It used to be called Frostbound, and the folder, the web address and the saved scores keep that name so links and scores still work. The files in its `js/` folder are compiled from the TypeScript in `tools/frostbound/src/`, so change those and run `npx -p typescript@6.0.2 tsc -p tools/frostbound`.
  - `config.ts` holds every tuning number, `level.ts` the five levels (The Snowflake Trail, The Frozen Sea, The Windy Peak, The Bell Tower and The Meltwater Mill), `art.ts` the sprites (drawn as text) and `scenery.ts` the backgrounds. `sea.ts` draws what only the second level has: its horizon, floating ice, ship and lighthouse. `peak.ts` does the same for the third: its clouds, wind, bridges and observatory, `tower.ts` for the fourth: its bells, houses and the bell keeper, and `mill.ts` for the fifth: its waterfalls, wheels and the mill. `sim.ts` runs the rules, floating ice, wind, bells and waterfalls included, and knows nothing about the page.
  - `node --test tools/frostbound/test/*.test.mjs` (Node 22 or later) checks the rules, controllers and touch, that a simple bot can finish, and that all 50 snowflakes in each level can be collected in one run. Those runs are recordings in `test/route.json`, `test/route-sea.json`, `test/route-peak.json`, `test/route-tower.json` and `test/route-mill.json`. After changing a level or how she moves, make new ones with `node tools/frostbound/test/find-route.mjs trail`, `sea`, `peak`, `tower` and `mill`.
  - `cues.ts` decides which small prompt shows along the trail and when it's done with, `demos.ts` draws the animations in How to play, `details.ts` the small scenery and the palace ending, and `sound.ts` makes all the sound and music in the browser. There are no audio files.
  - `sidekick.ts` moves the animal that follows the princess. The rules for riding it and for the charged ice blast are in `sim.ts`. To add one, put its name in `KINDS`, its sprites in `art.ts`, its seat height in `SEAT` and a button in the picker in `index.html`. The kangaroo carries her in its pouch, so `view.ts` draws the two of them together instead.
  - In the browser, level 1 scores are saved under `frostbound:v1:highScores` (Classic) and `frostbound:v1:adventureScores`, level 2 scores under `frostbound:v1:seaScores` and `frostbound:v1:seaAdventureScores`, level 3 scores under `frostbound:v1:peakScores` and `frostbound:v1:peakAdventureScores`, level 4 scores under `frostbound:v1:towerScores` and `frostbound:v1:towerAdventureScores`, level 5 scores under `frostbound:v1:millScores` and `frostbound:v1:millAdventureScores`, whether levels 2 to 5 are open under `frostbound:v1:secondLevel`, `frostbound:v1:thirdLevel`, `frostbound:v1:fourthLevel` and `frostbound:v1:fifthLevel`, sound choices under `frostbound:v1:sound`, the crown under `frostbound:v1:crown`, the sidekick under `frostbound:v1:sidekick`, and custom controller buttons under `frostbound:v1:padMaps`.
  - The full screen button and F use the browser's own full screen. iPhones don't have that for web pages, so there the button explains Add to Home Screen, and `app.webmanifest` opens the page without browser bars.
  - Open `/games/frostbound/#test` to get a `frostbound` object for scripted testing.
- `snap-words/` is Snap Words, reading practice with flash cards.
  - `rules.js` holds the session rules (dealing, scoring, undo, clock, results) and knows nothing about the page. `node --test tools/snap-words/rules.test.mjs` checks them.
  - `app.js` draws the screens and `store.js` saves to the browser. Bags, finished sessions, the session in progress, the last rounds and reads picked and a half-edited bag are under `snap-words:v1:`. Nothing leaves the device.
  - iPhone browsers have no full screen for web pages, so `app.webmanifest` lets the page open from the Home Screen without browser bars. Everywhere else a button does it. The `icon-*.png` files are `icon.svg` on a square ground.
- `diamonds/` is the Baseball in Denver map. `fields.js` holds the diamonds and `parks.js` the 30 big-league parks to compare with. To mark a field as played on, add its `id` from `fields.js` to the `PLAYED` list at the top of `map.js`. `base.js` and `near.js` hold the map itself, and `photo/` the 2022 aerial photos. Keep the credits in its footer. The home page shows it with `img/diamonds.webp`, or `img/diamonds-small.webp` on phones.
- `places/` is Everywhere I've Lived: nine SVG maps in `places/maps/`, each 2 km square, 1000 units wide, north up. Entries 05 and 07 share `glover-park.svg`. Frames are centered on public place labels. Never add dates, addresses or the current neighborhood. The home page shows three unlabeled crops, `img/places-*.svg`.
- `panorama/` only forwards. The panoramas, their data and the tools that make them moved to kelvinandplatte.com (the `kelvin-platte-press` repo) in December 2026, and each old address goes to the same one there, with its settings. `404.html` forwards the rest of the old files. The first page, from the City Park ballfield, is retired, so its address goes to the view from the museum terrace.
- `404.html` is shown for any missing page.
- `CNAME` holds the custom domain. Keep it.

The ballpark map is in feet, north up, with the origin at 39.2839, -76.6217. Streets and buildings come from OpenStreetMap by way of Overture Maps, and the Glasgow contours from Mapzen Terrain Tiles. Keep both credits in the footer. The field, building and warehouse outlines are real; the seating, dugouts and roof details are illustrative.

The derby's outlines come from the same OpenStreetMap and Overture data. Its movement comes from the CMU Graphics Lab Motion Capture Database, its figures from MakeHuman (CC0). Keep the credits in the derby footer. No team logos or player photos.
