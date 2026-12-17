import site from '../../site.config';

export type CheckoutSource = 'section' | 'pricing_page' | 'pricing_section' | 'dialog' | 'pose_continuation';

export function trackCheckoutStart(source: CheckoutSource): void {
  sendBillingEvent('checkout_start', { source });
}

type PoseCheckoutStep = 'checkout_login_prompted' | 'checkout_login_completed' | 'checkout_created' | 'checkout_create_failed';

export function trackPoseStarterCheckout(step: PoseCheckoutStep): void {
  sendBillingEvent(step, { source: 'pose_continuation', pack: 'starter' });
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

type BillingEventName = 'checkout_start' | 'payment_confirmed' | 'purchase' | PoseCheckoutStep;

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
