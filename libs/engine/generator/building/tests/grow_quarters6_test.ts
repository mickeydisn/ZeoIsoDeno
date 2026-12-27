/**
 * The four quarters of quarters6Kinds.ts (works and homes of age 6, research and storage of ages 5 and 6): their files are
 * what the code writes, every tile has its picture, and at three sizes one net of ways reaches the court and every house,
 * trade and passage, with nothing laid twice; the two of both ages also with their pieces of age 5 alone.
 */
import { assert, assertEquals } from "@std/assert";
import { isWayTile } from "../../../game/courts.ts";
import { formatBuilding, formatGraph } from "../assemble/conf.ts";
import { grow } from "../grow/grow.ts";
import { quarterGraph, quarterRecipe, QUARTERS } from "../grow/quarters6Graph.ts";
import { CRAFT6_KINDS, HOME6_KINDS, openedBy, type QuarterKind, RESEARCH5_KINDS, STORE5_KINDS } from "../grow/quarters6Kinds.ts";
import { CORE_SIZES, type SiteKind } from "../grow/researchKinds.ts";
import { familyOf } from "../grow/siteFamilies.ts";
import { cap } from "../grow/researchTiles.ts";
import { BUILDINGS, FILES } from "./buildings.ts";

const root = new URL("../../../../../iso-config/", import.meta.url);
type Pieces = Record<string, { variants: { assets: { key: string; h: number }[] }[] }>;
const pictures = (kit: string) => Object.values((FILES.kits[`3d-${kit}`] as { pieces: Pieces }).pieces).flatMap((p) => p.variants).flatMap((v) => v.assets);
const levels = (kit: string, tile: string) => pictures(kit).filter((a) => a.key.startsWith(`3d-${kit}_${tile}_`)).map((a) => a.h);

/** What a full one holds, in the order it is ordered: some halls first, so that rows turn, then one before each trade or two that lean on them. `early`: with what age 5 knows. */
const SITES: { id: string; court: string; own: Readonly<Record<string, QuarterKind>>; list: string[]; early?: string[] }[] = [
  { id: "grow_craft6", court: "Loop", own: CRAFT6_KINDS, list: "hall6,hangar6,hall6,dynamo6,silos6,hangar6,wagon6,signal6,hall6,cool6,hangar6,bulb6,gate6,hall6,loco6,mill6,thing6,hangar6,wire6,cannery6,magnet6,canteen6,hall6,battery6,crystal6,hall6,can6,ink6,hangar6,sleeper6,power6,silos6,thing6".split(",") },
  { id: "grow_home6", court: "Lagoon", own: HOME6_KINDS, list: "ring6,wave6,gate6,prow6,bubble6,lift6,ring6,garden6,pods6,wave6,winter6,thing6,twin6,prow6,tram6,gate6,wave6,bistro6,play6,hive6,ring6,thing6,spire6,cinema6,prow6,bubble6,garden6,wave6,thing6,ring6".split(",") },
  { id: "grow_research5", court: "Orrery", own: RESEARCH5_KINDS, list: "study5,press5,light5,study5,calc5,plans5,gate5,study5,palm5,study5,thing5,basin5,read5,thing5,lab6,wire6,lab6,radio6,brain6,lab6,gadget6,lab6,tape6,sky6,volt6,study5,gate5,lab6,gadget6,read5,dome".split(","), early: "study5,press5,light5,study5,calc5,plans5,gate5,study5,palm5,study5,thing5,basin5,read5,thing5,study5,light5,gate5,study5,palm5,thing5".split(",") },
  { id: "grow_store5", court: "Depot", own: STORE5_KINDS, list: "dock5,dock5,dock5,cellar5,relay5,gate5,dock5,sort5,thing5,dock5,iron5,dock5,jar5,load5,scale5,rack6,cold6,rack6,silo6,robot6,rack6,vault6,dock5,freight6,gadget6,rack6,robot6,gate5,relay5,gadget6".split(","), early: "dock5,dock5,dock5,cellar5,relay5,gate5,dock5,sort5,thing5,dock5,iron5,dock5,jar5,load5,scale5,thing5,relay5,gate5,dock5".split(",") },
];
const AT = [10, 20];

