# Checks

Compare or rewrite configs from the code. Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/checks/<command>`.

| Path | Purpose | Command | State |
|---|---|---|---|
| `quarters.ts` | graphs of growing quarters: what differs (`--write` writes) | `quarters.ts` | works |
| `quarterLooks.ts` | pictures and kits of quarters (writes iso-config) | `quarterLooks.ts <grow_id>...` | not tried |
| `fingerprint.ts` | hash of every drawing, the merged rules and placeables, to prove a refactor changed none | `fingerprint.ts --save <file>`, then `--compare <file>` | works, about 1 min |
