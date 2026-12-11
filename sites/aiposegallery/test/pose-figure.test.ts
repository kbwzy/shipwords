import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PoseFigure } from '../src/site/pose-figure';

describe('responsive pose images', () => {
  const pose = { id: 'warrior-two', source: '/poses/warrior-two--side.webp', alt: 'Reference study' };

  it('declares actual image widths and accepts the rendered slot size for a card', () => {
    const html = renderToStaticMarkup(createElement(PoseFigure, {
      pose, src2x: '/poses/2x/warrior-two--side.webp', sizes: '(max-width: 760px) 50vw, 480px',
    }));
    expect(html).toContain('srcSet="/poses/warrior-two--side.webp 960w, /poses/2x/warrior-two--side.webp 1440w"');
    expect(html).toContain('sizes="(max-width: 760px) 50vw, 480px"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('alt="Reference study"');
  });

  it('keeps primary images eager and provides a full-size default slot', () => {
    const html = renderToStaticMarkup(createElement(PoseFigure, { pose, eager: true }));
    expect(html).toContain('sizes="100vw"');
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchPriority="high"');
  });

  it('uses the alternate image thumbnail, not the primary image, when requested', () => {
    const html = renderToStaticMarkup(createElement(PoseFigure, {
      pose, thumbnail: true, src2x: '/poses/2x/warrior-two--side.webp',
    }));
    expect(html).toContain('/poses/thumb/warrior-two--side.webp 480w, /poses/warrior-two--side.webp 960w');
    expect(html).not.toContain('/poses/thumb/warrior-two.webp 480w');
  });
});
