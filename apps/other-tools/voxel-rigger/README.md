# Voxel Sprite Rigger

Pose a 3D voxel astronaut joint-by-joint across 4 animation frames, preview the cycle, and export an **8-direction × 4-frame** transparent sprite sheet PNG.

The character never turns — only the camera orbits.

## Structure

```
voxel-rigger/
├── deno.json                 # Deno tasks & import map
├── server.ts                 # Static + TS-transpile HTTP server
├── config/
│   └── appearance.json       # Editable colors, light, FX (hot-reloadable)
├── client/
│   ├── constants.ts          # All magic numbers & labels
│   ├── types.ts              # Shared TypeScript types
│   ├── config.ts             # Load / apply / dump appearance.json
│   ├── main.ts               # App entry (scene, UI, loop)
│   ├── character/
│   │   └── buildCharacter.ts # Voxel mesh hierarchy + stick/flame
│   ├── animation/
│   │   ├── pose.ts           # Capture, blend, compact pose helpers
│   │   └── presets.ts        # Full preset library (Walk, Attack, …)
│   └── render/
│       ├── stackView.ts      # Slice-bake isometric stack preview
│       └── spriteSheet.ts    # 8×4 PNG export
└── public/
    ├── index.html
    └── styles.css
```

## Run

```bash
cd voxel-rigger
deno task start          # http://localhost:8787
# or
deno task dev            # watch mode
```

Requires [Deno](https://deno.land) 1.40+.

## Editable config

Edit `config/appearance.json` (or the in-app JSON panel) to change:

- Background / export background
- FOV
- Hemisphere + directional light
- Trail / flame FX colors
- Palette roles (`skin`, `hair`, `orange`, …)
- Per-part color overrides (`parts`)

Click **Apply** in the UI, or restart the server after saving the file.

## Constants

All numeric defaults, azimuths, preset group labels, joint UI groups, and theme tokens live in `client/constants.ts`. Change them there — do not scatter magic numbers in feature modules.
