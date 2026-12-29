import { analyticsScripts } from '@shipwords/core/analytics';
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const billing = vi.hoisted(() => ({
  openSignIn: vi.fn(),
  paid: vi.fn(),
  refresh: vi.fn(),
  postJson: vi.fn(),
  track: vi.fn(),
  authFetch: vi.fn(),
  notify: vi.fn(),
  sendVerificationOtp: vi.fn(),
  signInEmailOtp: vi.fn(),
  loaderData: {} as { googleClientId?: string | null; emailOtpEnabled?: boolean },
  signedIn: true,
  search: { order: 'test-order', next: '/pose-generator#create' },
}));

vi.mock('@shipwords/core/react/account', () => ({
  postJson: billing.postJson,
  useAccount: () => ({ data: null, refresh: billing.refresh }),
  waitForOrder: billing.paid,
}));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: object) => ({ options, useSearch: () => billing.search }),
  getRouteApi: () => ({ useLoaderData: () => billing.loaderData }),
  Link: 'a',
}));
vi.mock('~/lib/auth', () => ({
  authClient: () => ({
    useSession: () => ({ data: billing.signedIn }),
    $fetch: billing.authFetch,
    $store: { notify: billing.notify },
    emailOtp: { sendVerificationOtp: billing.sendVerificationOtp },
    signIn: { emailOtp: billing.signInEmailOtp },
  }),
}));
vi.mock('~/site/sign-in', () => ({ openSignIn: billing.openSignIn }));
vi.mock('~/lib/track', () => ({ track: billing.track }));

import {
  type CheckoutSource,
  normalizeCheckoutPack,
  normalizeCheckoutSource,
  normalizePricingOpenSource,
  normalizeSignInOpenSource,
  trackSignInResult,
} from '../src/lib/billing-analytics';
import { Route as BillingReturn } from '../src/routes/billing/return';
import { Route as PricingPage } from '../src/routes/pricing';
import { LandingPlans } from '../src/site/landing-plans';
import { openPricing, Plans, PricingDialog } from '../src/site/pricing';

const CHECKOUT_URL = 'https://checkout.example.test/session';
const PACK_CASES = [
  { buttonIndex: 0, productId: 'pack_5', pack: 'starter' },
  { buttonIndex: 1, productId: 'pack_15', pack: 'studio' },
  { buttonIndex: 2, productId: 'pack_40', pack: 'pro' },
] as const;
const GENERIC_ENTRIES = [
  { entry: 'dialog', source: 'dialog', ageGate: false },
  { entry: 'section', source: 'section', ageGate: false },
  { entry: 'pricing_section', source: 'pricing_section', ageGate: true },
  { entry: 'pricing_page', source: 'pricing_page', ageGate: true },
] as const;

async function mountGeneric(entry: (typeof GENERIC_ENTRIES)[number]) {
  if (entry.entry === 'dialog' || entry.entry === 'section') {
    await act(() => {
      app = create(createElement(Plans, { source: entry.source }));
    });
    return;
  }
  const Component = entry.entry === 'pricing_page' ? PricingPage.options.component! : LandingPlans;
  await act(() => {
    app = create(createElement(Component));
  });
  const ageGate = app!.root.findByType('input');
  await act(() => ageGate.props.onChange({ target: { checked: true } }));
}

