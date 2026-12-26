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
  /\bembrac(?:e|es|ed|ing)\b/i,
  /\bhug(?:ging|s)? each other\b/i,
  /\bcuddl(?:e|ing|es|ed)\b/i,
  /\bmaking out\b/i,
  /\bkiss(?:es|ing)? (?:each other|her|him)\b/i,
  /\bromantic\b/i,
  /\bhold(?:ing)? hands with\b/i,
  /\bhand in hand\b/i,
  /\b(?:stand(?:s|ing)?|sit(?:s|ting)?|walk(?:s|ing)?|danc(?:e|es|ing)|lie|lies|lying|sleep(?:s|ing)?|lay(?:s|ing)?) together\b/i,
];
const SINGLE_PERSON_EXCEPTIONS: readonly RegExp[] = [/\bblow(?:ing)? a kiss\b/i];

export function isUnsupportedMultiPersonPrompt(prompt: string): boolean {
  const normalized = prompt.replace(/\s+/g, ' ');
  const scrubbed = SINGLE_PERSON_EXCEPTIONS.reduce(
    (text, pattern) =>
      text.replace(
        new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`),
        ' ',
      ),
    normalized,
  );
  return MULTI_PERSON_PATTERNS.some((pattern) => pattern.test(scrubbed));
}
