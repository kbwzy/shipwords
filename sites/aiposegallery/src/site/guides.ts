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
    description:
      'Compare 10 free pose reference websites for artists in 2026: photo libraries, timed practice tools, 3D posers and an AI pose generator — by price, licence and use case.',
  },
  {
    path: '/guides/ai-pose-generator-vs-photo-pose-reference/',
    title: 'AI Pose Generator vs. Photo Pose Reference: Which Should Artists Use?',
    description:
      'Compare AI pose generators and photo pose references for artists: what each is best at, cost, licences, limits, and which to use when no photo has the pose you need.',
  },
  {
    path: '/guides/how-to-practice-gesture-drawing-without-a-model/',
    title: 'How to Practice Gesture Drawing Without a Model: A 10-Minute Daily Routine',
    description:
      'A 10-minute daily gesture drawing routine without a model: 6 × 30-second gestures, 2 × 1-minute poses, 1 × 5-minute study — with a segment table, common mistakes and free timed practice tools.',
  },
  {
    path: '/guides/figure-drawing-reference/',
    title: 'Figure Drawing Reference: What It Is, Where to Find It, and How to Use It',
    description:
      'What a figure drawing reference is, the five source types compared (live model, photos, timed tools, 3D posers, AI poses), how to choose by study goal, and a 4-step workflow for extracting structure instead of copying outlines.',
  },
  {
    path: '/guides/how-to-change-pose-in-photo-with-ai/',
    title: 'How to Change a Pose in a Photo with AI (Step-by-Step Guide)',
    description:
      'Change the pose in a photo with an AI pose generator: how photo-to-pose generation works, input methods compared, a 4-step workflow, honest limits, free trial and one-time credit pack pricing, and the rules.',
  },
];

export const FREE_POSE_REFERENCE_WEBSITES_GUIDE = GUIDES[0]!;
export const AI_POSE_GENERATOR_VS_PHOTO_POSE_REFERENCE_GUIDE = GUIDES[1]!;
export const GESTURE_DRAWING_WITHOUT_MODEL_GUIDE = GUIDES[2]!;
export const FIGURE_DRAWING_REFERENCE_GUIDE = GUIDES[3]!;
export const CHANGE_POSE_IN_PHOTO_WITH_AI_GUIDE = GUIDES[4]!;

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
