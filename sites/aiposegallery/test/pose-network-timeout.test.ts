import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PoseAuthContext, type PoseAuthState } from '../src/lib/pose-auth-state';
import { PoseGeneratorPreview } from '../src/site/pose-generator-preview';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { upperBodyLibraryPoses } from '../src/site/upper-body-originals';
import type { LibraryPose } from '../src/site/pose-generator-preview';

const id = '01234567-89ab-4cde-8fab-0123456789ab';

describe('interrupted generation requests', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  async function mount(saved: string | null, fetcher: typeof fetch, withPose = false, selected?: LibraryPose, quota: { remaining: number } | null = null, options: { signedIn?: boolean; authContext?: PoseAuthState } = {}) {
    let stored = saved;
    const timers = new Map<number, { callback: () => void; delay: number }>();
    let nextTimer = 0;
    const gtag = vi.fn();
    const dispatchEvent = vi.fn();
    const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; }, removeItem: () => { stored = null; } };
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', storage);
    vi.stubGlobal('window', { gtag, dispatchEvent, setTimeout: (callback: () => void, delay: number) => { const key = ++nextTimer; timers.set(key, { callback, delay }); return key; }, clearTimeout: (key: number) => timers.delete(key) });
    // The workspace queries /api/pose/quota once on mount. Answer it here so the call
    // stays invisible to the strict fetcher and its recorded calls: without a mounted
    // session the endpoint answers 401 and the indicator stays hidden.
    const quotaAnswer: typeof fetch = (input, init) => input === '/api/pose/quota'
      ? Promise.resolve(new Response(JSON.stringify(quota ? { ready: true, dailyOwnerLimit: 3, dailySiteLimit: 30, ...quota } : { error: 'no session' }), { status: quota ? 200 : 401, headers: { 'content-type': 'application/json' } }))
      : fetcher(input, init);
    vi.stubGlobal('fetch', quotaAnswer as typeof fetch);
    const preview = createElement(PoseGeneratorPreview, {
      choice: withPose ? selected ?? maleLibraryPoses[0]! : null,
      onChoose: () => {},
      library: [],
      apiMode: 'remote',
      ...(options.signedIn !== undefined ? { signedIn: options.signedIn } : {}),
    });
    const tree = options.authContext ? createElement(PoseAuthContext.Provider, { value: options.authContext }, preview) : preview;
    await act(() => { renderer = create(tree); });
    const fire = async (delay: number) => {
      const entry = [...timers].find(([, timer]) => timer.delay === delay);
      expect(entry, `timer ${delay} ms`).toBeDefined();
      timers.delete(entry![0]);
      await act(async () => { entry![1].callback(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    };
    return { app: renderer!, fire, getStored: () => stored, timers, gtag, dispatchEvent };
  }

  it('preserves the completed result when generating again with unchanged inputs', async () => {
    const first = '01234567-89ab-4cde-8fab-0123456789ab';
    const second = '11234567-89ab-4cde-8fab-0123456789ab';
    let submitted = 0;
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      if (input === '/api/pose/session') return new Response(null, { status: 204 });
      if (input === '/api/pose/jobs') return new Response(JSON.stringify({ id: ++submitted === 1 ? first : second, status: 'queued' }), { headers: { 'content-type': 'application/json' } });
      if (input === `/api/pose/jobs/${first}`) return new Response(JSON.stringify({ id: first, status: 'succeeded', resultUrl: `/api/pose/jobs/${first}/result` }), { headers: { 'content-type': 'application/json' } });
      if (input === `/api/pose/jobs/${first}/result?download=1`) return new Response('mock image', { headers: { 'content-type': 'image/png' } });
      throw new Error(`Unexpected request: ${String(input)}`);
    });
    const { app, fire, gtag } = await mount(null, fetcher as typeof fetch);
    const saved = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value), removeItem: (key: string) => saved.delete(key) });
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    const generate = () => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate');
    await act(async () => { generate().props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    await fire(2500);
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Download image ↓'))).toHaveLength(1);
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Try another pose')).props.onClick());
    expect(gtag).toHaveBeenCalledWith('event', 'pose_continue_clicked');
    expect(submitted).toBe(1);
    await act(async () => { generate().props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const previous = app.root.find((node) => node.type === 'button' && node.children.includes('Download previous result ↓'));
    expect(saved.get('aipose:remote-previous-result')).toBe(first);
    const click = vi.fn();
    vi.stubGlobal('document', { createElement: () => ({ click }) });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:previous-result');
    await act(async () => { previous.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls.map(([url]) => url)).toContain(`/api/pose/jobs/${first}/result?download=1`);
    expect(click).toHaveBeenCalledOnce();
    expect(submitted).toBe(2);
    await act(() => renderer!.unmount()); renderer = undefined;
    await act(() => { renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' })); });
    expect(renderer!.root.findAll((node) => node.type === 'button' && node.children.includes('Download previous result ↓'))).toHaveLength(1);
  });

  it('locks a failed input until the visitor changes it and never resubmits the old input', async () => {
    const nextId = '11234567-89ab-4cde-8fab-0123456789ab';
    let submitted = 0;
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      if (input === `/api/pose/jobs/${id}`) {
        return Response.json({
          id,
          status: 'failed',
          error: 'The image model rejected this request after submission. This attempt may use a credit.',
        });
      }
      if (input === '/api/pose/session') return new Response(null, { status: 204 });
      if (input === '/api/pose/jobs') {
        submitted += 1;
        return Response.json({ id: nextId, status: 'queued' });
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    });
    const { app, fire, getStored } = await mount(JSON.stringify({ id, key: 'request-old' }), fetcher as typeof fetch);
    const brief = () => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief'));
    const generate = () => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate');
    await act(() => brief().props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await fire(2_500);

    expect(generate().props.disabled).toBe(true);
    expect(app.root.findAll((node) => node.children.join('').includes('Change your prompt, pose, or photo'))).toHaveLength(1);
    expect(app.root.findAll((node) => node.children.join('').includes('for signed-in users it uses 1 credit'))).toHaveLength(1);
    await act(async () => { generate().props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(submitted).toBe(0);
    expect(getStored()).not.toBeNull();

    await act(() => brief().props.onChange({ target: { value: 'A standing adult figure, arms relaxed' } }));
    expect(generate().props.disabled).toBe(false);
    expect(getStored()).toBeNull();
    await act(async () => { generate().props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(submitted).toBe(1);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      `/api/pose/jobs/${id}`,
      '/api/pose/session',
      '/api/pose/jobs',
    ]);
    expect((fetcher.mock.calls[2]![1]!.headers as Record<string, string>)['Idempotency-Key']).not.toBe('request-old');
  });

  it('offers the unchanged Starter pack on an explicit trial limit, with no duplicate request', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session'
      ? new Response(null, { status: 204 })
      : Response.json({ status: 'trial_limit_reached', error: 'The daily trial limit has been reached.' }, { status: 429 }));
    const { app, gtag, getStored } = await mount(null, fetcher as typeof fetch);
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Get 5 generations for $4.99'))).toHaveLength(1);
    expect(gtag.mock.calls).toContainEqual(['event', 'pose_credit_offer_shown']);
    expect(getStored()).toBeNull();
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/pose/jobs')).toHaveLength(1);
  });

  it('shows the honest exhausted-trial copy with the per-image price and the reason', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session'
      ? Response.json({ ready: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 })
      : Response.json({ status: 'trial_limit_reached', error: 'The daily trial limit has been reached.', reason: 'owner_limit', remaining: 0 }, { status: 429 }));
    const { app } = await mount(null, fetcher as typeof fetch);
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const text = JSON.stringify(app.toJSON());
    expect(text).toContain('You’ve used your 3 free generations today');
    expect(text).toContain('$1.00 / credit');
    expect(text).toContain('never expire, no subscription');
    expect(text).toContain('Free generations reset at 00:00 UTC.');
    expect(text).not.toContain('Free trial unavailable right now');
    // The server-computed quota indicator shows the exhausted state.
    expect(text).toContain('0 / 3 free generations left today');
  });

  it('shows the quota indicator from the server count after each accepted trial', async () => {
    let created = 0;
    const fetcher = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session'
      ? Response.json({ ready: true, remaining: 2, dailyOwnerLimit: 3, dailySiteLimit: 30 })
      : Response.json({ id: `11234567-89ab-4cde-8fab-0123456789ab${created++}`, status: 'accepted', billing: 'trial', remaining: 1 }, { headers: { 'content-type': 'application/json' } }));
    const { app } = await mount(null, fetcher as typeof fetch);
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    expect(JSON.stringify(app.toJSON())).not.toContain('free generations left today');
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(JSON.stringify(app.toJSON())).toContain('1 / 3 free generations left today');
    // A paid generation clears the trial indicator instead of counting down further.
    const paidFetcher = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session'
      ? Response.json({ ready: true, remaining: 2, dailyOwnerLimit: 3, dailySiteLimit: 30 })
      : Response.json({ id: '21234567-89ab-4cde-8fab-0123456789ab', status: 'accepted', billing: 'credits' }, { headers: { 'content-type': 'application/json' } }));
    const paidApp = await mount(null, paidFetcher as typeof fetch);
    await act(() => paidApp.app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => paidApp.app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { paidApp.app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(JSON.stringify(paidApp.app.toJSON())).not.toContain('free generations left today');
  });

  it('shows the returning visitor their remaining trial count before any submission', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      if (input === '/api/pose/session') return new Response(null, { status: 204 });
      throw new Error(`Unexpected request: ${String(input)}`);
    });
    // The mount-time quota lookup answers 200 with the server-computed allowance.
    const returning = await mount(null, fetcher as typeof fetch, false, undefined, { remaining: 1 });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(JSON.stringify(returning.app.toJSON())).toContain('1 / 3 free generations left today');
    // Without a pose session the endpoint's 401 keeps the workspace quiet.
    const anonymous = await mount(null, fetcher as typeof fetch);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(JSON.stringify(anonymous.app.toJSON())).not.toContain('free generations left today');
  });

  it('keeps the Starter offer hidden while the exhausted trial runs and shows it once when the task finishes', async () => {
    const third = '31234567-89ab-4cde-8fab-0123456789ab';
    let jobs = 0;
    let polls = 0;
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      if (input === '/api/pose/session') return new Response(JSON.stringify({ ready: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 }), { headers: { 'content-type': 'application/json' } });
      if (input === '/api/pose/jobs') {
        jobs += 1;
        if (jobs === 1) return new Response(JSON.stringify({ id: third, status: 'accepted', billing: 'trial', remaining: 0 }), { headers: { 'content-type': 'application/json' } });
        return new Response(JSON.stringify({ status: 'trial_limit_reached', error: 'The daily trial limit has been reached.', reason: 'owner_limit', remaining: 0 }), { status: 429, headers: { 'content-type': 'application/json' } });
      }
      if (input === `/api/pose/jobs/${third}`) {
        polls += 1;
        return polls === 1
          ? new Response(JSON.stringify({ id: third, status: 'queued' }), { headers: { 'content-type': 'application/json' } })
          : new Response(JSON.stringify({ id: third, status: 'succeeded', resultUrl: `/api/pose/jobs/${third}/result` }), { headers: { 'content-type': 'application/json' } });
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    });
    // Text-only input keeps this flow free of image preparation; the third attempt is
    // accepted with remaining = 0 and the task starts queued.
    const { app, fire, gtag } = await mount(null, fetcher as typeof fetch);
    const offer = () => app.root.findAll((node) => node.type === 'button' && node.children.includes('Get 5 generations for $4.99'));
    const shown = () => gtag.mock.calls.filter((call) => call[1] === 'pose_credit_offer_shown');
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    // The third request is accepted with remaining = 0; the card must not appear and the
    // shown event must not fire while the task is only queued.
    expect(offer()).toHaveLength(0);
    expect(shown()).toHaveLength(0);
    await fire(2_500);
    expect(offer()).toHaveLength(0);
    expect(shown()).toHaveLength(0);
    await fire(2_500);
    // Once the task finishes the card appears beside the result — exactly once.
    expect(offer()).toHaveLength(1);
    expect(shown()).toHaveLength(1);
    expect(JSON.stringify(app.toJSON())).toContain('You’ve used your 3 free generations today');
    // For a guest with 0 free generations remaining, clicking the primary CTA opens Pricing
    // instead of firing a dead repeat 429 request.
    const primary = app.root.findByProps({ className: 'pg-preview__generate' });
    expect(primary.children.join('')).toContain('Get credits to continue');
    await act(async () => { primary.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(offer()).toHaveLength(1);
    expect(shown()).toHaveLength(1);
    expect(gtag.mock.calls).toContainEqual(['event', 'pose_credit_offer_clicked']);
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/pose/jobs')).toHaveLength(1);
  });

  it('never locks out a signed-in user or pending auth state when guest trial quota is 0', async () => {
    for (const options of [{ signedIn: true }, { authContext: 'loading' as const }]) {
      let submitted = 0;
      const fetcher = vi.fn(async (input: RequestInfo | URL) => {
        if (input === '/api/pose/session') return Response.json({ ready: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 });
        if (input === '/api/pose/jobs') {
          submitted += 1;
          return Response.json({ id: '41234567-89ab-4cde-8fab-0123456789ab', status: 'accepted', billing: 'credits' });
        }
        throw new Error(`Unexpected request: ${String(input)}`);
      });
      const { app } = await mount(null, fetcher as typeof fetch, false, undefined, { remaining: 0 }, options);
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
      await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
      const generate = app.root.findByProps({ className: 'pg-preview__generate' });
      expect(generate.props.disabled).toBe(false);
      expect(generate.children.join('')).toContain('Generate image');
      await act(async () => { generate.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(submitted).toBe(1);
      await act(() => renderer!.unmount());
      renderer = undefined;
    }
  });

  it('stops repeat 402/429 clicks by switching the primary CTA to Pricing and allows signed-in retry after top-up', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session'
      ? new Response(null, { status: 204 })
      : Response.json({ status: 'credits_required', error: 'Not enough credits.' }, { status: 402 }));
    const { app, gtag, dispatchEvent } = await mount(null, fetcher as typeof fetch, false, undefined, null, { signedIn: true });
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/pose/jobs')).toHaveLength(1);
    expect(gtag.mock.calls).toContainEqual(['event', 'pose_request_4xx', { status_code: 402, error_code: 'credits_required', auth_state: 'signed_in' }]);
    // Second click opens Pricing instead of looping another 402.
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls.filter(([url]) => url === '/api/pose/jobs')).toHaveLength(1);
    expect(dispatchEvent).toHaveBeenCalled();
    expect(gtag.mock.calls).toContainEqual(['event', 'pose_credit_offer_clicked']);
  });

  it('shows a non-blocking multi-person prompt hint without blocking submission', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 204 }));
    const { app } = await mount(null, fetcher as typeof fetch);
    const brief = () => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief'));
    const hint = () => app.root.findAll((node) => node.props.className === 'pg-preview__multi-person-hint');
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(() => brief().props.onChange({ target: { value: 'A standing adult woman' } }));
    expect(hint()).toHaveLength(0);
    await act(() => brief().props.onChange({ target: { value: 'Two adults embracing' } }));
    expect(hint()).toHaveLength(1);
    // Hint is non-blocking: Generate remains enabled.
    expect(app.root.findByProps({ className: 'pg-preview__generate' }).props.disabled).toBe(false);
  });

  it('tracks 5xx, fetch network errors, needs_attention, and failed terminal error_code', async () => {
    // 1) HTTP 503 with fixed enum status
    const fetcher503 = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session'
      ? new Response(null, { status: 204 })
      : Response.json({ status: 'workflow_dispatch_failed', error: 'dispatch failed' }, { status: 503 }));
    const first = await mount(null, fetcher503 as typeof fetch);
    await act(() => first.app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'standing' } }));
    await act(() => first.app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { first.app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(first.gtag.mock.calls).toContainEqual(['event', 'pose_request_5xx', { status_code: 503, error_code: 'workflow_dispatch_failed', auth_state: 'guest' }]);
    expect(first.gtag.mock.calls.some((call) => call[1] === 'pose_request_network_error')).toBe(false);
    await act(() => renderer!.unmount()); renderer = undefined;

    // 2) Fetch exception -> pose_request_network_error
    const fetcherErr = vi.fn(async (input: RequestInfo | URL) => {
      if (input === '/api/pose/session') return new Response(null, { status: 204 });
      throw new TypeError('Failed to fetch');
    });
    const second = await mount(null, fetcherErr as typeof fetch);
    await act(() => second.app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'standing' } }));
    await act(() => second.app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { second.app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(second.gtag.mock.calls).toContainEqual(['event', 'pose_request_network_error', { error_code: 'network_error', auth_state: 'guest' }]);
    await act(() => renderer!.unmount()); renderer = undefined;

    // 3) Polling halts on needs_attention -> pose_needs_attention
    const fetcherAttention = vi.fn(async () => Response.json({ id, status: 'needs_attention' }));
    const third = await mount(JSON.stringify({ id, key: 'request-attn' }), fetcherAttention as typeof fetch);
    await third.fire(2_500);
    expect(third.gtag.mock.calls).toContainEqual(['event', 'pose_needs_attention']);
    await act(() => renderer!.unmount()); renderer = undefined;

    // 4) Polling ends in failed with server errorCode -> pose_failed_terminal with error_code
    const fetcherFailed = vi.fn(async () => Response.json({ id, status: 'failed', error: 'Upstream failed', errorCode: 'upstream_failed' }));
    const fourth = await mount(JSON.stringify({ id, key: 'request-fail' }), fetcherFailed as typeof fetch);
    await fourth.fire(2_500);
    expect(fourth.gtag.mock.calls).toContainEqual(['event', 'pose_failed_terminal', { error_code: 'upstream_failed' }]);
  });

  it.each(upperBodyLibraryPoses)('prepares the whole $id image for a mocked generation request', async (pose) => {
    vi.stubGlobal('Image', class { src = ''; decode = () => Promise.resolve(); });
    const drawImage = vi.fn();
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage }), toBlob: (callback: (blob: Blob) => void) => callback(new Blob(['mock image'], { type: 'image/png' })) };
    vi.stubGlobal('document', { createElement: () => canvas });
    const fetcher = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => input === '/api/pose/session'
      ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ id, status: 'queued' }), { headers: { 'content-type': 'application/json' } }));
    const { app } = await mount(null, fetcher as typeof fetch, true, pose);
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(canvas.width).toBe(pose.width);
    expect(canvas.height).toBe(pose.height);
    expect(drawImage).toHaveBeenCalledWith(expect.objectContaining({ src: pose.source }), 0, 0, pose.width, pose.height, 0, 0, pose.width, pose.height);
    const submission = fetcher.mock.calls.find(([url]) => url === '/api/pose/jobs');
    expect(submission).toBeDefined();
    const input = submission![1]!.body as FormData;
    expect(input.get('pose')).toBeInstanceOf(File);
    expect(input.get('photo')).toBeNull();
  });

  it.each(['decode', 'canvas'] as const)('stops a stalled %s before starting a generation and ignores late completion', async (stalled) => {
    let finishDecode!: () => void;
    let finishBlob!: (blob: Blob | null) => void;
    const decode = vi.fn(() => stalled === 'decode' ? new Promise<void>((resolve) => { finishDecode = resolve; }) : Promise.resolve());
    vi.stubGlobal('Image', class { src = ''; decode = decode; });
    const drawImage = vi.fn();
    const toBlob = vi.fn((callback: (blob: Blob | null) => void) => { finishBlob = callback; });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ drawImage }), toBlob }) });
    const fetcher = vi.fn(async () => new Response(null, { status: 204 }));
    const { app, fire, getStored, gtag } = await mount(null, fetcher as typeof fetch, true);
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(decode).toHaveBeenCalledTimes(1);
    if (stalled === 'canvas') expect(toBlob).toHaveBeenCalledTimes(1);
    await fire(20_000);
    expect(gtag.mock.calls).toEqual([['event', 'pose_setup_started'], ['event', 'pose_prepare_failed']]);
    expect(fetcher).not.toHaveBeenCalled();
    expect(getStored()).toBeNull();
    expect(app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.disabled).toBe(false);
    expect(app.root.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('pose reference'))).toHaveLength(1);
    await act(async () => { if (stalled === 'decode') finishDecode(); else finishBlob(new Blob(['image'], { type: 'image/png' })); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher).not.toHaveBeenCalled();
    if (stalled === 'decode') expect(drawImage).not.toHaveBeenCalled();
  });

  it('submits the prepared reference when decoding and conversion complete', async () => {
    vi.stubGlobal('Image', class { src = ''; decode = () => Promise.resolve(); });
    const drawImage = vi.fn();
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ drawImage }), toBlob: (callback: (blob: Blob) => void) => callback(new Blob(['pose image'], { type: 'image/png' })) }) });
    const fetcher = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => input === '/api/pose/session'
      ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ id, status: 'queued' }), { headers: { 'content-type': 'application/json' } }));
    const { app, getStored, gtag } = await mount(null, fetcher as typeof fetch, true);
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(drawImage).toHaveBeenCalledOnce();
    const pose = maleLibraryPoses[0]!;
    expect(drawImage).toHaveBeenCalledWith(expect.objectContaining({ src: pose.source }), 0, 0, pose.width, pose.height, 0, 0, pose.width, pose.height);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/pose/session', '/api/pose/jobs']);
    const form = fetcher.mock.calls[1]![1]!.body as FormData;
    expect(await (form.get('pose') as Blob).text()).toBe('pose image');
    expect(JSON.parse(getStored()!).id).toBe(id);
    expect(gtag.mock.calls).toEqual([['event', 'pose_setup_started'], ['event', 'pose_generation_attempted']]);
  });

  it('does not submit after the workspace unmounts while decoding', async () => {
    let finishDecode!: () => void;
    vi.stubGlobal('Image', class { src = ''; decode = () => new Promise<void>((resolve) => { finishDecode = resolve; }); });
    const fetcher = vi.fn(async () => new Response(null, { status: 204 }));
    const { app, timers, gtag } = await mount(null, fetcher as typeof fetch, true);
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    await act(() => { renderer!.unmount(); renderer = undefined; });
    await act(async () => { finishDecode(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(timers.size).toBe(0);
    expect(fetcher).not.toHaveBeenCalled();
    expect(gtag.mock.calls).toEqual([['event', 'pose_setup_started']]);
  });

  it('retries a hung status check for the same task and ignores a late response', async () => {
    let finish!: (response: Response) => void;
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>((resolve) => { finish = resolve; }));
    const { app, fire, getStored } = await mount(JSON.stringify({ id, key: 'request-key-1' }), fetcher as typeof fetch);
    await fire(2_500);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await fire(20_000);
    expect(fetcher.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(app.root.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('checking the same task'))).toHaveLength(1);
    expect(JSON.parse(getStored()!)).toEqual({ id, key: 'request-key-1' });
    await act(async () => { finish(new Response(JSON.stringify({ id, status: 'failed' }))); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(app.root.findAll((node) => node.children.includes('Generation failed'))).toHaveLength(0);
    await fire(2_500);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`/api/pose/jobs/${id}`, `/api/pose/jobs/${id}`]);
  });

  it('preserves the original key when submission times out and never starts a second generation', async () => {
    let finish!: (response: Response) => void;
    const fetcher = vi.fn((input: RequestInfo | URL, _init?: RequestInit) => {
      if (input === '/api/pose/session') return Promise.resolve(new Response(null, { status: 204 }));
      if (input === '/api/pose/jobs') return new Promise<Response>((resolve) => { finish = resolve; });
      if (input === '/api/pose/recover') return Promise.resolve(new Response(JSON.stringify({ id, status: 'queued' }), { headers: { 'content-type': 'application/json' } }));
      throw new Error('Unexpected request');
    });
    const { app, fire, getStored, gtag } = await mount(null, fetcher as typeof fetch);
    const textarea = app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief'));
    await act(() => textarea.props.onChange({ target: { value: 'standing pose' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/pose/session', '/api/pose/jobs']);
    const key = JSON.parse(getStored()!).key;
    expect(key).toBeTruthy();
    await fire(90_000);
    expect(fetcher.mock.calls[1]![1]!.signal!.aborted).toBe(true);
    expect(JSON.parse(getStored()!).key).toBe(key);
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Check previous request'))).toHaveLength(1);
    await act(async () => { app.root.find((node) => node.type === 'button' && node.children.includes('Check previous request')).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/pose/session', '/api/pose/jobs', '/api/pose/recover']);
    expect(fetcher.mock.calls[2]![1]!.headers).toEqual({ 'Idempotency-Key': key });
    expect(JSON.parse(getStored()!)).toEqual({ id, key });
    await act(async () => { finish(new Response(JSON.stringify({ error: 'late response' }), { status: 429 })); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(JSON.parse(getStored()!)).toEqual({ id, key });
    expect(gtag.mock.calls).toEqual([
      ['event', 'pose_setup_started'],
      ['event', 'pose_generation_attempted'],
      ['event', 'pose_request_network_error', { error_code: 'timeout', auth_state: 'guest' }],
    ]);
  });

  it('does not submit a generation when session setup times out', async () => {
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>(() => {}));
    const { app, fire, getStored, gtag } = await mount(null, fetcher as typeof fetch);
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'standing pose' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/pose/session']);
    await fire(20_000);
    expect(fetcher.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(getStored()).toBeNull();
    expect(app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.disabled).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(gtag.mock.calls).toEqual([['event', 'pose_setup_started'], ['event', 'pose_session_setup_failed']]);
  });

  it('records an initial 4xx response with fixed enums without sending the error or input to analytics', async () => {
    const fetcher = vi.fn(async (url: RequestInfo | URL) => url === '/api/pose/session'
      ? new Response(null, { status: 204 })
      : new Response(JSON.stringify({ error: 'private details' }), { status: 429, headers: { 'content-type': 'application/json' } }));
    const { app, gtag } = await mount(null, fetcher as typeof fetch);
    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'private prompt' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(gtag.mock.calls).toEqual([
      ['event', 'pose_setup_started'],
      ['event', 'pose_generation_attempted'],
      ['event', 'pose_request_4xx', { status_code: 429, error_code: 'other', auth_state: 'guest' }],
    ]);
    expect(JSON.stringify(gtag.mock.calls)).not.toContain('private details');
    expect(JSON.stringify(gtag.mock.calls)).not.toContain('private prompt');
  });

  it('lets a visitor retry a hung recovery with the same saved key', async () => {
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>(() => {}));
    const { app, fire, getStored } = await mount(JSON.stringify({ key: 'request-key-1' }), fetcher as typeof fetch);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await fire(20_000);
    expect(fetcher.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(JSON.parse(getStored()!)).toEqual({ key: 'request-key-1' });
    const retry = app.root.find((node) => node.type === 'button' && node.children.includes('Check previous request'));
    expect(retry.props.disabled).toBe(false);
    await act(() => retry.props.onClick());
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/pose/recover', '/api/pose/recover']);
    expect(fetcher.mock.calls[1]![1]!.headers).toEqual({ 'Idempotency-Key': 'request-key-1' });
  });

  it('also times out a stalled response body and aborts in-flight work when unmounted', async () => {
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => Promise.resolve({ ok: true, status: 200, json: () => new Promise(() => {}) } as Response));
    const { app, fire, getStored, timers } = await mount(JSON.stringify({ key: 'request-key-1' }), fetcher as typeof fetch);
    await fire(20_000);
    expect(fetcher.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(JSON.parse(getStored()!)).toEqual({ key: 'request-key-1' });
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Check previous request')).props.onClick());
    expect(fetcher).toHaveBeenCalledTimes(2);
    await act(async () => { renderer!.unmount(); renderer = undefined; await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls[1]![1]!.signal!.aborted).toBe(true);
    expect(timers.size).toBe(0);
    expect(JSON.parse(getStored()!)).toEqual({ key: 'request-key-1' });
  });

  it.each(['headers', 'body'] as const)('reports a stalled result download at the %s stage without creating a generation', async (stage) => {
    let finish!: (value: Response | Blob) => void;
    const pending = new Promise<Response | Blob>((resolve) => { finish = resolve; });
    let attempts = 0;
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => ++attempts > 1
      ? Promise.resolve(new Response(new Blob(['retry'], { type: 'image/png' })))
      : stage === 'headers' ? pending as Promise<Response>
        : Promise.resolve({ ok: true, blob: () => pending as Promise<Blob> } as Response));
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:download');
    const click = vi.fn();
    vi.stubGlobal('document', { createElement: () => ({ click }) });
    const { app, fire } = await mount(id, fetcher as typeof fetch);
    const download = app.root.find((node) => node.type === 'button' && node.children.includes('Download previous result ↓'));
    await act(async () => { download.props.onClick(); await Promise.resolve(); });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`/api/pose/jobs/${id}/result?download=1`]);
    await fire(60_000);
    expect(fetcher.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(download.parent!.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('Could not download'))).toHaveLength(1);
    await act(async () => { finish(stage === 'headers' ? new Response(new Blob(['image'])) : new Blob(['image'])); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(createUrl).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => { download.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(click).toHaveBeenCalledOnce();
    expect(download.parent!.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('Could not download'))).toHaveLength(0);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`/api/pose/jobs/${id}/result?download=1`, `/api/pose/jobs/${id}/result?download=1`]);
  });

  it('maps arbitrary snake_case server reason/errorCode values to other in GA4 events', async () => {
    const fetcher429 = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session'
      ? new Response(null, { status: 204 })
      : Response.json({ status: 'trial_limit_reached', reason: 'jane_doe', error: 'limit' }, { status: 429 }));
    const first = await mount(null, fetcher429 as typeof fetch);
    await act(() => first.app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'standing' } }));
    await act(() => first.app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { first.app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(first.gtag.mock.calls).toContainEqual(['event', 'pose_request_4xx', { status_code: 429, error_code: 'other', auth_state: 'guest' }]);
    expect(JSON.stringify(first.gtag.mock.calls)).not.toContain('jane_doe');
    await act(() => renderer!.unmount()); renderer = undefined;

    const fetcherFailed = vi.fn(async () => Response.json({ id, status: 'failed', error: 'Failed', errorCode: 'private_prompt' }));
    const second = await mount(JSON.stringify({ id, key: 'request-fail-pii' }), fetcherFailed as typeof fetch);
    await second.fire(2_500);
    expect(second.gtag.mock.calls).toContainEqual(['event', 'pose_failed_terminal', { error_code: 'other' }]);
    expect(JSON.stringify(second.gtag.mock.calls)).not.toContain('private_prompt');
  });

  it('refreshes exhausted guest quota on visibility/focus after UTC rollover and resets CTA without spamming', async () => {
    const winEvents = new EventTarget();
    const docEvents = new EventTarget();
    let visibilityState: 'visible' | 'hidden' = 'visible';
    let currentRemaining = 0;
    let quotaCalls = 0;
    let jobCalls = 0;
    let nowMs = Date.UTC(2026, 11, 26, 23, 59, 50);
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    const origDate = Date;
    class FakeDate extends Date {
      constructor(...args: [] | [number | string | Date]) {
        super(...(args.length === 0 ? [nowMs] : args) as [number]);
      }
      static override now() { return nowMs; }
    }
    vi.stubGlobal('Date', FakeDate);

    const storage = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    });
    vi.stubGlobal('window', {
      gtag: vi.fn(),
      dispatchEvent: vi.fn(),
      addEventListener: winEvents.addEventListener.bind(winEvents),
      removeEventListener: winEvents.removeEventListener.bind(winEvents),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    });
    vi.stubGlobal('document', {
      get visibilityState() { return visibilityState; },
      addEventListener: docEvents.addEventListener.bind(docEvents),
      removeEventListener: docEvents.removeEventListener.bind(docEvents),
    });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (input === '/api/pose/quota') {
        quotaCalls += 1;
        return Response.json({ hasSession: true, remaining: currentRemaining, dailyOwnerLimit: 3, dailySiteLimit: 30 });
      }
      if (input === '/api/pose/jobs') {
        jobCalls += 1;
        return Response.json({ id, status: 'accepted' }, { status: 202 });
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    }) as typeof fetch);

    try {
      await act(() => {
        renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' }));
      });
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      const primary = () => renderer!.root.findByProps({ className: 'pg-preview__generate' });
      expect(quotaCalls).toBe(1);
      expect(primary().children.join('')).toContain('Get credits to continue');
      expect(JSON.stringify(renderer!.toJSON())).toContain('0 / 3 free generations left today');

      // Rapid focus within cooldown on the same UTC day must not spam /api/pose/quota.
      nowMs += 1_000;
      await act(async () => {
        winEvents.dispatchEvent(new Event('focus'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(quotaCalls).toBe(1);

      // After cooldown, still remaining = 0 -> stays locked on Get credits to continue.
      nowMs += 6_000;
      await act(async () => {
        docEvents.dispatchEvent(new Event('visibilitychange'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(quotaCalls).toBe(2);
      expect(primary().children.join('')).toContain('Get credits to continue');

      // Advance past 00:00 UTC rollover -> visibility return immediately refreshes quota and resets CTA.
      nowMs = Date.UTC(2026, 11, 27, 0, 0, 2);
      currentRemaining = 3;
      await act(async () => {
        docEvents.dispatchEvent(new Event('visibilitychange'));
        // Back-to-back focus event right after visibilitychange must not double-fetch.
        winEvents.dispatchEvent(new Event('focus'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(quotaCalls).toBe(3);
      expect(jobCalls).toBe(0);
      expect(primary().children.join('')).toContain('Generate image');
      expect(JSON.stringify(renderer!.toJSON())).toContain('3 / 3 free generations left today');
      expect(renderer!.root.findAll((node) => node.type === 'button' && node.children.includes('Check daily quota again'))).toHaveLength(0);
    } finally {
      vi.stubGlobal('Date', origDate);
      nowSpy.mockRestore();
    }
  });

  it('lets an exhausted guest explicitly check daily quota again without posting a job', async () => {
    let currentRemaining = 0;
    let quotaCalls = 0;
    let jobCalls = 0;
    const storage = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    });
    vi.stubGlobal('window', {
      gtag: vi.fn(),
      dispatchEvent: vi.fn(),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (input === '/api/pose/quota') {
        quotaCalls += 1;
        return quotaCalls === 1
          ? Response.json({ error: 'no session' }, { status: 401 })
          : Response.json({ hasSession: true, remaining: currentRemaining, dailyOwnerLimit: 3, dailySiteLimit: 30 });
      }
      if (input === '/api/pose/session') return new Response(null, { status: 204 });
      if (input === '/api/pose/jobs') {
        jobCalls += 1;
        return Response.json({ status: 'trial_limit_reached', reason: 'owner_limit', remaining: 0, error: 'The daily trial limit has been reached.' }, { status: 429 });
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    }) as typeof fetch);

    await act(() => {
      renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' }));
    });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const app = renderer!;

    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(jobCalls).toBe(1);
    expect(quotaCalls).toBe(1);
    const primary = () => app.root.findByProps({ className: 'pg-preview__generate' });
    const recheck = () => app.root.findAll((node) => node.type === 'button' && node.children.includes('Check daily quota again'));
    expect(primary().children.join('')).toContain('Get credits to continue');
    expect(recheck()).toHaveLength(1);

    // Clicking when still 0 stays locked and sends zero POST /api/pose/jobs.
    await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(quotaCalls).toBe(2);
    expect(jobCalls).toBe(1);
    expect(primary().children.join('')).toContain('Get credits to continue');
    expect(recheck()).toHaveLength(1);

    // Once server quota returns > 0, clicking resets creditOffer and CTA back to Generate image.
    currentRemaining = 3;
    await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(quotaCalls).toBe(3);
    expect(jobCalls).toBe(1);
    expect(primary().children.join('')).toContain('Generate image');
    expect(recheck()).toHaveLength(0);
    expect(JSON.stringify(app.toJSON())).toContain('3 / 3 free generations left today');
  });

  it('refreshes quota and avoids locking the CTA when a trial job ends in a zero-cost pre-submit failure', async () => {
    const third = '51234567-89ab-4cde-8fab-0123456789ab';
    let quotaRemaining = 1;
    let quotaCalls = 0;
    const timers = new Map<number, { callback: () => void; delay: number }>();
    let nextTimer = 0;
    const gtag = vi.fn();
    const storage = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    });
    vi.stubGlobal('window', {
      gtag,
      dispatchEvent: vi.fn(),
      setTimeout: (callback: () => void, delay: number) => { const key = ++nextTimer; timers.set(key, { callback, delay }); return key; },
      clearTimeout: (key: number) => timers.delete(key),
    });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (input === '/api/pose/quota') {
        quotaCalls += 1;
        return Response.json({ hasSession: true, remaining: quotaRemaining, dailyOwnerLimit: 3, dailySiteLimit: 30 });
      }
      if (input === '/api/pose/session') return Response.json({ ready: true, remaining: 1, dailyOwnerLimit: 3, dailySiteLimit: 30 });
      if (input === '/api/pose/jobs') {
        quotaRemaining = 0;
        return Response.json({ id: third, status: 'accepted', billing: 'trial', remaining: 0 }, { status: 202 });
      }
      if (input === `/api/pose/jobs/${third}`) {
        quotaRemaining = 1;
        return Response.json({ id: third, status: 'failed', error: 'Pricing or preparation failed.', errorCode: 'workflow_pre_submit_failed' });
      }
      throw new Error(`Unexpected request: ${String(input)}`);
    }) as typeof fetch);

    await act(() => {
      renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' }));
    });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const app = renderer!;
    expect(quotaCalls).toBe(1);

    await act(() => app.root.find((node) => node.type === 'textarea' && String(node.props.id).endsWith('-brief')).props.onChange({ target: { value: 'A standing adult figure' } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app.root.findByProps({ className: 'pg-preview__generate' }).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const poll = [...timers].find(([, timer]) => timer.delay === 2_500);
    expect(poll).toBeDefined();
    timers.delete(poll![0]);
    await act(async () => { poll![1].callback(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

    expect(quotaCalls).toBe(2);
    expect(gtag.mock.calls.some((call) => call[1] === 'pose_credit_offer_shown')).toBe(false);
    expect(gtag.mock.calls).toContainEqual(['event', 'pose_failed_terminal', { error_code: 'workflow_pre_submit_failed' }]);
    const primary = app.root.findByProps({ className: 'pg-preview__generate' });
    expect(primary.children.join('')).toContain('Generate image');
    expect(JSON.stringify(app.toJSON())).toContain('1 / 3 free generations left today');
  });

  it('times out a hung quota fetch, cleans up the timer, re-enables manual refresh, and succeeds on retry', async () => {
    const winEvents = new EventTarget();
    const docEvents = new EventTarget();
    const timers = new Map<number, { callback: () => void; delay: number }>();
    let nextTimer = 0;
    let quotaCalls = 0;
    let hungSignal: AbortSignal | undefined;
    let resolveHungFetch!: (response: Response) => void;
    let nowMs = Date.UTC(2026, 11, 26, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    const storage = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    });
    vi.stubGlobal('window', {
      gtag: vi.fn(),
      dispatchEvent: vi.fn(),
      addEventListener: winEvents.addEventListener.bind(winEvents),
      removeEventListener: winEvents.removeEventListener.bind(winEvents),
      setTimeout: (callback: () => void, delay: number) => { const key = ++nextTimer; timers.set(key, { callback, delay }); return key; },
      clearTimeout: (key: number) => { timers.delete(key); },
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: docEvents.addEventListener.bind(docEvents),
      removeEventListener: docEvents.removeEventListener.bind(docEvents),
    });
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (input !== '/api/pose/quota') throw new Error(`Unexpected request: ${String(input)}`);
      quotaCalls += 1;
      if (quotaCalls === 1) {
        return Promise.resolve(Response.json({ hasSession: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
      }
      if (quotaCalls === 2) {
        hungSignal = init?.signal ?? undefined;
        return new Promise<Response>((resolve) => { resolveHungFetch = resolve; });
      }
      return Promise.resolve(Response.json({ hasSession: true, remaining: 3, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
    }) as typeof fetch);

    try {
      await act(() => {
        renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' }));
      });
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      const app = renderer!;
      expect(quotaCalls).toBe(1);
      expect(timers.size).toBe(0);

      const recheck = () => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__remove pg-preview__quota-refresh');
      expect(recheck()).toHaveLength(1);
      expect(recheck()[0]!.props.disabled).toBe(false);

      // Start manual refresh whose fetch hangs.
      await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(quotaCalls).toBe(2);
      expect(recheck()[0]!.props.disabled).toBe(true);
      expect(recheck()[0]!.children.join('')).toBe('Checking daily quota…');
      expect(timers.size).toBe(1);
      const timeoutEntry = [...timers].find(([, timer]) => timer.delay === 10_000);
      expect(timeoutEntry).toBeDefined();

      // Automatic focus/visibilitychange while a manual request is in flight must not stomp it.
      nowMs += 6_000;
      await act(async () => {
        winEvents.dispatchEvent(new Event('focus'));
        docEvents.dispatchEvent(new Event('visibilitychange'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(quotaCalls).toBe(2);
      expect(hungSignal?.aborted).toBe(false);

      // Timeout aborts the hung fetch, cleans up the timer, and re-enables the button.
      timers.delete(timeoutEntry![0]);
      await act(async () => { timeoutEntry![1].callback(); await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(hungSignal?.aborted).toBe(true);
      expect(timers.size).toBe(0);
      expect(recheck()).toHaveLength(1);
      expect(recheck()[0]!.props.disabled).toBe(false);
      expect(recheck()[0]!.children.join('')).toBe('Check daily quota again');

      // Late resolution of the timed-out fetch must be ignored.
      await act(async () => {
        resolveHungFetch(Response.json({ hasSession: true, remaining: 2, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(JSON.stringify(app.toJSON())).toContain('0 / 3 free generations left today');
      expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Get credits to continue');

      // Manual retry now starts cleanly and updates quota + CTA.
      await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(quotaCalls).toBe(3);
      expect(timers.size).toBe(0);
      expect(recheck()).toHaveLength(0);
      expect(JSON.stringify(app.toJSON())).toContain('3 / 3 free generations left today');
      expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Generate image');
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('times out a hung quota response.json() body read, cleans up the timer, re-enables manual refresh, and succeeds on retry', async () => {
    const timers = new Map<number, { callback: () => void; delay: number }>();
    let nextTimer = 0;
    let quotaCalls = 0;
    let hungSignal: AbortSignal | undefined;
    let resolveHungJson!: (body: { hasSession: boolean; remaining: number; dailyOwnerLimit: number; dailySiteLimit: number }) => void;
    const storage = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    });
    vi.stubGlobal('window', {
      gtag: vi.fn(),
      dispatchEvent: vi.fn(),
      setTimeout: (callback: () => void, delay: number) => { const key = ++nextTimer; timers.set(key, { callback, delay }); return key; },
      clearTimeout: (key: number) => { timers.delete(key); },
    });
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (input !== '/api/pose/quota') throw new Error(`Unexpected request: ${String(input)}`);
      quotaCalls += 1;
      if (quotaCalls === 1) {
        return Promise.resolve(Response.json({ hasSession: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
      }
      if (quotaCalls === 2) {
        hungSignal = init?.signal ?? undefined;
        // HTTP 200 headers arrive immediately, but response.json() ignores signal and stalls.
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => new Promise((resolve) => { resolveHungJson = resolve; }),
        } as Response);
      }
      return Promise.resolve(Response.json({ hasSession: true, remaining: 3, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
    }) as typeof fetch);

    await act(() => {
      renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' }));
    });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    const app = renderer!;
    const recheck = () => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__remove pg-preview__quota-refresh');
    expect(recheck()).toHaveLength(1);

    await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(quotaCalls).toBe(2);
    expect(recheck()[0]!.props.disabled).toBe(true);
    const timeoutEntry = [...timers].find(([, timer]) => timer.delay === 10_000);
    expect(timeoutEntry).toBeDefined();

    timers.delete(timeoutEntry![0]);
    await act(async () => { timeoutEntry![1].callback(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(hungSignal?.aborted).toBe(true);
    expect(timers.size).toBe(0);
    expect(recheck()[0]!.props.disabled).toBe(false);
    expect(recheck()[0]!.children.join('')).toBe('Check daily quota again');

    // Late resolution of the hung json() must not mutate quota or CTA.
    await act(async () => {
      resolveHungJson({ hasSession: true, remaining: 2, dailyOwnerLimit: 3, dailySiteLimit: 30 });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(JSON.stringify(app.toJSON())).toContain('0 / 3 free generations left today');
    expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Get credits to continue');

    // Retry succeeds and resets CTA.
    await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(quotaCalls).toBe(3);
    expect(timers.size).toBe(0);
    expect(recheck()).toHaveLength(0);
    expect(JSON.stringify(app.toJSON())).toContain('3 / 3 free generations left today');
    expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Generate image');
  });

  it('aborts a hung automatic focus/visibility quota request when manual Check daily quota again is clicked and ignores stale responses', async () => {
    const winEvents = new EventTarget();
    const docEvents = new EventTarget();
    const timers = new Map<number, { callback: () => void; delay: number }>();
    let nextTimer = 0;
    let quotaCalls = 0;
    let autoSignal: AbortSignal | undefined;
    let resolveAutoFetch!: (response: Response) => void;
    let manualSignal: AbortSignal | undefined;
    let resolveManualFetch!: (response: Response) => void;
    let nowMs = Date.UTC(2026, 11, 26, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    const storage = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    });
    vi.stubGlobal('window', {
      gtag: vi.fn(),
      dispatchEvent: vi.fn(),
      addEventListener: winEvents.addEventListener.bind(winEvents),
      removeEventListener: winEvents.removeEventListener.bind(winEvents),
      setTimeout: (callback: () => void, delay: number) => { const key = ++nextTimer; timers.set(key, { callback, delay }); return key; },
      clearTimeout: (key: number) => { timers.delete(key); },
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: docEvents.addEventListener.bind(docEvents),
      removeEventListener: docEvents.removeEventListener.bind(docEvents),
    });
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (input !== '/api/pose/quota') throw new Error(`Unexpected request: ${String(input)}`);
      quotaCalls += 1;
      if (quotaCalls === 1) {
        return Promise.resolve(Response.json({ hasSession: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
      }
      if (quotaCalls === 2) {
        autoSignal = init?.signal ?? undefined;
        return new Promise<Response>((resolve) => { resolveAutoFetch = resolve; });
      }
      manualSignal = init?.signal ?? undefined;
      return new Promise<Response>((resolve) => { resolveManualFetch = resolve; });
    }) as typeof fetch);

    try {
      await act(() => {
        renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' }));
      });
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      const app = renderer!;
      const recheck = () => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__remove pg-preview__quota-refresh');
      expect(quotaCalls).toBe(1);
      expect(timers.size).toBe(0);

      // Advance past cooldown and trigger an automatic focus refresh that hangs.
      nowMs += 6_000;
      await act(async () => {
        winEvents.dispatchEvent(new Event('focus'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(quotaCalls).toBe(2);
      expect(autoSignal?.aborted).toBe(false);
      expect(timers.size).toBe(1);
      const autoTimerKey = [...timers.keys()][0]!;
      expect(recheck()).toHaveLength(1);
      expect(recheck()[0]!.props.disabled).toBe(false);

      // Clicking "Check daily quota again" supersedes and aborts the hung auto request immediately.
      await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(autoSignal?.aborted).toBe(true);
      expect(timers.has(autoTimerKey)).toBe(false);
      expect(quotaCalls).toBe(3);
      expect(manualSignal?.aborted).toBe(false);
      expect(timers.size).toBe(1);
      expect(recheck()[0]!.props.disabled).toBe(true);

      // Manual request completes with remaining = 3 -> updates quota and resets CTA.
      await act(async () => {
        resolveManualFetch(Response.json({ hasSession: true, remaining: 3, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(timers.size).toBe(0);
      expect(JSON.stringify(app.toJSON())).toContain('3 / 3 free generations left today');
      expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Generate image');
      expect(recheck()).toHaveLength(0);

      // Stale response from the aborted automatic request arriving late must never overwrite newer quota/CTA.
      await act(async () => {
        resolveAutoFetch(Response.json({ hasSession: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(JSON.stringify(app.toJSON())).toContain('3 / 3 free generations left today');
      expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Generate image');
      expect(recheck()).toHaveLength(0);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it('ignores a late stale response.json() from a superseded quota request after a newer response updates state', async () => {
    const docEvents = new EventTarget();
    const timers = new Map<number, { callback: () => void; delay: number }>();
    let nextTimer = 0;
    let quotaCalls = 0;
    let staleSignal: AbortSignal | undefined;
    let resolveStaleJson!: (body: { hasSession: boolean; remaining: number; dailyOwnerLimit: number; dailySiteLimit: number }) => void;
    let nowMs = Date.UTC(2026, 11, 26, 12, 0, 0);
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    const storage = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
      removeItem: (key: string) => { storage.delete(key); },
    });
    vi.stubGlobal('window', {
      gtag: vi.fn(),
      dispatchEvent: vi.fn(),
      setTimeout: (callback: () => void, delay: number) => { const key = ++nextTimer; timers.set(key, { callback, delay }); return key; },
      clearTimeout: (key: number) => { timers.delete(key); },
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: docEvents.addEventListener.bind(docEvents),
      removeEventListener: docEvents.removeEventListener.bind(docEvents),
    });
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      if (input !== '/api/pose/quota') throw new Error(`Unexpected request: ${String(input)}`);
      quotaCalls += 1;
      if (quotaCalls === 1) {
        return Promise.resolve(Response.json({ hasSession: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
      }
      if (quotaCalls === 2) {
        staleSignal = init?.signal ?? undefined;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => new Promise((resolve) => { resolveStaleJson = resolve; }),
        } as Response);
      }
      return Promise.resolve(Response.json({ hasSession: true, remaining: 3, dailyOwnerLimit: 3, dailySiteLimit: 30 }));
    }) as typeof fetch);

    try {
      await act(() => {
        renderer = create(createElement(PoseGeneratorPreview, { choice: null, onChoose: () => {}, library: [], apiMode: 'remote' }));
      });
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      const app = renderer!;
      const recheck = () => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__remove pg-preview__quota-refresh');

      // Automatic visibilitychange request stalls in response.json().
      nowMs += 6_000;
      await act(async () => {
        docEvents.dispatchEvent(new Event('visibilitychange'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(quotaCalls).toBe(2);
      expect(staleSignal?.aborted).toBe(false);

      // Manual check supersedes it and resolves with remaining = 3.
      await act(async () => { recheck()[0]!.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(staleSignal?.aborted).toBe(true);
      expect(quotaCalls).toBe(3);
      expect(timers.size).toBe(0);
      expect(JSON.stringify(app.toJSON())).toContain('3 / 3 free generations left today');
      expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Generate image');

      // Late resolution of the superseded json() with remaining = 0 must not overwrite newer state.
      await act(async () => {
        resolveStaleJson({ hasSession: true, remaining: 0, dailyOwnerLimit: 3, dailySiteLimit: 30 });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(JSON.stringify(app.toJSON())).toContain('3 / 3 free generations left today');
      expect(app.root.findByProps({ className: 'pg-preview__generate' }).children.join('')).toContain('Generate image');
      expect(recheck()).toHaveLength(0);
    } finally {
      nowSpy.mockRestore();
    }
  });
});
