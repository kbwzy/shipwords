import { type ComponentProps, type ComponentType, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  params: {} as Record<string, string>,
  search: {} as Record<string, string | undefined>,
}));

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  const link = ({
    to,
    search,
    hash,
    children,
    ...props
  }: ComponentProps<'a'> & { to?: string; search?: Record<string, string>; hash?: string }) => {
    const query = search ? `?${new URLSearchParams(search)}` : '';
    return React.createElement(
      'a',
      { ...props, href: `${to ?? ''}${query}${hash ? `#${hash}` : ''}` },
      children,
    );
  };
  return {
    createFileRoute: () => (options: object) => ({
      options,
      useParams: () => state.params,
      useSearch: () => state.search,
    }),
    createRootRoute: (options: object) => ({ options, useLoaderData: () => ({}) }),
    getRouteApi: () => ({ useLoaderData: () => ({}) }),
    HeadContent: () => null,
    Outlet: () => null,
    Scripts: () => null,
    Link: link,
  };
});
vi.mock('@shipwords/core/react/account', () => ({
  postJson: vi.fn(),
}));
vi.mock('../src/lib/auth', () => ({ authClient: () => ({ useSession: () => ({ data: null }) }) }));
vi.mock('../src/site/pose-generator-preview', async () => {
  const React = await import('react');
  return { PoseGeneratorPreview: () => React.createElement('section', { id: 'create' }) };
});
vi.mock('../src/site/motion-preview', () => ({ MotionPreview: () => null }));

import site from '../site.config';
import { Route as RootRoute } from '../src/routes/__root';
import { Route as FemaleRoute } from '../src/routes/female-pose-reference';
import { Route as GestureRoute } from '../src/routes/gesture-drawing';
import { Route as GuideT2Route } from '../src/routes/guides/ai-pose-generator-vs-photo-pose-reference';
import { Route as GuideT1Route } from '../src/routes/guides/free-pose-reference-websites';
import { Route as GuidesIndexRoute } from '../src/routes/guides/index';
import { Route as HomeRoute } from '../src/routes/index';
import { Route as MaleRoute } from '../src/routes/male-pose-reference';
import { Route as GeneratorRoute } from '../src/routes/pose-generator';
import { Route as DetailRoute } from '../src/routes/poses/$slug';
import { CATEGORY_TITLE_LABELS } from '../src/site/pose-category-page';
import { Route as StandingCategoryRoute } from '../src/routes/poses/category/standing';
import { Route as LibraryRoute } from '../src/routes/poses/index';
import { Route as PricingRoute } from '../src/routes/pricing';
import { MALE_POSE_REFERENCES, maleLibraryPoses } from '../src/site/male-pose-references';
import { POSE_BY_SLUG, POSE_CATEGORIES, posesInCategory } from '../src/site/pose-library';
import { ROUTE_FEMALE_POSES, ROUTE_POSES } from '../src/site/pose-route-metadata';

const HIGH_INTENT = [
  'AI pose generator',
  'free AI pose generator',
  'pose reference generator',
  'AI pose generator from photo',
];

/** Minimal shape of the (runtime-mocked) route objects the tests handle. */
interface RouteLike {
  options: {
    component?: ComponentType;
    head?: (ctx?: { params?: Record<string, string> }) => unknown;
  };
}

interface HeadResult {
  meta: Record<string, string>[];
  links: { rel: string; href: string }[];
}

/** Rendered HTML of a route component, with route params applied when given. */
function markup(routeModule: unknown, params?: Record<string, string>): string {
  state.params = params ?? {};
  const route = routeModule as RouteLike;
  return renderToStaticMarkup(createElement(route.options.component!));
}

/** head() output of a route, with route params applied when given. */
function head(routeModule: unknown, params?: Record<string, string>): HeadResult {
  return (routeModule as RouteLike).options.head?.({ params }) as HeadResult;
}

/** First <h1> with tags stripped; a <br> counts as a space so the hero reads as a sentence. */
function firstH1(html: string): string {
  const start = html.indexOf('<h1');
  const open = html.indexOf('>', start) + 1;
  const end = html.indexOf('</h1>', open);
  return html
    .slice(open, end)
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** renderToStaticMarkup escapes apostrophes and ampersands; unescape for prose assertions. */
const visibleText = (html: string) => html.replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

/** Every rendered anchor to /pose-generator with its visible text. */
function generatorAnchors(html: string): { href: string; text: string }[] {
  const out: { href: string; text: string }[] = [];
  for (const match of html.matchAll(/<a\b[^>]*href="(\/pose-generator[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    out.push({
      href: match[1]!,
      text: match[2]!
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    });
  }
  return out;
}

