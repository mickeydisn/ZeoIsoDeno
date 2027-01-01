/**
 * Full performance pass on a code tree: the simulation bench, the 15 mayor tests, the other engine tests (one by one, timed),
 * one `check/moments.ts` run of the mayor, and a timed game of the mayor on each of three lands (wall seconds per game minute).
 * Run the same command on two trees (current and a `git archive` of HEAD) one after the other to compare.
 *   deno run -A --no-lock --no-check agent-tools/mayor/perf/timeAll.ts <tree> [--jobs=3] [--only=bench,mayor,engine,moments,game] [--minutes=120] [--out=<file.json>]
 * Prints a line per item (seconds, exit code, the bench's own timings) and writes the same as JSON to --out. Games and
 * their folders go next to --out (`<out>.game-<land>`), or to the temporary folder without it.
 */
import { flag } from "../common.ts";

const tree = Deno.args.find((a) => !a.startsWith("--")) ?? Deno.cwd();
const jobs = Number(flag("jobs") ?? 3);
const only = (flag("only") ?? "bench,mayor,engine,moments,game").split(",");
const out = flag("out");
const minutes = Number(flag("minutes") ?? 120);
const lands = ["V-FUCSNYC4J", "B-9T67WKCGR", "M-X3K5ZH9XZ"];

type Row = { group: string; item: string; seconds: number; code: number; note: string };
const rows: Row[] = [];

async function run(cmd: string[], cwd: string): Promise<{ seconds: number; code: number; text: string }> {
  const t0 = performance.now();
  const r = await new Deno.Command(cmd[0], { args: cmd.slice(1), cwd, stdout: "piped", stderr: "piped" }).output();
  const text = new TextDecoder().decode(r.stdout) + new TextDecoder().decode(r.stderr);
  return { seconds: (performance.now() - t0) / 1000, code: r.code, text };
}

function testArgs(files: string[]): string[] {
  return ["deno", "test", "-A", "--no-lock", "--no-check", "--reporter=dot", ...files];
}

async function inPool(items: string[], fn: (item: string) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (next < items.length) await fn(items[next++]);
  }));
}

const tests = [...Deno.readDirSync(`${tree}/libs/engine/game/tests`)]
  .filter((e) => e.isFile && e.name.endsWith("_test.ts"))
  .map((e) => `libs/engine/game/tests/${e.name}`)
  .sort();
const mayorTests = tests.filter((f) => f.includes("/mayor_"));
const engineTests = tests.filter((f) => !f.includes("/mayor_") && !f.endsWith("bench_test.ts"));

if (only.includes("bench")) {
  const r = await run(["deno", "test", "-A", "--no-lock", "--no-check", "--reporter=pretty", "libs/engine/game/tests/bench_test.ts"], tree);
  const lines = r.text.replace(/\x1b\[[0-9;]*m/g, "").split("\n").filter((l) => l.includes("banc :")).map((l) => l.trim()).join(" | ");
  rows.push({ group: "bench", item: "bench_test.ts", seconds: r.seconds, code: r.code, note: lines });
  console.log(`bench ${r.seconds.toFixed(1)} s code ${r.code} ${lines}`);
}

for (const [group, files] of [["mayor", mayorTests], ["engine", engineTests]] as const) {
  if (!only.includes(group)) continue;
  await inPool(files, async (f) => {
    const r = await run(testArgs([f]), tree);
    const fail = r.code === 0 ? "" : r.text.split("\n").find((l) => /FAILED|error/i.test(l)) ?? "";
    rows.push({ group, item: f, seconds: r.seconds, code: r.code, note: fail });
    console.log(`${group} ${r.seconds.toFixed(1).padStart(6)} s code ${r.code} ${f.split("/").pop()} ${fail}`);
  });
}

if (only.includes("moments")) {
  const dir = out ? `${out}.moments` : `${Deno.env.get("TMPDIR") ?? "/tmp"}/timeall-moments-${Date.now()}`;
  const r = await run(["deno", "run", "-A", "--no-lock", "--no-check", "agent-tools/mayor/check/moments.ts", "--minutes=6", `--out=${dir}`], tree);
  rows.push({ group: "moments", item: "check/moments.ts --minutes=6", seconds: r.seconds, code: r.code, note: dir });
  console.log(`moments ${r.seconds.toFixed(1)} s code ${r.code} ${dir}`);
}

if (only.includes("game")) {
  const base = out ? `${out}.game` : `${Deno.env.get("TMPDIR") ?? "/tmp"}/timeall-game-${Date.now()}`;
  for (const land of lands) {
    const dir = `${base}-${land}`;
    const r = await run(["deno", "run", "-A", "--no-lock", "--no-check", "agent-tools/mayor/play/longGame.ts", land, dir, `--minutes=${minutes}`], tree);
    const perMinute = r.seconds / minutes;
    rows.push({ group: "game", item: `longGame ${land} ${minutes} min`, seconds: r.seconds, code: r.code, note: `${perMinute.toFixed(3)} s per game minute` });
    console.log(`game ${r.seconds.toFixed(1).padStart(6)} s code ${r.code} ${land} ${minutes} min = ${perMinute.toFixed(3)} s per game minute`);
  }
}

const total = rows.reduce((s, r) => s + r.seconds, 0);
const failed = rows.filter((r) => r.code !== 0).length;
console.log(`total ${total.toFixed(0)} s, ${rows.length} items, ${failed} failing`);
if (out) await Deno.writeTextFile(out, JSON.stringify({ tree, jobs, rows, total, failed }, null, 1));
