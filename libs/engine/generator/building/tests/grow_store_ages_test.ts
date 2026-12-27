/** The four storages, each the one before plus the kinds of its age: any order the player gives grows a sound building. */
import { assert, assertEquals } from "@std/assert";
import type { GrowAnswer } from "../../../game/growTypes.ts";
import { graphConfig } from "../assemble/assemble.ts";
import { checkBuilding, formatBuilding, formatGraph } from "../assemble/conf.ts";
import { grow } from "../grow/grow.ts";
import { storeGraph, storeRecipe } from "../grow/storeGraph.ts";
import { store12Graph, store12Recipe } from "../grow/stores12Graph.ts";
import { kindsUpTo, STORE_KINDS, type StoreAge, unitTiles } from "../grow/storeKinds.ts";

type Grown = Extract<GrowAnswer, { ok: true }>;
const AGES: StoreAge[] = [1, 2, 3, 4];
const REACH = { 1: 12, 2: 15, 3: 18, 4: 21 }, MAX = { 1: 24, 2: 36, 3: 40, 4: 44 };
/** The most units of the large kinds the rules are to allow: more of them than this do not fit in the reach. */
const MOST: Record<string, number> = { timber: 8, strong: 6, barn: 5, market: 6, salt: 4, ware: 4 };
const configs = Object.fromEntries(AGES.map((n) => [n, graphConfig(`grow_store${n}`, storeGraph(n))]));
const HALL = new RegExp(`^(${Object.values(STORE_KINDS).flatMap((k) => k.looks).join("|")})`, "i");

const step = (n: StoreAge, target: string, seed: number, from?: Grown) =>
  grow(configs[n], {
    config: `grow_store${n}`, seed, blocked: [], reach: REACH[n], units: [{ target, bias: "radial", targetFirst: true, steps: 1 }],
    ...(from ? { from: { names: from.names, grown: from.grown, closed: from.closed, done: [] } } : {}),
  });

const around = (k: string) => {
  const [x, y] = k.split(",").map(Number);
  return [`${x},${y - 1}`, `${x + 1},${y}`, `${x},${y + 1}`, `${x - 1},${y}`];
};

/** Each hall kind by turns, a yard for four of them, a thing for five, up to the most units. */
function orders(n: StoreAge, kinds: string[], sort: (a: string, b: string) => number): string[] {
  const things = n === 1 ? ["bench", "well"] : ["relay", "bench", "lamp", "well"], size = Math.floor(MAX[n] * 0.68), out: string[] = [];
  Array.from({ length: size }, (_, i) => kinds[i % kinds.length]).filter((k, i) => Math.floor(i / kinds.length) < (MOST[k] ?? size)).sort(sort).forEach((k, i) => {
    if (i % 4 === 1) out.push("FP");
    out.push(k);
    if (i % 5 === 4) out.push(things[(i - 4) / 5 % things.length]);
  });
  return out;
}

function check(res: Grown, tiles: number, what: string) {
  const named = new Map<string, string[]>();
  for (const [x, y, name] of [...res.grown, ...res.closed]) named.set(`${x},${y}`, [...named.get(`${x},${y}`) ?? [], res.names[name]]);
  const pick = (test: (n: string[]) => boolean) => new Set([...named].filter(([, n]) => test(n)).map(([k]) => k));
  const body = pick((n) => n.some((x) => HALL.test(x))), open = pick((n) => n.every((x) => /^(Yard|Path|Prop|Entry|Way)/.test(x)));
  const gates = pick((n) => n.includes("Entry")), inside = pick((n) => n.some((x) => !/^Prop/.test(x)));
  assertEquals(body.size, tiles, `${what}: every unit has its tiles`);
  const walked = new Set([...gates].slice(0, 1));
  for (const k of walked) for (const n of around(k)) if (open.has(n)) walked.add(n);
  assertEquals(walked.size, open.size, `${what}: all the open ground is walked to`);
  for (const k of open) assert(gates.has(k) || around(k).filter((n) => inside.has(n) || gates.has(n)).length > 1, `${what}: ${k} sticks out alone`);
  const left = new Set(body);
  for (const k of left) {
    const hall = new Set([k]);
    for (const c of hall) for (const n of around(c)) if (left.has(n)) hall.add(n);
    for (const c of hall) left.delete(c);
    assert([...hall].some((c) => around(c).some((n) => walked.has(n))), `${what}: the hall at ${k} is shut in`);
  }
}

