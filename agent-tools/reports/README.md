# Reports

Text reports on the rules and on the code, all read only. Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/reports/<command>`. Python files: `python3 agent-tools/reports/<file>`.

## Rules

| Path | Purpose | Command | State |
|---|---|---|---|
| `analyze.ts` | static analysis of the rules (`deno task rules:analyze`) | `analyze.ts` | works |
| `objectives_report.ts` | objectives against composed buildings | `objectives_report.ts` | works |

## Code

| Path | Purpose | Command | State |
|---|---|---|---|
| `importGraph.py` | files and exports nobody uses, cycles | `importGraph.py [prefix] [--unreached]` | works |
| `duplicates.py` | duplicate functions and cloned blocks | `duplicates.py [folders]` | works |
| `kitReplaced.ts` | kit models replaced by a later one of the same name | `kitReplaced.ts` | works |
| `kitUnnamed.ts` | kit models no config or code names | `kitUnnamed.ts` | works |
