import { Link } from '@tanstack/react-router';
import { trackPoseGeneratorPlacement } from '../lib/pose-analytics';
import './pose-generator-teaser.css';

/**
 * Compact editorial proof strip shared by the reference pages: the same example the generator
 * page shows (input photo → neutral-stance reference → generated result), one line of value
 * copy and a single generator CTA. Images are lazy with explicit dimensions so neither LCP
 * nor CLS move; on mobile it collapses to a tighter row. The strip reports one fixed
 * placement event regardless of page; per-page breakdowns come from the card links.
 */
export function PoseGeneratorTeaser({ cta = 'Try the generator with this pose' }: { cta?: string }) {
  return (
    <aside className="gen-teaser" aria-label="Put a reference pose on your own photo">
      <Link
        className="gen-teaser__proof"
        to="/pose-generator"
        search={{ pose: 'neutral-stance' }}
        hash="create"
        aria-label="Try this standing pose in the AI pose generator"
        onClick={() => trackPoseGeneratorPlacement('from_proof_strip')}
      >
        <figure className="gen-teaser__frame">
          <img
            src="/pose-edit-before.webp"
            width={798}
            height={1100}
            loading="lazy"
            decoding="async"
            alt="AI-generated example input: a seated woman in a green top and rust-colored trousers"
          />
          <figcaption>1 · Your photo</figcaption>
        </figure>
        <span className="gen-teaser__arrow" aria-hidden="true">
          →
        </span>
        <figure className="gen-teaser__frame">
          <img
            src="/poses/neutral-stance.webp"
            width={960}
            height={1280}
            loading="lazy"
            decoding="async"
            alt="AI-generated neutral standing pose reference, facing forward with arms down"
          />
          <figcaption>2 · Pose ref</figcaption>
        </figure>
        <span className="gen-teaser__arrow" aria-hidden="true">
          →
        </span>
        <figure className="gen-teaser__frame">
          <img
            src="/pose-edit-after.webp"
            width={800}
            height={1067}
            loading="lazy"
            decoding="async"
            alt="AI-generated result: the figure standing with her arms at her sides"
          />
          <figcaption>3 · Result</figcaption>
        </figure>
      </Link>
      <div className="gen-teaser__copy">
        <p className="gen-teaser__value">
          <strong>3 free tries, no sign-up</strong> — put any reference pose from this page on your own photo
          in the AI pose generator.
        </p>
        <Link
          className="button button-dark gen-teaser__cta"
          to="/pose-generator"
          search={{ pose: 'neutral-stance' }}
          hash="create"
          onClick={() => trackPoseGeneratorPlacement('from_proof_strip')}
        >
          {cta}
        </Link>
      </div>
    </aside>
  );
}
