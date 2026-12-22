/**
 * What the pipeline does for each config (pipeline.ts runs them in order):
 *
 *   asset-sheet-editor <dir>  renders img/asset-gen/<dir>/<name>_fixed.png of each sheet with modifiers
 *                             (removes it when the sheet has none left)
 *   asset-composer <name>     exports its groups: <output>/<group>.png, <output>/<anim>/anim-<n>.png
 *   asset-manager <group>     checks the config against its sheet (missing file, rows beyond the sheet)
 *   asset-voxel-env <sheet>   renders img/asset-gen/<out> of a Voxel Environment sheet from its models
 *                             (the Row Composer's config of that folder exports it on)
 *
 * Image builders are incremental: each output has a signature (its inputs'
 * bytes and the config part it comes from, BuildState). An output whose
 * signature did not change is not rendered. An output seen for the first
 * time (no signature yet) is kept as it is when it is newer than its input
 * images (the browser rendered it from them), or when it shows the same
 * picture as the render (samePicture); else it is written again.
 */
import { exists } from "../files.ts";
import {
  ASSET_DIRECTORY_PATH,
  ASSET_GEN_DIRECTORY_PATH,
} from "@iso-engine/config/paths.ts";
import {
  assetCellSize,
  assetImageCells,
  assetImageSrc,
  type TypeAssetGroupConfig,
} from "@iso-engine/asset/sheetConfig.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import {
  fixedName,
  isFixedName,
  originalName,
  sourceSheets,
} from "@iso-engine/asset/fixedSheet.ts";
import {
  CELL_H,
  derivedRows,
  parseConfig as parseSheetConfig,
  sheetModsEmpty,
} from "@iso-engine/asset/sheet/model.ts";
import { renderSheet } from "@iso-engine/asset/sheet/render.ts";
import {
  parseConfig as parseComposerConfig,
  reconcile,
} from "@iso-engine/asset/composer/config.ts";
import {
  cutRows,
  exportJobs,
  exportNames,
  exportSignatures,
  isAnimGroup,
  renderJob,
  rowLookup,
} from "@iso-engine/asset/composer/export.ts";
import { isAnimFileName } from "@iso-engine/asset/animFolder.ts";
import type { ConfigDomainId } from "@iso-engine/config/pipeline.ts";
import type { ConfigEntry } from "@iso-engine/config/types.ts";
import { assetLabelsOf } from "@iso-engine/asset/assetLabel.ts";
import type { GraphEntry } from "@iso-engine/config/relations.ts";
import { checkTileAssets, issueLines } from "@iso-engine/generator/building/assets/check.ts";
import { readPngSize } from "../files.ts";
import { VOXEL_ENV_MODELS_DIR } from "@iso-engine/config/paths.ts";
import { checkModel, checkSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { renderSheet as renderVoxelSheet } from "@iso-engine/asset/voxelEnv/sheet.ts";
import { sheetOutput } from "@iso-engine/asset/voxelEnv/exports.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { BUILDING_CONF_DIR, VOXEL_BUILDING_KITS_DIR } from "@iso-engine/config/paths.ts";
import { checkKit, checkLook } from "@iso-engine/asset/voxelBuilding/conf.ts";
import { renderLookSheet } from "@iso-engine/asset/voxelBuilding/sheet.ts";
import { lookOutput } from "@iso-engine/asset/voxelBuilding/exports.ts";
import { kitEnvModels } from "@iso-engine/asset/voxelBuilding/relations.ts";
import type { KitConf } from "@iso-engine/asset/voxelBuilding/types.ts";

/** Bumped when a renderer changes: every output is rendered again. */
export const RENDER_VERSION = 1;

export interface BuildResult {
  /** Files written or removed, relative to the repository root. */
  files: string[];
  issues: string[];
}

/** What builders share during a run: paths, the signatures, decoded images. */
export interface BuildContext {
  /** Repository root, absolute. */
  root: string;
  state: BuildState;
  /** Hash of a file's bytes (cached by size and time). */
  hashFile(abs: string): Promise<string>;
  /** A decoded PNG (cached during the run). */
  decode(abs: string): Promise<Raster>;
  /** Render and write every output, whatever its signature says. */
  force?: boolean;
  /** Every config of the run's graph, with its value (a check reads the configs upstream). */
  configs?: readonly GraphEntry[];
}

export interface Builder {
  /** image: makes files that downstream configs read; check: only reports. */
  kind: "image" | "check";
  /** `entry`: the config, null when it is gone. */
  build(
    ctx: BuildContext,
    name: string,
    entry: ConfigEntry | null,
  ): Promise<BuildResult>;
}

// ---------- outputs and their signatures ----------

/** The signature of each output written by the pipeline (repository-relative path -> signature). */
export class BuildState {
  dirty = false;
  constructor(readonly outputs: Record<string, string> = {}) {}

  get(rel: string): string | undefined {
    return this.outputs[rel];
  }

  set(rel: string, signature: string | undefined): void {
    if (this.outputs[rel] === signature) return;
    if (signature === undefined) delete this.outputs[rel];
    else this.outputs[rel] = signature;
    this.dirty = true;
  }
}


/**
 * True when `a` and `b` show the same picture: the same size, and the pixels
 * that differ are partly transparent in one of them, and few (the browser's
 * canvas rounds those differently).
 */
export function samePicture(a: Raster, b: Raster): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  let diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (a.data[i + 3] === 0 && b.data[i + 3] === 0) continue;
    if (
      a.data[i] === b.data[i] && a.data[i + 1] === b.data[i + 1] &&
      a.data[i + 2] === b.data[i + 2] && a.data[i + 3] === b.data[i + 3]
    ) continue;
    if (a.data[i + 3] === 255 && b.data[i + 3] === 255) return false;
    diff++;
  }
  return diff <= a.width * a.height * 0.02;
}

