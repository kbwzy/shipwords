import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: object) => ({ options }) }));

import { imageSitemapXml } from '../src/routes/sitemap[.]xml';
import { UPPER_BODY_ORIGINALS } from '../src/site/upper-body-originals';
import { posesForPracticeCategory } from '../src/site/gesture-practice-sets';
import { searchLibraryPoses } from '../src/site/library-search';
import * as originals from '../src/site/upper-body-originals';
import { selectedLibraryPose } from '../src/site/pose-detail-actions';

describe('original upper-body references', () => {
  it('includes all original images in the category, search and practice set', () => {
    expect(UPPER_BODY_ORIGINALS).toHaveLength(4);
    const practice = posesForPracticeCategory('Upper body');
    const search = searchLibraryPoses('upper body');
    for (const image of UPPER_BODY_ORIGINALS) {
      expect(practice.some((pose) => pose.id === image.id && pose.nativeUpperDetail)).toBe(true);
      expect(search.some((pose) => pose.id === image.id && pose.kind === 'upper')).toBe(true);
    }
  });

  it('lists original image URLs under the upper-body category in the image sitemap', async () => {
    const xml = await imageSitemapXml().text();
    const section = xml.split('<loc>https://aiposegallery.com/poses/category/upper-body</loc>')[1]?.split('</url>')[0];
    expect(section).toBeDefined();
    for (const image of UPPER_BODY_ORIGINALS) expect(section).toContain(`https://aiposegallery.com${image.source}`);
  });

  it('exposes each original to the generator without inventing alternate images', () => {
    expect(originals).toHaveProperty('upperBodyLibraryPoses');
    const library = (originals as unknown as { upperBodyLibraryPoses: Array<{ id: string; name: string; source: string; alternateViews: boolean; sourceWidth: number; sourceHeight: number; width: number; height: number; x: number; y: number }> }).upperBodyLibraryPoses;
    expect(library).toHaveLength(UPPER_BODY_ORIGINALS.length);
    for (const item of UPPER_BODY_ORIGINALS) {
      const pose = selectedLibraryPose(library, item.id, 'side');
      expect(pose).toMatchObject({ source: item.source, sourceWidth: item.width, sourceHeight: item.height, width: item.width, height: item.height, x: 0, y: 0, alternateViews: false });
    }
  });
});
