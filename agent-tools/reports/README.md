# Reports

Text reports on the rules and on the code, all read only. Run from the root of the repo with `deno run -A --no-lock --no-check --config deno.json agent-tools/reports/<command>`. Python files: `python3 agent-tools/reports/<file>`.

## Rules

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `analyze.ts` | static analysis of the rules (`deno task rules:analyze`) | `analyze.ts` | keep | works |
| `objectives_report.ts` | objectives against composed buildings | `objectives_report.ts` | probably useless | works |

## Code

| Path | Purpose | Command | Opinion | State |
|---|---|---|---|---|
| `importGraph.py` | files and exports nobody uses, cycles | `importGraph.py [prefix] [--unreached]` | keep | works |
| `duplicates.py` | duplicate functions and cloned blocks | `duplicates.py [folders]` | keep | works |
| `kitReplaced.ts` | kit models replaced by a later one of the same name | `kitReplaced.ts` | keep | works |
| `kitUnnamed.ts` | kit models no config or code names | `kitUnnamed.ts` | keep | works |
