import { createElement, useState } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PoseGeneratorPreview, type LibraryPose } from '../src/site/pose-generator-preview';
import { poses } from '../src/site/pose-library';

function Harness({ withPose = true }: { withPose?: boolean }) {
  const [choice, setChoice] = useState<LibraryPose | null>(withPose ? poses.find((pose) => pose.id === 'neutral-stance')! : null);
  return createElement(PoseGeneratorPreview, { choice, onChoose: setChoice, library: [...poses], apiMode: 'remote' });
}

describe('example photo', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  async function mount(fetcher: typeof fetch, withPose = true) {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    // The workspace pings /api/pose/quota once on mount; answer it here so the strict
    // fetcher never sees it and stays the sole record of example-photo traffic.
    const shielded: typeof fetch = (input, init) => input === '/api/pose/quota'
      ? Promise.resolve(new Response('{"error":"no session"}', { status: 401, headers: { 'content-type': 'application/json' } }))
      : fetcher(input, init);
    vi.stubGlobal('fetch', shielded as typeof fetch);
    vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:example').mockReturnValueOnce('blob:user-photo');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    await act(() => { renderer = create(createElement(Harness, { withPose })); });
    return renderer!;
  }

  it('loads the AI example into the photo preview without starting generation or bypassing consent', async () => {
    const fetcher = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(new Blob(['example'], { type: 'image/webp' }), { headers: { 'content-type': 'image/webp' } }));
    const app = await mount(fetcher as typeof fetch);
    const example = app.root.find((node) => node.type === 'button' && node.children.includes('Use an AI example photo'));
    await act(async () => { example.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]![0]).toBe('/pose-edit-before.webp');
    const preview = app.root.find((node) => node.type === 'img' && node.props.alt === 'AI-generated example photo');
    await act(() => preview.props.onLoad({ currentTarget: { naturalWidth: 798, naturalHeight: 1100 } }));
    const generate = () => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate');
    expect(generate().props.disabled).toBe(true);
    const consent = app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox');
    await act(() => consent.props.onChange({ target: { checked: true } }));
    expect(generate().props.disabled).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(vi.mocked(URL.createObjectURL).mock.calls[0]![0]).toMatchObject({ name: 'ai-example.webp', type: 'image/webp' });
  });

  it('cannot replace a newly selected photo if the example finishes after it', async () => {
    let finish!: (response: Response) => void;
    const fetcher = vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; }));
    const app = await mount(fetcher as typeof fetch);
    const example = app.root.find((node) => node.type === 'button' && node.children.includes('Use an AI example photo'));
    await act(() => example.props.onClick());
    const consent = app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox');
    await act(() => consent.props.onChange({ target: { checked: true } }));
    expect(app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.disabled).toBe(true);
    const photoInput = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-photo'));
    await act(() => photoInput.props.onChange({ target: { files: [new File(['user'], 'user.jpg', { type: 'image/jpeg' })], value: 'user.jpg' } }));
    await act(async () => { finish(new Response(new Blob(['example'], { type: 'image/webp' }))); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(app.root.findAll((node) => node.type === 'img' && node.props.alt === 'AI-generated example photo')).toHaveLength(0);
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:example');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('submits the example only after consent and an explicit generate action', async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      if (input === '/pose-edit-before.webp') return new Response(new Blob(['example'], { type: 'image/webp' }));
      if (input === '/api/pose/session') return new Response(null, { status: 204 });
      if (input === '/api/pose/jobs') return new Response(JSON.stringify({ id: '01234567-89ab-4cde-8fab-0123456789ab', status: 'queued' }), { headers: { 'content-type': 'application/json' } });
      throw new Error('Unexpected network request');
    });
    const app = await mount(fetcher as typeof fetch, false);
    await act(async () => { app.root.find((node) => node.type === 'button' && node.children.includes('Use an AI example photo')).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const preview = app.root.find((node) => node.type === 'img' && node.props.alt === 'AI-generated example photo');
    await act(() => preview.props.onLoad({ currentTarget: { naturalWidth: 798, naturalHeight: 1100 } }));
    const text = app.root.find((node) => node.type === 'textarea' && typeof node.props.id === 'string' && node.props.id.endsWith('-brief'));
    await act(() => text.props.onChange({ target: { value: 'standing with arms crossed' } }));
    const consent = app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox');
    await act(() => consent.props.onChange({ target: { checked: true } }));
    expect(fetcher).toHaveBeenCalledTimes(1);
    const generate = app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate');
    expect(generate.props.disabled).toBe(false);
    await act(async () => { generate.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/pose-edit-before.webp', '/api/pose/session', '/api/pose/jobs']);
    const body = fetcher.mock.calls[2]![1]!.body as FormData;
    const photo = body.get('photo') as File;
    expect(photo.name).toBe('ai-example.webp');
    expect(await photo.text()).toBe('example');
    expect(body.get('consent')).toBe('yes');
    expect(body.get('prompt')).toBe('standing with arms crossed');
  });

  it('keeps an existing photo available when the example download fails', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 503 }));
    const app = await mount(fetcher as typeof fetch);
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-photo'));
    await act(() => input.props.onChange({ target: { files: [new File(['user'], 'user.jpg', { type: 'image/jpeg' })], value: 'user.jpg' } }));
    const preview = app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo');
    await act(() => preview.props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    await act(async () => { app.root.find((node) => node.type === 'button' && node.children.includes('Use an AI example photo')).props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:example');
    expect(app.root.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('Could not load the example'))).toHaveLength(1);
    const consent = app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox');
    await act(() => consent.props.onChange({ target: { checked: true } }));
    expect(app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.disabled).toBe(false);
  });

  it('times out an unresponsive example, restores the form and ignores a late response', async () => {
    let finish!: (response: Response) => void;
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>((resolve) => { finish = resolve; }));
    const app = await mount(fetcher as typeof fetch);
    const timers: Array<{ callback: () => void; delay: number }> = [];
    vi.stubGlobal('window', { setTimeout: vi.fn((callback: () => void, delay: number) => { timers.push({ callback, delay }); return 7; }), clearTimeout: vi.fn() });
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Use an AI example photo')).props.onClick());
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    expect(app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.disabled).toBe(true);
    expect(timers).toHaveLength(1);
    expect(timers[0]!.delay).toBe(20_000);
    await act(() => timers[0]!.callback());
    expect(fetcher.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.disabled).toBe(false);
    expect(app.root.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('timed out'))).toHaveLength(1);
    await act(async () => { finish(new Response(new Blob(['example'], { type: 'image/webp' }))); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(app.root.findAll((node) => node.type === 'img' && node.props.alt === 'AI-generated example photo')).toHaveLength(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('lets a visitor cancel an unresponsive example without changing their pose', async () => {
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>(() => {}));
    const app = await mount(fetcher as typeof fetch);
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Use an AI example photo')).props.onClick());
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Cancel example')).props.onClick());
    expect(fetcher.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${poses.find((pose) => pose.id === 'neutral-stance')!.name}`)).toHaveLength(1);
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Use an AI example photo'))).toHaveLength(1);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('does not let the timed-out request cancel or replace a newer retry', async () => {
    const finishers: Array<(response: Response) => void> = [];
    const fetcher = vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>((resolve) => { finishers.push(resolve); }));
    const app = await mount(fetcher as typeof fetch);
    const timers: Array<() => void> = [];
    vi.stubGlobal('window', { setTimeout: vi.fn((callback: () => void) => { timers.push(callback); return timers.length; }), clearTimeout: vi.fn() });
    const example = () => app.root.find((node) => node.type === 'button' && node.children.includes('Use an AI example photo'));
    await act(() => example().props.onClick());
    await act(() => timers[0]!());
    await act(() => example().props.onClick());
    expect(fetcher).toHaveBeenCalledTimes(2);
    await act(async () => { finishers[0]!(new Response(new Blob(['old'], { type: 'image/webp' }))); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Cancel example'))).toHaveLength(1);
    expect(fetcher.mock.calls[1]![1]!.signal!.aborted).toBe(false);
    expect(vi.mocked(window.clearTimeout)).not.toHaveBeenCalled();
    await act(async () => { finishers[1]!(new Response(new Blob(['new'], { type: 'image/webp' }))); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(app.root.findAll((node) => node.type === 'img' && node.props.alt === 'AI-generated example photo')).toHaveLength(1);
    expect(vi.mocked(window.clearTimeout)).toHaveBeenCalledWith(2);
    expect(vi.mocked(URL.createObjectURL).mock.calls[0]![0]).toMatchObject({ name: 'ai-example.webp' });
  });
});
