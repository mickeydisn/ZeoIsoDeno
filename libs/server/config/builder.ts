/**
 * What a builder of the pipeline is (pipeline.ts runs them in order), and the
 * helpers that write its outputs. Generic: each domain's builders are next to
 * its server code (../<domain>/builders.ts), listed in ../registry.ts.
 *
 * Image builders are incremental: each output has a signature (its inputs'
 * bytes and the config part it comes from, BuildState). An output whose
 * signature did not change is not rendered. An output seen for the first
 * time (no signature yet) is kept as it is when it is newer than its input
 * images (the browser rendered it from them), or when it shows the same
 * picture as the render (samePicture); else it is written again.
 */
import { exists } from "../files.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import type { ConfigEntry } from "@iso-engine/config/types.ts";
import type { GraphEntry } from "@iso-engine/config/relations.ts";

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
  /** The folder of source images config `name` reads (repository-relative), so a changed image runs it. */
  sourceFolder?(name: string, value: unknown): string | null;
  /** True for a file of the source folders that a builder wrote itself: it is not a source. */
  isOutput?(file: string): boolean;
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

export async function atomicWriteFile(abs: string, bytes: Uint8Array): Promise<void> {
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
export async function output(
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

export async function removeOutput(ctx: BuildContext, rel: string): Promise<boolean> {
  ctx.state.set(rel, undefined);
  try {
    await Deno.remove(`${ctx.root}/${rel}`);
    return true;
  } catch {
    return false;
  }
}

export const pngNames = async (abs: string): Promise<string[]> => {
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
