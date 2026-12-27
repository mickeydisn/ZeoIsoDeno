/**
 * The growing works and the growing home of age 5: their files are what the code writes, every tile has its picture, and
 * at three sizes one net of ways reaches the court and every house, trade and passage. Pieces of older ages still grow.
 */
import { assert, assertEquals } from "@std/assert";
import { isWayTile } from "../../../game/courts.ts";
import { formatBuilding, formatGraph } from "../assemble/conf.ts";
import { craft5Graph, craft5Recipe } from "../grow/crafts5Graph.ts";
import { CRAFT5_KINDS, CRAFTS5_KINDS } from "../grow/crafts5Kinds.ts";
import { grow } from "../grow/grow.ts";
import { home5Graph, home5Recipe } from "../grow/homes5Graph.ts";
import { HOME5_KINDS, HOMES5_KINDS } from "../grow/homes5Kinds.ts";
import type { SiteKind } from "../grow/researchKinds.ts";
import { cap } from "../grow/researchTiles.ts";
import { BUILDINGS, FILES } from "./buildings.ts";

const root = new URL("../../../../../iso-config/", import.meta.url);
type Pieces = Record<string, { variants: { assets: { key: string; h: number }[] }[] }>;
const pictures = (kit: string) => Object.values((FILES.kits[`3d-${kit}`] as { pieces: Pieces }).pieces).flatMap((p) => p.variants).flatMap((v) => v.assets);
const levels = (kit: string, tile: string) => pictures(kit).filter((a) => a.key.startsWith(`3d-${kit}_${tile}_`)).map((a) => a.h);

/** What a full one holds, in the order it is ordered: every kind of its age, and two of the ages before. */
const SITES: { id: string; court: string; own: Readonly<Record<string, SiteKind>>; kinds: Readonly<Record<string, SiteKind>>; list: string[] }[] = [
  { id: "grow_craft5", court: "Turntable", own: CRAFT5_KINDS, kinds: CRAFTS5_KINDS, list: "hall5,foundry5,hall5,draw5,hall5,rail5,gate5,engine5,hall5,saw5,crane5,boiler5,hall5,compass5,tool5,thing5,hall5,gear5,pulley5,canteen5,hall5,pipe5,map5,thing5,gate5,pot5,crate5,arm5,hall5,forge3,hall5,thing5,paper4".split(",") },
  { id: "grow_home5", court: "Plaza", own: HOME5_KINDS, kinds: HOMES5_KINDS, list: "block5,brick5,gate5,corner5,cafe5,brick5,loft5,thing5,block5,lift5,winter5,brick5,garden5,gate5,block5,thing5,corner5,cab5,loft5,brick5,block5,thing5,corner5,gate5,brick5,block5,garden5,cafe5,loft5,town4,step4".split(",") },
];
const AT = [10, 20];

for (const { id, court, own, kinds, list } of SITES) {
  Deno.test(`${id}: the files are what the code writes, every piece of the age is ordered in the test`, async () => {
    const [graph, recipe] = id === "grow_craft5" ? [craft5Graph(), craft5Recipe(levels)] : [home5Graph(), home5Recipe(levels)];
    assertEquals(await Deno.readTextFile(new URL(`generator-building-graph/${id}.json`, root)), formatGraph(graph));
    assertEquals(await Deno.readTextFile(new URL(`building-config/${id}.json`, root)), formatBuilding(recipe));
    assertEquals(Object.keys(own).filter((k) => !list.includes(k)), []);
  });

  Deno.test(`${id}: every tile has its pictures`, () => {
    const known = new Set(Object.values(FILES.kits).flatMap((k) => Object.values((k as { pieces: Pieces }).pieces)).flatMap((p) => p.variants).flatMap((v) => v.assets).map((a) => a.key));
    for (const t of [...BUILDINGS[id].startTileOptions, ...BUILDINGS[id].listFaceKey]) {
      if (/^(X\d|Grass)/.test(t.name!)) continue;
      const keys = t.variants?.[0]?.assets.map((a) => a.key!) ?? [];
      assert(keys.length && keys.every((k) => known.has(k)), `${t.name}: ${keys}`);
    }
  });

  Deno.test(`${id}: small, medium and full, one net of ways reaches the court and every door`, () => {
    let turns = 0, alone = 0, leaning = 0;
    const leans = Object.keys(own).filter((k) => own[k].how === "lean");
    for (let seed = 1; seed <= 8; seed++) {
      let a: (ReturnType<typeof grow> & { ok: true }) | null = null;
      for (const [n, target] of list.entries()) {
        const r = grow(BUILDINGS[id], { config: id, seed, reach: 27, blocked: [], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }], ...(a ? { from: { names: a.names, grown: a.grown, closed: a.closed, done: [{ kind: "x", n }] } } : {}) });
        assert(r.ok, `${seed}: no room for ${target}, piece ${n + 1}`);
        a = r;
        if (![...AT, list.length].includes(n + 1)) continue;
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
      turns += names.filter((t) => /5(Turn|Fork)4$/.test(t)).length, alone += [...all].filter(([c, t]) => {
        const by = /^([A-Z][a-z]+5)Lone4$/.exec(t), [x, y] = c.split(",").map(Number);
        // nothing joined to it and no trade against it
        return by && kinds[by[1].toLowerCase()]?.how === "hall" && ![-1, 0, 1].some((i) => [[i, 2], [i, -2], [2, i], [-2, i]].some(([u, v]) => leans.some((k) => (all.get(`${x + u},${y + v}`) ?? "").startsWith(`${cap(k)}Lone`))));
      }).length;
    }
    assert(leaning >= 0.69 * 8 * leans.length, `${leaning} of ${8 * leans.length} lean on a hall`);
    assert(turns >= 12, `${turns} corners: only straight rows`);
    assert(alone <= 16, `${alone} houses or halls with nothing against them`);
  });
}
/** The tiles as drawn: what closes it lies over what is grown. */
const cellsOf = (a: ReturnType<typeof grow> & { ok: true }) => new Map([...a.grown, ...a.closed].map(([x, y, t]) => [`${x},${y}`, a.names[t]]));
