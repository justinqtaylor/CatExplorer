# Tools

The files in `public/photo` are made here. The game itself never runs any of this.

## check: does everything still work?

Plays every level for a moment with real keys, in several looks: starts it, walks, looks round, opens every page of the menu, closes it, and opens the page again. It takes a few minutes, names what is wrong, and leaves pictures to look at. **Run it after every merge, and once more on the finished page before a push.** It needs Chrome and puppeteer-core, see below. From `tools/check`, with the game running:

    node check.cjs C:/some/work/folder http://localhost:5173/                 # everything
    node check.cjs C:/some/work/folder http://localhost:5173/ beach:photo     # one level in one look

## light: `public/photo/light.bin`

Sunlight and skylight, traced once through the real shapes of the island and stored for a grid of points. **Do this again whenever something still is moved, added or taken away on Salt Cay**; otherwise the old shadow stays where it was.

Needs Chrome, Python with numpy, numba and scipy, and puppeteer-core (`npm install puppeteer-core` in any folder; set `NODE_PATH` to its `node_modules`). In Git Bash, from `tools/light`, with the game running (`npx vite`):

    bash bake.sh C:/some/work/folder 256       # about 10 minutes, up to 1.5 GB for a while
    cp C:/some/work/folder/light.bin ../../public/photo/light.bin

Don't change the game while it runs, because the page would load again in the middle. `URL` sets the address of the game if it is not `http://localhost:5173/`.

The island is too big for one go, so `bake.sh` takes it in pieces: for each it opens the game, walks there, writes every still triangle round that place (`export.cjs`), traces the light (`bake.py`) and in the end packs everything into one file (`pack.py`). `bake.sh folder 256 "white hide"` does only some pieces again; the others are taken from the work folder. The list of pieces is at the top of `bake.sh`: fine boxes round the buildings one can walk up to, coarse ones over the villages. Where there is none, the light of the open country is used. A new room that can be entered gets an entry in `rooms.json`, its name behind the box of its piece, and a place in the last line. How many boxes the shader looks at in one place is `BOXES` in `src/photo/light.js`.

## map: `src/levels/beach/truth.js`

Coast, ponds, walls, roads, tracks, runway and houses at their true places, traced once from OpenStreetMap (Open Database License; "Map data: OpenStreetMap contributors" has to stay on the big map in the game). `make.py` turns a download of the map into the lists in `truth.js`.

## surfaces: the scans of sand, walls, wood and leaves

All from Poly Haven (polyhaven.com) and ambientCG (ambientcg.com), both CC0: free for any use, no credit needed. `public/photo/ground.json` and `town.json` list which ones. `packtex.py` packs the downloaded 2K maps into one strip per kind of map, `shingle.py` makes the roof shingles, and `leafpack.py` cuts single leaves out of the leaf scans and lays them on twigs. The strips were then saved as AVIF.

## people: `public/photo/people`

Mr. Lightbourne, the two on the sea wall, the people in the golf carts, the pilot, the driver of the fire truck, the hat maker, the man with the boxes at the airport, the man of the dive shop and the four people at Willy's Place, as models with skin, faces, hands and clothes. They stand in for the figures of `src/entities/islander.js` in Photo and in High; `src/photo/folk.js` fetches them, `src/photo/people.js` moves them.

