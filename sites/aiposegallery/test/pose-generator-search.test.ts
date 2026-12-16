import { describe, expect, it } from 'vitest';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { poses } from '../src/site/pose-library';
import { filterGeneratorPoses } from '../src/site/pose-generator-search';
import { upperBodyLibraryPoses } from '../src/site/upper-body-originals';

describe('generator pose selection', () => {
  const library = [...poses, ...maleLibraryPoses, ...upperBodyLibraryPoses];
  const ids = (query: string, category: string, series = 'All') =>
    filterGeneratorPoses(library, { query, category, series }).map((pose) => pose.id);

  it('includes male references in their movement category as well as their own collection', () => {
    expect(ids('', 'Standing')).toContain('male-front-standing');
    expect(ids('', 'Standing')).not.toContain('male-seated-chair');
    expect(ids('', 'Seated')).toContain('male-seated-chair');
    expect(ids('', 'Action')).toContain('male-walking-jacket');
    expect(ids('', 'Floor poses')).toContain('male-one-knee');
    expect(ids('', 'Male references')).toHaveLength(maleLibraryPoses.length);
    expect(ids('', 'Standing')).toContain('standing-arms-crossed');
  });

  it('finds the original upper-body images in the corresponding filter', () => {
    expect(ids('chin', 'Upper body')).toContain('upper-study-chin-on-fist');
    expect(ids('folded arms', 'Upper body')).toContain('upper-study-folded-arms');
    expect(ids('chin', 'Standing')).not.toContain('upper-study-chin-on-fist');
  });

  it('searches movement categories while respecting series and category filters', () => {
    expect(ids('male action pose', 'All')).toContain('male-walking-jacket');
    expect(ids('male action pose', 'All')).not.toContain('male-front-standing');
    expect(ids('male action pose', 'Seated')).not.toContain('male-walking-jacket');
    expect(ids('male action pose', 'Action', 'Male · Single image')).toContain('male-walking-jacket');
    expect(ids('male action pose', 'Action', 'Nonexistent series')).toEqual([]);
  });

  it('finds male art and figure drawing references without ignoring movement filters', () => {
    for (const query of ['male art reference poses', 'male figure reference for drawing']) {
      expect(ids(query, 'Male references')).toHaveLength(maleLibraryPoses.length);
      expect(ids(query, 'Seated')).toContain('male-seated-chair');
      expect(ids(query, 'Seated')).not.toContain('male-front-standing');
    }
  });

  it('finds dynamic running references and respects the selected category', () => {
    expect(ids('dynamic pose reference', 'Action')).toEqual(expect.arrayContaining(['running', 'running-stride', 'male-running-stride']));
    expect(ids('male dynamic pose', 'Action')).toContain('male-running-stride');
    expect(ids('male dynamic pose', 'Seated')).toEqual([]);
  });
});
