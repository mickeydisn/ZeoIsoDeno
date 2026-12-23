/** A second town is drawn on every land and at every size, grows under scaffolds, and lives, without a browser. */
import { assert, assertEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame } from "@iso-engine/game/state.ts";
import { PER_HOME, SPECIALITY, TOWN_RANKS } from "@iso-engine/game/townLife.ts";
import { planCover, townPlan } from "@iso-engine/game/townPlan.ts";
import { walkerAt } from "@iso-engine/game/townDay.ts";
import { footprintSize } from "@iso-game/3d/placeable.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { TownView } from "../web/townView.ts";
import { modelOf } from "../web/works.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const size = (id: string) => footprintSize(modelOf(rules.builds.find((b) => b.id === id)!, 0, 9)!);
const town = (biome: string, people: number, id = 1) => ({ id, name: biome, biome, x: id * 200, y: 0, level: 1, stock: [], grows: [], acc: 0, people, homes: Math.ceil(people / PER_HOME) });

Deno.test("town plan: every build exists, nothing overlaps, every home has its house, none on water", () => {
  for (const [, people] of TOWN_RANKS) {
    for (const biome of Object.keys(SPECIALITY)) {
      const t = town(biome, Math.max(6, people)), p = townPlan(t, size);
      // a hamlet is read by its huts: one for two inhabitants, never fewer than its homes
      const houses = p.look === "hamlet" ? Math.max(t.homes!, Math.ceil(t.people! / 2)) : t.homes!;
      assertEquals(p.things.filter((a) => a.house).length, Math.min(houses, p.look === "hamlet" ? 14 : houses));
      const taken = new Set<string>();
      for (const a of p.things) {
        assert(rules.builds.some((b) => b.id === a.build), a.build);
        for (let y = a.y; y < a.y + a.h; y++) {
          for (let x = a.x; x < a.x + a.w; x++) {
            assert(!taken.has(`${x},${y}`), `${p.look} ${biome}: two things on ${x},${y} (${a.build})`);
            taken.add(`${x},${y}`);
          }
        }
      }
      for (const k of taken) assert(planCover(p).includes(k));
      // a lake to the south: nothing stands in it
      const wet = (_x: number, y: number) => y > 3;
      for (const a of townPlan(t, size, wet).things) assert(a.y + a.h - 1 <= 3, a.build);
    }
  }
});

Deno.test("town day: at home at night, out by day, around the fire in the evening", () => {
  const p = townPlan(town("forest", 16), size);
  assertEquals(walkerAt(p, 0, 2, 6, 20, 0), null);
  assert(walkerAt(p, 0, 12, 6, 20, 0));
  const w = walkerAt(p, 0, 21, 6, 20, 0)!;
  assert(Math.hypot(w.x - p.fire.x, w.y - p.fire.y) < 4);
});

Deno.test("town view: every rank is drawn, grows under scaffolds, with a cart", () => {
  for (const age of [2, 9]) {
    const s = newGame(rules, { start: { x: 0, y: 0 } });
    s.age = age;
    s.towns = Object.keys(SPECIALITY).map((biome, i) => town(biome, 6, i + 1));
    s.links = [{ id: 1, a: 0, b: 1, kind: rules.links!.find((l) => !l.water)!.id, item: "wood", acc: 0 }];
    const view = new TownView(() => 0, new THREE.MeshBasicMaterial());
    let now = 0;
    for (const [, people] of TOWN_RANKS) {
      for (const t of s.towns) t.people = Math.max(6, people), t.homes = Math.ceil(t.people / PER_HOME);
      for (let i = 0; i < 40; i++) s.time += 30, view.update(s, rules, now += 1);
      assert(view.group.children.length > 1);
      assert(view.covered.size > 0);
    }
  }
});
