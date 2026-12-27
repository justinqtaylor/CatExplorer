# Tools for the Christmas market

The files in `public/photo/market` are made here. The game itself never runs any of this. **Whoever moves a stall, a wall, a lamp or a heap of snow has to do steps 3 to 5 again.**

Needs Python with numpy, scipy and Pillow, and Blender 4.5 as a Python module (`pip install bpy`), with a graphics card for step 4. `W` is a work folder of your own, `OUT` is `public/photo/market`.

| | What it does |
|---|---|
| 1 · `surfaces.py <scans> <W>/tex/pack` | Makes the picture stack from Poly Haven scans (2K, CC0), and the iron and the knitted wool from nothing. `paint.py` paints the plates, the glass balls and the signs, `wares.py` the gingerbread, cheese, labels, rugs, toys and the side of the straw bales, `needle.py` puts the fir boughs together from photographed twigs (`twig.py` grew them needle by needle before, it is no longer used), `tracks.py` walks shoe prints through the snow |
| 1b · `shrink.py <W>/tex/pack <OUT>` | Writes the pictures as the game loads them: `s*` for Photo, `m*` and `m_*` half as large for the other settings. Also after the people have been made anew |
| 2 · `props.py <models> <pack> <W>/bake/props` | Makes the downloaded models light: fewer triangles, four to a layer |
| 3 · `build.py` | `build(props)` puts the whole square together. **`plan.py` says where everything stands**: lanes, huts, what is in the gaps, heaps of snow, garlands. `town.py` makes the houses, `square.py` places them and makes the tower, `stalls.py` and `kits.py` make the huts and what they sell, `extras.py` what stands between them. Everything is made with the small kit in `geo.py`. Save what it returns as `<W>/bake/world.pkl` |
| 4 · `bake.py <W>/bake [quality] [uv,maps,dots,grid]` | Works out the light with Cycles: pictures of light for houses, huts and ground, one value per corner for goods and twigs, and a grid of points for everything that moves. About 20 minutes at quality 1. If only goods or twigs have changed, `dots` is enough |
| 5 · `pack.py <W>/bake <OUT>`, then the same with `m` at the end | Writes `world.bin` and the light pictures `l_*` for Photo, then `world_m.bin` and `n_*` for the other settings, with a third fewer twigs. Shapes that come again (jars, balls, plates, boards) are stored once, numbers are rounded to 14 bits or less and written so that they pack well. Pieces that are thinner than a dot of the light picture borrow the light of their neighbor here. **Never pack after step 3 without step 4**: the light is stored by number of corner, everything would get the light of something else |

`../people/market.py` dresses the seven people behind the stalls, `../people/crowd.py` the twelve bodies of the visitors, `../people/moves.py` takes the ways they walk, wait, talk and drink out of the Rocketbox files. Which avatars they are made from, and all licenses: `public/photo/market/LICENSE.txt`. That file has to stay there.

Lamps have groups: 0 is always on, 1 is the great tree, 2 the tree of the corner, which goes on when the last ball hangs. Lamps of group 2 are not part of the calculated light; the game adds them (`uTree` in `src/levels/market/light.js`).
