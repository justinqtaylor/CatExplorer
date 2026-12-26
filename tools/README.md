# Tools for the Photo picture of Salt Cay

The files in `public/photo` are made here. The game itself never runs any of this.

## light: `public/photo/light.bin`

Sunlight and skylight, traced once through the real shapes of the island and stored for a grid of points. **Do this again whenever something still is moved, added or taken away on Salt Cay**; otherwise the old shadow stays where it was.

Needs Chrome, Python with numpy, numba and scipy, and puppeteer-core (`npm install puppeteer-core` in any folder; set `NODE_PATH` to its `node_modules`). In Git Bash, from `tools/light`, with the game running (`npx vite`):

    node export.cjs C:/some/work/folder        # writes every still triangle, about 30 s and 320 MB
    bash bake.sh C:/some/work/folder 256       # about 3 minutes
    cp C:/some/work/folder/light.bin ../../public/photo/light.bin

`URL` sets the address of the game if it is not `http://localhost:5173/`. `bake.sh folder 256 "north isle"` bakes only some parts again (south, north, town, isle, hall, salt, term), the others are taken from the work folder. A new room that can be entered gets an entry in `rooms.json`, and a place in the last line of `bake.sh`.

## surfaces: the scans of sand, walls, wood and leaves

All from Poly Haven (polyhaven.com) and ambientCG (ambientcg.com), both CC0: free for any use, no credit needed. `public/photo/ground.json` and `town.json` list which ones. `packtex.py` packs the downloaded 2K maps into one strip per kind of map, `shingle.py` makes the roof shingles, and `leafpack.py` cuts single leaves out of the leaf scans and lays them on twigs. The strips were then saved as AVIF.
