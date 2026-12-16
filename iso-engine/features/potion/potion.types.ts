// The potion data types (one copy). Plain data: the web app gets them
// through `protocol/types.ts`, which re-exports them.

export interface PotionActionEntry {
  func: string;
  config: Record<string, unknown>;
}

export interface Potion {
  id: string;
  name: string;
  icon: string;
  actions: PotionActionEntry[];
  remainingUses: number;
  createdAt: number;
}
