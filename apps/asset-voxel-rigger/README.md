# Voxel Sprite Rigger

Pose a 3D voxel astronaut joint-by-joint across 4 animation frames, preview the cycle, and export an **8-direction × 4-frame** transparent sprite sheet PNG.

The character never turns — only the camera orbits.

Use **Render all animations** to save one complete 8-direction × 4-frame sprite
sheet PNG per preset to `img/asset-opti/perso-render/<type>/anim-<n>.png` (one folder per preset group: Move, Emote, …). Each group also gets its Asset Manager config, `iso-config/asset-manager/perso-render-<type>.json` (an animation folder, one image per animation), written through the config store.

## Structure

```
voxel-rigger/
├── deno.json                 # Deno tasks & import map
├── serve.ts                 # Router: static + render API (mount /asset-voxel-rigger/)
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
# in the main server (deno task start): http://localhost:8081/asset-voxel-rigger/
deno run -A apps/asset-voxel-rigger/serve.ts   # standalone, port 8788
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
- Flame plume cloudiness (`fx.flameCloudiness`, 0–3) and outward angle in
  degrees (`fx.flameAngle`, 0–60)
- Palette roles (`skin`, `hair`, `orange`, …)
- Per-part color overrides (`parts`)

Click **Apply** in the UI, or restart the server after saving the file.

## Constants

All numeric defaults, azimuths, preset group labels, joint UI groups, and theme tokens live in `client/constants.ts`. Change them there — do not scatter magic numbers in feature modules.
