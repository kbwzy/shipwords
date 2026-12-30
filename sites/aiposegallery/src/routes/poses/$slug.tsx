import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link, notFound, redirect } from '@tanstack/react-router';
import site from '../../../site.config';
import { Icon } from '~/site/icons';
import { PoseFigure } from '~/site/pose-figure';
import { reviewedPoseViewDescription } from '~/site/pose-view-descriptions';
import { PosePrimaryFigure } from '~/site/pose-primary';
import { PoseDownload } from '~/site/pose-detail-actions';
import { maleLibraryPoses } from '~/site/male-pose-references';
import { upperBodyLibraryPoses } from '~/site/upper-body-originals';
import { ROUTE_POSES, ROUTE_POSE_BY_SLUG, ROUTE_POSE_REDIRECTS, ROUTE_CATEGORIES } from '~/site/pose-route-metadata';
import { poseMetaDescription } from '~/site/pose-meta-descriptions';
import { trackPoseGeneratorPlacement } from '../../lib/pose-analytics';
import {
  POSE_BY_ID,
  POSE_BY_SLUG,
  POSE_CATEGORY_BY_SLUG,
  poseViewAlt,
  poseViewImage,
  poseViewImage2x,
  posesInCategory,
  type Pose,
  type PoseCategoryEntry,
} from '~/site/pose-library';

const ALTERNATE_SIZES = '(max-width: 600px) 50vw, (max-width: 900px) 280px, (max-width: 1440px) 25vw, 320px';
const RELATED_SIZES = '(max-width: 480px) calc(100vw - 48px), (max-width: 900px) 45vw, 300px';
const relatedExtras: Record<string, { pose: (typeof maleLibraryPoses)[number] | (typeof upperBodyLibraryPoses)[number]; href: string; label: string }[]> = {
  'standing-arms-crossed': [
    { pose: maleLibraryPoses.find((item) => item.id === 'male-arms-crossed')!, href: '/male-pose-reference#arms-crossed', label: 'Male standing reference' },
    { pose: upperBodyLibraryPoses.find((item) => item.id === 'upper-study-folded-arms')!, href: '/poses/category/upper-body#upper-study-folded-arms', label: 'Upper-body reference' },
  ],
  'look-over-shoulder': [
    { pose: upperBodyLibraryPoses.find((item) => item.id === 'upper-study-hand-on-shoulder')!, href: '/poses/category/upper-body#upper-study-hand-on-shoulder', label: 'Different gesture · Hand on shoulder' },
  ],
  'upper-1': [
    { pose: upperBodyLibraryPoses.find((item) => item.id === 'upper-study-chin-on-fist')!, href: '/poses/category/upper-body#upper-study-chin-on-fist', label: 'Seated upper-body reference' },
  ],
};

/** Category slug a pose is filed under, so links, breadcrumbs and the sitemap all agree. */
function categoryOf(pose: Pose): PoseCategoryEntry {
  const match = [...POSE_CATEGORY_BY_SLUG.values()].find((entry) => entry.category === pose.category);
  if (!match) throw new Error(`No category entry for ${pose.category}`);
  return match;
}

