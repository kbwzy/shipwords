import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options }),
    Link: ({ to, params, children, ...props }: any) =>
      React.createElement(
        'a',
        { ...props, href: params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to },
        children,
      ),
  };
});

import site from '../site.config';
import {
  FIGURE_DRAWING_REFERENCE_FAQ,
  Route as GuideT4Route,
} from '../src/routes/guides/figure-drawing-reference';
import {
  CHANGE_POSE_IN_PHOTO_WITH_AI_FAQ,
  Route as GuideT5Route,
} from '../src/routes/guides/how-to-change-pose-in-photo-with-ai';
import {
  GESTURE_DRAWING_WITHOUT_MODEL_FAQ,
  Route as GuideT3Route,
} from '../src/routes/guides/how-to-practice-gesture-drawing-without-a-model';
import { Route as GuidesIndexRoute } from '../src/routes/guides/index';
import { Route as SitemapRoute } from '../src/routes/sitemap[.]xml';
import { GUIDES, trailingSlashRedirect } from '../src/site/guides';

const T3_URL = 'https://aiposegallery.com/guides/how-to-practice-gesture-drawing-without-a-model/';
const T3_TITLE = 'How to Practice Gesture Drawing Without a Model: A 10-Minute Daily Routine';
const T3_DESCRIPTION =
  'A 10-minute daily gesture drawing routine without a model: 6 × 30-second gestures, 2 × 1-minute poses, 1 × 5-minute study — with a segment table, common mistakes and free timed practice tools.';
const T4_URL = 'https://aiposegallery.com/guides/figure-drawing-reference/';
const T4_TITLE = 'Figure Drawing Reference: What It Is, Where to Find It, and How to Use It';
const T4_DESCRIPTION =
  'What a figure drawing reference is, the five source types compared (live model, photos, timed tools, 3D posers, AI poses), how to choose by study goal, and a 4-step workflow for extracting structure instead of copying outlines.';
const T5_URL = 'https://aiposegallery.com/guides/how-to-change-pose-in-photo-with-ai/';
const T5_TITLE = 'How to Change a Pose in a Photo with AI (Step-by-Step Guide)';
const T5_DESCRIPTION =
  'Change the pose in a photo with an AI pose generator: how photo-to-pose generation works, input methods compared, a 4-step workflow, honest limits, free trial and one-time credit pack pricing, and the rules.';

const head = (route: any) => route.options.head();
const data = (result: any, type: string) =>
  result.scripts.map((item: any) => JSON.parse(item.children)).find((item: any) => item['@type'] === type);
const visibleText = (html: string) =>
  html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

interface GuideCase {
  route: any;
  url: string;
  title: string;
  description: string;
  faq: ReadonlyArray<{ question: string; answer: string }>;
  lead: string;
  tableHeaders: string[];
  tableRows: string[][];
  disclosure: string;
  internalPaths: string[];
  externalUrls: string[];
  faqHeadingCount: number;
}

