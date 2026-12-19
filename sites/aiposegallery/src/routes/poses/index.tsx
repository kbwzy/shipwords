import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { searchLibraryPoses } from '~/site/library-search';
import { FEMALE_POSE_REFERENCES } from '~/site/female-pose-references';
import { MALE_POSE_REFERENCES } from '~/site/male-pose-references';
import { UPPER_BODY_ORIGINALS } from '~/site/upper-body-originals';
import { ACTION_ORIGINALS } from '~/site/action-originals';
import site from '../../../site.config';
import { Icon } from '~/site/icons';
import { PoseFigure, POSE_TWO_COLUMN_SIZES } from '~/site/pose-figure';
import { PoseGeneratorTeaser } from '~/site/pose-generator-teaser';
import { POSES, POSE_CATEGORIES, posesInCategory } from '~/site/pose-library';
import { ROUTE_POSES } from '~/site/pose-route-metadata';

const TOTAL_REFERENCE_COUNT = ROUTE_POSES.length + MALE_POSE_REFERENCES.length + UPPER_BODY_ORIGINALS.length + ACTION_ORIGINALS.length;

const POSE_LIBRARY_FAQ = [
  {
    question: 'What is a pose reference for drawing?',
    answer: 'A pose reference is an image that helps you study a figure’s gesture, silhouette, balance and proportions while drawing. This library groups references by the way the body moves so you can choose a useful starting point.',
  },
  {
    question: 'Are these pose references photographs?',
    answer: 'They are AI-generated studies of clothed adult figures, not photographs. Hands, joints and proportions can be inaccurate, so compare them with observed life or anatomy references when precision matters.',
  },
  {
    question: 'How should I use a pose reference for drawing?',
    answer: 'Start with the line of action and the points that support the figure, then block in the rib cage, pelvis and limbs. You can open an individual study for drawing notes, download an image, or practise with the timer.',
  },
  {
    question: 'Can I create a new pose from a reference?',
    answer: 'Yes. Choose a library pose in the AI pose generator, optionally add a photo you have permission to use, and describe any extra instructions. Guest image generation is subject to the limits shown in the studio.',
  },
] as const;

