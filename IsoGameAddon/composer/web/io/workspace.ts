/// <reference lib="dom" />
/**
 * The working folder. Two modes:
 *  - "dir":   a folder opened with showDirectoryPicker. The config is saved
 *             into it and the export is written to <output path>/.
 *  - "files": a folder read with <input webkitdirectory>, read-only. The
 *             config and the export are downloaded.
 * The opened folder handle is remembered (IndexedDB) to reconnect next time.
 */
import { createKvStore } from "../../../core/web/idb.ts";
import {
  type DirHandle,
  filesFromInput,
  filesIn,
  getDir,
  listFiles,
  pickDirectory,
  readTextFile,
  writeFile,
} from "../../../core/web/fsAccess.ts";
import { CONF_FILE, IDB_NAME } from "../constants.ts";
import type { SheetEntry } from "./library.ts";

const isPng = (name: string) => name.toLowerCase().endsWith(".png");
const store = createKvStore(IDB_NAME);
const HANDLE_KEY = "dir";

export class Workspace {
  /** Folder with write access. */
  dir: DirHandle | null = null;
  /** Remembered folder waiting for the user to grant access again. */
  pending: DirHandle | null = null;
  /** Read-only files by relative path. */
  files: Map<string, File> | null = null;
  name = "No folder";

  get mode(): "dir" | "files" | "none" {
    return this.dir ? "dir" : this.files ? "files" : "none";
  }

  get writable(): boolean {
    return !!this.dir;
  }

  /** Opens a folder for writing: reconnects the remembered one if possible, else asks. */
  async open(): Promise<void> {
    if (this.pending?.requestPermission) {
      if ((await this.pending.requestPermission({ mode: "readwrite" })) === "granted") {
        this.useDir(this.pending);
        return;
      }
    }
    const dir = await pickDirectory();
    this.useDir(dir);
    await store.set(HANDLE_KEY, dir);
  }

  /** Uses the files of an <input webkitdirectory> (read-only mode). */
  useFiles(list: FileList): void {
    const { root, files } = filesFromInput(list);
    this.dir = null;
    this.pending = null;
    this.files = files;
    this.name = root || "selected files";
  }

  /** Uses in-memory files (tests and the debug API). */
  useFileMap(files: Map<string, File>, name: string): void {
    this.dir = null;
    this.pending = null;
    this.files = files;
    this.name = name;
  }

  private useDir(dir: DirHandle): void {
    this.dir = dir;
    this.pending = null;
    this.files = null;
    this.name = dir.name;
  }

  /**
   * Reconnects the remembered folder: "granted" (ready), "prompt" (call open()
   * from a click), or null (nothing remembered or not supported).
   */
  async restore(): Promise<"granted" | "prompt" | null> {
    try {
      const handle = await store.get<DirHandle>(HANDLE_KEY);
      if (!handle?.queryPermission) return null;
      const permission = await handle.queryPermission({ mode: "readwrite" });
      if (permission === "granted") {
        this.useDir(handle);
        return "granted";
      }
      if (permission === "prompt") {
        this.pending = handle;
        this.name = handle.name || "previous folder";
        return "prompt";
      }
    } catch { /* private mode or a stale handle */ }
    return null;
  }

  /** The PNG sheets directly inside `inputPath`. */
  async listSheets(inputPath: string): Promise<SheetEntry[]> {
    if (this.dir) {
      const handles = await listFiles(await getDir(this.dir, inputPath), isPng);
      return await Promise.all(handles.map(async (h) => ({ name: h.name, file: await h.getFile() })));
    }
    if (this.files) return filesIn(this.files, inputPath, isPng);
    return [];
  }

  /** The text of conf-composer.json, or null when there is none. */
  async readConfig(): Promise<string | null> {
    if (this.dir) return await readTextFile(this.dir, CONF_FILE);
    const file = this.files?.get(CONF_FILE);
    return file ? await file.text() : null;
  }

  /** Saves conf-composer.json into the folder ("dir" mode only). */
  async writeConfig(text: string): Promise<void> {
    if (!this.dir) throw new Error("The folder is read-only");
    await writeFile(this.dir, CONF_FILE, text);
  }

  /** Writes files into `outputPath` ("dir" mode only). */
  async writeOutput(outputPath: string, files: { name: string; data: Blob }[]): Promise<void> {
    if (!this.dir) throw new Error("The folder is read-only");
    const out = await getDir(this.dir, outputPath, true);
    for (const file of files) await writeFile(out, file.name, file.data);
  }
}
