import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options }),
    Link: ({ to, params, children, ...props }: any) => React.createElement('a', { ...props, href: params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to }, children),
  };
});

import site from '../site.config';
import { GUIDE_FAQ, Route as GuideRoute } from '../src/routes/guides/free-pose-reference-websites';
import { Route as GuidesIndexRoute } from '../src/routes/guides/index';
import { robotsWithImageSitemap } from '../src/routes/robots[.]txt';
import { Route as SitemapRoute } from '../src/routes/sitemap[.]xml';
import { trailingSlashRedirect } from '../src/site/guides';

const ARTICLE_URL = 'https://aiposegallery.com/guides/free-pose-reference-websites/';
const INDEX_URL = 'https://aiposegallery.com/guides/';
const ARTICLE_TITLE = 'Free Pose Reference Websites for Artists (2026): 10 Sources Compared';

const head = (route: any) => route.options.head();
const data = (result: any, type: string) => result.scripts.map((item: any) => JSON.parse(item.children)).find((item: any) => item['@type'] === type);

describe('GEO guides', () => {
  it('renders the approved article as static SSR HTML with semantic sections and a 10-row comparison table', () => {
    const html = renderToStaticMarkup(createElement(GuideRoute.options.component!));

    expect(html).toContain(`<h1>${ARTICLE_TITLE}</h1>`);
    expect(html).toContain('Last updated: December 18, 2026');
    expect(html).toContain('<strong>The best free pose reference websites for artists are AdorkaStock, AI Pose Gallery, Line of Action, SketchDaily, Quickposes, JookpubStock, PoseMy.Art, Posemaniacs and JustSketchMe — plus general stock sites such as Pinterest, Unsplash and Pixabay when nothing else fits.</strong>');

    const table = html.split('<table')[1]?.split('</table>')[0] ?? '';
    expect(table).toContain('<thead>');
    expect(table).toContain('<th scope="col">Site</th>');
    const body = table.split('<tbody>')[1]?.split('</tbody>')[0] ?? '';
    expect((body.match(/<tr>/g) ?? []).length).toBe(10);
    const order = ['AdorkaStock', 'AI Pose Gallery', 'Line of Action', 'SketchDaily', 'Quickposes', 'JookpubStock', 'PoseMy.Art', 'Posemaniacs', 'JustSketchMe', 'Pinterest, Unsplash, Pixabay'];
    const positions = order.map((name) => body.indexOf(`>${name}<`));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));

    expect(html).toContain('<em>Disclosure: AI Pose Gallery is our own site. It is included here because it adds an AI-generated category the other roundups do not cover, and its limits are stated above.</em>');

    const faqHeadings = [...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(faqHeadings).toEqual([
      'Is there a free AI pose generator?',
      'Are AI-generated pose references okay to use for commercial art?',
      'Can I sell art made from a pose reference?',
      'What if I cannot find the exact pose I need?',
      'How do I practise gesture drawing with a timer?',
      'Do I need an account to use these sites?',
    ]);

    for (const path of ['/', '/poses', '/pose-generator', '/gesture-drawing', '/female-pose-reference', '/male-pose-reference', '/pricing', '/terms', '/acceptable-use']) {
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
  });

  it('emits canonical, Open Graph, Article and FAQPage metadata for the article', () => {
    const result = head(GuideRoute);
    expect(result.meta.find((item: any) => item.title)?.title).toBe(ARTICLE_TITLE);
    expect(result.meta.find((item: any) => item.name === 'description')?.content).toBe('Compare 10 free pose reference websites for artists in 2026: photo libraries, timed practice tools, 3D posers and an AI pose generator — by price, licence and use case.');
    expect(result.meta.find((item: any) => item.property === 'og:title')?.content).toBe(ARTICLE_TITLE);
    expect(result.meta.find((item: any) => item.property === 'og:description')?.content).toBe('Compare 10 free pose reference websites for artists in 2026: photo libraries, timed practice tools, 3D posers and an AI pose generator — by price, licence and use case.');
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
      expect(item).toMatchObject({ '@type': 'Question', acceptedAnswer: { '@type': 'Answer', text: GUIDE_FAQ[index]!.answer } });
    }
    const jsonLdScripts = result.scripts.filter((item: any) => item.type === 'application/ld+json');
    expect(jsonLdScripts).toHaveLength(3);
  });

  it('renders the guides index with its own metadata, canonical and a link to the article', () => {
    const html = renderToStaticMarkup(createElement(GuidesIndexRoute.options.component!));
    expect(html).toContain('<h1>Guides for Artists</h1>');
    expect(html).toContain(`href="/guides/free-pose-reference-websites/"`);
    expect(html).toContain(ARTICLE_TITLE);
    const list = html.split('<ul class="guides-list">')[1]?.split('</ul>')[0] ?? '';
    expect((list.match(/<li>/g) ?? []).length).toBe(1);

    const result = head(GuidesIndexRoute);
    expect(result.meta.find((item: any) => item.title)?.title).toBe('Guides for Artists | AI Pose Gallery');
    expect(result.links).toEqual([{ rel: 'canonical', href: INDEX_URL }]);
    expect(result.meta.find((item: any) => item.property === 'og:url')?.content).toBe(INDEX_URL);
  });

  it('keeps guide URLs on their trailing slash and other pages on their existing slashless URL', () => {
    expect(trailingSlashRedirect('/guides/')).toBeNull();
    expect(trailingSlashRedirect('/guides/free-pose-reference-websites/')).toBeNull();
    expect(trailingSlashRedirect('/guides')).toEqual({ pathname: '/guides/', status: 308 });
    expect(trailingSlashRedirect('/guides/free-pose-reference-websites')).toEqual({ pathname: '/guides/free-pose-reference-websites/', status: 308 });
    expect(trailingSlashRedirect('/terms/')).toEqual({ pathname: '/terms', status: 307 });
    expect(trailingSlashRedirect('/poses/')).toEqual({ pathname: '/poses', status: 307 });
    expect(trailingSlashRedirect('/terms')).toBeNull();
    expect(trailingSlashRedirect('/')).toBeNull();
  });

  it('lists both guide URLs in the sitemap and leaves them crawlable in robots.txt', async () => {
    const xml = await (SitemapRoute.options.server as any).handlers.GET().text();
    expect(xml).toContain(`<url><loc>${INDEX_URL}</loc><lastmod>2026-12-18</lastmod></url>`);
    expect(xml).toContain(`<url><loc>${ARTICLE_URL}</loc><lastmod>2026-12-18</lastmod></url>`);
    const robots = await robotsWithImageSitemap().text();
    expect(robots).toContain('Allow: /');
    expect(robots).not.toMatch(/Disallow: \/guides/);
  });
});
