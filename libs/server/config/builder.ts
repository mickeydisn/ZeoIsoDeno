/**
 * A pipeline builder and its output helpers; each domain's builders are in ../<domain>/builders.ts.
 * Image builders are incremental, by a signature of inputs.
 */
import { atomicWrite, exists } from "../files.ts";
import { Raster } from "@iso-engine/raster/raster.ts";
import { encodePng } from "@iso-engine/raster/png.ts";
import type { ConfigEntry } from "@iso-engine/config/types.ts";
import type { GraphEntry } from "@iso-engine/config/relations.ts";

/** Bumped when a renderer changes: every output is rendered again. */
export const RENDER_VERSION = 1;

export interface BuildResult {
  files: string[];
  issues: string[];
}

/** What builders share during a run: paths, the signatures, decoded images. */
export interface BuildContext {
  root: string;
  text(domain: string, name: string): Promise<string | null>;
  state: BuildState;
  /** Hash of a file's bytes (cached by size and time). */
  hashFile(abs: string): Promise<string>;
  decode(abs: string): Promise<Raster>;
  force?: boolean;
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


/** Same size and only a few semi-transparent pixels differ (browser rounding). */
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

const mtime = (abs: string) =>
  Deno.stat(abs).then((s) => s.mtime?.getTime() ?? 0, () => 0);

/** Writes only if the signature changed (`render` called only then); true when written. */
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
  await atomicWrite(abs, await encodePng(image));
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
