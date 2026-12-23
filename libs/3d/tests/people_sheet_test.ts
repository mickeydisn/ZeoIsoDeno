/** The painted man: one switch puts him on, his mesh follows the skeleton whole and light, his feet on the ground. */
import { assert, assertEquals } from "@std/assert";
import { sheetPerson } from "../character/people/sheet/figure.ts";
import type { Sheet, SheetFile } from "../character/people/sheet/files.ts";
import { Retarget } from "../character/people/sheet/retarget.ts";
import { PEOPLE_STYLE } from "../character/people/facet/style.ts";
import { outfit, type Parts } from "../character/people/outfit.ts";
import { CLIPS, type ClipName, Poser } from "../character/people/poser.ts";
import { People } from "../character/people/load.ts";
import { PEOPLE_DIR } from "../../engine/config/paths.ts";

const at = (file: string) => new URL(`../../../${PEOPLE_DIR}/${file}`, import.meta.url);
const read = async (file: string) => JSON.parse(await Deno.readTextFile(at(file)));
const parts: Parts = await read("parts.json");
const sheet: Sheet = { file: await read("heroic.json") as SheetFile, bin: (await Deno.readFile(at("heroic.bin"))).buffer };
const people = new People(await read("people.json"), parts, (await Deno.readFile(at("people.bin"))).buffer, {}, sheet);
const him = { sex: "male", trade: "none", age: 1, v: 0 } as const;
const woodcutter = [0, 1, 2, 3, 4, 5].map((v) => ({ sex: "male", trade: "farmer", age: 1, v } as const));

Deno.test("the man without a trade and the woodcutter are painted, the others keep their look", () => {
  assert(outfit(parts, him).sheet);
  const axe = woodcutter.map((look) => outfit(parts, look)).find((o) => o.sheet);
  assertEquals(axe?.tool, "axe");
  assert(!outfit(parts, { ...him, sex: "female" }).sheet && !outfit(parts, { ...him, trade: "miner" }).sheet);
  PEOPLE_STYLE.sheet = false;
  assert(!outfit(parts, him).sheet);
  PEOPLE_STYLE.sheet = true;
});

Deno.test("his mesh is whole and light, with open hands or fists round the axe", () => {
  for (const tool of [undefined, "axe"] as const) {
    const g = sheetPerson(sheet, tool), weight = g.getAttribute("aWeight"), joint = g.getAttribute("aJoint"), kind = g.getAttribute("aKind");
    let triangles = 0;
    for (let k = 0; k < g.index!.count; k += 3) if (kind.getX(g.index!.getX(k)) === 0) triangles++;
    for (let i = 0; i < weight.count; i++) {
      assert(Math.abs(weight.getX(i) + weight.getY(i) + weight.getZ(i) + weight.getW(i) - 1) < 0.01);
      assert(joint.getX(i) <= sheet.file.names.length);
    }
    console.log("painted man", tool ?? "empty handed", triangles, "triangles");
    assert(triangles > 3000 && triangles < 7000, `${triangles} triangles`);
    const light = sheetPerson(sheet, tool, true);
    let far = 0;
    for (let k = 0; k < light.index!.count; k += 3) if (light.getAttribute("aKind").getX(light.index!.getX(k)) === 0) far++;
    console.log("painted man from afar", far, "triangles");
    assert(far > 1000 && far < triangles / 2, `${far} triangles afar`);
  }
});

Deno.test("every gesture keeps his bones their length and his feet on the ground", () => {
  const o = outfit(parts, him), retarget = new Retarget(people, "male", sheet, new Poser(people, "male", o.shape, o.stance));
  const names = sheet.file.names, out = new Float32Array((names.length + 1) * 12);
  const place = (joint: string) => {
    const i = names.indexOf(joint) * 12, p = sheet.file.joints[joint];
    return [0, 1, 2].map((row) => out[i + row * 4] * p[0] + out[i + row * 4 + 1] * p[1] + out[i + row * 4 + 2] * p[2] + out[i + row * 4 + 3]);
  };
  const long = (a: string, b: string) => Math.hypot(...sheet.file.joints[a].map((v, k) => v - sheet.file.joints[b][k]));
  for (const clip of Object.keys(CLIPS) as ClipName[]) {
    for (let k = 0; k < 4; k++) {
      retarget.write(clip, k / 4, out, 0);
      assert(out.every(Number.isFinite), clip);
      for (const [a, b] of [["upperarm_l", "lowerarm_l"], ["lowerarm_r", "hand_r"], ["thigh_l", "calf_l"]]) {
        const d = Math.hypot(...place(a).map((v, i) => v - place(b)[i]));
        assert(Math.abs(d - long(a, b)) < 0.01, `${clip} ${a} ${d} ${long(a, b)}`);
      }
      if (clip === "idle" || clip === "walk") {
        const low = Math.min(place("ball_l")[1], place("ball_r")[1]);
        assert(Math.abs(low - sheet.file.joints.ball_l[1]) < 0.01, `${clip} ${low}`);
      }
    }
  }
});
