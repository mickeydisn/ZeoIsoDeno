/// <reference lib="dom" />
/** The saves of the project and of this browser in a select, for an editor that shows what one holds. Read only. */
import { h } from "../dom.ts";
import { collect, type Entry, panelContext } from "./entries.ts";

const GAME = { iso1: "Creation mode", iso2: "Iso game 2" };

/** Fills `select` (first option: `none`) and returns the saves by the value of their option. */
export async function saveOptions(select: HTMLSelectElement, none: string): Promise<Map<string, Entry>> {
  let found: Entry[] = [];
  try {
    found = (await collect(panelContext())).entries.filter((e) => e.content);
  } catch (e) {
    console.warn("The saves cannot be listed", e);
  }
  const group = (label: string, list: Entry[]) =>
    list.length ? [h("optgroup", { label }, ...list.map((e) => h("option", { value: e.key }, `${e.name} · ${GAME[e.game]}`)))] : [];
  select.replaceChildren(
    h("option", { value: "" }, none),
    ...group("Project files", found.filter((e) => e.kind === "file")),
    ...group("This browser", found.filter((e) => e.kind !== "file")),
  );
  return new Map(found.map((e) => [e.key, e]));
}
