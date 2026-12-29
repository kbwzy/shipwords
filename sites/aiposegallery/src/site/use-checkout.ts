import { postJson } from '@shipwords/core/react/account';
import { useCallback, useState } from 'react';
import { type CheckoutSource, trackCheckoutStep } from '~/lib/billing-analytics';

/**
 * Site-local checkout hook for the generic (non-pose) pricing paths.
 * Keeps the same request, redirect, pending and error behavior as the core
 * useCheckout, and reports GA4 checkout_created / checkout_create_failed.
 * Pose continuation keeps its own popup checkout in Plans and must not use this hook.
 */
export function useSiteCheckout(source: CheckoutSource) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const checkout = useCallback(
    async (productId: string, returnPath?: string) => {
      setPending(productId);
      setError(null);
      let created = false;
      try {
        const { url } = await postJson<{ url: string }>('/api/billing/checkout', { productId, returnPath });
        created = true;
        trackCheckoutStep('checkout_created', source, productId);
        window.location.assign(url);
      } catch (e) {
        if (!created) trackCheckoutStep('checkout_create_failed', source, productId);
        setError(e instanceof Error ? e.message : 'Checkout failed');
        setPending(null);
      }
    },
    [source],
  );
  return { checkout, pending, error };
}
