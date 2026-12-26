import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: object) => ({ options }) }));

import { Route } from '../src/routes/llms[.]txt';
import { ACTION_ORIGINALS } from '../src/site/action-originals';
import { GUIDES } from '../src/site/guides';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { POSE_CATEGORIES, POSES, posesInCategory } from '../src/site/pose-library';
import { UPPER_BODY_ORIGINALS } from '../src/site/upper-body-originals';

describe('machine-readable collection counts', () => {
  it('distinguishes detail pages from additional images and matches each category', async () => {
    const get = (Route.options as unknown as { server: { handlers: { GET: () => Response } } }).server
      .handlers.GET;
    const text = await get().text();
    expect(text).toContain(`${POSES.length} detailed studies`);
    expect(text).toContain('93 free references for drawing, with no sign-up required');
    expect(text).toContain(`${maleLibraryPoses.length} additional male references`);
    expect(text).toContain(`${UPPER_BODY_ORIGINALS.length} original upper-body studies`);
    for (const category of POSE_CATEGORIES) {
      const count =
        posesInCategory(category.slug).length +
        maleLibraryPoses.filter((pose) => pose.movementCategory === category.category).length +
        (category.slug === 'upper-body' ? UPPER_BODY_ORIGINALS.length : 0) +
        (category.slug === 'action' ? ACTION_ORIGINALS.length : 0);
      expect(text).toContain(`https://aiposegallery.com/poses/category/${category.slug}): ${count} studies.`);
    }
    expect(text).toContain('https://aiposegallery.com/pricing');
    expect(text).toContain('https://aiposegallery.com/guides/');
    for (const guide of GUIDES) {
      expect(text).toContain(`https://aiposegallery.com${guide.path}`);
    }
  });
});
