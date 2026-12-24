/**
 * Edits of the rules files from the graph. Pure, no DOM: the files are changed IN PLACE,
 * field by field, so a field the page does not know is never lost and the key order stays.
 *
 * A node may be added by one file and completed by later ones (phases.ts): a field is written
 * in the last file whose entry has its top-level key (that is the value the game reads), else
 * in the file that adds the node.
 *
 *   setField(files, node, "seconds", 6)          setField(files, node, "needs", undefined) deletes
 *   addLink(files, node, field, "plank", 2)       removeLink / setLinkAmount
 *   linkCandidates(graph, a, b)                   the fields that could link a to b
 */
import { entryKey, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { type Graph, type GraphNode, nodeId } from "./graph.ts";
import { LINK_FIELDS, type LinkField, LIST_OF, type NodeType } from "./links.ts";

type Obj = Record<string, unknown>;

/** The entry of `node` in one file (not merged). */
export function entryIn(files: PhaseFiles, file: string, type: NodeType, key: string): Obj | undefined {
  const list = LIST_OF[type];
  const arr = (files[file] as Obj | undefined)?.[list];
  return Array.isArray(arr) ? (arr as Obj[]).find((e) => entryKey(list, e) === key) : undefined;
}

/** The file whose entry gives the value of `topKey` for this node. */
export function ownerFile(files: PhaseFiles, node: GraphNode, topKey: string): string {
  for (let i = node.files.length - 1; i >= 0; i--) {
    const e = entryIn(files, node.files[i], node.type, node.key);
    if (e && topKey in e) return node.files[i];
  }
  return node.files[0];
}

function ownerEntry(files: PhaseFiles, node: GraphNode, path: string): Obj {
  const file = ownerFile(files, node, path.split(".")[0]);
  const e = entryIn(files, file, node.type, node.key);
  if (!e) throw new Error(`${node.id}: not found in ${file}`);
  return e;
}

export function getPath(o: unknown, path: string): unknown {
  let v = o;
  for (const seg of path.split(".")) v = v && typeof v === "object" ? (v as Obj)[seg] : undefined;
  return v;
}

/** Sets a nested field, creating the objects on the way; `undefined` deletes it. */
export function setPath(o: Obj, path: string, value: unknown): void {
  const segs = path.split(".");
  let cur = o;
  for (const seg of segs.slice(0, -1)) {
    if (!cur[seg] || typeof cur[seg] !== "object") {
      if (value === undefined) return;
      cur[seg] = {};
    }
    cur = cur[seg] as Obj;
  }
  const last = segs.at(-1)!;
  if (value === undefined) delete cur[last];
  else cur[last] = value;
}

/** Sets (or deletes, with `undefined`) one field of a node. `id` cannot change here. */
export function setField(files: PhaseFiles, node: GraphNode, path: string, value: unknown): void {
  if (path === "id") throw new Error("The id of an entry cannot be changed here.");
  setPath(ownerEntry(files, node, path), path, value);
}

const fieldAt = (i: number): LinkField => {
  const f = LINK_FIELDS[i];
  if (!f) throw new Error(`unknown link field ${i}`);
  if (f.readonly) throw new Error(`${f.owner}.${f.path} is read only here`);
  return f;
};

/** Adds a link to `otherKey` in the field `fieldIdx` of `node` (sets it, for a single id or stack). */
export function addLink(files: PhaseFiles, node: GraphNode, fieldIdx: number, otherKey: string, n = 1): void {
  const f = fieldAt(fieldIdx);
  const e = ownerEntry(files, node, f.path);
  const cur = getPath(e, f.path);
  if (f.shape === "stacks") {
    const list = Array.isArray(cur) ? cur as Obj[] : [];
    const old = list.find((s) => s.id === otherKey);
    if (old) old.n = n;
    else list.push({ id: otherKey, n });
    if (!Array.isArray(cur)) setPath(e, f.path, list);
  } else if (f.shape === "stack") {
    const old = cur && typeof cur === "object" ? cur as Obj : null;
    if (old) old.id = otherKey;
    else setPath(e, f.path, { id: otherKey, n });
  } else if (f.shape === "ids") {
    const list = Array.isArray(cur) ? cur as unknown[] : [];
    if (!list.includes(otherKey)) list.push(otherKey);
    if (!Array.isArray(cur)) setPath(e, f.path, list);
  } else {
    setPath(e, f.path, otherKey);
  }
}

/** Removes the link to `otherKey`. A single id or stack field is deleted. */
export function removeLink(files: PhaseFiles, node: GraphNode, fieldIdx: number, otherKey: string): void {
  const f = fieldAt(fieldIdx);
  const e = ownerEntry(files, node, f.path);
  const cur = getPath(e, f.path);
  if (f.shape === "stacks" || f.shape === "ids") {
    if (!Array.isArray(cur)) return;
    const i = cur.findIndex((s) => (f.shape === "ids" ? String(s) : String((s as Obj)?.id)) === otherKey);
    if (i >= 0) cur.splice(i, 1);
  } else {
    setPath(e, f.path, undefined);
  }
}

/** Changes the amount of a stack link. */
export function setLinkAmount(files: PhaseFiles, node: GraphNode, fieldIdx: number, otherKey: string, n: number): void {
  const f = fieldAt(fieldIdx);
  const cur = getPath(ownerEntry(files, node, f.path), f.path);
  if (f.shape === "stacks" && Array.isArray(cur)) {
    const s = (cur as Obj[]).find((s) => s.id === otherKey);
    if (s) s.n = n;
  } else if (f.shape === "stack" && cur && typeof cur === "object" && (cur as Obj).id === otherKey) {
    (cur as Obj).n = n;
  }
}

export interface Candidate {
  field: number;
  owner: GraphNode;
  other: GraphNode;
  label: string;
}

/** The editable fields that could make an edge from `a` to `b`. */
export function linkCandidates(a: GraphNode, b: GraphNode): Candidate[] {
  const out: Candidate[] = [];
  for (const [i, f] of LINK_FIELDS.entries()) {
    if (f.readonly) continue;
    // owner -> other is "out"; other -> owner is "in"
    if (f.dir === "out" && f.owner === a.type && f.other === b.type) out.push({ field: i, owner: a, other: b, label: `${f.kind} (${f.owner}.${f.path})` });
    if (f.dir === "in" && f.owner === b.type && f.other === a.type) out.push({ field: i, owner: b, other: a, label: `${f.kind} (${f.owner}.${f.path})` });
  }
  return out;
}

/** The editable link fields of a node type. */
export const editableFields = (type: NodeType): number[] =>
  LINK_FIELDS.flatMap((f, i) => (f.owner === type && !f.readonly ? [i] : []));

/** A new entry for a type, with what the game needs at least. */
export function newEntry(type: NodeType, id: string, name: string, firstItem = "wood"): Obj {
  switch (type) {
    case "item":
      return { id, name, stack: 20 };
    case "recipe":
      return { id, name, at: "hand", in: [], out: { id: firstItem, n: 1 }, seconds: 4 };
    case "unlock":
      return { id, name, text: "", cost: [], seconds: 3, effects: {} };
    default:
      throw new Error(`New ${type}: not from this page`);
  }
}

/** Adds an entry to a file (the list is created when missing). */
export function addEntry(files: PhaseFiles, file: string, type: NodeType, entry: Obj): string {
  const f = files[file] as Obj;
  const list = LIST_OF[type];
  if (!Array.isArray(f[list])) f[list] = [];
  const key = entryKey(list, entry);
  if ((f[list] as Obj[]).some((e) => entryKey(list, e) === key)) throw new Error(`"${key}" already exists in ${file}`);
  (f[list] as Obj[]).push(entry);
  return nodeId(type, key);
}

/** Removes a node's entry from every file. */
export function deleteEntry(files: PhaseFiles, node: GraphNode): void {
  const list = LIST_OF[node.type];
  for (const file of node.files) {
    const arr = (files[file] as Obj)[list];
    if (!Array.isArray(arr)) continue;
    const i = (arr as Obj[]).findIndex((e) => entryKey(list, e) === node.key);
    if (i >= 0) arr.splice(i, 1);
  }
}

/** The ids of every link from or to this node, to tell the user what a delete would break. */
export function usersOf(g: Graph, node: GraphNode): string[] {
  return g.edges.filter((e) => e.field >= 0 && e.owner !== node.id && (e.from === node.id || e.to === node.id)).map((e) => e.owner);
}