const gtag = vi.fn();
const assign = vi.fn();
const fetchMock = vi.fn();
const storage = new Map<string, string>();
let app: ReactTestRenderer | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  storage.clear();
  billing.signedIn = true;
  billing.loaderData = {};
  billing.search = { order: 'test-order', next: '/pose-generator#create' };
  fetchMock.mockReset();
  gtag.mockReset();
  billing.postJson.mockReset();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('window', {
    gtag,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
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
  billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
  await act(() => {
    app = create(createElement(Component));
  });
  const ageGate = app!.root.findByType('input');
  await act(() => ageGate.props.onChange({ target: { checked: true } }));
  await act(() => app!.root.findAllByType('button')[0].props.onClick());
  expect(gtag.mock.calls).toEqual([['event', 'checkout_login_prompted', { source, pack: 'starter' }]]);
  expect(billing.postJson).not.toHaveBeenCalled();
  expect(billing.openSignIn).toHaveBeenCalledOnce();

  await act(async () => {
    billing.openSignIn.mock.calls[0][0]();
  });
  expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
    productId: 'pack_5',
    returnPath: '/pose-generator#create',
  });
  expect(assign).toHaveBeenCalledExactlyOnceWith(CHECKOUT_URL);
  expect(gtag.mock.calls).toEqual([
    ['event', 'checkout_login_prompted', { source, pack: 'starter' }],
    ['event', 'checkout_login_completed', { source, pack: 'starter' }],
    ['event', 'checkout_start', { source }],
    ['event', 'checkout_created', { source, pack: 'starter' }],
  ]);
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
    expect(billing.postJson).not.toHaveBeenCalled();
    expect(billing.openSignIn).not.toHaveBeenCalled();
    expect(gtag).not.toHaveBeenCalled();
    expect(JSON.stringify(app!.toJSON())).toContain('Confirm you are 18 or older above to buy');

    // Checking 18+ clears the warning and allows checkout on the next click.
    const ageGate = app!.root.findByType('input');
    await act(() => ageGate.props.onChange({ target: { checked: true } }));
    expect(JSON.stringify(app!.toJSON())).toContain('18+ confirmed');
    billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
    await act(async () => {
      app!.root.findAllByType('button')[1].props.onClick();
    });
    expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
      productId: 'pack_15',
      returnPath: '/pose-generator#create',
    });
    expect(assign).toHaveBeenCalledExactlyOnceWith(CHECKOUT_URL);
  },
);

it('measures checkout through the standard pricing dialog', async () => {
  billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
  await act(() => {
    app = create(createElement(Plans, { source: 'dialog' }));
  });
  await act(async () => {
    app!.root.findAllByType('button')[0].props.onClick();
  });
  expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
    productId: 'pack_5',
    returnPath: '/pose-generator#create',
  });
  expect(assign).toHaveBeenCalledExactlyOnceWith(CHECKOUT_URL);
  expect(gtag.mock.calls).toEqual([
    ['event', 'checkout_start', { source: 'dialog' }],
    ['event', 'checkout_created', { source: 'dialog', pack: 'starter' }],
  ]);
});

it.each(PACK_CASES)(
  'tracks generic checkout success across all generic entry points for $productId ($pack)',
  async ({ buttonIndex, productId, pack }) => {
    for (const entry of GENERIC_ENTRIES) {
      gtag.mockReset();
      assign.mockReset();
      billing.postJson.mockReset();
      billing.signedIn = true;
      billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
      await mountGeneric(entry);
      await act(async () => {
        app!.root.findAllByType('button')[buttonIndex].props.onClick();
      });
      expect(billing.postJson, entry.entry).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
        productId,
        returnPath: '/pose-generator#create',
      });
      expect(assign, entry.entry).toHaveBeenCalledExactlyOnceWith(CHECKOUT_URL);
      expect(gtag.mock.calls, entry.entry).toEqual([
        ['event', 'checkout_start', { source: entry.source }],
        ['event', 'checkout_created', { source: entry.source, pack }],
      ]);
      expect(gtag.mock.invocationCallOrder[0], entry.entry).toBeLessThan(gtag.mock.invocationCallOrder[1]!);
      await act(() => app!.unmount());
      app = undefined;
    }
  },
);

it.each(PACK_CASES)(
  'tracks generic checkout failure, preserves error and retry, across entry points for $productId ($pack)',
  async ({ buttonIndex, productId, pack }) => {
    for (const entry of GENERIC_ENTRIES) {
      gtag.mockReset();
      assign.mockReset();
      billing.postJson.mockReset();
      billing.signedIn = true;
      billing.postJson.mockRejectedValueOnce(new Error('Provider unavailable'));
      billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
      await mountGeneric(entry);
      await act(async () => {
        app!.root.findAllByType('button')[buttonIndex].props.onClick();
      });
      expect(billing.postJson, entry.entry).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
        productId,
        returnPath: '/pose-generator#create',
      });
      expect(assign, entry.entry).not.toHaveBeenCalled();
      expect(gtag.mock.calls, entry.entry).toEqual([
        ['event', 'checkout_start', { source: entry.source }],
        ['event', 'checkout_create_failed', { source: entry.source, pack }],
      ]);
      // Failure clears pending so the same button can retry and shows the error inline.
      expect(app!.root.findByProps({ role: 'alert' }).children, entry.entry).toEqual([
        'Provider unavailable',
      ]);
      expect(app!.root.findAllByType('button')[buttonIndex].props.disabled, entry.entry).toBe(false);

      await act(async () => {
        app!.root.findAllByType('button')[buttonIndex].props.onClick();
      });
      expect(billing.postJson, entry.entry).toHaveBeenCalledTimes(2);
      expect(billing.postJson, entry.entry).toHaveBeenLastCalledWith('/api/billing/checkout', {
        productId,
        returnPath: '/pose-generator#create',
      });
      expect(assign, entry.entry).toHaveBeenCalledExactlyOnceWith(CHECKOUT_URL);
      expect(gtag.mock.calls, entry.entry).toEqual([
        ['event', 'checkout_start', { source: entry.source }],
        ['event', 'checkout_create_failed', { source: entry.source, pack }],
        ['event', 'checkout_start', { source: entry.source }],
        ['event', 'checkout_created', { source: entry.source, pack }],
      ]);
      expect(app!.root.findAllByProps({ role: 'alert' }), entry.entry).toHaveLength(0);
      await act(() => app!.unmount());
      app = undefined;
    }
  },
);

