/// <reference lib="dom" />
/**
 * The list of the worlds (worlds.ts) as Iso game, its creation mode and the title of Iso game 2 show it: one clean
 * row per world (press: open), small icons to rename and erase, and a line to make a new one.
 */
import { h } from "../dom.ts";
import { lineIcon } from "../icons.ts";
import { createWorld, eraseWorld, FIXED_WORLDS, type Lang, listWorlds, type NameProblem, renameWorld, type World, worldOpen, worldsContext, worldUrl } from "./worlds.ts";

const WORDS = {
  en: {
    reading: "Reading the worlds…", open: "Open", current: "open now", tiles: (n: number) => (n === 1 ? "1 changed tile" : `${n} changed tiles`), never: "not changed yet",
    rename: "Rename", erase: "Erase", newName: "Name of a new world", create: "New world", ok: "OK", cancel: "Cancel",
    ask: (n: string) => `Erase “${n}” for good? Its saved games stay.`, inUse: "This world is open in a tab: close it first.",
    empty: "Give the world a name.", taken: "A world already has this name.", failed: "Nothing was changed: ",
  },
  fr: {
    reading: "Lecture des mondes…", open: "Ouvrir", current: "ouvert ici", tiles: (n: number) => (n === 1 ? "1 case changée" : `${n} cases changées`), never: "pas encore changé",
    rename: "Renommer", erase: "Effacer", newName: "Nom d'un nouveau monde", create: "Nouveau monde", ok: "OK", cancel: "Annuler",
    ask: (n: string) => `Effacer «\u00a0${n}\u00a0» pour de bon ? Ses sauvegardes restent.`, inUse: "Ce monde est ouvert dans un onglet : ferme-le d'abord.",
    empty: "Donne un nom au monde.", taken: "Un monde porte déjà ce nom.", failed: "Rien n'a été changé : ",
  },
};

const CSS = /* css */ `
.wl { display: flex; flex-direction: column; gap: 6px; min-height: 0; text-align: left; }
.wl-rows { display: flex; flex-direction: column; gap: 4px; overflow: auto; min-height: 0; }
.wl-item { display: flex; align-items: center; gap: 6px; flex: none; }
.wl button, .wl input { font: inherit; color: #fff; border: 0; box-shadow: none; }
.wl .wl-row { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 14px; margin: 0; padding: 8px 14px; min-height: 40px; border-radius: 12px; background: #4b4b4e; text-align: left; cursor: pointer; }
.wl .wl-row:hover { background: #5a5a5e; }
.wl .wl-now { box-shadow: inset 0 0 0 2px #e8b64c; }
.wl-row b { overflow-wrap: anywhere; }
.wl-row span { opacity: .7; font-size: 13px; font-weight: 400; }
.wl .wl-icon { flex: none; display: grid; place-items: center; width: 34px; height: 34px; margin: 0; padding: 0; border-radius: 50%; background: #4b4b4e; cursor: pointer; }
.wl .wl-icon:hover { background: #6a6a6f; }
.wl .wl-icon.wl-danger:hover { background: #a63d2a; }
.wl .wl-gap { flex: none; width: 34px; }
.wl .wl-input { flex: 1; min-width: 0; min-height: 36px; box-sizing: border-box; padding: 6px 12px; border-radius: 12px; background: #2c2c2f; }
.wl .wl-small { flex: none; min-height: 36px; margin: 0; padding: 6px 14px; border-radius: 18px; background: #4b4b4e; cursor: pointer; }
.wl .wl-small.wl-danger { background: #a63d2a; }
.wl-ask { flex: 1; }
.wl-status { margin: 0; color: #ffb4a8; }
.wl-status:empty { display: none; }
`;

export interface WorldListOptions {
  lang: Lang;
  /** The world this page has open, if it has one. */
  current?: string;
  /** Opens a world (never the current one). */
  open(id: string): void | Promise<void>;
}

