import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

const routeParams = vi.hoisted(() => ({ category: 'standing' }));
vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options, useParams: () => routeParams }),
    Link: ({ to, params, search, hash, children, ...props }: any) => {
      const path = params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to;
      return React.createElement('a', { ...props, href: `${path}${search ? `?${new URLSearchParams(search)}` : ''}${hash ? `#${hash}` : ''}` }, children);
    },
    notFound: () => new Error('not found'),
  };
});

import { Route } from '../src/routes/poses/category.$category';
import { Route as MaleRoute } from '../src/routes/male-pose-reference';
import { POSE_CATEGORIES, posesInCategory } from '../src/site/pose-library';
import { maleLibraryPoses } from '../src/site/male-pose-references';

describe('category image candidates', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); });
  it('offers the small and original images on every standing reference', () => {
    routeParams.category = 'standing';
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    expect((html.match(/ 480w,/g) ?? [])).toHaveLength(16);
    expect(html).toContain('/poses/thumb/warrior-two.webp 480w, /poses/warrior-two.webp 960w');
    expect(html).toContain('/male-poses/thumb/arms-crossed.webp 480w, /male-poses/arms-crossed.webp 1024w');
    expect(html).toContain('loading="lazy"');
  });

  it('offers a thumbnail and original for every male reference while keeping downloads original', () => {
    const html = renderToStaticMarkup(createElement(MaleRoute.options.component!));
    for (const pose of maleLibraryPoses) {
      expect(html).toContain(`${pose.thumbnailSource} 480w, ${pose.source} ${pose.sourceWidth}w`);
      expect(html).toContain(`href="${pose.source}" download=`);
    }
  });

  it('keeps the original candidates for magnified upper-body details', () => {
    routeParams.category = 'upper-body';
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    expect(html).toContain('<h1>Free Upper Body Pose References for Drawing</h1>');
    expect(html).toContain('Free upper-body pose reference drawings');
    expect(html).toContain('pose-figure--upper-detail');
    expect(html).not.toContain('/poses/thumb/');
  });

  it('shows the original upper-body studies with download and practice links', () => {
    routeParams.category = 'upper-body';
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    for (const id of ['chin-on-fist', 'folded-arms', 'hand-on-shoulder', 'forearms-on-table']) {
      expect(html).toContain(`id="upper-study-${id}"`);
      expect(html).toContain(`/upper-body-studies/${id}.webp`);
      expect(html).toContain(`/upper-body-studies/thumb/${id}.webp 480w`);
      expect(html).toContain(`href="/upper-body-studies/${id}.webp" download=`);
      expect(html).toContain(`/gesture-drawing?set=selected&amp;pose=upper-study-${id}#practice`);
      expect(html).toContain(`/pose-generator?pose=upper-study-${id}#create`);
    }
    expect(html).toContain('Original upper-body studies');
  });

  it('maps the other categories to their own thumbnail and original', () => {
    for (const category of POSE_CATEGORIES.filter((item) => item.slug !== 'upper-body')) {
      routeParams.category = category.slug;
      const html = renderToStaticMarkup(createElement(Route.options.component!));
      for (const pose of posesInCategory(category.slug)) {
        expect(html).toContain(`/poses/thumb/${pose.id}.webp 480w, ${pose.source} 960w`);
      }
      for (const pose of maleLibraryPoses.filter((item) => item.movementCategory === category.category)) {
        expect(html).toContain(`/male-poses/thumb/${pose.id.slice(5)}.webp 480w, ${pose.source} ${pose.width}w`);
      }
    }
  });

  it('records clicks from the original references and category to the generator without sending inputs', async () => {
    routeParams.category = 'upper-body';
    const gtag = vi.fn();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { gtag });
    await act(() => { renderer = create(createElement(Route.options.component!)); });
    const links = renderer!.root.findAll((node) => node.type === 'a' && String(node.props.href).startsWith('/pose-generator'));
    // 9 detail-page studies + 4 original studies + proof strip (3-image link + CTA) + bottom CTA.
    expect(links).toHaveLength(16);
    expect(gtag).not.toHaveBeenCalled();
    for (const link of links) {
      expect(typeof link.props.onClick).toBe('function');
      await act(() => link.props.onClick({}));
    }
    // Every click keeps the historical all-references event, and each adds one fixed placement event.
    expect(gtag).toHaveBeenCalledTimes(32);
    const events = gtag.mock.calls.map((args) => args[1]);
    expect(events.filter((name) => name === 'pose_generator_from_reference')).toHaveLength(16);
    expect(new Set(events.filter((name) => name !== 'pose_generator_from_reference'))).toEqual(new Set(['pose_generator_from_proof_strip', 'pose_generator_from_category']));
  });

  it('supports in-page filtering and quick preview with horizontal flip on original studies', async () => {
    routeParams.category = 'action';
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    await act(() => { renderer = create(createElement(Route.options.component!)); });

    const previewButtons = renderer!.root.findAll((node) => node.type === 'button' && node.props.className === 'lib-pose-preview-btn');
    expect(previewButtons.length).toBeGreaterThanOrEqual(2);

    await act(() => previewButtons[0]!.props.onClick());
    const dialog = renderer!.root.find((node) => node.props.role === 'dialog');
    expect(dialog).toBeTruthy();

    const flipBtn = dialog.find((node) => node.type === 'button' && node.children.includes('Flip horizontally'));
    await act(() => flipBtn.props.onClick());
    expect(dialog.findAll((node) => String(node.props.className ?? '').includes('dialog-image--flipped'))).toHaveLength(1);

    const closeBtn = dialog.find((node) => node.type === 'button' && node.props['aria-label'] === 'Close preview');
    await act(() => closeBtn.props.onClick());
    expect(renderer!.root.findAll((node) => node.props.role === 'dialog')).toHaveLength(0);
  });
});
