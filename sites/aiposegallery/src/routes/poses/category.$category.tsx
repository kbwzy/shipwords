import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import site from '../../../site.config';
import { Icon } from '~/site/icons';
import { PoseFigure, POSE_AUTO_GRID_SIZES, upperBodyDetailAlt } from '~/site/pose-figure';
import { POSE_CATEGORIES, POSE_CATEGORY_BY_SLUG, posesInCategory } from '~/site/pose-library';
import { maleLibraryPoses } from '~/site/male-pose-references';
import { UPPER_BODY_ORIGINALS } from '~/site/upper-body-originals';
import { ACTION_ORIGINALS } from '~/site/action-originals';
import { ROUTE_POSES, ROUTE_CATEGORY_BY_SLUG } from '~/site/pose-route-metadata';
import { trackPoseEvent, trackPoseGeneratorPlacement } from '../../lib/pose-analytics';
import { PoseGeneratorTeaser } from '~/site/pose-generator-teaser';
import { CATEGORY_FAQS } from '~/site/category-faqs';

interface QuickPreviewItem {
  id: string;
  name: string;
  source: string;
  width: number;
  height: number;
  alt: string;
  label: string;
}

function matchesQuery(query: string, fields: readonly (string | undefined)[]): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = fields.filter(Boolean).join(' ').toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

export const CATEGORY_TITLE_LABELS: Record<string, string> = {
  standing: 'Standing Pose Reference',
  seated: 'Seated Pose Reference',
  action: 'Action Pose Reference',
  floor: 'Floor Pose Reference',
  balancing: 'Balancing Pose Reference',
  fashion: 'Fashion Pose Reference',
  'upper-body': 'Upper Body Pose Reference',
};

