import { describe, expect, it } from 'vitest';
import catalog from '../src/site/pose-generator-catalog.json';
import { poses } from '../src/site/pose-library';
import { selectedLibraryPose } from '../src/site/pose-detail-actions';
import { filterGeneratorPoses } from '../src/site/pose-generator-search';

describe('compact generator catalog', () => {
  it('preserves every source field, search result and alternate-study link', () => {
    expect(catalog).toEqual(poses);
    for (const query of ['crossed arms reference', 'sitting pose', 'reaching upward', '3d character pose']) {
      const filters = { query, category: 'All', series: 'All' };
      expect(filterGeneratorPoses(catalog, filters)).toEqual(filterGeneratorPoses(poses, filters));
    }
    for (const pose of poses) {
      expect(selectedLibraryPose(catalog, pose.id, 'side')).toEqual(selectedLibraryPose(poses, pose.id, 'side'));
      expect(selectedLibraryPose(catalog, pose.id, 'back')).toEqual(selectedLibraryPose(poses, pose.id, 'back'));
    }
  });
});
