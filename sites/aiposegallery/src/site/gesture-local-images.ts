const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_IMAGES = 30;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

/** Accept bounded browser-supported files; image decoding is handled by the player. */
export function choosePracticeImages<T extends { type: string; size: number }>(files: readonly T[]): { accepted: T[]; rejected: number } {
  const accepted: T[] = [];
  let totalBytes = 0;
  for (const file of files) {
    if (accepted.length < MAX_IMAGES && SUPPORTED_TYPES.has(file.type) && file.size > 0 && file.size <= MAX_IMAGE_BYTES && totalBytes + file.size <= MAX_TOTAL_BYTES) {
      accepted.push(file);
      totalBytes += file.size;
    }
  }
  return { accepted, rejected: files.length - accepted.length };
}
