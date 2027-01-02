import { FPS_LIMITS } from "@iso-engine/core/pace.ts";
import { h } from "../../dom.ts";
import { detailMode, ACTIONS, AUTO_SCALE, autoScale, defaultSettings, describeQuality, actionKey, KEY_GROUPS, keyWarnings, LIMITS, QUALITIES, type Settings, WOOD_STYLES, type VolumeKey } from "../games/settings.ts";
import { type MenuCtx, type SettingsTab } from "./context.ts";
import { body, foot, segment, setting, switcher } from "./pieces.ts";
import { bareInput, button, cap, note, plural, tabBar, title } from "../kit/pieces.ts";

type Tab = SettingsTab;
const TABS: { id: Tab; label: string }[] = (["image", "son", "confort", "touches"] as const).map((id) => ({ id, label: cap(id) }));
/** The gestures of the mouse and Escape: fixed, listed first. */
const MOUSE: [what: string, key: string][] = [["Récolter, bâtir, poser", "Clic tenu"], ["Retirer", "Clic droit"], ["Zoom", "Molette"], ["Fermer, pause", "Échap"], ["Marcher aussi", "Flèches"]];

export function installSettings(ctx: MenuCtx): void {
  // ---------- modals: settings and the book ----------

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
      tabs.replaceChildren(tabBar(TABS, ctx.settingsTab, (id) => {
        ctx.settingsTab = id;
        show();
      }));
      pane.replaceChildren(...panes[ctx.settingsTab]().filter((n): n is HTMLElement => !!n));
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
    const entry = (what: (string | Node | null)[], key: Node, warned = false) => h("div", { class: warned ? "line warn" : "line" }, h("span", {}, ...what), key);
    const line = (a: (typeof ACTIONS)[number]) =>
      entry([a.label, warn[a.id] ? h("small", { class: "warn" }, ` ${warn[a.id]}`) : null],
        button({ text: ctx.listening === a.id ? "Appuie sur une touche…" : actionKey(a.id, ctx.settings.keys[a.id], ctx.layout), mini: true, on: ctx.listening === a.id, data: { action: a.id }, press: () => {
          ctx.listening = ctx.listening === a.id ? null : a.id;
          ctx.refused = "";
          drawKeys();
        } }), !!warn[a.id]);
    const fixed = ([what, key]: [string, string]) => entry([what], h("kbd", {}, key));
    const clashes = Object.keys(warn).length, extra = (ctx.stage.own?.keys ?? []).map(([key, what]): [string, string] => [what, key]);
    const alt = detailMode.stays ? "Contenu des réserves, puis ouvriers et lits, puis rien" : "Voir les réglages des bâtiments (tenu)";
    keysBox.replaceChildren(
      ...(ctx.refused ? [note(ctx.refused, "warn")] : []),
      ...(clashes ? [note(`${plural(clashes, "touche")} en conflit, marquées en dessous.`, "warn")] : []),
      title("Souris et touches fixes"), ...[...MOUSE, [alt, "Alt"] as [string, string]].map(fixed),
      ...KEY_GROUPS.filter((g) => listed.some((a) => a.group === g)).flatMap((g) => [title(g), ...listed.filter((a) => a.group === g).map(line)]),
      ...(extra.length ? [title("Aussi"), ...extra.map(fixed)] : []),
    );
  }
  ctx.drawKeys = drawKeys;
  ctx.settingsBody = settingsBody;
}
