/**
 * A growing building of a save whose graph is another one now (`grow_stone`: stone house tiles, then halls of its
 * own): its tiles mean nothing to the generator any more. It is grown again from its units, in one go, at the same
 * place; its goods, its cells and its settings stay as they are until the generator answered.
 *
 *   convertGrown (older save) -> `grow.redo` -> stepRedo asks the page once -> redoDone takes the whole building
 *
 * A house taken out of the game (`grow_timber`, `grow_colombage`) becomes the quarter that replaces it, with at least as
 * many beds: it is grown again in the same way, as cabins or wings.
 *
 * A storage of a save that still has its fence loses it at once (`dropFence`): nothing is asked, nothing else moves.
 *
 * Pure.
 */
import type { Ctx } from "./ctx.ts";
import { isCourtTarget } from "./growTypes.ts";
import type { GrowAnswer, GrowCell, GrowsDef, GrowState } from "./growTypes.ts";
import { askOf, askUnits, clearPlants, defOf, fits, growCost, growsOf, kindOf, merged, setCells, stowStacks, takeTiles, tuneParts, unitsOf, sown } from "./growing.ts";
import { growSequence } from "./growRemove.ts";
import { capacityOf, itemAge } from "./levels.ts";
import type { GameState, Placed, Rules } from "./types.ts";
import { release } from "./leaving.ts";
import { stockTotal } from "./piles.ts";

/** The grounds of what was laid tile by tile: the quarters made of small buildings have none of them. */
const OLD_GROUND = ["PathIn", "YardIn", "Prop", "Entry", "HouseStartOn", "Goods1"];
/** The trades of the camp and the farm were blocks two by two (`<Trade>Lone0…3`): now houses two tiles wide. */
const BLOCKS = /^(Gatherer|Stonepicker|Fibrepicker|Rootpicker|Hunter|Trapper|Flaxpicker|Nursery|Kitchen|Smokehouse|Henhouse|Stable|Goat|Sheep|Reaper|Sower)Lone\d$/;
/** The workshops of ages 2 and 3 were such blocks too, in their own quarters and, named with their age, in the later ones. */
const blocks = (trades: string): RegExp => new RegExp(`^(${trades})Lone\\d$`);
const WORKSHOPS: Readonly<Record<string, RegExp>> = {
  grow_craft2: blocks("Carpenter|Ropewalk|Stonecutter|Engraver|Loom|Kiln|Grinder|Tarpit|Smelter"),
  grow_craft3: blocks("Smelter|Alchemist|Forge|Framer|Bakery"),
  ...Object.fromEntries(["grow_craft4", "grow_craft5", "grow_craft6"].map((id) => [id, blocks("(Carpenter|Ropewalk|Stonecutter|Engraver|Loom|Kiln|Grinder|Tarpit|Smelter)2|(Smelter|Alchemist|Forge|Framer|Bakery)3")])),
};
/** The huts of the homes were blocks of their own size (`HutLone4`): now houses two tiles wide. */
const HUTS = /^(Hut|Oval|Twin|Longhut)Lone\d+$/;
/** By build: what tells a building of the graph of before, and what its kinds became. */
const REMADE: Record<string, { old: (names: readonly string[]) => boolean; kinds: Record<string, string> }> = {
  // a stone storage of today has no `PathIn` either, but a core
  grow_stone: { old: (names) => !names.includes("PathIn") && !names.some((n) => /^(Core3|Storeyard3)Lone/.test(n)), kinds: { rooms: "strong", wing: "timber", tall: "barn" } },
  ...Object.fromEntries(["grow_craft1", "grow_craft2", "grow_craft3", "grow_store1", "grow_store2"].map((id) => [id, { old: (names: readonly string[]) => names.some((n) => OLD_GROUND.includes(n)), kinds: {} }])),
  ...Object.fromEntries(["grow_harvest1", "grow_farm2"].map((id) => [id, { old: (names: readonly string[]) => names.some((n) => OLD_GROUND.includes(n) || BLOCKS.test(n)), kinds: {} }])),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`grow_home${n}`, { old: (names: readonly string[]) => names.some((x) => HUTS.test(x)), kinds: {} }])),
  // the later quarters never had the older grounds; this list comes last: it takes over grow_craft2 and grow_craft3
  ...Object.fromEntries(Object.entries(WORKSHOPS).map(([id, re]) => [id, { old: (names: readonly string[]) => names.some((n) => re.test(n) || (/craft[23]$/.test(id) && OLD_GROUND.includes(n))), kinds: {} }])),
};