export function worldList({ lang, current, open }: WorldListOptions): HTMLElement {
  if (!document.getElementById("WorldListStyle")) document.head.append(h("style", { id: "WorldListStyle" }, CSS));
  const w = WORDS[lang], c = worldsContext();
  const status = h("p", { class: "wl-status", attrs: { role: "status" } });
  const rows = h("div", { class: "wl-rows" }, h("p", null, w.reading));
  const say = (text: string) => (status.textContent = text);
  const run = async (work: () => unknown) => {
    say("");
    try {
      await work();
    } catch (e) {
      say(w.failed + (e as Error).message);
    }
  };
  const small = (label: string, on: () => void, cls = "") => h("button", { type: "button", class: `wl-small ${cls}`, onclick: on }, label);
  const icon = (name: "rename" | "trash", label: string, on: () => void) =>
    h("button", { type: "button", class: `wl-icon${name === "trash" ? " wl-danger" : ""}`, title: label, attrs: { "aria-label": label }, onclick: on }, lineIcon(name, 17));
  /** A text field whose keys never reach the map. */
  const field = (label: string, value: string, enter: () => void) => {
    const input = h("input", { type: "text", class: "wl-input", value, maxLength: 60, placeholder: label, autocomplete: "off", attrs: { "aria-label": label } }) as HTMLInputElement;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") return;
      e.stopPropagation();
      if (e.key === "Enter") enter();
    });
    return input;
  };

  function renaming(world: World, item: HTMLElement): void {
    const done = () =>
      void run(async () => {
        const problem: NameProblem | undefined = await renameWorld(c, world.id, input.value, lang);
        if (problem) return say(w[problem]);
        await draw();
      });
    const input = field(w.rename, world.name, done);
    item.replaceChildren(input, small(w.ok, done), small(w.cancel, () => void run(draw)));
    input.focus();
    input.select();
  }

  function erasing(world: World, item: HTMLElement): void {
    const erase = () =>
      void run(async () => {
        if (await worldOpen(world.id)) say(w.inUse);
        else await eraseWorld(c, world.id);
        await draw();
      });
    item.replaceChildren(h("span", { class: "wl-ask" }, w.ask(world.name)), small(w.erase, erase, "wl-danger"), small(w.cancel, () => void run(draw)));
  }

  function row(world: World): HTMLElement {
    const facts = [
      world.current ? w.current : "",
      world.tiles ? w.tiles(world.tiles) : w.never,
      world.changed ? new Date(world.changed).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "",
    ].filter(Boolean).join(" · ");
    const main = h("button", { type: "button", class: `wl-row${world.current ? " wl-now" : ""}`, title: world.current ? world.name : `${w.open}: ${world.name}`, dataset: { world: world.id }, onclick: () => world.current || void run(() => open(world.id)) },
      h("b", null, world.name), h("span", null, facts));
    const item = h("div", { class: "wl-item" });
    const fixed = (FIXED_WORLDS as readonly string[]).includes(world.id);
    item.append(main, icon("rename", `${w.rename} ${world.name}`, () => renaming(world, item)),
      fixed || world.current ? h("span", { class: "wl-gap" }) : icon("trash", `${w.erase} ${world.name}`, () => erasing(world, item)));
    return item;
  }

  async function draw(): Promise<void> {
    rows.replaceChildren(...(await listWorlds(c, current, lang)).map(row));
  }

  const make = () =>
    void run(async () => {
      const made = await createWorld(c, name.value, lang);
      if ("problem" in made) return say(w[made.problem]);
      await open(made.id);
    });
  const name = field(w.newName, "", make);
  void run(draw);
  return h("div", { class: "wl" }, rows, h("div", { class: "wl-item" }, name, small(w.create, make)), status);
}

/** In place of a page whose world another page holds: said, with the list to open another. Never resolves. */
export function showWorldTaken(lang: Lang, id: string): Promise<never> {
  const text = lang === "fr"
    ? ["Ce monde est déjà ouvert", "Il est ouvert dans un autre onglet ou une autre application : ferme-le puis recharge la page, ou choisis un autre monde.", "Recharger"]
    : ["This world is already open", "It is open in another tab or app: close it there and reload this page, or choose another world.", "Reload"];
  document.body.append(h("div", { id: "worldTaken", attrs: { role: "alertdialog", style: "position:fixed;inset:0;z-index:5000;display:grid;place-items:center;background:#232325;color:#fff;font-family:system-ui,sans-serif;padding:16px;overflow:auto" } },
    h("div", { attrs: { style: "width:min(34rem,100%);display:flex;flex-direction:column;gap:12px" } },
      h("h2", null, text[0]), h("p", null, text[1]),
      worldList({ lang, current: undefined, open: (other) => location.assign(worldUrl(other)) }),
      h("p", null, h("a", { href: location.href, attrs: { style: "color:#9cf" } }, text[2])))));
  return new Promise<never>(() => {});
}
