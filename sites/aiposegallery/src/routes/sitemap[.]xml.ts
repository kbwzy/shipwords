import { absoluteUrl, sitemapXml } from '@shipwords/core/seo';
import { createFileRoute } from '@tanstack/react-router';
import { ACTION_ORIGINALS } from '~/site/action-originals';
import { MALE_POSE_REFERENCES, malePoseImage } from '~/site/male-pose-references';
import {
  POSE_CATEGORIES,
  POSE_LIBRARY_LAST_MODIFIED,
  POSE_VIEWS,
  POSES,
  poseViewAlt,
  poseViewImage,
} from '~/site/pose-library';
import { UPPER_BODY_ORIGINALS } from '~/site/upper-body-originals';
import site from '../../site.config';

// Register new indexable pages here.
export const PAGES = [
  '/',
  '/privacy',
  '/terms',
  '/acceptable-use',
  '/refunds',
  '/dmca',
  '/pricing',
  '/partners',
  '/pose-generator',
  '/gesture-drawing',
  '/female-pose-reference',
  '/male-pose-reference',
  '/guides/',
  '/guides/free-pose-reference-websites/',
  '/guides/ai-pose-generator-vs-photo-pose-reference/',
  '/guides/how-to-practice-gesture-drawing-without-a-model/',
  '/guides/figure-drawing-reference/',
  '/guides/how-to-change-pose-in-photo-with-ai/',
  '/poses',
  ...POSE_CATEGORIES.map((entry) => `/poses/category/${entry.slug}`),
  ...POSES.map((pose) => `/poses/${pose.slug}`),
];

// Override the library baseline only for pages with later substantive content edits. Legal and policy pages have no
// recorded per-page date, so they ship without one rather than a fake deploy timestamp.
const PAGE_CONTENT_LASTMOD: Readonly<Record<string, string>> = {
  '/': '2026-11-16',
  '/pose-generator': '2026-11-16',
  '/poses': '2026-11-16',
  '/female-pose-reference': '2026-11-16',
  '/male-pose-reference': '2026-11-16',
  '/gesture-drawing': '2026-11-16',
  '/guides/': '2026-12-19',
  '/guides/free-pose-reference-websites/': '2026-12-18',
  '/guides/ai-pose-generator-vs-photo-pose-reference/': '2026-12-18',
  '/guides/how-to-practice-gesture-drawing-without-a-model/': '2026-12-19',
  '/guides/figure-drawing-reference/': '2026-12-19',
  '/guides/how-to-change-pose-in-photo-with-ai/': '2026-12-19',
  '/poses/category/standing': '2026-11-16',
  '/poses/category/seated': '2026-11-15',
  '/poses/category/action': '2026-11-16',
  '/poses/category/floor': '2026-11-16',
  '/poses/category/upper-body': '2026-11-16',
  '/poses/category/fashion': '2026-11-14',
  '/poses/look-over-shoulder': '2026-11-16',
  '/poses/neutral-stance': '2026-11-15',
  '/poses/mountain-pose': '2026-11-16',
  '/poses/triangle-pose': '2026-11-16',
  '/poses/standing-arms-crossed': '2026-11-16',
  '/poses/warrior-two': '2026-11-16',
  '/poses/leaning': '2026-11-15',
  '/poses/standing-t-pose': '2026-11-16',
  '/poses/fashion-hand-on-hip': '2026-11-16',
  '/poses/fashion-hands-in-pockets': '2026-11-16',
  '/poses/fashion-folded-arms': '2026-11-16',
  '/poses/walking': '2026-11-15',
  '/poses/running': '2026-11-16',
  '/poses/running-stride': '2026-11-16',
  '/poses/overhead-stretch': '2026-11-14',
  '/poses/upper-1': '2026-11-14',
  '/poses/chin-on-hand': '2026-11-16',
  '/poses/upper-2': '2026-11-14',
  '/poses/upper-over-shoulder': '2026-11-14',
  '/poses/upper-3': '2026-11-14',
  '/poses/upper-arm-over-head': '2026-11-14',
  '/poses/upper-4': '2026-11-14',
  '/poses/profile-portrait': '2026-11-14',
  '/poses/upper-5': '2026-11-14',
  '/poses/hand-on-cheek': '2026-11-14',
  '/poses/upper-6': '2026-11-14',
  '/poses/upper-folded-arms': '2026-11-14',
  '/poses/upper-7': '2026-11-14',
  '/poses/upper-gaze-aside': '2026-11-14',
  '/poses/upper-8': '2026-11-14',
  '/poses/clasped-hands-portrait': '2026-11-14',
  '/poses/upper-9': '2026-11-14',
  '/poses/forward-leaning-portrait': '2026-11-14',
  '/poses/expressive-5': '2026-11-14',
  '/poses/fashion-dress-hand-on-hip': '2026-11-14',
  '/poses/expressive-6': '2026-11-14',
  '/poses/fashion-turning-dress': '2026-11-14',
};
// The individual-pose and category practice links were added on this date; later explicit edits take precedence.
const PRACTICE_LINKS_LASTMOD = '2026-11-15';
const pagesWithPracticeLinks = new Set([
  ...POSE_CATEGORIES.map((entry) => `/poses/category/${entry.slug}`),
  ...POSES.map((pose) => `/poses/${pose.slug}`),
]);
const SITEMAP_ENTRIES = PAGES.map((path) => {
  if (
    !(
      path === '/' ||
      path.startsWith('/poses') ||
      path === '/female-pose-reference' ||
      path === '/male-pose-reference' ||
      path === '/gesture-drawing' ||
      path === '/pose-generator' ||
      path.startsWith('/guides/')
    )
  )
    return { path };
  const baseline = pagesWithPracticeLinks.has(path) ? PRACTICE_LINKS_LASTMOD : POSE_LIBRARY_LAST_MODIFIED;
  const specific = PAGE_CONTENT_LASTMOD[path];
  return { path, lastmod: specific && specific > baseline ? specific : baseline };
});

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Pose pages as an image sitemap. Every pose page lists all three of its camera angles, so each photograph is discoverable
 * on its own with its own title and caption. Built here rather than in packages/core, which has no image support.
 */
