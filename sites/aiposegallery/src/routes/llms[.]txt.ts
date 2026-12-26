import { llmsTxt } from '@shipwords/core/seo';
import { createFileRoute } from '@tanstack/react-router';
import { ACTION_ORIGINALS } from '~/site/action-originals';
import { GUIDES } from '~/site/guides';
import { MALE_POSE_REFERENCES, maleLibraryPoses } from '~/site/male-pose-references';
import { POSE_CATEGORIES, POSES, posesInCategory } from '~/site/pose-library';
import { UPPER_BODY_ORIGINALS } from '~/site/upper-body-originals';
import site from '../../site.config';

const TOTAL_REFERENCE_COUNT =
  POSES.length + MALE_POSE_REFERENCES.length + UPPER_BODY_ORIGINALS.length + ACTION_ORIGINALS.length;

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: () =>
        llmsTxt(
          site,
          'A free gallery of AI-generated figure and yoga pose references for artists and image creators.',
          [
            {
              title: 'AI Pose Gallery',
              path: '/',
              description: 'Browse, search and download pose reference illustrations.',
            },
            {
              title: 'AI pose generator',
              path: '/pose-generator',
              description:
                'Turn a photo into a new pose, or generate a new figure from a pose reference. Limited guest trial may be available; signed-in generation uses one-time credit packs.',
            },
            {
              title: 'Pose reference library',
              path: '/poses',
              description: `${POSES.length} detailed studies, ${maleLibraryPoses.length} additional male references, ${UPPER_BODY_ORIGINALS.length} original upper-body studies and ${ACTION_ORIGINALS.length} additional action studies: ${TOTAL_REFERENCE_COUNT} free references for drawing, with no sign-up required to browse or download. Grouped into seven categories.`,
            },
            {
              title: 'Female pose references for drawing',
              path: '/female-pose-reference',
              description:
                'A collection of AI-generated clothed adult-woman pose references grouped into seven drawing categories.',
            },
            {
              title: 'Male pose references for drawing',
              path: '/male-pose-reference',
              description: `${MALE_POSE_REFERENCES.length} AI-generated clothed male pose studies for drawing, with individual and ZIP downloads.`,
            },
            {
              title: 'Gesture drawing practice',
              path: '/gesture-drawing',
              description:
                'Practise with timed or untimed AI-generated pose references, or use your own images in the browser.',
            },
            {
              title: 'Pricing',
              path: '/pricing',
              description: 'One-time credit packs for AI pose generation.',
            },
            {
              title: 'Guides',
              path: '/guides/',
              description: 'Practical drawing and AI pose generation guides for artists.',
            },
            ...GUIDES.map((guide) => ({
              title: guide.title,
              path: guide.path,
              description: guide.description,
            })),
            ...POSE_CATEGORIES.map((entry) => ({
              title: entry.title,
              path: `/poses/category/${entry.slug}`,
              description: `${posesInCategory(entry.slug).length + maleLibraryPoses.filter((pose) => pose.movementCategory === entry.category).length + (entry.slug === 'upper-body' ? UPPER_BODY_ORIGINALS.length : 0) + (entry.slug === 'action' ? ACTION_ORIGINALS.length : 0)} studies. ${entry.shortDescription}`,
            })),
            ...POSES.map((pose) => ({
              title: pose.title,
              path: `/poses/${pose.slug}`,
              description: pose.summary,
            })),
            {
              title: 'Acceptable use policy',
              path: '/acceptable-use',
              description:
                'Content and conduct rules, including sexual content, violence, hate, CSAM, deepfakes and infringement.',
            },
            {
              title: 'Privacy policy',
              path: '/privacy',
              description: 'How the site handles technical, account and payment data.',
            },
            {
              title: 'Partners',
              path: '/partners',
              description:
                'Directories and launchpads that list AI Pose Gallery, with the badge links those free listings require.',
            },
          ],
        ),
    },
  },
});