const CASES: [string, GuideCase][] = [
  [
    'T3 gesture drawing without a model',
    {
      route: GuideT3Route,
      url: T3_URL,
      title: T3_TITLE,
      description: T3_DESCRIPTION,
      faq: GESTURE_DRAWING_WITHOUT_MODEL_FAQ,
      lead: '<strong>A 10-minute gesture drawing session without a model is 6 poses at 30 seconds, 2 poses at 1 minute, and 1 pose at 5 minutes — 9 poses total, drawn from photos or a timed reference tool.</strong>',
      tableHeaders: ['Segment', 'Time', 'What to do', 'Focus on', 'Ignore'],
      tableRows: [
        ['Warm-up gestures', '6 × 30 s (3 min)'],
        ['Main masses', '2 × 1 min (2 min)'],
        ['Long study', '1 × 5 min (5 min)'],
      ],
      disclosure:
        "<em>Disclosure: AI Pose Gallery is our own site. It is listed last on purpose — for pure gesture drills, any of the timed tools above works, and AdorkaStock's real photos are the stronger reference for the long study.</em>",
      internalPaths: [
        '/',
        '/gesture-drawing',
        '/poses',
        '/female-pose-reference',
        '/male-pose-reference',
        '/pose-generator',
        '/guides/',
        '/guides/free-pose-reference-websites/',
        '/guides/ai-pose-generator-vs-photo-pose-reference/',
      ],
      externalUrls: [
        'https://line-of-action.com/',
        'https://line-of-action.com/membership',
        'https://quickposes.com/en',
        'https://www.sketchdaily.net/',
        'https://www.adorkastock.com/',
        'https://www.adorkastock.com/about/',
      ],
      faqHeadingCount: 6,
    },
  ],
  [
    'T4 figure drawing reference',
    {
      route: GuideT4Route,
      url: T4_URL,
      title: T4_TITLE,
      description: T4_DESCRIPTION,
      faq: FIGURE_DRAWING_REFERENCE_FAQ,
      lead: '<strong>A figure drawing reference is any image of a body — a photo, a timed practice slide, a 3D model or an AI-generated pose — that you draw from while studying anatomy, proportion, action or light;',
      tableHeaders: ['Type', 'What it looks like', 'Best for', 'Limits', 'Free starting points'],
      tableRows: [
        ['Live model', 'A person posing in a class or studio'],
        ['Photo library', 'Photographs of posed models'],
        ['Timed gesture tool', 'Photos or slides shown on a timer'],
        ['3D poser', 'A mannequin you pose and rotate'],
        ['AI pose generator', 'A generated image of a pose you choose'],
      ],
      disclosure:
        '<em>Disclosure: AI Pose Gallery is our own site. It appears last among the sources on purpose — photo libraries remain the stronger reference for anatomy and lighting, and the lists above are ordered by study goal, not by rank.</em>',
      internalPaths: [
        '/',
        '/poses',
        '/female-pose-reference',
        '/male-pose-reference',
        '/pose-generator',
        '/gesture-drawing',
        '/pricing',
        '/terms',
        '/guides/',
        '/guides/free-pose-reference-websites/',
        '/guides/ai-pose-generator-vs-photo-pose-reference/',
      ],
      externalUrls: [
        'https://www.adorkastock.com/',
        'https://www.adorkastock.com/about/',
        'https://jookpubstock.com/',
        'https://jookpubstock.com/rules/',
        'https://line-of-action.com/',
        'https://line-of-action.com/membership',
        'https://quickposes.com/en',
        'https://www.sketchdaily.net/',
        'https://www.justsketch.me/',
        'https://www.justsketch.me/pricing',
        'https://posemy.art/',
        'https://posemy.art/pricing',
        'https://www.posemaniacs.com/',
        'https://www.posemaniacs.com/about',
      ],
      faqHeadingCount: 6,
    },
  ],
  [
    'T5 change a pose in a photo with AI',
    {
      route: GuideT5Route,
      url: T5_URL,
      title: T5_TITLE,
      description: T5_DESCRIPTION,
      faq: CHANGE_POSE_IN_PHOTO_WITH_AI_FAQ,
      lead: '<strong>You can change the pose in a photo with an AI pose generator: you upload one photo of a person, choose a target pose — from a library, an uploaded pose image, or a written description — and the generator redraws that person in the new pose.</strong>',
      tableHeaders: ['Input method', 'What you provide', 'Best for', 'Watch out for'],
      tableRows: [
        ['Library pose preset', 'One click on one of 93 free pose references'],
        [
          'Uploaded target pose image',
          'A pose image you have permission to share (JPG, PNG or WebP, up to 10 MB)',
        ],
        ['Text description', 'Up to 2,000 characters of instructions'],
      ],
      disclosure: null,
      internalPaths: [
        '/',
        '/pose-generator',
        '/pricing',
        '/poses',
        '/female-pose-reference',
        '/male-pose-reference',
        '/acceptable-use',
        '/refunds',
        '/guides/',
        '/guides/ai-pose-generator-vs-photo-pose-reference/',
      ],
      externalUrls: [],
      faqHeadingCount: 6,
    },
  ],
];

