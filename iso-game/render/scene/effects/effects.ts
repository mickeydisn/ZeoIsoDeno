/**
 * The beautiful effects of the scene, on or off while playing. The page's canvas keeps its 2D context for its whole
 * life. ON: the scene is drawn on a canvas of its own, the card makes the picture from it (pass.ts), and that picture is
 * copied on the page's canvas; the marks of the hand are drawn after, exact. No second canvas to lay over the page, so
 * nothing blinks. OFF: nothing of this exists and the scene is drawn straight on the page's canvas, as before.
 * No WebGL2, a card taken back, a drawing without a card, an error: OFF by itself, and the page is told.
 */
import type { SceneEffects as Wanted, SceneToPage } from "@iso-game/protocol/sceneMessages.ts";
import type { SceneScreen } from "../screen.ts";
import { type Detail, Governor } from "./governor.ts";
import { EffectsPass, type PassInput } from "./pass.ts";

type Ctx = OffscreenCanvasRenderingContext2D;
type Told = (state: SceneToPage["effects"]) => void;
/** What is used of EffectsPass: a test gives its own. */
export type Pass = Pick<EffectsPass, "canvas" | "lost" | "draw" | "free">;

/** Milliseconds between two pictures when only the effects move. */
const REST = 1000 / 31;

export class SceneEffects {
  private pass: Pass | null = null;
  private scene: Ctx | null = null;
  private governor = new Governor();
  private last = 0;
  private wanted: Wanted = { on: false, strength: "normal" };
  /** The view of the last picture. */
  private screen: SceneScreen | null = null;
  spent = 0;
  pictures = 0;

  constructor(private tell: Told = () => {}, private make: (lost: () => void) => Pass = (lost) => new EffectsPass(lost)) {}

  get on(): boolean {
    return this.pass !== null;
  }

  set(wanted: Wanted): void {
    const again = wanted.on && !this.pass;
    this.wanted = wanted;
    if (!wanted.on) this.stop();
    else if (again) {
      this.governor = new Governor();
      try {
        const pass: Pass = this.make(() => this.pass === pass && this.fail());
        this.pass = pass;
      } catch (e) {
        return this.fail(e);
      }
    }
    this.say();
  }

  /** Where to draw the scene of this picture, or null: straight on the page's canvas. */
  begin(w: number, h: number): Ctx | null {
    if (!this.pass) return null;
    if (this.pass.lost) return this.fail(), null;
    this.scene ??= new OffscreenCanvas(w, h).getContext("2d", { alpha: false })! as Ctx;
    const { canvas } = this.scene;
    if (canvas.width !== w || canvas.height !== h) canvas.width = w, canvas.height = h, this.screen = null;
    return this.scene;
  }

  /** The scene is drawn: makes the picture and puts it on the page's canvas. */
  end(to: Ctx, screen: SceneScreen, now: number): void {
    this.screen = screen;
    this.present(to, now, true);
  }

  /** Nothing of the scene changed: only the effects move. The view of the picture made, or null when it is not time. */
  again(to: Ctx, now: number): SceneScreen | null {
    const { screen } = this;
    if (!this.pass || !screen || now - this.last < REST) return null;
    return this.present(to, now, false) ? screen : null;
  }

  private present(to: Ctx, now: number, whole: boolean): boolean {
    const { pass, scene } = this;
    if (!pass || !scene) return false;
    const start = performance.now();
    try {
      pass.draw({ scene: scene.canvas } as PassInput);
      if (pass.lost) throw new Error("the card was taken back");
      to.drawImage(pass.canvas, 0, 0);
    } catch (e) {
      // this picture is still shown, plain
      to.drawImage(scene.canvas, 0, 0);
      this.fail(e);
      return true;
    }
    const cost = performance.now() - start;
    this.spent += cost, this.pictures++;
    if (this.governor.picture(cost, whole ? now - this.last : undefined)) this.say();
    this.last = now;
    return true;
  }

  private say(): void {
    this.tell({ on: this.on, detail: this.governor.detail as Detail });
  }
  private fail(e?: unknown): void {
    if (e) console.info("Effects off:", (e as Error).message);
    this.stop();
    this.tell({ on: false, detail: 0, refused: true });
  }
  private stop(): void {
    this.pass?.free();
    if (this.scene) this.scene.canvas.width = this.scene.canvas.height = 1;
    this.pass = this.scene = this.screen = null;
    this.last = this.spent = this.pictures = 0;
  }
}
