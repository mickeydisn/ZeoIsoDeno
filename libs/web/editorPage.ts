/// <reference lib="dom" />
/** What every editor page does once: call editorPage for Ctrl+S, the warning before leaving with unsaved changes,
 *  the page's own shortcuts and what to do when its configs change elsewhere. */
import type { ConfigChange, ConfigFilter } from "./configClient.ts";
import { configClient } from "./configClient.ts";
import { isTyping, warnBeforeUnload } from "./dom.ts";

export interface EditorPage {
  /** Unsaved changes; given `changes` made elsewhere: unsaved changes that reading them would lose. */
  dirty(changes?: ConfigChange[]): boolean;
  /** Ctrl+S, once the field typed in has committed its value. */
  save(): void;
  /** A shortcut without Ctrl, outside of fields; true when it was one. */
  key?(event: KeyboardEvent): boolean;
  /** When a shortcut must wait (default: in any field). */
  typing?(): boolean;
  elsewhere?: {
    filter: ConfigFilter;
    /** The changes that count (default: all). */
    mine?(change: ConfigChange): boolean;
    /** Says that unsaved changes keep the page from reading them. */
    say(text: string, kind: "error"): void;
    /** Reads what changed; only called when no unsaved change would be lost. */
    reload(changes: ConfigChange[]): unknown;
  };
}

/** The status line of an editor whose unsaved changes keep it from reading what changed elsewhere. */
export function changedElsewhere(changes: ConfigChange[]): string {
  const names = [...new Set(changes.map((c) => c.name).filter(Boolean))].join(", ");
  return `${names || "Files"} changed elsewhere: Reload to see it (drops the unsaved changes).`;
}

export function keyKind(event: KeyboardEvent, typing: boolean): "save" | "key" | null {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") return "save";
  return typing || event.ctrlKey || event.metaKey || event.altKey ? null : "key";
}

export function editorPage(page: EditorPage): void {
  warnBeforeUnload(() => page.dirty());
  addEventListener("keydown", (event) => {
    const kind = keyKind(event, (page.typing ?? isTyping)());
    if (kind === "save") {
      event.preventDefault();
      if (isTyping()) (document.activeElement as HTMLElement).blur();
      page.save();
    } else if (kind === "key" && page.key?.(event)) event.preventDefault();
  });
  const other = page.elsewhere;
  if (!other) return;
  configClient.onSettled(other.filter, (all) => {
    const changes = other.mine ? all.filter(other.mine) : all;
    if (!changes.length) return;
    if (page.dirty(changes)) other.say(changedElsewhere(changes), "error");
    else void other.reload(changes);
  }, { others: true });
}
