/// <reference lib="dom" />
/**
 * The saves panel: three tables (Iso game 2 and Iso game in this browser, the project's files), and what can be
 * done with each save. The page links ./lib/css/theme.css, base.css and ./lib/saves/saves.css, then:
 *
 *   const panel = mountSavesPanel(host, { detail, onOpen: (entry) => … });
 *   const all = await panel.ready;   // the rows
 *   panel.select(key);               // marks the row looked at and fills `detail`
 */
import { h } from "../dom.ts";
import { choiceBox, confirmBox } from "./dialogs.ts";
import { renderDetail } from "./detail.ts";
import { collect, type Entry, panelContext, type PanelContext, type Saves } from "./entries.ts";
import { gameSaves } from "./gameSaves.ts";
import { GAMES, TABLES } from "./labels.ts";
import { asFile, deleteWords, duplicate, fileNameOf, importSave, remove, rename } from "./manage.ts";
import { toBrowser, toServer } from "./sync.ts";
import { entryRow, iconButton, type RowActions } from "./table.ts";
import { validWorld, worldOpen } from "./worlds.ts";

export interface SavesPanelOptions {
  /** A row is clicked. */
  onOpen?: (e: Entry) => void;
  /** Where the clicked row is told in full. */
  detail?: HTMLElement;
  context?: PanelContext;
}

export interface SavesPanel {
  ready: Promise<Entry[]>;
  refresh(): Promise<void>;
  select(key: string): void;
}

export function mountSavesPanel(host: HTMLElement, options: SavesPanelOptions = {}): SavesPanel {
  const c = options.context ?? panelContext();
  const root = h("div", { class: "savepanel" }), status = h("p", { class: "sp-status", attrs: { role: "status" } }), body = h("div", { class: "sp-body" });
  let shown: Saves = { entries: [], broken: [], problems: [] }, busy = false, selected = "";

  const say = (text: string, bad = false) => {
    status.textContent = text;
    status.classList.toggle("bad", bad);
  };

  const playable = (e: Entry) => (e.kind === "named" || e.kind === "file") && !e.problem && (e.game === "iso2" || validWorld(e.land!.id));
  /** A world of Iso game (its row in this browser) opens as it is: the main one in Iso game, another in the creation page. */
  const openable = (e: Entry) => e.kind === "play" && e.game === "iso1" && validWorld(e.land!.id);
  const worldPage = (id: string) => `${id === "default" ? GAMES.iso1.url : "/game-iso2/create.html"}?world=${id}`;

  function mark(): void {
    body.querySelectorAll<HTMLElement>(".sp-row").forEach((r) => r.toggleAttribute("aria-current", r.dataset.key === selected));
    const e = shown.entries.find((x) => x.key === selected) ?? null;
    if (!options.detail) return;
    if (e && openable(e)) renderDetail(options.detail, e, () => location.assign(worldPage(e.land!.id)), e.land!.id === "default" ? "Open in Iso game" : "Open in the creation mode");
    else renderDetail(options.detail, e, e && playable(e) ? () => void act(() => play(e)) : undefined);
  }

  async function draw(): Promise<void> {
    shown = await collect(c);
    const tables = TABLES.map(({ id, title, empty }) => {
      const rows = shown.entries.filter((e) => e.table === id);
      const none = id === "server" && shown.noServer ? shown.noServer : empty;
      return h("section", { class: "sp-table" },
        h("h3", null, title, h("span", null, String(rows.length))),
        rows.length ? h("ul", null, ...rows.map((e) => entryRow(e, actions, !!shown.noServer))) : h("p", { class: "sp-empty" }, none));
    });
    const broken = shown.broken.length ? [h("p", { class: "sp-broken" }, `Files that cannot be read (left as they are): ${shown.broken.join(", ")}`)] : [];
    body.replaceChildren(...broken, ...tables);
    mark();
    if (shown.problems.length) say(shown.problems.join(" "), true);
  }

  /** One action at a time; the tables are drawn again after it, whatever happened. */
  async function act(work: () => Promise<string | void>): Promise<void> {
    if (busy) return;
    busy = true;
    root.classList.add("busy");
    say("Working…");
    let message = "", bad = false;
    try {
      message = await work() ?? "";
    } catch (e) {
      console.warn("Saves:", e);
      message = (e as Error).message, bad = true;
    }
    say(message, bad);
    await draw().catch((e) => say((e as Error).message, true));
    busy = false;
    root.classList.remove("busy");
  }

  async function play(e: Entry): Promise<string | void> {
    const lines = [`"${e.name}" is put in the game, which opens. The save itself does not change.`, "A game it replaces is first kept as a named save."];
    if (e.game === "iso1") lines.push("The map of this world in this browser becomes the one of this save.");
    lines.push("Close the game in other tabs first.");
    if (!await confirmBox(`Load "${e.name}"`, lines, "Load and play")) return;
    const local = e.kind === "named" ? e.local! : await toBrowser(c, e, choiceBox);
    if (!local) return;
    if (e.game === "iso1" && await worldOpen(e.land!.id)) throw new Error("This world is open in a tab: close it first. Nothing was changed.");
    await gameSaves(e.game, c).load(local.id);
    location.assign(e.game === "iso1" ? worldPage(e.land!.id) : GAMES[e.game].url);
  }

  const actions: RowActions = {
    open(e) {
      selected = e.key;
      mark();
      options.onOpen?.(e);
    },
    sync: (e) => void act(() => toServer(c, e, choiceBox)),
    toBrowser: (e) => void act(async () => {
      const meta = await toBrowser(c, e, choiceBox);
      return meta ? `"${meta.name}" is in this browser.` : "";
    }),
    rename: (e, name) => void act(() => rename(c, e, name)),
    duplicate: (e) => void act(async () => `"${await duplicate(c, e)}" made.`),
    download: (e) => void act(async () => {
      const save = await asFile(c, e);
      const url = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: "application/json" }));
      h("a", { href: url, download: fileNameOf(e.name) }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }),
    remove: (e) => void act(async () => {
      if (!await confirmBox(`Delete "${e.name}"`, deleteWords(e), "Delete", true)) return;
      await remove(c, e);
      if (selected === e.key) selected = "";
      return `"${e.name}" deleted.`;
    }),
  };

  const picker = h("input", { type: "file", hidden: true, accept: ".json,application/json" });
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) void act(async () => `"${(await importSave(c, await file.text(), file.name)).name}" imported.`);
  });

  root.append(
    h("header", { class: "sp-head" },
      h("h2", null, "Saved games"),
      iconButton("upload", "Open a save file (kept in this browser)", () => picker.click()),
      iconButton("refresh", "Read the saves again", () => void act(() => Promise.resolve())),
      picker),
    status,
    body,
  );
  host.append(root);
  body.append(h("p", { class: "sp-empty" }, "Reading the saves…"));
  const ready = draw().then(() => shown.entries);
  return {
    ready,
    refresh: draw,
    select(key) {
      selected = key;
      mark();
      body.querySelector(".sp-row[aria-current]")?.scrollIntoView({ block: "nearest" });
    },
  };
}
