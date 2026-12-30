/**
 * The night colour tables of NightPass: whole from the first picture, and equal to the direct ones after a small step.
 * Command: deno run -A --no-lock --no-check agent-tools/display-speed/nightTables.ts
 * Output: each case with true (equal) or false; ABIME if the old table is touched before the new one is ready.
 */
import { NightPass } from "../../iso-game/render/scene/effects/nightPass.ts";
import { nightTable, TONES } from "../../libs/engine/asset/pixelNight.ts";

// only turnTo is used: no WebGL
// deno-lint-ignore no-explicit-any
const p: any = Object.create(NightPass.prototype);
p.night = -1, p.coming = null, p.steps = new Uint8Array(0);
const want = (n: number) => {
  const a = Object.keys(TONES).map((t) => nightTable(n / 16, t as never)), o = new Uint8Array(a.length * a[0].length);
  a.forEach((x, i) => o.set(x, i * x.length));
  return o;
};
const same = (n: number) => {
  const w = want(n);
  return w.length === p.steps.length && w.every((v, i) => v === p.steps[i]);
};
console.log("first", p.turnTo(1), same(1));
let k = 0;
while (!p.turnTo(2)) {
  k++;
  if (!same(1)) console.log("ABIME");
}
console.log("next step in", k + 1, "pictures", same(2));
console.log("jump", p.turnTo(14), same(14), "same again", p.turnTo(14));
