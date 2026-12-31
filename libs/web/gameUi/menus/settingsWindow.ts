import { FPS_LIMITS } from "@iso-engine/core/pace.ts";
import { h } from "../../dom.ts";
import { detailMode, ACTIONS, AUTO_SCALE, autoScale, defaultSettings, describeQuality, actionKey, KEY_GROUPS, keyWarnings, LIMITS, QUALITIES, type Settings, WOOD_STYLES, type VolumeKey } from "../games/settings.ts";
import { type MenuCtx } from "./context.ts";
import { body, foot, segment, setting, switcher } from "./pieces.ts";
import { bareInput, button, cap, note, plural, tabBar, table, title } from "../kit/pieces.ts";

type Tab = "image" | "son" | "confort" | "touches";
const TABS: { id: Tab; label: string }[] = (["image", "son", "confort", "touches"] as const).map((id) => ({ id, label: cap(id) }));

export function installSettings(ctx: MenuCtx): void {
  // ---------- modals: settings and the book ----------

  /** The tab open; kept while the window is drawn again. */
  let tab: Tab = "image";
  const keysBox = h("div", { class: "keys" });
  /** An on/off setting, kept in the settings at once. */
  function onOff(key: "calm" | "shapes" | "muted" | "perf", label: string): HTMLElement {
    return setting(label, "", switcher(label, ctx.settings[key], (on) => {
      ctx.settings = { ...ctx.settings, [key]: on };
      ctx.commit();
    }, { set: key }));
  }

  function slider(label: string, key: "brightness" | "cameraSpeed" | "startZoom" | VolumeKey, say: (v: number) => string): HTMLElement {
    const lim = key in LIMITS ? LIMITS[key as keyof typeof LIMITS] : LIMITS.volume;
    const out = h("output", {}, say(ctx.settings[key]));
    const input = bareInput({ type: "range", min: String(lim.min), max: String(lim.max), step: String(lim.step), value: String(ctx.settings[key]), id: `set-${key}` });
    input.addEventListener("input", () => {
      ctx.settings = { ...ctx.settings, [key]: Number(input.value) };
      out.textContent = say(ctx.settings[key]);
      ctx.commit();
    });
    return setting(h("label", { htmlFor: `set-${key}` }, label), "", input, out);
  }

  /** A setting with a few values, kept at once. */
  function pick<K extends "quality" | "fps" | "wood" | "textScale">(key: K, label: string, values: readonly Settings[K][], name: (v: Settings[K]) => string, then = () => {}): HTMLElement {
    return segment(label, () => values.map((v) => ({ id: String(v), label: name(v) })), () => String(ctx.settings[key]), (id) => {
      ctx.settings = { ...ctx.settings, [key]: values.find((v) => String(v) === id)! };
      ctx.commit();
      then();
    }).el;
  }

  function settingsBody(): HTMLElement[] {
    const desc = h("small", {}, describeQuality(ctx.settings.quality));
    const status = h("p", { class: "ok", attrs: { role: "status" } });
    drawKeys();
    const percent = (v: number) => `${Math.round(v * 100)} %`;
    const panes: Record<Tab, () => (HTMLElement | null)[]> = {
      image: () => [
        ctx.stage.flat ? null : setting("Qualité", desc, pick("quality", "Qualité", QUALITIES, cap, () => (desc.textContent = describeQuality(ctx.settings.quality)))),
        setting("Images par seconde", "Une limite fait moins chauffer l'ordinateur. Le jeu va à la même vitesse.", pick("fps", "Images par seconde", FPS_LIMITS, (f) => f ? String(f) : "Sans limite")),
        ...(ctx.stage.flat ? [] : [
          slider("Luminosité", "brightness", percent),
          setting("Bois des chemins", "", pick("wood", "Bois des chemins", WOOD_STYLES, (w) => ({ paves: "Pavés", refendus: "Rondins", planches: "Planches" })[w])),
        ]),
        ...own,
        onOff("perf", "Afficher les performances"),
      ],
      son: () => [
        slider("Musique", "musicVolume", percent),
        slider("Ambiance", "ambienceVolume", percent),
        slider("Bruitages", "effectsVolume", percent),
        slider("Boutons et alertes", "uiVolume", percent),
        onOff("muted", "Couper le son"),
      ],
      confort: () => [
        setting("Taille des textes et des boutons", `Automatique : ${percent(autoScale(innerWidth, innerHeight))} sur cet écran.`,
          pick("textScale", "Taille des textes et des boutons", [AUTO_SCALE, 1, 1.1, 1.25, 1.4, 1.5], (z) => z === AUTO_SCALE ? "Automatique" : percent(z))),
        slider("Vitesse de la caméra", "cameraSpeed", (v) => `× ${v.toFixed(1).replace(".", ",")}`),
        slider("Zoom au départ (loin à près)", "startZoom", (v) => `environ ${Math.round(720 / v)} cases de haut`),
        onOff("calm", "Moins d'animations"),
        onOff("shapes", "Signes avec une forme en plus de la couleur"),
      ],
      touches: () => [note("Clique sur une touche, puis appuie sur la nouvelle. Échap annule."), keysBox],
    };
    // made once: the page's own rows keep what they show
    const own = ctx.stage.own?.rows() ?? [];
    const tabs = h("div"), pane = body();
    const show = (): void => {
      tabs.replaceChildren(tabBar(TABS, tab, (id) => {
        tab = id;
        show();
      }));
      pane.replaceChildren(...panes[tab]().filter((n): n is HTMLElement => !!n));
    };
    show();
    return [
      ctx.head("Paramètres"),
      tabs,
      pane,
      foot(button({ text: "Remettre par défaut", data: { do: "reset" }, press: () => {
        ctx.settings = defaultSettings();
        ctx.stage.own?.reset();
        ctx.commit();
        ctx.openModal("settings");
        ctx.modalBox.querySelector("[role=status]")!.textContent = "Paramètres remis par défaut.";
      } }),
      // opened from the game: the pause menu is one step away
      ctx.fromGame ? button({ text: "Menu pause", icon: "pause", data: { do: "pause" }, press: () => {
        ctx.fromGame = false;
        ctx.closeModal();
      } }) : null, status),
    ];
  }

  function drawKeys(): void {
    // a game with no quick bar does not list its keys
    const listed = ACTIONS;
    const warn = keyWarnings(ctx.settings.keys, listed);
    const line = (a: (typeof ACTIONS)[number]) =>
      h("div", { class: warn[a.id] ? "warn" : "" },
        h("span", {}, a.label, warn[a.id] ? h("small", { class: "warn" }, ` ${warn[a.id]}`) : null),
        button({ text: ctx.listening === a.id ? "Appuie sur une touche…" : actionKey(a.id, ctx.settings.keys[a.id], ctx.layout), mini: true, on: ctx.listening === a.id, data: { action: a.id }, press: () => {
          ctx.listening = ctx.listening === a.id ? null : a.id;
          ctx.refused = "";
          drawKeys();
        } }));
    const list = (rows: HTMLElement[]) => table("minmax(0, 1fr) auto", null, ...rows);
    const clashes = Object.keys(warn).length, extra = ctx.stage.own?.keys ?? [];
    keysBox.replaceChildren(
      ...(ctx.refused ? [note(ctx.refused, "warn")] : []),
      ...(clashes ? [note(`${plural(clashes, "touche")} en conflit, marquées en dessous.`, "warn")] : []),
      ...KEY_GROUPS.filter((g) => listed.some((a) => a.group === g)).flatMap((g) => [h("div", {}, title(g), list(listed.filter((a) => a.group === g).map(line)))]),
      ...(extra.length ? [list(extra.map(([key, what]) => h("div", {}, h("span", {}, what), h("kbd", {}, key))))] : []),
      note(`Fixes : ${detailMode.stays ? "Alt (contenu des réserves, puis ouvriers, lits, porteurs et améliorations possibles, puis rien)" : "Alt tenu (voir les réglages des bâtiments)"}, Échap (pause, fermer), flèches (marcher), souris (clic : récolter, bâtir, poser ; droit : retirer ; molette : zoom).`),
    );
  }
  ctx.drawKeys = drawKeys;
  ctx.settingsBody = settingsBody;
}
