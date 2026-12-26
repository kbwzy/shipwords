import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  return {
    createFileRoute: () => (options: object) => ({ options }),
    Link: ({ to, params, search, hash, children, ...props }: any) => {
      const path = params ? to.replace(/\$\w+/g, (key: string) => params[key.slice(1)]) : to;
      const query = search ? `?${new URLSearchParams(search)}` : '';
      return React.createElement('a', { ...props, href: `${path}${query}${hash ? `#${hash}` : ''}` }, children);
    },
  };
});

import { Route } from '../src/routes/female-pose-reference';
import { FEMALE_POSE_REFERENCES } from '../src/site/female-pose-references';
import { FEMALE_ACTION_ORIGINALS } from '../src/site/action-originals';

describe('female reference landing page', () => {
  let app: ReactTestRenderer | undefined;
  afterEach(async () => {
    vi.useRealTimers();
    if (app) await act(() => app!.unmount());
    app = undefined;
    vi.unstubAllGlobals();
  });

  it('keeps head title and meta byte-identical for the title experiment', () => {
    const head = (Route.options as { head: () => { meta: Array<{ title?: string; name?: string; content?: string }> } }).head();
    expect(head.meta.find((entry) => entry.title)?.title).toBe(
      `Female Pose Reference — ${FEMALE_POSE_REFERENCES.length} Drawing Poses | AI Pose Gallery`,
    );
  });

  it('offers responsive images, generator links on action studies, proof-strip link and #create bottom CTA without nested anchors', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    for (const pose of FEMALE_POSE_REFERENCES) {
      expect(html).toContain(`/poses/thumb/${pose.id}.webp 480w`);
    }
    for (const pose of FEMALE_ACTION_ORIGINALS) {
      expect(html).toContain(`href="/poses/category/action#${pose.id}"`);
      expect(html).toContain(`${pose.thumbnailSource} 480w, ${pose.source} ${pose.width}w`);
      expect(html).toContain(`href="/pose-generator?pose=${pose.id}#create"`);
    }
    expect(html).toContain(`not included in the ${FEMALE_POSE_REFERENCES.length}-image ZIP or the female practice set`);
    expect(html).toContain(`Download the ${FEMALE_POSE_REFERENCES.length} main images (ZIP)`);
    // Proof strip wraps the 3 framed images as a single Link to the generator.
    expect(html).toContain('<a class="gen-teaser__proof"');
    expect(html).toContain('href="/pose-generator?pose=neutral-stance#create"');
    // Promoted AI generator CTA in the hero action bar.
    expect(html).toContain('Try in AI pose generator (3 free tries)');
    // Bottom CTA jumps directly to #create.
    expect(html).toContain('href="/pose-generator#create"');
    // No nested anchors anywhere on the page.
    for (const match of html.matchAll(/<a\b[^>]*>/g)) {
      const inner = html.slice(match.index! + match[0]!.length);
      const close = inner.search(/<\/a>/);
      const nextOpen = inner.indexOf('<a ');
      expect(nextOpen >= 0 && close >= 0 && nextOpen < close).toBe(false);
    }
  });

  it('shows immediate Downloading feedback when clicking the ZIP link and resets cleanly', async () => {
    vi.useFakeTimers();
    const gtag = vi.fn();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { gtag, setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout });
    await act(() => { app = create(createElement(Route.options.component!)); });
    const zipLink = () => app!.root.find((node) => node.type === 'a' && node.props.href === '/female-pose-references.zip');
    expect(zipLink().children.join('')).toBe(`Download the ${FEMALE_POSE_REFERENCES.length} main images (ZIP)`);
    await act(() => { zipLink().props.onClick(); });
    expect(zipLink().children.join('')).toBe('Downloading…');
    expect(gtag).toHaveBeenCalledWith('event', 'female_pose_pack_download_started');
    await act(() => { vi.advanceTimersByTime(3000); });
    expect(zipLink().children.join('')).toBe(`Download the ${FEMALE_POSE_REFERENCES.length} main images (ZIP)`);
  });

  it('puts a six-tile preview above the category sections', () => {
    const html = renderToStaticMarkup(createElement(Route.options.component!));
    const preview = html.split('female-reference__preview')[1]?.split('</ul>')[0] ?? '';

    for (const pose of FEMALE_POSE_REFERENCES.slice(0, 6)) {
      expect(preview).toContain(pose.name);
    }
    // Only the first three tiles load eagerly; everything further down the page stays lazy.
    expect((html.match(/loading="eager"/g) ?? []).length).toBe(3);
    expect(html.indexOf('female-reference__preview')).toBeLessThan(html.indexOf('female-reference__categories'));
  });
});
