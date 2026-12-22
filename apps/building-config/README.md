# Buildings: four tools, one layer of config each

| | Tool | Makes | Saved in |
|---|---|---|---|
| 1 | **Building Graph** `/generator-building-graph/` | where walls, fences and paths may grow: layers, tiles, links. Nothing drawn. | `iso-config/generator-building-graph/` |
| 2 | **3D Building Kits** `/asset-voxel-building-kit/` | the shape of one layer in 3D, with all its pieces. Another colour is a set of colours of the same kit (`colors`), never another kit | `iso-config/asset-voxel-building-kit/` |
| 3 | **2D Building Kits** `/asset-building-kit/` | the pictures of one layer: made from a 3D kit (`3d-<kit>[-<colours>]`, nobody edits them), or 2D only | `iso-config/asset-building-kit/` |
| 4 | **Building Config** `/building-config/` | a building of the game: a graph + one kit for each layer + colours + growth | `iso-config/building-config/` |

The game and the tools put the layers together with the same code:
`libs/engine/generator/building/assemble/` (`readLibrary`).

## A new building

1. **Building Config**: open the one closest to what you want, then *File → Duplicate*.
2. **Layers**: choose one kit for each layer, its colours, and the storeys of a house. A *2D + 3D* kit looks the same in
   the 2D game and in the 3D game.
3. **Growth** and **Sizes**: how many steps, and which layer grows first.
4. **In the game**: its name, and if the player can build it.
5. The badge says **2D + 3D** when every layer wears such a kit, **2D only** when none does. The buttons over the list
   filter by it.

Tick **Help** (under the title) for a note under each setting. Undo Ctrl+Z, redo Ctrl+Y, save Ctrl+S.

## A new kit

- **In 3D** (both games): in 3D Building Kits, *New*, or *File → Duplicate*. Saving it draws its 2D version by itself, in
  each of its colours. Click a piece (wall, door, corner…) to see it alone.
- **2D only**: in 2D Building Kits, *New*, then choose a picture for each piece. The generator turns it.
- Another colour of a 3D kit: *Colours → New set*.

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
