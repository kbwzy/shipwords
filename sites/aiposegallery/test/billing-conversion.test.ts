import { analyticsScripts } from '@shipwords/core/analytics';
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const billing = vi.hoisted(() => ({
  checkout: vi.fn(),
  openSignIn: vi.fn(),
  paid: vi.fn(),
  refresh: vi.fn(),
  postJson: vi.fn(),
  signedIn: true,
  search: { order: 'test-order', next: '/pose-generator#create' },
}));

vi.mock('@shipwords/core/react/account', () => ({
  useCheckout: () => ({ checkout: billing.checkout, pending: null, error: null }),
  postJson: billing.postJson,
  useAccount: () => ({ data: null, refresh: billing.refresh }),
  waitForOrder: billing.paid,
}));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: object) => ({ options, useSearch: () => billing.search }),
  getRouteApi: () => ({ useLoaderData: () => ({}) }),
  Link: 'a',
}));
vi.mock('~/lib/auth', () => ({ authClient: () => ({ useSession: () => ({ data: billing.signedIn }) }) }));
vi.mock('~/site/sign-in', () => ({ openSignIn: billing.openSignIn }));
vi.mock('~/lib/track', () => ({ track: vi.fn() }));

import { Route as BillingReturn } from '../src/routes/billing/return';
import { Route as PricingPage } from '../src/routes/pricing';
import { LandingPlans } from '../src/site/landing-plans';
import { openPricing, Plans, PricingDialog } from '../src/site/pricing';

const gtag = vi.fn();
const assign = vi.fn();
const fetchMock = vi.fn();
const storage = new Map<string, string>();
let app: ReactTestRenderer | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  storage.clear();
  billing.signedIn = true;
  billing.search = { order: 'test-order', next: '/pose-generator#create' };
  fetchMock.mockReset();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('window', {
    gtag,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    location: { origin: 'https://example.test', assign },
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
});

afterEach(async () => {
  vi.useRealTimers();
  if (app) await act(() => app!.unmount());
  app = undefined;
  vi.unstubAllGlobals();
});

function runGa4Config(href: string) {
  const scripts = analyticsScripts(
    { analytics: { ga4: 'G-AIPOSE' } } as Parameters<typeof analyticsScripts>[0],
    { stripBillingReturnQuery: true },
  );
  const inline = scripts.find((script) => typeof script.children === 'string')?.children as string;
  const calls: unknown[][] = [];
  const location = new URL(href);
  new Function('window', 'dataLayer', 'Date', inline)({ location }, calls, Date);
  return [...(calls.find((call) => call[0] === 'config') ?? [])];
}

it('leaves GA4 initialization unchanged for sites that do not opt in', () => {
  const scripts = analyticsScripts({ analytics: { ga4: 'G-AIPOSE' } } as Parameters<
    typeof analyticsScripts
  >[0]);
  const inline = scripts.find((script) => typeof script.children === 'string')?.children as string;
  expect(inline).toContain("gtag('config','G-AIPOSE');");
  expect(inline).not.toContain('page_location');
});

it('strips order and return queries from the automatic GA4 page view on billing return', () => {
  const config = runGa4Config('https://aiposegallery.com/billing/return?order=secret&next=%2Fpose-generator');
  expect(config).toEqual([
    'config',
    'G-AIPOSE',
    { page_location: 'https://aiposegallery.com/billing/return' },
  ]);
});

it('keeps the complete page URL for GA4 outside billing return', () => {
  const config = runGa4Config('https://aiposegallery.com/poses/tree-pose?view=side#details');
  expect(config).toEqual([
    'config',
    'G-AIPOSE',
    { page_location: 'https://aiposegallery.com/poses/tree-pose?view=side#details' },
  ]);
});

it.each([
  [PricingPage.options.component!, 'pricing_page'],
  [LandingPlans, 'pricing_section'],
] as const)('measures %s checkout only when its authenticated action runs', async (Component, source) => {
  billing.signedIn = false;
  await act(() => {
    app = create(createElement(Component));
  });
  const ageGate = app!.root.findByType('input');
  await act(() => ageGate.props.onChange({ target: { checked: true } }));
  await act(() => app!.root.findAllByType('button')[0].props.onClick());
  expect(gtag).not.toHaveBeenCalled();
  expect(billing.checkout).not.toHaveBeenCalled();
  expect(billing.openSignIn).toHaveBeenCalledOnce();

  await act(() => billing.openSignIn.mock.calls[0][0]());
  expect(billing.checkout).toHaveBeenCalledOnce();
  expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'checkout_start', { source });
});

