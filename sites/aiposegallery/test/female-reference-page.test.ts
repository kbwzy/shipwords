import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options }),
    Link: ({ to, params, children, ...props }: any) => React.createElement('a', { ...props, href: params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to }, children),
  };
});

import { Route } from '../src/routes/female-pose-reference';
import { FEMALE_POSE_REFERENCES } from '../src/site/female-pose-references';
import { FEMALE_ACTION_ORIGINALS } from '../src/site/action-originals';

describe('female reference landing page', () => {
  it('offers responsive images and distinguishes additional action studies from the downloadable collection', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    for (const pose of FEMALE_POSE_REFERENCES) {
      expect(html).toContain(`/poses/thumb/${pose.id}.webp 480w`);
    }
    for (const pose of FEMALE_ACTION_ORIGINALS) {
      expect(html).toContain(`href="/poses/category/action#${pose.id}"`);
      expect(html).toContain(`${pose.thumbnailSource} 480w, ${pose.source} ${pose.width}w`);
    }
    expect(html).toContain(`not included in the ${FEMALE_POSE_REFERENCES.length}-image ZIP or the female practice set`);
    expect(html).toContain(`Download the ${FEMALE_POSE_REFERENCES.length} main images (ZIP)`);
  });

  it('puts a six-tile preview above the category sections', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    const preview = html.split('female-reference__preview')[1]?.split('</ul>')[0] ?? '';

    for (const pose of FEMALE_POSE_REFERENCES.slice(0, 6)) {
      expect(preview).toContain(pose.name);
    }
    // Only the first three tiles load eagerly; everything further down the page stays lazy.
    expect((html.match(/loading="eager"/g) ?? []).length).toBe(3);
    expect(html.indexOf('female-reference__preview')).toBeLessThan(html.indexOf('female-reference__categories'));
  });
});
