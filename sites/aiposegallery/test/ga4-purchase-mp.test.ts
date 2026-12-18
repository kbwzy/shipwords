import { env } from 'cloudflare:test';
import type { PaymentGrantedEvent } from '@shipwords/core/billing/handlers';
import { createDb } from '@shipwords/core/db/client';
import type { CoreEnv } from '@shipwords/core/env';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import site from '../site.config';
import { parseGaCookies } from '../src/lib/ga4-attribution';
import { sendGa4Purchase } from '../src/lib/ga4-mp.server';
import { orderAnalytics } from '../src/site/schema';

const coreStub = vi.hoisted(() => ({
  checkout: vi.fn<(request: Request) => Promise<Response>>(),
  log: vi.fn(),
  db: null as unknown as ReturnType<typeof createDb>,
}));

vi.mock('~/core.server', () => ({
  core: {
    get db() {
      return coreStub.db;
    },
    log: coreStub.log,
    billing: {
      checkout: coreStub.checkout,
    },
  },
}));

import { handleCheckoutPost } from '../src/routes/api/billing/checkout';

const realDb = createDb(env.DB);
const measurementId = site.analytics?.ga4 ?? 'G-9YRWPVK12E';
const sessionCookieName = `_ga_${measurementId.replace(/^G-/, '')}`;

function baseEvent(overrides: Partial<PaymentGrantedEvent> = {}): PaymentGrantedEvent {
  return {
    provider: 'waffo',
    paymentRef: 'pay_mp_1',
    orderId: 'ord_mp_1',
    userId: 'user_mp_1',
    productId: 'pack_15',
    amount: 1199,
    currency: 'usd',
    paidAt: 1_700_000_000_000,
    ...overrides,
  };
}

function mpEnv(secret?: string): CoreEnv {
  return {
    DB: env.DB,
    EMAIL: {} as SendEmail,
    EMAIL_FROM: 'noreply@example.com',
    BETTER_AUTH_SECRET: 'test-secret',
    RECAPTCHA_SITE_KEY: 'test-key',
    RECAPTCHA_PROJECT_ID: 'test-project',
    RECAPTCHA_API_KEY: 'test-api-key',
    GUEST_COOKIE_SECRET: 'test-guest-secret',
    ...(secret !== undefined ? { GA4_MP_API_SECRET: secret } : {}),
  };
}

describe('parseGaCookies', () => {
  it('parses valid _ga and site session cookies', () => {
    const header = `session=abc; _ga=GA1.1.1234567890.1700000000; ${sessionCookieName}=GS1.1.1700000123.2.1.1700000200.0.0.0`;
    expect(parseGaCookies(header)).toEqual({
      clientId: '1234567890.1700000000',
      sessionId: '1700000123',
    });
  });

  it('returns nulls for missing or unrelated cookies', () => {
    expect(parseGaCookies(null)).toEqual({ clientId: null, sessionId: null });
    expect(parseGaCookies('')).toEqual({ clientId: null, sessionId: null });
    expect(parseGaCookies('theme=dark; auth=xyz')).toEqual({ clientId: null, sessionId: null });
  });

  it('tolerates malformed and non-matching cookie values without throwing', () => {
    expect(
      parseGaCookies(
        `_ga=GA1.1.notdigits.1700000000; ${sessionCookieName}=GS1.1.12345.1; _ga_BAD=%ZZ%invalid`,
      ),
    ).toEqual({ clientId: null, sessionId: null });
    expect(parseGaCookies(`_ga=bad; ${sessionCookieName}=GS1.1.12345.1`)).toEqual({
      clientId: null,
      sessionId: null,
    });
    expect(parseGaCookies(`_ga=bad; ${sessionCookieName}=GS2.1.s12345$o1`)).toEqual({
      clientId: null,
      sessionId: null,
    });
    expect(parseGaCookies(`_ga=bad; ${sessionCookieName}=GS2.1.o23$s1797566493`)).toEqual({
      clientId: null,
      sessionId: null,
    });
  });

  it('parses GS2 session cookies (current GA4 format)', () => {
    const header = `_ga=GA1.1.911056250.1794134826; ${sessionCookieName}=GS2.1.s1797566493$o23$g1$t1797566638$j60$l0$h0`;
    expect(parseGaCookies(header)).toEqual({
      clientId: '911056250.1794134826',
      sessionId: '1797566493',
    });
  });

  it('decodes URL-encoded cookie values', () => {
    const encodedGa = encodeURIComponent('GA1.2.987654321.1700000000').replaceAll('.', '%2E');
    const encodedGs = 'GS1%2E1%2E1700000999%2E1%2E1';
    expect(parseGaCookies(`_ga=${encodedGa}; ${sessionCookieName}=${encodedGs}`)).toEqual({
      clientId: '987654321.1700000000',
      sessionId: '1700000999',
    });
  });

  it('falls back to another _ga_* GS1 cookie when the site-specific cookie is absent', () => {
    expect(
      parseGaCookies('_ga=GA1.1.111222333.1700000000; _ga_OTHER123=GS1.1.1700000888.1.0.1700000888.0.0.0'),
    ).toEqual({
      clientId: '111222333.1700000000',
      sessionId: '1700000888',
    });
  });

  it('prefers the site-specific session cookie over other _ga_* cookies', () => {
    expect(
      parseGaCookies(
        `_ga=GA1.1.111222333.1700000000; _ga_OTHER=GS1.1.1700000111.1.0; ${sessionCookieName}=GS1.1.1700000222.1.0`,
      ),
    ).toEqual({
      clientId: '111222333.1700000000',
      sessionId: '1700000222',
    });
  });
});

