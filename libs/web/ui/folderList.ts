/// <reference lib="dom" />
/** One folder of a left list (css: base.css .folder). What the user opened is kept by dom.ts rememberFolders. */
import { h } from "../dom.ts";

export function folder(o: { key?: string; class: string; title: (Node | string | false | null | undefined)[]; count?: number | string; tip?: string; items: Node[]; open: boolean }): HTMLDetailsElement {
  const details = h(
    "details",
    { class: o.class, dataset: o.key === undefined ? {} : { folder: o.key } },
    h("summary", o.tip ? { title: o.tip } : null, ...o.title, o.count !== undefined && h("span", { class: "count" }, o.count)),
    h("div", { class: "folder-items" }, ...o.items),
  );
  details.open = o.open;
  return details;
}
