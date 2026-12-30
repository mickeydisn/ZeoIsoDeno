# One-shot writers

Writers run once for one job; they change files. Read the header first.

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `generator-map/formatMap.ts` | puts a map's files back in stable format | `deno run -A agent-tools/one-shot/generator-map/formatMap.ts` | keep | not tried |
| `generator-map/biome-plants.py` | plants of each biome of bois-vallee | `python3 agent-tools/one-shot/generator-map/biome-plants.py` | keep | not tried |
| `cut-icons.py` | cuts a sheet of icons into `libs/web/itemIconsData.json` | `python3 agent-tools/one-shot/cut-icons.py` | keep | not tried |
| `sound-recipes.py` | writes sound recipes | `python3 agent-tools/one-shot/sound-recipes.py` | probably useless | not tried |
