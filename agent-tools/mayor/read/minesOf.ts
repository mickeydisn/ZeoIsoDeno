/**
 * The quarters of mines of saved towns: how far each stands from what it digs, what it dug, what it could dig.
 *   deno run -A --no-check agent-tools/mayor/read/minesOf.ts <round> [--save=fin.json] [--json]
 * `voie`: tiles from the start to its nearest mine; `cases`: tiles it takes; `gisements`: heaps of deposit in its
 * reach, all goods; `à portée`: those within 9 tiles of its start.
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import type { Point } from "../../../libs/engine/game/types.ts";
import { flag, positional, readState } from "../common.ts";

const [round] = positional(), save = flag("save") ?? "fin.json", NEAR = 9;
if (!round) throw new Error("minesOf.ts <round>");
const rules = await playRules(), def = (id: string) => rules.builds.find((b) => b.id === id);
const lands: Record<string, string> = JSON.parse(Deno.readTextFileSync(`${round}/cartes.json`));
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Tiles that touch, or nearly, are one heap. */
function heaps<T extends Point>(tiles: T[]): T[][] {
  const left = [...tiles], out: T[][] = [];
  while (left.length) {
    const heap = [left.pop()!];
    for (const at of heap) for (let i = left.length - 1; i >= 0; i--) if (far(at, left[i]) <= 3) heap.push(...left.splice(i, 1));
    out.push(heap);
  }
  return out;
}

const rows: Record<string, string | number>[] = [];
for (const town of Object.keys(lands)) {
  let s;
  try {
    s = readState(`${round}/${town}/${save}`)!;
  } catch {
    continue;
  }
  const world = realWorld(rules, undefined, undefined, lands[town]);
  for (const q of s.placed) {
    const g = def(q.build)?.grows;
    if (!g?.kinds.some((k) => k.near === "ore")) continue;
    const mines = s.placed.filter((x) => x.part?.of === q.id && def(x.build)?.extractor && g.kinds.find((k) => k.id === x.part!.kind)?.near === "ore");
    const items = new Set(g.kinds.flatMap((k) => k.near === "ore" ? def(k.gives!.work!.build)!.extractor!.item : []));
    const seams = world.around(q.x, q.y, g.reach * 1.42).filter((t) => t.item !== undefined && items.has(t.item) && world.view.amount?.(t.x, t.y) !== undefined && Math.max(Math.abs(t.x - q.x), Math.abs(t.y - q.y)) <= g.reach);
    const list = heaps(seams), units = q.grow!.done;
    rows.push({
      ville: town, id: q.id, niveau: q.level ?? 1, centre: Math.round(far(q, { x: 2, y: 2 })),
      voie: mines.length ? Math.round(Math.min(...mines.flatMap((m) => m.cells.map((c) => far(c, q))))) : -1,
      cases: q.cells.length, cours: units.find((u) => u.kind === "yard")?.n ?? 0,
      mines: units.filter((u) => g.kinds.find((k) => k.id === u.kind)?.near === "ore").map((u) => `${u.kind}${u.n > 1 ? `×${u.n}` : ""}`).join(" ") || "aucune",
      nmines: units.filter((u) => g.kinds.find((k) => k.id === u.kind)?.near === "ore").reduce((n, u) => n + u.n, 0),
      autres: units.filter((u) => u.kind !== "yard" && g.kinds.find((k) => k.id === u.kind)?.near !== "ore").map((u) => `${u.kind}${u.n > 1 ? `×${u.n}` : ""}`).join(" "),
      gisements: list.length, proches: list.filter((h) => h.some((t) => far(t, q) <= NEAR)).length,
      biens: [...new Set(seams.map((t) => t.item))].join(" "),
      reste: Math.round(seams.reduce((n, t) => n + Math.max(0, world.view.amount!(t.x, t.y)! - (s.hits[`${t.x},${t.y}`] ?? 0)), 0)),
    });
  }
}
if (Deno.args.includes("--json")) console.log(JSON.stringify(rows));
else {
  const cols = Object.keys(rows[0] ?? {});
  console.log(cols.join("\t"));
  for (const r of rows) console.log(cols.map((c) => r[c]).join("\t"));
  const with_ = rows.filter((r) => Number(r.nmines) > 0), mid = (c: string, l = with_) => l.map((r) => Number(r[c])).sort((a, b) => a - b)[l.length >> 1];
  console.log(`${rows.length} quartiers, ${rows.length - with_.length} sans mine ; médianes : voie ${mid("voie")}, cours ${mid("cours")}, mines ${mid("nmines")}, gisements à portée ${mid("gisements")} ; une seule mine : ${with_.filter((r) => r.nmines === 1).length}`);
}
