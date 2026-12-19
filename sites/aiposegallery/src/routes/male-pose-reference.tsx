import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import site from '../../site.config';
import { MALE_POSE_REFERENCES, maleLibraryPoses, malePoseImage } from '~/site/male-pose-references';
import { PoseGeneratorTeaser } from '~/site/pose-generator-teaser';
import { trackPoseEvent, trackPoseGeneratorPlacement } from '~/lib/pose-analytics';
import './male-pose-reference.css';

const MALE_PAGE_TITLE = 'Male Pose References for Drawing';
const MALE_PAGE_DESCRIPTION = `Browse ${MALE_POSE_REFERENCES.length} free male pose reference images for drawing: standing, seated, action and floor poses. Download WebP or ZIP, or practise with a timer.`;

const MALE_FAQ = [
  {
    question: 'What is a male pose reference for drawing?',
    answer:
      'A male pose reference is a full-body study used to observe proportion, shoulder-to-hip width, balance and line of action during male pose drawing. Starting from the weight-bearing foot or seat keeps the figure grounded before you draw clothing or muscles.',
  },
  {
    question: 'How do I use a man standing reference for figure studies?',
    answer:
      'Place the supporting foot first, drop a plumb line from the pit of the neck, and compare the tilt of the shoulders against the hips. Even a small shift of weight onto one leg makes a man standing reference read naturally instead of stiff.',
  },
  {
    question: 'Can I download these male drawing poses for offline practice?',
    answer:
      `Yes. Each of the ${MALE_POSE_REFERENCES.length} male drawing poses can be saved individually as a WebP image, or you can download the full ZIP archive at once with no sign-up. You can also launch the built-in timer directly from any card.`,
  },
  {
    question: 'Are these male figure references photographs or anatomy plates?',
    answer:
      'No. They are AI-generated studies of clothed adult men meant for gesture, silhouette and character work. Hands, joints and small details can drift, so pair them with observed life drawing or real-life photographs when anatomical precision matters.',
  },
] as const;