for (const { id, court, own, list, early } of SITES) {
  const kinds: Readonly<Record<string, SiteKind>> = QUARTERS[id].site.family.kinds;
  Deno.test(`${id}: the files are what the code writes, every piece of the age is ordered in the test`, async () => {
    const [graph, recipe] = [quarterGraph(id), quarterRecipe(id, levels)];
    assertEquals(await Deno.readTextFile(new URL(`generator-building-graph/${id}.json`, root)), formatGraph(graph));
    assertEquals(await Deno.readTextFile(new URL(`building-config/${id}.json`, root)), formatBuilding(recipe));
    assertEquals(Object.keys(own).filter((k) => !list.includes(k)), []);
    if (early) assertEquals(openedBy(own, 5).filter((k) => !early.includes(k)).concat(early.filter((k) => own[k].opens > 5)), []);
  });

  Deno.test(`${id}: every tile has its pictures`, () => {
    const known = new Set(Object.values(FILES.kits).flatMap((k) => Object.values((k as { pieces: Pieces }).pieces)).flatMap((p) => p.variants).flatMap((v) => v.assets).map((a) => a.key));
    for (const t of [...BUILDINGS[id].startTileOptions, ...BUILDINGS[id].listFaceKey]) {
      if (/^(X\d|Grass)/.test(t.name!)) continue;
      const keys = t.variants?.[0]?.assets.map((a) => a.key!) ?? [];
      assert(keys.length && keys.every((k) => known.has(k)), `${t.name}: ${keys}`);
    }
  });

  for (const [name, list_] of [["small, medium and full", list], ...(early ? [["with age 5 alone", early]] : [])] as [string, string[]][]) Deno.test(`${id}: ${name}, one net of ways reaches the court and every door`, () => {
    const list = list_;
    let turns = 0, alone = 0, leaning = 0;
    const leans = Object.keys(own).filter((k) => own[k].how === "lean" && list.includes(k));
    for (let seed = 1; seed <= 8; seed++) {
      let a: (ReturnType<typeof grow> & { ok: true }) | null = null;
      for (const [n, target] of list.entries()) {
        const r = grow(BUILDINGS[id], { config: id, seed, reach: 27, blocked: [], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }], ...(a ? { from: { names: a.names, grown: a.grown, closed: a.closed, done: [{ kind: "x", n }] } } : {}) });
        assert(r.ok, `${seed}: no room for ${target}, piece ${n + 1}`);
        a = r;
        if (![...AT, list.length].includes(n + 1)) continue;
        const at = a.grown.map(([x, y]) => `${x},${y}`);
        assertEquals(new Set(at).size, at.length, `${seed}, ${n + 1} pieces: a tile laid twice`);
        const say = `${seed}, ${n + 1} pieces`, cells = new Map([...a.grown, ...a.closed].map(([x, y, t]) => [`${x},${y}`, a!.names[t]]));
        const near = (k: string) => { const [x, y] = k.split(",").map(Number); return [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]; };
        const way = new Set([...cells].filter(([, t]) => isWayTile(t)).map(([k]) => k));
        // from the way at the gate, whose sign is the first tile
        const gate = [...cells].find(([, t]) => t === "HouseStart")![0], [gx, gy] = gate.split(",").map(Number);
        const first = [...way].sort((p, q) => { const d = (k: string) => { const [x, y] = k.split(",").map(Number); return Math.abs(x - gx) + Math.abs(y - gy); }; return d(p) - d(q); })[0];
        const seen = new Set([first]);
        for (const k of seen) for (const b of near(k)) if (way.has(b)) seen.add(b);
        assertEquals([...way].filter((k) => !seen.has(k)), [], `${say}: ways apart`);
        // each piece where somebody lives or works, and the court, touches it
        const kindOf = (t: string) => Object.keys(kinds).find((k) => new RegExp(`^${cap(k)}(Lone|End|Line|Turn|Fork)\\d+$`).test(t)) ?? (t.startsWith(`${court}Lone`) ? "court" : "");
        const done = new Set<string>();
        for (const [k, t] of cells) {
          const kind = kindOf(t);
          if (!kind || done.has(k)) continue;
          const hall = kinds[kind]?.how === "hall", [x, y] = k.split(",").map(Number);
          if (hall && !/[a-z]4$/.test(t)) continue;
          const body = new Set(hall ? [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `${x + i},${y + j}`)) : [k]);
          if (!hall) for (const c of body) for (const b of near(c)) if (kindOf(cells.get(b) ?? "") === kind) body.add(b);
          for (const c of body) done.add(c);
          assert([...body].some((c) => way.has(c) || near(c).some((b) => seen.has(b))), `${say}: ${kind} at ${k} has no way`);
        }
      }
      const names = [...cellsOf(a!).values()], all = cellsOf(a!);
      leaning += leans.filter((k) => [...all].some(([c, t]) => t.startsWith(`${cap(k)}Lone`) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => {
        const [x, y] = c.split(",").map(Number), by = /^([A-Z][a-z]+\d)(Lone|End|Line|Turn|Fork)\d$/.exec(all.get(`${x + i},${y + j}`) ?? "");
        return !!by && kinds[by[1].toLowerCase()]?.how === "hall";
      }))).length;
      turns += names.filter((t) => /[56](Turn|Fork)4$/.test(t)).length, alone += [...all].filter(([c, t]) => {
        const by = /^([A-Z][a-z]+[56])Lone4$/.exec(t), [x, y] = c.split(",").map(Number);
        // nothing joined to it and no trade against it
        return by && kinds[by[1].toLowerCase()]?.how === "hall" && ![-1, 0, 1].some((i) => [[i, 2], [i, -2], [2, i], [-2, i]].some(([u, v]) => leans.some((k) => (all.get(`${x + u},${y + v}`) ?? "").startsWith(`${cap(k)}Lone`))));
      }).length;
    }
    assert(leaning >= 0.7 * 8 * leans.length, `${leaning} of ${8 * leans.length} lean on a hall`);
    // the shorter list has fewer halls to turn with
    assert(turns >= 12 * Math.min(1, list.length / 30), `${turns} corners: only straight rows`);
    assert(alone <= 16, `${alone} houses or halls with nothing against them`);
  });
}
/** The tiles as drawn: what closes it lies over what is grown. */
const cellsOf = (a: ReturnType<typeof grow> & { ok: true }) => new Map([...a.grown, ...a.closed].map(([x, y, t]) => [`${x},${y}`, a.names[t]]));

