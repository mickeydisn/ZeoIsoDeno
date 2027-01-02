/**
 * Distances along the production chains of saved towns: each workshop block to the nearest block that makes each of its inputs.
 *   deno run -A --no-check agent-tools/mayor/read/chainDistances.ts <round>... [--save=fin.json] [--items] [--json] [--since=age4.json [--base=<round>]]
 * A line a town: `loin` tiles a link, `mieux` if blocks swapped quarters, `sur place` same quarter; `--since`: new blocks only.
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { CITY, SPREAD } from "../../../libs/engine/game/mayor/place/landConfig.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { exists, flag, mdTable, mean, median, positional, readState, townFolders } from "../common.ts";

const rounds = positional(), save = flag("save") ?? "fin.json", since = flag("since"), base = flag("base");
if (!rounds.length) throw new Error("chainDistances.ts <round>...");
const rules = await playRules(), defs = new Map(rules.builds.map((b) => [b.id, b]));
const rows: (string | number)[][] = [], items = new Map<string, { n: number; now: number; best: number }>(), json: unknown[] = [];

interface Block { q: Placed; quarter: Placed; kind: string; in: string[]; out: string[]; x: number; y: number; moves: boolean }

for (const round of rounds) {
  const lands = townFolders(round);
  for (const town of lands) {
    if (!exists(`${round}/${town}/${save}`)) continue;
    const s = readState(`${round}/${town}/${save}`)!;
    const byId = new Map(s.placed.map((q) => [q.id, q]));
    const had = new Set(since ? readState(`${base ?? round}/${town}/${since}`)!.placed.map((q) => q.id) : []);
    const edge = CITY + Math.max(0, s.age - 3) * SPREAD;
    const blocks: Block[] = s.placed.flatMap((q) => {
      const d = defs.get(q.build), quarter = q.part ? byId.get(q.part.of) : undefined;
      if (!q.built || !quarter || !d || !(d.workshop || d.extractor) || Math.hypot(quarter.x - 2, quarter.y - 2) > edge) return [];
      return [{ q, quarter, kind: q.part!.kind, in: d.workshop?.in.map((i) => i.id) ?? [], out: d.workshop?.out.map((i) => i.id) ?? [d.extractor!.item].flat(), x: q.x, y: q.y, moves: !!d.workshop }];
    });
    const makers = new Map<string, Block[]>();
    for (const b of blocks) for (const o of b.out) (makers.get(o) ?? makers.set(o, []).get(o)!).push(b);
    const links = blocks.filter((b) => !had.has(b.q.id)).flatMap((b) => b.in.filter((i) => makers.has(i)).map((item) => ({ b, item })));
    const dist = (a: Block, b: Block) => Math.hypot(a.x - b.x, a.y - b.y);
    const length = (l: { b: Block; item: string }) => Math.min(...makers.get(l.item)!.map((m) => dist(m, l.b)));
    const total = () => links.reduce((n, l) => n + length(l), 0);
    const now = links.map(length), local = links.filter((l) => makers.get(l.item)!.some((m) => m.quarter === l.b.quarter)).length;

    // swaps between two workshop blocks whose quarters can each grow the other's piece, without one more trade in either
    const kinds = (quarter: Placed) => new Set(defs.get(quarter.build)!.grows!.kinds.map((k) => k.id));
    const can = new Map(blocks.map((b) => [b.quarter, kinds(b.quarter)]));
    const trades = (quarter: Placed) => new Set(blocks.filter((b) => b.quarter === quarter).map((b) => b.kind)).size;
    const most = new Map(blocks.map((b) => [b.quarter, trades(b.quarter)]));
    const swap = (a: Block, b: Block) => {
      [a.x, a.y, a.quarter, b.x, b.y, b.quarter] = [b.x, b.y, b.quarter, a.x, a.y, a.quarter];
    };
    const movable = blocks.filter((b) => b.moves && !had.has(b.q.id));
    let least = total();
    for (let pass = 0, better = true; better && pass < 20; pass++) {
      better = false;
      for (let i = 0; i < movable.length; i++) {
        for (let j = i + 1; j < movable.length; j++) {
          const a = movable[i], b = movable[j];
          if (a.quarter === b.quarter || a.kind === b.kind || !can.get(b.quarter)!.has(a.kind) || !can.get(a.quarter)!.has(b.kind)) continue;
          swap(a, b);
          const n = trades(a.quarter) <= most.get(a.quarter)! && trades(b.quarter) <= most.get(b.quarter)! ? total() : Infinity;
          if (n < least - 1e-6) least = n, better = true;
          else swap(a, b);
        }
      }
    }
    const best = links.map(length);
    links.forEach((l, i) => {
      const it = items.get(l.item) ?? items.set(l.item, { n: 0, now: 0, best: 0 }).get(l.item)!;
      it.n++, it.now += now[i], it.best += best[i];
    });
    const name = `${round.split("/").at(-1)}/${town}`;
    json.push({ name, age: s.age, links: links.length, now: mean(now), median: median(now), best: mean(best), local });
    rows.push([name, s.age, links.length, mean(now).toFixed(1), median(now).toFixed(0), mean(best).toFixed(1), `${Math.round(100 * local / (links.length || 1))} %`, `${Math.round(100 * now.filter((d) => d > 50).length / (links.length || 1))} %`]);
  }
}
if (Deno.args.includes("--json")) console.log(JSON.stringify(json));
else {
  console.log(mdTable(["ville", "âge", "liens", "loin", "médiane", "mieux", "sur place", "> 50 cases"], rows));
  const col = (i: number) => mean(rows.map((r) => parseFloat(String(r[i]))));
  console.log(`\nMoyenne : loin ${col(3).toFixed(1)} · mieux ${col(5).toFixed(1)} · sur place ${col(6).toFixed(0)} % · plus de 50 cases ${col(7).toFixed(0)} %`);
  if (Deno.args.includes("--items")) console.log("\n" + mdTable(["bien", "liens", "loin", "mieux"], [...items].sort((a, b) => (b[1].now - b[1].best) - (a[1].now - a[1].best)).slice(0, 15).map(([id, v]) => [id, v.n, (v.now / v.n).toFixed(0), (v.best / v.n).toFixed(0)])));
}
