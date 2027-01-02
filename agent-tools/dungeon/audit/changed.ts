/**
 * What must be done again: an item (scene, panel) whose files, catalog entry or pictures are not as at its last capture.
 * Command: imported by run.ts, tested by changed_test.ts. Output: the reason, and the record kept in state.json.
 */
export interface Item {
  id: string;
  /** What the catalog says of it: any change redoes it. */
  entry: unknown;
  /** Files it is made of, from the root. */
  files: string[];
}
export interface Done {
  /** When it was captured (ms). */
  at: number;
  entry: string;
  files: Record<string, string>;
  /** Pictures, relative to the folder of the report. */
  pictures: string[];
}
export type State = Record<string, Done>;

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].slice(0, 10).map((x) => x.toString(16).padStart(2, "0")).join("");
export const digest = async (data: Uint8Array | string): Promise<string> => hex(await crypto.subtle.digest("SHA-1", typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data)));

/** Read once a run: many items share the same files. */
const known = new Map<string, Promise<string>>();
const hashOf = (path: string): Promise<string> => known.get(path) ?? known.set(path, Deno.readFile(path).then(digest)).get(path)!;
export const forget = (): void => known.clear();

const stat = (path: string) => Deno.stat(path).catch(() => null);

export async function record(root: string, item: Item, pictures: string[], at = Date.now()): Promise<Done> {
  const files: Record<string, string> = {};
  for (const f of [...item.files].sort()) files[f] = await hashOf(root + f);
  return { at, entry: await digest(JSON.stringify(item.entry)), files, pictures };
}

/** Why it is done again, or null. The date of a file is looked at first, its content only if it is newer. */
export async function stale(root: string, out: string, item: Item, was: Done | undefined): Promise<string | null> {
  if (!was) return "nouveau";
  if (was.entry !== await digest(JSON.stringify(item.entry))) return "fiche du catalogue modifiée";
  for (const p of was.pictures) if (!await stat(out + p)) return "image absente";
  if (Object.keys(was.files).length !== item.files.length || item.files.some((f) => !(f in was.files))) return "liste de fichiers modifiée";
  for (const f of item.files) {
    const now = await stat(root + f);
    if (!now) return `${f} absent`;
    if ((now.mtime?.getTime() ?? Infinity) > was.at && await hashOf(root + f) !== was.files[f]) return `${f} modifié`;
  }
  return null;
}
