import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { FEMALE_POSE_GROUPS, FEMALE_POSE_REFERENCES } from '~/site/female-pose-references';
import { FEMALE_ACTION_ORIGINALS } from '~/site/action-originals';
import { ROUTE_FEMALE_POSES } from '~/site/pose-route-metadata';
import { PoseFigure, POSE_TWO_COLUMN_SIZES } from '~/site/pose-figure';
import { PoseGeneratorTeaser } from '~/site/pose-generator-teaser';
import { trackPoseEvent, trackPoseGeneratorPlacement } from '~/lib/pose-analytics';
import site from '../../site.config';
import './female-pose-reference.css';

const pageTitle = 'Female Pose References for Drawing';
const pageDescription = `Browse ${ROUTE_FEMALE_POSES.length} free female pose references for drawing, from standing and seated figures to action poses. Download the main images without signing up.`;

/** Six-across strip on desktop, three-across below 700px. */
const PREVIEW_TILE_SIZES = '(max-width: 700px) 33vw, (max-width: 1100px) 16vw, 210px';
const PREVIEW_TILE_COUNT = 6;

export const Route = createFileRoute('/female-pose-reference')({
  head: () =>
    pageHead(site, {
      title: `Female Pose Reference — ${ROUTE_FEMALE_POSES.length} Drawing Poses | AI Pose Gallery`,
      description: pageDescription,
      path: '/female-pose-reference',
      image: `${site.url}${ROUTE_FEMALE_POSES[0]!.source}`,
      jsonLd: [
        {
          '@type': 'CollectionPage',
          name: pageTitle,
          url: `${site.url}/female-pose-reference`,
          description: pageDescription,
          isPartOf: { '@type': 'CollectionPage', name: 'Pose reference library', url: `${site.url}/poses` },
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: ROUTE_FEMALE_POSES.length,
            itemListElement: ROUTE_FEMALE_POSES.map((pose, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: pose.title,
              url: `${site.url}/poses/${pose.slug}`,
            })),
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
            { '@type': 'ListItem', position: 2, name: 'Pose references', item: `${site.url}/poses` },
            { '@type': 'ListItem', position: 3, name: pageTitle, item: `${site.url}/female-pose-reference` },
          ],
        },
      ],
    }),
  component: FemalePoseReferencePage,
});

const DRAWING_NOTES: Readonly<Record<string, string>> = {
  Standing: 'Compare the supporting leg, hip tilt and shoulder line before adding clothing folds.',
  Seated: 'Mark the seat and floor contacts first, then place the pelvis and the angle of the thighs.',
  Action: 'Follow the line of action through the torso and check how the arms and legs balance the step.',
  'Floor poses':
    'Start with the points touching the ground, then trace the weight through the pelvis and shoulders.',
  Balancing: 'Find the support point and center of gravity before refining the raised limbs.',
  Fashion: 'Read the outer silhouette and the overlaps between fabric, arms and legs before adding detail.',
  'Upper body':
    'Compare the shoulder slope, torso turn and hand placement while keeping the full figure in view.',
};

