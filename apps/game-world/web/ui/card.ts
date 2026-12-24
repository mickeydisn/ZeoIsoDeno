/// <reference lib="dom" />
/** The read-only card of the thing clicked. */
import { h } from "../../../../libs/web/dom.ts";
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
    h("div", { class: "card-links" }, ...e.links.map((l) => h("a", { class: "btn", href: appHref(l.href), target: "_blank" }, `${l.label} ↗`))),
  );
}
