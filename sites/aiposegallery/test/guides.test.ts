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
  AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_FAQ,
  Route as GuideT2Route,
} from '../src/routes/guides/ai-pose-generator-vs-photo-pose-reference';
import { GUIDE_FAQ, Route as GuideRoute } from '../src/routes/guides/free-pose-reference-websites';
import { Route as GuidesIndexRoute } from '../src/routes/guides/index';
import { robotsWithImageSitemap } from '../src/routes/robots[.]txt';
import { Route as SitemapRoute } from '../src/routes/sitemap[.]xml';
import { trailingSlashRedirect } from '../src/site/guides';

const ARTICLE_URL = 'https://aiposegallery.com/guides/free-pose-reference-websites/';
const INDEX_URL = 'https://aiposegallery.com/guides/';
const ARTICLE_TITLE = 'Free Pose Reference Websites for Artists (2026): 10 Sources Compared';
const T2_URL = 'https://aiposegallery.com/guides/ai-pose-generator-vs-photo-pose-reference/';
const T2_TITLE = 'AI Pose Generator vs. Photo Pose Reference: Which Should Artists Use?';
const T2_DESCRIPTION =
  'Compare AI pose generators and photo pose references for artists: what each is best at, cost, licences, limits, and which to use when no photo has the pose you need.';

const head = (route: any) => route.options.head();
const data = (result: any, type: string) =>
  result.scripts.map((item: any) => JSON.parse(item.children)).find((item: any) => item['@type'] === type);

