/** Computed edge weights, edge graph distances and the format-3 migration. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { createDefaultConfig } from "../web/config/defaultConfig.ts";
import { normalizeConfig } from "../web/config/normalize.ts";
import { edgeWeights } from "../web/config/edgeWeights.ts";
import { EdgeGraph, NULL_EDGE } from "../web/config/edgeGraph.ts";
import type { BuildingConfig } from "../web/types.ts";

const cfg = () => normalizeConfig(createDefaultConfig());

// The score reads the face of the NEW tile that touches a placed neighbor, so a
// label "leads to the target" when it links to a layer farther from the target:
// placing that tile moves growth one layer closer.
Deno.test("edge weights: only labels with a direct link outward from the target", () => {
  const w = edgeWeights(cfg(), "CL", "radial");
  assertEquals(w.CL_in, 128);
  assertEquals(w.FP_out, 64, "FP (depth 1) attached to a placed F_in");
  assertEquals(w["0_all"], 64);
  assertEquals(w.F_out, 32, "F (depth 2) attached to a placed X");
  assertEquals(w.F_in, 1, "F placed against FP/0 moves away from CL: factor only");
  assertEquals(w.FP_in, 1);
  assertEquals(w.F_l, 1, "sideways: factor only");
  const toX = edgeWeights(cfg(), "X", "radial");
  assertEquals(toX.F_in, 64, "toward X it is the other way round");
  assertEquals(toX.F_out, 1);
  assertEquals(toX.FP_in, 32);
});

Deno.test("edge weights: depth comes from enabled links only", () => {
  const c = cfg();
  c.disabledFaceLinks = [["FP_in", "CL_out"], ["FP_in", "CL_outD"]];
  c.faceLinks = c.faceLinks.filter(([a, b]) => !(a === "FP_in" && b.startsWith("CL_")));
  const w = edgeWeights(c, "CL", "radial");
  assertEquals(w.FP_out, 1, "FP is now as deep as F: FP_out no longer leads to CL");
  assertEquals(w["0_all"], 64);
});

Deno.test("edge weights: no target = manual factor; factor multiplies", () => {
  const c = cfg();
  c.edgeFactor.FP_out = 3;
  assertEquals(edgeWeights(c, "", "radial").FP_out, 3);
  assertEquals(edgeWeights(c, "", "radial").F_out, 1);
  assertEquals(edgeWeights(c, "CL", "radial").FP_out, 3 * 64);
});

Deno.test("edge weights: focus damps both sides of the target", () => {
  const radial = edgeWeights(cfg(), "CL", "radial"), focus = edgeWeights(cfg(), "CL", "focus");
  assert(focus.F_out < radial.F_out);
  assertEquals(focus.CL_in, 128);
});

Deno.test("edge graph: null distance does not pass through the null node", () => {
  const d = new EdgeGraph(cfg()).distancesFrom([NULL_EDGE]);
  assertEquals(d.get("X"), 1);
  assert((d.get("CL_in") ?? 0) > (d.get("F_out") ?? 0));
});

Deno.test("format 3 migration: tile weights x100, old edge weights become factors", () => {
  // deno-lint-ignore no-explicit-any
  const old: any = createDefaultConfig();
  old.version = 2;
  old.faceLinkWeight = { ...old.edgeFactor, FP_out: 5 };
  delete old.edgeFactor;
  old.listFaceKey.forEach((t: { weight: number }, i: number) => (t.weight = i === 0 ? 0 : 2));
  const c: BuildingConfig = normalizeConfig(old);
  assertEquals(c.version, 3);
  assertEquals(c.listFaceKey[0].weight, 1, "0 keeps its 0.01 floor ratio");
  assertEquals(c.listFaceKey[1].weight, 200);
  assertEquals(c.edgeFactor.FP_out, 5);
  // Engine export: computed weights of the first targeted grow phase (CL).
  assertEquals(c.faceLinkWeight.FP_out, 5 * 64);
  normalizeConfig(c);
  assertEquals(c.listFaceKey[1].weight, 200, "migration runs once");
});
