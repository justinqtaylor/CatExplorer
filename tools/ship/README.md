# ship: `src/levels/ship/data`

The inside of the Kittiwake, modeled in Python and lit once in Cycles. The game only loads what comes out. **Do this again whenever something in `rooms.json`, `plan.json` or in the files here has changed**; otherwise things are drawn where they used to be. While Level 5 is a draft its files lie in `src`, so that the website does not contain them.

- `kit.py`: panels, bags, straps, nets, rails, cables, lamps. It uses `tools/market/geo.py` and `blend.py`.
- `hold.py`, `shaft.py`, `commons.py`, `bridge.py`: the rooms, built from `plan.json` and `rooms.json`, which the game reads too. `fittings.py`: the small things on the walls of the commons (switches, telephone, clipboards, notices, fire extinguisher, coat hooks) and the model of the sailing ship. `loose.py`: everything that moves (mugs, tools, jars, books, the receiver of the telephone, the chessmen that are played, the drone, the lift, its gates, the nets of the shaft).
- The bridge is packed into a file of its own (`bridge.bin`), because it is only loaded when its hatch is open (`"shut"` in `plan.json` closes one). It is dim, so its light is stored as a fourth root instead of a square root (`deep` in `pack.py`, `DEEP` in `matter.js`), or there would be bands and blotches in the dark. What is on its screens, dials and papers is not baked: `spot()` in `bridge.py` only says where they are, and `src/levels/ship/panels.js` draws them when the level is loaded.
- What the big window sends into the bridge is a third light, `day` (`light(..., kind='day')` in `bridge.py`): the window alone, as bright as 1, baked for this room only. The game multiplies it with the color of what is in the window, the film of the pond or the portal (`uDay` in `light.js`). It ends up in `day_bridge.avif` and as one byte for every corner of what stands around (`bridge.bin`). To do it again: `bake.py W/bake bake 1.0 day room_bridge,goods_bridge,lens_bridge` (half a minute), then `pack.py`.
- `rain.py` cuts the pond (`pond.avif`) out of a panorama from polyhaven.com, see `LICENSE.txt` (`python -I rain.py <panorama.jpg> ../../src/levels/ship/data`).
- `chart.py` draws the map of the man with the little ship and the line round the cat (`data/chart.avif`, `data/island.png`, `chart.json`), about a minute. `-l` only writes a picture to look at. What is on it is part of the case: read `MYSTERY.md` before changing anything. The game rolls it up and out (`src/levels/ship/chart.js`).
- `people.py` makes the fourteen people on board out of the Rocketbox avatars, `moves.py` their recorded movements (`src/levels/ship/people`). Both need the work folder of `tools/people` (`work/binds.npz`, `work/clips.npz`), see there. They have nothing to do with the bake.
- `stars.py` writes `stars.bin`, the real stars outside the round window (`python -I stars.py bsc5.dat.gz ../../src/levels/ship/data/stars.bin`).
- `skins.py` makes the surfaces, the labels and the letters, `build.py` puts the ship together, `bake.py` works out the light (once from the lamps, once from the small lamps along the handrails, which turn amber), `pack.py` writes the files.

Needs the Python with `bpy` that is described under "people" in `tools/README.md` for `build.py` and `bake.py`, and any Python with numpy, scipy and Pillow for the rest. `W` is a work folder with the downloads named in `src/levels/ship/data/LICENSE.txt` in `W/tex/dl`:

    python -I skins.py W/tex/dl W/tex/pack
    blender-python build.py W/bake all
    blender-python bake.py W/bake bake 1.0        # about 18 minutes; 0.05 takes two and is good enough to look at shapes
    python pack.py W/bake ../../src/levels/ship/data

`blender-python bake.py W/bake look picture.jpg eye at fov samples exposure` renders a picture, to compare with the game and with photographs. The coordinates are those of the game. `real` instead of `look` uses exactly the lamps that the bake uses, and also writes the numbers as `picture.jpg.exr`: this is what the game has to agree with. To make only one deck anew, name its parts: `bake.py W/bake bake 0.05 uv,maps,dots,grid room_commons,goods_commons,ink_commons,lens_commons`.
