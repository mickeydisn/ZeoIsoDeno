/// <reference lib="dom" />
/** One table of the panel: a quiet line a save, its icon actions on hover, focus or selection. */
import { h } from "../dom.ts";
import { type IconName, lineIcon } from "../icons.ts";
import type { Entry, Kind } from "./entries.ts";
import { dayText, GAMES, keyFacts, KINDS, SYNC, whenText } from "./labels.ts";
import { canDelete } from "./manage.ts";

export interface RowActions {
  open(e: Entry): void;
  sync(e: Entry): void;
  toBrowser(e: Entry): void;
  rename(e: Entry, name: string): void;
  download(e: Entry): void;
  duplicate(e: Entry): void;
  remove(e: Entry): void;
}

const KIND_ICON: Record<Kind, IconName | null> = { play: "play", auto: "clock", named: null, file: "file", view: "eye" };

export function iconButton(name: IconName, label: string, run: () => void, extra = ""): HTMLButtonElement {
  return h("button", { type: "button", class: `sp-icon ${extra}`, title: label, attrs: { "aria-label": label }, onclick: run }, lineIcon(name)) as HTMLButtonElement;
}

const mark = (name: IconName, label: string, tone: string) => h("span", { class: `sp-mark ${tone}`, title: label, attrs: { role: "img", "aria-label": label } }, lineIcon(name, 15));

/** The name becomes a field: Enter keeps it, Escape or leaving gives it up. */
function edit(row: HTMLElement, e: Entry, done: (name: string) => void): void {
  const field = h("input", { type: "text", value: e.name, maxLength: 80, class: "sp-edit", attrs: { "aria-label": `New name of ${e.name}` } }) as HTMLInputElement;
  // removing the field blurs it: once is enough
  let gone = false;
  const stop = () => {
    if (gone) return;
    gone = true;
    field.remove();
    row.classList.remove("editing");
  };
  field.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Escape") stop();
    if (ev.key !== "Enter") return;
    const name = field.value.trim();
    stop();
    if (name && name !== e.name) done(name);
  });
  field.addEventListener("blur", stop);
  row.classList.add("editing");
  row.append(field);
  field.focus();
  field.select();
}

export function entryRow(e: Entry, act: RowActions, noServer: boolean): HTMLElement {
  const icon = KIND_ICON[e.kind], game = GAMES[e.game];
  const row = h("li", { class: "sp-row", dataset: { key: e.key } });
  const actions = h("span", { class: "sp-acts" });
  if (e.kind !== "view") {
    if (e.kind === "file") actions.append(iconButton("toBrowser", "Copy to browser", () => act.toBrowser(e)));
    else if (!noServer && !e.problem) actions.append(iconButton("toServer", "Sync to server", () => act.sync(e)));
    actions.append(
      iconButton("rename", "Rename", () => edit(row, e, (name) => act.rename(e, name))),
      iconButton("download", "Download", () => act.download(e)),
      iconButton("duplicate", "Duplicate", () => act.duplicate(e)),
    );
    if (canDelete(e)) actions.append(iconButton("trash", "Delete", () => act.remove(e), "danger"));
  }
  row.append(
    h("button", { type: "button", class: "sp-main", onclick: () => act.open(e) },
      h("span", { class: "sp-kind", title: KINDS[e.kind] }, icon ? lineIcon(icon, 13) : null),
      h("span", { class: "sp-name", title: e.name }, e.name),
      e.table === "server" && e.kind === "file" ? h("span", { class: "sp-col sp-gamecol" }, game.short) : null,
      h("span", { class: "sp-col sp-date", title: e.date ? whenText(e.date) : "" }, e.date ? dayText(e.date) : ""),
      h("span", { class: "sp-col sp-fact" }, e.kind === "view" ? "view only" : keyFacts(e))),
    // on a file row, "synced" would say nothing: only a difference with the browser's copy is shown
    e.sync === "synced" && e.kind !== "file" ? mark("synced", SYNC.synced, "ok") : e.sync === "changed" ? mark("changed", SYNC.changed, "warn") : h("span", { class: "sp-mark" }),
    actions,
  );
  return row;
}
