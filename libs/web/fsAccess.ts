/**
 * File System Access helpers (Chromium: read/write a local folder). The path helpers live in
 * @iso-engine/core/path.ts and are re-exported here.
 *
 * The handle types are declared here: the DOM lib does not have them all.
 */

import {
  cleanRel,
  errorText,
  naturalCompare,
  safeFileName,
} from "@iso-engine/core/path.ts";

export { cleanRel, errorText, naturalCompare, safeFileName };

export type PermissionMode = { mode: "read" | "readwrite" };

export interface WritableFile {
  write(data: Blob | BufferSource | string): Promise<void>;
  close(): Promise<void>;
}

export interface FileHandle {
  readonly kind: "file";
  readonly name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<WritableFile>;
}

export interface DirHandle {
  readonly kind: "directory";
  readonly name: string;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<DirHandle>;
  getFileHandle(
    name: string,
    options?: { create?: boolean },
  ): Promise<FileHandle>;
  values(): AsyncIterable<FileHandle | DirHandle>;
  queryPermission?(mode: PermissionMode): Promise<PermissionState>;
  requestPermission?(mode: PermissionMode): Promise<PermissionState>;
}

type PickerWindow = {
  showDirectoryPicker?: (o?: PermissionMode) => Promise<DirHandle>;
};

export const canPickDirectory = (): boolean =>
  typeof (globalThis as PickerWindow).showDirectoryPicker === "function";

/** The sub-folder `rel` of `root` (created when `create`). */
export async function getDir(
  root: DirHandle,
  rel: string,
  create = false,
): Promise<DirHandle> {
  let dir = root;
  for (const part of cleanRel(rel).split("/").filter(Boolean)) {
    dir = await dir.getDirectoryHandle(
      part,
      create ? { create: true } : undefined,
    );
  }
  return dir;
}

/** The text of `dir/name`, or null when the file does not exist. */
export async function readTextFile(
  dir: DirHandle,
  name: string,
): Promise<string | null> {
  try {
    return await (await (await dir.getFileHandle(name)).getFile()).text();
  } catch (error) {
    if ((error as DOMException)?.name === "NotFoundError") return null;
    throw error;
  }
}

/** Writes (creates or replaces) `dir/name`. */
export async function writeFile(
  dir: DirHandle,
  name: string,
  data: Blob | string,
): Promise<void> {
  const writable = await (await dir.getFileHandle(name, { create: true }))
    .createWritable();
  await writable.write(data);
  await writable.close();
}

/** The files directly inside folder `prefix` ("" = top level) of a map of files by relative path. */
export function filesIn(
  files: Map<string, File>,
  prefix: string,
  accept: (name: string) => boolean,
): { name: string; file: File }[] {
  const out: { name: string; file: File }[] = [];
  for (const [rel, file] of files) {
    const rest = !prefix
      ? rel
      : rel.startsWith(prefix + "/")
      ? rel.slice(prefix.length + 1)
      : "";
    if (rest && !rest.includes("/") && accept(rest)) {
      out.push({ name: rest, file });
    }
  }
  return out.sort((a, b) => naturalCompare(a.name, b.name));
}
