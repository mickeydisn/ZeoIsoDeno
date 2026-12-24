/** A readable screen when something breaks, instead of a frozen map and a line in the console. */
import { el } from "../menu/head/dom.ts";

export function showError(message: string): void {
  let screen = document.getElementById("errorScreen");
  if (!screen) {
    const reload = el("button", { class: "dlg-btn is-primary", title: "Charger le jeu à nouveau" }, "Recharger");
    reload.addEventListener("click", () => location.reload());
    const close = el("button", { class: "dlg-btn", title: "Fermer et continuer" }, "Continuer");
    screen = el("div", { id: "errorScreen", class: "hud-screen", role: "alertdialog", "aria-label": "Erreur" },
      el("div", { class: "hud-card" },
        el("h2", {}, "Un problème est arrivé"),
        el("p", {}, "Ta carte est gardée pendant que tu joues. Tu peux recharger la page."),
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
  worker.addEventListener("error", (e) => showError((e as ErrorEvent).message || "Le jeu n'a pas pu démarrer."));
}
