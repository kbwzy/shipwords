/** Published guides, in the order shown on /guides/. Add an entry here and a route under src/routes/guides/ when a guide ships. */
export interface GuideEntry {
  /** Canonical path, with the trailing slash the page's canonical URL uses. */
  path: string;
  title: string;
  description: string;
}

export const GUIDES: readonly GuideEntry[] = [
  {
    path: '/guides/free-pose-reference-websites/',
    title: 'Free Pose Reference Websites for Artists (2026): 10 Sources Compared',
    description: 'Compare 10 free pose reference websites for artists in 2026: photo libraries, timed practice tools, 3D posers and an AI pose generator — by price, licence and use case.',
  },
  {
    path: '/guides/ai-pose-generator-vs-photo-pose-reference/',
    title: 'AI Pose Generator vs. Photo Pose Reference: Which Should Artists Use?',
    description: 'Compare AI pose generators and photo pose references for artists: what each is best at, cost, licences, limits, and which to use when no photo has the pose you need.',
  },
];

export const FREE_POSE_REFERENCE_WEBSITES_GUIDE = GUIDES[0]!;
export const AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_GUIDE = GUIDES[1]!;

/** Every published guide path plus the index; each is served with its trailing slash. */
export const GUIDE_PATHS: ReadonlySet<string> = new Set(['/guides/', ...GUIDES.map((guide) => guide.path)]);

/**
 * Keep trailing slashes only on guide URLs: /guides/.../ stays as written, a bare guide URL gains the slash,
 * and every other page keeps the site's existing slashless URL (a trailing slash redirects, as the router did).
 */
export function trailingSlashRedirect(pathname: string): { pathname: string; status: 307 | 308 } | null {
  if (GUIDE_PATHS.has(pathname)) return null;
  const withoutTrailing = pathname.length > 1 ? pathname.replace(/\/+$/, '') || '/' : pathname;
  const withTrailing = withoutTrailing === '/' ? '/' : `${withoutTrailing}/`;
  if (GUIDE_PATHS.has(withTrailing)) return { pathname: withTrailing, status: 308 };
  if (withoutTrailing !== pathname) return { pathname: withoutTrailing, status: 307 };
  return null;
}
