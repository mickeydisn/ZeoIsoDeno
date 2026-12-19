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
