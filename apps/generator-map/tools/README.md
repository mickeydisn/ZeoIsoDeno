# Map tools

| File | What it does |
|---|---|
| `format-map.ts <map>` | puts the files of a map back into the stable writing of the generator |
| `biome-plants.py` | gives each biome of the `bois-vallee` map its plants (writes `items.json`) |

    deno run -A apps/generator-map/tools/format-map.ts bois-vallee
    python apps/generator-map/tools/biome-plants.py

Map configs: `iso-config/generator-map/<map>/`; generator: `libs/engine/generator/map/`.