export const Route = createFileRoute('/poses/$slug')({
  loader: ({ params }) => {
    const dest = ROUTE_POSE_REDIRECTS[params.slug];
    if (dest) throw redirect({ to: '/poses/$slug', params: { slug: dest } });
    if (!ROUTE_POSE_BY_SLUG.has(params.slug)) throw notFound();
  },
  notFoundComponent: () => <PoseNotFound slug="" />,
  head: ({ params }) => {
    const pose = ROUTE_POSE_BY_SLUG.get(params.slug);
    if (!pose) {
      return pageHead(site, {
        title: 'Pose not found | AI Pose Gallery',
        description: 'That pose reference is not in the library. Browse every pose reference for artists in the free gallery.',
        path: `/poses/${params.slug}`,
        noindex: true,
      });
    }
    const category = ROUTE_CATEGORIES.find((entry) => entry.category === pose.category)!;
    const position = ROUTE_POSES.findIndex((entry) => entry.id === pose.id) + 1;
    const path = `/poses/${pose.slug}`;
    return pageHead(site, {
      title: pose.title,
      description: poseMetaDescription(pose),
      path,
      image: `${site.url}${pose.source}`,
      jsonLd: [
        {
          '@type': 'ImageObject',
          '@id': `${site.url}${path}#reference`,
          name: pose.name,
          description: pose.summary,
          contentUrl: `${site.url}${pose.source}`,
          thumbnailUrl: `${site.url}${pose.source}`,
          caption: pose.alt,
          keywords: pose.tags.join(', '),
          representativeOfPage: true,
          isPartOf: { '@type': 'ImageGallery', name: site.name, url: `${site.url}/poses` },
          encodingFormat: 'image/webp',
          position,
          about: { '@type': 'Thing', name: `${pose.category} pose reference` },
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: site.url },
            { '@type': 'ListItem', position: 2, name: 'Pose references', item: `${site.url}/poses` },
            { '@type': 'ListItem', position: 3, name: category.title, item: `${site.url}/poses/category/${category.slug}` },
            { '@type': 'ListItem', position: 4, name: pose.name, item: `${site.url}${path}` },
          ],
        },
      ],
    });
  },
  component: PosePage,
});

