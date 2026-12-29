import { postJson } from '@shipwords/core/react/account';
import type { Product } from '@shipwords/core/site';
import { getRouteApi, Link } from '@tanstack/react-router';
import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { authClient } from '~/lib/auth';
import { type CheckoutSource, trackCheckoutStart, trackCheckoutStep, trackPricingOpen } from '~/lib/billing-analytics';
import { track } from '~/lib/track';
import { m } from '~/paraglide/messages.js';
import { openSignIn } from '~/site/sign-in';
import { useSiteCheckout } from '~/site/use-checkout';
import site from '../../site.config';

const OPEN_EVENT = 'site:pricing';
/** Default checkout destination for the site's existing buy buttons. */
export const RESUME_PATH = '/pose-generator#create';

type PricingOptions = { poseId?: string };

export function openPricing(source: string, options?: PricingOptions) {
  track('pricing_open', { source });
  trackPricingOpen(source);
  const pose = options?.poseId;
  const search = pose && /^[a-z0-9-]+$/.test(pose) ? `?${new URLSearchParams({ pose })}` : '';
  const returnPath = source === 'pose_continuation' ? `/pose-generator${search}#create` : undefined;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: returnPath }));
}

export function formatPrice(product: Product) {
  const amount = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: product.price.currency,
  }).format(product.price.amount / 100);
  return product.kind === 'subscription' ? `${amount}/${product.interval}` : amount;
}

export function formatUnitPrice(product: Product) {
  const credits = product.kind === 'credits' ? product.credits : product.creditsPerPeriod;
  const perCredit = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: product.price.currency,
  }).format(product.price.amount / 100 / credits);
  return `${perCredit} / credit`;
}

function describe(product: Product) {
  if (product.kind === 'subscription') {
    return m.common_plan_subscription({
      credits: product.creditsPerPeriod.toLocaleString(),
      interval: product.interval,
    });
  }
  return product.expiresDays
    ? m.common_plan_credits_expiring({ credits: product.credits.toLocaleString(), days: product.expiresDays })
    : m.common_plan_credits({ credits: product.credits.toLocaleString() });
}

/** Link to pricing: opens the dialog with JS, falls back to the home pricing section without. */
export function PricingLink({
  className,
  source,
  children,
}: {
  className?: string;
  source: string;
  children: ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/useValidAnchor: with JS the click opens the dialog; without JS the href still reaches the home pricing section.
    <a
      href="/#pricing"
      className={className}
      onClick={(e: MouseEvent) => {
        e.preventDefault();
        openPricing(source);
      }}
    >
      {children}
    </a>
  );
}

const root = getRouteApi('__root__');

