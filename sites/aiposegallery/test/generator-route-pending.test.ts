import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ search: { pose: 'walking', view: undefined as string | undefined } }));
vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  const router = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...router,
    createFileRoute: () => (options: object) => ({ options, useSearch: () => state.search }),
    Link: ({ children, ...props }: any) => React.createElement('a', props, children),
  };
});
vi.mock('../src/site/landing-plans', () => ({ LandingPlans: () => null }));
import { Route } from '../src/routes/pose-generator';

describe('generator URL selection during an unresolved task', () => {
  let app: ReactTestRenderer | undefined;
  afterEach(async () => { if (app) await act(() => app!.unmount()); app = undefined; vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  // The workspace queries /api/pose/quota once on mount; assertions track only non-quota traffic.
  const nonQuotaCalls = (fetcher: { mock: { calls: Array<[RequestInfo | URL, RequestInit?]> } }) => fetcher.mock.calls.filter(([url]) => url !== '/api/pose/quota');
  const quietFetch = () => vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/quota'
    ? new Response('{"error":"no session"}', { status: 401, headers: { 'content-type': 'application/json' } })
    : (undefined as unknown as Response));

  it('keeps the original pose while a previous request is unresolved', async () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    const saved = new Map([['aipose:remote-task', JSON.stringify({ id, key: 'request-key-1' })]]);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value), removeItem: (key: string) => saved.delete(key) });
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    vi.stubGlobal('fetch', quietFetch());
    vi.stubEnv('VITE_POSE_TRIAL_ENABLED', 'true');
    state.search = { pose: 'walking', view: undefined };
    await act(() => { app = create(createElement(Route.options.component!)); });
    const selected = () => app!.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__library-button').findByType('strong').children.join('');
    expect(selected()).toBe('Walking');
    expect(app!.root.find((node) => node.type === 'fieldset' && node.props.className === 'pg-preview__form').props.disabled).toBe(true);
    state.search = { pose: 'male-arms-crossed', view: undefined };
    await act(() => app!.update(createElement(Route.options.component!)));
    expect(selected()).toBe('Walking');
    expect(app!.root.findAll((node) => node.props.role === 'status' && node.children.join('').includes('was not selected'))).toHaveLength(1);
    state.search = { pose: 'missing-pose', view: undefined };
    await act(() => app!.update(createElement(Route.options.component!)));
    expect(selected()).toBe('Walking');
    expect(JSON.parse(saved.get('aipose:remote-task')!).id).toBe(id);
    expect(nonQuotaCalls(vi.mocked(fetch))).toHaveLength(0);
  });

  it('preserves a custom pose in a queued request when the URL changes', async () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    const saved = new Map<string, string>();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value), removeItem: (key: string) => saved.delete(key) });
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    const fetcher = vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/session' ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ id, status: 'queued' }), { headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetcher);
    vi.stubEnv('VITE_POSE_TRIAL_ENABLED', 'true');
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:custom-pose');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    state.search = { pose: 'walking', view: undefined };
    await act(() => { app = create(createElement(Route.options.component!)); });
    const poseInput = app!.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-custom-pose'));
    await act(() => poseInput.props.onChange({ target: { files: [new File(['pose'], 'pose.png', { type: 'image/png' })], value: 'pose.png' } }));
    const candidate = app!.root.find((node) => node.type === 'img' && node.props.src === 'blob:custom-pose');
    await act(() => candidate.props.onLoad({ currentTarget: { naturalWidth: 600, naturalHeight: 800 } }));
    await act(() => app!.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    await act(async () => { app!.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(nonQuotaCalls(fetcher).map(([url]) => url)).toEqual(['/api/pose/session', '/api/pose/jobs']);
    state.search = { pose: 'male-arms-crossed', view: undefined };
    await act(() => app!.update(createElement(Route.options.component!)));
    expect(app!.root.findAll((node) => node.type === 'img' && node.props.alt === 'Your selected pose reference' && node.props.src === 'blob:custom-pose').length).toBeGreaterThan(0);
    expect(vi.mocked(URL.revokeObjectURL)).not.toHaveBeenCalledWith('blob:custom-pose');
    expect(JSON.parse(saved.get('aipose:remote-task')!).id).toBe(id);
    expect(nonQuotaCalls(fetcher)).toHaveLength(2);
  });
});