describe('GEO guides T3/T4/T5', () => {
  for (const [label, guide] of CASES) {
    it(`${label}: renders the approved article as static SSR HTML`, () => {
      const html = renderToStaticMarkup(createElement(guide.route.options.component!));

      expect(html).toContain(`<h1>${guide.title}</h1>`);
      expect(html).toContain('Last updated: December 19, 2026');
      expect(html).toContain(`<p class="guide-lead">${guide.lead}`);

      // Top table: headers, row labels in order, and scope semantics.
      const table = html.split('<table')[1]?.split('</table>')[0] ?? '';
      expect(table).toContain('<thead>');
      const headers = [...table.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((match) => match[1]);
      expect(headers).toEqual(guide.tableHeaders);
      const body = table.split('<tbody>')[1]?.split('</tbody>')[0] ?? '';
      const positions = guide.tableRows.map(([first]) => body.indexOf(`>${first}<`));
      expect(positions.every((position) => position >= 0)).toBe(true);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
      for (const [, second] of guide.tableRows) expect(body).toContain(`>${second}<`);

      // FAQ headings on the page match the exported FAQ array (JSON-LD subset first), plus extras.
      const faqSection = html.split('<h2>FAQ</h2>')[1] ?? '';
      const faqHeadings = [...faqSection.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
      expect(faqHeadings).toHaveLength(guide.faqHeadingCount);
      for (const entry of guide.faq) expect(faqHeadings).toContain(entry.question);

      // Internal links resolve to routes that exist (GUIDES paths or the page set in the sitemap).
      for (const path of guide.internalPaths) expect(html).toContain(`href="${path}"`);
      for (const url of guide.externalUrls) expect(html).toContain(`<a href="${url}">`);

      // Reference links stay ordinary dofollow links.
      expect(html).not.toMatch(/rel="(?:[^"]*\s)?(?:nofollow|sponsored|ugc)/);
      expect(html).not.toContain('aiposegallery.com');

      // Disclosure sentence, verbatim where the draft places it (T3/T4 carry one; T5 has none).
      if (guide.disclosure) expect(visibleText(html)).toContain(guide.disclosure);
      else expect(html).not.toContain('Disclosure:');

      // Guide-to-guide links match the T1/T2 convention: trailing-slash plain anchors.
      const related = html.split('<h2>Related pages</h2>')[1] ?? '';
      expect(related).toContain('href="/guides/');
    });

    it(`${label}: emits canonical, Open Graph, Article, FAQPage and BreadcrumbList metadata`, () => {
      const result = head(guide.route);
      expect(result.meta.find((item: any) => item.title)?.title).toBe(guide.title);
      expect(result.meta.find((item: any) => item.name === 'description')?.content).toBe(guide.description);
      expect(result.meta.find((item: any) => item.property === 'og:title')?.content).toBe(guide.title);
      expect(result.meta.find((item: any) => item.property === 'og:description')?.content).toBe(
        guide.description,
      );
      expect(result.meta.find((item: any) => item.property === 'og:url')?.content).toBe(guide.url);
      expect(result.links).toEqual([{ rel: 'canonical', href: guide.url }]);

      const article = data(result, 'Article');
      expect(article).toMatchObject({
        headline: guide.title,
        description: guide.description,
        datePublished: '2026-12-19',
        dateModified: '2026-12-19',
        author: { '@type': 'Organization', name: 'AI Pose Gallery', url: site.url },
        publisher: { '@type': 'Organization', name: 'AI Pose Gallery', url: site.url },
        mainEntityOfPage: guide.url,
      });

      const faq = data(result, 'FAQPage');
      expect(faq.mainEntity).toHaveLength(guide.faq.length);
      expect(faq.mainEntity.map((item: any) => item.name)).toEqual(guide.faq.map((entry) => entry.question));
      for (const [index, item] of faq.mainEntity.entries()) {
        expect(item).toMatchObject({
          '@type': 'Question',
          acceptedAnswer: { '@type': 'Answer', text: guide.faq[index]!.answer },
        });
      }

      const breadcrumb = data(result, 'BreadcrumbList');
      expect(breadcrumb.itemListElement).toEqual([
        { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
        { '@type': 'ListItem', position: 2, name: 'Guides', item: `${site.url}/guides/` },
        { '@type': 'ListItem', position: 3, name: guide.title, item: guide.url },
      ]);
      const jsonLdScripts = result.scripts.filter((item: any) => item.type === 'application/ld+json');
      expect(jsonLdScripts).toHaveLength(3);
    });
  }

  it('T3 keeps the routine table and tool list factual: 93 references, 67 studies, custom 10–1,800 seconds', () => {
    const html = visibleText(renderToStaticMarkup(createElement(GuideT3Route.options.component!)));
    expect(html).toContain(
      '93 AI-generated clothed figure references (67 of them have individual pages with drawing notes)',
    );
    expect(html).toContain('custom range of 10 to 1,800 seconds');
    expect(html).toContain('session sizes of 5, 10, 20 or all available poses');
  });

  it('T4 keeps the collection numbers factual: 93/67, female 58 by type, male 20 by type', () => {
    const html = visibleText(renderToStaticMarkup(createElement(GuideT4Route.options.component!)));
    expect(html).toContain('93 free AI-generated clothed figure references');
    expect(html).toContain('67 studies have individual pages with drawing notes');
    expect(html).toContain(
      'holds 58 (standing 6, sitting 5, action 3, floor 8, balancing 5, upper body 9, fashion 22)',
    );
    expect(html).toContain(
      'holds 20 (standing 6, sitting 3, walking-running-leaping 6, kneeling-squat-floor 5)',
    );
    expect(html).toContain('credit packs from $4.99 with no subscription');
    expect(html).toContain('guests get up to 3 free requests per session per UTC day');
  });

  it('T5 keeps the trial, pack and limit numbers factual, and the refund sentence matches the live policy', () => {
    const html = visibleText(renderToStaticMarkup(createElement(GuideT5Route.options.component!)));
    expect(html).toContain('up to 2,000 characters');
    expect(html).toContain('up to 10 MB');
    expect(html).toContain('Up to 3 free images per session per UTC day');
    expect(html).toContain('Starter');
    expect(html).toContain('$4.99');
    expect(html).toContain('$11.99');
    expect(html).toContain('$28.99');
    expect(html).toContain(
      'A failed generation may qualify for a credit return if we confirm it failed before submission to the image provider; once submitted, a credit may be used even if no result is delivered',
    );
    expect(html).toContain('last updated 30 October 2026');
    expect(html).toContain('session cookie that lasts 24 hours');
  });

  it('the guides index lists all five guides with their titles and descriptions', () => {
    const html = renderToStaticMarkup(createElement(GuidesIndexRoute.options.component!));
    const list = html.split('<ul class="guides-list">')[1]?.split('</ul>')[0] ?? '';
    expect((list.match(/<li>/g) ?? []).length).toBe(5);
    for (const guide of GUIDES) {
      expect(list).toContain(`href="${guide.path}"`);
      expect(html).toContain(guide.title);
      expect(html).toContain(guide.description);
    }
    expect(html).toContain(T3_TITLE);
    expect(html).toContain(T4_TITLE);
    expect(html).toContain(T5_TITLE);
  });

  it('the guides index meta description covers all five guides', () => {
    const result = head(GuidesIndexRoute);
    expect(result.meta.find((item: any) => item.title)?.title).toBe('Guides for Artists | AI Pose Gallery');
    expect(result.meta.find((item: any) => item.name === 'description')?.content).toBe(
      'Guides for artists from AI Pose Gallery: free pose reference websites compared, AI pose generators vs. photo references, a 10-minute gesture drawing routine, figure drawing reference sources, and how to change a pose in a photo with AI.',
    );
    expect(result.links).toEqual([{ rel: 'canonical', href: 'https://aiposegallery.com/guides/' }]);
  });

  it('keeps the three new guide URLs on their trailing slash', () => {
    for (const guide of GUIDES.slice(2)) {
      expect(trailingSlashRedirect(guide.path)).toBeNull();
      expect(trailingSlashRedirect(guide.path.replace(/\/$/, ''))).toEqual({
        pathname: guide.path,
        status: 308,
      });
    }
    expect(trailingSlashRedirect('/terms/')).toEqual({ pathname: '/terms', status: 307 });
  });

  it('lists the three new guide URLs in the sitemap with lastmod 2026-12-19 and the index moved to 2026-12-19', async () => {
    const xml = await (SitemapRoute.options.server as any).handlers.GET().text();
    expect(xml).toContain(`<url><loc>${T3_URL}</loc><lastmod>2026-12-19</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${T4_URL}</loc><lastmod>2026-12-19</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${T5_URL}</loc><lastmod>2026-12-19</lastmod></url>`);
    expect(xml).toContain(
      '<url><loc>https://aiposegallery.com/guides/</loc><lastmod>2026-12-19</lastmod></url>',
    );
    expect(xml).toContain(
      '<url><loc>https://aiposegallery.com/guides/free-pose-reference-websites/</loc><lastmod>2026-12-18</lastmod></url>',
    );
    expect(xml).toContain(
      '<url><loc>https://aiposegallery.com/guides/ai-pose-generator-vs-photo-pose-reference/</loc><lastmod>2026-12-18</lastmod></url>',
    );
  });
});
