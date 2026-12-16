import { describe, expect, it } from 'vitest';
import { MALE_POSE_REFERENCES, malePoseImage, maleLibraryPoses } from '../src/site/male-pose-references';
import { selectedLibraryPose } from '../src/site/pose-detail-actions';
import { poseMatchesQuery } from '../src/site/pose-search';
import { POSES } from '../src/site/pose-library';
import { posesForPracticeCategory } from '../src/site/gesture-practice-sets';

describe('male reference set', () => {
  it('contains distinct WebP paths, descriptions and non-conflicting practice ids', () => {
    const ids = MALE_POSE_REFERENCES.map((pose) => pose.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const pose of MALE_POSE_REFERENCES) {
      expect(POSES.some((p) => p.id === `male-${pose.id}`)).toBe(false);
      expect(pose.alt).toContain('AI-generated');
      expect(malePoseImage(pose.id)).toBe(`/male-poses/${pose.id}.webp`);
    }
  });

  it('selects the whole single image even when an alternate view is requested', () => {
    for (const pose of maleLibraryPoses) {
      expect(pose.x).toBe(0);
      expect(pose.y).toBe(0);
      expect(pose.width).toBe(pose.sourceWidth);
      expect(pose.height).toBe(pose.sourceHeight);
      expect(selectedLibraryPose(maleLibraryPoses, pose.id, 'back')).toEqual(pose);
    }
  });

  it('finds male standing and seated references for common searches without including women', () => {
    const matches = (query: string) => maleLibraryPoses.filter((pose) => poseMatchesQuery(query, [pose.id, pose.name, pose.category, pose.movementCategory, ...pose.searchTerms]));
    expect(matches('male pose reference')).toHaveLength(maleLibraryPoses.length);
    expect(matches('men standing reference').every((pose) => pose.movementCategory === 'Standing')).toBe(true);
    expect(matches('men standing reference').length).toBeGreaterThan(0);
    expect(matches('female pose reference')).toHaveLength(0);
    expect(matches('male sitting pose').map((pose) => pose.movementCategory)).toContain('Seated');
  });

  it('makes the new studies selectable in the correct practice category and generator', () => {
    for (const [id, category, width, height] of [
      ['male-reaching-overhead', 'Standing', 1024, 1536],
      ['male-kneeling-hand-support', 'Floor poses', 1239, 1270],
      ['male-sprint-start', 'Action', 1235, 1274],
      ['male-airborne-leap', 'Action', 1218, 1292],
    ] as const) {
      const study = selectedLibraryPose(maleLibraryPoses, id);
      expect(study).toMatchObject({ id, movementCategory: category, sourceWidth: width, sourceHeight: height, width, height });
      expect(posesForPracticeCategory(category).find((pose) => pose.id === id)?.source).toBe(study!.source);
      expect(posesForPracticeCategory('Male references').some((pose) => pose.id === id)).toBe(true);
    }
  });
});
