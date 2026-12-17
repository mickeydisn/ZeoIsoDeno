/**
 * Graph check (instant) and link test (generation based).
 *
 *   deno test --allow-read @iso-engine/generator/building/tests/
 */
import { assert, assertEquals } from "@std/assert";
import { createDefaultConfig } from "../config/defaultConfig.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { checkGraph, endlessWalls } from "../config/graphCheck.ts";
import {
  judge,
  linkName,
  type SampleStats,
  testLinks,
} from "../generate/linkTest.ts";
import { createTile } from "../config/tileFactory.ts";
import type { BuildingConfig } from "../types.ts";

const builtIn = (): BuildingConfig => normalizeConfig(createDefaultConfig());
const texts = (cfg: BuildingConfig, level: string) =>
  checkGraph(cfg).filter((i) => i.level === level).map((i) => i.text);

Deno.test("graph check: the built-in config has no error or warning, only the wall note", () => {
  const cfg = builtIn();
  assertEquals(texts(cfg, "error"), []);
  assertEquals(texts(cfg, "warn"), []);
  assertEquals(endlessWalls(cfg).map(([a, b]) => `${a}|${b}`), [
    "F_l|F_r",
    "FP_l|FP_r",
  ]);
});

Deno.test("graph check: an edge with no enabled link is an error", () => {
  const cfg = builtIn();
  cfg.faceLinks = cfg.faceLinks.filter(([a, b]) =>
    !(a === "CL_in" && b === "CL_in")
  );
  cfg.disabledFaceLinks = [["CL_in", "CL_in"]];
  const errors = texts(cfg, "error");
  assert(
    errors.some((t) =>
      t.includes("Edge CL_in") && t.includes("links are disabled")
    ),
    errors.join("\n"),
  );
});

Deno.test("graph check: an island layer can't be closed nor reached", () => {
  const cfg = builtIn();
  cfg.listFaceKey.push(
    createTile(["Q_a", "Q_a", "Q_a", "Q_a"], { color: "#000", layer: "Q" }),
  );
  cfg.faceLinks.push(["Q_a", "Q_a"]);
  assert(
    texts(cfg, "error").some((t) => t.includes("from Q_a to an undefined")),
  );
  assert(
    texts(cfg, "warn").some((t) => t.includes("Layer Q is not linked to X")),
  );
});

Deno.test("graph check: idle links and empty targets", () => {
  const cfg = builtIn();
  cfg.faceLinks.push(["F_in", "CL_nope"]);
  cfg.phases[0] = {
    kind: "grow",
    count: 5,
    target: "ZZ",
    bias: "radial",
    targetFirst: false,
  };
  const idle = checkGraph(cfg).find((i) => i.text.includes("F_in ↔ CL_nope"));
  assertEquals(idle?.level, "info");
  assertEquals(idle?.links, [["F_in", "CL_nope"]]);
  assert(texts(cfg, "warn").some((t) => t.includes("targets ZZ")));
});

Deno.test("graph check: an end piece removes the wall note", () => {
  const cfg = builtIn();
  cfg.listFaceKey.push(
    createTile(["FP_in", "FP_in", "FP_l", "FP_in"], {
      color: "#000",
      layer: "FP",
    }),
  );
  assertEquals(endlessWalls(cfg).map(([a, b]) => `${a}|${b}`), ["F_l|F_r"]);
});

const stats = (
  unresolved: number,
  building: number,
  layers: Record<string, number>,
): SampleStats => ({
  failedSeeds: unresolved ? 1 : 0,
  unresolved,
  building,
  layers,
});

Deno.test("link test: a link is a cause only if the building and every layer survive", () => {
  const base = stats(40, 1000, { X: 50, F: 600, FP: 400 });
  assertEquals(
    judge(base, stats(0, 900, { F: 550, FP: 350 })).verdict,
    "cause",
  );
  assertEquals(
    judge(base, stats(30, 900, { F: 550, FP: 350 })).verdict,
    "neutral",
  );
  assertEquals(judge(base, stats(0, 0, {})).verdict, "needed");
  const lost = judge(base, stats(0, 800, { F: 600, FP: 150 }));
  assertEquals(lost, { verdict: "needed", note: "layer FP 400 → 150 tiles" });
  assertEquals(
    judge(stats(0, 1000, { F: 1 }), stats(0, 10, {})).verdict,
    "neutral",
  );
});

Deno.test("link test: blames FP_in ↔ 0_all in the built-in config", async () => {
  const cfg = builtIn();
  const before = JSON.stringify(cfg);
  const report = (await testLinks(cfg, { seeds: 6 }))!;
  assert(report.base.unresolved > 0);
  const causes = report.rows.filter((r) => r.verdict === "cause").map((r) =>
    linkName(r.link)
  );
  assertEquals(causes, ["FP_in ↔ 0_all"]);
  const needed = report.rows.filter((r) => r.verdict === "needed").map((r) =>
    linkName(r.link)
  );
  assert(
    needed.includes("X ↔ F_out") && needed.includes("0_all ↔ 0_all"),
    needed.join(", "),
  );
  assertEquals(JSON.stringify(cfg), before, "the config is not modified");
});
