import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  const router = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return { ...router, createFileRoute: () => (options: object) => ({ options }), Link: ({ children, ...props }: any) => React.createElement('a', props, children) };
});
vi.mock('../src/site/pose-generator-preview', async () => {
  const React = await import('react');
  return { PoseGeneratorPreview: () => React.createElement('section', { id: 'create' }) };
});
vi.mock('../src/site/landing-plans', () => ({ LandingPlans: () => null }));
vi.mock('../src/site/motion-preview', () => ({ MotionPreview: () => null }));

import { Route } from '../src/routes/index';

describe('homepage hero actions', () => {
  let app: ReactTestRenderer | undefined;
  afterEach(async () => { if (app) await act(() => app!.unmount()); app = undefined; vi.unstubAllGlobals(); });

  it('offers both destinations and records only the chosen action', async () => {
    const gtag = vi.fn();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('window', { gtag });
    await act(() => { app = create(createElement(Route.options.component!)); });
    const gallery = app!.root.find((node) => node.type === 'a' && node.props.href === '#gallery-controls' && node.children.includes('Browse pose gallery'));
    const generator = app!.root.find((node) => node.type === 'a' && node.props.href === '#create' && node.props.className?.includes('button-dark'));
    expect(gallery.props.className).toContain('button-outline');
    expect(app!.root.findAll((node) => node.props.id === 'gallery-controls')).toHaveLength(1);
    expect(app!.root.findAll((node) => node.props.id === 'create')).toHaveLength(1);
    await act(() => gallery.props.onClick());
    await act(() => generator.props.onClick());
    expect(gtag.mock.calls).toEqual([['event', 'home_hero_gallery_clicked'], ['event', 'home_hero_generator_clicked']]);
    vi.stubGlobal('window', {});
    expect(() => gallery.props.onClick()).not.toThrow();
  });
});