it('emits checkout_start before the checkout request resolves and the result afterwards', async () => {
  let resolveCheckout!: (value: { url: string }) => void;
  billing.postJson.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveCheckout = resolve;
      }),
  );
  await act(() => {
    app = create(createElement(Plans, { source: 'dialog' }));
  });
  await act(() => {
    app!.root.findAllByType('button')[1].props.onClick();
  });
  expect(gtag.mock.calls).toEqual([['event', 'checkout_start', { source: 'dialog' }]]);
  expect(billing.postJson).toHaveBeenCalledOnce();

  await act(async () => {
    resolveCheckout({ url: CHECKOUT_URL });
  });
  expect(gtag.mock.calls).toEqual([
    ['event', 'checkout_start', { source: 'dialog' }],
    ['event', 'checkout_created', { source: 'dialog', pack: 'studio' }],
  ]);
});

it('normalizes non-allowlisted checkout sources to other on generic result events', async () => {
  billing.signedIn = true;
  billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
  await act(() => {
    app = create(createElement(Plans, { source: 'user@example.com' as CheckoutSource }));
  });
  await act(async () => {
    app!.root.findAllByType('button')[0].props.onClick();
  });
  expect(gtag.mock.calls).toEqual([
    ['event', 'checkout_start', { source: 'other' }],
    ['event', 'checkout_created', { source: 'other', pack: 'starter' }],
  ]);
  await act(() => app!.unmount());

  gtag.mockReset();
  billing.postJson.mockRejectedValueOnce(new Error('Provider unavailable'));
  await act(() => {
    app = create(createElement(LandingPlans, { source: '__proto__' as never }));
  });
  const ageGate = app!.root.findByType('input');
  await act(() => ageGate.props.onChange({ target: { checked: true } }));
  await act(async () => {
    app!.root.findAllByType('button')[0].props.onClick();
  });
  expect(gtag.mock.calls).toEqual([
    ['event', 'checkout_start', { source: 'other' }],
    ['event', 'checkout_create_failed', { source: 'other', pack: 'starter' }],
  ]);
});

it.each(['success', 'failure'] as const)(
  'does not double-send checkout result events on the pose continuation path (%s)',
  async (result) => {
    Object.assign(window, { open: vi.fn(() => null) });
    if (result === 'success') billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
    else billing.postJson.mockRejectedValueOnce(new Error('Provider unavailable'));
    await act(() => {
      app = create(
        createElement(Plans, { source: 'pose_continuation', poseReturnPath: '/pose-generator#create' }),
      );
    });
    await act(async () => {
      app!.root.findAllByType('button')[0].props.onClick();
    });
    const finalEvent = result === 'success' ? 'checkout_created' : 'checkout_create_failed';
    expect(gtag.mock.calls).toEqual([
      ['event', 'checkout_start', { source: 'pose_continuation' }],
      ['event', finalEvent, { source: 'pose_continuation', pack: 'starter' }],
    ]);
    expect(
      gtag.mock.calls.filter(([, name]) => name === 'checkout_created' || name === 'checkout_create_failed'),
    ).toHaveLength(1);
    expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
      productId: 'pack_5',
      returnPath: '/pose-generator#create',
    });
    expect(assign).not.toHaveBeenCalled();
  },
);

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
      ['event', 'pricing_open', { source: 'pose_continuation' }],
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

