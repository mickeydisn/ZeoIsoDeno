import { assert, assertEquals } from "jsr:@std/assert@1";
import { repairOf, shortWhy } from "../messages/repair.ts";
import type { BuildingFlow } from "@iso-engine/game/goods/flows.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

const rules = { items: [{ id: "stone", name: "Pierre" }] } as unknown as Rules;
const flow = (code: string | null) => ({ why: code ? { code } : null }) as BuildingFlow;

Deno.test("repair: every reason is told in five words at most", () => {
  for (const code of [null, "crew_short", "no_citizen", "no_relay", "input_empty", "switched_off", "something_new"]) {
    const text = shortWhy(rules, { workshop: { in: [{ id: "stone", n: 1 }] } } as never, flow(code));
    assert(text.split(" ").filter((w) => w !== ":").length <= 5, text);
  }
});

Deno.test("repair: a path missing on the side of the home says so", () => {
  assertEquals(shortWhy(rules, undefined, flow("no_path_home")), "Une hutte sans sentier.");
});

Deno.test("repair: an empty entrance names what is missing", () => {
  assertEquals(shortWhy(rules, { workshop: { in: [{ id: "stone", n: 1 }] } } as never, flow("input_empty")), "Il manque : pierre.");
});

const world = {
  items: [], unlocks: [], ages: [], recipes: [], settings: {},
  builds: [{ id: "hut", age: 1, houses: 2, role: "home", cost: [] }, { id: "post", role: "post", places: 2, cost: [] }],
} as unknown as Rules;
const post = { id: 2, build: "post", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }], store: [], conf: { crew: 1 } } as never;
const home = { id: 1, build: "hut", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }] };
const camp = (citizens: unknown[], placed: unknown[]) => ({ citizens, placed, unlocks: [], age: 1 }) as unknown as GameState;

Deno.test("repair: the label says what the click does", () => {
  const label = (s: GameState, code: string) => repairOf(s, world, { why: { code }, status: "blocked" } as never, post)?.label ?? null;
  assertEquals(label(camp([{ job: null }], [home]), "no_citizen"), "Tracer un sentier");
  assertEquals(label(camp([{ job: 2 }, { job: null }], [home]), "crew_short"), "Ajouter un habitant");
  assertEquals(label(camp([], []), "no_citizen"), "Poser une hutte");
  assertEquals(label(camp([], [home]), "no_citizen"), null); // a bed is empty: somebody is coming
});

Deno.test("repair: no Remplir button from too far, the rules would refuse", () => {
  const rules = { ...world, settings: { tableReach: 4 }, builds: [{ id: "cut", age: 1, workshop: { in: [{ id: "stone", n: 1 }], out: [], inCap: 12 }, cost: [] }] } as unknown as Rules;
  const cut = { id: 3, build: "cut", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }], input: [] } as never;
  const at = (x: number) => repairOf({ citizens: [], placed: [], unlocks: [], age: 1, player: { x, y: 0 }, inventory: { size: 1, slots: [{ id: "stone", n: 5 }] } } as unknown as GameState,
    rules, { why: { code: "input_empty" }, status: "blocked" } as never, cut)?.label ?? null;
  assertEquals(at(1), "Remplir");
  assertEquals(at(30), null);
});

Deno.test("repair: nobody free, one click lends a worker of another building to the one that has none", () => {
  const two = { id: 4, build: "post", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }], store: [] }, one = { id: 5, build: "post", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }], store: [{ id: "wood", n: 8 }] };
  const fix = (jobs: number[]) => repairOf(camp(jobs.map((job) => ({ job })), [home, two, one, post]), world, { why: { code: "crew_short" }, status: "blocked" } as never, post);
  // no bed left: the hut holds two
  assertEquals(fix([4, 4])?.fix, { do: "set", id: 4, set: { crew: 1 } });
  assertEquals(fix([4, 5])?.fix, { do: "set", id: 5, set: { crew: 0 } }); // the one with the most in store
  assertEquals(fix([4, 5])!.label, "Prendre un habitant (post)"); // the name of the rules, when it has one
});

Deno.test("repair: the worker is taken where hands are empty, so he comes at once", () => {
  const carrier = { id: 4, build: "post", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }], store: [] }, idle = { id: 5, build: "post", built: true, x: 0, y: 0, cells: [{ x: 0, y: 0 }], store: [] };
  const s = camp([{ job: 4, carry: { id: "wood", n: 2 } }, { job: 4 }, { job: 5 }], [home, carrier, idle, post]);
  assertEquals(repairOf(s, world, { why: { code: "crew_short" }, status: "blocked" } as never, post)?.fix, { do: "set", id: 5, set: { crew: 0 } });
});

Deno.test("repair: a post far from the village gets a hut, then a reserve beside it; one near the homes a trail", () => {
  const rules = { ...world, builds: [...world.builds, { id: "pile", age: 1, role: "depot", cost: [] }] } as unknown as Rules;
  const at = (id: number, build: string, x: number) => ({ id, build, built: true, x, y: 0, cells: [{ x, y: 0 }], store: [], input: [] });
  const far = at(2, "post", 100), village = at(1, "hut", 0);
  const label = (placed: unknown[], paths: Record<string, string>, citizens: unknown[], post: unknown) =>
    repairOf({ ...camp(citizens, placed), paths } as GameState, rules, { why: { code: "no_path_home" }, status: "blocked" } as never, post as never)?.label ?? null;
  const out = { home: 1, job: null, why: { code: "no_path_home" } };
  assertEquals(label([village, far], {}, [out], far), "Poser une hutte à côté");
  assertEquals(label([village, far, at(3, "hut", 102)], { "101,0": "earth" }, [out, { home: 3, job: null, why: { code: "no_path_depot" } }], far), "Poser une réserve à côté");
  const close = at(2, "post", 10);
  assertEquals(label([village, close], {}, [out], close), "Tracer un sentier");
});

Deno.test("repair: a composed building that stands is opened for the part; not put down yet, it is proposed", () => {
  const rules = { ...world, builds: [
    ...world.builds, { id: "woodpile", age: 1, role: "depot", cost: [] },
    { id: "store", name: "Dépôt", age: 1, cost: [], grows: { max: 9, kinds: [{ id: "reserve", name: "Réserve", cost: [], gives: { capacity: 4 } }] } },
  ] } as unknown as Rules;
  const fix = (placed: unknown[]) => repairOf(camp([], placed), rules, { why: { code: "output_full" }, status: "blocked" } as never, post);
  assertEquals(fix([])?.fix, { do: "build", build: "store" });
  const standing = { id: 9, build: "store", built: true, x: 0, y: 0, cells: [], store: [] };
  assertEquals(fix([standing]), { label: "Dépôt : ajouter « Réserve »", fix: { do: "open", id: 9 } });
});