Deno.test("each storage graph holds the whole of the one before", () => {
  for (const n of [2, 3, 4] as const) {
    const names = (age: StoreAge) => new Set(storeGraph(age).listFaceKey.map((t) => t.name));
    const now = names(n), layers = Object.keys(storeRecipe(n).layers);
    // the first storage is drawn as it always was, its halls under the name its saves have
    if (n > 2) for (const name of names(n - 1 as StoreAge)) assert(now.has(name), `store${n} lacks ${name}`);
    for (const kind of kindsUpTo(n)) for (const look of STORE_KINDS[kind].looks) assert(layers.includes(look), `store${n} draws ${look}`);
  }
});

Deno.test("the config files of the storages are what storeGraph.ts makes", async () => {
  const root = new URL("../../../../../iso-config/", import.meta.url);
  // those of ages 1 and 2 are written from stores12Graph.ts now, laid out about a court
  for (const n of [3, 4] as const) {
    assertEquals(await Deno.readTextFile(new URL(`generator-building-graph/grow_store${n}.json`, root)), formatGraph(storeGraph(n)));
    assertEquals(await Deno.readTextFile(new URL(`building-config/grow_store${n}.json`, root)), formatBuilding(storeRecipe(n)));
  }
});

Deno.test("the config files of the first two storages are what stores12Graph.ts makes", async () => {
  const root = new URL("../../../../../iso-config/", import.meta.url);
  type Pieces = Record<string, { variants: { assets: { key: string; h: number }[] }[] }>;
  const levels = (kit: string, tile: string) => {
    const { pieces } = JSON.parse(Deno.readTextFileSync(new URL(`asset-building-kit/3d-${kit}.json`, root))) as { pieces: Pieces };
    return Object.values(pieces).flatMap((p) => p.variants).flatMap((v) => v.assets).filter((a) => a.key.startsWith(`3d-${kit}_${tile}_`)).map((a) => a.h);
  };
  for (const n of [1, 2] as const) {
    assertEquals(await Deno.readTextFile(new URL(`generator-building-graph/grow_store${n}.json`, root)), formatGraph(store12Graph(n)));
    assertEquals(await Deno.readTextFile(new URL(`building-config/grow_store${n}.json`, root)), formatBuilding(checkBuilding(store12Recipe(n, levels)).conf));
  }
});

Deno.test("a unit is bigger with its age", () => {
  const sizes = AGES.map((age) => Object.keys(STORE_KINDS).filter((k) => STORE_KINDS[k].age === age).map(unitTiles));
  assertEquals(sizes, [[4], [4, 6, 6], [9, 9, 12], [16, 16, 20]]);
});

for (const n of AGES) {
  Deno.test(`store${n}: any order of the player grows whole, walked to, to its full size`, () => {
    const all = n === 1 ? ["reserve"] : kindsUpTo(n), age = (k: string) => STORE_KINDS[k].age;
    const ways: [string, string[]][] = [
      ["mixed", orders(n, all, () => 0)],
      ["by age", orders(n, all, (a, b) => age(a) - age(b))],
      ["latest first", orders(n, all, (a, b) => age(b) - age(a))],
      ...(n > 1 ? AGES.slice(0, n).map((a): [string, string[]] => [`age ${a} only`, orders(n, all.filter((k) => age(k) === a), () => 0)]) : []),
    ];
    for (const [how, list] of ways) {
      for (const seed of [3, 12]) {
        let res: Grown | undefined, tiles = 0;
        list.forEach((k, i) => {
          const next = step(n, k, seed, res), what = `store${n} ${how} ${seed} #${i} ${k}`;
          assert(next.ok, `${what}: no room`);
          if (res) assertEquals(next.grown.slice(0, res.grown.length), res.grown, `${what}: what stands never moves`);
          if (k in STORE_KINDS) tiles += unitTiles(k);
          check(next, tiles, what);
          res = next;
        });
      }
    }
  });
}

Deno.test("halls turn: inner corners in every storage, whatever the order, and straight halls too", () => {
  const seeds = [1, 2, 3, 4, 5, 6];
  for (const n of AGES) {
    const all = n === 1 ? ["reserve"] : kindsUpTo(n), age = (k: string) => STORE_KINDS[k].age;
    const lists = n === 1 ? [orders(n, all, () => 0)] : [orders(n, all, () => 0), orders(n, all, (a, b) => age(a) - age(b)), orders(n, all, (a, b) => age(b) - age(a))];
    for (const [o, list] of lists.entries()) {
      const counts = seeds.map((seed) => {
        const res = grow(configs[n], { config: `grow_store${n}`, seed, blocked: [], reach: REACH[n], units: list.map((target) => ({ target, bias: "radial" as const, targetFirst: true, steps: 1 })) });
        assert(res.ok);
        return res.closed.filter(([, , name]) => HALL.test(res.names[name]) && !/Top/.test(res.names[name]) && res.names[name].endsWith("CornerInner")).length;
      });
      assert(counts.filter((c) => c > 0).length >= 4, `store${n} order ${o}: inner corners by seed ${counts}`);
      assert(counts.reduce((a, b) => a + b) >= seeds.length, `store${n} order ${o}: inner corners by seed ${counts}`);
    }
  }
});

