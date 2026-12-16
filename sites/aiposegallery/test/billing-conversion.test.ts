import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { analyticsScripts } from '@shipwords/core/analytics';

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
import { Plans, PricingDialog, openPricing } from '../src/site/pricing';

const gtag = vi.fn();
const assign = vi.fn();
const storage = new Map<string, string>();
let app: ReactTestRenderer | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  storage.clear();
  billing.signedIn = true;
  billing.search = { order: 'test-order', next: '/pose-generator#create' };
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('window', {
    gtag,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    location: { origin: 'https://example.test', assign },
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
  });
});

afterEach(async () => {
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
  const scripts = analyticsScripts({ analytics: { ga4: 'G-AIPOSE' } } as Parameters<typeof analyticsScripts>[0]);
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
  await act(() => { app = create(createElement(Component)); });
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
] as const)('enforces 18+ confirmation with inline prompt before checkout (%s)', async (Component, isPricingPage) => {
  await act(() => { app = create(createElement(Component)); });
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
  expect(billing.checkout).toHaveBeenCalledExactlyOnceWith('pack_15', '/?resume=1#tool');
});

it('measures checkout through the standard pricing dialog', async () => {
  await act(() => { app = create(createElement(Plans, { source: 'dialog' })); });
  await act(() => app!.root.findAllByType('button')[0].props.onClick());
  expect(billing.checkout).toHaveBeenCalledOnce();
  expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'checkout_start', { source: 'dialog' });
});

it.each([true, false])('preserves the generator tab during pose checkout (popup allowed: %s)', async (allowed) => {
  const checkoutUrl = 'https://checkout.example.test/session';
  const popupAssign = vi.fn();
  const popup = { opener: window, closed: false, location: { replace: popupAssign }, close: vi.fn() };
  const events = new EventTarget();
  Object.assign(window, {
    open: vi.fn(() => allowed ? popup : null),
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  });
  billing.postJson.mockResolvedValue({ url: checkoutUrl });
  await act(() => {
    app = create(createElement(PricingDialog), { createNodeMock: () => ({ showModal: vi.fn(), close: vi.fn() }) });
  });
  await act(() => openPricing('pose_continuation', { poseId: 'tree-pose' }));
  const buttons = app!.root.findAllByType('button');
  expect(app!.root.findAllByType('article')[0].findByType('h3').children).toEqual(['Starter']);
  await act(async () => { buttons[1].props.onClick(); });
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
});

it('measures the Starter sign-in handoff separately from checkout creation', async () => {
  billing.signedIn = false;
  billing.postJson.mockRejectedValueOnce(new Error('Provider unavailable'));
  Object.assign(window, { open: vi.fn(() => null) });
  await act(() => { app = create(createElement(Plans, { source: 'pose_continuation', poseReturnPath: '/pose-generator#create' })); });
  await act(() => app!.root.findAllByType('button')[0].props.onClick());
  const fields = { source: 'pose_continuation', pack: 'starter' };
  expect(gtag.mock.calls).toEqual([['event', 'checkout_login_prompted', fields]]);
  expect(billing.postJson).not.toHaveBeenCalled();
  await act(async () => { billing.openSignIn.mock.calls[0]![0](); });
  expect(gtag.mock.calls).toEqual([
    ['event', 'checkout_login_prompted', fields],
    ['event', 'checkout_login_completed', fields],
    ['event', 'checkout_start', { source: 'pose_continuation' }],
    ['event', 'checkout_create_failed', fields],
  ]);
});

it('reports a server-confirmed payment once per order across return visits', async () => {
  let confirm: (status: 'paid') => void = () => undefined;
  billing.paid.mockImplementationOnce(() => new Promise((resolve) => { confirm = resolve; }));
  await act(() => { app = create(createElement(BillingReturn.options.component!)); });
  expect(billing.paid).toHaveBeenCalledExactlyOnceWith('test-order');
  expect(gtag).not.toHaveBeenCalled();

  await act(() => confirm('paid'));
  expect(app!.root.findByProps({ href: '/pose-generator#create' }).type).toBe('a');
  expect(billing.refresh).toHaveBeenCalledOnce();
  expect(gtag).toHaveBeenCalledExactlyOnceWith('event', 'payment_confirmed', {
    page_location: 'https://example.test/billing/return',
  });

  await act(() => app!.unmount());
  billing.paid.mockResolvedValue('paid');
  await act(() => { app = create(createElement(BillingReturn.options.component!)); });
  expect(gtag).toHaveBeenCalledOnce();

  await act(() => app!.unmount());
  billing.search.order = 'other-test-order';
  await act(() => { app = create(createElement(BillingReturn.options.component!)); });
  expect(gtag).toHaveBeenCalledTimes(2);
});

it.each(['pending', 'error', 'missing order'])('counts no confirmed payment for %s', async (status) => {
  if (status === 'pending') billing.paid.mockResolvedValue('pending');
  if (status === 'error') billing.paid.mockRejectedValue(new Error('Test network failure'));
  if (status === 'missing order') billing.search.order = '';
  await act(() => { app = create(createElement(BillingReturn.options.component!)); });
  if (status === 'missing order') expect(billing.paid).not.toHaveBeenCalled();
  expect(gtag).not.toHaveBeenCalled();
});