export const Route = createFileRoute('/poses/')({
  head: () => pageHead(site, {
    title: `Pose Reference Library: ${ROUTE_POSES.length} Drawing Poses | AI Pose Gallery`,
    description: `Browse ${ROUTE_POSES.length} AI-generated pose references for drawing, plus male, upper-body and action studies. Free to browse and download; no sign-up.`,
    path: '/poses',
    image: `${site.url}/poses/2x/mountain-pose.webp`,
    jsonLd: [
      {
        '@type': 'CollectionPage',
        name: 'Pose reference library',
        url: `${site.url}/poses`,
        description: `${ROUTE_POSES.length} AI-generated pose references for drawing, character design and costume studies.`,
        isPartOf: { '@type': 'WebSite', name: site.name, url: site.url },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: ROUTE_POSES.length,
          itemListElement: ROUTE_POSES.map((pose, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: pose.name,
            url: `${site.url}/poses/${pose.slug}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
          { '@type': 'ListItem', position: 2, name: 'Pose references', item: `${site.url}/poses` },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: POSE_LIBRARY_FAQ.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  }),
  component: PoseLibraryIndex,
});

function PoseLibraryIndex() {
  return (
    <>
      <section className="lib-hero">
        <div className="eyebrow"><span /> THE POSE LIBRARY</div>
        <h1>Pose references for drawing, grouped by how the body works</h1>
        <p className="lib-hero-lead">
          Explore {POSES.length} studies with individual pages and drawing notes, plus focused female and male pose reference pages.
          The searchable gallery contains {TOTAL_REFERENCE_COUNT} free references in all, with no sign-up required to browse, download or start timed practice. Start with a category, or browse the images below.
        </p>
        <div className="lib-hero-actions">
          <Link className="button button-dark" to="/pose-generator">Generate a pose from your photo <Icon name="arrow" className="icon" /></Link>
          <a className="button button-outline" href="/female-pose-reference">Female pose references ({FEMALE_POSE_REFERENCES.length})</a>
          <a className="button button-outline" href="/male-pose-reference">Male pose references</a>
          <Link className="button button-outline" to="/gesture-drawing">Timed drawing practice</Link>
          <a className="button button-outline" href="#all-poses">Search all poses</a>
          <Link className="button button-outline" to="/">Back to the gallery</Link>
        </div>
      </section>

      <PoseGeneratorTeaser cta="Put a reference pose on your photo" />

      <section className="lib-categories">
        <h2>Seven categories</h2>
        <div className="lib-category-grid">
          {POSE_CATEGORIES.map((entry) => {
            const members = posesInCategory(entry.slug);
            return (
              <Link key={entry.slug} className="lib-category-card" to="/poses/category/$category" params={{ category: entry.slug }}>
                <span className="lib-category-image"><PoseFigure pose={members[0]!} sizes={POSE_TWO_COLUMN_SIZES} /></span>
                <span className="lib-category-body">
                  <strong>{entry.title}</strong>
                  <small>{members.length} {members.length === 1 ? 'study' : 'studies'} with detail pages{entry.slug === 'upper-body' ? ` · ${UPPER_BODY_ORIGINALS.length} original upper-body studies` : ''}</small>
                  <span>{entry.shortDescription}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <PoseIndex />

      <section className="lib-note">
        <p>
          These are AI-generated studies of a single clothed adult figure. The yoga-derived references show shapes to draw,
          not movements to follow. Browse the category index here, or read the category notes on each page for the
          drawing problems that shape suits.
        </p>
        <p>
          <Link to="/pose-generator">AI pose generator</Link> · <Link to="/pricing">Pricing</Link> · <Link to="/">Gallery home</Link>
        </p>
      </section>
      <section className="lib-faq" aria-labelledby="pose-library-faq-heading">
        <h2 id="pose-library-faq-heading">Pose reference drawing FAQ</h2>
        {POSE_LIBRARY_FAQ.map((item) => <details key={item.question}>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>)}
      </section>
    </>
  );
}

/** Keep the complete linked index in the initial HTML; search is an enhancement after hydration. */
function PoseIndex() {
  const [query, setQuery] = useState('');
  const [interactive, setInteractive] = useState(false);
  useEffect(() => { setInteractive(true); }, []);
  const searching = query.trim().length > 0;
  const results = searchLibraryPoses(query);

  const tileSizes = '(max-width: 600px) 50vw, 300px';
  return <section className="lib-index" id="all-poses">
    <h2>Search pose references or browse by category</h2>
    <div className="lib-search">
      <label htmlFor="library-search">Search pose references</label>
      <input id="library-search" type="search" placeholder="Try crossed arms or seated" value={query} disabled={!interactive} onChange={(event) => setQuery(event.target.value)} />
      {searching && <button type="button" onClick={() => setQuery('')}>Clear search</button>}
      <p>Search all {POSES.length} detailed studies, including {FEMALE_POSE_REFERENCES.length} female references, plus {MALE_POSE_REFERENCES.length} additional male references, {UPPER_BODY_ORIGINALS.length} original upper-body studies and {ACTION_ORIGINALS.length} additional action studies.</p>
      <p className="lib-search-count" aria-live="polite">{searching ? `${results.length} ${results.length === 1 ? 'reference' : 'references'} found` : ''}</p>
    </div>
    {results.length ? <div className="lib-search-grid">
      {results.map((result) => result.kind === 'standard' ? <Link key={result.id} to="/poses/$slug" params={{ slug: result.pose.slug }} className="lib-tile">
        <span className="lib-tile-image"><PoseFigure pose={result.pose} sizes={tileSizes} thumbnail /></span>
        <span className="lib-tile-caption"><strong>{result.pose.name}</strong><small>{result.pose.category} · Detail page</small></span>
      </Link> : result.kind === 'male' ? <a key={result.id} href={`/male-pose-reference#${result.id.slice(5)}`} className="lib-tile">
        <span className="lib-tile-image"><span className="pose-figure"><img src={result.pose.source} srcSet={`/male-poses/thumb/${result.id.slice(5)}.webp 480w, ${result.pose.source} ${result.pose.width}w`} sizes={tileSizes} alt={result.pose.prompt} width={result.pose.width} height={result.pose.height} loading="lazy" decoding="async" /></span></span>
        <span className="lib-tile-caption"><strong>{result.pose.name}</strong><small>Male references · Single image</small></span>
      </a> : result.kind === 'action' ? <a key={result.id} href={`/poses/category/action#${result.id}`} className="lib-tile">
        <span className="lib-tile-image"><span className="pose-figure"><img src={result.pose.source} srcSet={`${result.pose.thumbnailSource} 480w, ${result.pose.source} ${result.pose.width}w`} sizes={tileSizes} alt={result.pose.prompt} width={result.pose.width} height={result.pose.height} loading="lazy" decoding="async" /></span></span>
        <span className="lib-tile-caption"><strong>{result.pose.name}</strong><small>Action · Original single image</small></span>
      </a> : <a key={result.id} href={`/poses/category/upper-body#${result.id}`} className="lib-tile">
        <span className="lib-tile-image"><span className="pose-figure"><img src={result.pose.source} srcSet={`${result.pose.thumbnailSource} 480w, ${result.pose.source} ${result.pose.width}w`} sizes={tileSizes} alt={result.pose.alt} width={result.pose.width} height={result.pose.height} loading="lazy" decoding="async" /></span></span>
        <span className="lib-tile-caption"><strong>{result.pose.name}</strong><small>Upper body · Original single image</small></span>
      </a>)}
    </div> : <p className="lib-search-empty">No matches. Try another pose or clear your search.</p>}
    {!searching && <details>
      <summary>Browse the text index by category</summary>
      {POSE_CATEGORIES.map((entry) => (
      <div key={entry.slug} className="lib-index-group">
        <h3><Link to="/poses/category/$category" params={{ category: entry.slug }}>{entry.title}</Link></h3>
        <ul>{posesInCategory(entry.slug).map((pose) => (
          <li key={pose.id}><Link to="/poses/$slug" params={{ slug: pose.slug }}>{pose.name}</Link><span>{pose.summary}</span></li>
        ))}</ul>
      </div>
      ))}
    </details>}
  </section>;
}
