/** The button that draws every picture of the quarters again: their sheets, a few at a time, then those of the menus. */
import { configClient } from "../../../../libs/web/configClient.ts";
import { h } from "../../../../libs/web/dom.ts";
import { fetchJson } from "../../../../libs/web/http.ts";
import { icon } from "./icons.ts";

/** Sheets asked for in one go: the server stays free between two, and the page can say how far it is. */
const BATCH = 12;
const KITS = "asset-voxel-building-kit/";

/** What the last one did, said again once the page has been read anew. */
const SAID = "rebuilt";

/** `working`: told when it starts (true) and when it is over (false). */
export function rebuildButton(working: (on: boolean) => void): HTMLElement {
  const label = h("span", {}, "Refaire toutes les images"), bar = h("i", { class: "progress" }), note = h("span", { class: "rebuild-note", attrs: { role: "status" } }, sessionStorage.getItem(SAID));
  sessionStorage.removeItem(SAID);
  const button = h("button", { type: "button", class: "rebuild", title: "Redessine toutes les images des quartiers depuis leurs configurations" }, icon("redo"), label, bar);
  let going = false, stop = false;

  async function run() {
    going = true, stop = false, note.textContent = "", working(true);
    const say = (text: string, share: number) => (label.textContent = text, bar.style.width = `${share * 100}%`);
    let done = 0, made = 0;
    const failed: string[] = [], started = performance.now();
    try {
      say("Préparation…", 0);
      const { nodes } = await fetchJson<{ nodes: string[] }>("/api/config/graph", { cache: "no-store" });
      const all = nodes.filter((n) => n.startsWith(KITS));
      for (; done < all.length && !stop; done += BATCH) {
        const left = done ? (performance.now() - started) / done * (all.length - done) / 60_000 : 0;
        say(`Arrêter (${done} sur ${all.length}${left ? `, encore ${left < 1 ? "moins d’1" : Math.round(left)} min` : ""})`, done / all.length);
        for (const r of await configClient.build(all.slice(done, done + BATCH), { force: true })) {
          made += Object.values(r.built).flat().length;
          failed.push(...Object.keys(r.errors));
        }
      }
      if (!stop) say("Les images des menus…", 1), await fetchJson("/quarter-inventory/api/thumbs", { method: "POST" });
      note.textContent = `${stop ? "Arrêté. " : ""}${made} images refaites${failed.length ? `, ${new Set(failed).size} en erreur : ${[...new Set(failed)].slice(0, 3).map((k) => k.slice(k.indexOf("/") + 1)).join(", ")}` : ""}.`;
    } catch (e) {
      note.textContent = `Interrompu après ${made} images : ${(e as Error).message}`;
    }
    going = false, say("Refaire toutes les images", 0);
    if (made) sessionStorage.setItem(SAID, note.textContent!);
    working(false);
  }
  button.addEventListener("click", () => {
    if (going) stop = true, label.textContent = "Arrêt…";
    else void run();
  });
  return h("div", { class: "rebuild-box" }, button, note);
}
