/// <reference lib="dom" />
/** What a row does not say: shown beside the map when the row is clicked. */
import { h } from "../dom.ts";
import type { Entry } from "./entries.ts";
import { factRows, GAMES, KINDS, landText, sizeText, SYNC, whenText } from "./labels.ts";

function copies(e: Entry): string {
  if (e.kind === "view") return "On the server, not a saved game of this page";
  const server = e.file ? `Server: iso-saves/${e.file.file} (goes to Git with the next commit)` : "";
  const browser = e.kind !== "file" || e.local ? "This browser" : e.held ? `This browser: ${e.held}` : "";
  return [browser, server].filter(Boolean).join("\n");
}

/** `play`: given when the save can be put in its game safely. */
export function renderDetail(root: HTMLElement, e: Entry | null, play?: () => void): void {
  if (!e) return root.replaceChildren();
  const rows: [string, string][] = [
    ["Game", GAMES[e.game].name],
    ["Kind", KINDS[e.kind]],
    ["Date", e.date ? whenText(e.date) : "not recorded"],
    ["Land", landText(e)],
    ...factRows(e),
    ["Size", e.size ? sizeText(e.size) : ""],
    ["Copies", copies(e)],
    ["Sync", e.kind === "view" ? "" : e.kind === "file" ? (!e.local && !e.held ? "Not in this browser" : e.sync === "synced" ? "Same in this browser" : "This browser's copy differs") : SYNC[e.sync]],
  ];
  root.replaceChildren(
    h("section", { class: "sp-detail" },
      h("h2", null, "Save"),
      h("h3", null, e.name),
      h("dl", null, ...rows.filter(([, v]) => v).flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)])),
      ...(e.notes ?? []).map((n) => h("p", null, n)),
      e.problem ? h("p", { class: "bad" }, `Cannot be read: ${e.problem}`) : null,
      play ? h("button", { type: "button", class: "primary", onclick: play }, "Load and play") : null),
  );
}
