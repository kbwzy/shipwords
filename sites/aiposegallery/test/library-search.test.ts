import { describe, expect, it } from 'vitest';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { searchLibraryPoses } from '../src/site/library-search';

describe('pose library search', () => {
  it('finds the male references for a real drawing query', () => {
    const matches = searchLibraryPoses('male pose reference');
    expect(matches.filter((match) => match.kind === 'male')).toHaveLength(maleLibraryPoses.length);
    expect(matches.filter((match) => match.kind === 'upper').map((match) => match.id)).toEqual(['upper-study-chin-on-fist', 'upper-study-hand-on-shoulder']);
  });
  it('finds male references for art and figure drawing query variants', () => {
    for (const query of ['male art reference poses', 'male figure reference for drawing']) {
      const matches = searchLibraryPoses(query);
      expect(matches.filter((match) => match.kind === 'male')).toHaveLength(maleLibraryPoses.length);
      expect(matches.filter((match) => match.kind === 'upper').map((match) => match.id)).toEqual(['upper-study-chin-on-fist', 'upper-study-hand-on-shoulder']);
    }
  });
  it('matches crossed-arm variations without unrelated poses ahead of the result', () => {
    const matches = searchLibraryPoses('crossing arms reference');
    expect(matches[0]?.id).toBe('standing-arms-crossed');
    expect(matches.some((match) => match.id === 'male-arms-crossed')).toBe(true);
    expect(matches.some((match) => match.id === 'walking')).toBe(false);
  });
  it('finds running studies for a dynamic pose query without labeling a neutral stance dynamic', () => {
    const ids = searchLibraryPoses('dynamic pose reference').map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(['running', 'running-stride', 'male-running-stride', 'male-sprint-start', 'male-airborne-leap']));
    expect(ids).not.toContain('male-front-standing');
    expect(ids).not.toContain('neutral-stance');
  });
  it('returns no results for unrelated words', () => {
    expect(searchLibraryPoses('wombat saxophone')).toHaveLength(0);
  });
});
