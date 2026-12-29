/// <reference lib="dom" />
/**
 * The pictures of the quarter chosen, brought ahead: the cells of the scene (in its worker) and the cards of its pieces,
 * so that no piece added waits for them. The random pieces are held meanwhile; going back to the menu lets all go.
 */
import type { SceneClient } from "@iso-game/protocol/sceneClient.ts";
import type { SceneToPage } from "@iso-game/protocol/sceneMessages.ts";
import { growingNames } from "@iso-game/page/growings.ts";
import { h } from "../../../../libs/web/dom.ts";
import { growConfigs } from "../../../../libs/web/growConfigs.ts";
import { forgetKindPictures, kindPictureAhead } from "../../../../libs/web/gameUi/growPictures.ts";

/** Ms the random pieces wait at most. */
const MOST = 10_000;
/** Ms under which nothing is shown: what is there already does not flash. */
const QUICK = 300;

export class Preload {
  /** The random pieces wait. */
  holding = false;
  private key = "";
  private config = "";
  /** The number of the last request: the answers of the others are late. */
  private n = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private box = h("p", { class: "preload", attrs: { role: "status" } });

  /** `opened`: the pieces may come. `shown`: the card pictures of a config the menu shows. */
  constructor(host: HTMLElement, private client: Pick<SceneClient, "send">, private opened: () => void, private shown: (config: string) => ReadonlySet<string>) {
    this.box.hidden = true;
    host.append(this.box);
  }

  /** `targets`: the kinds of its cards. `relief`: its paths may climb. */
  async start(config: string, targets: string[], relief: boolean): Promise<void> {
    const key = `${config}:${relief}`;
    if (key === this.key) return;
    this.stop();
    this.key = key, this.config = config;
    const n = this.n;
    this.holding = true;
    this.box.textContent = "Chargement des images… 0 %";
    this.timers = [setTimeout(() => this.open(), MOST), setTimeout(() => this.box.hidden = false, QUICK)];
    void this.cards(n, targets);
    const cfg = await growConfigs(config).then((all) => all.get(config), (e) => void console.warn("Building configs not read:", e));
    if (n !== this.n) return;
    if (!cfg) return this.told({ n, done: 0, total: 0 });
    this.client.send("preload", { names: growingNames(cfg, relief), n });
  }

  told({ n, done, total }: SceneToPage["preloaded"]): void {
    if (n !== this.n) return;
    this.box.textContent = `Chargement des images… ${Math.round(100 * done / Math.max(1, total))} %`;
    if (done < total) return;
    for (const t of this.timers) clearTimeout(t);
    this.box.hidden = true;
    this.open();
  }

  /** Lets go of what was brought. */
  stop(): void {
    this.n++;
    for (const t of this.timers) clearTimeout(t);
    this.box.hidden = true;
    this.holding = false;
    if (!this.key) return;
    this.client.send("release", {});
    forgetKindPictures(this.config, this.shown(this.config));
    this.key = "";
  }

  private open(): void {
    if (!this.holding) return;
    this.holding = false;
    this.opened();
  }

  /** One card after the other, the page free between two. */
  private async cards(n: number, targets: string[]): Promise<void> {
    for (const target of targets) {
      if (n !== this.n) return;
      await kindPictureAhead(this.config, target);
      await new Promise((r) => setTimeout(r));
    }
  }
}
