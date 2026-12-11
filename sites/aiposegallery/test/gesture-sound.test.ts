import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

const cue = vi.hoisted(() => ({ play: vi.fn(), close: vi.fn(), enable: vi.fn(), create: vi.fn() }));
vi.mock('../src/site/gesture-sound', () => ({ createGestureSound: cue.create }));
import { GesturePractice } from '../src/site/gesture-practice';

describe('optional timed-pose sound', () => {
  let app: ReactTestRenderer | undefined;
  afterEach(async () => { if (app) await act(() => app!.unmount()); app = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks(); });
  async function mount(initialPoseId?: string) {
    const callbacks = new Map<string, () => void>();
    let tick: (() => void) | undefined;
    let timeout: (() => void) | undefined;
    const doc = { hidden: false, fullscreenEnabled: false, addEventListener: vi.fn((name: string, fn: () => void) => callbacks.set(name, fn)), removeEventListener: vi.fn() };
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('document', doc);
    vi.stubGlobal('window', { setInterval: vi.fn((fn: () => void) => { tick = fn; return 1; }), clearInterval: vi.fn(), setTimeout: vi.fn((fn: () => void) => { timeout = fn; return 2; }), clearTimeout: vi.fn() });
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    cue.enable.mockResolvedValue(undefined);
    cue.create.mockReturnValue({ play: cue.play, close: cue.close, enable: cue.enable });
    await act(() => { app = create(createElement(GesturePractice, initialPoseId ? { initialCategory: 'selected', initialPoseId } : {}), { createNodeMock: () => ({ scrollIntoView: vi.fn() }) }); });
    return { doc, callbacks, tick: () => tick?.(), timeout: () => timeout?.() };
  }
  const checkbox = () => app!.root.find((node) => node.type === 'input' && node.props.type === 'checkbox');
  const start = () => app!.root.find((node) => node.type === 'button' && node.children.includes('Start practice'));
  const load = () => app!.root.find((node) => node.type === 'img' && typeof node.props.onLoad === 'function').props.onLoad();

  it('is silent by default and plays once on an automatic timer transition, not manual navigation', async () => {
    const env = await mount();
    expect(checkbox().props.checked).toBe(false);
    expect(cue.create).not.toHaveBeenCalled();
    await act(async () => checkbox().props.onChange({ target: { checked: true } }));
    expect(checkbox().props.checked).toBe(true);
    await act(() => start().props.onClick());
    await act(load);
    vi.mocked(Date.now).mockReturnValue(61_000);
    await act(env.tick);
    expect(cue.play).toHaveBeenCalledTimes(1);
    await act(env.tick);
    expect(cue.play).toHaveBeenCalledTimes(1);
    await act(() => app!.root.find((node) => node.type === 'button' && node.children.includes('Next pose')).props.onClick());
    expect(cue.play).toHaveBeenCalledTimes(1);
    await act(load);
    await act(() => checkbox().props.onChange({ target: { checked: false } }));
    expect(cue.close).toHaveBeenCalled();
    vi.mocked(Date.now).mockReturnValue(121_000);
    await act(env.tick);
    expect(cue.play).toHaveBeenCalledTimes(1);
  });

  it('does not play while hidden and pauses the running session', async () => {
    const env = await mount();
    await act(async () => checkbox().props.onChange({ target: { checked: true } }));
    await act(() => start().props.onClick());
    await act(load);
    env.doc.hidden = true;
    vi.mocked(Date.now).mockReturnValue(30_000);
    await act(() => env.callbacks.get('visibilitychange')?.());
    vi.mocked(Date.now).mockReturnValue(70_000);
    await act(env.tick);
    expect(cue.play).not.toHaveBeenCalled();
    expect(app!.root.findAll((node) => node.type === 'button' && node.children.includes('Resume'))).toHaveLength(1);
  });

  it('plays once when the final timed pose ends', async () => {
    const env = await mount('walking');
    await act(async () => checkbox().props.onChange({ target: { checked: true } }));
    await act(() => start().props.onClick());
    await act(load);
    vi.mocked(Date.now).mockReturnValue(61_000);
    await act(env.tick);
    expect(cue.play).toHaveBeenCalledTimes(1);
    expect(app!.root.findAll((node) => node.type === 'h2' && node.children.includes('End of the set.'))).toHaveLength(1);
  });

  it('continues silently when enabling fails', async () => {
    await mount();
    cue.enable.mockRejectedValueOnce(new Error('blocked'));
    await act(async () => checkbox().props.onChange({ target: { checked: true } }));
    expect(checkbox().props.checked).toBe(false);
    expect(app!.root.findAll((node) => node.props.role === 'status' && node.children.join('').includes('Practice continues silently'))).toHaveLength(1);
    expect(start().props.disabled).toBe(false);
    expect(cue.close).toHaveBeenCalled();
  });

  it('times out and ignores late successful audio activation', async () => {
    const env = await mount();
    let resolve!: () => void;
    cue.enable.mockReturnValueOnce(new Promise<void>((done) => { resolve = done; }));
    await act(() => checkbox().props.onChange({ target: { checked: true } }));
    expect(checkbox().props.disabled).toBe(true);
    await act(env.timeout);
    await act(async () => resolve());
    expect(checkbox().props.checked).toBe(false);
    expect(checkbox().props.disabled).toBe(false);
    expect(cue.close).toHaveBeenCalled();
  });
});
