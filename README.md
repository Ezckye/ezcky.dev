# ezcky.dev

My personal site. Four places, each built from a photograph cut into layers by depth: two traffic signals, a subway platform, a stone building at night and a treeline.

Plain HTML, CSS and JavaScript. No framework and no build step: open `index.html` through any static server, for example

    python3 -m http.server

- `index.html` holds the pages and their styles.
- `site.js` holds the camera, the links between places and the small demos.
- The `.webp` files are the photo layers.
- `drone.json` is the drone's test frame, exported from its CAD source: positions, normals and baked shade.
- `CNAME` tells GitHub Pages to serve the site at ezcky.dev.

The typefaces (Overpass, Josefin Sans, Marcellus and National Park) are under the SIL Open Font License; see `fonts-license.txt`.
