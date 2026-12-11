import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GesturePractice } from '../src/site/gesture-practice';

describe('gesture controls before browser initialization', () => {
  it('masks the practice region in Clarity session recordings', () => {
    const html = renderToStaticMarkup(createElement(GesturePractice));
    expect(html).toMatch(/<section[^>]*data-clarity-mask="True"/);
  });
  it('prevents changing category or starting before the browser can handle the interaction', () => {
    const html = renderToStaticMarkup(createElement(GesturePractice));
    expect(html).toMatch(/<select[^>]*disabled[^>]*>/);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Start practice<\/button>/);
  });
});
