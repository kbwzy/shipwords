export type CheckoutSource = 'section' | 'pricing_page' | 'pricing_section' | 'dialog' | 'pose_continuation';

export function trackCheckoutStart(source: CheckoutSource): void {
  sendBillingEvent('checkout_start', { source });
}

type PoseCheckoutStep = 'checkout_login_prompted' | 'checkout_login_completed' | 'checkout_created' | 'checkout_create_failed';

export function trackPoseStarterCheckout(step: PoseCheckoutStep): void {
  sendBillingEvent(step, { source: 'pose_continuation', pack: 'starter' });
}

const confirmedOrders = new Set<string>();

export function trackPaymentConfirmed(order: string): void {
  if (typeof window === 'undefined' || confirmedOrders.has(order)) return;
  const key = `aipose:payment-confirmed:${order}`;
  try {
    if (window.localStorage.getItem(key)) return;
  } catch {
    // Still deduplicate within the page if persistent storage is blocked.
  }
  // Keep the order local and strip the return query from GA4's default URL.
  if (sendBillingEvent('payment_confirmed', { page_location: `${window.location.origin}/billing/return` })) {
    confirmedOrders.add(order);
    try { window.localStorage.setItem(key, '1'); } catch { /* Storage is optional. */ }
  }
}

function sendBillingEvent(name: 'checkout_start' | 'payment_confirmed' | PoseCheckoutStep, params: Record<string, string>): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const gtag = (window as Window & { gtag?: (command: 'event', event: string, params: Record<string, string>) => void }).gtag;
    if (!gtag) return false;
    gtag('event', name, params);
    return true;
  } catch {
    // Analytics must never interrupt checkout or payment confirmation.
    return false;
  }
}