it.each([
  { buttonIndex: 0, productId: 'pack_5', pack: 'starter' },
  { buttonIndex: 1, productId: 'pack_15', pack: 'studio' },
  { buttonIndex: 2, productId: 'pack_40', pack: 'pro' },
] as const)(
  'tracks guest Buy through login completion and checkout creation for $productId ($pack)',
  async ({ buttonIndex, productId, pack }) => {
    billing.signedIn = false;
    billing.postJson.mockResolvedValueOnce({ url: 'https://checkout.example.test/session' });
    Object.assign(window, { open: vi.fn(() => null) });
    await act(() => {
      app = create(
        createElement(Plans, { source: 'pose_continuation', poseReturnPath: '/pose-generator#create' }),
      );
    });

    await act(() => app!.root.findAllByType('button')[buttonIndex].props.onClick());
    const fields = { source: 'pose_continuation', pack };
    expect(gtag.mock.calls).toEqual([['event', 'checkout_login_prompted', fields]]);
    expect(billing.openSignIn).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 'checkout');
    expect(billing.postJson).not.toHaveBeenCalled();

    await act(async () => {
      billing.openSignIn.mock.calls[0]![0]();
    });
    expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
      productId,
      returnPath: '/pose-generator#create',
    });
    expect(gtag.mock.calls).toEqual([
      ['event', 'checkout_login_prompted', fields],
      ['event', 'checkout_login_completed', fields],
      ['event', 'checkout_start', { source: 'pose_continuation' }],
      ['event', 'checkout_created', fields],
    ]);
  },
);

it.each([
  { buttonIndex: 0, productId: 'pack_5', pack: 'starter' },
  { buttonIndex: 1, productId: 'pack_15', pack: 'studio' },
  { buttonIndex: 2, productId: 'pack_40', pack: 'pro' },
] as const)(
  'tracks checkout_create_failed across all three packs ($productId)',
  async ({ buttonIndex, productId, pack }) => {
    billing.signedIn = true;
    billing.postJson.mockRejectedValueOnce(new Error('Provider unavailable'));
    Object.assign(window, { open: vi.fn(() => null) });
    await act(() => {
      app = create(
        createElement(Plans, { source: 'pose_continuation', poseReturnPath: '/pose-generator#create' }),
      );
    });

    await act(async () => {
      app!.root.findAllByType('button')[buttonIndex].props.onClick();
    });
    expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
      productId,
      returnPath: '/pose-generator#create',
    });
    expect(gtag.mock.calls).toEqual([
      ['event', 'checkout_start', { source: 'pose_continuation' }],
      ['event', 'checkout_create_failed', { source: 'pose_continuation', pack }],
    ]);
  },
);

it.each([
  { buttonIndex: 1, productId: 'pack_15', pack: 'studio' },
  { buttonIndex: 2, productId: 'pack_40', pack: 'pro' },
] as const)(
  'tracks guest Buy in standard Plans dialog for $productId ($pack)',
  async ({ buttonIndex, productId, pack }) => {
    billing.signedIn = false;
    billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
    await act(() => {
      app = create(createElement(Plans, { source: 'dialog' }));
    });
    await act(() => app!.root.findAllByType('button')[buttonIndex].props.onClick());
    expect(gtag.mock.calls).toEqual([['event', 'checkout_login_prompted', { source: 'dialog', pack }]]);
    expect(billing.postJson).not.toHaveBeenCalled();

    await act(async () => {
      billing.openSignIn.mock.calls[0]![0]();
    });
    expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
      productId,
      returnPath: '/pose-generator#create',
    });
    expect(gtag.mock.calls).toEqual([
      ['event', 'checkout_login_prompted', { source: 'dialog', pack }],
      ['event', 'checkout_login_completed', { source: 'dialog', pack }],
      ['event', 'checkout_start', { source: 'dialog' }],
      ['event', 'checkout_created', { source: 'dialog', pack }],
    ]);
  },
);

