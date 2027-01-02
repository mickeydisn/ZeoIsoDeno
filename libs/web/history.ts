/**
 * Undo / redo of a JSON state (no DOM: pure, tested in libs/tests/history_test.ts).
 *
 *   const history = new JsonHistory<Config>();
 *   history.push(before, "weight");          // before each edit: the state it replaces
 *   const back = history.undo(current);      // the state to restore, or null
 *   const again = history.redo(current);
 *
 * `coalesce`: edits pushed with the same key one after the other (a slider
 * being dragged, a field typed in) make a single undo step.
 */
export class JsonHistory<T> {
  private past: { json: string; label: string; key?: string }[] = [];
  private future: { json: string; label: string }[] = [];

  constructor(private readonly max = 200) {}

  /** Records `before`, the state an edit is about to replace. */
  push(before: T, label = "", coalesce?: string): void {
    this.future = [];
    const last = this.past.at(-1);
    if (coalesce && last?.key === coalesce) return;
    this.past.push({ json: JSON.stringify(before), label, key: coalesce });
    if (this.past.length > this.max) this.past.shift();
  }

  /** Ends a coalesced run: the next push makes a new step even with the same key. */
  seal(): void {
    const last = this.past.at(-1);
    if (last) delete last.key;
  }

  /** The state before the last edit (null: nothing to undo); `current` goes to the redo list. */
  undo(current: T): { state: T; label: string } | null {
    const step = this.past.pop();
    if (!step) return null;
    this.future.push({ json: JSON.stringify(current), label: step.label });
    return { state: JSON.parse(step.json), label: step.label };
  }

  redo(current: T): { state: T; label: string } | null {
    const step = this.future.pop();
    if (!step) return null;
    this.past.push({ json: JSON.stringify(current), label: step.label });
    return { state: JSON.parse(step.json), label: step.label };
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}

/**
 * For an editor that changes its state in place: call `commit()` after each edit, the state before it is kept.
 *
 *   const track = new SnapshotHistory(state());
 *   edit(); track.commit(state());
 *   const back = track.undo();                  // the state to put back, or null
 */
export class SnapshotHistory<T> {
  private history = new JsonHistory<T>();
  private last: string;

  constructor(current: T) {
    this.last = JSON.stringify(current);
  }

  /** Forgets every step: another file is open, or it was read again. */
  reset(current: T): void {
    this.history.clear();
    this.last = JSON.stringify(current);
  }

  /** Records an edit (nothing when the state did not change). `coalesce`: see JsonHistory. */
  commit(current: T, coalesce?: string): void {
    const json = JSON.stringify(current);
    if (json === this.last) return;
    this.history.push(JSON.parse(this.last), "", coalesce);
    this.last = json;
  }

  /** Ends a coalesced run (a drag released, a file saved). */
  seal(): void {
    this.history.seal();
  }

  undo(): T | null {
    return this.move("undo");
  }

  redo(): T | null {
    return this.move("redo");
  }

  get canUndo(): boolean {
    return this.history.canUndo;
  }

  get canRedo(): boolean {
    return this.history.canRedo;
  }

  private move(way: "undo" | "redo"): T | null {
    const step = this.history[way](JSON.parse(this.last));
    if (!step) return null;
    this.last = JSON.stringify(step.state);
    return step.state;
  }
}

/**
 * One SnapshotHistory per open file of an editor. `of(name, current)` when the file is shown (its state before any
 * edit), then `commit` and `step` by name.
 */
export class FileHistories<T> {
  private files = new Map<string, SnapshotHistory<T>>();

  of(name: string, current: T): SnapshotHistory<T> {
    let history = this.files.get(name);
    if (!history) this.files.set(name, history = new SnapshotHistory(current));
    return history;
  }

  commit(name: string, current: T, coalesce?: string): void {
    this.of(name, current).commit(current, coalesce);
  }

  seal(name: string): void {
    this.files.get(name)?.seal();
  }

  /** The state to put back in file `name`, or null. */
  step(name: string, way: "undo" | "redo"): T | null {
    return this.files.get(name)?.[way]() ?? null;
  }

  /** Puts the step before (or after) into `file.conf`. False: there is none. */
  stepInto(name: string, file: { conf: T }, way: "undo" | "redo"): boolean {
    const conf = this.step(name, way);
    if (conf === null) return false;
    file.conf = conf;
    return true;
  }

  can(name: string, way: "undo" | "redo"): boolean {
    const history = this.files.get(name);
    return !!history && (way === "undo" ? history.canUndo : history.canRedo);
  }

  /** Every file read again. */
  clear(): void {
    this.files.clear();
  }
}

/** The fields of a keyboard event that `undoKey` reads. */
export interface KeyPress {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/** Ctrl+Z: undo. Ctrl+Y or Ctrl+Shift+Z: redo. Else null. */
export function undoKey(e: KeyPress): "undo" | "redo" | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === "y") return "redo";
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  return null;
}
