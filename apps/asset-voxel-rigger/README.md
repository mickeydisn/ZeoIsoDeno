# Voxel Sprite Rigger

Pose a 3D voxel character (a human astronaut or one of several animal species)
joint by joint across 4 animation frames, preview the cycle, and export an
**8-direction × 4-frame** transparent sprite sheet PNG.

The character never turns — only the camera orbits.

Use **Render all animations** to save one complete 8-direction × 4-frame sprite
sheet PNG per preset to `img/asset-opti/perso-render/<type>/anim-<n>.png` (one
folder per preset group: Move, Emote, Action). Each group also gets its Asset
Manager config, `iso-config/asset-manager/perso-render-<type>.json` (an
animation folder, one image per animation), written through the config store.

## Which game uses it
The buttons All / Iso game 2 filter the list, with counts; each item carries the marks of the
games that use it, and the choice is in the address (`?game=game-iso2`). It is worked out from what each game reads
(`libs/engine/registry/gameUse.ts`, read from disk by `libs/server/asset/gameUse.ts`), never typed by hand.

## Monsters and bosses
Three for each of the seven dungeons, group "Monsters" of the menu and of the list: two in
`libs/3d/character/monsters.ts` and a small beast in `libs/3d/character/critters.ts`.
One boss each, up to twice as high, group "Bosses": `libs/3d/character/bosses.ts`.
Same joints as everybody, so every animation works; limb lengths, base blocks and free blocks make the body.

The list "Characters" shows, besides the species posed here:
- people and animals of Iso game 2, drawn by that game's own code (`libs/engine/asset/isoLife`), each gesture, in 8
  directions. Clothes and gestures are changed in that code, not here.

`#<id>` opens a character. Code: `web/client/figures/`.

## Structure

```
asset-voxel-rigger/
├── serve.ts                  # Router: static + render API (mount /asset-voxel-rigger/)
└── web/
    ├── index.html
    ├── styles.css
    └── client/
        ├── app/              # The page by job: scene, posing, animations, view, parts, sheet
        ├── constants.ts      # All magic numbers, labels, preset groups
        ├── types.ts          # Shared TypeScript types
        ├── config.ts         # Load / apply / dump appearance.json
        ├── main.ts           # App entry (scene, UI, loop)
        ├── character/
        │   ├── buildCharacter.ts # Voxel mesh hierarchy + stick prop
        │   └── species.ts        # Species palettes + modular parts (ears, tail…)
        ├── animation/
        │   ├── pose.ts       # Capture, blend, compact pose helpers
        │   └── presets.ts    # Full preset library (Walk, Attack, …)
        └── render/
            ├── fx.ts         # Swoosh, jetpack fog, head particles, speed trail
            ├── stackView.ts  # Slice-bake isometric stack preview
            └── spriteSheet.ts # 8×4 PNG export
```

## Run

```bash
# in the main server (deno task start): http://localhost:8081/asset-voxel-rigger/
deno run -A apps/asset-voxel-rigger/serve.ts   # standalone, port 8788
```

## Editable config

Edit `iso-config/3d-rig/appearance.json` (or the in-app JSON panel) to change:

- Background / export background
- FOV
- Hemisphere + directional light
- FX: `trail` (stick swoosh color), `jet` (jetpack fog), `head` (head particles;
  `mode` is one of `HEAD_PATTERNS`), `speed` (speed trail)
- `species` (see `libs/3d/character/species.ts`)
- Palette roles (`skin`, `hair`, `orange`, …)
- Per-part color overrides (`parts`)

Click **Apply** in the UI, or reload the page after saving the file. Changing
`species` in the panel resets the palette to that species' colors.

Presets switch the FX on by themselves (`STICK_PRESETS`, `JET_PRESETS`,
`HEAD_PRESETS`, `SPEED_PRESETS` in `constants.ts`); the checkboxes override them
for the current preset.

## Constants

All numeric defaults, azimuths, preset group labels, and joint UI groups live in
`libs/3d/character/constants.ts`. Change them there — do not scatter magic numbers in
feature modules.