describe('sendGa4Purchase', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('posts the expected Measurement Protocol payload when secret and attribution exist', async () => {
    const orderId = `ord_send_${crypto.randomUUID()}`;
    await realDb.insert(orderAnalytics).values({
      orderId,
      gaClientId: '123456789.1700000000',
      gaSessionId: '1700000555',
      createdAt: Date.now(),
    });
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await sendGa4Purchase(baseEvent({ orderId, amount: 899, currency: 'usd', productId: 'pack_15' }), {
      db: realDb,
      env: mpEnv('secret+with/chars'),
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurementId)}&api_secret=secret%2Bwith%2Fchars`,
    );
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const body = JSON.parse(String(init.body));
    expect(body).toEqual({
      client_id: '123456789.1700000000',
      events: [
        {
          name: 'purchase',
          params: {
            transaction_id: orderId,
            value: 8.99,
            currency: 'USD',
            items: [
              {
                item_id: 'pack_15',
                item_name: 'Studio',
                price: 8.99,
                quantity: 1,
              },
            ],
            session_id: '1700000555',
            engagement_time_msec: 1,
          },
        },
      ],
    });
    expect(body.timestamp_micros).toBeUndefined();
  });

  it('falls back to productId as item_name when product is not in site config', async () => {
    const orderId = `ord_unknown_prod_${crypto.randomUUID()}`;
    await realDb.insert(orderAnalytics).values({
      orderId,
      gaClientId: '123456789.1700000000',
      gaSessionId: '1700000666',
      createdAt: Date.now(),
    });
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await sendGa4Purchase(baseEvent({ orderId, productId: 'pack_custom', amount: 1500, currency: 'eur' }), {
      db: realDb,
      env: mpEnv('test-secret'),
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.events[0].params.currency).toBe('EUR');
    expect(body.events[0].params.items[0]).toEqual({
      item_id: 'pack_custom',
      item_name: 'pack_custom',
      price: 15,
      quantity: 1,
    });
  });

  it('skips when secret, orderId, order_analytics row, client_id, or session_id is missing', async () => {
    const fullOrderId = `ord_full_${crypto.randomUUID()}`;
    const noSessionOrderId = `ord_nosess_${crypto.randomUUID()}`;
    const noClientOrderId = `ord_nocli_${crypto.randomUUID()}`;
    await realDb.insert(orderAnalytics).values([
      { orderId: fullOrderId, gaClientId: '1.2', gaSessionId: '1700000000', createdAt: Date.now() },
      { orderId: noSessionOrderId, gaClientId: '1.2', gaSessionId: null, createdAt: Date.now() },
      { orderId: noClientOrderId, gaClientId: null, gaSessionId: '1700000000', createdAt: Date.now() },
    ]);

    await sendGa4Purchase(baseEvent({ orderId: fullOrderId }), { db: realDb, env: mpEnv(undefined) });
    await sendGa4Purchase(baseEvent({ orderId: '' }), { db: realDb, env: mpEnv('') });
    await sendGa4Purchase(baseEvent({ orderId: null }), { db: realDb, env: mpEnv('test-secret') });
    await sendGa4Purchase(baseEvent({ orderId: 'ord_missing_row' }), {
      db: realDb,
      env: mpEnv('test-secret'),
    });
    await sendGa4Purchase(baseEvent({ orderId: noSessionOrderId }), {
      db: realDb,
      env: mpEnv('test-secret'),
    });
    await sendGa4Purchase(baseEvent({ orderId: noClientOrderId }), { db: realDb, env: mpEnv('test-secret') });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never throws or logs secrets on fetch rejection or non-ok status', async () => {
    const orderId = `ord_fail_${crypto.randomUUID()}`;
    await realDb.insert(orderAnalytics).values({
      orderId,
      gaClientId: '123.456',
      gaSessionId: '1700000777',
      createdAt: Date.now(),
    });
    const secret = 'do-not-log-this-secret';
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    fetchMock.mockResolvedValueOnce(new Response('bad', { status: 403 }));
    await expect(
      sendGa4Purchase(baseEvent({ orderId }), { db: realDb, env: mpEnv(secret) }),
    ).resolves.toBeUndefined();

    fetchMock.mockRejectedValueOnce(new Error(`network error for https://example.com?api_secret=${secret}`));
    await expect(
      sendGa4Purchase(baseEvent({ orderId }), { db: realDb, env: mpEnv(secret) }),
    ).resolves.toBeUndefined();

    expect(logSpy).toHaveBeenCalledTimes(2);
    for (const call of logSpy.mock.calls) {
      const text = String(call[0]);
      expect(text).not.toContain(secret);
      expect(text).not.toContain('google-analytics.com');
    }
  });
});

