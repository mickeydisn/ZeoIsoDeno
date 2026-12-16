/**
 * PNG header reading, pure (browser, worker and server): the size of an
 * image without decoding it.
 */

export const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Bytes needed by pngHeaderSize: signature (8), chunk length (4), "IHDR" (4), width, height. */
export const PNG_HEADER_BYTES = 24;

/** The bytes start with the PNG signature. */
export const isPng = (bytes: Uint8Array): boolean => PNG_SIGNATURE.every((b, i) => bytes[i] === b);

/** Width and height from the first 24 bytes of a PNG (its IHDR chunk), or null if they are not a PNG header. */
export function pngHeaderSize(head: Uint8Array): { width: number; height: number } | null {
  if (head.length < PNG_HEADER_BYTES) return null;
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength);
  if (view.getUint32(12) !== 0x49484452) return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}