/** The units of before as units of today: no kind above its limit, and places enough for what lies inside. */
function unitsToday(rules: Rules, p: Placed, g: GrowsDef, kinds: Record<string, string>): string[] {
  const last = g.tiers?.at(-1)?.most ?? {}, halls = [...new Set(Object.values(kinds))], units: string[] = [];
  const count = (id: string) => units.filter((k) => k === id).length, open = (id: string) => units.length < g.max && count(id) < (last[id] ?? g.max);
  for (const u of unitsOf(p.grow!.done)) {
    const want = kinds[u] ?? u;
    const to = kindOf(g, want) && open(want) ? want : kinds[u] && halls.find(open);
    if (to) units.push(to);
  }
  const at = () => ({ ...p, grow: { ...p.grow!, done: merged(units) } }), def = defOf(rules, p.build);
  // room for the goods: first for the age most in want of places
  while (capacityOf(def, at()) < stockTotal(p)) {
    const places = (age: number) => (def?.storeAge === age ? def.capacity ?? 0 : 0) + units.reduce((n, k) => n + (kindOf(g, k)?.gives?.storeAge === age ? kindOf(g, k)!.gives!.capacity ?? 0 : 0), 0);
    const lack = (age = 0) => p.store.reduce((n, x) => n + (itemAge(rules, x.id) === age ? x.n : 0), 0) - places(age);
    const court = g.kinds.find((k) => isCourtTarget(k.target));
    const yards = court ? count(court.id) : 0, held = g.kinds.filter((k) => k.perYard).reduce((n, k) => n + count(k.id), 0);
    const best = g.kinds.filter((k) => k.gives?.capacity && open(k.id)).sort((a, b) => lack(b.gives!.storeAge) - lack(a.gives!.storeAge) || b.gives!.capacity! - a.gives!.capacity!)[0];
    if (!best) break;
    if (court && best.perYard && held >= best.perYard * (1 + yards) && open(court.id)) units.push(court.id);
    else units.push(best.id);
  }
  // in an order the rules allow; what they never allow keeps its place at the end
  const { order, left } = growSequence(g, units);
  return [...order, ...left];
}

/** The houses that are no more: the quarter in their place, the beds of each old unit, its home piece and what stands for the yards. */
const RETIRED: Record<string, { to: string; beds: Record<string, number>; home: string; things: string[] }> = {
  grow_timber: { to: "grow_home2", beds: { rooms: 1, wing: 2, tall: 3 }, home: "cabin2", things: ["thing2", "shed2", "patch"] },
  grow_colombage: { to: "grow_home3", beds: { rooms: 2, wing: 4, tall: 7, stone: 5 }, home: "wing3", things: ["thing3", "shed2", "patch"] },
};

/** An order on its way gives its pieces back. */
function refundOrder(p: Placed, grow: GrowState): void {
  for (const x of [...grow.order?.got ?? [], ...grow.order?.paid?.flat() ?? []]) {
    const slot = p.input.find((y) => y.id === x.id);
    if (slot) slot.n += x.n;
    else p.input.push({ ...x });
  }
}

/** Grown again from `redo`: its units count at once, so people and goods never see a smaller building. */
function regrow(p: Placed, redo: string[]): void {
  const grow = p.grow!;
  p.grow = { seed: grow.seed, level: grow.level, ...(grow.flag ? { flag: grow.flag } : {}), ...(grow.base ? { base: grow.base } : {}), names: [], grown: [], closed: [], done: merged(redo), cuts: (grow.cuts ?? 0) + 1, redo };
  refundOrder(p, grow);
}

/** A house the rules no longer have becomes its quarter: as few homes as hold its beds, then a few things for its yards. */
function rehouse(p: Placed, rules: Rules): void {
  const old = RETIRED[p.build];
  if (!old || defOf(rules, p.build)) return;
  const g = defOf(rules, old.to)?.grows, grow = p.grow;
  if (!g) return;
  p.build = old.to;
  if (!grow) return;
  // nothing stands yet: the quarter grows its start as a new one would
  if (!grow.grown.length && !grow.done.length) {
    refundOrder(p, grow);
    delete grow.order;
    return;
  }
  const units = unitsOf(grow.done), beds = units.reduce((n, u) => n + (old.beds[u] ?? 0), 0);
  const homes = Math.min(g.max, Math.ceil(beds / kindOf(g, old.home)!.gives!.beds!));
  const things = Math.min(units.filter((u) => u === "yard").length, old.things.length, g.max - homes);
  regrow(p, [...Array<string>(homes).fill(old.home), ...old.things.slice(0, things)]);
}

/** The storages still laid tile by tile, whose fence is no more. */
const UNFENCED = ["grow_stone", "grow_store4"];

