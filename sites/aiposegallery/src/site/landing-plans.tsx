import { getRouteApi, Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import type { Product } from '@shipwords/core/site';
import { authClient } from '~/lib/auth';
import { trackCheckoutStart, trackCheckoutStep } from '~/lib/billing-analytics';
import { track } from '~/lib/track';
import { m } from '~/paraglide/messages.js';
import { openSignIn } from '~/site/sign-in';
import { useSiteCheckout } from '~/site/use-checkout';
import site from '../../site.config';
import { formatPrice, formatUnitPrice, RESUME_PATH } from './pricing';
import './landing-plans.css';

function describe(product: Product) {
  if (product.kind === 'subscription') {
    return m.common_plan_subscription({ credits: product.creditsPerPeriod.toLocaleString(), interval: product.interval });
  }
  return product.expiresDays
    ? m.common_plan_credits_expiring({ credits: product.credits.toLocaleString(), days: product.expiresDays })
    : m.common_plan_credits({ credits: product.credits.toLocaleString() });
}

/** Three one-time credit packs with an explicit 18+ gate; signed-out users sign in first. */
export function LandingPlans({
  page = false,
  showHeading = true,
  labelledBy,
  source = page ? 'pricing_page' : 'pricing_section',
}: {
  page?: boolean;
  showHeading?: boolean;
  labelledBy?: string;
  source?: 'pricing_page' | 'pricing_section';
}) {
  const Heading = page ? 'h1' : 'h2';
  const [adult, setAdult] = useState(false);
  const [promptedProductId, setPromptedProductId] = useState<string | null>(null);
  const ageGateRef = useRef<HTMLInputElement>(null);
  const ageGateBoxRef = useRef<HTMLDivElement>(null);
  const root = getRouteApi('__root__');
  const config = root.useLoaderData() as unknown as { googleClientId?: string | null } | undefined;
  const session = authClient(config?.googleClientId ?? null).useSession();
  const { checkout, pending, error } = useSiteCheckout(source);
  const promptedProduct = promptedProductId ? site.products.find((item) => item.id === promptedProductId) : undefined;
  const headingId = showHeading ? 'landing-pricing-title' : labelledBy;

  function buy(product: Product) {
    if (!adult) {
      setPromptedProductId(product.id);
      ageGateBoxRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      ageGateRef.current?.focus();
      return;
    }
    setPromptedProductId(null);
    const start = () => {
      trackCheckoutStart(source);
      track('checkout_start', { product: product.id, source });
      void checkout(product.id, RESUME_PATH);
    };
    if (session.data) start();
    else {
      trackCheckoutStep('checkout_login_prompted', source, product.id);
      openSignIn(() => {
        trackCheckoutStep('checkout_login_completed', source, product.id);
        start();
      }, 'checkout');
    }
  }

  return (
    <section
      className={`landing-plans${page ? ' landing-plans--page' : ''}`}
      id="pricing"
      aria-labelledby={headingId}
    >
      {showHeading && (
        <div className="landing-plans__heading">
          <p className="landing-plans__eyebrow">CURRENT PRICING</p>
          <Heading id="landing-pricing-title">Pick your <em>pack.</em></Heading>
          <p>One-time credit packs for image generation. Browsing and downloading the pose gallery is free; image generations use credits from a pack you buy once.</p>
        </div>
      )}
      <div
        ref={ageGateBoxRef}
        className={`landing-plans__gate${adult ? ' is-confirmed' : promptedProduct ? ' is-attention' : ''}`}
      >
        <label className="landing-plans__age">
          <input
            ref={ageGateRef}
            type="checkbox"
            checked={adult}
            onChange={(event) => {
              setAdult(event.target.checked);
            }}
          />
          <span>I am 18 or older, and everyone pictured is an adult.</span>
        </label>
        {!adult && promptedProduct && (
          <p className="landing-plans__age-prompt" role="alert">
            Confirm you are 18 or older above to buy {promptedProduct.name}.
          </p>
        )}
        {adult && promptedProduct && (
          <p className="landing-plans__age-ready" role="status">
            18+ confirmed — click Buy on {promptedProduct.name} below to continue.
          </p>
        )}
      </div>
      <div className="landing-plans__cards">
        {site.products.map((product) => {
          const featured = product.id === 'pack_15';
          const selected = promptedProductId === product.id;
          return (
            <article
              key={product.id}
              className={`landing-plans__card${featured ? ' landing-plans__card--featured' : ''}${selected ? ' is-selected' : ''}`}
            >
              {featured && <span className="landing-plans__badge">MOST POPULAR</span>}
              <p className="landing-plans__card-name">{product.name}</p>
              <p className="landing-plans__credits">
                {product.kind === 'credits' ? product.credits : product.creditsPerPeriod}
                <span> credits</span>
              </p>
              <p className="landing-plans__price">{formatPrice(product)}</p>
              <p className="landing-plans__unit">{formatUnitPrice(product)}</p>
              <p className="landing-plans__description">{describe(product)}</p>
              <button
                type="button"
                className="landing-plans__select"
                disabled={pending !== null}
                aria-describedby={!adult && promptedProduct ? 'landing-plans-age-note' : undefined}
                onClick={() => buy(product)}
              >
                {pending === product.id ? m.common_plan_redirecting() : m.common_plan_buy()}
              </button>
            </article>
          );
        })}
      </div>
      <div className="landing-plans__details" id="landing-plans-age-note">
        <p>Generation requires an adult user and permission to use any uploaded images. Purchases continue to Waffo’s hosted checkout.</p>
        <p>{m.common_pay_fine()} <Link to="/refunds" target="_blank" rel="noopener">{m.common_pay_refund_policy()}</Link></p>
        {!page && (
          <div className="landing-plans__links">
            <Link to="/pose-generator" hash="create">Try the AI pose generator first →</Link>
            <Link to="/pricing">View pricing page →</Link>
          </div>
        )}
      </div>
      {error && <p className="landing-plans__error" role="alert">{error}</p>}
    </section>
  );
}