function FemalePoseReferencePage() {
  const [zipDownloading, setZipDownloading] = useState(false);
  const zipResetTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (zipResetTimer.current !== null) window.clearTimeout(zipResetTimer.current);
  }, []);

  function handleZipDownload() {
    trackPoseEvent('female_pose_pack_download_started');
    setZipDownloading(true);
    if (typeof window !== 'undefined') {
      if (zipResetTimer.current !== null) window.clearTimeout(zipResetTimer.current);
      zipResetTimer.current = window.setTimeout(() => {
        zipResetTimer.current = null;
        setZipDownloading(false);
      }, 3000);
    }
  }

  return (
    <article className="female-reference">
      <nav className="lib-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>
          <li>
            <Link to="/poses">Pose references</Link>
          </li>
          <li aria-current="page">Female pose references</li>
        </ol>
      </nav>

      <header className="female-reference__intro">
        <p className="female-reference__eyebrow">FIGURE DRAWING REFERENCES</p>
        <h1>Female pose references for drawing</h1>
        <p className="female-reference__disclosure">AI-generated studies of clothed adult women, not photographs.</p>
        <ul className="female-reference__preview" aria-label={`First ${PREVIEW_TILE_COUNT} female pose references in the collection`}>
          {FEMALE_POSE_REFERENCES.slice(0, PREVIEW_TILE_COUNT).map((pose, index) => (
            <li key={pose.id}>
              <Link to="/poses/$slug" params={{ slug: pose.slug }} className="lib-tile">
                <span className="lib-tile-image">
                  <PoseFigure pose={pose} sizes={PREVIEW_TILE_SIZES} thumbnail eager={index < 3} />
                </span>
                <span className="lib-tile-caption">
                  <strong>{pose.name}</strong>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="female-reference__actions">
          <Link
            className="button button-dark"
            to="/pose-generator"
            search={{ pose: 'neutral-stance' }}
            hash="create"
            onClick={() => trackPoseGeneratorPlacement('from_female_ref')}
          >
            Try in AI pose generator (3 free tries)
          </Link>
          <a
            className="button button-outline"
            href="/female-pose-references.zip"
            download
            onClick={handleZipDownload}
          >
            {zipDownloading ? 'Downloading…' : `Download the ${FEMALE_POSE_REFERENCES.length} main images (ZIP)`}
          </a>
          <Link className="button button-outline" to="/gesture-drawing" search={{ set: 'female' }} hash="practice">
            Practice these female poses with a timer
          </Link>
          <a className="button button-outline" href="#female-standing">
            Browse the references
          </a>
        </div>
        <p>
          Browse {FEMALE_POSE_REFERENCES.length} free female pose reference images for figure drawing and
          character art. Whether you need a woman pose reference for character sheets or a female pose reference
          drawing for quick figure studies, the collection covers standing, sitting, action, floor, balancing, fashion and
          upper-body poses. Open a study for its drawing notes, alternate images and image download, or download the main images together.
          Find {FEMALE_ACTION_ORIGINALS.length} more independent action images in the action section below.
        </p>
        <p>
          Generated hands, joints and
          anatomy can be inaccurate, so use the images for quick composition practice and compare them with
          observed life or anatomy references when accuracy matters. Alternate images are AI-generated studies;
          the person and pose can differ, so they are not guaranteed views of the same figure.
        </p>
      </header>

      <PoseGeneratorTeaser cta="Try the generator with a female pose" />

      <nav className="female-reference__categories" aria-label="Browse female pose references by category">
        <span className="female-reference__categories-label">Browse by pose</span>
        {FEMALE_POSE_GROUPS.map((group) => (
          <a className="female-reference__category-link" href={`#female-${group.slug}`} key={group.slug}>
            {group.label}
            <span>{group.poses.length}</span>
          </a>
        ))}
      </nav>

      {FEMALE_POSE_GROUPS.map((group) => (
        <section
          className="female-reference__category"
          aria-labelledby={`female-${group.slug}-heading`}
          id={`female-${group.slug}`}
          key={group.slug}
        >
          <div className="female-reference__category-heading">
            <h2 id={`female-${group.slug}-heading`}>{group.heading}</h2>
            <span>{group.poses.length} references</span>
          </div>
          <p className="female-reference__category-note">{DRAWING_NOTES[group.category]}</p>
          <div className="female-reference__grid">
            {group.poses.map((pose) => (
              <div className="lib-card-wrap" key={pose.id}>
                <Link to="/poses/$slug" params={{ slug: pose.slug }} className="lib-tile">
                  <span className="lib-tile-image">
                    <PoseFigure pose={pose} sizes={POSE_TWO_COLUMN_SIZES} thumbnail />
                  </span>
                  <span className="lib-tile-caption">
                    <strong>{pose.name}</strong>
                    <small>{pose.summary}</small>
                  </span>
                </Link>
                <Link
                  className="lib-card-generator"
                  to="/pose-generator"
                  search={{ pose: pose.id }}
                  hash="create"
                  aria-label={`Use ${pose.name} in the AI pose generator`}
                  onClick={() => trackPoseGeneratorPlacement('from_female_ref')}
                >
                  Use in AI generator →
                </Link>
              </div>
            ))}
          </div>
          {group.category === 'Action' && <div>
            <h3>More female action references</h3>
            <p className="female-reference__category-note">These independent AI-generated images are available individually on the action page. They are not included in the {FEMALE_POSE_REFERENCES.length}-image ZIP or the female practice set.</p>
            <div className="female-reference__grid">
              {FEMALE_ACTION_ORIGINALS.map((pose) => (
                <div className="lib-card-wrap" key={pose.id}>
                  <a href={`/poses/category/action#${pose.id}`} className="lib-tile">
                    <span className="lib-tile-image"><span className="pose-figure"><img src={pose.source} srcSet={`${pose.thumbnailSource} 480w, ${pose.source} ${pose.width}w`} sizes={POSE_TWO_COLUMN_SIZES} alt={pose.alt} width={pose.width} height={pose.height} loading="lazy" decoding="async" /></span></span>
                    <span className="lib-tile-caption"><strong>{pose.name}</strong><small>Single-image action study</small></span>
                  </a>
                  <Link
                    className="lib-card-generator"
                    to="/pose-generator"
                    search={{ pose: pose.id }}
                    hash="create"
                    aria-label={`Use ${pose.name} in the AI pose generator`}
                    onClick={() => trackPoseGeneratorPlacement('from_female_ref')}
                  >
                    Use in AI generator →
                  </Link>
                </div>
              ))}
            </div>
          </div>}
        </section>
      ))}

      <section className="female-reference__guide">
        <h2>How to use a female pose reference for drawing</h2>
        <ol>
          <li>
            <strong>Start with the gesture.</strong> Sketch the head direction and line of action, then mark
            which foot, seat or hand supports the figure.
          </li>
          <li>
            <strong>Block in the main forms.</strong> Place the rib cage and pelvis, compare their angles, and
            connect the limbs before drawing small details.
          </li>
          <li>
            <strong>Check the silhouette.</strong> Look at the spaces between arms, legs and torso, then add
            clothing folds that agree with the pose.
          </li>
        </ol>
        <p>
          Use the <Link to="/gesture-drawing" search={{ set: 'female' }} hash="practice">female pose timed practice</Link> for short studies, return
          to the <Link to="/poses">full pose reference library</Link>, or browse the{' '}
          <a href="/male-pose-reference">male pose reference collection</a>.
        </p>
      </section>

      <section className="lib-category-cta">
        <div>
          <h2>Need a pose made for your own image?</h2>
          <p>
            Choose one of these references in the AI pose generator, with or without a photo you have
            permission to use.
          </p>
        </div>
        <Link className="button button-dark" to="/pose-generator" hash="create" onClick={() => trackPoseGeneratorPlacement('from_female_ref')}>
          Open the AI pose generator
        </Link>
      </section>
    </article>
  );
}
