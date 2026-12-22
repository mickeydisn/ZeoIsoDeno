# Buildings: four tools, one layer of config each

| | Tool | Makes | Saved in |
|---|---|---|---|
| 1 | **Building Graph** `/generator-building-graph/` | where walls, fences and paths may grow: layers, tiles, links. Nothing drawn. | `iso-config/generator-building-graph/` |
| 2 | **3D Building Kits** `/asset-voxel-building-kit/` | the shape of one layer in 3D, in one or several sets of colours (`colors`), and its 2D version | `iso-config/asset-voxel-building-kit/` |
| 3 | **2D Building Kits** `/asset-building-kit/` | the pictures of one layer: wall, corner, door… `from` names the same kit in 3D (none: a 2D only kit) | `iso-config/asset-building-kit/` |
| 4 | **Building Config** `/building-config/` | a building of the game: a graph + a 2D and a 3D kit for each layer + colours + growth | `iso-config/building-config/` |

The game and the tools put the layers together with the same code:
`libs/engine/generator/building/assemble/` (`readLibrary`).

## A new building

1. **Building Config**: open the one closest to what you want, then *File → Duplicate*.
2. **Layers**: choose a 2D kit and a 3D kit for each layer. A 2D kit that exists in 3D brings its 3D kit with it.
3. **Growth** and **Sizes**: how many steps, and which layer grows first.
4. **In the game**: its name, and if the player can build it.
5. The badge says **3D** when it is full 3D: every layer drawn in 2D has a 3D kit. Else it names the layers that have none.

Tick **Help** (under the title) for a note under each setting. Undo Ctrl+Z, redo Ctrl+Y, save Ctrl+S.

## A new kit

- **From a 3D kit**: in 3D Building Kits, *2D version → Make 2D*, one for each set of colours. It is drawn again each
  time the 3D kit is saved.
- **From pictures**: in 2D Building Kits, *New*, then choose a picture for each piece. The generator turns it.
- Another colour of a 3D kit is not another file: *Colours → New set*.

## What is rare

Under *More*: the weight of a tile, another 3D look of a building (`variantOf`), and tiles that do not follow their
layer's kit (`tiles`: a bench, a camp fire).

## Check from the command line

```sh
deno task building:check                 # every building
deno task building:check shed_a shed_b   # only these ones
deno task building:check --seeds 40      # more seeds per size
```

"No H tile" means that on some seeds the building grows no house, because its steps went to the yard first: lower the
weights of the outside tiles, or give the smallest size more steps.