async function atomicWriteFile(abs: string, bytes: Uint8Array): Promise<void> {
  const cut = abs.lastIndexOf("/");
  await Deno.mkdir(abs.slice(0, cut), { recursive: true });
  const tmp = `${abs.slice(0, cut)}/.${abs.slice(cut + 1)}.${
    crypto.randomUUID().slice(0, 8)
  }.tmp`;
  await Deno.writeFile(tmp, bytes);
  await Deno.rename(tmp, abs);
}

const mtime = (abs: string) =>
  Deno.stat(abs).then((s) => s.mtime?.getTime() ?? 0, () => 0);

/**
 * Writes output `rel` unless its signature did not change. `inputs`: the
 * absolute paths of the images it is made from. `render` is called only
 * when needed. Returns true when the file was written.
 */
async function output(
  ctx: BuildContext,
  rel: string,
  signature: string,
  inputs: string[],
  render: () => Promise<Raster>,
): Promise<boolean> {
  const abs = `${ctx.root}/${rel}`;
  const known = ctx.state.get(rel);
  const onDisk = await exists(abs);
  if (!ctx.force && known === signature && onDisk) return false;
  if (!ctx.force && known === undefined && onDisk) {
    const made = await mtime(abs);
    if ((await Promise.all(inputs.map(mtime))).every((t) => t <= made)) {
      ctx.state.set(rel, signature);
      return false;
    }
  }
  const image = await render();
  if (!ctx.force && known === undefined && onDisk) {
    const old = await ctx.decode(abs).catch(() => null);
    if (old && samePicture(old, image)) {
      ctx.state.set(rel, signature);
      return false;
    }
  }
  await atomicWriteFile(abs, await encodePng(image));
  ctx.state.set(rel, signature);
  return true;
}

async function removeOutput(ctx: BuildContext, rel: string): Promise<boolean> {
  ctx.state.set(rel, undefined);
  try {
    await Deno.remove(`${ctx.root}/${rel}`);
    return true;
  } catch {
    return false;
  }
}

