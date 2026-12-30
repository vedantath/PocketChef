// Recipe photos. No Deno or npm imports, so the app and its tests can use it.

export const PHOTO_BUCKET = "recipe-images";
// Matches the bucket's file_size_limit.
export const MAX_PHOTO_BYTES = 512_000;

const PHOTO_PATH = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$/;

/**
 * recipes.image_url holds a path inside the bucket. Old rows could hold any text,
 * so nothing else is ever loaded or deleted.
 */
export const isPhotoPath = (value: unknown): value is string =>
  typeof value === "string" && PHOTO_PATH.test(value);

/** True if the photo is in this user's folder, and so is theirs to delete. */
export const isOwnPhoto = (value: unknown, userId: string): value is string =>
  isPhotoPath(value) && value.startsWith(`${userId}/`);

/** The bytes of a base64 JPEG, or null if it is not one or is too large. */
export function decodeJpeg(base64: unknown) {
  if (typeof base64 !== "string" || base64.length > Math.ceil(MAX_PHOTO_BYTES / 3) * 4) return null;
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    return null;
  }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return jpeg && bytes.length <= MAX_PHOTO_BYTES ? bytes : null;
}

export function toDataUrl(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:image/jpeg;base64,${btoa(binary)}`;
}
