import { describe, expect, it } from 'vitest';
import { POSES, poses } from '../src/site/pose-library';
import { poseMatchesQuery, poseSearchScore } from '../src/site/pose-search';
import { searchLibraryPoses } from '../src/site/library-search';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { filterGeneratorPoses } from '../src/site/pose-generator-search';
import { upperBodyLibraryPoses } from '../src/site/upper-body-originals';

describe('pose search', () => {
  const gallery = POSES.find((p) => p.id === 'standing-arms-crossed')!;
  const picker = poses.find((p) => p.id === 'standing-arms-crossed')!;
  const galleryFields = [gallery.id, gallery.name, gallery.category, gallery.summary, gallery.prompt, ...gallery.tags];
  const pickerFields = [picker.id, picker.name, picker.category, picker.series, picker.prompt];

  it('finds male body references without treating mannequin as man', () => {
    const expected = maleLibraryPoses.map((pose) => pose.id).sort();
    const pickerLibrary = [...poses, ...maleLibraryPoses, ...upperBodyLibraryPoses];
    for (const query of ['man body reference', 'male body reference drawing', 'men body reference']) {
      const gallery = searchLibraryPoses(query).map((entry) => entry.id).sort();
      const studio = filterGeneratorPoses(pickerLibrary, { query, category: 'All', series: 'All' }).map((entry) => entry.id).sort();
      expect(gallery).toEqual([...expected, 'upper-study-chin-on-fist', 'upper-study-hand-on-shoulder'].sort());
      expect(studio).toEqual([...expected, 'upper-study-chin-on-fist', 'upper-study-hand-on-shoulder'].sort());
    }
    expect(poseMatchesQuery('man pose', ['full-body mannequin standing'])).toBe(false);
    expect(poseMatchesQuery('mannequin pose', ['full-body mannequin standing'])).toBe(true);
    expect(poseMatchesQuery('woman pose', ['full-body woman standing'])).toBe(true);
  });

  it('finds the visible upward-reaching studies for the search query in both libraries', () => {
    const pickerLibrary = [...poses, ...maleLibraryPoses];
    for (const query of ['reaching up pose reference', 'reaching upward pose']) {
      const gallery = searchLibraryPoses(query).map((entry) => entry.id);
      const studio = filterGeneratorPoses(pickerLibrary, { query, category: 'All', series: 'All' }).map((entry) => entry.id);
      for (const id of ['triangle-pose', 'overhead-stretch', 'arm-raised']) {
        expect(gallery).toContain(id);
        expect(studio).toContain(id);
      }
      expect(gallery).not.toContain('neutral-stance');
      expect(studio).not.toContain('neutral-stance');
    }
  });

  it('treats standing up as a standing pose without mistaking upward arms for the action', () => {
    const results = searchLibraryPoses('standing up pose reference').map((entry) => entry.id);
    const standing = searchLibraryPoses('standing pose reference').map((entry) => entry.id);
    expect(results).toEqual(standing);
    expect(results).toContain('neutral-stance');
    expect(results).toContain('male-front-standing');
    const raised = searchLibraryPoses('standing up arm up reference').map((entry) => entry.id);
    expect(raised).toContain('arm-raised');
    expect(raised).not.toContain('neutral-stance');
  });

  it('finds the existing extended-arm studies for real search wording', () => {
    const pickerLibrary = [...poses, ...maleLibraryPoses, ...upperBodyLibraryPoses];
    for (const query of ['arms outstretched pose reference', 'arm stretched out reference']) {
      const gallery = searchLibraryPoses(query).map((entry) => entry.id);
      const studio = filterGeneratorPoses(pickerLibrary, { query, category: 'All', series: 'All' }).map((entry) => entry.id);
      for (const result of [gallery, studio]) {
        expect(result).toContain('warrior-two');
        expect(result).toContain('overhead-stretch');
        expect(result).not.toContain('standing-arms-crossed');
      }
    }
  });

  it('understands shifted-weight and character drawing wording without implying 3D or anime', () => {
    const shifted = searchLibraryPoses('standing weight shifts').map((entry) => entry.id);
    expect(shifted).toContain('weight-shift');
    expect(shifted).not.toContain('walking');
    expect(searchLibraryPoses('character pose reference')).toHaveLength(93);
    expect(searchLibraryPoses('3d character pose reference')).toHaveLength(0);
    expect(searchLibraryPoses('anime character pose reference')).toHaveLength(0);
  });

  it('matches hands on hips as a relationship rather than separate body parts', () => {
    const pickerLibrary = [...poses, ...maleLibraryPoses];
    const query = 'hands on hips pose reference';
    const gallery = searchLibraryPoses(query).map((entry) => entry.id);
    const studio = filterGeneratorPoses(pickerLibrary, { query, category: 'All', series: 'All' }).map((entry) => entry.id);
    for (const results of [gallery, studio]) {
      expect(results).toContain('wide-hands-on-hips');
      expect(results).toContain('male-hands-on-hips');
      expect(results).not.toContain('downward-dog');
    }
    expect(poseMatchesQuery('hand on hip', ['hand on her hip'])).toBe(true);
    expect(poseMatchesQuery('hand on hip', ['hands and feet on the floor, hips lifted'])).toBe(false);
  });

  it('finds seated and sitting references in the gallery and generator without matching unrelated words', () => {
    for (const [query, fields] of [
      ['sitting pose reference', ['seated figure', 'seated upright on a chair']],
      ['seated pose reference', ['sitting figure', 'sitting on a chair']],
    ] as const) expect(poseMatchesQuery(query, fields)).toBe(true);
    expect(poseMatchesQuery('sitting pose reference', ['a difficult situation', 'standing figure'])).toBe(false);
    const sitting = searchLibraryPoses('sitting pose reference').map((result) => result.id);
    const seated = searchLibraryPoses('seated pose reference').map((result) => result.id);
    expect(sitting).toEqual(seated);
    expect(sitting).toContain('male-seated-chair');
    expect(sitting).not.toContain('male-front-standing');
    const pickerSeated = poses.find((p) => p.id === 'seated-forward-fold')!;
    expect(poseMatchesQuery('sitting pose reference', [pickerSeated.id, pickerSeated.name, pickerSeated.category, pickerSeated.prompt])).toBe(true);
  });

  it('finds the same pose for the observed search phrase in both surfaces', () => {
    for (const fields of [galleryFields, pickerFields]) {
      expect(poseMatchesQuery('crossed arms reference', fields)).toBe(true);
      expect(poseMatchesQuery('ARMS crossed pose', fields)).toBe(true);
      expect(poseMatchesQuery('standing pose reference', fields)).toBe(true);
      expect(poseMatchesQuery('crossed legs reference', fields)).toBe(false);
    }
  });

  it('finds women for the observed female standing query without including male studies', () => {
    const results = searchLibraryPoses('female standing pose reference');
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((result) => result.kind === 'standard')).toBe(true);
    expect(results.map((result) => result.id)).toContain('standing-arms-crossed');
    const women = searchLibraryPoses('women standing pose reference').map((result) => result.id);
    expect(women).toEqual(results.map((result) => result.id));
    const pickerFields = [picker.id, picker.name, picker.category, picker.series, picker.prompt, ...picker.searchTerms];
    expect(poseMatchesQuery('female standing pose reference', pickerFields)).toBe(true);
    expect(poseMatchesQuery('female standing pose reference', ['male standing reference', 'adult man'])).toBe(false);
  });

  it('finds standing references when the observed query includes person', () => {
    const actual = searchLibraryPoses('person standing reference').map((result) => result.id);
    const standing = searchLibraryPoses('standing reference').map((result) => result.id);
    expect(actual.length).toBeGreaterThan(0);
    expect(actual).toEqual(standing);
    expect(actual).toContain('standing-arms-crossed');
    expect(actual).toContain('male-front-standing');
    expect(poseMatchesQuery('person standing reference', pickerFields)).toBe(true);
    expect(poseMatchesQuery('person standing reference', ['a seated pose', 'sitting on a chair'])).toBe(false);
  });

  it('handles punctuation and short tokens without matching unrelated poses', () => {
    const tPose = poses.find((p) => p.id === 'standing-t-pose')!;
    const neutral = poses.find((p) => p.id === 'mountain-pose')!;
    const fields = (p: typeof tPose) => [p.id, p.name, p.category, p.series, p.prompt];
    expect(poseMatchesQuery('T-pose', fields(tPose))).toBe(true);
    expect(poseMatchesQuery('T pose', fields(neutral))).toBe(false);
    expect(poseMatchesQuery('无关姿势', fields(tPose))).toBe(false);
  });

  it('shows all items for empty or generic reference-only searches', () => {
    expect(poseMatchesQuery('  ', galleryFields)).toBe(true);
    expect(poseMatchesQuery('pose references for drawing', galleryFields)).toBe(true);
  });

  it('finds and ranks arms crossed ahead of walking for the observed crossing-arms query', () => {
    const walking = POSES.find((p) => p.id === 'walking')!;
    const leaning = POSES.find((p) => p.id === 'leaning')!;
    const warrior = POSES.find((p) => p.id === 'warrior-two')!;
    const fields = (p: typeof gallery) => [p.id, p.name, p.category, p.summary, p.prompt, p.alt, ...p.tags];
    const query = 'crossing arms reference';
    expect(poseMatchesQuery(query, fields(gallery))).toBe(true);
    expect(poseMatchesQuery(query, fields(walking))).toBe(false);
    expect(poseMatchesQuery(query, fields(warrior))).toBe(false);
    expect(poseSearchScore(query, fields(gallery))).toBeGreaterThan(poseSearchScore(query, fields(walking)));
    expect(poseSearchScore(query, fields(gallery))).toBeGreaterThan(poseSearchScore(query, fields(leaning)));
    expect(poseSearchScore('standing arms', ['standing arms'])).toBeGreaterThan(poseSearchScore('standing arms', ['standing', 'arms at side']));
  });

  it('uses the same descriptive search fields in the generator picker', () => {
    const fields = [picker.id, picker.name, picker.category, picker.series, picker.prompt, ...(picker.searchTerms ?? [])];
    const crouching = poses.find((p) => p.id === 'crouching')!;
    const crouchingFields = [crouching.id, crouching.name, crouching.category, crouching.series, crouching.prompt, ...crouching.searchTerms];
    expect(poseMatchesQuery('folded arms reference', fields)).toBe(true);
    expect(poseMatchesQuery('folded arms reference', crouchingFields)).toBe(false);
    expect(poseMatchesQuery('crossing arms pose reference', fields)).toBe(true);
    expect(poseMatchesQuery('folded legs reference', fields)).toBe(false);
  });

  it('understands common reference abbreviations and connector words', () => {
    const leaning = POSES.find((p) => p.id === 'leaning')!;
    const fields = [leaning.id, leaning.name, leaning.category, leaning.summary, leaning.prompt, leaning.alt, ...leaning.tags];
    expect(poseMatchesQuery('leaning on wall pose reference', fields)).toBe(true);
    expect(poseMatchesQuery('standing pose ref', fields)).toBe(true);
  });
});
