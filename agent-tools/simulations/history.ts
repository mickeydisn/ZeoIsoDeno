/**
 * Prints the history kept in a save (libs/engine/game/history/): what was made and used, what piles up, what dipped
 * before a long wait, what was built then removed. Takes a save or a checkpoint of longGame.ts.
 *
 *   deno run -A --no-check agent-tools/simulations/history.ts <save.json> [--short] [--item=a,b] [--around=<action> --item=<id>] [--log] [--rows=8]
 */
import { parse } from "../../libs/engine/game/saves/save.ts";
import { around, rising, seriesOf, townAt, undone, waits } from "../../libs/engine/game/history/read.ts";

const flag = (name: string) => Deno.args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const file = Deno.args.find((a) => !a.startsWith("--"));
if (!file) throw new Error("history.ts <save.json>");
const raw = JSON.parse(Deno.readTextFileSync(file)), h = parse(typeof raw.save === "string" ? raw.save : JSON.stringify(raw)).state?.history;
if (!h?.t.length) {
  console.log("no history in this save");
  Deno.exit(0);
}
const min = (s: number) => Math.round(s / 60), one = (n: number) => Math.round(n * 10) / 10;
const items = flag("item")?.split(",");
const rise = rising(h).slice(0, 5), long = waits(h), gone = undone(h).slice(0, 5);
const riseText = rise.map((r) => `${r.item} ${r.was}>${r.is}`).join(", ") || "aucun";
const waitText = (w: typeof long[number]) => `${min(w.from)}-${min(w.to)} min : ${w.dips.map((d) => `${d.item} ${one(d.before)}>${one(d.during)}/min${d.emptied ? " (vide)" : ""}`).join(", ") || "rien en creux"}`;
const goneText = gone.map((g) => `${g.build} ${g.removed}/${g.placed}`).join(", ") || "rien";

if (Deno.args.includes("--short")) {
  console.log(`Stocks qui montent sans fin : ${riseText}`);
  console.log(`Plus longue attente ${long[0] ? waitText(long[0]) : ": aucune"}`);
  console.log(`Construit puis détruit : ${goneText}`);
} else if (flag("around") && items) {
  for (const { deed: [t, who, type, what, n], before, after } of around(h, flag("around")!, items[0])) {
    console.log(`${min(t)} min ${who ? "maire" : "joueur"} ${type} ${what} x${n} : ${items[0]} ${one(before)} > ${one(after)}/min`);
  }
} else if (Deno.args.includes("--log")) {
  for (const [t, who, type, what, n] of h.log) console.log(`${min(t)} ${who ? "m" : "j"} ${type} ${what} x${n}`);
  for (const [t, kind, what, n] of h.events) console.log(`${min(t)} * ${kind} ${what} x${n}`);
} else {
  console.log(`de ${min(h.from)} à ${min(h.t.at(-1)!)} min : ${h.t.length} relevés, ${h.log.length} actions, ${h.events.length} événements, ${Math.round(JSON.stringify(h).length / 1024)} Ko`);
  const rows = Math.min(Number(flag("rows") ?? 8), h.t.length), ends = Array.from({ length: rows }, (_, i) => Math.round((i + 1) * h.t.length / rows) - 1);
  console.log(`\nfin (min)\t${ends.map((i) => min(h.t[i])).join("\t")}`);
  for (const k of ["people", "idle", "freeBeds", "homeless", "standing", "stopped"] as const) console.log(`${k}\t${ends.map((i) => townAt(h, i)[k]).join("\t")}`);
  const all = Object.keys(h.res).map((id) => [id, seriesOf(h, id)] as const).filter(([id]) => !items || items.includes(id));
  console.log("\nressource : fait/utilisé (par tranche) stock+en route (à la fin de la tranche)");
  for (const [id, list] of all.sort((a, b) => a[0].localeCompare(b[0]))) {
    const cells = ends.map((end, k) => {
      const run = list.slice(k ? ends[k - 1] + 1 : 0, end + 1), last = list[end];
      return `${run.reduce((n, p) => n + p.made, 0)}/${run.reduce((n, p) => n + p.used, 0)} ${last.stock}+${last.moving}`;
    });
    console.log(`${id}\t${cells.join("\t")}`);
  }
  console.log(`\nstocks qui montent sans fin : ${riseText}`);
  for (const w of long) console.log(`attente ${waitText(w)}`);
  console.log(`construit puis détruit (détruits/posés) : ${goneText}`);
}
