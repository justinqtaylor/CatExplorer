# The small world

These scripts make everything in `src/levels/planet/data`. The game never runs them. Run them again only if a stone, a plant or a surface changes.

You need Python 3.11 with Blender as a module (`pip install bpy==4.5.18 numpy==1.26.4 scipy pillow`). `surfaces.py` does without Blender. AVIF pictures need Pillow 11.3 or newer.

| Script | Makes | From |
| --- | --- | --- |
| `surfaces.py <scans> <data>` | `soil*.avif`, `soil.json` | 12 surfaces from Poly Haven and ambientCG (CC0) |
| `rocks.py <scans> <data>` | `planet_rocks.bin`, `rock*.avif` | 18 loose rocks out of 12 models from Poly Haven (CC0) |
| `shapes.py <data>` | `planet_shapes.bin` | nothing: arch, columns, balanced stone, needle, slates and so on are made in code |
| `plants.py <data>` | `planet_plants.bin` | nothing: all plants are made in code |

`<data>` is `src/levels/planet/data`. `<scans>` is a folder outside the project with `tex/<name>/d.jpg, n.jpg, h.jpg` (Poly Haven textures), `acg/<name>/` (ambientCG, 2K JPG, as unpacked) and `mod/<name>/` (Poly Haven models as glTF with their `textures`). All names are in `data/LICENSE.txt`.

`pack.py` (fewer triangles, how much sky every corner sees, the file format) and `noise.py` are shared by the others. The other half of the file format is `src/levels/planet/shapes.js`.

Where things stand is not decided here but in `src/levels/planet/furnish.js`, and how much grows where in `cover.js`.

The test server only finds a new file in `data` after `src/levels/planet/skin.js` has been saved again.