Deno.test("three units of a kind make one hall, that turns more often than not", () => {
  for (const [n, kind] of [[2, "reserve"], [2, "granary"], [3, "timber"], [4, "market"], [4, "ware"]] as const) {
    let bent = 0, straight = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const res = grow(configs[n], { config: `grow_store${n}`, seed, blocked: [], reach: REACH[n], units: Array.from({ length: 3 }, () => ({ target: kind, bias: "radial" as const, targetFirst: true, steps: 1 })) });
      assert(res.ok);
      const cells = new Set(res.closed.filter(([, , name]) => HALL.test(res.names[name])).map(([x, y]) => `${x},${y}`));
      const hall = new Set([...cells].slice(0, 1));
      for (const k of hall) for (const c of around(k)) if (cells.has(c)) hall.add(c);
      if (hall.size < 3 * unitTiles(kind)) continue;
      const [w, h] = [0, 1].map((i) => new Set([...hall].map((k) => k.split(",")[i])).size);
      if (w * h > hall.size) bent++;
      else straight++;
    }
    assert(bent > straight && straight >= 1, `${kind}: ${bent} turn, ${straight} are straight`);
  }
});

Deno.test("nothing goes round a storage: no fence, no lawn, and the ground ends in an uneven edge", () => {
  for (const n of AGES) {
    const all = n === 1 ? ["reserve"] : kindsUpTo(n), list = orders(n, all, () => 0);
    let runs = 0, tiles = 0;
    for (const seed of [1, 2, 3, 4]) {
      const res = grow(configs[n], { config: `grow_store${n}`, seed, blocked: [], reach: REACH[n], units: list.map((target) => ({ target, bias: "radial" as const, targetFirst: true, steps: 1 })) });
      assert(res.ok);
      assertEquals(res.closed.filter(([, , t]) => /^(Fence|Grass)/.test(res.names[t])).length, 0);
      assertEquals(res.closed.filter(([, , t]) => res.names[t] === "Entry").length, 1, `store${n} ${seed}: one way in`);
      const cells = new Set([...res.grown, ...res.closed].map(([x, y]) => `${x},${y}`)), ground = new Set(res.closed.filter(([, , t]) => res.names[t].startsWith("Way")).map(([x, y]) => `${x},${y}`));
      // the sides of the ground that face the grass, in straight runs
      for (const side of [0, 1, 2, 3]) {
        const edge = new Set([...ground].filter((k) => !cells.has(around(k)[side])));
        for (const k of edge) {
          if (edge.has(around(k)[(side + 1) % 4])) continue;
          let long = 0;
          for (let c = k; edge.has(c); c = around(c)[(side + 3) % 4]) long++;
          runs++, tiles += long;
          assert(long <= 9, `store${n} ${seed}: a straight edge ${long} tiles long at ${k}`);
        }
      }
    }
    assert(tiles / runs < 3, `store${n}: edges ${(tiles / runs).toFixed(1)} tiles long`);
  }
});

Deno.test("what stands on the ground is drawn whole: every slice of its kit", async () => {
  const root = new URL("../../../../../iso-config/asset-building-kit/", import.meta.url);
  for (const n of AGES) {
    for (const [name, tile] of Object.entries(storeRecipe(n).tiles ?? {})) {
      if (!/(On|^(Bench|Well|Lamp)Single)$/.test(name)) continue;
      for (const { assets } of tile.draw!.variants) {
        const [, kit, piece, v] = assets.at(-1)!.key!.match(/^3d-(.+)_(single|single-door)_(\d)_\d$/)!;
        const whole = JSON.parse(await Deno.readTextFile(new URL(`3d-${kit}.json`, root))).pieces[piece].variants[+v].assets;
        assertEquals(assets.filter((a) => a.key!.includes(`${kit}_`)).map((a) => a.key), whole.map((a: { key: string }) => a.key), `store${n} ${name}`);
      }
    }
  }
});