const pngNames = async (abs: string): Promise<string[]> => {
  const names: string[] = [];
  try {
    for await (const e of Deno.readDir(abs)) {
      if (e.isFile && /\.png$/i.test(e.name) && !e.name.startsWith(".")) {
        names.push(e.name);
      }
    }
  } catch (error) {
    if (!(error instanceof Deno.errors.NotFound)) throw error;
  }
  return names;
};

// ---------- asset-sheet-editor ----------

const sheetBuilder: Builder = {
  kind: "image",
  async build(ctx, dir, entry) {
    const out: BuildResult = { files: [], issues: [] };
    // A config that is gone: its _fixed files stay (the Sheet Editor makes a new config from them).
    if (!entry) return out;
    const relDir = cleanRel(`${ASSET_GEN_DIRECTORY_PATH}/${dir}`);
    const absDir = `${ctx.root}/${relDir}`;
    const names = new Set(await pngNames(absDir));
    const config = parseSheetConfig(entry.value, dir);
    for (const name of names) {
      const source = isFixedName(name) ? originalName(name) : name;
      if (isFixedName(name) && names.has(source)) continue;
      // A _fixed file with no original is the only copy of its source: written to <name>.png
      // first, without the rows its config generates under the source rows.
      if (isFixedName(name)) {
        const fixed = await ctx.decode(`${absDir}/${name}`);
        const n = derivedRows(config.sheets[source], Infinity).length;
        const height = n && fixed.height - n * CELL_H >= CELL_H
          ? fixed.height - n * CELL_H
          : fixed.height;
        await atomicWriteFile(
          `${absDir}/${source}`,
          await encodePng(fixed.crop(0, 0, fixed.width, height)),
        );
        out.files.push(`${relDir}/${source}`);
      }
      const mods = config.sheets[source];
      const fixedRel = `${relDir}/${fixedName(source)}`;
      if (!mods || sheetModsEmpty(mods)) {
        if (await removeOutput(ctx, fixedRel)) out.files.push(fixedRel);
        continue;
      }
      const sourceAbs = `${absDir}/${source}`;
      const signature = JSON.stringify([
        RENDER_VERSION,
        await ctx.hashFile(sourceAbs),
        mods,
      ]);
      try {
        if (
          await output(
            ctx,
            fixedRel,
            signature,
            [sourceAbs],
            async () => renderSheet(await ctx.decode(sourceAbs), mods),
          )
        ) out.files.push(fixedRel);
      } catch (error) {
        out.issues.push(`${source}: ${(error as Error).message}`);
      }
    }
    for (const name of Object.keys(config.sheets)) {
      if (!names.has(name) && !names.has(fixedName(name))) {
        out.issues.push(`${name}: no such PNG in ${relDir}`);
      }
    }
    return out;
  },
};

// ---------- asset-composer ----------