export const Route = createFileRoute('/poses/category/$category')({
  loader: ({ params }) => { if (!ROUTE_CATEGORY_BY_SLUG.has(params.category)) throw notFound(); },
  head: ({ params }) => {
    const entry = ROUTE_CATEGORY_BY_SLUG.get(params.category);
    if (!entry) {
      return pageHead(site, {
        title: 'Category not found | AI Pose Gallery',
        description: 'That pose category is not in the library. Browse all pose references for artists instead.',
        path: `/poses/category/${params.category}`,
        noindex: true,
      });
    }
    const members = ROUTE_POSES.filter((pose) => pose.category === entry.category);
    const maleStudies = maleLibraryPoses.filter((pose) => pose.movementCategory === entry.category);
    const originals = entry.slug === 'upper-body' ? UPPER_BODY_ORIGINALS : [];
    const actionOriginals = entry.slug === 'action' ? ACTION_ORIGINALS : [];
    const totalStudies = members.length + maleStudies.length + originals.length + actionOriginals.length;
    const descriptions: Partial<Record<string, string>> = {
      'upper-body': 'Free upper body reference drawings for the head, shoulders, arms and hands. Browse and download pose studies with no sign-up.',
      standing: `Browse ${totalStudies} free standing pose references for drawing. Compare foot placement and silhouettes, download studies, or start a timed standing practice.`,
      fashion: 'Browse AI-generated fashion pose studies for illustration, outfit ideas and photo inspiration, with full-body pose references, drawing tips and free downloads.',
      seated: 'Browse seated pose references for figure drawing and character art: sitting poses on chairs, stools and the floor, with drawing tips and free downloads.',
    };
    const metaDescription = descriptions[entry.slug] ?? entry.shortDescription;
    // JSON-LD keeps the library short description except for upper-body and standing,
    // whose structured data has always mirrored their custom meta description.
    const jsonLdDescription = entry.slug === 'upper-body' || entry.slug === 'standing' ? metaDescription : entry.shortDescription;
    return pageHead(site, {
      title: `${CATEGORY_TITLE_LABELS[entry.slug] ?? `${entry.category} Pose Reference`} — ${totalStudies} Free Poses | AI Pose Gallery`,
      description: metaDescription,
      path: `/poses/category/${entry.slug}`,
      image: `${site.url}${members[0]!.source}`,
      jsonLd: [
        {
          '@type': 'CollectionPage',
          name: entry.title,
          url: `${site.url}/poses/category/${entry.slug}`,
          description: jsonLdDescription,
          isPartOf: { '@type': 'CollectionPage', name: 'Pose reference library', url: `${site.url}/poses` },
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: members.length + maleStudies.length + originals.length + actionOriginals.length,
            itemListElement: [
              ...members.map((pose, index) => ({
                '@type': 'ListItem', position: index + 1, name: pose.name, url: `${site.url}/poses/${pose.slug}`,
              })),
              ...maleStudies.map((pose, index) => ({
                '@type': 'ListItem', position: members.length + index + 1, name: pose.name, url: `${site.url}/male-pose-reference#${pose.id.slice(5)}`,
              })),
              ...originals.map((pose, index) => ({
                '@type': 'ListItem', position: members.length + maleStudies.length + index + 1, name: pose.name, url: `${site.url}/poses/category/upper-body#${pose.id}`,
              })),
              ...actionOriginals.map((pose, index) => ({
                '@type': 'ListItem', position: members.length + maleStudies.length + originals.length + index + 1, name: pose.name, url: `${site.url}/poses/category/action#${pose.id}`,
              })),
            ],
          },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
            { '@type': 'ListItem', position: 2, name: 'Pose references', item: `${site.url}/poses` },
            { '@type': 'ListItem', position: 3, name: entry.title, item: `${site.url}/poses/category/${entry.slug}` },
          ],
        },
      ],
    });
  },
  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useParams();
  const entry = POSE_CATEGORY_BY_SLUG.get(category);
  if (!entry) throw notFound();
  const members = posesInCategory(entry.slug);
  const maleStudies = maleLibraryPoses.filter((pose) => pose.movementCategory === entry.category);
  const originals = entry.slug === 'upper-body' ? UPPER_BODY_ORIGINALS : [];
  const actionOriginals = entry.slug === 'action' ? ACTION_ORIGINALS : [];
  const others = POSE_CATEGORIES.filter((candidate) => candidate.slug !== entry.slug);
  const cardSizes = '(max-width: 512px) calc(100vw - 48px), 340px';
  const faqs = CATEGORY_FAQS[entry.slug] ?? [];

  const [query, setQuery] = useState('');
  const [section, setSection] = useState<'all' | 'detail' | 'original' | 'male'>('all');
  const [preview, setPreview] = useState<QuickPreviewItem | null>(null);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setQuery('');
    setSection('all');
    setPreview(null);
    setFlipped(false);
  }, [category]);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview]);

  const filteredMembers = section === 'all' || section === 'detail'
    ? members.filter((pose) => matchesQuery(query, [pose.name, pose.summary, pose.alt, ...pose.tags]))
    : [];
  const filteredActionOriginals = section === 'all' || section === 'original'
    ? actionOriginals.filter((pose) => matchesQuery(query, [pose.id, pose.name, pose.alt]))
    : [];
  const filteredOriginals = section === 'all' || section === 'original'
    ? originals.filter((pose) => matchesQuery(query, [pose.id, pose.name, pose.alt]))
    : [];
  const filteredMaleStudies = section === 'all' || section === 'male'
    ? maleStudies.filter((pose) => matchesQuery(query, [pose.name, pose.prompt, ...pose.searchTerms]))
    : [];

  const totalCount = members.length + actionOriginals.length + originals.length + maleStudies.length;
  const visibleCount = filteredMembers.length + filteredActionOriginals.length + filteredOriginals.length + filteredMaleStudies.length;
  const hasMultipleGroups = Number(members.length > 0) + Number(actionOriginals.length + originals.length > 0) + Number(maleStudies.length > 0) > 1;
  const filtering = query.trim().length > 0 || section !== 'all';

  return (
    <article className="lib-category">
      <nav className="lib-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/">Home</Link></li>
          <li><Link to="/poses">Pose references</Link></li>
          <li aria-current="page">{entry.title}</li>
        </ol>
      </nav>

      <header className="lib-category-head">
        <div className="eyebrow"><span /> CATEGORY</div>
        <h1>{entry.title}</h1>
        <p className="lib-category-lead">{entry.shortDescription}</p>
        <p className="lib-category-count">{members.length} {members.length === 1 ? 'study' : 'studies'} with detail pages{maleStudies.length > 0 ? ` · ${maleStudies.length} additional male references` : ''}{originals.length > 0 ? ` · ${originals.length} original upper-body studies` : ''}{actionOriginals.length > 0 ? ` · ${actionOriginals.length} additional action studies` : ''} · {categoryIndex(entry.slug)} of {POSE_CATEGORIES.length}</p>
        <p className="lib-category-detail-note">
          {entry.slug === 'standing' && <><a href="/gesture-drawing?preset=standing-quick#practice" onClick={() => trackPoseEvent('gesture_standing_quick_clicked')}>Try a 3-minute standing practice</a>{' · '}</>}
          <a href={`/gesture-drawing?set=${entry.slug}#practice`}>Practise this category with a timer</a>{entry.slug === 'upper-body' ? ' · Switch cropped studies to the full image when available.' : ''}
        </p>
        {entry.slug === 'upper-body' && <p className="lib-category-detail-note">The first set shows upper-body details cropped from full images. The original upper-body studies below are separate images.</p>}
      </header>

      <PoseGeneratorTeaser cta="Put a pose from this category on your photo" />

      <div className="lib-category-toolbar">
        <div className="lib-category-filter-field">
          <label htmlFor="category-pose-filter">Filter {entry.category.toLowerCase()} pose references</label>
          <input
            id="category-pose-filter"
            type="search"
            placeholder={`Filter ${entry.category.toLowerCase()} poses (e.g. arms, walking, seated)`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {filtering && (
            <button type="button" className="lib-category-clear" onClick={() => { setQuery(''); setSection('all'); }}>
              Reset
            </button>
          )}
        </div>
        {hasMultipleGroups && (
          <div className="lib-category-pills" role="group" aria-label="Filter studies by type">
            <button type="button" aria-pressed={section === 'all'} onClick={() => setSection('all')}>All<span>{totalCount}</span></button>
            <button type="button" aria-pressed={section === 'detail'} onClick={() => setSection('detail')}>Detail pages<span>{members.length}</span></button>
            {(actionOriginals.length + originals.length) > 0 && (
              <button type="button" aria-pressed={section === 'original'} onClick={() => setSection('original')}>Single-image studies<span>{actionOriginals.length + originals.length}</span></button>
            )}
            {maleStudies.length > 0 && (
              <button type="button" aria-pressed={section === 'male'} onClick={() => setSection('male')}>Male references<span>{maleStudies.length}</span></button>
            )}
          </div>
        )}
        <p className="lib-category-filter-status" aria-live="polite">
          {filtering ? `Showing ${visibleCount} of ${totalCount} ${totalCount === 1 ? 'study' : 'studies'}` : ''}
        </p>
      </div>

      {filteredMembers.length > 0 && (
        <div className="lib-category-grid-poses">
          {filteredMembers.map((pose) => (
            <div className="lib-card-wrap" key={pose.id}>
              <Link to="/poses/$slug" params={{ slug: pose.slug }} className="lib-tile">
                <span className="lib-tile-image"><PoseFigure pose={pose} sizes={entry.slug === 'upper-body' ? POSE_AUTO_GRID_SIZES : cardSizes} thumbnail={entry.slug !== 'upper-body'} className={entry.slug === 'upper-body' ? 'pose-figure--upper-detail' : ''} alt={entry.slug === 'upper-body' ? upperBodyDetailAlt(pose.name) : undefined} /></span>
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
                onClick={() => trackPoseGeneratorPlacement('from_category')}
              >
                Use in AI generator →
              </Link>
            </div>
          ))}
        </div>
      )}

      {filteredActionOriginals.length > 0 && <section className="lib-category-male" aria-labelledby="original-action-heading">
        <div className="lib-category-male-heading"><h2 id="original-action-heading">More action studies</h2><p>These are independent AI-generated still images of clothed adults. Inspect and mirror any study in place, or check hands and proportions against real references when needed.</p></div>
        <div className="lib-category-grid-poses">
          {filteredActionOriginals.map((pose) => <article className="lib-tile" id={pose.id} key={pose.id}>
            <span className="lib-tile-image"><span className="pose-figure"><img src={pose.source} srcSet={`${pose.thumbnailSource} 480w, ${pose.source} ${pose.width}w`} sizes={cardSizes} alt={pose.alt} width={pose.width} height={pose.height} loading="lazy" decoding="async" /></span></span>
            <span className="lib-tile-caption"><strong>{pose.name}</strong><small>{pose.alt}</small></span>
            <button type="button" className="lib-pose-preview-btn" onClick={() => { setFlipped(false); setPreview({ id: pose.id, name: pose.name, source: pose.source, width: pose.width, height: pose.height, alt: pose.alt, label: 'ACTION STUDY' }); }}>Inspect &amp; flip here</button>
            <a className="lib-pose-download" href={pose.source} download={`${pose.id}.webp`}>Download image</a>
            <a className="lib-pose-download" href={`/gesture-drawing?set=selected&pose=${pose.id}#practice`}>Practise this study with a timer</a>
            <Link className="lib-pose-download" to="/pose-generator" search={{ pose: pose.id }} hash="create" onClick={() => trackPoseGeneratorPlacement('from_category')}>Use this study in the AI generator</Link>
          </article>)}
        </div>
      </section>}

      {filteredOriginals.length > 0 && <section className="lib-category-male" aria-labelledby="original-upper-heading">
        <div className="lib-category-male-heading"><h2 id="original-upper-heading">Original upper-body studies</h2><p>These independent AI-generated images are framed as upper-body studies; no full-body versions are available. Inspect and flip any image in place, and check hands and proportions against real references when needed.</p></div>
        <div className="lib-category-grid-poses">
          {filteredOriginals.map((pose) => <article className="lib-tile" id={pose.id} key={pose.id}>
            <span className="lib-tile-image"><span className="pose-figure"><img src={pose.source} srcSet={`${pose.thumbnailSource} 480w, ${pose.source} ${pose.width}w`} sizes={cardSizes} alt={pose.alt} width={pose.width} height={pose.height} loading="lazy" decoding="async" /></span></span>
            <span className="lib-tile-caption"><strong>{pose.name}</strong><small>{pose.alt}</small></span>
            <button type="button" className="lib-pose-preview-btn" onClick={() => { setFlipped(false); setPreview({ id: pose.id, name: pose.name, source: pose.source, width: pose.width, height: pose.height, alt: pose.alt, label: 'UPPER-BODY STUDY' }); }}>Inspect &amp; flip here</button>
            <a className="lib-pose-download" href={pose.source} download={`${pose.id}.webp`}>Download image</a>
            <a className="lib-pose-download" href={`/gesture-drawing?set=selected&pose=${pose.id}#practice`}>Practise this study with a timer</a>
            <Link className="lib-pose-download" to="/pose-generator" search={{ pose: pose.id }} hash="create" onClick={() => trackPoseGeneratorPlacement('from_category')}>Use this study in the AI generator</Link>
          </article>)}
        </div>
      </section>}

      {filteredMaleStudies.length > 0 && <section className="lib-category-male" aria-labelledby="male-studies-heading">
        <div className="lib-category-male-heading"><h2 id="male-studies-heading">More male pose references</h2><p>These AI-generated single-image studies open in the male reference collection.</p></div>
        <div className="lib-category-grid-poses">
          {filteredMaleStudies.map((pose) => <a className="lib-tile" href={`/male-pose-reference#${pose.id.slice(5)}`} key={pose.id}>
            <span className="lib-tile-image"><span className="pose-figure"><img src={pose.source} srcSet={`/male-poses/thumb/${pose.id.slice(5)}.webp 480w, ${pose.source} ${pose.width}w`} sizes={cardSizes} alt={pose.prompt} width={pose.width} height={pose.height} loading="lazy" decoding="async" /></span></span>
            <span className="lib-tile-caption"><strong>{pose.name}</strong><small>{pose.prompt}</small></span>
          </a>)}
        </div>
      </section>}

      {visibleCount === 0 && (
        <div className="lib-category-intro">
          <p>No studies match “{query}”. Clear the filter to browse all {totalCount} {entry.category.toLowerCase()} references.</p>
        </div>
      )}

      <div className="lib-category-intro">
        {entry.intro.map((paragraph) => <p key={paragraph.slice(0, 48)}>{paragraph}</p>)}
      </div>

      {faqs.length > 0 && (
        <section className="lib-faq" aria-labelledby="category-faq-heading">
          <h2 id="category-faq-heading">{CATEGORY_TITLE_LABELS[entry.slug] ?? `${entry.category} pose reference`} FAQ</h2>
          {faqs.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </section>
      )}

      <section className="lib-category-cta">
        <div>
          <h2>Generate your own reference in one of these poses</h2>
          <p>Choose a detailed reference in the generator, or upload an image you have permission to use.</p>
        </div>
        <Link className="button button-dark" to="/pose-generator" onClick={() => trackPoseGeneratorPlacement('from_category')}>Open the AI pose generator <Icon name="arrow" className="icon" /></Link>
      </section>

      <section className="lib-category-others">
        <h2>Other categories</h2>
        <ul>
          {others.map((candidate) => {
            const count = posesInCategory(candidate.slug).length;
            return (
              <li key={candidate.slug}>
                <Link to="/poses/category/$category" params={{ category: candidate.slug }}>{candidate.title}</Link>
              <span>{count} {count === 1 ? 'study' : 'studies'} with detail pages · {candidate.shortDescription}</span>
              </li>
            );
          })}
        </ul>
        <p><Link to="/poses">See every pose reference in the library</Link> · <Link to="/pricing">Pricing</Link></p>
      </section>

      {preview && (
        <div className="dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="category-preview-title" onClick={(event) => { if (event.target === event.currentTarget) setPreview(null); }}>
          <div className="pose-dialog">
            <button type="button" className="dialog-close" aria-label="Close preview" onClick={() => setPreview(null)}>×</button>
            <div className={`dialog-image${flipped ? ' dialog-image--flipped' : ''}`}>
              <img src={preview.source} alt={preview.alt} width={preview.width} height={preview.height} />
            </div>
            <div className="dialog-content">
              <span className="dialog-tag">{preview.label}</span>
              <h2 id="category-preview-title">{preview.name}</h2>
              <p>{preview.alt}</p>
              <div className="dialog-actions">
                <button type="button" className="button button-outline" aria-pressed={flipped} onClick={() => setFlipped((value) => !value)}>
                  {flipped ? 'Reset orientation' : 'Flip horizontally'}
                </button>
                <a className="button button-dark" href={preview.source} download={`${preview.id}.webp`}>Download WebP</a>
                <a className="button button-outline" href={`/gesture-drawing?set=selected&pose=${preview.id}#practice`}>Practice with timer</a>
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function categoryIndex(slug: string): number {
  return POSE_CATEGORIES.findIndex((entry) => entry.slug === slug) + 1;
}