it.each([
  [PricingPage.options.component!, true],
  [LandingPlans, false],
] as const)(
  'enforces 18+ confirmation with inline prompt before checkout (%s)',
  async (Component, isPricingPage) => {
    await act(() => {
      app = create(createElement(Component));
    });
    const text = JSON.stringify(app!.toJSON());
    expect(text).toContain('MOST POPULAR');
    expect(text).toContain('$1.00 / credit');
    expect(text).toContain('$0.80 / credit');
    expect(text).toContain('$0.72 / credit');
    if (isPricingPage) {
      expect(text).not.toContain('Pick your');
      expect(text).not.toContain('View pricing page');
    } else {
      expect(text).toContain('Pick your');
      expect(text).toContain('View pricing page');
    }

    // Clicking Buy before confirming 18+ stays blocked and guides the user inline.
    await act(() => app!.root.findAllByType('button')[1].props.onClick());
    expect(billing.checkout).not.toHaveBeenCalled();
    expect(billing.openSignIn).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
    expect(JSON.stringify(app!.toJSON())).toContain('Confirm you are 18 or older above to buy');

    // Checking 18+ clears the warning and allows checkout on the next click.
    const ageGate = app!.root.findByType('input');
    await act(() => ageGate.props.onChange({ target: { checked: true } }));
    expect(JSON.stringify(app!.toJSON())).toContain('18+ confirmed');
    await act(() => app!.root.findAllByType('button')[1].props.onClick());
    expect(billing.checkout).toHaveBeenCalledExactlyOnceWith('pack_15', '/pose-generator#create');
  },
);

it('measures checkout through the standard pricing dialog', async () => {
  await act(() => {
    app = create(createElement(Plans, { source: 'dialog' }));
  });
  await act(() => app!.root.findAllByType('button')[0].props.onClick());
  expect(billing.checkout).toHaveBeenCalledOnce();
  expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'checkout_start', { source: 'dialog' });
});

it.each([true, false])(
  'preserves the generator tab during pose checkout (popup allowed: %s)',
  async (allowed) => {
    const checkoutUrl = 'https://checkout.example.test/session';
    const popupAssign = vi.fn();
    const popup = { opener: window, closed: false, location: { replace: popupAssign }, close: vi.fn() };
    const events = new EventTarget();
    Object.assign(window, {
      open: vi.fn(() => (allowed ? popup : null)),
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
      dispatchEvent: events.dispatchEvent.bind(events),
    });
    billing.postJson.mockResolvedValue({ url: checkoutUrl });
    await act(() => {
      app = create(createElement(PricingDialog), {
        createNodeMock: () => ({ showModal: vi.fn(), close: vi.fn() }),
      });
    });
    await act(() => openPricing('pose_continuation', { poseId: 'tree-pose' }));
    const buttons = app!.root.findAllByType('button');
    expect(app!.root.findAllByType('article')[0].findByType('h3').children).toEqual(['Starter']);
    await act(async () => {
      buttons[1].props.onClick();
    });
    expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
      productId: 'pack_5',
      returnPath: '/pose-generator?pose=tree-pose#create',
    });
    expect(gtag.mock.calls).toEqual([
      ['event', 'checkout_start', { source: 'pose_continuation' }],
      ['event', 'checkout_created', { source: 'pose_continuation', pack: 'starter' }],
    ]);
    expect(assign).not.toHaveBeenCalled();
    if (allowed) {
      expect(popup.opener).toBeNull();
      expect(popupAssign).toHaveBeenCalledExactlyOnceWith(checkoutUrl);
    } else {
      expect(app!.root.findByProps({ href: checkoutUrl }).props.target).toBe('_blank');
      expect(popupAssign).not.toHaveBeenCalled();
    }
  },
);

it('measures the Starter sign-in handoff separately from checkout creation', async () => {
  billing.signedIn = false;
  billing.postJson.mockRejectedValueOnce(new Error('Provider unavailable'));
  Object.assign(window, { open: vi.fn(() => null) });
  await act(() => {
    app = create(
      createElement(Plans, { source: 'pose_continuation', poseReturnPath: '/pose-generator#create' }),
    );
  });
  await act(() => app!.root.findAllByType('button')[0].props.onClick());
  const fields = { source: 'pose_continuation', pack: 'starter' };
  expect(gtag.mock.calls).toEqual([['event', 'checkout_login_prompted', fields]]);
  expect(billing.postJson).not.toHaveBeenCalled();
  await act(async () => {
    billing.openSignIn.mock.calls[0]![0]();
  });
  expect(gtag.mock.calls).toEqual([
    ['event', 'checkout_login_prompted', fields],
    ['event', 'checkout_login_completed', fields],
    ['event', 'checkout_start', { source: 'pose_continuation' }],
    ['event', 'checkout_create_failed', fields],
  ]);
});

