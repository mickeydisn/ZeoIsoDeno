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
 * Shared classes (use them instead of inline styles):
 *   .dlg-btn (.is-primary)            big touch button
 *   .dlg-field / .dlg-label / .dlg-input / .dlg-box   form rows
 *   .dlg-grid + .dlg-card (.is-selected) / .dlg-card-title / .dlg-card-text
 *   .dlg-row                          full-width tappable row (e.g. checkbox)
 *   .dlg-empty                        "nothing here" message
 */

export interface DialogPanel {
  root: HTMLElement;
  head: HTMLElement;
  title: HTMLElement;
  body: HTMLElement;
  foot: HTMLElement;
}

const STYLE_ID = "DialogStyle";

const DIALOG_CSS = /* css */ `
  #mainDialog[open] { display: flex; }

  .dlg {
    flex: 1;
    min-width: 0;
    height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    background: rgba(58, 58, 58, 0.94);
    border-radius: 1rem;
    color: #fff;
    font-family: monospace;
    text-align: left;
    overflow: hidden;
  }

  .dlg-head {
    flex: none;
    display: flex;
    align-items: center;
    gap: .75rem;
    padding: .75rem 1rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  }
  .dlg-title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: 1.2rem;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .dlg-body {
    flex: 1;
    min-height: 0;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 1rem;
  }
  /* body whose child manages its own scrolling (e.g. two-pane lists) */
  .dlg-body.is-fill { overflow: hidden; padding: 0; }
  .dlg-body.is-fill > * { flex: 1; min-height: 0; }

  .dlg-foot {
    flex: none;
    display: flex;
    justify-content: flex-end;
    gap: .5rem;
    padding: .75rem 1rem;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }
  .dlg-foot:empty { display: none; }

  .dlg-btn {
    min-height: 48px;
    padding: 0 1.25rem;
    border: none;
    border-radius: 24px;
    background: #000;
    color: #fff;
    font-family: monospace;
    font-size: 1rem;
    font-weight: bold;
    cursor: pointer;
    touch-action: manipulation;
    transition: scale 0.12s ease, background 0.15s ease;
  }
  .dlg-btn:active { scale: 0.95; }
  .dlg-btn:disabled { opacity: 0.4; cursor: default; }
  .dlg-btn.is-primary { background: #4a7; }

  .dlg-field { display: flex; flex-direction: column; gap: 4px; }
  .dlg-label {
    font-size: .8rem;
    opacity: .6;
    text-transform: uppercase;
    letter-spacing: 1px;
  }
  .dlg-input {
    padding: 10px;
    border-radius: .5rem;
    border: 1px solid #555;
    background: #333;
    color: #fff;
    font-family: monospace;
    font-size: 1rem;
    resize: vertical;
  }
  .dlg-box {
    padding: 12px;
    border-radius: .5rem;
    background: #222;
    border: 1px solid #444;
    white-space: pre-wrap;
    word-break: break-word;
    line-height: 1.5;
  }

  .dlg-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 8px;
  }
  .dlg-card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: 48px;
    box-sizing: border-box;
    padding: 10px;
    border-radius: .75rem;
    background: #333;
    border: 2px solid #555;
    cursor: pointer;
    touch-action: manipulation;
    transition: background 0.2s ease, border-color 0.2s ease, scale 0.12s ease;
  }
  .dlg-card:active { scale: 0.97; }
  .dlg-card.is-selected { background: #4a7; border-color: #6c9; }
  .dlg-card-title { font-weight: bold; font-size: .95rem; }
  .dlg-card-text { font-size: .75rem; opacity: .7; }

  .dlg-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    box-sizing: border-box;
    padding: 8px 12px;
    background: #333;
    border-radius: .75rem;
    cursor: pointer;
    touch-action: manipulation;
  }

  .dlg-empty { opacity: .6; text-align: center; padding: 2rem 0; }
`;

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

    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = DIALOG_CSS;
      document.head.appendChild(style);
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
    head.appendChild(titleEl);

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
