import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GesturePractice } from '../src/site/gesture-practice';

describe('custom practice duration', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  async function mount() {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { setInterval: vi.fn(() => 1), clearInterval: vi.fn() });
    vi.stubGlobal('document', { hidden: false, fullscreenEnabled: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    await act(() => { renderer = create(createElement(GesturePractice, { initialCategory: 'Standing' })); });
    const app = renderer!;
    const durationSelect = app.root.find((node) => node.type === 'select' && node.findAll((child) => child.type === 'option' && child.children.includes('20 seconds')).length > 0);
    await act(() => durationSelect.props.onChange({ target: { value: '0' } }));
    return app;
  }

  it('starts the timer with the requested number of seconds', async () => {
    const app = await mount();
    const custom = app.root.findByProps({ 'aria-label': 'Custom time per pose in seconds' });
    await act(() => custom.props.onChange({ target: { value: '45' } }));
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    await act(() => app.root.findByType('img').props.onLoad());
    expect(app.root.findAll((node) => node.props['aria-label'] === '0:45 remaining')).toHaveLength(1);
  });

  it('blocks invalid custom times without disabling random or class mode', async () => {
    const app = await mount();
    const custom = app.root.findByProps({ 'aria-label': 'Custom time per pose in seconds' });
    const start = () => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice'));
    for (const value of ['', '0', '9', '1801', '1.5']) {
      await act(() => custom.props.onChange({ target: { value } }));
      expect(start().props.disabled).toBe(true);
      expect(app.root.find((node) => node.type === 'button' && node.children.includes('Show a random pose · no timer')).props.disabled).toBe(false);
    }
    await act(() => start().props.onClick());
    expect(start().props.disabled).toBe(true);
    for (const value of ['10', '1800']) {
      await act(() => custom.props.onChange({ target: { value } }));
      expect(start().props.disabled).toBe(false);
    }
    await act(() => custom.props.onChange({ target: { value: '' } }));
    const mode = app.root.find((node) => node.type === 'select' && node.findAll((child) => child.type === 'option' && child.props.value === 'class').length > 0);
    await act(() => mode.props.onChange({ target: { value: 'class' } }));
    expect(start().props.disabled).toBe(false);
  });
});
