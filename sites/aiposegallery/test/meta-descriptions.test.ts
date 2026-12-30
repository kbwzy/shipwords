import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  const router = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...router,
    createFileRoute: () => (options: object) => ({ options, useSearch: () => ({}), useParams: () => ({}) }),
    Link: ({ to, params, search, hash, children, ...props }: any) => {
      const path =
        typeof to === 'string' && params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to;
      return React.createElement(
        'a',
        {
          ...props,
          href: `${path}${search ? `?${new URLSearchParams(search)}` : ''}${hash ? `#${hash}` : ''}`,
        },
        children,
      );
    },
  };
});
vi.mock('../src/site/landing-plans', () => ({ LandingPlans: () => null }));
vi.mock('../src/site/motion-preview', () => ({ MotionPreview: () => null }));

import { Route as HomeRoute } from '../src/routes/index';
import { Route as GeneratorRoute } from '../src/routes/pose-generator';
import { Route as PoseRoute } from '../src/routes/poses/$slug';
import { Route as CategoryRoute } from '../src/routes/poses/category.$category';
import { Route as DmcaRoute } from '../src/routes/dmca';
import { Route as PrivacyRoute } from '../src/routes/privacy';
import { Route as TermsRoute } from '../src/routes/terms';
import { Route as RefundsRoute } from '../src/routes/refunds';
import { POSES, POSE_CATEGORIES } from '../src/site/pose-library';
import legalMessages from '../messages/legal/en.json';
import site from '../site.config';

const head = (route: any, params: object = {}) => route.options.head({ params });
const description = (result: any): string =>
  result.meta.find((item: any) => item.name === 'description')?.content;
const title = (result: any): string => result.meta.find((item: any) => item.title)?.title;
const data = (result: any, type: string) =>
  result.scripts.map((item: any) => JSON.parse(item.children)).find((item: any) => item['@type'] === type);

// Pages with organic clicks in GSC (28 days) that keep the library summary as meta description.
const PROTECTED_POSE_SLUGS = new Set([
  'neutral-stance',
  'weight-shift',
  'side-recline',
  'reclined-knees-bent',
  'wide-hands-on-hips',
  'standing-t-pose',
  'fashion-crossed-ankles',
  'clasped-hands-portrait',
  'fashion-crossed-legs-pockets',
]);

const QUICK_POSE_SOURCES = [
  '/poses/neutral-stance.webp',
  '/poses/standing-arms-crossed.webp',
  '/poses/chair-upright.webp',
  '/poses/walking.webp',
];

describe('pose meta descriptions', () => {
  it('keeps the nine protected pages on their summary and rewrites the other 58', () => {
    expect(POSES).toHaveLength(67);
    expect(PROTECTED_POSE_SLUGS.size).toBe(9);
    const descriptions: string[] = [];
    for (const pose of POSES) {
      const result = head(PoseRoute, { slug: pose.slug });
      const meta = description(result);
      expect(title(result)).toBe(pose.title);
      expect(result.links).toEqual([{ rel: 'canonical', href: `${site.url}/poses/${pose.slug}` }]);
      expect(data(result, 'ImageObject')).toMatchObject({
        name: pose.name,
        description: pose.summary,
        contentUrl: `${site.url}${pose.source}`,
      });
      if (PROTECTED_POSE_SLUGS.has(pose.slug)) {
        expect(meta, pose.slug).toBe(pose.summary);
      } else {
        expect(meta, pose.slug).not.toBe(pose.summary);
        expect(meta.length, pose.slug).toBeGreaterThanOrEqual(140);
        expect(meta.length, pose.slug).toBeLessThanOrEqual(165);
        expect(meta, pose.slug).toBe(meta.trim());
        expect(meta, pose.slug).not.toMatch(/[\r\n<>]/);
      }
      descriptions.push(meta);
    }
    // Every page has its own description and no rewritten page duplicates any library summary.
    expect(new Set(descriptions).size).toBe(POSES.length);
    const summaries = new Set(POSES.map((pose) => pose.summary));
    for (const pose of POSES) {
      if (PROTECTED_POSE_SLUGS.has(pose.slug)) continue;
      expect(summaries.has(description(head(PoseRoute, { slug: pose.slug }))), pose.slug).toBe(false);
    }
  });

  it('avoids one shared opening or closing formula across the rewritten pages', () => {
    const rewritten = POSES.filter((pose) => !PROTECTED_POSE_SLUGS.has(pose.slug)).map((pose) =>
      description(head(PoseRoute, { slug: pose.slug })),
    );
    const openings = new Map<string, number>();
    const endings = new Map<string, number>();
    for (const text of rewritten) {
      const words = text.split(/\s+/);
      const opening = words.slice(0, 6).join(' ');
      const ending = words.slice(-5).join(' ');
      openings.set(opening, (openings.get(opening) ?? 0) + 1);
      endings.set(ending, (endings.get(ending) ?? 0) + 1);
    }
    // A shared formula would show up as the same six-word opening or five-word ending on many pages.
    expect(Math.max(...openings.values())).toBeLessThanOrEqual(3);
    expect(Math.max(...endings.values())).toBeLessThanOrEqual(3);
  });
});

