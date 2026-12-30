/// <reference lib="dom" />
/** The in-page questions of the editors (css: studio.css): a name, a yes or no. */
import { h } from "../dom.ts";
import { button } from "../ui/controls.ts";

/** Asks for a file name; null when cancelled. `taken`: names already used. */
export function askName(title: string, value: string, taken: (name: string) => boolean): Promise<string | null> {
  return new Promise((done) => {
    const input = h("input", { type: "text", value, autocomplete: "off", spellcheck: false });
    const error = h("p", { class: "st-error", attrs: { role: "alert" } });
    const ok = h("button", { type: "submit", class: "primary" }, "Create");
    const form = h("form", null, h("h2", null, title), h("label", { class: "field" }, "Name (letters, digits, _ and -)", input), error, h("div", { class: "btn-row" }, ok, button("Cancel", () => dialog.close())));
    const dialog = h("dialog", { class: "st-dialog" }, form);
    let answer: string | null = null;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) error.textContent = "Use letters, digits, _ and - only.";
      else if (taken(name)) error.textContent = `"${name}" already exists.`;
      else answer = name, dialog.close();
    });
    dialog.addEventListener("close", () => (dialog.remove(), done(answer)));
    document.body.append(dialog);
    dialog.showModal();
    input.select();
  });
}

/** A yes / no question before something is lost. */
export function askSure(question: string, yes: string): Promise<boolean> {
  return new Promise((done) => {
    let answer = false;
    const dialog = h("dialog", { class: "st-dialog" }, h("p", null, question), h("div", { class: "btn-row" }, button(yes, () => (answer = true, dialog.close()), { class: "danger solid" }), button("Cancel", () => dialog.close())));
    dialog.addEventListener("close", () => (dialog.remove(), done(answer)));
    document.body.append(dialog);
    dialog.showModal();
  });
}