function mockBillingOrders(
  orders: Array<{
    id: string;
    productId: string;
    amount: number;
    currency: string;
    status: string;
    amountPaid?: number;
  }>,
) {
  fetchMock.mockImplementation(async () => ({
    ok: true,
    json: async () => ({ orders }),
  }));
}

it('reports a server-confirmed payment once per order across return visits', async () => {
  let confirm: (status: 'paid') => void = () => undefined;
  billing.paid.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        confirm = resolve;
      }),
  );
  fetchMock.mockImplementation(async () => ({
    ok: true,
    json: async () => ({
      orders: [
        {
          id: billing.search.order,
          productId: 'pack_15',
          amount: 1199,
          currency: 'usd',
          status: 'paid',
          amountPaid: 1199,
        },
      ],
    }),
  }));
  await act(() => {
    app = create(createElement(BillingReturn.options.component!));
  });
  expect(billing.paid).toHaveBeenCalledExactlyOnceWith('test-order');
  expect(gtag).not.toHaveBeenCalled();

  await act(() => confirm('paid'));
  expect(app!.root.findByProps({ href: '/pose-generator#create' }).type).toBe('a');
  expect(billing.refresh).toHaveBeenCalledOnce();
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/billing/me');
  expect(gtag.mock.calls).toEqual([
    ['event', 'payment_confirmed', { page_location: 'https://example.test/billing/return' }],
    [
      'event',
      'purchase',
      {
        transaction_id: 'test-order',
        value: 11.99,
        currency: 'USD',
        items: [{ item_id: 'pack_15', item_name: 'Studio', price: 11.99, quantity: 1 }],
        page_location: 'https://example.test/billing/return',
      },
    ],
  ]);

  await act(() => app!.unmount());
  billing.paid.mockResolvedValue('paid');
  await act(() => {
    app = create(createElement(BillingReturn.options.component!));
  });
  expect(gtag).toHaveBeenCalledTimes(2);

  await act(() => app!.unmount());
  billing.search.order = 'other-test-order';
  await act(() => {
    app = create(createElement(BillingReturn.options.component!));
  });
  expect(gtag).toHaveBeenCalledTimes(4);
  expect(gtag.mock.calls[2]).toEqual([
    'event',
    'payment_confirmed',
    { page_location: 'https://example.test/billing/return' },
  ]);
  expect(gtag.mock.calls[3]).toEqual([
    'event',
    'purchase',
    {
      transaction_id: 'other-test-order',
      value: 11.99,
      currency: 'USD',
      items: [{ item_id: 'pack_15', item_name: 'Studio', price: 11.99, quantity: 1 }],
      page_location: 'https://example.test/billing/return',
    },
  ]);
});

it.each([
  {
    orderId: 'promo-order',
    productId: 'pack_15',
    itemName: 'Studio',
    amount: 1199,
    amountPaid: 899,
    currency: 'usd',
    expectedValue: 8.99,
    expectedCurrency: 'USD',
  },
  {
    orderId: 'zero-paid-order',
    productId: 'pack_5',
    itemName: 'Starter',
    amount: 499,
    amountPaid: 0,
    currency: 'eur',
    expectedValue: 0,
    expectedCurrency: 'EUR',
  },
  {
    orderId: 'unknown-pack-order',
    productId: 'pack_custom',
    itemName: 'pack_custom',
    amount: 1500,
    amountPaid: undefined,
    currency: 'gbp',
    expectedValue: 15,
    expectedCurrency: 'GBP',
  },
])(
  'tracks purchase using actual paid amount and uppercase currency (%s)',
  async ({ orderId, productId, itemName, amount, amountPaid, currency, expectedValue, expectedCurrency }) => {
    billing.search.order = orderId;
    billing.paid.mockResolvedValueOnce('paid');
    mockBillingOrders([{ id: orderId, productId, amount, currency, status: 'paid', amountPaid }]);

    await act(() => {
      app = create(createElement(BillingReturn.options.component!));
    });

    expect(gtag.mock.calls).toEqual([
      ['event', 'payment_confirmed', { page_location: 'https://example.test/billing/return' }],
      [
        'event',
        'purchase',
        {
          transaction_id: orderId,
          value: expectedValue,
          currency: expectedCurrency,
          items: [{ item_id: productId, item_name: itemName, price: expectedValue, quantity: 1 }],
          page_location: 'https://example.test/billing/return',
        },
      ],
    ]);
  },
);