Deno.test("a new quarter starts with its core and takes pieces and its great place; one with its old court still grows", () => {
  const ids = [1, 2, 3, 4, 5, 6].map((n) => `grow_home${n}`).concat([1, 2, 3, 4, 5].map((n) => `grow_research${n}`), "grow_craft4", "grow_craft5", "grow_craft6", "grow_store5");
  for (const id of ids) {
    const { family, age } = familyOf(BUILDINGS[id])!, court = family.courts[age], C = cap(court), size = CORE_SIZES[age];
    const own = Object.keys(family.kinds).filter((k) => k !== court && family.kinds[k].age === age && !["side", "thing"].includes(family.kinds[k].how ?? ""));
    const list = [...Array.from({ length: 6 }, (_, i) => own[i % own.length]), court, own[0]];
    let from: Parameters<typeof grow>[1]["from"];
    for (const [n, target] of list.entries()) {
      const r = grow(BUILDINGS[id], { config: id, seed: 3, reach: 27, blocked: [], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }], ...(from ? { from } : {}) });
      assert(r.ok, `${id}: no room for ${target}, piece ${n + 1}`);
      from = { names: r.names, grown: r.grown, closed: r.closed, done: [{ kind: "x", n: n + 1 }] };
    }
    const count = (start: string) => from!.grown.filter((c) => from!.names[c[2]].startsWith(start)).length;
    assertEquals([count(`Core${age}Lone`), count(`${C}Lone`)], [size.w * size.d, 25], id);

    // a save of before: the gate at the north of the court of five by five
    const names = ["HouseStart", ...Array.from({ length: 25 }, (_, i) => `${C}Lone${i}`)];
    const grown = names.map((_, i): [number, number, number, number, number] => i ? [-3 + (i - 1) % 5, 3 + Math.floor((i - 1) / 5), i, 0, 0] : [0, 0, 0, 0, 0]);
    const old = grow(BUILDINGS[id], { config: id, seed: 3, reach: 27, blocked: [], units: [{ target: own[0], bias: "radial", targetFirst: true, steps: 1 }], from: { names, grown, closed: [], done: [] } });
    assert(old.ok && old.grown.length > grown.length, `${id}: the old one does not grow`);
    assert(!old.names.some((n) => n.startsWith("Core")), id);
    // its walk is where it was: nothing built on it
    const walk = (x: number, y: number) => x >= -4 && x <= 2 && y >= 2 && y <= 8 && (x === -4 || x === 2 || y === 2 || y === 8);
    assert(!old.grown.slice(grown.length).some(([x, y]) => walk(x, y)), `${id}: built on the walk`);
  }
});