Made from avatars of the Microsoft Rocketbox Avatar Library (https://github.com/microsoft/Microsoft-Rocketbox, MIT license, Copyright (c) 2020 Microsoft). **`public/photo/people/LICENSE.txt` has to stay next to the models.** From its folder `Assets/Avatars` these are used:

- Mr. Lightbourne: Male_Adult_11 (body), Construction_Male_03 (head), pictures and relief also from Male_Adult_03, 12, 14 and Business_Male_07
- the two on the wall: Female_Party_01, Sports_Female_01 (bodies), Female_Adult_01, Female_Adult_02 (heads)
- the men in the carts: Male_Adult_01 (body), Male_Adult_05, Male_Adult_12, Military_Male_06 (heads); hands from Male_Adult_12
- the women in the carts: Female_Adult_01 and Female_Adult_02 (body), Female_Adult_02, Business_Female_01 (heads)
- the pilot: Pilot_Male_03; the driver of the fire truck: Male_Adult_11 (body), Military_Male_01 (head)
- the hat maker: Female_Adult_01 and Female_Adult_02 (body), Medical_Female_01 (head)
- the man with the boxes: Male_Adult_01 (body), Fire_Male_06 (head)
- the man of the dive shop: Male_Adult_01 (body), Male_Adult_17 (head)
- the men at Willy's Place: Male_Adult_01 (body), Male_Adult_18 (behind the counter), Construction_Male_08 (at the counter), Security_Male_01 (in the straw hat; heads)
- the woman at Willy's Place: Female_Adult_01 and Female_Adult_02 (body), Pilot_Female_02 (head)
- the woman in the little store: Female_Adult_01 and Female_Adult_02 (body), Business_Female_01 (head)

Needs Python 3.11 with `bpy` 4.5 (Blender as a module), numpy, scipy, numba, opencv-python and Pillow. In any work folder, with `P` for the path of `tools/people`:

1. Put `Export/*_facial.fbx` and `Textures/*.tga` of each avatar together into `dl/rb/<avatar>/`.
2. `python -I $P/extract.py -- dl/rb/Male_Adult_11/Male_Adult_11_facial.fbx ...` turns them into plain arrays in `work/npz`.
3. `OUT=<game>/public/photo/people python -I $P/build.py elder sitterA sitterB cart0 cart1 cart1b cart2 cart3 pilot fire weaver shopper keeper diver tender barman barlady lapman` shapes, dresses, seats and paints them and writes models and pictures, up to a minute each. `-g` at the end leaves the pictures as they are.

`figure.py` holds the figure and writes the files, `build.py` shapes, seats and shades, `elder.py` paints Mr. Lightbourne, `sitters.py` the two on the wall, `crew.py` everybody who drives or rides along, the hat maker, the man with the boxes, the man of the dive shop and the people at Willy's Place, `hair.py` lays hair, `skin.py` has the brushes. A `.bin` is a GLB packed with gzip, with a near and a far model in it.

## things: `public/photo/things`

Scanned and modeled things that stand in for those made by the code in Photo: golf carts, conch shells, driftwood, cacti, the generator in the cellar, tires, drums, crates, coolers, baskets, the cannon, the bell buoy, coconuts, outboard motors, rope. `src/photo/things.js` fetches them after the level has begun; until then, and in the other settings, the code's own shapes are there, and they always keep their walls and what one can do with them. So a new thing has to be as large as the old one and stand in the same place.

**`public/photo/things/LICENSE.txt` has to stay next to the models.** It says where each comes from.

Needs Python 3.11 with `bpy` 4.5 (Blender as a module), numpy, scipy and Pillow with AVIF.

1. Poly Haven models as glTF with 1K or 2K pictures into `dl/ph/<name>/<name>.gltf`, Sketchfab models as GLB into `dl/ob/<first 8 letters of the id>/m.glb`. The names are at the top of each function in `make.py`.
2. `python -I -B tools/things/make.py dl` makes all of them, `make.py dl conch tyre` only these.

`pack.py` loads, turns, shrinks, bakes and writes. A `.bin` holds one mesh for each distance (or for each piece that moves by itself): short numbers as steps from the vertex before, gzipped. `_c.avif` is the color, `_n.avif` the relief in red and green and the roughness in blue. In the game: `put` for things that stand still, `pieces` for things with parts that move, `strew` for many lying about, `grow` for plants, `wear` for one mesh the game moves by itself, `scanned` (`src/photo/state.js`) for part of a building.

## air: `public/photo/air`

The island as it is drawn from the plane: a picture of the ground (`ground.avif`), pictures of the bushes and trees from all sides (`crowns.avif`), the bottom of the sea (`sea.avif`), and the heights and the places of all plants (`air.bin`). Everything in it is taken out of the game itself, nothing is downloaded. `src/levels/beach/air/` draws it, on every quality, as soon as the plane is high enough.

It has to be made again when the ground, the paths, the plants or the runway change. Needs the game on a local server, puppeteer and Python with numpy, scipy and Pillow with AVIF. Everything goes to a work folder outside the project.

1. `node maps.mjs <work>` writes heights, kinds of ground, depth of the sea and the places of the plants.
2. `node crowns.cjs <work>` takes the pictures of the plants, 8 sides and 3 heights each.
3. `node ground.cjs <work>` takes the ground straight from above, square by square; about half an hour. It goes on where it stopped.
4. `python pack.py <work> ../../public/photo/air` packs all of it, `pack.py <work> <folder> sea` only the sea.

## dive: `src/levels/beach/dive/data`

What lives under water. `make.py` (Blender as a Python module, `make.py <folder with the downloads> [names]`) cuts the corals and sponges out of the scans, makes three coarser meshes of each and bakes color and relief; it also prepares the animals and the plane, and works out the brain coral, which comes from no scan. `fish.py` makes the sheet of fish from photos taken from the side, `surfaces.py` draws the sand, the growth on the rock, the sea fans and the algae. **`src/levels/beach/dive/data/LICENSE.txt` has to stay next to the files.**

## reverie: `src/levels/reverie/data`

`node grains.cjs` makes the clouds of points for the places she remembers between Level 4 and Level 5. It needs the game on a local server and puppeteer; the first lines of the file say how to call it.

## farm: `src/levels/farm/data`

The scarecrow in the ploughed field. Needs Python 3.11 with `bpy` 4.5, numpy, scipy and Pillow. In any work folder, with `P` for the path of `tools/farm`:

1. `python P/drape.py cache` cuts out trousers, jacket and sack, puts them on a stuffed body and lets them fall (Blender's cloth, about four minutes; `python P/drape.py cache jacket` only one of them).
2. The four cloth pictures from Poly Haven into `dl`, 1K JPG each: `<name>_Diffuse`, `_nor_gl`, `_Rough`. The names are in `src/levels/farm/data/LICENSE.txt`.
3. `python P/scarecrow.py cache dl` sews on what belongs on them, adds hat, ropes, straw and poles, works out shade and dirt, and writes `scarecrow.bin` and the pictures (a good minute; `RAYS=8` in front for a quick look). `src/levels/farm/scarecrow.js` reads it.
