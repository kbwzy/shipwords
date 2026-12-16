import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options }),
    Link: ({ to, params, children, ...props }: any) => React.createElement('a', { ...props, href: params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to }, children),
  };
});

import { Route } from '../src/routes/poses/index';

describe('pose library browsing', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); });

  it('shows the complete reference gallery in the initial HTML', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    const index = html.split('id="all-poses"')[1]!;
    expect(html).toContain('93 free references in all');
    expect(html).toContain('no sign-up required to browse, download or start timed practice');
    expect((index.match(/class="lib-tile"/g) ?? [])).toHaveLength(93);
    expect(index).toContain('/male-pose-reference#');
    expect(index).toContain('loading="lazy"');
    expect(index).toContain('Browse the text index');
    expect(index).toContain('/poses/thumb/mountain-pose.webp 480w');
    expect(index).toContain('/male-poses/thumb/arms-crossed.webp 480w');
    expect(index).toContain('/male-poses/arms-crossed.webp 1024w');
    expect(index).toContain('/upper-body-studies/thumb/chin-on-fist.webp 480w, /upper-body-studies/chin-on-fist.webp 1199w');
    expect(index).toContain('/action-studies/thumb/female-airborne-leap.webp 480w, /action-studies/female-airborne-leap.webp 1226w');
    expect((index.match(/ 480w,/g) ?? [])).toHaveLength(93);
  });

  it('answers common drawing-reference questions in HTML and FAQ structured data', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    expect(html).toContain('What is a pose reference for drawing?');
    expect(html).toContain('They are AI-generated studies of clothed adult figures');
    const head = Route.options.head!({} as never) as any;
    const faq = head.scripts.map((item: any) => JSON.parse(item.children)).find((item: any) => item['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(4);
    expect(faq.mainEntity[0].name).toBe('What is a pose reference for drawing?');
  });

  it('filters, handles no results and restores the gallery when cleared', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    await act(() => { renderer = create(createElement(Route.options.component!)); });
    const root = renderer!.root;
    const search = root.findByProps({ id: 'library-search' });
    await act(() => search.props.onChange({ target: { value: 'male pose reference' } }));
    expect(root.findAll((node) => node.type === 'a' && node.props.className === 'lib-tile')).toHaveLength(22);
    await act(() => search.props.onChange({ target: { value: 'female dynamic pose' } }));
    const actionLinks = root.findAll((node) => node.type === 'a' && typeof node.props.href === 'string' && node.props.href.startsWith('/poses/category/action#female-'));
    expect(actionLinks.map((node) => node.props.href)).toEqual(['/poses/category/action#female-low-start', '/poses/category/action#female-airborne-leap']);
    await act(() => search.props.onChange({ target: { value: 'wombat saxophone' } }));
    expect(root.findByProps({ className: 'lib-search-empty' }).children.join('')).toContain('No matches');
    await act(() => root.findAllByType('button').find((button) => button.children.includes('Clear search'))!.props.onClick());
    expect(root.findAll((node) => node.type === 'a' && node.props.className === 'lib-tile')).toHaveLength(93);
  });
});