describe('GEO guides', () => {
  it('renders the approved article as static SSR HTML with semantic sections and a 10-row comparison table', () => {
    const html = renderToStaticMarkup(createElement(GuideRoute.options.component!));

    expect(html).toContain(`<h1>${ARTICLE_TITLE}</h1>`);
    expect(html).toContain('Last updated: December 18, 2026');
    expect(html).toContain(
      '<strong>The best free pose reference websites for artists are AdorkaStock, AI Pose Gallery, Line of Action, SketchDaily, Quickposes, JookpubStock, PoseMy.Art, Posemaniacs and JustSketchMe — plus general stock sites such as Pinterest, Unsplash and Pixabay when nothing else fits.</strong>',
    );

    const table = html.split('<table')[1]?.split('</table>')[0] ?? '';
    expect(table).toContain('<thead>');
    expect(table).toContain('<th scope="col">Site</th>');
    const body = table.split('<tbody>')[1]?.split('</tbody>')[0] ?? '';
    expect((body.match(/<tr>/g) ?? []).length).toBe(10);
    const order = [
      'AdorkaStock',
      'AI Pose Gallery',
      'Line of Action',
      'SketchDaily',
      'Quickposes',
      'JookpubStock',
      'PoseMy.Art',
      'Posemaniacs',
      'JustSketchMe',
      'Pinterest, Unsplash, Pixabay',
    ];
    const positions = order.map((name) => body.indexOf(`>${name}<`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    expect(html).toContain(
      '<em>Disclosure: AI Pose Gallery is our own site. It is included here because it adds an AI-generated category the other roundups do not cover, and its limits are stated above.</em>',
    );

    const faqHeadings = [...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(faqHeadings).toEqual([
      'Is there a free AI pose generator?',
      'Are AI-generated pose references okay to use for commercial art?',
      'Can I sell art made from a pose reference?',
      'What if I cannot find the exact pose I need?',
      'How do I practise gesture drawing with a timer?',
      'Do I need an account to use these sites?',
    ]);

    for (const path of [
      '/',
      '/poses',
      '/pose-generator',
      '/gesture-drawing',
      '/female-pose-reference',
      '/male-pose-reference',
      '/pricing',
      '/terms',
      '/acceptable-use',
    ]) {
      expect(html).toContain(`href="${path}"`);
    }
    for (const url of [
      'https://www.adorkastock.com/',
      'https://www.adorkastock.com/about/',
      'https://line-of-action.com/',
      'https://line-of-action.com/about',
      'https://line-of-action.com/membership',
      'https://www.sketchdaily.net/',
      'https://quickposes.com/en',
      'https://jookpubstock.com/',
      'https://jookpubstock.com/rules/',
      'https://posemy.art/',
      'https://posemy.art/pricing',
      'https://www.posemaniacs.com/',
      'https://www.posemaniacs.com/about',
      'https://www.justsketch.me/',
      'https://www.justsketch.me/pricing',
      'https://community.wacom.com/en-us/the-best-free-pose-reference-resources/',
      'https://doncorgi.com/blog/free-pose-reference-websites/',
    ]) {
      expect(html).toContain(`<a href="${url}">`);
    }
    // Reference links stay ordinary dofollow links.
    expect(html).not.toMatch(/rel="(?:[^"]*\s)?(?:nofollow|sponsored|ugc)/);
    expect(html).not.toContain('aiposegallery.com');

    const related = html.split('<h2>Related pages</h2>')[1] ?? '';
    expect(related).toContain(
      '<a href="/guides/ai-pose-generator-vs-photo-pose-reference/">AI pose generator vs. photo pose reference</a>',
    );
  });

  it('emits canonical, Open Graph, Article and FAQPage metadata for the article', () => {
    const result = head(GuideRoute);
    expect(result.meta.find((item: any) => item.title)?.title).toBe(ARTICLE_TITLE);
    expect(result.meta.find((item: any) => item.name === 'description')?.content).toBe(
      'Compare 10 free pose reference websites for artists in 2026: photo libraries, timed practice tools, 3D posers and an AI pose generator — by price, licence and use case.',
    );
    expect(result.meta.find((item: any) => item.property === 'og:title')?.content).toBe(ARTICLE_TITLE);
    expect(result.meta.find((item: any) => item.property === 'og:description')?.content).toBe(
      'Compare 10 free pose reference websites for artists in 2026: photo libraries, timed practice tools, 3D posers and an AI pose generator — by price, licence and use case.',
    );
    expect(result.meta.find((item: any) => item.property === 'og:url')?.content).toBe(ARTICLE_URL);
    expect(result.links).toEqual([{ rel: 'canonical', href: ARTICLE_URL }]);

    const article = data(result, 'Article');
    expect(article).toMatchObject({
      headline: ARTICLE_TITLE,
      datePublished: '2026-12-18',
      dateModified: '2026-12-18',
      author: { '@type': 'Organization', name: 'AI Pose Gallery', url: site.url },
      publisher: { '@type': 'Organization', name: 'AI Pose Gallery', url: site.url },
      mainEntityOfPage: ARTICLE_URL,
    });

    const faq = data(result, 'FAQPage');
    expect(faq.mainEntity).toHaveLength(4);
    expect(faq.mainEntity.map((item: any) => item.name)).toEqual(GUIDE_FAQ.map((entry) => entry.question));
    for (const [index, item] of faq.mainEntity.entries()) {
      expect(item).toMatchObject({
        '@type': 'Question',
        acceptedAnswer: { '@type': 'Answer', text: GUIDE_FAQ[index]!.answer },
      });
    }
    const jsonLdScripts = result.scripts.filter((item: any) => item.type === 'application/ld+json');
    expect(jsonLdScripts).toHaveLength(3);
  });

  it('renders the approved T2 article as static SSR HTML with semantic sections and an 8-row comparison table', () => {
    const html = renderToStaticMarkup(createElement(GuideT2Route.options.component!));
    const text = html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

    expect(html).toContain(`<h1>${T2_TITLE}</h1>`);
    expect(html).toContain('Last updated: December 18, 2026');
    expect(html).toContain(
      '<p class="guide-lead"><strong>Use a photo pose reference when you need real anatomy, lighting and fabric behaviour; use an AI pose generator when the pose you need does not exist in any photo library, or when you need one specific person redrawn in a new pose. Most artists need both: photo references for what is real, an AI pose generator for what is missing.</strong></p>',
    );
    expect(text).toContain(
      'A photo pose reference is a photograph of a real person you draw from. An AI pose generator takes a pose you choose — a library pose, a pose image you upload, or a description in words — and produces a new image of a figure in that pose.',
    );
    expect(text).toContain(
      'A 3D poser is the third option: you move a mannequin and its camera yourself. The three solve different problems, and the right choice depends on what you are missing.',
    );

    const table = html.split('<table')[1]?.split('</table>')[0] ?? '';
    expect(table).toContain('<thead>');
    const headers = [...table.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((match) => match[1]);
    expect(headers).toEqual(['Criterion', 'Photo pose reference', 'AI pose generator', '3D poser']);
    const body = table.split('<tbody>')[1]?.split('</tbody>')[0] ?? '';
    const rows = [...body.matchAll(/<tr>(.*?)<\/tr>/g)].map((row) =>
      [...row[1]!.matchAll(/<td>(.*?)<\/td>/g)].map((cell) => cell[1]),
    );
    expect(rows).toEqual([
      [
        'What you get',
        'A photograph of a real person',
        'A new AI-generated image in the pose you chose',
        'A 3D model you can pose and rotate',
      ],
      [
        'Pose control',
        'Only poses that exist in the library',
        'Pick a library pose, upload a pose image, or describe the pose in words',
        'Full control of joints and camera',
      ],
      [
        'Anatomy and lighting',
        'Real body, real light, real cloth',
        'Plausible, but hands, joints and faces can be off',
        'Stylised figures, not photographic',
      ],
      [
        'Camera angle',
        'Fixed by the photo',
        'Fixed by the result — you cannot rotate it',
        'You set the camera',
      ],
      [
        'Free option',
        'Most libraries are free to browse',
        '93 free references; guest trial up to 3 requests per session per UTC day',
        'Free tiers at PoseMy.Art, JustSketchMe and Posemaniacs',
      ],
      [
        'Paid option',
        'Usually none',
        'One-time credit packs: $4.99 for 5, $11.99 for 15, $28.99 for 40; no subscription',
        'JustSketchMe Pro $12/month or $99 once; paid PoseMy.Art tiers',
      ],
      [
        'Licence to check',
        'Per site: Creative Commons (AdorkaStock); personal and commercial except NFTs and AI (JookpubStock); site rules',
        'References only; no nudity or sexualised poses; adults only; no real people without permission',
        'Per site and plan',
      ],
      [
        'Best for',
        'Anatomy study, cloth, hands, gesture practice',
        'Poses no photo has; the same person in a new pose; describing a pose in words',
        'Specific camera angles and foreshortening',
      ],
    ]);

    expect(html).toContain(
      '<em>Disclosure: AI Pose Gallery is our own site. It is the AI pose generator used as the example here; its limits are listed below.</em>',
    );

    expect(text).toContain(
      '<strong>Pick a library pose.</strong> Choose one of the 93 references — standing, seated, action, floor, balancing, upper-body and fashion poses, plus male references.',
    );
    expect(text).toContain(
      '<strong>Upload your own pose image.</strong> Use a pose image you have permission to share.',
    );
    expect(text).toContain(
      '<strong>Describe the pose in words.</strong> The instructions field takes up to 2,000 characters and can also carry what should stay or change: outfit, room, camera angle.',
    );
    expect(text).toContain(
      '<strong>You have a photo of your character and need the same person in another pose.</strong>',
    );
    expect(text).toContain(
      '<strong>You need a pose from a specific camera angle or in extreme foreshortening.</strong>',
    );
    expect(text).toContain(
      '<strong>You want to study real anatomy, hands or cloth — or run a timed gesture session.</strong>',
    );
    expect(text).toContain("<strong>Check the source's licence.</strong>");
    expect(text).toContain('<strong>Check what the AI terms allow.</strong>');
    expect(text).toContain('<strong>Get permission for every real person.</strong>');
    expect(text).toContain('<strong>Copyright in AI-generated images varies by country.</strong>');

    const faqHeadings = [...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(faqHeadings).toEqual([
      'Is an AI pose generator free?',
      'Can I use my own photo in an AI pose generator?',
      'What is the difference between an AI pose generator and a 3D poser?',
      'Are AI pose generators better than photo pose references?',
      'Can I sell art made from a pose reference or an AI pose?',
      'What if I cannot find the pose I need?',
    ]);

    for (const path of [
      '/',
      '/pose-generator',
      '/poses',
      '/gesture-drawing',
      '/female-pose-reference',
      '/male-pose-reference',
      '/guides/free-pose-reference-websites/',
      '/pricing',
      '/terms',
      '/acceptable-use',
    ]) {
      expect(html).toContain(`href="${path}"`);
    }
    for (const url of [
      'https://www.adorkastock.com/',
      'https://www.adorkastock.com/about/',
      'https://jookpubstock.com/',
      'https://jookpubstock.com/rules/',
      'https://line-of-action.com/',
      'https://line-of-action.com/membership',
      'https://quickposes.com/en',
      'https://www.sketchdaily.net/',
      'https://arxiv.org/abs/2302.05543',
      'https://posemy.art/',
      'https://posemy.art/pricing',
      'https://www.justsketch.me/',
      'https://www.justsketch.me/pricing',
      'https://www.posemaniacs.com/',
      'https://www.posemaniacs.com/about',
    ]) {
      expect(html).toContain(`<a href="${url}">`);
    }
    // Reference links stay ordinary dofollow links.
    expect(html).not.toMatch(/rel="(?:[^"]*\s)?(?:nofollow|sponsored|ugc)/);
    expect(html).not.toContain('aiposegallery.com');

    const related = html.split('<h2>Related pages</h2>')[1] ?? '';
    expect(related).toContain('href="/guides/free-pose-reference-websites/"');
    expect(related).toContain('href="/female-pose-reference"');
    expect(related).toContain('href="/male-pose-reference"');
  });

  it('emits canonical, Open Graph, Article, FAQPage and BreadcrumbList metadata for the T2 article', () => {
    const result = head(GuideT2Route);
    expect(result.meta.find((item: any) => item.title)?.title).toBe(T2_TITLE);
    expect(result.meta.find((item: any) => item.name === 'description')?.content).toBe(T2_DESCRIPTION);
    expect(result.meta.find((item: any) => item.property === 'og:title')?.content).toBe(T2_TITLE);
    expect(result.meta.find((item: any) => item.property === 'og:description')?.content).toBe(T2_DESCRIPTION);
    expect(result.meta.find((item: any) => item.property === 'og:url')?.content).toBe(T2_URL);
    expect(result.links).toEqual([{ rel: 'canonical', href: T2_URL }]);

    const article = data(result, 'Article');
    expect(article).toMatchObject({
      headline: T2_TITLE,
      description: T2_DESCRIPTION,
      datePublished: '2026-12-18',
      dateModified: '2026-12-18',
      author: { '@type': 'Organization', name: 'AI Pose Gallery', url: site.url },
      publisher: { '@type': 'Organization', name: 'AI Pose Gallery', url: site.url },
      mainEntityOfPage: T2_URL,
    });

    const faq = data(result, 'FAQPage');
    expect(faq.mainEntity).toHaveLength(4);
    expect(faq.mainEntity.map((item: any) => item.name)).toEqual(
      AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_FAQ.map((entry) => entry.question),
    );
    for (const [index, item] of faq.mainEntity.entries()) {
      expect(item).toMatchObject({
        '@type': 'Question',
        acceptedAnswer: {
          '@type': 'Answer',
          text: AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_FAQ[index]!.answer,
        },
      });
    }

    const breadcrumb = data(result, 'BreadcrumbList');
    expect(breadcrumb.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
      { '@type': 'ListItem', position: 2, name: 'Guides', item: `${site.url}/guides/` },
      { '@type': 'ListItem', position: 3, name: T2_TITLE, item: T2_URL },
    ]);
    const jsonLdScripts = result.scripts.filter((item: any) => item.type === 'application/ld+json');
    expect(jsonLdScripts).toHaveLength(3);
  });

  it('renders the guides index with its own metadata, canonical and a link to the article', () => {
    const html = renderToStaticMarkup(createElement(GuidesIndexRoute.options.component!));
    expect(html).toContain('<h1>Guides for Artists</h1>');
    expect(html).toContain(`href="/guides/free-pose-reference-websites/"`);
    expect(html).toContain(ARTICLE_TITLE);
    expect(html).toContain(`href="/guides/ai-pose-generator-vs-photo-pose-reference/"`);
    expect(html).toContain(T2_TITLE);
    expect(html).toContain(T2_DESCRIPTION);
    const list = html.split('<ul class="guides-list">')[1]?.split('</ul>')[0] ?? '';
    expect((list.match(/<li>/g) ?? []).length).toBe(5);

    const result = head(GuidesIndexRoute);
    expect(result.meta.find((item: any) => item.title)?.title).toBe('Guides for Artists | AI Pose Gallery');
    expect(result.links).toEqual([{ rel: 'canonical', href: INDEX_URL }]);
    expect(result.meta.find((item: any) => item.property === 'og:url')?.content).toBe(INDEX_URL);
  });

  it('keeps guide URLs on their trailing slash and other pages on their existing slashless URL', () => {
    expect(trailingSlashRedirect('/guides/')).toBeNull();
    expect(trailingSlashRedirect('/guides/free-pose-reference-websites/')).toBeNull();
    expect(trailingSlashRedirect('/guides')).toEqual({ pathname: '/guides/', status: 308 });
    expect(trailingSlashRedirect('/guides/free-pose-reference-websites')).toEqual({
      pathname: '/guides/free-pose-reference-websites/',
      status: 308,
    });
    expect(trailingSlashRedirect('/guides/ai-pose-generator-vs-photo-pose-reference/')).toBeNull();
    expect(trailingSlashRedirect('/guides/ai-pose-generator-vs-photo-pose-reference')).toEqual({
      pathname: '/guides/ai-pose-generator-vs-photo-pose-reference/',
      status: 308,
    });
    expect(trailingSlashRedirect('/terms/')).toEqual({ pathname: '/terms', status: 307 });
    expect(trailingSlashRedirect('/poses/')).toEqual({ pathname: '/poses', status: 307 });
    expect(trailingSlashRedirect('/terms')).toBeNull();
    expect(trailingSlashRedirect('/')).toBeNull();
  });

  it('lists both guide URLs in the sitemap and leaves them crawlable in robots.txt', async () => {
    const xml = await (SitemapRoute.options.server as any).handlers.GET().text();
    // The index moved to 2026-12-19 when guides T3/T4/T5 shipped; the two 2026-12-18 articles keep their dates.
    expect(xml).toContain(`<url><loc>${INDEX_URL}</loc><lastmod>2026-12-19</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${ARTICLE_URL}</loc><lastmod>2026-12-18</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${T2_URL}</loc><lastmod>2026-12-18</lastmod></url>`);
    const robots = await robotsWithImageSitemap().text();
    expect(robots).toContain('Allow: /');
    expect(robots).not.toMatch(/Disallow: \/guides/);
  });
});
