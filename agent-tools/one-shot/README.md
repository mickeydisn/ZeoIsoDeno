# One-shot writers

Writers run once for one job; they change files. Read the header first.

| Path | Purpose | Command | State |
|---|---|---|---|
| `generator-map/formatMap.ts` | puts a map's files back in stable format | `deno run -A agent-tools/one-shot/generator-map/formatMap.ts` | not tried |
| `cut-icons.py` | cuts a sheet of icons into `libs/web/itemIconsData.json` | `python3 agent-tools/one-shot/cut-icons.py` | not tried |
