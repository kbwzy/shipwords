import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ search: { pose: 'walking', view: undefined as string | undefined } }));
vi.mock('@tanstack/react-router', async () => {
  const React = await import('react');
  const router = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...router,
    createFileRoute: () => (options: object) => ({ options, useSearch: () => state.search }),
    Link: ({ children, ...props }: any) => React.createElement('a', props, children),
  };
});
vi.mock('../src/site/pose-generator-preview', async () => {
  const React = await import('react');
  return { PoseGeneratorPreview: ({ choice, library, onChoose, externalSelectionRef }: any) => {
    React.useImperativeHandle(externalSelectionRef, () => ({ selectExternalPose: (pose: any) => { onChoose(pose); return true; } }), [onChoose]);
    return React.createElement('span', { 'data-choice': choice?.id ?? '', 'data-source': choice?.source ?? '', 'data-count': library.length });
  } };
});
vi.mock('../src/site/landing-plans', () => ({ LandingPlans: () => null }));

import { Route } from '../src/routes/pose-generator';

describe('generator route navigation', () => {
  let app: ReactTestRenderer | undefined;
  afterEach(async () => { if (app) await act(() => app!.unmount()); app = undefined; vi.unstubAllGlobals(); });
  it('updates the selected study when the URL changes', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    state.search = { pose: 'walking', view: undefined };
    await act(() => { app = create(createElement(Route.options.component!)); });
    const selected = () => app!.root.find((node) => node.type === 'span' && typeof node.props['data-choice'] === 'string');
    expect(selected().props).toMatchObject({ 'data-choice': 'walking', 'data-source': '/poses/walking.webp', 'data-count': 93 });
    state.search = { pose: 'walking', view: 'side' };
    await act(() => app!.update(createElement(Route.options.component!)));
    expect(selected().props).toMatchObject({ 'data-choice': 'walking', 'data-source': '/poses/walking--side.webp' });
    state.search = { pose: 'male-arms-crossed', view: undefined };
    await act(() => app!.update(createElement(Route.options.component!)));
    expect(selected().props).toMatchObject({ 'data-choice': 'male-arms-crossed', 'data-source': '/male-poses/arms-crossed.webp' });
    state.search = { pose: 'female-airborne-leap', view: undefined };
    await act(() => app!.update(createElement(Route.options.component!)));
    expect(selected().props).toMatchObject({ 'data-choice': 'female-airborne-leap', 'data-source': '/action-studies/female-airborne-leap.webp' });
    state.search = { pose: 'missing-pose', view: undefined };
    await act(() => app!.update(createElement(Route.options.component!)));
    expect(selected().props['data-choice']).toBe('');
  });
});