it.each([
  {
    Component: PricingPage.options.component!,
    source: 'pricing_page',
    buttonIndex: 1,
    productId: 'pack_15',
    pack: 'studio',
  },
  {
    Component: PricingPage.options.component!,
    source: 'pricing_page',
    buttonIndex: 2,
    productId: 'pack_40',
    pack: 'pro',
  },
  {
    Component: LandingPlans,
    source: 'pricing_section',
    buttonIndex: 1,
    productId: 'pack_15',
    pack: 'studio',
  },
  {
    Component: LandingPlans,
    source: 'pricing_section',
    buttonIndex: 2,
    productId: 'pack_40',
    pack: 'pro',
  },
] as const)(
  'tracks LandingPlans guest login handoff for $source $productId ($pack)',
  async ({ Component, source, buttonIndex, productId, pack }) => {
    billing.signedIn = false;
    billing.postJson.mockResolvedValueOnce({ url: CHECKOUT_URL });
    await act(() => {
      app = create(createElement(Component));
    });
    const ageGate = app!.root.findByType('input');
    await act(() => ageGate.props.onChange({ target: { checked: true } }));
    await act(() => app!.root.findAllByType('button')[buttonIndex].props.onClick());
    expect(gtag.mock.calls).toEqual([['event', 'checkout_login_prompted', { source, pack }]]);
    expect(billing.postJson).not.toHaveBeenCalled();
    expect(billing.openSignIn).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 'checkout');

    await act(async () => {
      billing.openSignIn.mock.calls[0]![0]();
    });
    expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
      productId,
      returnPath: '/pose-generator#create',
    });
    expect(gtag.mock.calls).toEqual([
      ['event', 'checkout_login_prompted', { source, pack }],
      ['event', 'checkout_login_completed', { source, pack }],
      ['event', 'checkout_start', { source }],
      ['event', 'checkout_created', { source, pack }],
    ]);
  },
);

it('enforces the strict pricing_open source allowlist and excludes poseId/PII', () => {
  const validSources = [
    'pose_continuation',
    'account',
    'dialog',
    'section',
    'pricing_page',
    'pricing_section',
  ] as const;
  for (const source of validSources) {
    openPricing(source, { poseId: 'secret-pose-id' });
  }
  const invalidSources = [
    'user@example.com',
    'https://aiposegallery.com/private?token=123',
    '__proto__',
    'constructor',
    'toString',
    '',
    'custom_user_prompt',
  ];
  for (const source of invalidSources) {
    openPricing(source);
  }
  expect(gtag.mock.calls).toEqual([
    ...validSources.map((source) => ['event', 'pricing_open', { source }]),
    ...invalidSources.map(() => ['event', 'pricing_open', { source: 'other' }]),
  ]);
  expect(billing.track).toHaveBeenCalledWith('pricing_open', { source: 'pose_continuation' });
  expect(normalizePricingOpenSource(null)).toBe('other');
  expect(normalizePricingOpenSource(42)).toBe('other');
  expect(normalizeCheckoutSource('user@example.com')).toBe('other');
  expect(normalizeCheckoutSource('__proto__')).toBe('other');
  expect(normalizeCheckoutPack('pack_5')).toBe('starter');
  expect(normalizeCheckoutPack('pack_15')).toBe('studio');
  expect(normalizeCheckoutPack('pack_40')).toBe('pro');
  expect(normalizeCheckoutPack('pack_unknown')).toBe('other');
  expect(normalizeCheckoutPack('__proto__')).toBe('other');
  expect(normalizeCheckoutPack(null)).toBe('other');
});

let capturedGoogleCallback: ((response: { credential: string }) => Promise<void>) | undefined;

