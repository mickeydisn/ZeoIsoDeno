/** A readable screen when something breaks, instead of a frozen map and a line in the console. */
import { el } from "../menu/head/dom.ts";

export function showError(message: string): void {
  let screen = document.getElementById("errorScreen");
  if (!screen) {
    const reload = el("button", { class: "dlg-btn is-primary", title: "Load the game again" }, "Reload");
    reload.addEventListener("click", () => location.reload());
    const close = el("button", { class: "dlg-btn", title: "Close and keep playing" }, "Continue");
    screen = el("div", { id: "errorScreen", class: "hud-screen", role: "alertdialog", "aria-label": "Error" },
      el("div", { class: "hud-card" },
        el("h2", {}, "Something went wrong"),
        el("p", {}, "Your map is saved as you play. You can reload the page."),
        el("pre", { class: "error-message" }),
        el("div", { class: "hud-row" }, reload, close),
      ),
    );
    close.addEventListener("click", () => screen!.remove());
    document.body.appendChild(screen);
  }
  screen.querySelector(".error-message")!.textContent = message;
}

/** Errors of the page and of the worker's file itself. (Errors inside the worker arrive as `gameError`.) */
export function installErrorScreen(worker: Worker): void {
  globalThis.addEventListener("error", (e) => {
    // the "ResizeObserver loop" notice of the browser is harmless
    if (e.message && !e.message.includes("ResizeObserver")) showError(e.message);
  });
  globalThis.addEventListener("unhandledrejection", (e) => showError(String(e.reason?.message ?? e.reason)));
  worker.addEventListener("error", (e) => showError((e as ErrorEvent).message || "The game could not start."));
}
