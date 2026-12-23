# ezcky.dev

My personal site. Four places, each built from a photograph cut into layers by depth: two traffic signals, a subway platform, a stone building at night and a treeline. Each has its own music.

Plain HTML, CSS and JavaScript. No framework and no build step: open `index.html` through any static server, for example

    python3 -m http.server

- `index.html` holds the pages and their styles.
- `site.js` holds the camera, the links between places and the small demos.
- The `.webp` files are the photo layers and the pictures in the demos.
- `drone.json` is the drone's test frame, exported from its CAD source: positions, normals and baked shade.
- `satellites.bin` holds the orbits behind the small Afar demo, packed from CelesTrak's public list on 23 December 2026; `site.js` describes the layout. `earth.webp` and `night.webp` are NASA GIBS imagery, as prepared for [Afar](https://github.com/Ezckye/afar).
- `music/` holds the acoustic set and `music/synth/` the synth set: one 80 second loop for each place. Within a set it is one tune in four arrangements, so one can fade into the next without losing the beat. A small switch beside the music button picks the set. Each file has half a second extra at both ends: play it from 0.5 s to 80.5 s.
- `notes.mp3` holds the twelve notes the Plein Air demo plays, and `voice.mp3` the voice in the Ebb demo.
- `CNAME` tells GitHub Pages to serve the site at ezcky.dev.

The typefaces (Overpass, Josefin Sans, Marcellus and National Park) are under the SIL Open Font License; see `fonts-license.txt`.

The synth set is made entirely in code. The instruments in the acoustic set are recordings of real ones: the Versilian Community Sample Library, the VS Chamber Orchestra Community Edition, Meatbass by Karoryfer Samples and the FreePats Spanish classical guitar, all CC0, and the electric piano jRhodes3c by Jeff Learman (https://github.com/sfzinstruments/jlearman.jRhodes3c).
