/** The monorail drawn in game-iso2: its labels, the track, the cars, the signals. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { MONORAIL } from "../../../libs/engine/generator/voxelBuilding/kits/monorailKit.ts";
import { MONO_DRAWINGS, type MonoKit, monoSlices } from "../../../libs/engine/registry/monoLabels.ts";
import type { MonoTile, MonoTrain, Side } from "../../../libs/engine/game/mono/types.ts";
import { back, CAR_SPACE, pointOn } from "../../../libs/engine/game/mono/shape.ts";
import { Gliders } from "../web/js/play/network/motion.ts";
import { type MonoState, MonoThings, signalThings, stationThings, tileDrawings, turned } from "../web/js/play/network/mono.ts";
import { carPlace, MonoTrainThings, POSES } from "../web/js/play/network/monoTrains.ts";

const tile = (h: number, ...sides: Side[]): MonoTile => ({ h, links: sides.reduce((m: number, s) => m | 1 << s, 0) });
const climb = (h: number): MonoTile => ({ ...tile(h, 0, 2), up: 0 });
const state = (track: Record<string, MonoTile>, signals = {}): MonoState =>
  ({ paths: {}, mono: { track, signals, stations: [], trains: [] } }) as unknown as MonoState;
const names = (s: MonoState, key: string) => tileDrawings(s, key, 0).map((d) => `${d.kit}/${d.name}@${d.r}+${d.up}`);
const flat = { level: () => 0 };

Deno.test("the table of names is the kit's, with the slices of the sheets", async () => {
  assertEquals(Object.keys(MONO_DRAWINGS).sort(), Object.keys(MONORAIL).sort());
  for (const [kit, list] of Object.entries(MONORAIL)) {
    assertEquals(MONO_DRAWINGS[kit as MonoKit].split(" ").map((e) => e.split(":")[0]), list.map(([n]) => n), kit);
    const conf = JSON.parse(await Deno.readTextFile(new URL(`../../../iso-config/asset-manager/3d-monorail_${kit}.json`, import.meta.url)));
    const sheet = conf.images.map((i: { label: string }) => i.label).sort();
    assertEquals(list.flatMap(([n]) => monoSlices(kit as MonoKit, n).map((s) => s.label)).sort(), sheet, kit);
  }
});

Deno.test("a staircase of turns is a diagonal run", () => {
  const s = state({ "0,0": tile(0, 2, 0), "1,0": tile(0, 2, 1), "1,1": tile(0, 3, 0), "2,1": tile(0, 2, 1), "2,2": tile(0, 3, 0), "3,2": tile(0, 2, 0) });
  assertEquals(["1,1", "2,1"].map((k) => tileDrawings(s, k, 0)[0].name), ["diagonale", "diagonale"]);
  assert(tileDrawings(s, "1,0", 0)[0].name.startsWith("raccord"));
});

Deno.test("three climbs go from the ground to the deck, then the pylons", () => {
  const s = state({ "0,0": tile(0, 0), "1,0": climb(0), "2,0": climb(1), "3,0": climb(2), "4,0": tile(3, 2, 0), "5,0": tile(4, 2, 0) });
  assertEquals(["1,0", "2,0", "3,0"].map((k) => names(s, k)[0]), ["sol/rampe_1@0+0", "sol/rampe_2@0+0", "sol/rampe_3@0+0"]);
  assertEquals([names(s, "4,0"), names(s, "5,0")], [["voie/droite@0+0"], ["voie/droite@0+1"]]);
  // a pylon on every third tile
  assertEquals(names(state({ "3,0": tile(4, 2, 0) }), "3,0"), ["pylones/droite_haute_1@0+0"]);
});

Deno.test("the middle of every car falls on the line, whatever its drawing", () => {
  // where the kit really draws a car: the middle of the places of its primitives
  const drawn: Record<string, [number, number]> = { montee: [0, 0] };
  // (on a climb the pitch leans the roof back: the foot stays at the middle of the tile)
  for (const pose of Object.keys(POSES).filter((p) => p !== "montee")) {
    const pts = MONORAIL.trains.find(([n]) => n === `wagon_${pose}`)![1]().map((p) => (p as { pos?: number[] }).pos ?? [0, 0]);
    drawn[pose] = [0, 1].map((i) => (Math.min(...pts.map((p) => p[i])) + Math.max(...pts.map((p) => p[i]))) / 2) as [number, number];
  }
  const track = { "0,0": tile(0, 0), "1,0": tile(0, 2, 1), "1,1": tile(0, 3, 0), "2,1": tile(0, 2, 1), "2,2": tile(0, 3, 0), "3,2": tile(0, 2, 0), "4,2": climb(0), "5,2": climb(1), "6,2": climb(2), "7,2": tile(3, 2) };
  const train = { id: 1, wagons: 2, tiles: Object.keys(track), at: 0 } as unknown as MonoTrain;
  const seen = new Set<string>();
  for (let head = 6; head <= 9; head += 0.13) {
    for (let i = 0; i < 4; i++) {
      const { drawing: d, x, y } = carPlace(track, train, i, head), at = back(track, train.tiles, head, CAR_SPACE * (i + 0.5)), p = pointOn(track, train.tiles, at);
      assertEquals([x, y], [p.x, p.y]);
      const [ox, oy] = turned(...drawn[d.up ? "montee" : d.name.replace(/^[a-z]+_/, "")], d.r);
      assert(Math.hypot(x + d.dx + ox - p.x, y + d.dy + oy - p.y) < 0.06, `${d.name} turned ${d.r}: ${ox + d.dx}, ${oy + d.dy}`);
      seen.add(d.name);
    }
  }
  assert(seen.has("locomotive_montee") || seen.has("locomotive_descente"), [...seen].join());
  assert(seen.has("locomotive_diagonale") || seen.has("conteneurs_diagonale"), [...seen].join());
});

Deno.test("a signal is red while a train holds its section, and only then is the list made again", () => {
  const track = { "0,0": tile(0, 0), "1,0": tile(0, 2, 0), "2,0": tile(0, 2, 0), "3,0": tile(0, 2) };
  const signal = { side: 0 as Side, kind: "block" as const };
  const s = state(track, { "1,0": signal });
  assertEquals(signalThings(s, "1,0", signal, 0, true).length, 1);
  const things = new MonoThings();
  const first = things.update(s, flat)["net:mono-live"] as { label: string }[];
  assert(first[0].label.includes("feux"));
  assertEquals(Object.keys(things.update(s, flat)), []);
  s.mono!.trains = [{ id: 1, wagons: 0, tiles: ["2,0", "3,0"], at: 1, clear: 1, speed: 0 } as unknown as MonoTrain];
  const red = things.update(s, flat)["net:mono-live"] as { label: string }[];
  assert(red && red[0].label !== first[0].label);
});

Deno.test("a depot is drawn on the ground, with its name", () => {
  const s = state({});
  s.mono!.stations = [{ id: 1, kind: "depot", name: "Dépôt 1", of: 0, x: 0, y: 0, turn: 0, level: 0 }];
  const things = stationThings(s, flat) as any[];
  assert(things.filter((t) => t.kind === "sprite").every((t) => t.label.includes("depots") && t.y >= 0));
  assertEquals(things.at(-1).text, "Dépôt 1");
});

Deno.test("over a road the raised line stands on four posts and a frame, the near post over who walks there", () => {
  const s = state({ "0,0": tile(3, 2, 0) });
  s.paths = { "0,0": "earth" } as never;
  const list = tileDrawings(s, "0,0", 0);
  assertEquals(list.map((d) => d.name), ["poteau_3", "poteau_3", "poteau_3", "poteau_3", "cadre_3", "droite"]);
  assert(list[2].behind! < 0 && list[0].behind! > 0 && list[5].behind! < list[2].behind!);
});

Deno.test("a train in a depot is not drawn, nor the cars under its roof", () => {
  const s = state({ "0,0": { ...tile(0, 0), station: 1 }, "1,0": { ...tile(0, 0, 2), station: 1 }, "2,0": { ...tile(0, 0, 2), station: 1 }, "3,0": tile(0, 2) });
  s.mono!.stations = [{ id: 1, kind: "depot", name: "D", of: 0, x: 0, y: 0, turn: 0, level: 0 }];
  const train = { id: 1, wagons: 1, tiles: Object.keys(s.mono!.track), at: 2.5, clear: 3, speed: 0 } as unknown as MonoTrain;
  const cars = () => new Set(new MonoTrainThings(new Gliders(() => flat)).things(s, 0).map((t) => t.id.split(":")[4]));
  s.mono!.trains = [train];
  assertEquals([...cars()], ["0"]);
  s.mono!.trains = [{ ...train, depot: 1, tiles: [] }];
  assertEquals(cars().size, 0);
});
