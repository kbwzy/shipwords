import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GesturePractice } from '../src/site/gesture-practice';

describe('upper-body practice view', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  async function mount(initialCategory: string) {
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { setInterval: vi.fn(() => 1), clearInterval: vi.fn() });
    vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.stubGlobal('fetch', vi.fn());
    await act(() => { renderer = create(createElement(GesturePractice, { initialCategory })); });
    return renderer!;
  }

  it('starts upper-body sessions in the cropped view and switches views without restarting the timer', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1_000);
    const app = await mount('Upper body');
    const start = app.root.find((node) => node.type === 'button' && node.children.includes('Start practice'));
    await act(() => start.props.onClick());
    const stageImage = () => app.root.find((node) => node.type === 'img' && typeof node.props.alt === 'string' && node.props.alt.includes('upper-body detail'));
    expect(stageImage()).toBeDefined();
    expect(app.root.find((node) => node.props['aria-label'] === 'Practice image view')).toBeDefined();
    await act(() => stageImage().props.onLoad());
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Pause'))).toHaveLength(1);
    clock.mockReturnValue(6_000);
    const tick = vi.mocked(window.setInterval).mock.calls[0]![0] as () => void;
    await act(() => tick());
    expect(app.root.findAll((node) => node.props['aria-label'] === '0:55 remaining')).toHaveLength(1);
    const originalSource = stageImage().props.src;
    const full = app.root.find((node) => node.type === 'button' && node.children.includes('Full image'));
    await act(() => full.props.onClick());
    expect(app.root.find((node) => node.type === 'img' && node.props.src === originalSource).props.alt).not.toContain('upper-body detail');
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Pause'))).toHaveLength(1);
    expect(app.root.findAll((node) => node.props['aria-label'] === '0:55 remaining')).toHaveLength(1);
    const detail = app.root.find((node) => node.type === 'button' && node.children.includes('Upper-body detail'));
    await act(() => detail.props.onClick());
    expect(stageImage().props.src).toBe(originalSource);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('keeps unrelated practice sets in the full image view', async () => {
    const app = await mount('Standing');
    const random = app.root.find((node) => node.type === 'button' && node.children.includes('Show a random pose · no timer'));
    await act(() => random.props.onClick());
    expect(app.root.findAll((node) => node.props['aria-label'] === 'Practice image view')).toHaveLength(0);
    expect(app.root.findAll((node) => node.type === 'img' && String(node.props.alt).includes('upper-body detail'))).toHaveLength(0);
  });

  it('also starts the upper-body random set with the detail and allows the full image', async () => {
    const app = await mount('Upper body');
    const random = app.root.find((node) => node.type === 'button' && node.children.includes('Show a random pose · no timer'));
    await act(() => random.props.onClick());
    const detail = app.root.find((node) => node.type === 'img' && String(node.props.alt).includes('upper-body detail'));
    const source = detail.props.src;
    await act(() => detail.props.onLoad());
    const full = app.root.find((node) => node.type === 'button' && node.children.includes('Full image'));
    await act(() => full.props.onClick());
    expect(app.root.find((node) => node.type === 'img' && node.props.src === source).props.alt).not.toContain('upper-body detail');
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Pause'))).toHaveLength(0);
  });

  it('shows a native upper-body image without cropping after the full-body studies', async () => {
    const app = await mount('Upper body');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Show a random pose · no timer')).props.onClick());
    for (let i = 0; i < 9; i++) await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Next pose')).props.onClick());
    const image = app.root.find((node) => node.type === 'img' && node.props.src === '/upper-body-studies/chin-on-fist.webp');
    expect(image.parent?.props.className).not.toContain('gesture__image-frame--upper-detail');
    expect(app.root.findAll((node) => node.props['aria-label'] === 'Practice image view')).toHaveLength(0);
    expect(app.root.findAll((node) => node.type === 'p' && node.children.join('').includes('no full-body version'))).toHaveLength(1);
    await act(() => image.props.onLoad());
    expect(app.root.findAll((node) => node.type === 'span' && node.children.includes('No timer'))).toHaveLength(1);
  });
});
