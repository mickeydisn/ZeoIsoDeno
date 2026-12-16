import { msgToWorker } from "@iso-game/protocol/index.ts";
export class InfoCardManager {
  private static instance: InfoCardManager;
  private dialog: HTMLDialogElement | null = null;
  private worker: Worker | null = null;

  // Private constructor prevents direct instantiation
  private constructor() {
    this.dialog = document.getElementById("infoCardLayer") as HTMLDialogElement;

    if (!this.dialog) {
      console.error("Dialog element with ID 'infoCardLayer' not found.");
    }
  }

  // Static method to get the singleton instance
  public static getInstance(): InfoCardManager {
    if (!InfoCardManager.instance) {
      InfoCardManager.instance = new InfoCardManager();
    }
    return InfoCardManager.instance;
  }

  public getElement() {
    return this.dialog;
  }

  public setWorker(worker: Worker): void {
    this.worker = worker;
  }

  // ----------------

  listOfCard: Record<string, {
    elm: HTMLElement;
    title?: string;
    itemsBoxId?: string;
    tileX?: number;
    tileY?: number;
  }> = {};

  createCard(
    cardId: string,
    x: number = 0,
    y: number = 0,
    meta: {
      title?: string;
      itemsBoxId?: string;
      tileX?: number;
      tileY?: number;
    } = {},
  ) {
    const elmCard = document.createElement("div");
    elmCard.classList.add("infocard-el");
    this.dialog?.appendChild(elmCard);
    elmCard.id = cardId;
    elmCard.style.left = `${x}px`;
    elmCard.style.top = `${y}px`;
    elmCard.style.display = "grid";
    elmCard.style.cursor = "pointer";
    elmCard.style.position = "absolute";
    elmCard.style.zIndex = "10";
    elmCard.style.pointerEvents = "auto";
    elmCard.style.transform = "translate(-50%, -50%)";

    // Store metadata on the element for click handling
    if (meta.itemsBoxId) {
      elmCard.dataset.itemsBoxId = meta.itemsBoxId;
      elmCard.dataset.tileX = String(meta.tileX ?? 0);
      elmCard.dataset.tileY = String(meta.tileY ?? 0);
    }

    // Collapse multi-line titles to a single line for the compact overlay
    const displayTitle = (meta.title || cardId).replace(/\n/g, " ");
    elmCard.innerHTML = `
     <div class="itemsbox-card">${displayTitle}</div>
    `;
    (elmCard.children[0] as HTMLElement).style.zoom = `${0.001}`;

    // Click on overlay — trigger itemsbox view dialog or forward to tile click
    elmCard.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();

      // If this is an ItemsBox card, notify the worker to open the viewer
      if (elmCard.dataset.itemsBoxId && this.worker) {
        this.worker.postMessage(msgToWorker.itemsBoxOverlayClick({
          x: Number(elmCard.dataset.tileX ?? 0),
          y: Number(elmCard.dataset.tileY ?? 0),
        }));
        return;
      }

      // Otherwise forward to canvas area to trigger a regular tile click
      const canvasMap = document.getElementById(
        "map-image",
      ) as HTMLCanvasElement;
      const canvasRect = canvasMap.getBoundingClientRect();
      const screenX = e.clientX - canvasRect.left;
      const screenY = e.clientY - canvasRect.top;

      if (this.worker) {
        this.worker.postMessage(msgToWorker.mouseClick({
          x: screenX,
          y: screenY,
        }));
      }
    });

    this.listOfCard[cardId] = {
      elm: elmCard,
      ...meta,
    };

    // Start letter animation
    this.animateTitle(elmCard, meta.title || "");
  }

  animateTitle(elm: HTMLElement, title: string) {
    const inner = elm.querySelector(".itemsbox-card") as HTMLElement;
    if (!inner) return;
    inner.innerHTML = `<pre class="itemsbox-letter" >${title}</pre>`;
    // Zoom to visible scale
    inner.style.zoom = "1";

    // Inject CSS for letter animation (idempotent)
    if (!document.getElementById("itemsbox-card-style")) {
      const style = document.createElement("style");
      style.id = "itemsbox-card-style";
      style.textContent = `
        .itemsbox-card {
          display: flex;
          flex-direction: row;
          gap: 0px;
          font-family: monospace;
          font-weight: bold;
          color: #ffd700;
          background: rgba(0, 0, 0, 0.7);
          border: 1px solid #ffd700;
          border-radius: 4px;
          padding: 2px 6px;
          white-space: wrap;
          font-size: 1.2rem;
          align-items: center;
          justify-content: left;
          user-select: none;
          pointer-events: auto;
        }
      `;
      document.head.appendChild(style);
    }
  }

  updatePos(
    cardId: string,
    x: number,
    y: number,
    distance: number,
    meta: {
      title?: string;
      itemsBoxId?: string;
      tileX?: number;
      tileY?: number;
    } = {},
  ) {
    const card = this.listOfCard[cardId];
    if (!card) {
      this.createCard(cardId, x, y, meta);
    } else {
      card.elm.style.display = "grid";
      card.elm.style.left = `${x}px`;
      card.elm.style.top = `${y}px`;
      (card.elm.children[0] as HTMLElement).style.zoom = `${distance}`;

      // Update title if changed
      if (meta.title && meta.title !== card.title) {
        card.title = meta.title;
        this.animateTitle(card.elm, meta.title);
      }
      if (meta.itemsBoxId) {
        card.itemsBoxId = meta.itemsBoxId;
        card.tileX = meta.tileX;
        card.tileY = meta.tileY;
        card.elm.dataset.itemsBoxId = meta.itemsBoxId;
        card.elm.dataset.tileX = String(meta.tileX ?? 0);
        card.elm.dataset.tileY = String(meta.tileY ?? 0);
      }
    }
  }

  updateAllPos(
    cards: {
      cardId: string;
      x: number;
      y: number;
      distance: number;
      title?: string;
      itemsBoxId?: string;
      tileX?: number;
      tileY?: number;
    }[],
  ) {
    cards.forEach((c) => this.updatePos(c.cardId, c.x, c.y, c.distance, c));

    const cardList = cards.map((c) => c.cardId);
    Object.entries(this.listOfCard).filter(([k, _v]) => !cardList.includes(k))
      .forEach(([_k, v]) => {
        v.elm.style.display = "none";
      });
  }
}