const composerBuilder: Builder = {
  kind: "image",
  async build(ctx, _name, entry) {
    const out: BuildResult = { files: [], issues: [] };
    if (!entry) return out;
    const state = parseComposerConfig(entry.value);
    if (!state || !state.folder) {
      return { files: [], issues: [`"folder" is missing`] };
    }
    const srcRel = cleanRel(`${state.folder}/${state.inputPath}`),
      outRel = cleanRel(`${state.folder}/${state.outputPath}`);
    const srcAbs = `${ctx.root}/${srcRel}`;
    const names = await pngNames(srcAbs);
    const inGen = srcRel === cleanRel(ASSET_GEN_DIRECTORY_PATH) ||
      srcRel.startsWith(cleanRel(ASSET_GEN_DIRECTORY_PATH) + "/");
    const sheets = inGen
      ? sourceSheets(names)
      : names.map((n) => ({ name: n, file: n, fixed: false }));
    const read = new Map(sheets.map((s) => [s.name, `${srcAbs}/${s.file}`]));
    const sizes: { file: string; width: number; height: number }[] = [];
    for (const s of sheets) {
      const size = await readPngSize(read.get(s.name)!);
      if (size) sizes.push({ file: s.name, ...size });
      else out.issues.push(`${s.name}: not a PNG`);
    }
    const rows = cutRows(sizes, state);
    reconcile(state, rows);
    const jobs = exportJobs(state, rowLookup(rows));
    const signatures = exportSignatures(jobs, state);
    for (const job of jobs) {
      const files = [...new Set(job.rows.map((r) => r.file))].sort();
      const hashes = await Promise.all(
        files.map((f) => ctx.hashFile(read.get(f)!)),
      );
      const signature = JSON.stringify([
        RENDER_VERSION,
        hashes,
        signatures.get(job.filename),
      ]);
      const rel = `${outRel}/${job.filename}`;
      const render = async () => {
        const decoded = new Map<string, Raster>();
        for (const f of files) decoded.set(f, await ctx.decode(read.get(f)!));
        return renderJob(job, state, decoded);
      };
      try {
        if (
          await output(
            ctx,
            rel,
            signature,
            files.map((f) => read.get(f)!),
            render,
          )
        ) out.files.push(rel);
      } catch (error) {
        out.issues.push(`${job.filename}: ${(error as Error).message}`);
      }
    }
    // Animation folders: the anim-<n>.png no longer exported (rows left the group) go.
    const live = new Set(jobs.map((j) => j.filename));
    for (const [group, folder] of exportNames(state)) {
      if (!isAnimGroup(state, group)) continue;
      for (const file of await pngNames(`${ctx.root}/${outRel}/${folder}`)) {
        if (
          isAnimFileName(file) && !live.has(`${folder}/${file}`) &&
          await removeOutput(ctx, `${outRel}/${folder}/${file}`)
        ) {
          out.files.push(`${outRel}/${folder}/${file}`);
        }
      }
    }
    return out;
  },
};

// ---------- asset-manager ----------

const managerCheck: Builder = {
  kind: "check",
  async build(ctx, _name, entry) {
    const issues: string[] = [];
    const imgDir = `${ctx.root}/${cleanRel(ASSET_DIRECTORY_PATH)}`;
    if (!entry) return { files: [], issues };
    const g = entry.value as TypeAssetGroupConfig;
    const { h } = assetCellSize(g);
    const sizes = new Map<string, { width: number; height: number } | null>();
    const sizeOf = async (src: string) => {
      if (!sizes.has(src)) {
        sizes.set(
          src,
          await readPngSize(`${imgDir}/${src}`).catch(() => null),
        );
      }
      return sizes.get(src)!;
    };
    for (const [idx, image] of (g.images ?? []).entries()) {
      const src = cleanRel(assetImageSrc(g, image));
      const size = await sizeOf(src);
      if (!size) {
        issues.push(`${image.label}: ${src} not found`);
        continue;
      }
      const cells = assetImageCells(g.imgType, image, idx);
      const last = Math.max(...cells.map((c) => c.row));
      if ((last + 1) * h > size.height) {
        issues.push(
          `${image.label}: row ${last} is beyond ${src} (${
            Math.floor(size.height / h)
          } rows)`,
        );
      }
    }
    return { files: [], issues };
  },
};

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
        const checked = checkModel(JSON.parse(await Deno.readTextFile(abs)));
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

// ---------- asset-voxel-building ----------

/** Bumped when the Voxel Building's kits or slicing change their pictures. */
export const VOXEL_BUILDING_RENDER_VERSION = 1;

/** A JSON file read and checked, or its problem. */
async function readChecked<T>(abs: string, check: (raw: unknown) => { conf: T; problems: string[] }): Promise<T | string> {
  try {
    const { conf, problems } = check(JSON.parse(await Deno.readTextFile(abs)));
    return problems.length ? problems[0] : conf;
  } catch {
    return "not found";
  }
}

