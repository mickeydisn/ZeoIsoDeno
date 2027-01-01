/**
 * A change tried in a minute: a few game days replayed from saves taken at varied moments of played rounds, and what was reached sooner.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/play/slices.ts <folder> <round>... [--n=6] [--days=2] [--seed=1] [--only=age4,age5] [--against=<folder>] [--set=<habit>=<n>,...] [--atOnce=6] | <folder> --read --against=<folder>
 * Writes one folder `<k>` a slice (longGame.ts) and `tranches.json`; prints for each the milestones reached (etapes.jsonl) and, with `--against` (same n, seed and rounds), the minutes gained on them.
 */
import { exists, flag, mdTable, mean, positional, readState, townFolders } from "../common.ts";
import { read } from "../journals.ts";

const REPO = new URL("../../../", import.meta.url).pathname, KEPT = "tranches.json", DAY_MINUTES = 24;
interface Slice {
  from: string;
  land: string;
  begin: number;
}
interface Step {
  sort: string;
  id: string;
  age: number;
  t: number;
}

const [out, ...rounds] = positional();
if (!out) throw new Error("slices.ts <folder> <round>...");
const against = flag("against");

/** The same draw for the same seed, rounds and count: two codes are tried on the same moments. */
function draw(): Slice[] {
  const all: Slice[] = [];
  for (const round of rounds) {
    const lands: Record<string, string> = JSON.parse(Deno.readTextFileSync(`${round}/cartes.json`));
    for (const town of townFolders(round).filter((t) => lands[t]).sort()) {
      const saves = [...Deno.readDirSync(`${round}/${town}`)].map((e) => e.name).filter((n) => /^(jour-[1-9]\d*|age[2-6])\.json$/.test(n) && (flag("only") ?? n).split(",").some((x) => n.startsWith(x))).sort();
      for (const name of saves) all.push({ from: Deno.realPathSync(`${round}/${town}/${name}`), land: lands[town], begin: 0 });
    }
  }
  let seed = Number(flag("seed") ?? 1);
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const picked: Slice[] = [];
  while (picked.length < Number(flag("n") ?? 6) && all.length) picked.push(all.splice(Math.floor(next() * all.length), 1)[0]);
  return picked.map((s) => ({ ...s, begin: readState(s.from)!.time / 60 }));
}

const length = () => Number(flag("days") ?? 2) * DAY_MINUTES;

async function play(slices: Slice[]) {
  Deno.mkdirSync(out, { recursive: true });
  if (exists(`${out}/${KEPT}`)) throw new Error(`${out} is already played: another folder`);
  Deno.writeTextFileSync(`${out}/${KEPT}`, JSON.stringify(slices));
  const todo = slices.map((s, k) => ({ ...s, k })), set = flag("set");
  const worker = async () => {
    for (let s = todo.shift(); s; s = todo.shift()) {
      const run = await new Deno.Command("nice", {
        args: ["deno", "run", "-A", "--no-check", "agent-tools/mayor/play/longGame.ts", s.land, `${Deno.realPathSync(out)}/${s.k}`, `--from=${s.from}`, "--mayor=builder", "--blocked=0", "--stuck=3", "--lastAge=6", `--minutes=${length()}`, ...(set ? [`--set=${set}`] : [])],
        cwd: REPO,
        stdout: "null",
        stderr: "piped",
      }).output();
      if (!run.success) console.log(`${out}/${s.k} : ${new TextDecoder().decode(run.stderr).slice(-400)}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(Number(flag("atOnce") ?? 6), todo.length) }, worker));
}

/** The milestones of one slice, each with the first minute it was reached (its rank: a monument has several stages). */
function reached(folder: string, k: number, begin: number): Map<string, number> {
  const seen = new Map<string, number>(), times = new Map<string, number>();
  for (const s of read<Step>(`${folder}/${k}/etapes.jsonl`)) {
    if (s.t <= begin || s.t > begin + length()) continue;
    const name = `${s.sort} ${s.id}`, n = seen.get(name) ?? 0;
    seen.set(name, n + 1);
    times.set(`${name} ${n}`, s.t);
  }
  return times;
}

const slices: Slice[] = Deno.args.includes("--read") ? JSON.parse(Deno.readTextFileSync(`${out}/${KEPT}`)) : draw();
if (!Deno.args.includes("--read")) await play(slices);
const end = (s: Slice) => s.begin + length();
const rows = slices.map((s, k) => {
  const now = reached(out, k, s.begin), label = `${s.from.split("/").slice(-2).join("/")} (${Math.round(s.begin)})`;
  if (!against) return { cells: [label, now.size], gain: 0 };
  const was = reached(against, k, s.begin);
  // (one side only: as if the other got it at the end of the slice)
  const keys = [...new Set([...now.keys(), ...was.keys()])], gain = keys.reduce((n, key) => n + (was.get(key) ?? end(s)) - (now.get(key) ?? end(s)), 0) / Math.max(1, keys.length);
  return { cells: [label, `${was.size} → ${now.size}`, gain.toFixed(1)], gain };
});
console.log(mdTable(against ? ["Tranche", "Jalons", "Min gagnées par jalon"] : ["Tranche", "Jalons"], rows.map((r) => r.cells)));
if (against) console.log(`Gain moyen : ${mean(rows.map((r) => r.gain)).toFixed(1)} min par jalon ; mieux ${rows.filter((r) => r.gain > 0.5).length}, moins bien ${rows.filter((r) => r.gain < -0.5).length}, sur ${rows.length}`);
