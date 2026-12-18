import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { GUIDES } from '~/site/guides';
import site from '../../../site.config';
import '../guides.css';

const pageTitle = 'Guides for Artists | AI Pose Gallery';
const pageDescription = 'Guides for artists from AI Pose Gallery, including a comparison of 10 free pose reference websites (photo libraries, timed practice tools, 3D posers and an AI pose generator) and a guide to AI pose generators vs. photo pose references.';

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
          <li><Link to="/">Home</Link></li>
          <li aria-current="page">Guides</li>
        </ol>
      </nav>
      <h1>Guides for Artists</h1>
      <p>Practical guides from AI Pose Gallery for artists and illustrators.</p>
      <ul className="guides-list">
        {GUIDES.map((guide) => (
          <li key={guide.path}>
            <h2><a href={guide.path}>{guide.title}</a></h2>
            <p>{guide.description}</p>
            <a className="guides-more" href={guide.path}>Read the guide →</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
