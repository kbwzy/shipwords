import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options, useSearch: () => ({}) }),
    Link: ({ to, search, hash, children, ...props }: any) => React.createElement('a', {
      ...props,
      href: `${to}${search ? `?${new URLSearchParams(search)}` : ''}${hash ? `#${hash}` : ''}`,
    }, children),
  };
});

import { Route } from '../src/routes/gesture-drawing';
import { practicePoses } from '../src/site/gesture-practice-sets';

describe('practice examples', () => {
  it('links each visible example to that same selectable practice pose', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    for (const id of ['walking', 'standing-arms-crossed', 'warrior-two']) {
      expect(practicePoses.some((pose) => pose.id === id)).toBe(true);
      expect(html).toContain(`href="/gesture-drawing?set=selected&amp;pose=${id}#practice"`);
      expect(html).toContain(`src="/poses/thumb/${id}.webp"`);
    }
    expect(html).toContain('id="practice"');
  });
});
