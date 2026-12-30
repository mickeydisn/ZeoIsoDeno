# Map tools

| File | What it does |
|---|---|
| `formatMap.ts <map>` | puts the files of a map back into the stable writing of the generator |
| `biome-plants.py` | gives each biome of the `bois-vallee` map its plants (writes `items.json`) |

    deno run -A agent-tools/one-shot/generator-map/formatMap.ts bois-vallee
    python agent-tools/one-shot/generator-map/biome-plants.py

Map configs: `iso-config/generator-map/<map>/`; generator: `libs/engine/generator/map/`.
