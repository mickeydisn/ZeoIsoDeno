/** A second town is drawn on every land and at every size, without a browser: every one of its drawings exists. */
import { assert } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame } from "@iso-engine/game/state.ts";
import { PER_HOME, SPECIALITY, TOWN_RANKS } from "@iso-engine/game/townLife.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { TownView } from "../web/townView.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("town view: every land and every rank can be drawn", () => {
  for (const age of [5, 9]) {
    for (const [, people] of TOWN_RANKS) {
      const s = newGame(rules, { start: { x: 0, y: 0 } });
      s.age = age;
      s.towns = Object.keys(SPECIALITY).map((biome, i) => ({ id: i + 1, name: biome, biome, x: i * 100, y: 0, level: 1, stock: [], grows: [], acc: 0, people: Math.max(6, people), homes: Math.ceil(Math.max(6, people) / PER_HOME) }));
      const view = new TownView(() => 0, new THREE.MeshBasicMaterial());
      view.update(s, rules);
      assert(view.group.children.length > 0);
    }
  }
});
