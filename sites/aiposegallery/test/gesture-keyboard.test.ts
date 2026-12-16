import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GesturePractice } from '../src/site/gesture-practice';

describe('practice keyboard controls', () => {
  let renderer: ReactTestRenderer | undefined;
  const focusPlayer = vi.fn();
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  async function start(random = false) {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { setInterval: vi.fn(() => 1), clearInterval: vi.fn() });
    vi.stubGlobal('document', { hidden: false, fullscreenEnabled: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    focusPlayer.mockClear();
    await act(() => { renderer = create(createElement(GesturePractice, { initialCategory: 'Standing' }), { createNodeMock: () => ({ scrollIntoView: vi.fn(), focus: focusPlayer }) }); });
    const app = renderer!;
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes(random ? 'Show a random pose · no timer' : 'Start practice')).props.onClick());
    await act(() => app.root.findByType('img').props.onLoad());
    return app;
  }

  async function key(app: ReactTestRenderer, value: string, extra: Record<string, unknown> = {}) {
    const player = app.root.findByProps({ 'aria-label': 'Drawing practice player' });
    const target = {};
    const preventDefault = vi.fn();
    await act(() => player.props.onKeyDown({ key: value, target, currentTarget: target, preventDefault, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, ...extra }));
    return preventDefault;
  }

  it('runs the three-minute standing set and reports only genuine completions', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const gtag = vi.fn();
    let tick = () => {};
    vi.stubGlobal('window', { gtag, setInterval: (callback: () => void) => { tick = callback; return 1; }, clearInterval: vi.fn() });
    vi.stubGlobal('document', { hidden: false, fullscreenEnabled: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    const clock = vi.spyOn(Date, 'now').mockReturnValue(0);
    await act(() => { renderer = create(createElement(GesturePractice, { standingQuickSet: true }), { createNodeMock: () => ({ scrollIntoView: vi.fn(), focus: vi.fn() }) }); });
    const app = renderer!;
    const click = (label: string) => act(() => app.root.find((node) => node.type === 'button' && node.children.includes(label)).props.onClick());
    expect(gtag).not.toHaveBeenCalled();
    await click('Start 3-minute practice');
    const first = app.root.findByType('img').props.src;
    expect(first).toContain('neutral-stance');
    for (let i = 0; i < 3; i++) {
      clock.mockReturnValue(i * 60_000);
      await act(() => app.root.findByType('img').props.onLoad());
      clock.mockReturnValue((i + 1) * 60_000);
      await act(() => tick());
    }
    expect(app.root.findByProps({ role: 'status' }).children).toContain('Standing practice complete');
    expect(app.root.findByProps({ href: '/pose-generator?pose=neutral-stance#create' }).children).toContain('Use Neutral stance with your photo');
    expect(gtag.mock.calls.filter(([, event]) => event === 'gesture_standing_quick_completed')).toHaveLength(1);
    await click('Practise another set');
    expect(app.root.findByType('img').props.src).not.toBe(first);
    for (let i = 0; i < 3; i++) await click('Next pose');
    expect(app.root.findByProps({ role: 'status' }).children).toContain('End of the standing set');
    expect(gtag.mock.calls.filter(([, event]) => event === 'gesture_standing_quick_completed')).toHaveLength(1);
    expect(gtag).toHaveBeenCalledWith('event', 'gesture_standing_quick_repeated');
  });

  it('pauses and resumes a timed session and moves between poses', async () => {
    const app = await start();
    expect(focusPlayer).toHaveBeenCalledWith({ preventScroll: true });
    expect(app.root.findByProps({ 'aria-label': 'Drawing practice player' }).props['aria-describedby']).toBe('gesture-keyboard-help');
    expect((await key(app, ' '))).toHaveBeenCalledOnce();
    expect(app.root.findAll((n) => n.type === 'button' && n.children.includes('Resume'))).toHaveLength(1);
    await key(app, ' ');
    expect(app.root.findAll((n) => n.type === 'button' && n.children.includes('Pause'))).toHaveLength(1);
    await key(app, 'ArrowRight');
    expect(app.root.findByProps({ className: 'gesture__eyebrow' }).children.join('')).toContain('POSE 2 OF');
    await key(app, 'ArrowLeft');
    expect(app.root.findByProps({ className: 'gesture__eyebrow' }).children.join('')).toContain('POSE 1 OF');
  });

  it('leaves native controls and modified keys alone, and supports navigation in random mode', async () => {
    const app = await start(true);
    expect(await key(app, ' ', { target: {} })).not.toHaveBeenCalled();
    expect(await key(app, 'ArrowRight', { ctrlKey: true })).not.toHaveBeenCalled();
    expect(await key(app, 'ArrowRight', { repeat: true })).not.toHaveBeenCalled();
    expect(await key(app, ' ')).not.toHaveBeenCalled();
    expect(await key(app, 'ArrowRight')).toHaveBeenCalledOnce();
    expect(app.root.findByProps({ className: 'gesture__eyebrow' }).children.join('')).toContain('POSE 2 OF');
  });
});
