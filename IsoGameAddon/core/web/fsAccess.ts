/**
 * File System Access helpers (Chromium: read/write a local folder), with the
 * <input webkitdirectory> fallback (read-only) and path utilities.
 *
 * The handle types are declared here: the DOM lib does not have them all.
 */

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
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandle>;
  values(): AsyncIterable<FileHandle | DirHandle>;
  queryPermission?(mode: PermissionMode): Promise<PermissionState>;
  requestPermission?(mode: PermissionMode): Promise<PermissionState>;
}

type PickerWindow = { showDirectoryPicker?: (o?: PermissionMode) => Promise<DirHandle> };

export const canPickDirectory = (): boolean =>
  typeof (globalThis as PickerWindow).showDirectoryPicker === "function";

/** Asks the user for a folder with read/write access. Rejects with AbortError on cancel. */
export function pickDirectory(): Promise<DirHandle> {
  const picker = (globalThis as PickerWindow).showDirectoryPicker;
  if (!picker) return Promise.reject(new Error("showDirectoryPicker is not supported"));
  return picker({ mode: "readwrite" });
}

/** "a\\b/./../c/" -> "a/b/c": a relative path that cannot leave its root. */
export function cleanRel(path: unknown): string {
  return String(path ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

/** A file name without characters Windows or macOS refuse, at most 80 chars. */
export function safeFileName(name: string, fallback = "file"): string {
  return (name.replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, " ").trim() || fallback).slice(0, 80);
}

/** Sorts names like a file browser: "row2" before "row10", case ignored. */
export const naturalCompare = (a: string, b: string): number =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** The sub-folder `rel` of `root` (created when `create`). */
export async function getDir(root: DirHandle, rel: string, create = false): Promise<DirHandle> {
  let dir = root;
  for (const part of cleanRel(rel).split("/").filter(Boolean)) {
    dir = await dir.getDirectoryHandle(part, create ? { create: true } : undefined);
  }
  return dir;
}

/** The files of `dir` (not recursive) for which `accept(name)` is true. */
export async function listFiles(dir: DirHandle, accept: (name: string) => boolean): Promise<FileHandle[]> {
  const files: FileHandle[] = [];
  for await (const entry of dir.values()) {
    if (entry.kind === "file" && accept(entry.name)) files.push(entry);
  }
  return files.sort((a, b) => naturalCompare(a.name, b.name));
}

/** The text of `dir/name`, or null when the file does not exist. */
export async function readTextFile(dir: DirHandle, name: string): Promise<string | null> {
  try {
    return await (await (await dir.getFileHandle(name)).getFile()).text();
  } catch (error) {
    if ((error as DOMException)?.name === "NotFoundError") return null;
    throw error;
  }
}

/** Writes (creates or replaces) `dir/name`. */
export async function writeFile(dir: DirHandle, name: string, data: Blob | string): Promise<void> {
  const writable = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await writable.write(data);
  await writable.close();
}

/** The files of an <input webkitdirectory>, by path relative to the picked folder. */
export function filesFromInput(list: FileList): { root: string; files: Map<string, File> } {
  const files = new Map<string, File>();
  let root = "";
  for (const file of Array.from(list)) {
    const parts = (file.webkitRelativePath || file.name).split("/");
    if (parts.length > 1) {
      root = parts[0];
      files.set(parts.slice(1).join("/"), file);
    } else files.set(file.name, file);
  }
  return { root, files };
}

/** The files directly inside folder `prefix` ("" = top level) of a filesFromInput map. */
export function filesIn(
  files: Map<string, File>,
  prefix: string,
  accept: (name: string) => boolean,
): { name: string; file: File }[] {
  const out: { name: string; file: File }[] = [];
  for (const [rel, file] of files) {
    const rest = !prefix ? rel : rel.startsWith(prefix + "/") ? rel.slice(prefix.length + 1) : "";
    if (rest && !rest.includes("/") && accept(rest)) out.push({ name: rest, file });
  }
  return out.sort((a, b) => naturalCompare(a.name, b.name));
}

/** Error text for a status line. */
export const errorText = (error: unknown): string => (error as Error)?.message ?? String(error);
