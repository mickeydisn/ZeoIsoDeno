/** The view draws a train of every length and cargo without an error: engine, tender, wagons. */
import { assertEquals } from "@std/assert";
import { fill, locomotiveCar, tender, wagonCar } from "../web/trainModels.ts";
import { TrainView } from "../web/trainView.ts";

const tiles = Array.from({ length: 40 }, (_, i) => `${i},0`);

Deno.test("train view: a train that loads coal, logs, water and people is drawn at each step", () => {
  const view = new TrainView(() => 0) as unknown as { train(t: unknown, dt: number): void; cars: Map<number, { cars: unknown[] }> };
  const t = { id: 1, wagons: 4, at: 20, speed: 1, tiles, coal: 10, why: "", cargo: [] as { id: string; n: number }[] };
  view.train(t, 0.1);
  for (const id of ["coal", "wood", "water", "settler", "stone", "plank"]) {
    t.cargo = [{ id, n: 1 }, { id, n: 20 }];
    view.train(t, 0.1);
  }
  assertEquals(view.cars.get(1)!.cars.length, 6);
});

Deno.test("train models: a wagon changes its body with its cargo and back", () => {
  for (const car of [locomotiveCar(), tender()]) assertEquals(car.group.children.length > 1, true);
  const w = wagonCar(undefined, 1);
  for (const id of ["coal", "wood", undefined, "stone"]) fill(w, id, 0.5);
  assertEquals(w.load.children.length, 1);
});

Deno.test("train view: an electric locomotive, two halves of its own, then a steam one again", () => {
  const view = new TrainView(() => 0) as unknown as { train(t: unknown, dt: number): void; cars: Map<number, { cars: { group: { children: unknown[] } }[] }> };
  const t = { id: 1, wagons: 2, at: 20, speed: 6, tiles, coal: 0, why: "no_current", cargo: [{ id: "coal", n: 5 }], electric: true };
  for (let i = 0; i < 5; i++) view.train(t, 0.1);
  assertEquals(view.cars.get(1)!.cars.length, 4);
  view.train({ ...t, electric: undefined }, 0.1);
  assertEquals(view.cars.get(1)!.cars.length, 4);
});