/**
 * A Voxel Building look: its PNG (img/asset-gen/voxel-building/vb_<look>.png),
 * rendered by the engine from the look, its building of generator-building
 * (read only), its kits and the Voxel Environment models of their yards.
 * Signature: all of these. A look that is gone leaves its PNG.
 */
const voxelBuildingBuilder: Builder = {
  kind: "image",
  async build(ctx, name, entry) {
    const out: BuildResult = { files: [], issues: [] };
    if (!entry) return out;
    const { conf: look, problems } = checkLook(entry.value);
    if (problems.length) return { files: [], issues: problems.map((p) => `${name}: ${p}`) };
    const inputs: string[] = [];
    const buildingAbs = `${ctx.root}/${BUILDING_CONF_DIR}/${look.building}.json`;
    let building: unknown;
    try {
      building = JSON.parse(await Deno.readTextFile(buildingAbs));
      inputs.push(buildingAbs);
    } catch {
      return { files: [], issues: [`${name}: building "${look.building}" not found`] };
    }
    const kits: Record<string, KitConf> = {};
    const kitNames = new Set([...Object.values(look.layers), ...Object.values(look.tiles)].map((l) => l.kit).filter((k): k is string => !!k));
    for (const k of kitNames) {
      const abs = `${ctx.root}/${VOXEL_BUILDING_KITS_DIR}/${k}.json`;
      const got = await readChecked(abs, checkKit);
      if (typeof got === "string") out.issues.push(`kit ${k}: ${got}`);
      else kits[k] = got, inputs.push(abs);
    }
    const models: Record<string, ModelConf> = {};
    for (const m of new Set(Object.values(kits).flatMap(kitEnvModels))) {
      const abs = `${ctx.root}/${VOXEL_ENV_MODELS_DIR}/${m}.json`;
      const got = await readChecked(abs, checkModel);
      if (typeof got === "string") out.issues.push(`model ${m}: ${got}`);
      else models[m] = got, inputs.push(abs);
    }
    const rel = cleanRel(lookOutput(name));
    const b = building as Record<string, unknown>;
    const tiles = { startTileOptions: b.startTileOptions ?? [], listFaceKey: b.listFaceKey ?? [] };
    const signature = JSON.stringify([RENDER_VERSION, VOXEL_BUILDING_RENDER_VERSION, look, tiles, kits, models]);
    try {
      const made = await output(ctx, rel, signature, inputs, () => {
        const r = renderLookSheet(name, look, tiles as never, kits, models);
        out.issues.push(...r.problems.map((p) => `${name}: ${p}`));
        return Promise.resolve(r.image);
      });
      if (made) out.files.push(rel);
    } catch (error) {
      out.issues.push(`${name}: ${(error as Error).message}`);
    }
    return out;
  },
};

// ---------- generator-building ----------

/**
 * Checks a building's drawing against the Asset Manager labels (no file made):
 * a label renamed or removed in the Asset Manager gives its buildings an issue at once.
 */
const buildingCheck: Builder = {
  kind: "check",
  build(ctx, _name, entry) {
    if (!entry) return Promise.resolve({ files: [], issues: [] });
    const labels = new Set(
      (ctx.configs ?? []).filter((c) => c.domain === "asset-manager").flatMap((c) => assetLabelsOf(c.value)),
    );
    return Promise.resolve({ files: [], issues: issueLines(checkTileAssets(entry.value, labels)) });
  },
};

export const BUILDERS: Partial<Record<ConfigDomainId, Builder>> = {
  "asset-voxel-env": voxelEnvBuilder,
  "asset-voxel-building": voxelBuildingBuilder,
  "asset-sheet-editor": sheetBuilder,
  "asset-composer": composerBuilder,
  "asset-manager": managerCheck,
  "generator-building": buildingCheck,
};
