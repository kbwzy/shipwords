import site from '../../site.config';

export type CheckoutSource = 'section' | 'pricing_page' | 'pricing_section' | 'dialog' | 'pose_continuation';
export type NormalizedCheckoutSource = CheckoutSource | 'other';
export type CheckoutPack = 'starter' | 'studio' | 'pro' | 'other';
export type PricingOpenSource =
  | 'pose_continuation'
  | 'account'
  | 'dialog'
  | 'section'
  | 'pricing_page'
  | 'pricing_section'
  | 'other';
export type SignInOpenSource = 'nav' | 'checkout' | 'other';
export type SignInMethod = 'google' | 'email';

export const ALLOWED_CHECKOUT_SOURCES: ReadonlySet<string> = new Set<CheckoutSource>([
  'section',
  'pricing_page',
  'pricing_section',
  'dialog',
  'pose_continuation',
]);

export const ALLOWED_PRICING_OPEN_SOURCES: ReadonlySet<string> = new Set([
  'pose_continuation',
  'account',
  'dialog',
  'section',
  'pricing_page',
  'pricing_section',
]);

export const ALLOWED_SIGN_IN_OPEN_SOURCES: ReadonlySet<string> = new Set(['nav', 'checkout']);

const ALLOWED_SIGN_IN_METHODS: ReadonlySet<string> = new Set<SignInMethod>(['google', 'email']);

const PACK_BY_PRODUCT_ID = new Map<string, Exclude<CheckoutPack, 'other'>>([
  ['pack_5', 'starter'],
  ['pack_15', 'studio'],
  ['pack_40', 'pro'],
]);

export function normalizeCheckoutSource(source: unknown): NormalizedCheckoutSource {
  return typeof source === 'string' && ALLOWED_CHECKOUT_SOURCES.has(source) ? (source as CheckoutSource) : 'other';
}

export function normalizeCheckoutPack(productId: unknown): CheckoutPack {
  return typeof productId === 'string' ? (PACK_BY_PRODUCT_ID.get(productId) ?? 'other') : 'other';
}

export function normalizePricingOpenSource(source: unknown): PricingOpenSource {
  return typeof source === 'string' && ALLOWED_PRICING_OPEN_SOURCES.has(source)
    ? (source as PricingOpenSource)
    : 'other';
}

export function normalizeSignInOpenSource(source: unknown): SignInOpenSource {
  return typeof source === 'string' && ALLOWED_SIGN_IN_OPEN_SOURCES.has(source)
    ? (source as SignInOpenSource)
    : 'other';
}

export function trackPricingOpen(source: unknown): void {
  sendBillingEvent('pricing_open', { source: normalizePricingOpenSource(source) });
}

export function trackSignInOpen(source: unknown): void {
  sendBillingEvent('sign_in_open', { source: normalizeSignInOpenSource(source) });
}

export function trackSignInResult(ok: boolean, method: SignInMethod): void {
  if (!ALLOWED_SIGN_IN_METHODS.has(method)) return;
  sendBillingEvent(ok ? 'sign_in' : 'sign_in_failed', { method });
}

export function trackCheckoutStart(source: CheckoutSource): void {
  sendBillingEvent('checkout_start', { source: normalizeCheckoutSource(source) });
}

export type CheckoutFunnelStep =
  | 'checkout_login_prompted'
  | 'checkout_login_completed'
  | 'checkout_created'
  | 'checkout_create_failed';

export function trackCheckoutStep(step: CheckoutFunnelStep, source: CheckoutSource | string, productId: string): void {
  sendBillingEvent(step, {
    source: normalizeCheckoutSource(source),
    pack: normalizeCheckoutPack(productId),
  });
}

export function trackPoseStarterCheckout(step: CheckoutFunnelStep): void {
  trackCheckoutStep(step, 'pose_continuation', 'pack_5');
}

export interface PurchaseOrder {
  id: string;
  productId: string;
  amount: number;
  currency: string;
  amountPaid?: number | null;
}

const confirmedOrders = new Set<string>();
const purchasedOrders = new Set<string>();

export function trackPaymentConfirmed(order: string): void {
  sendOncePerOrder(confirmedOrders, `aipose:payment-confirmed:${order}`, order, 'payment_confirmed', () => ({
    page_location: `${window.location.origin}/billing/return`,
  }));
}

/** Sends a GA4 ecommerce purchase event once per confirmed order using actual paid amount. */
export function trackPurchase(order: PurchaseOrder): void {
  sendOncePerOrder(purchasedOrders, `aipose:purchase:${order.id}`, order.id, 'purchase', () => {
    const value = Math.round(order.amountPaid ?? order.amount) / 100;
    const itemName = site.products.find((product) => product.id === order.productId)?.name ?? order.productId;
    return {
      transaction_id: order.id,
      value,
      currency: order.currency.toUpperCase(),
      items: [
        {
          item_id: order.productId,
          item_name: itemName,
          price: value,
          quantity: 1,
        },
      ],
      page_location: `${window.location.origin}/billing/return`,
    };
  });
}

function sendOncePerOrder(
  sent: Set<string>,
  storageKey: string,
  orderId: string,
  eventName: 'payment_confirmed' | 'purchase',
  buildParams: () => Record<string, unknown>,
): void {
  if (typeof window === 'undefined' || !orderId || sent.has(orderId)) return;
  try {
    if (window.localStorage.getItem(storageKey)) return;
  } catch {
    // Still deduplicate within the page if persistent storage is blocked.
  }
  let params: Record<string, unknown>;
  try {
    params = buildParams();
  } catch {
    // Analytics must never interrupt checkout or payment confirmation.
    return;
  }
  // Keep the order local and strip the return query from GA4's default URL.
  if (sendBillingEvent(eventName, params)) {
    sent.add(orderId);
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      /* Storage is optional. */
    }
  }
}

type BillingEventName =
  | 'pricing_open'
  | 'sign_in_open'
  | 'sign_in'
  | 'sign_in_failed'
  | 'checkout_start'
  | 'payment_confirmed'
  | 'purchase'
  | CheckoutFunnelStep;

function sendBillingEvent(name: BillingEventName, params: Record<string, unknown>): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const gtag = (window as Window & { gtag?: (command: 'event', event: string, params: Record<string, unknown>) => void }).gtag;
    if (!gtag) return false;
    gtag('event', name, params);
    return true;
  } catch {
    // Analytics must never interrupt checkout or payment confirmation.
    return false;
  }
}
