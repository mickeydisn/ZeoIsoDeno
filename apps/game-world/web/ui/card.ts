/// <reference lib="dom" />
/** The read-only card of the thing clicked. */
import { h } from "../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../libs/web/itemIcons.ts";
import { appHref } from "../../../../libs/web/appNav.ts";
import { LAYER_NAMES, type Entity } from "../world/model.ts";

export function renderCard(root: HTMLElement, e: Entity | null, close: () => void): void {
  root.hidden = !e;
  if (!e) return root.replaceChildren();
  const icon = e.icon?.();
  root.replaceChildren(
    h(
      "header",
      null,
      h("span", { class: "swatch big", style: { "--c": e.color } }, icon ? h("img", { src: icon, alt: "" }) : null),
      h("div", null, h("h2", null, e.name), h("p", null, e.typeName === e.name ? LAYER_NAMES[e.layer] : e.typeName)),
      h("button", { type: "button", class: "card-close", title: "Close (Esc)", attrs: { "aria-label": "Close" }, onclick: close }, "×"),
    ),
    h("dl", null, ...e.facts.flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)])),
    ...holdings(e),
    h("div", { class: "card-links" }, ...e.links.map((l) => h("a", { class: "btn", href: appHref(l.href), target: "_blank" }, `${l.label} ↗`))),
  );
}

/** What the building holds: a row for each item, under the name of its group. */
function holdings(e: Entity): HTMLElement[] {
  if (!e.contents) return [];
  if (!e.contents.length) return [h("p", { class: "card-empty" }, e.ghost ? "Not built yet: nothing inside." : "Nothing inside.")];
  return e.contents.map((g) =>
    h("section", { class: "card-holding" },
      h("h3", null, h("span", null, g.title), h("span", null, g.cap ? `${g.total} / ${g.cap}` : String(g.total))),
      h("ul", null, ...g.items.map((s) => h("li", null, h("img", { src: iconUrl(s.id), alt: "" }), h("span", null, s.name), h("b", null, s.cap ? `${s.n} / ${s.cap}` : String(s.n))))),
    )
  );
}
