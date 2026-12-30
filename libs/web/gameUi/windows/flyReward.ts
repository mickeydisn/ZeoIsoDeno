/// <reference lib="dom" />
/** A reward seen leaving the thing and dropping into the bag, at the bottom of the screen. */
import { h } from "../../dom.ts";
import { iconUrl } from "../../itemIcons.ts";

/** `from`: where it starts, in pixels of `host`. `n`: how many pictures fly. */
export function flyToBag(host: HTMLElement, from: { x: number; y: number }, item: string, n = 3): void {
  // to the bag tab of the page that has one, else to the bottom middle
  const tab = host.querySelector?.("[data-tab=bag]")?.getBoundingClientRect(), box = tab?.width ? host.getBoundingClientRect() : null;
  const to = tab && box ? { x: tab.x + tab.width / 2 - box.x, y: tab.y + tab.height / 2 - box.y } : { x: host.clientWidth / 2, y: host.clientHeight - 50 };
  for (let i = 0; i < n; i++) {
    const icon = h("i", { class: "fly", style: { "background-image": `url(${iconUrl(item)})` } });
    host.append(icon);
    const side = (i - (n - 1) / 2) * 34;
    icon.animate([
      { transform: `translate(${from.x}px, ${from.y}px) scale(1.4)` },
      { transform: `translate(${from.x + side}px, ${from.y - 90}px) scale(1.8)`, offset: 0.35 },
      { transform: `translate(${to.x}px, ${to.y}px) scale(0.6)` },
    ], { duration: 900, delay: i * 90, easing: "ease-in", fill: "both" }).onfinish = () => icon.remove();
  }
}
