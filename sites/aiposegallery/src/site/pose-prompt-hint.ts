// Card networks treat two-person intimate generation as deepfake risk. The
// product is intentionally single-person; this pure matcher is shared between
// the server admission check and the non-blocking client-side helper hint.
const MULTI_PERSON_PATTERNS: readonly RegExp[] = [
  /\bcouple\b/i,
  /\bpartners?\b/i,
  /\bwith a partner\b/i,
  /\btwo (?:fully clothed )?(?:people|adults|women|men|persons?|models|figures)\b/i,
  /\ba pair of (?:people|adults|women|men|models|figures)\b/i,
  /\beach other\b/i,
  /\bboth of them\b/i,
  /\bembrace(?:s|ing|d)?\b/i,
  /\bhug(?:ging|s)? each other\b/i,
  /\bcuddl(?:e|ing|es|ed)\b/i,
  /\bmaking out\b/i,
  /\bkiss(?:es|ing)? (?:each other|her|him)\b/i,
  /\bromantic\b/i,
  /\bhold(?:ing)? hands with\b/i,
  /\bhand in hand\b/i,
  /\b(?:stand|sit|walk|danc|lie|sleep|lay) together\b/i,
];
const SINGLE_PERSON_EXCEPTIONS: readonly RegExp[] = [
  /\bblow(?:ing)? a kiss\b/i,
];

export function isUnsupportedMultiPersonPrompt(prompt: string): boolean {
  if (SINGLE_PERSON_EXCEPTIONS.some((pattern) => pattern.test(prompt))) return false;
  return MULTI_PERSON_PATTERNS.some((pattern) => pattern.test(prompt));
}
