import { createFileRoute } from '@tanstack/react-router';
import { core } from '~/core.server';
import { parseGaCookies } from '~/lib/ga4-attribution';
import { orderAnalytics } from '~/site/schema';

export async function handleCheckoutPost(request: Request): Promise<Response> {
  const { clientId, sessionId } = parseGaCookies(request.headers.get('cookie'));
  const response = await core.billing.checkout(request);
  if (response.ok && (clientId || sessionId)) {
    try {
      const payload = (await response.clone().json()) as { orderId?: unknown };
      if (typeof payload.orderId === 'string' && payload.orderId) {
        await core.db
          .insert(orderAnalytics)
          .values({
            orderId: payload.orderId,
            gaClientId: clientId,
            gaSessionId: sessionId,
            createdAt: Date.now(),
          })
          .onConflictDoNothing();
      }
    } catch (error) {
      core.log('order analytics capture failed', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return response;
}

export const Route = createFileRoute('/api/billing/checkout')({
  server: { handlers: { POST: ({ request }) => handleCheckoutPost(request) } },
});
