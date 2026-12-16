import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const current = vi.hoisted(() => ({ slug: 'standing-arms-crossed' }));
vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options, useParams: () => ({ slug: current.slug }) }),
    Link: ({ to, params, search, hash, children, ...props }: any) => {
      const path = params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to;
      return React.createElement('a', { ...props, href: `${path}${search ? `?${new URLSearchParams(search)}` : ''}${hash ? `#${hash}` : ''}` }, children);
    },
    notFound: () => new Error('not found'),
    redirect: () => new Error('redirect'),
  };
});

import { Route } from '../src/routes/poses/$slug';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { upperBodyLibraryPoses } from '../src/site/upper-body-originals';
import { practicePoses } from '../src/site/gesture-practice-sets';

describe('crossed arms references', () => {
  it('links the additional studies to their own existing collection cards', () => {
    current.slug = 'standing-arms-crossed';
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    const male = maleLibraryPoses.find((pose) => pose.id === 'male-arms-crossed')!;
    const upper = upperBodyLibraryPoses.find((pose) => pose.id === 'upper-study-folded-arms')!;
    for (const pose of [male, upper]) {
      expect(practicePoses.some((entry) => entry.id === pose.id)).toBe(true);
      expect(html).toContain(`${pose.thumbnailSource} 480w, ${pose.source} ${pose.sourceWidth}w`);
      expect(html).toContain(`alt="${pose.prompt}"`);
    }
    expect(html).toContain('href="/male-pose-reference#arms-crossed"');
    expect(html).toContain('href="/poses/category/upper-body#upper-study-folded-arms"');
    expect(html).toContain('Male standing reference · AI-generated');
    expect(html).toContain('Upper-body reference · AI-generated');
  });

  it('offers distinct, relevant upper-body references on shoulder and chin studies', () => {
    current.slug = 'look-over-shoulder';
    const shoulder = renderToStaticMarkup(createElement(Route.options.component!));
    expect(shoulder).toContain('href="/poses/category/upper-body#upper-study-hand-on-shoulder"');
    expect(shoulder).toContain('Different gesture · Hand on shoulder');
    expect(shoulder).not.toContain('#upper-study-chin-on-fist');
    current.slug = 'chin-on-hand';
    const chin = renderToStaticMarkup(createElement(Route.options.component!));
    expect(chin).toContain('href="/poses/category/upper-body#upper-study-chin-on-fist"');
    expect(chin).toContain('Seated upper-body reference');
    expect(chin).not.toContain('#upper-study-hand-on-shoulder');
  });
});
