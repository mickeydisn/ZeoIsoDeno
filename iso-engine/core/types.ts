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

export type WcFace = [string | null, string | null, string | null, string | null];

export interface WcConfTile {
  face: WcFace;
  weight: number;
  keyR?: number;
  sufix?: string;
  allowMove?: boolean;
  isFrise?: boolean;
  t?: string;
  assets?: Array<{
    key?: string;
    keyR?: number;
    sufix?: string;
    h?: number;
    off?: { x: number; y: number };
  }>;
  functions?: Array<{
    func?: string;
    key?: string;
    keyR?: number;
    sufix?: string;
    size?: number;
    off?: { x: number; y: number };
  }>;
  colorT?: [number, number, number];
  color?: [number, number, number];
  key?: string;
  empty?: boolean;
  h?: number;
  lvl?: number;
}
