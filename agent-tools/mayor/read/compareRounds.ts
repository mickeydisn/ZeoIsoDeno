/**
 * Two rounds side by side: the minute each age is reached, then people, buildings and age at some minutes of the game.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/compareRounds.ts <round> <older round> [--at=<minute>,...]
 * Prints two markdown tables in French, read from etapes.jsonl and suivi.jsonl of each town; no game is played.
 */
import { basename, resolve } from "jsr:@std/path";
import { flag, mdTable, mean, median, positional, townFolders } from "../common.ts";
import { read, type Step } from "../journals.ts";

interface Sample {
  t: number;
  age: number;
  hab: number;
  bati?: number;
}
/** A sample this long after the asked minute, at most, stands for it. */
const NEAR = 5;

const folders = positional().map((f) => resolve(f));
if (folders.length !== 2) throw new Error("compareRounds.ts <round> <older round> [--at=<minute>,...]");
const minutes = (flag("at") ?? "120,240,360,480").split(",").map(Number);
const rounds = folders.map((folder) => ({
  name: basename(folder),
  towns: townFolders(folder).map((town) => ({
    town,
    steps: read<Step>(`${folder}/${town}/etapes.jsonl`).filter((s) => s.sort === "age"),
    samples: read<Sample>(`${folder}/${town}/suivi.jsonl`).filter((l) => typeof l.hab === "number"),
  })),
}));

const one = (n: number) => (Math.round(10 * n) / 10).toString().replace(".", ",");
const of = (values: number[], f: (x: number[]) => number) => values.length ? one(f(values)) : "–";
const missing = new Set<string>();

const ages = [2, 3, 4, 5, 6, 7].flatMap((age) =>
  rounds.map((r) => {
    const reached = r.towns.flatMap((c) => c.steps.find((s) => Number(s.id) === age)?.t ?? []);
    for (const c of r.towns) {
      if (!c.steps.some((s) => Number(s.id) === age) && (c.samples.at(-1)?.age ?? 0) >= age) {
        missing.add(`${r.name}/${c.town} : âge ${age} atteint mais sans minute (etapes.jsonl)`);
      }
    }
    return [age, r.name, of(reached, mean), of(reached, median), `${reached.length}/${r.towns.length}`];
  })
);

const moments = minutes.flatMap((minute) =>
  rounds.map((r) => {
    const found = r.towns.flatMap((c) => {
      const s = c.samples.find((l) => l.t >= minute && l.t < minute + NEAR);
      if (!s) missing.add(`${r.name}/${c.town} : pas de relevé à la minute ${minute} (suivi.jsonl finit à ${one(c.samples.at(-1)?.t ?? 0)})`);
      else if (s.bati === undefined) missing.add(`${r.name}/${c.town} : pas de compte des bâtiments à la minute ${minute}`);
      return s ?? [];
    });
    const built = found.flatMap((s) => s.bati ?? []);
    return [minute, r.name, of(found.map((s) => s.hab), mean), of(built, mean), of(found.map((s) => s.age), mean), `${found.length}/${r.towns.length}`];
  })
);

console.log(`# ${rounds[0].name} contre ${rounds[1].name}\n`);
console.log(`## Arrivée à chaque âge (minute de jeu)\n\n${mdTable(["Âge", "Tournée", "Moyenne", "Médiane", "Villes arrivées"], ages)}\n`);
console.log(`## Aux minutes demandées (moyenne des villes relevées)\n\n${mdTable(["Minute", "Tournée", "Habitants", "Bâtiments", "Âge", "Villes relevées"], moments)}`);
if (missing.size) console.log(`\n## Chiffres manquants\n\n${[...missing].map((m) => `- ${m}`).join("\n")}`);
