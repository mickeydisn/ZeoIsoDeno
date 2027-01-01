/** The window events the interface talks through: each name, what it carries, who sends and who listens. */
export type UiEvents = {
  /** Research cards, strips, HUD, tasks -> menus/shell.ts: open the research window (on this research). */
  "zeoiso-research": string | undefined;
  /** HUD (isoHud.ts) -> menus/shell.ts: close the research window. */
  "zeoiso-research-close": undefined;
  /** Research window -> HUD: it opened (true) or closed (false). */
  "zeoiso-research-shown": boolean;
  /** A button or a row that leads to an outpost (quarter, map, window "Ville") -> HUD: open this outpost. */
  "zeoiso-outpost": string;
  /** showChoice (story/choiceArt.ts) -> HUD: open the choices (on this building). */
  "zeoiso-choice": string | undefined;
  /** showMonument (research/text.ts) -> HUD: the quarter window of this monument. */
  "zeoiso-monument": string;
  /** The research tab of a building -> HUD: the window "Ville" on its summary. */
  "zeoiso-summary": undefined;
  /** openBuilding (messages/repair.ts) -> HUD: the window of this standing building. */
  "zeoiso-building": number;
  /** HUD "À faire" -> HUD (dialogs.ts): the journal, on its finds. */
  "zeoiso-book": undefined;
  /** HUD "À faire" -> menus/shell.ts: toggle the capsule's demands. */
  "zeoiso-orders": undefined;
  /** Game keys (play/gameIso.ts) -> menus/shell.ts: pause. */
  "zeoiso-pause": undefined;
  /** Game keys, the key of the help -> menus/shell.ts: open the settings (on "Touches"). */
  "zeoiso-settings": "touches" | undefined;
  /** The mayor's card and tab -> play/main.ts: the camera stays on him, or comes back. The panels stay. */
  "zeoiso-mayor-follow": boolean;
  /** "Vue du ciel" of the left column -> play/main.ts: every panel away (ui/hud/watch.ts). */
  "zeoiso-sky-view": boolean;
  /** "Vue du ciel" begins or ends (ui/hud/watch.ts) -> ui/hud/stockCard.ts: the stocks start closed there. */
  "zeoiso-sky-shown": boolean;
  /** No sender today; play/screen/pageScreen.ts listens: toggle the town window. */
  "zeoiso-town": undefined;
};

type Detail<K extends keyof UiEvents> = undefined extends UiEvents[K] ? [detail?: UiEvents[K]] : [detail: UiEvents[K]];

export const emit = <K extends keyof UiEvents>(name: K, ...[detail]: Detail<K>): void =>
  void globalThis.dispatchEvent(new CustomEvent(name, { detail }));

export const listen = <K extends keyof UiEvents>(name: K, fn: (detail: UiEvents[K]) => unknown): void =>
  globalThis.addEventListener(name, (e) => void fn((e as CustomEvent<UiEvents[K]>).detail));
