# randysmithjr.com

A static site with no build step.

Push to `main`. GitHub Pages serves the repo root (Settings > Pages > Deploy from branch > main / root).

- `index.html` is the home page. The career entries live only here, in the `career` list.
- `assets/site.css` holds the home page styles.
- `assets/ballpark.js` runs the home run on the ballpark map and marks the matching career entry.
- `assets/viewer.js` opens the published maps at full size. The large files are in `img/full/`.
- `img/` holds the published maps, the Glasgow contours, the paper texture and the sharing images.
- `derby/index.html` is the home run derby game, one self-contained page. Player stats are in the `HIT` and `PIT` lists.
- `404.html` is shown for any missing page.
- `CNAME` holds the custom domain. Keep it.

The ballpark map is in feet, north up, with the origin at 39.2839, -76.6217. Streets and buildings come from OpenStreetMap by way of Overture Maps, and the Glasgow contours from Mapzen Terrain Tiles. Keep both credits in the footer. The field, building and warehouse outlines are real; the seating, dugouts and roof details are illustrative.
