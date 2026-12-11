const GENERIC_WORDS = new Set(['a', 'an', 'the', 'for', 'on', 'in', 'with', 'to', 'of', 'and', 'ai', 'person', 'character', 'pose', 'poses', 'ref', 'reference', 'references', 'drawing', 'drawings', 'draw']);

function normaliseWord(word: string): string {
  if (word === 'female' || word === 'women') return 'woman';
  if (word === 'male' || word === 'men') return 'man';
  if (word === 'sitting' || word === 'seated' || word === 'sits') return 'sit';
  if (word === 'crossed' || word === 'crossing' || word === 'crosses') return 'cross';
  if (word === 'folded' || word === 'folding' || word === 'folds') return 'fold';
  if (word === 'reaching' || word === 'reaches' || word === 'reached') return 'reach';
  if (word === 'upward' || word === 'upwards') return 'up';
  if (word === 'shifted' || word === 'shifting' || word === 'shifts') return 'shift';
  return word;
}

function words(value: string): string[] {
  const normalised = value.normalize('NFKC').toLowerCase().replace(/\bout[-\s]?stretched\b/g, 'extended').replace(/\bstretched\s+out\b/g, 'extended');
  return (normalised.match(/[\p{L}\p{N}]+/gu) ?? []).map(normaliseWord);
}

/** Return -1 for a nonmatch; put id and name first to give complete name matches a small boost. */
export function poseSearchScore(query: string, fields: readonly string[]): number {
  const queryWords = words(query);
  const terms = queryWords.filter((word, index) => !GENERIC_WORDS.has(word) && !(word === 'up' && /^(stand|stands|standing)$/.test(queryWords[index - 1] ?? '')));
  if (!terms.length) return 0;
  const groups = fields.map(words);
  const matches = (term: string, word: string) => term.length <= 2 || term === 'sit' || term === 'man' || term === 'woman' ? word === term : word.startsWith(term);
  if (!terms.every((term) => groups.some((group) => group.some((word) => matches(term, word))))) return -1;
  // A hand on a hip is different from hands on the floor and hips elsewhere.
  if (terms.some((term) => /^hands?$/.test(term)) && terms.some((term) => /^hips?$/.test(term)) && queryWords.some((word) => word === 'on' || word === 'at')) {
    const relation = groups.some((group) => group.some((word, index) => /^hands?$/.test(word) && group.some((other, otherIndex) =>
      /^hips?$/.test(other) && otherIndex > index && otherIndex - index <= 4 && group.slice(index + 1, otherIndex).some((part) => part === 'on' || part === 'at'))));
    if (!relation) return -1;
  }
  // Folded legs or a cross-body line beside an unrelated mention of arms are not folded or crossed arms.
  for (const action of ['cross', 'fold']) {
    if (!terms.includes(action) || !terms.some((term) => term === 'arm' || term === 'arms')) continue;
    const hasArmAction = groups.some((group) => group.some((word, index) => word === action &&
      group.some((other, otherIndex) => /^arms?$/.test(other) && Math.abs(index - otherIndex) <= 2)));
    if (!hasArmAction) return -1;
  }
  const compactMatch = Math.max(...groups.map((group) => {
    const matched = terms.filter((term) => group.some((word) => matches(term, word))).length;
    return group.length ? (matched / terms.length) * (matched / group.length) : 0;
  }));
  const nameMatch = groups.slice(0, 2).some((group) => terms.every((term) => group.some((word) => matches(term, word))));
  return compactMatch + (nameMatch ? 0.25 : 0);
}

/** Match meaningful words across fields, independent of order; short tokens must match whole words. */
export function poseMatchesQuery(query: string, fields: readonly string[]): boolean {
  return poseSearchScore(query, fields) >= 0;
}
