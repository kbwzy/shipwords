import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GesturePractice } from '../src/site/gesture-practice';
import { practiceCategoryFromSlug, practicePoses } from '../src/site/gesture-practice-sets';

describe('single-pose practice links', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  async function mount(initialPoseId: string, initialView?: 'side' | 'back') {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { setInterval: vi.fn(() => 1), clearInterval: vi.fn() });
    vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    await act(() => { renderer = create(createElement(GesturePractice, { initialCategory: 'selected', initialPoseId, initialView })); });
    return renderer!;
  }

  it('preselects the requested reference and starts a one-image timed session', async () => {
    expect(practiceCategoryFromSlug('selected')).toBe('selected');
    const app = await mount('standing-arms-crossed');
    expect(app.root.findAll((node) => node.type === 'p' && node.children.join('').includes('1 selected'))).toHaveLength(1);
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Change poses'))).toHaveLength(1);
    expect(app.root.findAll((node) => node.props['aria-label'] === 'Choose poses for practice')).toHaveLength(0);
    expect(app.root.findAll((node) => node.type === 'select' && node.props.value === 0)).toHaveLength(1);
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    const image = app.root.find((node) => node.type === 'img' && node.props.src === '/poses/standing-arms-crossed.webp');
    await act(() => image.props.onLoad());
    expect(app.root.findAll((node) => node.props['aria-label'] === '1:00 remaining')).toHaveLength(1);
    expect(app.root.findAll((node) => node.type === 'h2' && node.children.includes('Arms crossed'))).toHaveLength(1);
  });

  it('opens the selector if a requested pose does not exist', async () => {
    const app = await mount('missing-pose');
    expect(app.root.findAll((node) => node.props['aria-label'] === 'Choose poses for practice')).toHaveLength(1);
    expect(app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.disabled).toBe(true);
  });

  it('supports a male reference and allows adding another pose', async () => {
    const app = await mount('male-arms-crossed');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Change poses')).props.onClick());
    const labels = app.root.findAll((node) => node.type === 'label' && node.props.className === 'gesture__picker-item');
    const standard = labels.find((label) => label.findByType('input').props.checked === false)!;
    await act(() => standard.findByType('input').props.onChange());
    expect(app.root.findAll((node) => node.type === 'p' && node.children.join('').includes('2 selected'))).toHaveLength(1);
    const selected = labels.filter((label) => label.findByType('input').props.checked);
    expect(selected.some((label) => label.findByType('img').props.src === '/male-poses/arms-crossed.webp')).toBe(true);
  });

  it('starts with the selected male reference when no other pose is added', async () => {
    const app = await mount('male-arms-crossed');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    expect(app.root.findAll((node) => node.type === 'img' && node.props.src === '/male-poses/arms-crossed.webp')).toHaveLength(1);
    expect(app.root.findAll((node) => node.type === 'h2' && node.children.includes('Standing with arms crossed'))).toHaveLength(1);
  });

  it('uses the cropped view for a single upper-body reference', async () => {
    const pose = practicePoses.find((entry) => entry.id === 'upper-1')!;
    const app = await mount(pose.id);
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    expect(app.root.findAll((node) => node.props['aria-label'] === 'Practice image view')).toHaveLength(1);
    expect(app.root.find((node) => node.type === 'img' && node.props.src === pose.source).props.alt).toContain('upper-body detail');
  });

  it('renders the selected pose and category consistently in server HTML', () => {
    const html = renderToStaticMarkup(createElement(GesturePractice, { initialCategory: 'selected', initialPoseId: 'male-arms-crossed' }));
    expect(html).toContain('<option value="selected" selected="">');
    expect(html).toContain('Standing with arms crossed');
    expect(html).toContain('1 selected');
  });

  it('starts with the requested alternate study and permits adding the primary image', async () => {
    const app = await mount('walking', 'side');
    expect(app.root.findAll((node) => node.type === 'p' && node.children.join('').includes('Walking · alternate study 1'))).toHaveLength(1);
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    const image = app.root.find((node) => node.type === 'img' && node.props.src === '/poses/walking--side.webp');
    expect(image.props.alt).toContain('walking in profile');
    await act(() => image.props.onLoad());
    expect(app.root.findAll((node) => node.props['aria-label'] === '1:00 remaining')).toHaveLength(1);
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('End session')).props.onClick());
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Change poses')).props.onClick());
    const labels = app.root.findAll((node) => node.type === 'label' && node.props.className === 'gesture__picker-item');
    const alternate = labels.find((label) => label.findByType('img').props.src === '/poses/walking--side.webp')!;
    const primary = labels.find((label) => label.findByType('img').props.src === '/poses/walking.webp')!;
    expect(alternate.findByType('input').props.checked).toBe(true);
    expect(primary.findByType('input').props.checked).toBe(false);
    await act(() => primary.findByType('input').props.onChange());
    expect(app.root.findAll((node) => node.type === 'p' && node.children.join('').includes('2 selected'))).toHaveLength(1);
  });

  it('offers small picker images while preserving the selected alternate and full-size practice image', async () => {
    const app = await mount('walking', 'side');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Change poses')).props.onClick());
    const labels = app.root.findAll((node) => node.type === 'label' && node.props.className === 'gesture__picker-item');
    const primary = labels.find((label) => label.findByType('img').props.src === '/poses/walking.webp')!.findByType('img');
    expect(primary.props.srcSet).toContain('/poses/thumb/walking.webp 480w, /poses/walking.webp 960w');
    const alternate = labels.find((label) => label.findByType('img').props.src === '/poses/walking--side.webp')!.findByType('img');
    expect(alternate.props.srcSet).toBeUndefined();
    const male = labels.find((label) => label.findByType('img').props.src === '/male-poses/arms-crossed.webp')!.findByType('img');
    expect(male.props.srcSet).toContain('/male-poses/thumb/arms-crossed.webp 480w');
    const upper = labels.find((label) => label.findByType('img').props.src === '/upper-body-studies/chin-on-fist.webp')!.findByType('img');
    expect(upper.props.srcSet).toContain('/upper-body-studies/thumb/chin-on-fist.webp 480w, /upper-body-studies/chin-on-fist.webp 1199w');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    const practiceImage = app.root.find((node) => node.type === 'img' && node.props.src === '/poses/walking--side.webp');
    expect(practiceImage.props.srcSet).toBeUndefined();
  });

  it('falls back to the original for a male study without alternates', async () => {
    const app = await mount('male-arms-crossed', 'side');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    expect(app.root.findAll((node) => node.type === 'img' && node.props.src === '/male-poses/arms-crossed.webp')).toHaveLength(1);
  });

  it('uses the second study in untimed mode and marks the image accurately', async () => {
    const app = await mount('walking', 'back');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Show a random pose · no timer')).props.onClick());
    const image = app.root.find((node) => node.type === 'img' && node.props.src === '/poses/walking--back.webp');
    expect(image.props.alt).toContain('walking away');
    await act(() => image.props.onLoad());
    expect(app.root.findAll((node) => node.type === 'span' && node.children.includes('No timer'))).toHaveLength(1);
  });

  it('keeps alternate studies out of the normal category collection', () => {
    const html = renderToStaticMarkup(createElement(GesturePractice, { initialCategory: 'all', initialPoseId: 'walking', initialView: 'side' }));
    expect(html).not.toContain('Walking · alternate study 1');
    expect(practicePoses.some((pose) => pose.id === 'walking--side')).toBe(false);
  });

  it('practises a native upper-body image without applying the full-body crop', async () => {
    const app = await mount('upper-study-chin-on-fist');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Start practice')).props.onClick());
    const image = app.root.find((node) => node.type === 'img' && node.props.src === '/upper-body-studies/chin-on-fist.webp');
    expect(image.props.alt).toContain('chin');
    expect(image.parent?.props.className).not.toContain('gesture__image-frame--upper-detail');
    await act(() => image.props.onLoad());
    expect(app.root.findAll((node) => node.props['aria-label'] === '1:00 remaining')).toHaveLength(1);
  });
});