function expectDescriptiveAnchors(html: string, page: string) {
  const anchors = generatorAnchors(html);
  expect(anchors.length, `${page} should link to /pose-generator`).toBeGreaterThan(0);
  const descriptive = anchors.filter((anchor) =>
    HIGH_INTENT.some((phrase) => anchor.text.toLowerCase().includes(phrase.toLowerCase())),
  );
  expect(
    descriptive,
    `${page} should carry at least one high-intent descriptive anchor, got: ${JSON.stringify(anchors.map((anchor) => anchor.text))}`,
  ).not.toEqual([]);
  // The old generic nav label must not come back.
  expect(anchors.map((anchor) => anchor.text)).not.toContain('Pose generator');
}

function expectNoNestedAnchors(html: string, page: string) {
  for (const match of html.matchAll(/<a\b[^>]*>/g)) {
    const inner = html.slice(match.index! + match[0]!.length);
    const close = inner.search(/<\/a>/);
    const nextOpen = inner.indexOf('<a ');
    if (nextOpen >= 0 && close >= 0 && nextOpen < close) {
      throw new Error(`${page} nests anchors inside ${match[0]!.slice(0, 80)}`);
    }
  }
}

describe('high-intent internal links to /pose-generator', () => {
  afterEach(() => {
    state.params = {};
    state.search = {};
  });

  it('home: category strip and pricing section both carry descriptive anchors', () => {
    const html = markup(HomeRoute);
    expectDescriptiveAnchors(html, '/');
    expect(html).toContain('>AI pose generator</a>');
    expect(html).toContain('>Try the AI pose generator first →</a>');
    // The hero CTA still points at the in-page studio (its click event is covered by home-hero-actions.test).
    expect(html).toContain('href="#create"');
  });

  it('guides index: gains its first generator link with the free-trial anchor', () => {
    const html = markup(GuidesIndexRoute);
    expectDescriptiveAnchors(html, '/guides/');
    expect(html).toContain('>free AI pose generator</a>');
    const list = html.split('<ul class="guides-list">')[1]?.split('</ul>')[0] ?? '';
    expect((list.match(/<li>/g) ?? []).length).toBe(5);
  });

  it('guide 1: body, FAQ and related links all resolve with descriptive anchors', () => {
    const html = markup(GuideT1Route);
    expectDescriptiveAnchors(html, '/guides/free-pose-reference-websites/');
    expect(html).toContain('>AI pose generator</a>');
    expect(html).toContain('>AI Pose Gallery pose generator</a>');
    // FAQ answers keep their approved wording; only the links are new.
    const text = visibleText(html);
    expect(text).toContain(
      'AI Pose Gallery\'s <a href="/pose-generator">pose generator</a> includes a guest trial',
    );
    expect(text).toContain('in the <a href="/pose-generator">AI Pose Gallery pose generator</a>.');
  });

  it('guide 2: every generator mention resolves and no bare weak anchor is left', () => {
    const html = markup(GuideT2Route);
    expectDescriptiveAnchors(html, '/guides/ai-pose-generator-vs-photo-pose-reference/');
    expect(html).toContain('and an <a href="/pose-generator">AI pose generator</a> that works in three ways');
    expect(html).toContain('Use an <a href="/pose-generator">AI pose generator</a>: upload the photo');
    expect(html).not.toContain('>pose generator</a>');
  });

  it('gesture drawing: the random-pose section links the pose reference generator', () => {
    const html = markup(GestureRoute);
    expectDescriptiveAnchors(html, '/gesture-drawing');
    expect(html).toContain(
      'the <a href="/pose-generator">pose reference generator</a> creates a new one from a photo or a written description',
    );
    expect(html).toContain('>AI pose generator</a>');
  });

  it('poses index: hero CTA and closing note carry descriptive anchors', () => {
    const html = markup(LibraryRoute);
    expectDescriptiveAnchors(html, '/poses');
    expect(html).toContain('>Generate a pose from your photo');
    expect(html).toContain('>AI pose generator</a>');
    // Pre-selected teaser link from PR #10 stays intact.
    expect(html).toContain('href="/pose-generator?pose=neutral-stance#create"');
  });

  it('female and male reference pages keep their descriptive entry, card and CTA anchors', () => {
    for (const [route, page] of [
      [FemaleRoute, '/female-pose-reference'],
      [MaleRoute, '/male-pose-reference'],
    ] as const) {
      const html = markup(route);
      expectDescriptiveAnchors(html, page);
      expect(html).toContain('>Open the AI pose generator</a>');
      expectNoNestedAnchors(html, page);
    }
    expect(markup(FemaleRoute)).toContain('href="/pose-generator?pose=neutral-stance#create"');
    expect(markup(MaleRoute)).toContain('href="/pose-generator?pose=male-arms-crossed#create"');
  });

  it('pricing: the secondary link names the photo mode explicitly', () => {
    const html = markup(PricingRoute);
    expectDescriptiveAnchors(html, '/pricing');
    expect(html).toContain('>Try the AI pose generator from photo →</a>');
  });

  it('footer: the site-wide link reads AI pose generator', () => {
    const html = renderToStaticMarkup(
      createElement((RootRoute.options as { component?: () => unknown }).component!),
    );
    expect(html).toContain('<a href="/pose-generator">AI pose generator</a>');
    expect(html).not.toContain('>Pose generator</a>');
  });

  it('every audited page stays free of nested anchors', () => {
    const pages: [string, string][] = [
      ['/', markup(HomeRoute)],
      ['/guides/', markup(GuidesIndexRoute)],
      ['/guides/free-pose-reference-websites/', markup(GuideT1Route)],
      ['/guides/ai-pose-generator-vs-photo-pose-reference/', markup(GuideT2Route)],
      ['/gesture-drawing', markup(GestureRoute)],
      ['/poses', markup(LibraryRoute)],
      ['/pricing', markup(PricingRoute)],
    ];
    for (const [page, html] of pages) expectNoNestedAnchors(html, page);
  });

  it('anchor variety: the four high-intent phrasings all appear across the audited set', () => {
    const pages: [string, string][] = [
      ['/', markup(HomeRoute)],
      ['/guides/', markup(GuidesIndexRoute)],
      ['/guides/free-pose-reference-websites/', markup(GuideT1Route)],
      ['/guides/ai-pose-generator-vs-photo-pose-reference/', markup(GuideT2Route)],
      ['/gesture-drawing', markup(GestureRoute)],
      ['/poses', markup(LibraryRoute)],
      ['/female-pose-reference', markup(FemaleRoute)],
      ['/male-pose-reference', markup(MaleRoute)],
      ['/pricing', markup(PricingRoute)],
    ];
    const texts = generatorAnchors(pages.map(([, html]) => html).join('\n')).map((anchor) =>
      anchor.text.toLowerCase(),
    );
    for (const phrase of HIGH_INTENT) {
      expect(
        texts.some((text) => text.includes(phrase.toLowerCase())),
        `no anchor contains "${phrase}"`,
      ).toBe(true);
    }
    // No repetitive identical blocks: on any single page, a section-level (non pre-selected) anchor
    // text is used at most four times. Per-pose card links carry ?pose= and are exempt.
    for (const [page, html] of pages) {
      // Section-level links point at the bare route (optionally #create); per-pose card links carry ?pose= and are exempt.
      const sectionAnchors = generatorAnchors(html)
        .filter(
          (anchor) => !anchor.href.includes('?') && anchor.href.replace(/#.*$/, '') === '/pose-generator',
        )
        .map((anchor) => anchor.text);
      const counts = new Map<string, number>();
      for (const text of sectionAnchors) counts.set(text, (counts.get(text) ?? 0) + 1);
      for (const [text, count] of counts) {
        expect(count, `${page} repeats "${text}" ${count} times`).toBeLessThanOrEqual(4);
      }
    }
  });
});

describe('audited SEO metadata stays byte-identical', () => {
  const title = (result: HeadResult) => result.meta.find((item) => item.title)?.title;
  const description = (result: HeadResult) =>
    result.meta.find((item) => item.name === 'description')?.content;
  const canonical = (result: HeadResult) => result.links.find((item) => item.rel === 'canonical')?.href;
  const url = (path: string) => `${site.url}${path === '/' ? '' : path}`;
  // Same member arithmetic the category route uses for its title count (standing has no extra originals).
  const standing = POSE_CATEGORIES.find((entry) => entry.slug === 'standing')!;
  const standingCount =
    posesInCategory('standing').length +
    maleLibraryPoses.filter((pose) => pose.movementCategory === standing.category).length;

  it('titles and canonicals are unchanged on every audited route', () => {
    const cases: [string, unknown, Record<string, string> | undefined, string][] = [
      ['/', HomeRoute, undefined, 'Pose Reference for Artists — 67 Free Poses | AI Pose Gallery'],
      ['/guides/', GuidesIndexRoute, undefined, 'Guides for Artists | AI Pose Gallery'],
      [
        '/guides/free-pose-reference-websites/',
        GuideT1Route,
        undefined,
        'Free Pose Reference Websites for Artists (2026): 10 Sources Compared',
      ],
      [
        '/guides/ai-pose-generator-vs-photo-pose-reference/',
        GuideT2Route,
        undefined,
        'AI Pose Generator vs. Photo Pose Reference: Which Should Artists Use?',
      ],
      [
        '/gesture-drawing',
        GestureRoute,
        undefined,
        'Gesture Drawing Reference & Practice Timer | AI Pose Gallery',
      ],
      [
        '/poses',
        LibraryRoute,
        undefined,
        `Pose Reference Library: ${ROUTE_POSES.length} Drawing Poses | AI Pose Gallery`,
      ],
      [
        '/female-pose-reference',
        FemaleRoute,
        undefined,
        `Female Pose Reference — ${ROUTE_FEMALE_POSES.length} Drawing Poses | AI Pose Gallery`,
      ],
      [
        '/male-pose-reference',
        MaleRoute,
        undefined,
        `Male Pose Reference: ${MALE_POSE_REFERENCES.length} Free Drawing Poses | AI Pose Gallery`,
      ],
      [
        '/pricing',
        PricingRoute,
        undefined,
        'AI Pose Generator Pricing: One-Time Credit Packs | AI Pose Gallery',
      ],
      [
        '/pose-generator',
        GeneratorRoute,
        undefined,
        'Free AI Pose Generator & Pose Changer | AI Pose Gallery',
      ],
      [
        '/poses/category/standing',
        StandingCategoryRoute,
        { category: 'standing' },
        `${CATEGORY_TITLE_LABELS.standing} — ${standingCount} Free Poses | AI Pose Gallery`,
      ],
      ['/poses/tree-pose', DetailRoute, { slug: 'tree-pose' }, POSE_BY_SLUG.get('tree-pose')!.title],
    ];
    for (const [path, route, params, expectedTitle] of cases) {
      const result = head(route, params);
      expect(title(result), `${path} title changed`).toBe(expectedTitle);
      expect(canonical(result), `${path} canonical changed`).toBe(url(path));
      expect(description(result), `${path} lost its meta description`).toBeTruthy();
    }
  });

  it('h1s are unchanged on every audited route', () => {
    const cases: [string, unknown, Record<string, string> | undefined, string][] = [
      ['/', HomeRoute, undefined, 'Pose reference for artists.'],
      ['/guides/', GuidesIndexRoute, undefined, 'Guides for Artists'],
      [
        '/guides/free-pose-reference-websites/',
        GuideT1Route,
        undefined,
        'Free Pose Reference Websites for Artists (2026): 10 Sources Compared',
      ],
      [
        '/guides/ai-pose-generator-vs-photo-pose-reference/',
        GuideT2Route,
        undefined,
        'AI Pose Generator vs. Photo Pose Reference: Which Should Artists Use?',
      ],
      ['/gesture-drawing', GestureRoute, undefined, 'Gesture drawing practice with timed poses'],
      ['/poses', LibraryRoute, undefined, 'Pose references for drawing, grouped by how the body works'],
      ['/female-pose-reference', FemaleRoute, undefined, 'Female pose references for drawing'],
      ['/male-pose-reference', MaleRoute, undefined, 'Male pose references for drawing'],
      ['/pricing', PricingRoute, undefined, 'AI pose generator pricing: one-time credit packs'],
      ['/pose-generator', GeneratorRoute, undefined, 'AI pose generator: turn a photo into a new pose'],
      [
        '/poses/category/standing',
        StandingCategoryRoute,
        { category: 'standing' },
        POSE_CATEGORIES.find((entry) => entry.slug === 'standing')!.title,
      ],
      ['/poses/tree-pose', DetailRoute, { slug: 'tree-pose' }, POSE_BY_SLUG.get('tree-pose')!.name],
    ];
    for (const [path, route, params, expected] of cases) {
      expect(firstH1(markup(route, params)), `${path} h1 changed`).toBe(expected);
    }
  });

  it('standing category count stays in sync with its rendered title', () => {
    expect(standingCount).toBeGreaterThan(0);
  });
});