it('enforces the strict sign_in_open source allowlist and tracks google/email sign-in results', async () => {
  const signInMod = await vi.importActual<typeof import('../src/site/sign-in')>('../src/site/sign-in');

  signInMod.openSignIn();
  signInMod.openSignIn(undefined, 'checkout');
  signInMod.openSignIn(undefined, 'other');
  signInMod.openSignIn(undefined, 'user@example.com');
  signInMod.openSignIn(undefined, 'https://evil.test/login');
  signInMod.openSignIn(undefined, 'constructor');
  signInMod.openSignIn(undefined, '__proto__');
  expect(gtag.mock.calls).toEqual([
    ['event', 'sign_in_open', { source: 'nav' }],
    ['event', 'sign_in_open', { source: 'checkout' }],
    ['event', 'sign_in_open', { source: 'other' }],
    ['event', 'sign_in_open', { source: 'other' }],
    ['event', 'sign_in_open', { source: 'other' }],
    ['event', 'sign_in_open', { source: 'other' }],
    ['event', 'sign_in_open', { source: 'other' }],
  ]);
  expect(billing.track).toHaveBeenCalledWith('sign_in_open', { source: 'nav' });
  expect(billing.track).toHaveBeenCalledWith('sign_in_open', { source: 'checkout' });
  expect(normalizeSignInOpenSource(undefined)).toBe('other');
  expect(normalizeSignInOpenSource(123)).toBe('other');

  // Invalid sign-in method must never emit to gtag.
  gtag.mockClear();
  trackSignInResult(true, 'magic_link' as unknown as 'google');
  expect(gtag).not.toHaveBeenCalled();

  // Google callback: success and failure.
  Object.assign(window, {
    google: {
      accounts: {
        id: {
          initialize: vi.fn((opts: { callback: (response: { credential: string }) => Promise<void> }) => {
            capturedGoogleCallback = opts.callback;
          }),
          renderButton: vi.fn(),
          prompt: vi.fn(),
          cancel: vi.fn(),
        },
      },
    },
  });
  billing.loaderData = { googleClientId: 'test-google-client', emailOtpEnabled: true };
  const onDone = vi.fn();
  await act(async () => {
    app = create(createElement(signInMod.SignInPanel, { onDone }), {
      createNodeMock: () => ({ clientWidth: 300 }),
    });
  });
  expect(capturedGoogleCallback).toBeTypeOf('function');

  billing.authFetch.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
  await act(async () => {
    await capturedGoogleCallback!({ credential: 'fake-id-token' });
  });
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(billing.track).toHaveBeenCalledWith('sign_in', { method: 'google' });
  expect(gtag.mock.calls).toEqual([['event', 'sign_in', { method: 'google' }]]);

  gtag.mockClear();
  billing.authFetch.mockResolvedValueOnce({ error: { message: 'Token rejected' } });
  await act(async () => {
    await capturedGoogleCallback!({ credential: 'bad-id-token' });
  });
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(billing.track).toHaveBeenCalledWith('sign_in_failed', { method: 'google' });
  expect(gtag.mock.calls).toEqual([['event', 'sign_in_failed', { method: 'google' }]]);

  // Email OTP verify: failure then success.
  gtag.mockClear();
  billing.sendVerificationOtp.mockResolvedValueOnce({});
  await act(async () => {
    app!.root.findByType('input').props.onChange({ target: { value: 'artist@example.test' } });
  });
  await act(async () => {
    await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
  });
  await act(async () => {
    app!.root.findByType('input').props.onChange({ target: { value: '123456' } });
  });
  billing.signInEmailOtp.mockResolvedValueOnce({ error: { message: 'Invalid code' } });
  await act(async () => {
    await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
  });
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(billing.track).toHaveBeenCalledWith('sign_in_failed', { method: 'email' });
  expect(gtag.mock.calls).toEqual([['event', 'sign_in_failed', { method: 'email' }]]);

  gtag.mockClear();
  billing.signInEmailOtp.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
  await act(async () => {
    await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
  });
  expect(onDone).toHaveBeenCalledTimes(2);
  expect(billing.track).toHaveBeenCalledWith('sign_in', { method: 'email' });
  expect(gtag.mock.calls).toEqual([['event', 'sign_in', { method: 'email' }]]);
});