/** The fence goes, and the grass and the trees only it held: their tiles are free. Its first gate stays as the start of the way in. */
function dropFence(p: Placed): void {
  const g = p.grow!, name = (c: GrowCell) => g.names[c[2]];
  // the storages of today name the start of their way in
  if (g.names.includes("Entry") || !g.names.some((n) => /^Fence/.test(n))) return;
  const gate = g.closed.find((c) => name(c) === "FenceGate"), left = g.closed.filter((c) => c === gate || !/^(Fence|Grass$)/.test(name(c)));
  const entry = g.names.push("Entry") - 1;
  const about = new Set([...g.grown, ...left.filter((c) => name(c) !== "Tree")].map((c) => `${c[0]},${c[1]}`));
  g.closed = left.filter((c) => name(c) !== "Tree" || [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([x, y]) => about.has(`${c[0] + x},${c[1] + y}`)))
    .map((c): GrowCell => c === gate ? [c[0], c[1], entry, c[3], 0] : c);
  g.cuts = (g.cuts ?? 0) + 1;
  setCells(p);
}

/** An older save: the removed houses become quarters, the fences of the storages go, the buildings whose graph changed wait to be grown again. */
export function convertGrown(s: GameState, rules: Rules): void {
  for (const p of s.placed) {
    rehouse(p, rules);
    const to = REMADE[p.build], grow = p.grow, g = to && grow && growsOf(rules, p);
    if (!g || !grow!.grown.length || !to.old(grow!.names)) continue;
    regrow(p, unitsToday(rules, p, g, to.kinds));
  }
  for (const p of s.placed) if (UNFENCED.includes(p.build) && p.grow?.grown.length) dropFence(p);
}

/** Asks the page for the whole building, once. */
export function stepRedo(c: Ctx, p: Placed): void {
  const grow = p.grow!, g = growsOf(c.rules, p)!;
  if (grow.asked) return;
  grow.asked = true;
  p.input = stowStacks(c, p.input).left;
  c.events.push({ type: "growReady", id: p.id, ask: { ...askOf(c, p), units: askUnits(g, grow.redo!) } });
}

/** Its parts stand where their units now are; one whose units all found no room closes. */
function reseat(c: Ctx, p: Placed, kept: { kind: string; cells: GrowCell[] }[]): void {
  const closed = new Set<Placed>();
  for (const q of c.s.placed.filter((q) => q.part?.of === p.id)) {
    const own = kept.filter((k) => k.kind === q.part!.kind), cells = own.flatMap((k) => k.cells).map((t) => ({ x: p.x + t[0], y: p.y + t[1] }));
    if (!own.length) {
      closed.add(q);
      continue;
    }
    q.part!.n = own.length;
    q.cells = cells, q.x = cells[0].x, q.y = cells[0].y;
  }
  if (!closed.size) return;
  c.s.placed = c.s.placed.filter((q) => !closed.has(q));
  for (const z of c.s.citizens) if ([...closed].some((q) => q.id === z.job)) release(c, z);
}

/** The generator's answer: the building as it stands from now on. A unit that found no room gives its price back. */
export function redoDone(c: Ctx, p: Placed, answer: GrowAnswer): void {
  const grow = p.grow!, g = growsOf(c.rules, p)!, redo = grow.redo!;
  // nothing can stand there: it stays as it is, asked again when the game is read again
  if (!answer?.ok) return;
  if (!fits(c, p, answer)) {
    // a neighbour grown again at the same time took the ground first: asked again with that neighbour in place
    grow.tries = (grow.tries ?? 0) + 1;
    if (grow.tries < 6) delete grow.asked;
    return;
  }
  const cells = redo.map((_, i): GrowCell[] => answer.steps.flatMap((t) => t.unit === i ? [t.cell] : []));
  const kept = redo.flatMap((kind, i) => cells[i].length ? [{ kind, cells: cells[i] }] : []);
  const lost = redo.filter((_, i) => !cells[i].length);
  delete grow.redo;
  delete grow.asked;
  delete grow.tries;
  if (answer.gate !== undefined && answer.gate >= 0 && answer.gate < 4) grow.gate = answer.gate;
  takeTiles(c, p, answer);
  const plots = kept.flatMap((k) => kindOf(g, k.kind)?.gives?.grove ? k.cells : []).map((t): [number, number] => [t[0], t[1]]);
  if (plots.length) grow.grove = sown(grow, plots);
  reseat(c, p, kept);
  grow.done = merged(kept.map((k) => k.kind));
  grow.tiles = kept.map((k) => k.cells.length);
  grow.cuts = (grow.cuts ?? 0) + 1;
  grow.seats = kept.flatMap((k): [string, number, number][] => kindOf(g, k.kind)?.seats ? [[k.kind, k.cells[0][0], k.cells[0][1]]] : []);
  if (lost.length) {
    for (const x of stowStacks(c, growCost(g, merged(lost), [], p.grow!.price), p).left) p.input.push(x);
  }
  clearPlants(c, p);
  tuneParts(c, p);
  c.events.push({ type: "grown", id: p.id, refunded: [] });
}
