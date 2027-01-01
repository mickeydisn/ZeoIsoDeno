/**
 * The hot spots of a CPU profile: self time per function and per file, and the share of the mayor's own files.
 *   deno run -A --no-lock --no-check --cpu-prof --cpu-prof-dir=<folder> agent-tools/mayor/play/longGame.ts <land> <game> --minutes=120
 *   deno run -A --no-lock --no-check agent-tools/mayor/perf/hot.ts <file.cpuprofile> [--top=25]
 */
import { flag, mdTable } from "../common.ts";

const file = Deno.args.find((a) => !a.startsWith("--"));
if (!file) throw new Error("give a .cpuprofile file");
const top = Number(flag("top") ?? 25);

type Node = { id: number; callFrame: { functionName: string; url: string; lineNumber: number }; children?: number[] };
const prof = JSON.parse(await Deno.readTextFile(file)) as { nodes: Node[]; samples: number[]; timeDeltas: number[] };

const byId = new Map(prof.nodes.map((n) => [n.id, n]));
const self = new Map<number, number>();
let total = 0;
prof.samples.forEach((id, i) => {
  const dt = prof.timeDeltas[i] ?? 0;
  self.set(id, (self.get(id) ?? 0) + dt);
  total += dt;
});

const fn = new Map<string, number>();
const fileTime = new Map<string, number>();
for (const [id, dt] of self) {
  const n = byId.get(id);
  if (!n) continue;
  const cf = n.callFrame;
  const url = cf.url.replace(/^file:\/\/.*?\/ZeoIsoDeno\//, "").replace(/^file:\/\/.*?\/scratchpad\/base\//, "");
  const name = `${cf.functionName || "(anonyme)"} ${url}:${cf.lineNumber + 1}`;
  fn.set(name, (fn.get(name) ?? 0) + dt);
  const key = url || "(natif)";
  fileTime.set(key, (fileTime.get(key) ?? 0) + dt);
}

const pct = (x: number) => `${((100 * x) / total).toFixed(1)} %`;
const mayor = [...fileTime].filter(([u]) => u.includes("mayor")).reduce((s, [, t]) => s + t, 0);
console.log(`${(total / 1e6).toFixed(1)} s of samples; mayor files ${pct(mayor)}`);
console.log(mdTable(["fonction", "fichier", "% du temps"], [...fn].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, t]) => {
  const i = k.lastIndexOf(" ");
  const sep = k.indexOf(" ");
  return [k.slice(0, sep) || "(anonyme)", k.slice(sep + 1), pct(t)];
})));
console.log("");
console.log(mdTable(["fichier", "% du temps"], [...fileTime].sort((a, b) => b[1] - a[1]).slice(0, top).map(([u, t]) => [u, pct(t)])));
