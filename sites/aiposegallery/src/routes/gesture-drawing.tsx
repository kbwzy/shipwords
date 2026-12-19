import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { GesturePractice } from '~/site/gesture-practice';
import { practiceCategoryFromSlug, practicePoses } from '~/site/gesture-practice-sets';
import { POSE_BY_ID } from '~/site/pose-library';
import site from '../../site.config';
import './gesture-drawing.css';

const GESTURE_POSE_COUNT = practicePoses.length;
const GESTURE_DESCRIPTION = `Free gesture drawing practice and timer with ${GESTURE_POSE_COUNT} clothed figure references, class mode, and random poses. No account needed.`;

export const Route = createFileRoute('/gesture-drawing')({
  validateSearch: (search: { set?: unknown; mode?: unknown; pose?: unknown; view?: unknown; preset?: unknown }): { set?: string; mode?: 'class'; pose?: string; view?: 'side' | 'back'; preset?: 'standing-quick' } => ({
    set: typeof search.set === 'string' ? search.set : undefined,
    mode: search.mode === 'class' ? 'class' : undefined,
    pose: typeof search.pose === 'string' && search.pose.length <= 100 ? search.pose : undefined,
    view: search.view === 'side' || search.view === 'back' ? search.view : undefined,
    preset: search.preset === 'standing-quick' ? 'standing-quick' : undefined,
  }),
  head: () => pageHead(site, {
    title: 'Gesture Drawing Reference & Practice Timer | AI Pose Gallery',
    description: GESTURE_DESCRIPTION,
    path: '/gesture-drawing',
    image: `${site.url}/poses/2x/running.webp`,
    jsonLd: [
      {
        '@type': 'WebApplication',
        name: 'Gesture drawing reference & practice timer',
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Any',
        url: `${site.url}/gesture-drawing`,
        description: GESTURE_DESCRIPTION,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
          { '@type': 'ListItem', position: 2, name: 'Pose references', item: `${site.url}/poses` },
          { '@type': 'ListItem', position: 3, name: 'Gesture drawing reference', item: `${site.url}/gesture-drawing` },
        ],
      },
    ],
  }),
  component: GestureDrawingPage,
});

function GestureDrawingPage() {
  const { set, mode, pose, view, preset } = Route.useSearch();
  const examples = ['walking', 'standing-arms-crossed', 'warrior-two'].map((id) => {
    const entry = POSE_BY_ID.get(id);
    if (!entry) throw new Error(`Missing practice example: ${id}`);
    return entry;
  });
  return <div className="gesture-page">
    <header className="gesture-page__intro"><p className="gesture-page__eyebrow">A DRAWING EXERCISE</p><h1>Gesture drawing practice with timed poses</h1><p>Draw the action, not every detail. Pick a category or individual poses from {GESTURE_POSE_COUNT} AI-generated, clothed figure references, choose the same time per pose or a class-mode sequence that moves from short gestures to longer studies, browse random poses without a timer, or practise with your own images. Practice is free and needs no account.</p><a href="#practice" className="button button-dark">Set up your practice</a></header>
    <section className="gesture-page__examples" aria-labelledby="practice-examples-heading">
      <h2 id="practice-examples-heading">Try a reference pose</h2>
      <p>Choose an AI-generated example to practise it on its own, or set up a mixed session below.</p>
      <div className="gesture-page__example-grid">
        {examples.map((example) => <Link key={example.id} className="gesture-page__example" to="/gesture-drawing" search={{ set: 'selected', pose: example.id }} hash="practice">
          <img src={`/poses/thumb/${example.id}.webp`} width="480" height="640" alt={example.alt} loading="lazy" decoding="async" />
          <span>{example.name}</span>
        </Link>)}
      </div>
    </section>
    <div id="practice">{preset === 'standing-quick' ? <GesturePractice key="standing-quick" standingQuickSet /> : <GesturePractice key={`${set ?? 'all'}:${mode ?? 'uniform'}:${set === 'selected' ? `${pose ?? ''}:${view ?? ''}` : ''}`} initialCategory={practiceCategoryFromSlug(set ?? null)} initialMode={mode === 'class' ? 'class' : 'uniform'} initialPoseId={set === 'selected' ? pose : undefined} initialView={set === 'selected' ? view : undefined} />}</div>
    <section className="gesture-page__guide"><h2>How to use the timer</h2><ol><li><strong>Choose a set.</strong> Pick a category, select individual library poses, or choose your own JPEG, PNG or WebP images, then set the time per pose and set size. Your images stay in your browser for this session. If a set has fewer poses than requested, the session uses the available poses. The Upper body set includes original close-up images and cropped details of full-body images; switch to the full image when available.</li><li><strong>Start with the movement.</strong> Look for the line of action and the direction of the shoulders and hips. Use the first few marks to capture weight and balance. Mirror the image to see the pose from the opposite direction, or use full screen when your browser supports it.</li><li><strong>Let the next pose appear.</strong> The clock starts after the image loads. Pause or skip whenever you need to; leaving the tab pauses the clock. Go back to the previous pose to study it again; its timer restarts.</li></ol>
      <h2>Random pose generator without a timer</h2><p>Pick a category, select individual references, or choose your own images; then select “Show a random pose” and use Next pose whenever you are ready. Each image appears once before the set ends. Built-in references are existing AI-generated images, not newly generated poses or adjustable 3D models. If you need a pose that is not in the library, the <Link to="/pose-generator">pose reference generator</Link> creates a new one from a photo or a written description.</p>
      <h2>A one-minute exercise for beginners</h2><p>Start with a loose line that follows the figure's overall movement. Add simple shapes for the head, ribcage and pelvis, then mark the direction of the arms and legs. Use the time left to check the weight and spaces between limbs. You do not need a finished drawing; try another pose and compare what you noticed.</p><p>For more on these foundations, see Line of Action's guides to the <a href="https://line-of-action.com/article/gesture-basics-1-line-of-action/">line of action</a> and <a href="https://line-of-action.com/article/gesture-basics-2-torso-and-hips/">head, ribcage and pelvis</a>.</p>
      <h2>Choose a practice length</h2><p>Try 20, 30 or 40 seconds to capture the broad action, one or two minutes to add the main masses and balance, or five minutes to study the silhouette and clothing. You can also enter a custom time from 10 to 1,800 seconds per pose. An optional sound can mark the end of each timed pose; it is off by default and depends on your browser and device settings.</p>
      <h2>About the references</h2><p>Our built-in references are AI-generated images of clothed figures, not photographs of live models or an anatomy atlas. Hands, joints, proportions and balance can contain errors. Use them for gesture and composition, and compare with real-life or anatomical references when studying anatomy.</p>
      <p>Explore the <Link to="/poses">full pose library</Link> for individual studies and drawing notes, or use the <Link to="/pose-generator">AI pose generator</Link> to create a different pose from a photo.</p>
    </section>
  </div>;
}
