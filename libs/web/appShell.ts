/// <reference lib="dom" />
/**
 * The parts of the app shell every app shares (AGENT.md section 4):
 *
 * - `mountHelpToggle(app)`: the Help checkbox, in the header under the title.
 *   It shows the `.help` notes of the page (class `show-help` on <body>) and
 *   is remembered per app.
 * - `rememberSections(app, root)`: the side menu sections (`details.insp-sec`
 *   with an `id` or a `data-sec`) stay opened or closed across reloads.
 *   There is no Expand all / Collapse all: each section remembers its own state.
 */
import { h, readLocal, writeLocal } from "./dom.ts";

const helpKey = (app: string) => `help:${app}`;
const sectionsKey = (app: string) => `sections:${app}`;

/**
 * Puts the Help checkbox under the title (`header.top .brand`). `onChange` also
 * runs once at start. `label`: the checkbox text in the app's language ("Aide").
 */
export function mountHelpToggle(
  app: string,
  onChange?: (on: boolean) => void,
  label = "Help",
): HTMLInputElement {
  const brand = document.querySelector<HTMLElement>("header.top .brand");
  const old = document.getElementById("helpToggle");
  if (old instanceof HTMLInputElement && old.closest(".help-toggle")) {
    return old;
  }
  const input = h("input", {
    type: "checkbox",
    id: "helpToggle",
  }) as HTMLInputElement;
  input.checked = readLocal(helpKey(app)).on === true;
  const box = h(
    "label",
    { class: "check help-toggle", title: label === "Help" ? "Show a short note under each setting" : label },
    input,
    label,
  );
  (brand ?? document.body).append(box);

  const apply = () => {
    document.body.classList.toggle("show-help", input.checked);
    onChange?.(input.checked);
  };
  input.addEventListener("change", () => {
    writeLocal(helpKey(app), { on: input.checked });
    apply();
  });
  apply();
  return input;
}

/** Keeps the open state of every `details.insp-sec` under `root` (now and added later). */
export function rememberSections(app: string, root: ParentNode = document): void {
  const saved = readLocal(sectionsKey(app)) as Record<string, boolean>;
  const keyOf = (d: HTMLDetailsElement) => d.dataset.sec || d.id;

  const restore = (scope: ParentNode) => {
    scope.querySelectorAll<HTMLDetailsElement>("details.insp-sec").forEach((d) => {
      const k = keyOf(d);
      if (k && typeof saved[k] === "boolean") d.open = saved[k];
    });
  };
  restore(root);

  // <details> toggle does not bubble: listen in the capture phase.
  root.addEventListener("toggle", (ev) => {
    const d = ev.target as HTMLElement;
    if (!(d instanceof HTMLDetailsElement) || !d.classList.contains("insp-sec")) return;
    const k = keyOf(d);
    if (!k) return;
    saved[k] = d.open;
    writeLocal(sectionsKey(app), saved);
  }, true);

  // Sections an app builds later (re-rendered inspectors) get their state back.
  new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((n) => {
        if (n instanceof HTMLElement) {
          if (n.matches("details.insp-sec")) restore(n.parentElement ?? n);
          else restore(n);
        }
      });
    }
  }).observe(root instanceof Document ? root.body : root as Node, {
    childList: true,
    subtree: true,
  });
}
