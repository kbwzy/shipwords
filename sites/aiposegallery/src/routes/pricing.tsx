import { pageHead } from '@shipwords/core/seo';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Icon } from '~/site/icons';
import { LandingPlans } from '~/site/landing-plans';
import site from '../../site.config';

export const Route = createFileRoute('/pricing')({
  head: () => pageHead(site, {
    title: 'AI Pose Generator Pricing: One-Time Credit Packs | AI Pose Gallery',
    description: 'AI pose generator pricing: one-time credit packs with no subscription. Starter 5 credits $4.99, Studio 15 credits $11.99, Pro 40 credits $28.99.',
    path: '/pricing',
  }),
  component: PricingPage,
});

/** Single centered pricing showcase with SEO H1, explicit 18+ confirmation, and balanced secondary actions. */
function PricingPage() {
  return (
    <section className="pricing-page" aria-labelledby="pricing-page-title">
      <div className="pricing-intro">
        <p className="landing-plans__eyebrow">PRICING</p>
        <h1 id="pricing-page-title">AI pose generator pricing: <em>one-time credit packs</em></h1>
        <p>The free pose gallery stays open to everyone. Image generations are paid for with credit packs bought once, not a subscription.</p>
      </div>
      <LandingPlans page showHeading={false} labelledBy="pricing-page-title" source="pricing_page" />
      <div className="pricing-page__actions">
        <Link to="/pose-generator" hash="create" className="pricing-page__secondary-link">
          Try the AI pose generator from photo →
        </Link>
        <Link to="/poses" className="button button-outline">
          Explore the gallery <Icon name="arrow" className="icon" />
        </Link>
      </div>
    </section>
  );
}
