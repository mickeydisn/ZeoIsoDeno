/**
 * The pipeline's builders of the voxel domains: their PNG sheets are drawn by
 * the engine into img/asset-gen (the Row Composer's config of that folder
 * exports them on).
 */
import { VOXEL_ENV_MODELS_DIR } from "@iso-engine/config/paths.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { checkModel, checkSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { renderSheet as renderVoxelSheet } from "@iso-engine/asset/voxelEnv/sheet.ts";
import { sheetOutput } from "@iso-engine/asset/voxelEnv/exports.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { checkKit } from "@iso-engine/generator/voxelBuilding/conf.ts";
import { colorSets, kitEnvModels } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import { kit2dOutput, renderKitSheet } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { type Builder, type BuildResult, output, RENDER_VERSION } from "../config/builder.ts";

// ---------- asset-voxel-env ----------

/** Bumped when the Voxel Environment's generators or rasteriser change their pictures. */
export const VOXEL_RENDER_VERSION = 1;

/**
 * A Voxel Environment sheet: its PNG (img/asset-gen/<out>), rendered by the
 * engine from the models its rows cite (read from iso-config). Signature: the
 * sheet and those models. A sheet that is gone leaves its PNG (as the Sheet
 * Editor leaves its _fixed files).
 */
const voxelEnvBuilder: Builder = {
  kind: "image",
  async build(ctx, name, entry) {
    const out: BuildResult = { files: [], issues: [] };
    if (!entry) return out;
    const { conf: sheet, problems } = checkSheet(entry.value);
    if (problems.length) return { files: [], issues: problems.map((p) => `${name}: ${p}`) };
    const models: Record<string, ModelConf> = {};
    const inputs: string[] = [];
    for (const m of new Set(sheet.rows.map((r) => r.model))) {
      const abs = `${ctx.root}/${VOXEL_ENV_MODELS_DIR}/${m}.json`;
      try {
        const text = await ctx.text("asset-voxel-model", m);
        const checked = checkModel(JSON.parse(text!));
        if (checked.problems.length) out.issues.push(`model ${m}: ${checked.problems[0]}`);
        else models[m] = checked.conf, inputs.push(abs);
      } catch {
        out.issues.push(`model ${m}: not found`);
      }
    }
    const rel = cleanRel(sheetOutput(sheet));
    const signature = JSON.stringify([RENDER_VERSION, VOXEL_RENDER_VERSION, sheet, models]);
    try {
      // Rows whose model is missing stay empty (already reported above).
      if (await output(ctx, rel, signature, inputs, () => Promise.resolve(renderVoxelSheet(sheet, models).image))) out.files.push(rel);
    } catch (error) {
      out.issues.push(`${name}: ${(error as Error).message}`);
    }
    return out;
  },
};

// ---------- asset-voxel-building-kit ----------

/** Bumped when the 3D kits or the slicing change their pictures. */
export const VOXEL_KIT_RENDER_VERSION = 2;

/** A 3D kit drawn in 2D: one PNG per set of colours (img/asset-gen/voxel-kit/3d-<kit>.png). Signature: the kit and its models. */
const voxelKitBuilder: Builder = {
  kind: "image",
  async build(ctx, name, entry) {
    const out: BuildResult = { files: [], issues: [] };
    if (!entry) return out;
    const { conf: kit, problems } = checkKit(entry.value);
    if (problems.length) return { files: [], issues: problems.map((p) => `${name}: ${p}`) };
    const inputs: string[] = [], models: Record<string, ModelConf> = {};
    for (const m of new Set(kitEnvModels(kit))) {
      const abs = `${ctx.root}/${VOXEL_ENV_MODELS_DIR}/${m}.json`;
      try {
        const text = await ctx.text("asset-voxel-model", m);
        const checked = checkModel(JSON.parse(text!));
        if (checked.problems.length) out.issues.push(`model ${m}: ${checked.problems[0]}`);
        else models[m] = checked.conf, inputs.push(abs);
      } catch {
        out.issues.push(`model ${m}: not found`);
      }
    }
    const { colors: sets, description: _, ...shape } = kit;
    for (const colors of colorSets(kit)) {
      const rel = cleanRel(kit2dOutput(name, colors));
      const signature = JSON.stringify([RENDER_VERSION, VOXEL_KIT_RENDER_VERSION, colors, sets?.[colors] ?? null, shape, models]);
      try {
        if (await output(ctx, rel, signature, inputs, () => Promise.resolve(renderKitSheet(name, kit, colors, models).image))) out.files.push(rel);
      } catch (error) {
        out.issues.push(`${name}: ${(error as Error).message}`);
      }
    }
    return out;
  },
};

export const VOXEL_BUILDERS = {
  "asset-voxel-env": voxelEnvBuilder,
  "asset-voxel-building-kit": voxelKitBuilder,
};
