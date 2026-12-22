/** The pipeline's checks of the 2D kits and the buildings (no file made). */
import type { ConfigDomainId } from "@iso-engine/config/pipeline.ts";
import { assetLabelsOf } from "@iso-engine/asset/assetLabel.ts";
import { checkDrawn, issueLines } from "@iso-engine/generator/building/assets/check.ts";
import { readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import type { Builder } from "../config/builder.ts";

// ---------- asset-building-kit, building-config ----------

/** The labels of every Asset Manager config of the run. */
const knownLabels = (ctx: Parameters<Builder["build"]>[0]): Set<string> =>
  new Set((ctx.configs ?? []).filter((c) => c.domain === "asset-manager").flatMap((c) => assetLabelsOf(c.value)));

/** Checks what a 2D kit draws against the Asset Manager labels (no file made): a label renamed or removed is told at once. */
const kitCheck: Builder = {
  kind: "check",
  build: (ctx, _name, entry) => Promise.resolve({ files: [], issues: entry ? issueLines(checkDrawn(entry.value, knownLabels(ctx))) : [] }),
};

/** Checks a building: its graph and kits exist, its layers are the graph's, its own pictures are known. */
const buildingCheck: Builder = {
  kind: "check",
  build(ctx, name, entry) {
    if (!entry) return Promise.resolve({ files: [], issues: [] });
    const of = (d: ConfigDomainId) => Object.fromEntries((ctx.configs ?? []).filter((c) => c.domain === d).map((c) => [c.name, c.value]));
    const lib = readLibrary({ graphs: of("generator-building-graph"), kits: of("asset-building-kit"), kits3d: of("asset-voxel-building-kit"), buildings: { [name]: entry.value } });
    return Promise.resolve({ files: [], issues: [...lib.problems.filter((p) => p.startsWith("building ")), ...issueLines(checkDrawn(entry.value, knownLabels(ctx)))] });
  },
};

export const BUILDING_BUILDERS = {
  "asset-building-kit": kitCheck,
  "building-config": buildingCheck,
};
