import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options, useParams: () => ({ slug: 'walking' }) }),
    Link: ({ to, params, search, hash, children, ...props }: any) => {
      const path = params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to;
      return React.createElement('a', { ...props, href: `${path}${search ? `?${new URLSearchParams(search)}` : ''}${hash ? `#${hash}` : ''}` }, children);
    },
    notFound: () => new Error('not found'),
    redirect: () => new Error('redirect'),
  };
});

import { Route as PoseRoute } from '../src/routes/poses/$slug';
import { Route as PracticeRoute } from '../src/routes/gesture-drawing';

describe('alternate study practice links', () => {
  it('links each study to its own preselected image', () => {
    const html = renderToStaticMarkup(createElement(PoseRoute.options.component!));
    expect(html).toContain('/gesture-drawing?set=selected&amp;pose=walking&amp;view=side#practice');
    expect(html).toContain('/gesture-drawing?set=selected&amp;pose=walking&amp;view=back#practice');
  });

  it('offers the matching small images for alternate studies and related references, while downloads use originals', () => {
    const html = renderToStaticMarkup(createElement(PoseRoute.options.component!));
    for (const view of ['side', 'back']) {
      expect(html).toContain(`/poses/thumb/walking--${view}.webp 480w, /poses/walking--${view}.webp 960w`);
      expect(html).toContain(`href="/poses/walking--${view}.webp" download=`);
    }
    expect(html).toContain('/poses/thumb/walking-step.webp 480w, /poses/walking-step.webp 960w');
  });

  it('allows only known alternate study values in the practice URL', () => {
    const validate = PracticeRoute.options.validateSearch as (input: Record<string, unknown>) => { view?: string };
    expect(validate({ view: 'side' }).view).toBe('side');
    expect(validate({ view: 'back' }).view).toBe('back');
    expect(validate({ view: 'https://example.com/image.webp' }).view).toBeUndefined();
  });
});
