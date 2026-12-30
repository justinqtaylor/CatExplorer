# The small world

These scripts make everything in `src/levels/planet/data`. The game never runs them. Run them again only if a stone, a plant or a surface changes.

You need Python 3.11 with Blender as a module (`pip install bpy==4.5.18 numpy==1.26.4 scipy pillow`, for `walker.py` also `numba opencv-python-headless`). `surfaces.py` does without Blender. AVIF pictures need Pillow 11.3 or newer.

| Script | Makes | From |
| --- | --- | --- |
| `surfaces.py <scans> <data>` | `soil*.avif`, `soil.json` | 12 surfaces from Poly Haven and ambientCG (CC0) |
| `rocks.py <scans> <data>` | `planet_rocks.bin`, `rock*.avif` | 18 loose rocks out of 12 models from Poly Haven (CC0) |
| `shapes.py <data>` | `planet_shapes.bin` | nothing: arch, columns, balanced stone, needle, slates, the flat stones to lie on and so on are made in code |
| `plants.py <data>` | `planet_plants.bin` | nothing: all plants are made in code |
| `small.py <data> [name ...]` | `planet_small.bin` | nothing: the smaller animals are made in code |
| `later.py <data>` | `planet_later.bin` | nothing: the ones on three legs and the one in the flower, made the same way. About ten seconds |
| `walker.py <out> <work>` | `walker.bin`, `walker_n.avif`, `walker_c.avif` | nothing: the large animal is made in code, with the clay, the hair and the oven of `tools/animals`. It takes about two and a half minutes. Copy the three files from `<out>` into `<data>`; `<work>` is a folder for what lies in between |

`<data>` is `src/levels/planet/data`. `<scans>` is a folder outside the project with `tex/<name>/d.jpg, n.jpg, h.jpg` (Poly Haven textures), `acg/<name>/` (ambientCG, 2K JPG, as unpacked) and `mod/<name>/` (Poly Haven models as glTF with their `textures`). All names are in `data/LICENSE.txt`.

`pack.py` (fewer triangles, how much sky every corner sees, the file format) and `noise.py` are shared by the others. The other half of the file format is `src/levels/planet/shapes.js`.

Where things stand is not decided here but in `src/levels/planet/furnish.js`, and how much grows where in `cover.js`. The colors of the animals and what grows on their backs are in `coat.js`, how they walk in `walker.js`, and what they do all day in `mount.js`. Each quest has a file of its own: `warm.js` is the last warm stone. Its stones are put down last of all, because the places of everything else come out of one row of random numbers.

The test server only finds a new file in `data` after `src/levels/planet/skin.js` has been saved again.
