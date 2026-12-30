/**
 * The pipeline's builders of the asset domains:
 *
 *   asset-sheet-editor <dir>  renders img/asset-gen/<dir>/<name>_fixed.png of each sheet with modifiers
 *                             (removes it when the sheet has none left)
 *   asset-composer <name>     exports its groups: <output>/<group>.png, <output>/<anim>/anim-<n>.png
 *   asset-manager <group>     checks the config against its sheet (missing file, rows beyond the sheet)
 */
import { ASSET_DIRECTORY_PATH, ASSET_GEN_DIRECTORY_PATH } from "@iso-engine/config/paths.ts";
import { assetCellSize, assetImageCells, assetImageSrc, type TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import type { Raster } from "@iso-engine/raster/raster.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import { fixedName, isFixedName, originalName, sourceSheets } from "@iso-engine/asset/fixedSheet.ts";
import { CELL_H } from "@iso-engine/asset/sheet/cells.ts";
import { derivedRows, sheetModsEmpty } from "@iso-engine/asset/sheet/model.ts";
import { parseConfig as parseSheetConfig } from "@iso-engine/asset/sheet/format.ts";
import { renderSheet } from "@iso-engine/asset/sheet/render.ts";
import { parseConfig as parseComposerConfig, reconcile } from "@iso-engine/asset/composer/config.ts";
import { cutRows, exportJobs, exportNames, exportSignatures, isAnimGroup, renderJob, rowLookup } from "@iso-engine/asset/composer/export.ts";
import { summarize } from "@iso-engine/asset/composer/summary.ts";
import { isAnimFileName } from "@iso-engine/asset/animFolder.ts";
import { readPngSize } from "../files.ts";
import { type Builder, type BuildResult, output, pngNames, removeOutput, RENDER_VERSION } from "../config/builder.ts";
import { atomicWrite } from "../files.ts";

// ---------- asset-sheet-editor ----------

const sheetBuilder: Builder = {
  kind: "image",
  sourceFolder: (dir) => cleanRel(`${cleanRel(ASSET_GEN_DIRECTORY_PATH)}/${dir}`),
  isOutput: isFixedName,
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
        await atomicWrite(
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
  sourceFolder: (name, value) => summarize(name, value).source,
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

export const ASSET_BUILDERS = {
  "asset-sheet-editor": sheetBuilder,
  "asset-composer": composerBuilder,
  "asset-manager": managerCheck,
};