describe('quick-pose thumbnail alt text', () => {
  for (const [name, route] of [
    ['home', HomeRoute],
    ['pose-generator', GeneratorRoute],
  ] as const) {
    it(`renders descriptive, non-empty alt text on every image of the ${name} page`, () => {
      const html = renderToStaticMarkup(createElement(route.options.component!));
      const images = html.match(/<img\b[^>]*>/g) ?? [];
      expect(images.length).toBeGreaterThan(0);
      expect(images.filter((tag) => !/\balt="[^"]+"/.test(tag))).toEqual([]);
      const quickBlock = html.match(/<div class="pg-preview__quick-poses"[^>]*>[\s\S]*?<\/div>/)?.[0];
      expect(quickBlock, 'quick-pose group').toBeTruthy();
      const quickImages = quickBlock!.match(/<img\b[^>]*>/g) ?? [];
      expect(quickImages).toHaveLength(4);
      const alts = quickImages.map((tag) => /\balt="([^"]*)"/.exec(tag)?.[1] ?? '');
      expect(alts.every((alt) => alt.length >= 30)).toBe(true);
      expect(new Set(alts).size).toBe(4);
      for (const source of QUICK_POSE_SOURCES) {
        expect(quickBlock).toContain(`src="${source}"`);
        expect(quickImages.some((tag) => tag.includes(`src="${source}"`) && /\balt="[^"]+"/.test(tag))).toBe(
          true,
        );
      }
    });
  }
});

describe('remaining short meta descriptions', () => {
  it('lengthens the four legal pages without changing their message placeholders', () => {
    const oldDescriptions: Record<string, string> = {
      legal_dmca_meta_description: `How to report copyright infringement or counter a takedown on ${site.name}.`,
      legal_privacy_meta_description: `How ${site.name} handles technical logs and, when paid generation is enabled, account and payment data.`,
      legal_terms_meta_description: `The rules for using ${site.name}'s pose reference gallery and any account-based generation service.`,
      legal_refunds_meta_description: `How ${site.name} handles credit returns for failed image generations and refunds for unused credit packs.`,
    };
    const messages = legalMessages as Record<string, string>;
    for (const key of Object.keys(oldDescriptions)) {
      const template = messages[key]!;
      expect(template, key).toContain('{siteName}');
      expect(template.length, key).toBeGreaterThanOrEqual(150);
      expect(template.length, key).toBeLessThanOrEqual(160);
      expect(template.length - '{siteName}'.length + site.name.length, key).toBeLessThanOrEqual(165);
    }
    const routes = [
      [DmcaRoute, 'legal_dmca_meta_description'],
      [PrivacyRoute, 'legal_privacy_meta_description'],
      [TermsRoute, 'legal_terms_meta_description'],
      [RefundsRoute, 'legal_refunds_meta_description'],
    ] as const;
    for (const [route, key] of routes) {
      const meta = description(head(route));
      expect(meta, key).not.toBe(oldDescriptions[key]);
      expect(meta.length, key).toBeGreaterThanOrEqual(140);
      expect(meta.length, key).toBeLessThanOrEqual(165);
      expect(meta, key).toContain(site.name);
    }
  });

  it('gives the fashion and seated categories longer meta descriptions while keeping JSON-LD on shortDescription', () => {
    const oldDescriptions: Record<string, string> = {
      fashion: 'AI-generated fashion pose studies for illustration, outfit ideas and photo inspiration.',
      seated:
        'Browse sitting pose references on chairs, stools and the floor for figure drawing and character art.',
    };
    for (const slug of ['fashion', 'seated'] as const) {
      const category = POSE_CATEGORIES.find((entry) => entry.slug === slug)!;
      const result = head(CategoryRoute, { category: slug });
      const meta = description(result);
      expect(meta, slug).not.toBe(oldDescriptions[slug]);
      expect(meta.length, slug).toBeGreaterThanOrEqual(140);
      expect(meta.length, slug).toBeLessThanOrEqual(165);
      expect(data(result, 'CollectionPage').description, slug).toBe(category.shortDescription);
      expect(title(result), slug).toContain('Free Poses');
      expect(result.links).toEqual([{ rel: 'canonical', href: `${site.url}/poses/category/${slug}` }]);
    }
    for (const slug of POSE_CATEGORIES.map((entry) => entry.slug).filter(
      (entry) => entry !== 'fashion' && entry !== 'seated',
    )) {
      const category = POSE_CATEGORIES.find((entry) => entry.slug === slug)!;
      const result = head(CategoryRoute, { category: slug });
      const meta = description(result);
      if (slug === 'upper-body' || slug === 'standing') {
        expect(data(result, 'CollectionPage').description, slug).toBe(meta);
      } else {
        expect(meta, slug).toBe(category.shortDescription);
        expect(data(result, 'CollectionPage').description, slug).toBe(category.shortDescription);
      }
    }
  });
});
