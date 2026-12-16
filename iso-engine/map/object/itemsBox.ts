/**
 * ItemsBox data model.
 *
 * An ItemsBox is a structured, user-created content object placed on tiles.
 * It supports different types (starting with "text") and is extensible.
 */

import type { ItemsBox } from "@iso-game/protocol/types.ts";

// The types live in the protocol (the web app reads them too).
export type {
  ItemsBox,
  ItemsBoxContent,
  ItemsBoxType,
} from "@iso-game/protocol/types.ts";

export function createItemsBox(title: string, text: string): ItemsBox {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    title,
    type: "text",
    content: { text },
    createdAt: now,
    updatedAt: now,
  };
}

export function updateItemsBoxContent(
  box: ItemsBox,
  updates: Partial<Pick<ItemsBox, "title" | "content">>,
): ItemsBox {
  return {
    ...box,
    ...updates,
    updatedAt: Date.now(),
  };
}

export function itemsBoxToJson(box: ItemsBox): ItemsBox {
  return {
    ...box,
    content: { ...box.content },
  };
}