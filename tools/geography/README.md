# Geography builder

`build.py` writes the ground of AD 211 with nothing built on it
(`tools/ground/base.js`), the plan's waters, watercourses and landforms, the
sources they cite and the anchor. It is optional: the game and the editor only
read the files in `data/city/`. The ground the game reads, `data/city/terrain.js`,
is made from that base and the plan by `tools/ground.js` (below).

## Running it

Python 3 with `numpy scipy rasterio shapely pyarrow affine requests`.

```
mkdir in
curl -o in/cop30.tif https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N41_00_E012_00_DEM/Copernicus_DSM_COG_10_N41_00_E012_00_DEM.tif
python3 fetch_overture.py theme=base/type=water        in/water.parquet   id,bbox,geometry,subtype,class,names,sources
python3 fetch_overture.py theme=buildings/type=building in/bld.parquet     id,bbox,geometry,names,height
python3 fetch_overture.py theme=base/type=land_use     in/landuse.parquet id,bbox,geometry,names,class,subtype
python3 build.py in ../..
```

`build.py` replaces `tools/ground/base.js`, `waters.js`, `watercourses.js`,
`landforms.js` and `sources.js`, and sets the anchor in `config.js`. It stops
if `sources.js` holds sources it did not write, so that ids cannot clash. Merge
by hand in that case.

## What it does

1. **Modern ground.** The Copernicus 30 m model is a radar surface: it saw
   roofs and tree tops. Building outlines from OpenStreetMap give the share of
   each cell that is built on, and 18 m is taken off per unit of cover. Under
   very large or very tall buildings the ground is interpolated from around
   them. The excavated area of the Forum, Palatine and Colosseum valley is left
   as the radar saw it, since that is already ancient ground.
2. **Back to AD 211.** Each change is listed in the `controls` of the base
   with its sources, and shown in the editor's Settings tab:
   - the Velia, cut away in 1932, is closed level with the ground on both sides;
   - the Circus Maximus and Forum Boarium are lowered to 9.5 m;
   - the Campus Martius plain is lowered by the fill measured at the Pantheon
     and at Largo Argentina;
   - the Tiber's embankment walls become sloping banks and the bed is cut 3 m
     below the water.
   A second step, `python3 smooth_ground.py ../..`, run once right after
   `build.py`, takes the radar noise out of the valleys and built-up ground of
   central Rome (a zone of about 2.1 km round the Forum, Velabrum, Subura,
   Campus Martius and the Circus valley). It blurs the ground over 20 m and
   replaces each valley floor (low, gentle ground) by the mean of the floor
   round it, so the floors are smooth and keep only their slow fall. The hills
   and their slopes, the summits in `landforms.js`, the water outlines and the
   measured Campus Martius sites are kept. The Forum valley still lies at 10 to
   13 m and the hills at 40 to 55 m: the relief is real.
   Next, `python3 relief_ground.py ../..` raises the two summits of the Capitoline
   and the river side of the Aventine, which the correction for buildings had cut
   down, and takes the false hills under the palaces round Montecitorio and Piazza
   Colonna down to the plain of the central Campus Martius. Last,
   `python3 river_patch.py ../..` closes three holes in the river. The whole chain,
   from this folder, in this order:

   ```
   python3 build.py in ../..
   python3 smooth_ground.py ../..
   python3 relief_ground.py ../..
   python3 river_patch.py ../..
   node ../ground.js --write
   ```

   None of these steps applies a change twice: each entry already in the log is
   left alone. To give a hill another height, add it to `relief_ground.py`, run
   that and then `tools/ground.js --write`.
3. **Records.** The Tiber is the modern channel cut into reaches. Streams are
   traced along the lowest ground of the finished terrain between typed
   waypoints. Hills are placed at the highest ground within 60 m of a modern
   landmark, and their heights are read from the terrain.

## How far to trust it

- **Heights are good to about 3 to 5 m in built-up areas** and better on open
  ground. The main error is the radar surface. A bare-earth model would remove
  it: TINITALY (INGV, 10 m, doi 10.13127/tinitaly/1.1) is the one used by the
  geological literature on Rome. To switch, replace step 1 with a read of that
  model and drop the building correction.
- **The terrain is grade C as a whole.** Only the places listed in `controls`
  have been taken back to ancient levels. Trastevere, the Subura, the northern
  Campus Martius and the valleys filled in the nineteenth century are still
  modern ground.
- **The Tiber's outline is the modern embanked channel.** Banks and bed are
  schematic. Quays and wharves from excavation are not drawn.
- **Stream lines are schematic.** They follow the valleys of this terrain, not
  a survey of the sewers that carried them.
- **Two outlines are placeholders**: the Stagnum Agrippae (size unknown) and
  the Naumachia Augusti (size from the Res Gestae, position and orientation
  unknown). Their notes say so.
