import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options }),
    Link: ({ to, params, children, ...props }: any) => {
      const path = params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to;
      return React.createElement('a', { ...props, href: path }, children);
    },
  };
});

import { Route } from '../src/routes/male-pose-reference';

describe('male reference page search coverage', () => {
  it('explains the male figure and body reference use cases', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    expect(html).toContain('male pose reference drawing');
    expect(html).toContain('male figure reference for drawing');
    expect(html).toContain('man body reference');
    expect(html).toContain('not anatomical plates or medical references');
  });
});
