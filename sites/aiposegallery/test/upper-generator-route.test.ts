import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  const router = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...router,
    createFileRoute: () => (options: object) => ({ options, useSearch: () => ({ pose: 'upper-study-chin-on-fist', view: 'side' }) }),
    Link: ({ to, params, search, hash, children, ...props }: any) => {
      const path = params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to;
      return React.createElement('a', { ...props, href: `${path}${search ? `?${new URLSearchParams(search)}` : ''}${hash ? `#${hash}` : ''}` }, children);
    },
  };
});
vi.mock('../src/site/landing-plans', () => ({ LandingPlans: () => null }));

import { Route as HomeRoute } from '../src/routes/index';
import { Route as GeneratorRoute } from '../src/routes/pose-generator';

describe('original upper-body generator navigation', () => {
  it('shows both originals in the homepage gallery with a matching generator count', () => {
    const html = renderToStaticMarkup(createElement(HomeRoute.options.component!));
    expect(html).toContain('/poses/category/upper-body#upper-study-chin-on-fist');
    expect(html).toContain('/poses/category/upper-body#upper-study-folded-arms');
    expect(html).toContain('93 pose');
    const gallery = html.split('id="gallery-controls"')[1]!;
    expect(gallery).toContain('/poses/thumb/mountain-pose.webp 480w');
    expect(gallery).toContain('/male-poses/thumb/arms-crossed.webp 480w, /male-poses/arms-crossed.webp 1024w');
    expect(gallery).toContain('/upper-body-studies/thumb/chin-on-fist.webp 480w, /upper-body-studies/chin-on-fist.webp 1199w');
  });

  it('preselects an original without inventing an alternate image', () => {
    const html = renderToStaticMarkup(createElement(GeneratorRoute.options.component!));
    expect(html).toContain('drawing references');
    expect(html).toContain('image-to-pose generator');
    expect(html).toContain('Will the face, clothing and background stay the same?');
    expect(html).toContain('AI pose generator from photo');
    expect(html).toContain('Pose reference for drawing and character design');
    expect(html).toContain('Chin resting on a fist');
    expect(html).toContain('/upper-body-studies/chin-on-fist.webp');
    expect(html).not.toContain('/poses/upper-study-chin-on-fist--side.webp');
    expect(html).toContain('This reference shows only the upper body');
  });
});
