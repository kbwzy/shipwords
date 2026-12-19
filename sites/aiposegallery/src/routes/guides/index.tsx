import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { GUIDES } from '~/site/guides';
import site from '../../../site.config';
import '../guides.css';

const pageTitle = 'Guides for Artists | AI Pose Gallery';
const pageDescription =
  'Guides for artists from AI Pose Gallery: free pose reference websites compared, AI pose generators vs. photo references, a 10-minute gesture drawing routine, figure drawing reference sources, and how to change a pose in a photo with AI.';

export const Route = createFileRoute('/guides/')({
  head: () =>
    pageHead(site, {
      title: pageTitle,
      description: pageDescription,
      path: '/guides/',
    }),
  component: GuidesIndexPage,
});

function GuidesIndexPage() {
  return (
    <div className="guides-index">
      <nav className="guide-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link to="/">Home</Link>
          </li>
          <li aria-current="page">Guides</li>
        </ol>
      </nav>
      <h1>Guides for Artists</h1>
      <p>Practical guides from AI Pose Gallery for artists and illustrators.</p>
      <ul className="guides-list">
        {GUIDES.map((guide) => (
          <li key={guide.path}>
            <h2>
              <a href={guide.path}>{guide.title}</a>
            </h2>
            <p>{guide.description}</p>
            <a className="guides-more" href={guide.path}>
              Read the guide →
            </a>
          </li>
        ))}
      </ul>
      <p className="guides-index__tools">
        Reading about these tools is not the same as trying them: browse the{' '}
        <Link to="/poses">pose library</Link>, or open the{' '}
        <Link to="/pose-generator">free AI pose generator</Link>, which turns a library pose, an uploaded
        photo or a written description into a new reference image.
      </p>
    </div>
  );
}
