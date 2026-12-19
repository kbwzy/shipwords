import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  params: {} as Record<string, string>,
  search: {} as Record<string, string | undefined>,
}));

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({
      options,
      useParams: () => state.params,
      useSearch: () => state.search,
    }),
    Link: ({ to, search, hash, children, ...props }: any) => {
      const query = search ? `?${new URLSearchParams(search)}` : '';
      return React.createElement('a', { ...props, href: `${to}${query}${hash ? `#${hash}` : ''}` }, children);
    },
  };
});

import { Route as FemaleRoute } from '../src/routes/female-pose-reference';
import { Route as MaleRoute } from '../src/routes/male-pose-reference';
import { Route as DetailRoute } from '../src/routes/poses/$slug';
import { Route as CategoryRoute } from '../src/routes/poses/category.$category';
import { Route as LibraryRoute } from '../src/routes/poses/index';
import { actionLibraryPoses } from '../src/site/action-originals';
import { FEMALE_POSE_REFERENCES } from '../src/site/female-pose-references';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { selectedLibraryPose } from '../src/site/pose-detail-actions';
import { POSE_BY_SLUG, POSE_CATEGORIES, posesInCategory } from '../src/site/pose-library';
import { upperBodyLibraryPoses } from '../src/site/upper-body-originals';

const GENERATOR_LIBRARY = [
  ...POSE_BY_SLUG.values(),
  ...maleLibraryPoses,
  ...upperBodyLibraryPoses,
  ...actionLibraryPoses,
];

/** Every /pose-generator href the rendered HTML emits, with its decoded pose and optional view. */
function generatorLinks(html: string): { pose: string; view?: string; href: string }[] {
  const links: { pose: string; view?: string; href: string }[] = [];
  for (const match of html.matchAll(/href="(\/pose-generator\?([^"]*))"/g)) {
    // The fragment (#create) must be split off before parsing; it is not part of the query.
    const query = match[2]!.replace(/&amp;/g, '&').split('#')[0]!;
    const params = new URLSearchParams(query);
    const pose = params.get('pose');
    if (!pose) continue;
    links.push({ pose, view: params.get('view') ?? undefined, href: match[1]! });
  }
  return links;
}

function expectAllLinksResolve(html: string, page: string) {
  const links = generatorLinks(html);
  expect(links.length, `${page} should emit generator links`).toBeGreaterThan(0);
  const unresolved = links.filter((link) => !selectedLibraryPose(GENERATOR_LIBRARY, link.pose, link.view));
  expect(
    unresolved,
    `${page} emitted dead pre-selections: ${unresolved.map((link) => link.href).join(', ')}`,
  ).toEqual([]);
}

function expectNoNestedAnchors(html: string, page: string) {
  for (const match of html.matchAll(/<a\b[^>]*>/g)) {
    const inner = html.slice(match.index! + match[0]!.length);
    const close = inner.search(/<\/a>/);
    // An anchor opened after this one and closed before it would mean nesting.
    const nextOpen = inner.indexOf('<a ');
    if (nextOpen >= 0 && close >= 0 && nextOpen < close) {
      throw new Error(`${page} nests anchors inside ${match[0]!.slice(0, 80)}`);
    }
  }
}

describe('generator pose links resolve in the generator library', () => {
  afterEach(() => {
    state.params = {};
    state.search = {};
    vi.unstubAllGlobals();
  });

  it('female reference page: intro entry, proof strip, every card link and CTA', () => {
    const html = renderToStaticMarkup(createElement(FemaleRoute.options.component!));
    expectAllLinksResolve(html, '/female-pose-reference');
    expectNoNestedAnchors(html, '/female-pose-reference');
    // The intro entry and proof strip preselect a catalog pose; every card carries its own pose.
    for (const pose of FEMALE_POSE_REFERENCES) {
      expect(html).toContain(`pose=${pose.id}`);
    }
  });

  it('male reference page: hero entry, proof strip, all 20 card links and CTA', () => {
    const html = renderToStaticMarkup(createElement(MaleRoute.options.component!));
    expectAllLinksResolve(html, '/male-pose-reference');
    expectNoNestedAnchors(html, '/male-pose-reference');
    for (const pose of maleLibraryPoses) {
      expect(html).toContain(`pose=male-${pose.id.slice(5)}`);
    }
  });

  it('library index: proof strip preselects a real catalog pose', () => {
    const html = renderToStaticMarkup(createElement(LibraryRoute.options.component!));
    expectAllLinksResolve(html, '/poses');
    expectNoNestedAnchors(html, '/poses');
    expect(html).toContain('pose=neutral-stance');
  });

  it('every category page: proof strip and each detail card resolve', () => {
    for (const category of POSE_CATEGORIES) {
      state.params = { category: category.slug };
      const html = renderToStaticMarkup(createElement(CategoryRoute.options.component!));
      expectAllLinksResolve(html, `/poses/category/${category.slug}`);
      expectNoNestedAnchors(html, `/poses/category/${category.slug}`);
      for (const pose of posesInCategory(category.slug)) {
        expect(html).toContain(`pose=${pose.id}`);
      }
    }
  });

  it('detail pages: hero CTA, alternate studies and bottom CTA all resolve', () => {
    for (const pose of POSE_BY_SLUG.values()) {
      state.params = { slug: pose.slug };
      const html = renderToStaticMarkup(createElement(DetailRoute.options.component!));
      expectAllLinksResolve(html, `/poses/${pose.slug}`);
      expectNoNestedAnchors(html, `/poses/${pose.slug}`);
      expect(html).toContain(`pose=${pose.id}`);
    }
  });

  it('alternate study links keep the view parameter resolvable', () => {
    const pose = POSE_BY_SLUG.get('tree-pose')!;
    for (const view of ['side', 'back'] as const) {
      expect(selectedLibraryPose(GENERATOR_LIBRARY, pose.id, view)?.source).toBe(
        `/poses/tree-pose--${view}.webp`,
      );
    }
    expect(selectedLibraryPose(GENERATOR_LIBRARY, pose.id, '../../evil')).not.toBeNull();
  });

  it('placement events stay fixed names and always ride on the historical event', async () => {
    const { trackPoseGeneratorPlacement } = await import('../src/lib/pose-analytics');
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackPoseGeneratorPlacement('from_proof_strip');
    expect(gtag.mock.calls.map((args) => args[1])).toEqual([
      'pose_generator_from_reference',
      'pose_generator_from_proof_strip',
    ]);
    trackPoseGeneratorPlacement('from_female_ref');
    expect(gtag.mock.calls.at(-2)![1]).toBe('pose_generator_from_reference');
    expect(gtag.mock.calls.at(-1)![1]).toBe('pose_generator_from_female_ref');
  });
});
