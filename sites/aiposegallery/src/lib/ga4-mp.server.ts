import type { PaymentGrantedEvent } from '@shipwords/core/billing/handlers';
import type { Db } from '@shipwords/core/db/client';
import type { CoreEnv } from '@shipwords/core/env';
import { eq } from 'drizzle-orm';
import site from '../../site.config';
import { orderAnalytics } from '../site/schema';

const MP_ENDPOINT = 'https://www.google-analytics.com/mp/collect';
const MP_TIMEOUT_MS = 3000;

/** Sends a GA4 Measurement Protocol purchase event when both client_id and session_id were captured at checkout. */
export async function sendGa4Purchase(
  event: PaymentGrantedEvent,
  deps: { db: Db; env: CoreEnv },
): Promise<void> {
  const measurementId = site.analytics?.ga4;
  const apiSecret = deps.env.GA4_MP_API_SECRET;
  if (!measurementId || !apiSecret || !event.orderId) return;

  try {
    const [row] = await deps.db
      .select({
        gaClientId: orderAnalytics.gaClientId,
        gaSessionId: orderAnalytics.gaSessionId,
      })
      .from(orderAnalytics)
      .where(eq(orderAnalytics.orderId, event.orderId))
      .limit(1);

    if (!row?.gaClientId || !row?.gaSessionId) return;

    const value = Math.round(event.amount) / 100;
    const itemName = site.products.find((product) => product.id === event.productId)?.name ?? event.productId;
    const url = `${MP_ENDPOINT}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: row.gaClientId,
        events: [
          {
            name: 'purchase',
            params: {
              transaction_id: event.orderId,
              value,
              currency: event.currency.toUpperCase(),
              items: [
                {
                  item_id: event.productId,
                  item_name: itemName,
                  price: value,
                  quantity: 1,
                },
              ],
              session_id: row.gaSessionId,
              engagement_time_msec: 1,
            },
          },
        ],
      }),
      signal: AbortSignal.timeout(MP_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.log(
        JSON.stringify({
          level: 'warn',
          message: 'ga4 mp purchase non-ok',
          orderId: event.orderId,
          paymentRef: event.paymentRef,
          status: response.status,
        }),
      );
    }
  } catch {
    console.log(
      JSON.stringify({
        level: 'warn',
        message: 'ga4 mp purchase failed',
        orderId: event.orderId,
        paymentRef: event.paymentRef,
        status: 'error',
      }),
    );
  }
}
