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

## people: `public/photo/people`

Mr. Lightbourne and the two on the sea wall, as models with skin, faces, hands and clothes. They stand in for the figures of `src/entities/islander.js` in Photo and in High; `src/photo/folk.js` fetches them, `src/photo/people.js` moves them.

Made from avatars of the Microsoft Rocketbox Avatar Library (https://github.com/microsoft/Microsoft-Rocketbox, MIT license, Copyright (c) 2020 Microsoft). **`public/photo/people/LICENSE.txt` has to stay next to the models.** From its folder `Assets/Avatars` these are used:

- Mr. Lightbourne: Male_Adult_11 (body), Construction_Male_03 (head), pictures and relief also from Male_Adult_03, 12, 14 and Business_Male_07
- the two on the wall: Female_Party_01, Sports_Female_01 (bodies), Female_Adult_01, Female_Adult_02 (heads)

Needs Python 3.11 with `bpy` 4.5 (Blender as a module), numpy, scipy, numba, opencv-python and Pillow. In any work folder, with `P` for the path of `tools/people`:

1. Put `Export/*_facial.fbx` and `Textures/*.tga` of each avatar together into `dl/rb/<avatar>/`.
2. `python -I $P/extract.py -- dl/rb/Male_Adult_11/Male_Adult_11_facial.fbx ...` turns them into plain arrays in `work/npz`.
3. `OUT=<game>/public/photo/people python -I $P/build.py elder sitterA sitterB` shapes, dresses, seats and paints them and writes models and pictures, about a minute each. `-g` at the end leaves the pictures as they are.

`figure.py` holds the figure and writes the files, `build.py` shapes, seats and shades, `elder.py` paints Mr. Lightbourne, `sitters.py` the two on the wall, `hair.py` lays hair, `skin.py` has the brushes. A `.bin` is a GLB packed with gzip, with a near and a far model in it.