/** Plan cards and buy buttons; signed-out users sign in first, then go straight to checkout. */
export function Plans({
  heading: Heading = 'h3',
  source = 'section',
  poseReturnPath,
}: {
  heading?: 'h2' | 'h3';
  source?: CheckoutSource;
  poseReturnPath?: string;
}) {
  const config = root.useLoaderData() as unknown as { googleClientId?: string | null } | undefined;
  const session = authClient(config?.googleClientId ?? null).useSession();
  const { checkout, pending, error } = useSiteCheckout(source);
  const [posePending, setPosePending] = useState<string | null>(null);
  const [poseError, setPoseError] = useState<string | null>(null);
  const [checkoutLink, setCheckoutLink] = useState<string | null>(null);
  const poseCheckoutInFlight = useRef(false);
  const pendingProduct = pending ?? posePending;
  const checkoutError = error ?? poseError;

  async function checkoutForPose(productId: string, returnPath: string) {
    poseCheckoutInFlight.current = true;
    setPosePending(productId);
    setPoseError(null);
    setCheckoutLink(null);
    // Open during the buy gesture when possible. The original tab keeps the pose and inputs.
    const popup = window.open('', '_blank');
    if (popup) popup.opener = null;
    let created = false;
    try {
      const { url } = await postJson<{ url: string }>('/api/billing/checkout', { productId, returnPath });
      if (typeof url !== 'string' || !url.trim()) throw new Error('Checkout did not return a payment link.');
      created = true;
      trackCheckoutStep('checkout_created', source, productId);
      if (popup && !popup.closed) popup.location.replace(url);
      else setCheckoutLink(url);
    } catch (cause) {
      if (!created) trackCheckoutStep('checkout_create_failed', source, productId);
      popup?.close();
      setPoseError(cause instanceof Error ? cause.message : 'Checkout failed');
    } finally {
      poseCheckoutInFlight.current = false;
      setPosePending(null);
    }
  }

  function buy(productId: string) {
    const start = () => {
      if (poseCheckoutInFlight.current || pending !== null) return;
      trackCheckoutStart(source);
      track('checkout_start', { product: productId, source });
      if (poseReturnPath) void checkoutForPose(productId, poseReturnPath);
      else void checkout(productId, RESUME_PATH);
    };
    if (session.data) start();
    else {
      trackCheckoutStep('checkout_login_prompted', source, productId);
      openSignIn(() => {
        trackCheckoutStep('checkout_login_completed', source, productId);
        start();
      }, 'checkout');
    }
  }

  useEffect(() => {
    if (checkoutError) track('checkout_failed');
  }, [checkoutError]);

  return (
    <>
      {poseReturnPath && (
        <p>
          Start with 5 image generations in the Starter pack. Checkout opens in a separate tab so you can keep
          working here.
        </p>
      )}
      <div className="plans">
        {site.products.map((product) => {
          const featured = product.id === 'pack_15';
          const starterEntry = product.id === 'pack_5';
          return (
            <article key={product.id} className={`plan${featured ? ' plan--featured' : ''}`}>
              {featured && <span className="plan-badge">MOST POPULAR</span>}
              {starterEntry && <span className="plan-badge plan-badge--entry">START HERE</span>}
              <Heading>{product.name}</Heading>
              <p className="price">{formatPrice(product)}</p>
              <p className="plan-unit">{formatUnitPrice(product)}</p>
              <p>{describe(product)}</p>
              {starterEntry && (
                <p className="plan-entry-note">
                  Lowest-price entry pack — the one shown after your free generations.
                </p>
              )}
              <button
                type="button"
                className="primary"
                disabled={pendingProduct !== null}
                onClick={() => buy(product.id)}
              >
                {pendingProduct === product.id
                  ? m.common_plan_redirecting()
                  : product.kind === 'subscription'
                    ? m.common_plan_subscribe()
                    : m.common_plan_buy()}
              </button>
            </article>
          );
        })}
      </div>
      {checkoutError && (
        <p className="error" role="alert">
          {checkoutError}
        </p>
      )}
      {checkoutLink && (
        <p className="checkout-fallback" role="status">
          <strong>Your browser blocked the checkout window.</strong>
          <a href={checkoutLink} target="_blank" rel="noopener noreferrer">
            Open secure checkout in a new tab →
          </a>
        </p>
      )}
      <p className="muted">
        {m.common_pay_fine()} {/* Opens in a new tab so the dialog and generator input are kept. */}
        <Link to="/refunds" target="_blank" rel="noopener">
          {m.common_pay_refund_policy()}
        </Link>
      </p>
    </>
  );
}

export function PricingDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [poseReturnPath, setPoseReturnPath] = useState<string>();

  useEffect(() => {
    const onOpen = (event: Event) => {
      setPoseReturnPath((event as CustomEvent<string | undefined>).detail);
      if (dialog.current && !dialog.current.open) dialog.current.showModal();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  function close() {
    dialog.current?.close();
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: clicking the backdrop is a mouse shortcut; keyboards close with native Esc.
    <dialog
      ref={dialog}
      className="dialog pricing-dialog"
      aria-labelledby="pricing-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <button type="button" className="dialog-close" aria-label={m.common_close()} onClick={close}>
        ×
      </button>
      <h2 id="pricing-title">{m.common_pricing_dialog_title()}</h2>
      <Plans
        key={poseReturnPath ?? 'dialog'}
        source={poseReturnPath ? 'pose_continuation' : 'dialog'}
        poseReturnPath={poseReturnPath}
      />
    </dialog>
  );
}
