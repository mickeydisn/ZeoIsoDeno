/**
 * The single shared dialog (#mainDialog).
 *
 * Every dialog uses the same layout through setPanel():
 *
 *   ┌ .dlg-head ─ title (+ optional extras, e.g. a toggle) ┐
 *   │ .dlg-body ─ content, scrolls                          │
 *   └ .dlg-foot ─ action buttons (Save, Edit…), optional    ┘
 *
 * The dialog always fills the space between the top menu bar and the bottom
 * menu (incl. its floating settings strip, see --menu-float-h in headMenu.ts).
 * There is no Close button: changing tab / tool closes it (headMenu.ts),
 * and so does Escape.
 *
 * Shared classes (styles/dialog.css; use them instead of inline styles):
 *   .dlg-btn (.is-primary)            big touch button
 *   .dlg-field / .dlg-label / .dlg-input / .dlg-box   form rows
 *   .dlg-grid + .dlg-card (.is-selected) / .dlg-card-title / .dlg-card-text
 *   .dlg-row                          full-width tappable row (e.g. checkbox)
 *   .dlg-empty                        "nothing here" message
 */
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";

export interface DialogPanel {
  root: HTMLElement;
  head: HTMLElement;
  title: HTMLElement;
  body: HTMLElement;
  foot: HTMLElement;
}

export class DialogManager {
  private element: HTMLDialogElement | null = null;
  private ready = false;

  /** #mainDialog, looked up (and the page set up) on first use: the module can load before there is a document. */
  private get dialog(): HTMLDialogElement | null {
    if (this.ready) return this.element;
    this.ready = true;
    this.element = document.getElementById("mainDialog") as HTMLDialogElement;

    if (!this.element) {
      console.error("Dialog element with ID 'mainDialog' not found.");
      return null;
    }

    // Non-modal dialogs don't close on Escape by themselves
    globalThis.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.isOpen()) this.close();
    });
    return this.element;
  }

  /**
   * Replaces the dialog content with the standard layout and returns its parts.
   * Does not open the dialog: call open() when the content is ready.
   * `fill`: the body does not scroll/pad; its child fills it and scrolls itself.
   */
  public setPanel(title: string, opts: { fill?: boolean } = {}): DialogPanel {
    const root = document.createElement("div");
    root.className = "dlg";

    const head = document.createElement("header");
    head.className = "dlg-head";
    const titleEl = document.createElement("h2");
    titleEl.className = "dlg-title";
    titleEl.textContent = title;
    // a finger has no Escape key
    const close = document.createElement("button");
    close.type = "button";
    close.className = "dlg-close";
    close.title = "Fermer";
    close.setAttribute("aria-label", "Fermer");
    close.append(icon("close"));
    close.addEventListener("click", () => this.close());
    head.append(titleEl, close);

    const body = document.createElement("div");
    body.className = opts.fill ? "dlg-body is-fill" : "dlg-body";

    const foot = document.createElement("footer");
    foot.className = "dlg-foot";

    root.append(head, body, foot);
    if (this.dialog) this.dialog.replaceChildren(root);

    return { root, head, title: titleEl, body, foot };
  }

  /**
   * Updates the raw HTML content inside the dialog.
   * Prefer setPanel() so every dialog shares the same layout and CSS.
   */
  public setContent(html: string): void {
    if (this.dialog) {
      this.dialog.innerHTML = html;
    }
  }

  /**
   * Opens the dialog.
   * Always non-modal: the head menu and bottom panel must stay usable while a
   * dialog is open (changing tab / tool closes it, see headMenu.ts).
   * `_isModal` is kept so existing callers still compile; it is ignored.
   */
  public open(_isModal: boolean = false): void {
    if (this.dialog && !this.dialog.open) {
      this.dialog.show();
    }
  }

  /**
   * Closes the dialog
   */
  public close(): void {
    if (this.dialog && this.dialog.open) {
      this.dialog.close();
    }
  }

  /**
   * Toggle state
   */
  public isOpen(): boolean {
    return this.dialog?.open ?? false;
  }

  public getElement() {
    return this.dialog;
  }
}

/** The one dialog of the page (the module is loaded once, after #mainDialog is parsed). */
export const dialogs = new DialogManager();