it('never interrupts pricing open, sign-in, or checkout when gtag throws', async () => {
  gtag.mockImplementation(() => {
    throw new Error('gtag blocked');
  });
  const signInMod = await vi.importActual<typeof import('../src/site/sign-in')>('../src/site/sign-in');

  // openPricing and openSignIn still dispatch their UI events.
  expect(() => openPricing('pose_continuation', { poseId: 'tree-pose' })).not.toThrow();
  expect(() => signInMod.openSignIn(undefined, 'checkout')).not.toThrow();
  expect(window.dispatchEvent).toHaveBeenCalledTimes(2);

  // Google and email sign-in still call onDone when gtag throws.
  billing.loaderData = { googleClientId: 'test-google-client', emailOtpEnabled: true };
  billing.authFetch.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
  billing.sendVerificationOtp.mockResolvedValueOnce({});
  billing.signInEmailOtp.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
  const onDone = vi.fn();
  await act(async () => {
    app = create(createElement(signInMod.SignInPanel, { onDone }), {
      createNodeMock: () => ({ clientWidth: 300 }),
    });
  });
  expect(capturedGoogleCallback).toBeTypeOf('function');
  await act(async () => {
    await capturedGoogleCallback!({ credential: 'fake-id-token' });
  });
  expect(onDone).toHaveBeenCalledTimes(1);
  await act(async () => {
    app!.root.findByType('input').props.onChange({ target: { value: 'artist@example.test' } });
  });
  await act(async () => {
    await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
  });
  await act(async () => {
    app!.root.findByType('input').props.onChange({ target: { value: '123456' } });
  });
  await act(async () => {
    await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
  });
  expect(onDone).toHaveBeenCalledTimes(2);
  await act(() => app!.unmount());

  // Plans guest Buy + checkoutForPose still completes when gtag throws.
  billing.signedIn = false;
  billing.postJson.mockResolvedValueOnce({ url: 'https://checkout.example.test/ok' });
  Object.assign(window, { open: vi.fn(() => null) });
  await act(() => {
    app = create(
      createElement(Plans, { source: 'pose_continuation', poseReturnPath: '/pose-generator#create' }),
    );
  });
  await act(() => app!.root.findAllByType('button')[1].props.onClick());
  expect(billing.openSignIn).toHaveBeenCalledOnce();
  await act(async () => {
    billing.openSignIn.mock.calls[0]![0]();
  });
  expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
    productId: 'pack_15',
    returnPath: '/pose-generator#create',
  });
  await act(() => app!.unmount());

  // LandingPlans guest Buy still completes when gtag throws.
  billing.openSignIn.mockClear();
  billing.postJson.mockClear();
  billing.postJson.mockResolvedValueOnce({ url: 'https://checkout.example.test/ok' });
  await act(() => {
    app = create(createElement(LandingPlans));
  });
  await act(() => app!.root.findByType('input').props.onChange({ target: { checked: true } }));
  await act(() => app!.root.findAllByType('button')[2].props.onClick());
  expect(billing.openSignIn).toHaveBeenCalledOnce();
  await act(async () => {
    billing.openSignIn.mock.calls[0]![0]();
  });
  expect(billing.postJson).toHaveBeenCalledExactlyOnceWith('/api/billing/checkout', {
    productId: 'pack_40',
    returnPath: '/pose-generator#create',
  });
  expect(assign).toHaveBeenCalledExactlyOnceWith('https://checkout.example.test/ok');
  expect(app!.root.findAllByProps({ className: 'landing-plans__error' })).toHaveLength(0);
});

async function mountRealSignInPanel(onDone: () => void) {
  const signInMod = await vi.importActual<typeof import('../src/site/sign-in')>('../src/site/sign-in');
  Object.assign(window, {
    google: {
      accounts: {
        id: {
          initialize: vi.fn((opts: { callback: (response: { credential: string }) => Promise<void> }) => {
            capturedGoogleCallback = opts.callback;
          }),
          renderButton: vi.fn(),
          prompt: vi.fn(),
          cancel: vi.fn(),
        },
      },
    },
  });
  billing.loaderData = { googleClientId: 'test-google-client', emailOtpEnabled: true };
  await act(async () => {
    app = create(createElement(signInMod.SignInPanel, { onDone }), {
      createNodeMock: () => ({ clientWidth: 300 }),
    });
  });
  expect(capturedGoogleCallback).toBeTypeOf('function');
}

async function advanceSignInToOtpStep() {
  billing.sendVerificationOtp.mockResolvedValueOnce({});
  await act(async () => {
    app!.root.findByType('input').props.onChange({ target: { value: 'artist@example.test' } });
  });
  await act(async () => {
    await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
  });
  await act(async () => {
    app!.root.findByType('input').props.onChange({ target: { value: '123456' } });
  });
}