function PosePage() {
  const { slug } = Route.useParams();
  const pose = POSE_BY_SLUG.get(slug);
  if (!pose) return <PoseNotFound slug={slug} />;

  const category = categoryOf(pose);
  const siblings = posesInCategory(category.slug);
  const index = siblings.findIndex((entry) => entry.id === pose.id);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  const related = pose.related.map((id) => POSE_BY_ID.get(id)).filter((entry): entry is Pose => Boolean(entry));

  return (
    <article className="lib-pose">
      <nav className="lib-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/">Home</Link></li>
          <li><Link to="/poses">Pose references</Link></li>
          <li><Link to="/poses/category/$category" params={{ category: category.slug }}>{category.title}</Link></li>
          <li aria-current="page">{pose.name}</li>
        </ol>
      </nav>

      <div className="lib-pose-layout">
        <div className="lib-pose-figures">
          <PosePrimaryFigure key={pose.id} pose={pose}>
              <div className="lib-pose-stage-actions">
                <Link className="button button-dark lib-pose-generate" to="/pose-generator" search={{ pose: pose.id }} hash="create" onClick={() => trackPoseGeneratorPlacement('from_detail')}>Use this pose with your photo (3 free) <Icon name="arrow" className="icon" /></Link>
                <div className="lib-pose-stage-secondary">
                  <PoseDownload poseId={pose.id} view="hero" />
                  <Link className="lib-pose-download" to="/gesture-drawing" search={{ set: 'selected', pose: pose.id }} hash="practice">Practise this pose with a timer</Link>
                </div>
              </div>
          </PosePrimaryFigure>
          <p className="lib-pose-alternate-note">The alternate studies below are AI-generated images. The person and pose can differ; they are not guaranteed views of the same figure.</p>
          <div className="lib-pose-views">
            {(['side', 'back'] as const).map((view) => (
              <figure className="lib-pose-view" key={view}>
                <div className="lib-pose-view-frame">
                  <PoseFigure pose={{ ...pose, source: poseViewImage(pose.id, view) }} alt={poseViewAlt(pose, view)} src2x={poseViewImage2x(pose.id, view)} sizes={ALTERNATE_SIZES} thumbnail />
                </div>
                <figcaption>
                  {view === 'side' ? 'Alternate study 1' : 'Alternate study 2'}
                  {reviewedPoseViewDescription(pose.id, view) && <span className="lib-pose-view-description" aria-hidden="true">{poseViewAlt(pose, view)}</span>}
                  <PoseDownload poseId={pose.id} view={view} />
                  <Link className="lib-pose-download" to="/gesture-drawing" search={{ set: 'selected', pose: pose.id, view }} hash="practice">Practise this study with a timer</Link>
                  <Link className="lib-pose-download" to="/pose-generator" search={{ pose: pose.id, view }} hash="create" onClick={() => trackPoseGeneratorPlacement('from_detail')}>Use this study in the AI generator</Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>

        <div className="lib-pose-copy">
          <div className="eyebrow"><span /> {pose.category.toUpperCase()} POSE REFERENCE</div>
          <h1>{pose.name}</h1>
          <p className="lib-pose-summary">{pose.summary}</p>
          {pose.paragraphs.map((paragraph) => <p key={paragraph.slice(0, 48)}>{paragraph}</p>)}
          <ul className="lib-pose-tags" aria-label="Pose keywords">
            {pose.tags.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>
        </div>
      </div>

      <div className="lib-pose-details">
        <section className="lib-panel">
          <h2>Drawing notes</h2>
          <ul className="lib-tips">
            {pose.drawingTips.map((tip) => <li key={tip.slice(0, 32)}>{tip}</li>)}
          </ul>
        </section>

        <section className="lib-panel">
          <h2>Pose prompt</h2>
          <p className="lib-panel-lead">A starting description for this pose. Copy it into your workflow, or use the pose in the studio with your photo. Generated results may vary.</p>
          <p className="lib-prompt">{pose.prompt}</p>
          {pose.promptNotes.length > 0 && (
            <>
              <h3>Working notes</h3>
              <ul className="lib-notes">{pose.promptNotes.map((note) => <li key={note.slice(0, 32)}>{note}</li>)}</ul>
            </>
          )}
        </section>
      </div>

      <section className="lib-pose-cta">
        <div>
          <div className="eyebrow"><span /> MAKE IT YOURS</div>
          <h2>Put this pose on your own reference</h2>
          <p>Take this study to the studio and generate a new image in the same pose — 3 free tries, no sign-up — or browse the rest of the {category.category.toLowerCase()} studies first.</p>
        </div>
        <div className="lib-cta-actions">
          <Link className="button button-dark" to="/pose-generator" search={{ pose: pose.id }} hash="create" onClick={() => trackPoseGeneratorPlacement('from_detail')}>Open the pose studio <Icon name="arrow" className="icon" /></Link>
          <Link className="button button-outline" to="/poses/category/$category" params={{ category: category.slug }}>All {category.title.toLowerCase()} <Icon name="arrow" className="icon" /></Link>
        </div>
      </section>

      {related.length > 0 && (
        <section className="lib-related">
          <h2>Related pose references</h2>
          <div className="lib-related-grid">
            {related.map((entry) => (
              <Link key={entry.id} to="/poses/$slug" params={{ slug: entry.slug }} className="lib-related-card">
                <span className="lib-related-image"><PoseFigure pose={entry} sizes={RELATED_SIZES} thumbnail /></span>
                <span className="lib-related-caption"><strong>{entry.name}</strong><small>{entry.category}</small></span>
              </Link>
            ))}
            {(relatedExtras[pose.id] ?? []).map(({ pose: extra, href, label }) => <a key={extra.id} href={href} className="lib-related-card">
              <span className="lib-related-image"><span className="pose-figure"><img src={extra.source} srcSet={`${extra.thumbnailSource} 480w, ${extra.source} ${extra.sourceWidth}w`} sizes={RELATED_SIZES} width={extra.sourceWidth} height={extra.sourceHeight} alt={extra.prompt} loading="lazy" decoding="async" /></span></span>
              <span className="lib-related-caption"><strong>{extra.name}</strong><small>{label} · AI-generated</small></span>
            </a>)}
          </div>
        </section>
      )}

      <nav className="lib-pose-nav" aria-label="More poses in this category">
        {previous
          ? <Link to="/poses/$slug" params={{ slug: previous.slug }}><Icon name="previous" className="icon" /> {previous.name}</Link>
          : <span />}
        {next
          ? <Link to="/poses/$slug" params={{ slug: next.slug }}>{next.name} <Icon name="next" className="icon" /></Link>
          : <span />}
      </nav>
    </article>
  );
}

function PoseNotFound({ slug }: { slug: string }) {
  return (
    <section className="lib-notfound">
      <title>Pose not found | AI Pose Gallery</title>
      <meta name="robots" content="noindex, nofollow" />
      <div className="eyebrow"><span /> NOT IN THE LIBRARY</div>
      <h1>That pose is not in the library</h1>
      <p>{slug ? <>There is no pose reference filed under <code>{slug}</code>. </> : null}Every study in the collection has its own page; start from the library index.</p>
      <p><Link to="/poses">Browse all pose references</Link></p>
    </section>
  );
}
