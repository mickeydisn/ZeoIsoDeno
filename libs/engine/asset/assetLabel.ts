/** The Asset Manager label of an asset key: "rockLarge_NE#C110" -> "rockLarge" (no direction, no `#` part). */
export const itemAsset = (key: string): string => /^(.*?)(_NE|_SE|_SW|_NW)?(#.*)?$/.exec(key)![1];

/** The labels of an Asset Manager config value (`images[].label`). */
export function assetLabelsOf(value: unknown): string[] {
  const images = value && typeof value === "object" ? (value as { images?: unknown }).images : undefined;
  return (Array.isArray(images) ? images : [])
    .map((im) => String((im && typeof im === "object" ? (im as { label?: unknown }).label : "") ?? ""))
    .filter(Boolean);
}