it('tracks sign_in_failed and rethrows the exact error when Google auth.$fetch rejects or throws', async () => {
  const onDone = vi.fn();
  await mountRealSignInPanel(onDone);

  const rejectError = new Error('Google callback network failure');
  billing.authFetch.mockRejectedValueOnce(rejectError);
  let caughtReject: unknown;
  await act(async () => {
    try {
      await capturedGoogleCallback!({ credential: 'fake-id-token' });
    } catch (err) {
      caughtReject = err;
    }
  });
  expect(caughtReject).toBe(rejectError);
  expect(gtag.mock.calls).toEqual([['event', 'sign_in_failed', { method: 'google' }]]);
  expect(onDone).not.toHaveBeenCalled();
  expect(billing.notify).not.toHaveBeenCalled();
  expect(billing.track).not.toHaveBeenCalled();
  expect(app!.root.findAllByProps({ className: 'error' })).toHaveLength(0);

  gtag.mockClear();
  const syncError = new Error('Google callback sync throw');
  billing.authFetch.mockImplementationOnce(() => {
    throw syncError;
  });
  let caughtSync: unknown;
  await act(async () => {
    try {
      await capturedGoogleCallback!({ credential: 'fake-id-token' });
    } catch (err) {
      caughtSync = err;
    }
  });
  expect(caughtSync).toBe(syncError);
  expect(gtag.mock.calls).toEqual([['event', 'sign_in_failed', { method: 'google' }]]);
  expect(onDone).not.toHaveBeenCalled();
  expect(billing.notify).not.toHaveBeenCalled();
  expect(billing.track).not.toHaveBeenCalled();
  expect(app!.root.findAllByProps({ className: 'error' })).toHaveLength(0);
});

it('tracks sign_in_failed and rethrows the exact error when email OTP sign-in rejects or throws', async () => {
  const onDone = vi.fn();
  await mountRealSignInPanel(onDone);
  await advanceSignInToOtpStep();
  gtag.mockClear();
  billing.track.mockClear();

  const rejectError = new Error('Email OTP network failure');
  billing.signInEmailOtp.mockRejectedValueOnce(rejectError);
  let caughtReject: unknown;
  await act(async () => {
    try {
      await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
    } catch (err) {
      caughtReject = err;
    }
  });
  expect(caughtReject).toBe(rejectError);
  expect(gtag.mock.calls).toEqual([['event', 'sign_in_failed', { method: 'email' }]]);
  expect(onDone).not.toHaveBeenCalled();
  expect(billing.track).not.toHaveBeenCalled();

  gtag.mockClear();
  const syncError = new Error('Email OTP sync throw');
  billing.signInEmailOtp.mockImplementationOnce(() => {
    throw syncError;
  });
  let caughtSync: unknown;
  await act(async () => {
    try {
      await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
    } catch (err) {
      caughtSync = err;
    }
  });
  expect(caughtSync).toBe(syncError);
  expect(gtag.mock.calls).toEqual([['event', 'sign_in_failed', { method: 'email' }]]);
  expect(onDone).not.toHaveBeenCalled();
  expect(billing.track).not.toHaveBeenCalled();
});

it('emits only sign_in and propagates error when Google afterGoogle callback throws', async () => {
  const callbackError = new Error('afterGoogle failure');
  const onDone = vi.fn(() => {
    throw callbackError;
  });
  await mountRealSignInPanel(onDone);

  billing.authFetch.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
  let caught: unknown;
  await act(async () => {
    try {
      await capturedGoogleCallback!({ credential: 'fake-id-token' });
    } catch (err) {
      caught = err;
    }
  });
  expect(caught).toBe(callbackError);
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(billing.notify).toHaveBeenCalledExactlyOnceWith('$sessionSignal');
  expect(billing.track).toHaveBeenCalledExactlyOnceWith('sign_in', { method: 'google' });
  expect(gtag.mock.calls).toEqual([['event', 'sign_in', { method: 'google' }]]);
});

it('emits only sign_in and propagates error when email OTP onDone callback throws', async () => {
  const callbackError = new Error('onDone failure');
  const onDone = vi.fn(() => {
    throw callbackError;
  });
  await mountRealSignInPanel(onDone);
  await advanceSignInToOtpStep();
  gtag.mockClear();
  billing.track.mockClear();

  billing.signInEmailOtp.mockResolvedValueOnce({ data: { user: { id: 'u1' } } });
  let caught: unknown;
  await act(async () => {
    try {
      await app!.root.findByType('form').props.onSubmit({ preventDefault: vi.fn() });
    } catch (err) {
      caught = err;
    }
  });
  expect(caught).toBe(callbackError);
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(billing.track).toHaveBeenCalledExactlyOnceWith('sign_in', { method: 'email' });
  expect(gtag.mock.calls).toEqual([['event', 'sign_in', { method: 'email' }]]);
});
