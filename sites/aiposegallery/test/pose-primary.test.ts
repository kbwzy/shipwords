import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { POSES } from '../src/site/pose-library';
import { PosePrimaryFigure } from '../src/site/pose-primary';

describe('pose primary figure', () => {
  it('shows an identified upper-body detail while keeping the original image as the source', () => {
    const pose = POSES.find((entry) => entry.id === 'upper-3')!;
    const html = renderToStaticMarkup(createElement(PosePrimaryFigure, { pose }));
    expect(html).toContain('pose-figure--upper-detail');
    expect(html).toContain('Upper-body detail');
    expect(html).toContain('Full image');
    expect(html).toContain('Download upper-body detail');
    expect(html).toContain('cropped from the full image');
    expect(html).toContain('src="/poses/upper-3.webp"');
  });

  it('keeps other categories in their original full-image view', () => {
    const pose = POSES.find((entry) => entry.id === 'tree-pose')!;
    const html = renderToStaticMarkup(createElement(PosePrimaryFigure, { pose }));
    expect(html).not.toContain('pose-figure--upper-detail');
    expect(html).not.toContain('Upper-body detail');
    expect(html).not.toContain('Download upper-body detail');
    expect(html).toContain(pose.alt);
  });
});
