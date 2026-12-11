import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GesturePractice } from '../src/site/gesture-practice';

describe('practice view tools', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  async function mount(fullscreenEnabled = true) {
    const listeners = new Map<string, () => void>();
    const doc = { hidden: false, fullscreenEnabled, fullscreenElement: null as unknown, addEventListener: vi.fn((name: string, fn: () => void) => listeners.set(name, fn)), removeEventListener: vi.fn(), exitFullscreen: vi.fn(async () => { doc.fullscreenElement = null; listeners.get('fullscreenchange')?.(); }) };
    const player = { requestFullscreen: vi.fn(async () => { doc.fullscreenElement = player; listeners.get('fullscreenchange')?.(); }), scrollIntoView: vi.fn() };
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { setInterval: vi.fn(() => 1), clearInterval: vi.fn() });
    vi.stubGlobal('document', doc);
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    // Keep the first full-body source first; native upper-body studies have no crop toggle.
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    await act(() => { renderer = create(createElement(GesturePractice, { initialCategory: 'Upper body' }), { createNodeMock: () => player }); });
    const app = renderer!;
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    await act(() => app.root.find((node) => node.type === 'img' && String(node.props.alt).includes('upper-body detail')).props.onLoad());
    return { app, player, doc, listeners };
  }

  it('mirrors the image while preserving the running timer and the selected detail view', async () => {
    const { app } = await mount();
    const mirror = () => app.root.find((node) => node.type === 'button' && node.children.includes('Mirror image'));
    await act(() => mirror().props.onClick());
    expect(mirror().props['aria-pressed']).toBe(true);
    expect(app.root.find((node) => node.props.className?.includes?.('gesture__image-frame--mirrored')).props.className).toContain('gesture__image-frame--upper-detail');
    expect(app.root.findAll((node) => node.props['aria-label'] === '1:00 remaining')).toHaveLength(1);
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Pause'))).toHaveLength(1);
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Next pose')).props.onClick());
    expect(mirror().props['aria-pressed']).toBe(true);
    await act(() => mirror().props.onClick());
    expect(mirror().props['aria-pressed']).toBe(false);
  });

  it('tracks entering and leaving fullscreen without interrupting practice', async () => {
    const { app, player, doc } = await mount();
    await act(async () => app.root.find((node) => node.type === 'button' && node.children.includes('Full screen')).props.onClick());
    expect(player.requestFullscreen).toHaveBeenCalledOnce();
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Exit full screen'))).toHaveLength(1);
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Pause'))).toHaveLength(1);
    await act(async () => app.root.find((node) => node.type === 'button' && node.children.includes('Exit full screen')).props.onClick());
    expect(doc.exitFullscreen).toHaveBeenCalledOnce();
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Full screen'))).toHaveLength(1);
  });

  it('handles denied fullscreen and hides the button when fullscreen is unavailable', async () => {
    const { app, player } = await mount();
    player.requestFullscreen.mockRejectedValueOnce(new Error('denied'));
    await act(async () => app.root.find((node) => node.type === 'button' && node.children.includes('Full screen')).props.onClick());
    expect(app.root.findAll((node) => node.props.role === 'status' && node.children.join('').includes('Full screen could not be opened'))).toHaveLength(1);
    await act(() => renderer!.unmount()); renderer = undefined;
    const unsupported = await mount(false);
    expect(unsupported.app.root.findAll((node) => node.type === 'button' && node.children.includes('Full screen'))).toHaveLength(0);
  });
});