- **The anchor is from Wikipedia**, not a survey.

## The city on the ground: `tools/ground.js`

`node tools/ground.js --write` lays the city on the base and writes `data/city/terrain.js`, in about two seconds. It starts from the base every
time, so nothing is ever patched and the order in which things were added has no say. Before 23 Dec 2026 eight scripts changed one file in turn,
617 times in all; what a moved building had cut or filled stayed behind.

Each thing says in its record what it needs of the ground:

| thing | field | what it does |
| --- | --- | --- |
| building | `pad` | level ground: `level`, `shape`, `a`, `b`, and `blend`, the metres over which the ground comes back to it. Round a rectangle the ground is only ever cut back, so where it lies lower the terrace shows its wall |
| | `pad.footprint` | the ground is never above the level under the model and 10 m round it |
| | `pad.terrace` | higher ground behind a building on two levels (Trajan's Market), never over a floor of its model. One ring or a list of them |
| | `pad.sunk` | the ground under stairs and courts below the building's level goes down until they stand clear (the temple on the Quirinal) |
| stairs of a terrace | `widths` in a deck of `walk` | the ground comes to the foot of each stair, level before the last step, and stays under the steps. The stairs are part of the model and end at a height of their own; `tools/walk_check.js` climbs them (the Temple of Claudius) |
| square | `level` | the ground inside the outline and 10 m round it |
| street | nothing | it follows the ground evened out over some 40 m, at most 12 percent steep (a clivus 16, stairs 50), level across, and meets squares, buildings, bridges and other streets at one height |
| | `bank` | metres over which the ground beside it comes back to the lie of the land (12) |
| | `levels` | its height at places along it: for a street on a wall of its own (the Nova Via above the House of the Vestals) or one that must meet a gate |
| arcade | its levels | the ground stays under its arches, cut by at most 12 m |

Where two of them want the same place, a building's own middle comes first, then buildings and squares, then streets; of two buildings or squares
of different height the lower has its way, as the higher can stand on a wall and the lower would be buried. `node tools/ground.js --at=X,Z` says
what asks for what at a place.

After a change to a building, a street, a square or an aqueduct run it, then `node tools/districts.js` (the saved districts lie on this ground) and
`node tools/check.js --no-walk`, which fails if the ground is not what the plan asks, if a building does not stand at its level or lies buried
(`tools/ground_check.js`; places that are right as they are stand in its `KNOWN`), or a way in is shut. `tools/serve.js` does the first two by
itself after a save.

What a person shaped by hand in the game (`data/city/groundshape.js`) is a layer of its own on top of this and is never touched. If the grid
itself is ever changed (its origin or its 10 m), that layer has to be converted with it.

## Where models, squares and ground meet

The game never leaves a gap under a model: `src/world/foundations.js` hides the
ground under the model's ground-level floor cells, caps them from below, and
builds masonry walls from the lowest ground up to the floor (or up to higher
ground, as a retaining wall). Squares do the same at their kerb. Street edges
reach down to the ground the same way, and a kerb goes up to ground that stands above
them (`margins` in `src/world/roads.js`; the ground is drawn through the height field's own
points, so it stands above an edge only inside a twisted cell, `Terrain._lines` in
`src/world/terrain.js`; check both with
`node tools/geography/streetgaps.js [--list]`, which `tools/check.js` runs), and the walk of an arcade ends on the block's
side walls (check with `node tools/geography/arcadegaps.js [--list]`). Check the
whole map with `node tools/geography/gapscan.js [--list]` (it reports every
edge where floor and ground differ by more than 25 cm, and whether a wall
closes it), and look at the walls in the game with `?gaps` (magenta).

## The mountains on the horizon

`horizon.py` writes `data/horizon.js`, the heights that `src/render/mountains.js` draws behind the city: a fan of
900 bearings by 34 distances, 8 to 98 km from the anchor, from the Copernicus GLO-90 model (the coarser issue of
src-0001). It stands apart from the chain above; how to fetch its six tiles is at the top of the script. It prints
seven peaks with their distance, bearing and height next to what the model has there. The true heights are
in the file; the game draws them 2.2 times as high (`lift` in `mountains.js`), because true ones are only one to
two degrees tall from the Forum.

## The open country round the map

`country.py` writes `data/country.js`: the ground 12 km each way from the anchor every 160 m, the line of the Tiber across
it, and the distance of the sea on 450 bearings, from the Copernicus GLO-30 model and its water mask (src-0001). It stands
apart from the chain above too; how to fetch its files is at the top of the script. `src/render/country.js` draws it
from the air only. Between 3 and 10 km out its heights grow to the 2.2 times of the mountains behind it. The fields
and woods on it are guesses made by the shader, and the coast is today's.
