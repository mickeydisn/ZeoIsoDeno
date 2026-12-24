/// <reference lib="dom" />
/**
 * The saves panel: every saved game of both games, in this browser and in the project's files, and what can be
 * done with each. The page links ./lib/css/theme.css, base.css and ./lib/saves/saves.css, then:
 *
 *   const panel = mountSavesPanel(host, { onOpen: (row) => … });   // "View on the map": row.file and/or row.browser
 *   panel.select(id);                                             // marks the save being looked at
 */
import { SAVE_GAMES, type SaveMeta } from "../../engine/saves/format.ts";
import { h } from "../dom.ts";
import { importSave, listing, type Listing, panelContext, type PanelContext, removeSave, saveToProject } from "./actions.ts";
import { confirmBox, nameBox } from "./dialogs.ts";
import { gameSaves } from "./gameSaves.ts";
import { GAMES } from "./labels.ts";
import type { Row } from "./rows.ts";
import { type RowActions, rowView } from "./rowView.ts";

export interface SavesPanelOptions {
  /** "View on the map" shows when given. */
  onOpen?: (row: Row) => void;
  context?: PanelContext;
}

export function mountSavesPanel(host: HTMLElement, options: SavesPanelOptions = {}): { refresh(): Promise<void>; select(id: string): void } {
  const c = options.context ?? panelContext();
  const root = h("div", { class: "savepanel" }), status = h("p", { class: "sp-status", attrs: { role: "status" } }), body = h("div", { class: "sp-body" });
  let shown: Listing = { rows: [], broken: [], problems: [] }, busy = false, selected = "";
  const mark = () => body.querySelectorAll<HTMLElement>(".sp-row").forEach((r) => r.toggleAttribute("aria-current", r.dataset.id === selected));

  const say = (text: string, bad = false) => {
    status.textContent = text;
    status.classList.toggle("bad", bad);
  };

  async function draw(): Promise<void> {
    try {
      shown = await listing(c);
    } catch (e) {
      console.warn("Saves:", e);
      body.replaceChildren(h("p", { class: "sp-empty" }, "The games of this browser are untouched."));
      return say((e as Error).message, true);
    }
    const games = SAVE_GAMES.map((game) => {
      const rows = shown.rows.filter((r) => r.game === game);
      return h("section", { class: "sp-game" },
        h("h3", null, `${GAMES[game].name} `, h("span", null, String(rows.length))),
        rows.length ? h("ul", null, ...rows.map((r) => rowView(r, actions))) : h("p", { class: "sp-empty" }, "No saved game."));
    });
    const broken = shown.broken.length ? [h("p", { class: "sp-broken" }, `Files that cannot be read (left as they are): ${shown.broken.join(", ")}`)] : [];
    body.replaceChildren(...broken, ...games);
    mark();
    if (shown.problems.length) say(shown.problems.join(" "), true);
  }

  /** One action at a time; the list is drawn again after it, whatever happened. */
  async function act(work: () => Promise<string | void>): Promise<void> {
    if (busy) return;
    busy = true;
    root.classList.add("busy");
    say("");
    let message = "", bad = false;
    try {
      message = await work() ?? "";
    } catch (e) {
      console.warn("Saves:", e);
      message = (e as Error).message, bad = true;
    }
    await draw();
    if (message) say(message, bad);
    busy = false;
    root.classList.remove("busy");
  }

  async function load(row: Row): Promise<string | void> {
    const file = row.file!, thing = file.game === "iso2" ? "land" : "world";
    const lines = [`"${file.name}" is put in this browser and the game opens. The file itself does not change: play goes on in an auto save.`];
    if (!row.browser || row.where !== "same") lines.push(`If this browser holds another game for this ${thing}, it is first kept as a named save.`);
    if (file.game === "iso1") lines.push("The map of this world, here and on the server, becomes the one of this save.");
    if (!await confirmBox(`Load "${file.name}"`, lines, "Load and play")) return;
    await c.saves.put(await c.client.read(file.game, file.id));
    await gameSaves(file.game, c).load(file.id);
    location.assign(GAMES[file.game].url);
  }

  async function saveAs(row: Row): Promise<string | void> {
    const save = row.browser!, saves = gameSaves(save.game, c);
    const name = await nameBox("Save the browser's game as", row.file?.kind === "named" ? row.file.name : "", "Save");
    if (!name) return;
    let done = await saves.saveAs(name, save.land);
    if (done.status === "exists") {
      if (!await confirmBox(`Replace "${done.meta.name}"`, ["A save already has this name. It is replaced by the game this browser holds."], "Replace", true)) return;
      done = await saves.saveAs(name, save.land, { overwrite: true });
    }
    return done.status === "saved" ? `Saved as "${done.meta.name}".` : "This browser holds no game there.";
  }

  async function remove(row: Row): Promise<string | void> {
    const file = row.file!;
    const stays = !row.browser ? "This browser does not hold this save." : row.where === "same" ? "The game in this browser stays." : "The game in this browser stays; it is not the same as this file.";
    if (!await confirmBox(`Delete "${file.name}"`, [`The file iso-saves/${file.file} is removed.`, stays, "If it was committed, Git can bring it back."], "Delete", true)) return;
    await removeSave(c, file);
    return `"${file.name}" deleted.`;
  }

  async function exportFile(file: SaveMeta): Promise<void> {
    const save = await c.client.read(file.game, file.id);
    const url = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: "application/json" }));
    h("a", { href: url, download: file.file.split("/")[1] }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const actions: RowActions = {
    load: (row) => void act(() => load(row)),
    view: options.onOpen,
    toProject: (row) => void act(async () => (await saveToProject(c, [row.browser!])).join(" ") || "Copied to the project."),
    saveAs: (row) => void act(() => saveAs(row)),
    rename: (file) => void act(async () => {
      const name = await nameBox("Rename the save", file.name, "Rename");
      if (name) await c.client.rename(file.game, file.id, name);
    }),
    duplicate: (file) => void act(async () => `"${(await c.client.duplicate(file.game, file.id)).name}" made.`),
    exportFile: (file) => void act(() => exportFile(file)),
    remove: (row) => void act(() => remove(row)),
  };

  const picker = h("input", { type: "file", hidden: true, accept: ".json,application/json" });
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) void act(async () => `"${(await importSave(c, await file.text(), file.name)).name}" imported.`);
  });

  const button = (text: string, run: () => void) => h("button", { type: "button", onclick: run }, text);
  root.append(
    h("header", { class: "sp-head" },
      h("h2", null, "Saved games"),
      h("div", { class: "sp-actions" },
        button("Save all browser games to the project", () => void act(async () => {
          // a game some file already holds, or whose file is newer, is left alone
          const held = new Set(shown.rows.flatMap((r) => r.browser && r.file && (r.where === "same" || r.where === "file-newer") ? [r.browser.key] : []));
          const list = [...new Map(shown.rows.flatMap((r) => r.browser && !held.has(r.browser.key) ? [[r.browser.key, r.browser] as const] : [])).values()];
          if (!list.length) return "Every game of this browser is already in the project.";
          return (await saveToProject(c, list)).join(" ") || `${list.length} game(s) saved to the project.`;
        })),
        button("Import a file", () => picker.click()),
        button("Refresh", () => void act(() => Promise.resolve())),
        picker)),
    status,
    body,
  );
  host.append(root);
  body.append(h("p", { class: "sp-empty" }, "Reading the saves…"));
  void act(() => Promise.resolve());
  return { refresh: () => draw(), select: (id) => (selected = id, mark()) };
}
