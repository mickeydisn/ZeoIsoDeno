/**
 * Height of each body shape standing still (feet to the top of the head, hair and hats not counted), in metres and as
 * a share of P, the height of the validated build. `deno run -A --no-lock apps/game-3d/tools/people/heights.ts`
 */
import * as THREE from "three";
import { PEOPLE_DIR } from "@iso-engine/config/paths.ts";
import { People } from "../../../../libs/3d/character/people/load.ts";
import { Poser } from "../../../../libs/3d/character/people/poser.ts";
import { reshape, type Shape } from "../../../../libs/3d/character/people/body.ts";
import { type Parts, shapeOf } from "../../../../libs/3d/character/people/outfit.ts";
import type { PeopleFile, Sex } from "../../../../libs/3d/character/people/format.ts";

const at = (name: string) => new URL(`../../../../${PEOPLE_DIR}/${name}`, import.meta.url);
const file: PeopleFile = JSON.parse(await Deno.readTextFile(at("people.json")));
const parts: Parts = JSON.parse(await Deno.readTextFile(at("parts.json")));
const people = new People(file, parts, (await Deno.readFile(at("people.bin"))).buffer as ArrayBuffer, {});

/** Lowest and highest point of a piece in the idle pose. */
export function span(sex: Sex, shape: Shape, piece: string): [number, number] {
  const poser = new Poser(people, sex, shape), n = file.joints.length, data = new Float32Array((n + 2) * 12);
  poser.write("idle", 0, data, 0);
  const rest = file.sexes[sex]!.joints.map((j) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(j.inverse).invert()));
  const g = reshape(people.geometry(sex, piece, 0), file.joints, rest, shape);
  const p = g.getAttribute("position"), joint = g.getAttribute("skinIndex"), weight = g.getAttribute("skinWeight");
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < p.count; i++) {
    let y = 0;
    for (const [j, w] of [[joint.getX(i), weight.getX(i)], [joint.getY(i), weight.getY(i)], [joint.getZ(i), weight.getZ(i)], [joint.getW(i), weight.getW(i)]]) {
      const at = j * 12 + 4;
      y += (w / 255) * (data[at] * p.getX(i) + data[at + 1] * p.getY(i) + data[at + 2] * p.getZ(i) + data[at + 3]);
    }
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return [low, high];
}

export const height = (sex: Sex, name?: string): number => {
  const shape = shapeOf(parts, sex, name);
  return span(sex, shape, "head")[1] - span(sex, shape, "legs")[0];
};

if (import.meta.main) {
  const P = height("male");
  for (const sex of ["male", "female"] as Sex[]) {
    for (const name of [undefined, ...Object.keys(parts.shapes)]) {
      const h = height(sex, name);
      console.log(sex, name ?? "validated", h.toFixed(3), (h / P).toFixed(3));
    }
  }
}
