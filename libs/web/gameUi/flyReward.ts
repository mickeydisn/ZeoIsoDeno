/// <reference lib="dom" />
/** A reward seen leaving the thing and dropping into the bag, at the bottom of the screen. */
import { h } from "../dom.ts";
import { iconUrl } from "./icons.ts";

/** `from`: where it starts, in pixels of `host`. `n`: how many pictures fly. */
export function flyToBag(host: HTMLElement, from: { x: number; y: number }, item: string, n = 3): void {
  const width = host.clientWidth, height = host.clientHeight;
  for (let i = 0; i < n; i++) {
    const icon = h("i", { class: "jeu-fly", style: { "background-image": `url(${iconUrl(item)})` } });
    host.append(icon);
    const side = (i - (n - 1) / 2) * 34;
    icon.animate([
      { transform: `translate(${from.x}px, ${from.y}px) scale(1.4)` },
      { transform: `translate(${from.x + side}px, ${from.y - 90}px) scale(1.8)`, offset: 0.35 },
      { transform: `translate(${width / 2}px, ${height - 50}px) scale(0.6)` },
    ], { duration: 900, delay: i * 90, easing: "ease-in", fill: "both" }).onfinish = () => icon.remove();
  }
}