export const Route = createFileRoute('/male-pose-reference')({
  head: () => pageHead(site, {
    title: `Male Pose Reference: ${MALE_POSE_REFERENCES.length} Free Drawing Poses | AI Pose Gallery`,
    description: MALE_PAGE_DESCRIPTION,
    path: '/male-pose-reference',
    image: `${site.url}${malePoseImage('hands-on-hips')}`,
    jsonLd: [
      {
        '@type': 'CollectionPage',
        name: MALE_PAGE_TITLE,
        url: `${site.url}/male-pose-reference`,
        description: MALE_PAGE_DESCRIPTION,
        isPartOf: { '@type': 'CollectionPage', name: 'Pose reference library', url: `${site.url}/poses` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: MALE_POSE_REFERENCES.length,
          itemListElement: MALE_POSE_REFERENCES.map((pose, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: pose.name,
            url: `${site.url}/male-pose-reference#${pose.id}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
          { '@type': 'ListItem', position: 2, name: 'Pose references', item: `${site.url}/poses` },
          { '@type': 'ListItem', position: 3, name: MALE_PAGE_TITLE, item: `${site.url}/male-pose-reference` },
        ],
      },
    ],
  }),
  component: MalePoseReferencePage,
});

const STUDY_CUES: Record<(typeof MALE_POSE_REFERENCES)[number]['id'], string> = {
  'arms-crossed': 'Block the forearms as overlapping forms, then place the elbows and shoulder line before drawing clothing folds.',
  'profile-standing': 'Trace the side silhouette from head to feet and mark the balance line before adding interior detail.',
  'front-standing': 'Use a light center line, then compare shoulder and hip angles instead of assuming they are level.',
  'seated-hands-on-knees': 'Start with the chair seat and knees, then connect the forearms and hands to the torso.',
  'walking-jacket': 'Simplify the step into a line of action and check the arm and leg rhythm before adding the jacket.',
  'one-knee': 'Mark the floor contact points first, then place the pelvis and torso over the supporting knee and foot.',
  'hands-on-hips': 'Use the open shapes between elbows and torso to check arm placement and the body tilt.',
  'seated-chair': 'Use the chair as a scale and angle guide; block the pelvis, torso, and head as a stacked gesture.',
  'walking-side': 'Follow the direction of travel through the head, torso, and feet before drawing smaller clothing details.',
  'floor-sitting': 'Locate the supporting hand and floor contact first, then trace the body lean through the hips and legs.',
  'side-lunge': 'Follow the bent-knee and extended-leg line, then check how the arms counterbalance the shift in weight.',
  'floor-sitting-support': 'Mark the supporting hand and both bent legs on the floor before blocking the turn through the torso.',
  'standing-look-back': 'Set the shoulder and hip directions first, then turn the head to study the change in angle.',
  'running-stride': 'Follow the forward lean and compare the angles of the bent arms with the long stride.',
  'seated-leaning-forward': 'Block the stool and feet first, then compare the tilt of the torso with the angles of the forearms.',
  'deep-squat': 'Mark both feet and knees, then use the spaces around the arms to check the low silhouette.',
  'reaching-overhead': 'Trace the curve from the raised hand through the shoulder and torso, then compare it with the grounded feet.',
  'kneeling-hand-support': 'Mark the supporting hand, knee and forward foot, then compare the angles of the torso and raised leg.',
  'sprint-start': 'Trace the diagonal from the rear foot through the torso, then compare the bent arms and front knee.',
  'airborne-leap': 'Sketch the arc through the torso and bent legs, then use the extended arms to check the silhouette.',
};

const POSE_GROUPS: { id: string; label: string; heading: string; poseIds: readonly string[]; poses: (typeof MALE_POSE_REFERENCES)[number][] }[] = [
  { id: 'standing', label: 'Standing', heading: 'Male standing pose references', poseIds: ['arms-crossed', 'profile-standing', 'front-standing', 'hands-on-hips', 'standing-look-back', 'reaching-overhead'] },
  { id: 'sitting', label: 'Sitting', heading: 'Male sitting pose references', poseIds: ['seated-hands-on-knees', 'seated-chair', 'seated-leaning-forward'] },
  { id: 'action', label: 'Walking, running and leap', heading: 'Male walking, running, lunge and leap pose references', poseIds: ['walking-jacket', 'walking-side', 'running-stride', 'side-lunge', 'sprint-start', 'airborne-leap'] },
  { id: 'floor', label: 'Kneeling, squat and floor', heading: 'Male kneeling, squat and floor pose references', poseIds: ['one-knee', 'deep-squat', 'floor-sitting', 'floor-sitting-support', 'kneeling-hand-support'] },
].map((group) => ({
  ...group,
  poses: MALE_POSE_REFERENCES.filter((pose) => group.poseIds.includes(pose.id)),
}));
const MALE_IMAGE_BY_ID = new Map(maleLibraryPoses.map((pose) => [pose.id.slice(5), pose]));

function MalePoseReferencePage() {
  const [activeGroup, setActiveGroup] = useState<string>('all');
  const visibleGroups = activeGroup === 'all' ? POSE_GROUPS : POSE_GROUPS.filter((group) => group.id === activeGroup);
  return <article className="male-reference">
    <nav className="lib-breadcrumb" aria-label="Breadcrumb"><ol><li><Link to="/">Home</Link></li><li><Link to="/poses">Pose references</Link></li><li aria-current="page">Male pose references</li></ol></nav>
    <header className="male-reference__intro">
      <p className="gesture-page__eyebrow">FIGURE DRAWING REFERENCES</p>
      <h1>Male pose references for drawing</h1>
      <p>Browse {MALE_POSE_REFERENCES.length} free male pose reference images for drawing: standing, seated, walking, running, leaping, squatting, lunging and floor poses. Download each WebP or get all {MALE_POSE_REFERENCES.length} images in one ZIP. No account needed.</p>
      <p>Each male pose reference drawing is an individual AI-generated image, not a photograph or a different view of the same model. AI can make mistakes in hands, joints and balance; compare with real-life and anatomical references for close study.</p>
      <p>Artists looking for a male figure reference for drawing can use these full-body studies to practise gesture, silhouette and balance. They also work as a man body reference for character work, but they are not anatomical plates or medical references.</p>
      <div className="male-reference__actions">
        <a className="button button-dark" href="/gesture-drawing?set=male&mode=class#practice">Start a 10-pose class-mode practice</a>
        <a className="button button-outline" href="/male-pose-references.zip" download onClick={() => trackPoseEvent('male_pose_pack_download_started')}>Download all {MALE_POSE_REFERENCES.length} male pose references (ZIP)</a>
      </div>
      <p className="male-reference__generator-entry">
        <Link to="/pose-generator" search={{ pose: 'male-arms-crossed' }} hash="create" onClick={() => trackPoseGeneratorPlacement('from_male_ref')}>
          Use any pose on your own photo — 3 free tries, no sign-up →
        </Link>
      </p>
    </header>
    <PoseGeneratorTeaser cta="Try the generator with a male pose" />
    <div className="male-reference__categories" role="group" aria-label="Filter male pose references by category">
      <span className="male-reference__categories-label">Filter by pose</span>
      <button type="button" className={`male-reference__category-link${activeGroup === 'all' ? ' male-reference__category-link--active' : ''}`} aria-pressed={activeGroup === 'all'} onClick={() => setActiveGroup('all')}>All poses<span>{MALE_POSE_REFERENCES.length}</span></button>
      {POSE_GROUPS.map((group) => <button type="button" className={`male-reference__category-link${activeGroup === group.id ? ' male-reference__category-link--active' : ''}`} aria-pressed={activeGroup === group.id} onClick={() => setActiveGroup(group.id)} key={group.id}>{group.label}<span>{group.poses.length}</span></button>)}
    </div>
    {visibleGroups.map((group) => <section className="male-reference__category" aria-labelledby={`male-${group.id}`} id={`male-${group.id}-references`} key={group.id}>
      <div className="male-reference__category-heading"><h2 id={`male-${group.id}`}>{group.heading}</h2><span>{group.poses.length} references</span></div>
      <div className="male-reference__grid">
        {group.poses.map((pose) => <figure className="male-reference__card" id={pose.id} key={pose.id}>
          <div className="male-reference__image"><img src={malePoseImage(pose.id)} srcSet={`${MALE_IMAGE_BY_ID.get(pose.id)!.thumbnailSource} 480w, ${malePoseImage(pose.id)} ${MALE_IMAGE_BY_ID.get(pose.id)!.sourceWidth}w`} sizes="(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 300px" width={MALE_IMAGE_BY_ID.get(pose.id)!.sourceWidth} height={MALE_IMAGE_BY_ID.get(pose.id)!.sourceHeight} alt={pose.alt} loading="lazy" decoding="async" /></div>
          <figcaption><h3>{pose.name}</h3><p><strong>Drawing cue:</strong> {STUDY_CUES[pose.id]}</p><a href={malePoseImage(pose.id)} download={`${pose.id}.webp`}>Download image</a><Link to="/gesture-drawing" search={{ set: 'selected', pose: `male-${pose.id}` }} hash="practice">Practise this pose with a timer</Link><Link to="/pose-generator" search={{ pose: `male-${pose.id}` }} hash="create" aria-label={`Use ${pose.name} in the AI pose generator`} onClick={() => trackPoseGeneratorPlacement('from_male_ref')}>Use this pose in the generator</Link></figcaption>
        </figure>)}
      </div>
    </section>)}
    <section className="male-reference__guide"><h2>How to use male pose references for figure drawing</h2><ol>
      <li><strong>Capture the gesture in 20–40 seconds.</strong> Trace the line of action and head direction, then mark the foot, knee, or seat that carries the figure's weight.</li>
      <li><strong>Block the figure in one or two minutes.</strong> Add simple shapes for the head, rib cage, and pelvis; compare the shoulder and hip angles before drawing the limbs.</li>
      <li><strong>Study the silhouette for up to five minutes.</strong> Check the spaces between the limbs and where they overlap before adding clothing and hands. For anatomy study, compare these AI references with real-life or anatomical sources.</li>
    </ol><p>Use the <a href="/gesture-drawing?set=male#practice">male pose timed practice set</a> to work through the references. You can also explore the <Link to="/poses">pose library</Link> or choose a reference in the <Link to="/pose-generator">AI pose generator</Link>.</p></section>
    <section className="lib-faq" aria-labelledby="male-faq-heading">
      <h2 id="male-faq-heading">Male pose reference FAQ</h2>
      {MALE_FAQ.map((item) => <details key={item.question}>
        <summary>{item.question}</summary>
        <p>{item.answer}</p>
      </details>)}
    </section>
    <section className="lib-category-cta">
      <div>
        <h2>Need a male pose made for your own image?</h2>
        <p>Choose one of these references in the AI pose generator, with or without a photo you have permission to use. 3 free tries, no sign-up.</p>
      </div>
      <Link className="button button-dark" to="/pose-generator" onClick={() => trackPoseGeneratorPlacement('from_male_ref')}>
        Open the AI pose generator
      </Link>
    </section>
  </article>;
}