it('dedupes purchase across page reloads via localStorage and fires for a new order', async () => {
  storage.set('aipose:payment-confirmed:stored-order', '1');
  storage.set('aipose:purchase:stored-order', '1');
  billing.search.order = 'stored-order';
  billing.paid.mockResolvedValue('paid');
  mockBillingOrders([
    {
      id: 'stored-order',
      productId: 'pack_5',
      amount: 499,
      currency: 'usd',
      status: 'paid',
      amountPaid: 499,
    },
    {
      id: 'fresh-order',
      productId: 'pack_40',
      amount: 2899,
      currency: 'usd',
      status: 'paid',
      amountPaid: 2899,
    },
  ]);

  await act(() => {
    app = create(createElement(BillingReturn.options.component!));
  });
  expect(gtag).not.toHaveBeenCalled();

  await act(() => app!.unmount());
  billing.search.order = 'fresh-order';
  await act(() => {
    app = create(createElement(BillingReturn.options.component!));
  });
  expect(gtag.mock.calls).toEqual([
    ['event', 'payment_confirmed', { page_location: 'https://example.test/billing/return' }],
    [
      'event',
      'purchase',
      {
        transaction_id: 'fresh-order',
        value: 28.99,
        currency: 'USD',
        items: [{ item_id: 'pack_40', item_name: 'Pro', price: 28.99, quantity: 1 }],
        page_location: 'https://example.test/billing/return',
      },
    ],
  ]);
  expect(storage.get('aipose:purchase:fresh-order')).toBe('1');
});

it.each(['pending', 'error', 'missing order'])(
  'counts no confirmed payment or purchase for %s',
  async (status) => {
    if (status === 'pending') billing.paid.mockResolvedValue('pending');
    if (status === 'error') billing.paid.mockRejectedValue(new Error('Test network failure'));
    if (status === 'missing order') billing.search.order = '';
    await act(() => {
      app = create(createElement(BillingReturn.options.component!));
    });
    if (status === 'missing order') expect(billing.paid).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
  },
);

it.each([
  [
    'non-ok response',
    () => fetchMock.mockResolvedValueOnce({ ok: false, status: 401, json: async () => ({}) }),
  ],
  ['network error', () => fetchMock.mockRejectedValueOnce(new Error('Network down'))],
  [
    'invalid json',
    () =>
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => {
          throw new Error('Bad JSON');
        },
      }),
  ],
  [
    'missing order',
    () =>
      mockBillingOrders([
        {
          id: 'other-order',
          productId: 'pack_5',
          amount: 499,
          currency: 'usd',
          status: 'paid',
          amountPaid: 499,
        },
      ]),
  ],
  [
    'unpaid order',
    () =>
      mockBillingOrders([
        {
          id: 'unpaid-me-order',
          productId: 'pack_5',
          amount: 499,
          currency: 'usd',
          status: 'pending',
          amountPaid: 499,
        },
      ]),
  ],
] as const)(
  'still confirms payment and schedules redirect when /api/billing/me returns %s',
  async (label, setupFetch) => {
    vi.useFakeTimers();
    const orderId = `me-fail-${label.replaceAll(' ', '-')}`;
    billing.search.order = orderId;
    billing.paid.mockResolvedValueOnce('paid');
    if (label === 'unpaid order') {
      mockBillingOrders([
        {
          id: orderId,
          productId: 'pack_5',
          amount: 499,
          currency: 'usd',
          status: 'pending',
          amountPaid: 499,
        },
      ]);
    } else {
      setupFetch();
    }

    await act(() => {
      app = create(createElement(BillingReturn.options.component!));
    });

    expect(billing.refresh).toHaveBeenCalledOnce();
    expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'payment_confirmed', {
      page_location: 'https://example.test/billing/return',
    });
    expect(assign).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(3500);
    });
    expect(assign).toHaveBeenCalledExactlyOnceWith('/pose-generator#create');
  },
);
