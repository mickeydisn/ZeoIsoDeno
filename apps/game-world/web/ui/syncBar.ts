/// <reference lib="dom" />
/**
 * The sync bar of the header: how many chunks wait for the server, and the
 * "Sync to server" button. It saves nothing itself: the button calls back
 * into app.ts, which asks the engine to push.
 */
import { byId } from "../../../../libs/web/dom.ts";

/** "Local only · 3 chunks not synced", or "All synced". */
export function syncText(pending: number): string {
  if (pending <= 0) return "All synced";
  return `Local only · ${pending} chunk${pending === 1 ? "" : "s"} not synced`;
}

/** The status line after a push: "Pushed 3, failed 0". */
export function pushedText(pushed: number, failed: number): string {
  return `Pushed ${pushed}, failed ${failed}`;
}

export interface SyncBar {
  /** Shows the pending count; `syncing` disables the button while a push runs. */
  set(pending: number, syncing: boolean): void;
}

/** Binds the bar of index.html (`#syncText`, `#btnSync`). */
export function mountSyncBar(onSync: () => void): SyncBar {
  const text = byId("syncText");
  const btn = byId<HTMLButtonElement>("btnSync");
  btn.addEventListener("click", () => onSync());
  return {
    set(pending, syncing) {
      text.textContent = syncing ? "Syncing…" : syncText(pending);
      text.classList.toggle("is-pending", pending > 0 && !syncing);
      btn.disabled = pending <= 0 || syncing;
    },
  };
}