describe('checkout route order analytics capture', () => {
  beforeEach(() => {
    coreStub.checkout.mockReset();
    coreStub.log.mockReset();
    coreStub.db = realDb;
  });

  it('persists order_analytics on successful checkout with GA cookies', async () => {
    const orderId = `ord_checkout_${crypto.randomUUID()}`;
    const payload = { url: 'https://pay.example/session', orderId };
    coreStub.checkout.mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const request = new Request('https://aiposegallery.com/api/billing/checkout', {
      method: 'POST',
      headers: {
        cookie: `_ga=GA1.1.555666777.1700000000; ${sessionCookieName}=GS1.1.1700001234.1.1.1700001234.0.0.0`,
      },
      body: JSON.stringify({ productId: 'pack_15' }),
    });

    const response = await handleCheckoutPost(request);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(payload);

    const [row] = await realDb.select().from(orderAnalytics).where(eq(orderAnalytics.orderId, orderId));
    expect(row).toMatchObject({
      orderId,
      gaClientId: '555666777.1700000000',
      gaSessionId: '1700001234',
    });
    expect(row?.createdAt).toBeTypeOf('number');
  });

  it('returns checkout response unchanged when cookies are missing or checkout fails', async () => {
    const orderId = `ord_nocookie_${crypto.randomUUID()}`;
    coreStub.checkout.mockResolvedValueOnce(
      new Response(JSON.stringify({ url: 'https://pay.example/s', orderId }), { status: 200 }),
    );
    const noCookieResponse = await handleCheckoutPost(
      new Request('https://aiposegallery.com/api/billing/checkout', { method: 'POST' }),
    );
    expect(noCookieResponse.status).toBe(200);
    expect(await noCookieResponse.json()).toEqual({ url: 'https://pay.example/s', orderId });
    const rows = await realDb.select().from(orderAnalytics).where(eq(orderAnalytics.orderId, orderId));
    expect(rows).toHaveLength(0);

    coreStub.checkout.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 }),
    );
    const failedResponse = await handleCheckoutPost(
      new Request('https://aiposegallery.com/api/billing/checkout', {
        method: 'POST',
        headers: { cookie: `_ga=GA1.1.1.2; ${sessionCookieName}=GS1.1.1700001234.1.1` },
      }),
    );
    expect(failedResponse.status).toBe(401);
    expect(await failedResponse.json()).toEqual({ error: 'unauthorized' });
  });

  it('swallows order_analytics insert failures without altering the checkout response', async () => {
    const orderId = `ord_dbfail_${crypto.randomUUID()}`;
    const payload = { url: 'https://pay.example/dbfail', orderId };
    coreStub.checkout.mockResolvedValueOnce(new Response(JSON.stringify(payload), { status: 200 }));
    coreStub.db = {
      insert: () => ({
        values: () => ({
          onConflictDoNothing: () => Promise.reject(new Error('D1 temporarily unavailable')),
        }),
      }),
    } as unknown as ReturnType<typeof createDb>;

    const response = await handleCheckoutPost(
      new Request('https://aiposegallery.com/api/billing/checkout', {
        method: 'POST',
        headers: {
          cookie: `_ga=GA1.1.999888777.1700000000; ${sessionCookieName}=GS1.1.1700004321.1.1`,
        },
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(payload);
    expect(coreStub.log).toHaveBeenCalledWith('order analytics capture failed', {
      error: 'D1 temporarily unavailable',
    });
  });
});