export function imageSitemapXml(): Response {
  const urls = POSES.map((pose) => {
    const images = POSE_VIEWS.map((view) => {
      const title = view === 'hero' ? pose.title : poseViewAlt(pose, view);
      return [
        '    <image:image>',
        `      <image:loc>${escapeXml(absoluteUrl(site, poseViewImage(pose.id, view)))}</image:loc>`,
        `      <image:title>${escapeXml(title)}</image:title>`,
        `      <image:caption>${escapeXml(poseViewAlt(pose, view))}</image:caption>`,
        '    </image:image>',
      ].join('\n');
    });
    return [
      '  <url>',
      `    <loc>${escapeXml(absoluteUrl(site, `/poses/${pose.slug}`))}</loc>`,
      ...images,
      '  </url>',
    ].join('\n');
  });
  const maleImages = MALE_POSE_REFERENCES.map((pose) =>
    [
      '    <image:image>',
      `      <image:loc>${escapeXml(absoluteUrl(site, malePoseImage(pose.id)))}</image:loc>`,
      `      <image:title>${escapeXml(pose.name)}</image:title>`,
      `      <image:caption>${escapeXml(pose.alt)}</image:caption>`,
      '    </image:image>',
    ].join('\n'),
  );
  const upperImages = UPPER_BODY_ORIGINALS.map((pose) =>
    [
      '    <image:image>',
      `      <image:loc>${escapeXml(absoluteUrl(site, pose.source))}</image:loc>`,
      `      <image:title>${escapeXml(pose.name)}</image:title>`,
      `      <image:caption>${escapeXml(pose.alt)}</image:caption>`,
      '    </image:image>',
    ].join('\n'),
  );
  const actionImages = ACTION_ORIGINALS.map((pose) =>
    [
      '    <image:image>',
      `      <image:loc>${escapeXml(absoluteUrl(site, pose.source))}</image:loc>`,
      `      <image:title>${escapeXml(pose.name)}</image:title>`,
      `      <image:caption>${escapeXml(pose.alt)}</image:caption>`,
      '    </image:image>',
    ].join('\n'),
  );
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls,
    '  <url>',
    `    <loc>${escapeXml(absoluteUrl(site, '/male-pose-reference'))}</loc>`,
    ...maleImages,
    '  </url>',
    '  <url>',
    `    <loc>${escapeXml(absoluteUrl(site, '/poses/category/upper-body'))}</loc>`,
    ...upperImages,
    '  </url>',
    '  <url>',
    `    <loc>${escapeXml(absoluteUrl(site, '/poses/category/action'))}</loc>`,
    ...actionImages,
    '  </url>',
    '</urlset>',
  ].join('\n');
  return new Response(body, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () => sitemapXml(site, SITEMAP_ENTRIES),
    },
  },
});
