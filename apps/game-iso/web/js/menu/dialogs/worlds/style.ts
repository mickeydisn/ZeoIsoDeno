/** What the Worlds dialog adds to the shared dialog classes (dialog.ts). */
const ID = "WorldsStyle";

const CSS = /* css */ `
  .worlds-save { display: flex; align-items: flex-end; gap: 8px; flex-wrap: wrap; }
  .worlds-save .dlg-field { flex: 1; min-width: 12rem; }
  .worlds-save .dlg-input { min-height: 48px; box-sizing: border-box; }
  .worlds-list { display: flex; flex-direction: column; gap: 6px; }
  .worlds-list + .worlds-list { margin-top: 8px; }
  .worlds-row {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px;
    flex: none; min-height: 48px; padding: 8px 12px; border: 2px solid #555; border-radius: .75rem;
    background: #333; color: #fff; font-family: monospace; text-align: left; cursor: pointer;
  }
  .worlds-row:hover { border-color: #6c9; }
  .worlds-name { font-weight: bold; font-size: 1rem; overflow-wrap: anywhere; }
  .worlds-facts { font-size: .8rem; opacity: .7; }
  .worlds-confirm { display: flex; flex-direction: column; gap: 8px; flex: none; }
  .worlds-actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .worlds-ok, .worlds-error { flex: none; }
  .worlds-ok { border-color: #4a7; }
  .worlds-error { border-color: #c55; color: #fbb; }
`;

export function addStyle(): void {
  if (document.getElementById(ID)) return;
  const style = document.createElement("style");
  style.id = ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}
