import { createElement, createRef, useState, type RefObject } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PoseGeneratorPreview, type LibraryPose } from '../src/site/pose-generator-preview';
import { poses } from '../src/site/pose-library';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { upperBodyLibraryPoses } from '../src/site/upper-body-originals';

type ExternalSelection = { selectExternalPose: (pose: LibraryPose | null) => boolean };

function Harness({ initial = null, library = poses, externalSelectionRef }: { initial?: LibraryPose | null; library?: LibraryPose[]; externalSelectionRef?: RefObject<ExternalSelection | null> }) {
  const [choice, setChoice] = useState<LibraryPose | null>(initial);
  return createElement(PoseGeneratorPreview, { choice, onChoose: setChoice, library, apiMode: 'remote', externalSelectionRef });
}

describe('quick pose selection', () => {
  let renderer: ReactTestRenderer | undefined;
  afterEach(async () => { if (renderer) await act(() => renderer!.unmount()); renderer = undefined; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  // The workspace queries /api/pose/quota once on mount. Bare stubs must at least answer
  // that call (a quiet 401), and assertions measure only non-quota traffic below.
  const quietFetch = () => vi.fn(async (input: RequestInfo | URL) => input === '/api/pose/quota'
    ? new Response('{"error":"no session"}', { status: 401, headers: { 'content-type': 'application/json' } })
    : (undefined as unknown as Response));
  const poseNetworkCalls = () => vi.mocked(fetch).mock.calls.filter(([url]) => url !== '/api/pose/quota');

  async function mount(initial?: LibraryPose | null, library: LibraryPose[] = poses, saved: string | null = null) {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: () => saved, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    vi.stubGlobal('fetch', quietFetch());
    await act(() => { renderer = create(createElement(Harness, { initial, library })); });
    return renderer!;
  }

  it('renders lazy pose thumbnails only while the library is open and selects the requested pose', async () => {
    const app = await mount();
    const cards = () => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-library__pose');
    expect(cards()).toHaveLength(0);
    await act(() => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__library-button').props.onClick());
    expect(cards()).toHaveLength(poses.length);
    const card = cards().find((node) => node.findByType('strong').children.includes('Arms crossed')) ?? cards()[0]!;
    const image = card.findByType('img');
    expect(image.props.loading).toBe('lazy');
    expect(image.props.alt).toBe(poses.find((pose) => pose.id === 'standing-arms-crossed')!.alt);
    const name = card.findByType('strong').children.join('');
    await act(() => card.props.onClick());
    expect(cards()).toHaveLength(0);
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${name}`)).toHaveLength(1);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('offers smaller images for gallery cards while preserving the selected source', async () => {
    const library = [...poses, ...maleLibraryPoses, ...upperBodyLibraryPoses];
    const app = await mount(null, library);
    await act(() => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__library-button').props.onClick());
    const cards = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-library__pose');
    expect(cards).toHaveLength(library.length);
    for (const pose of library) {
      const card = cards.find((node) => node.findByType('img').props.src === pose.source)!;
      const image = card.findByType('img');
      expect(image.props.src).toBe(pose.source);
      if (pose.source.startsWith('/poses/') || pose.source.startsWith('/male-poses/') || pose.source.startsWith('/upper-body-studies/')) {
        const thumbnail = pose.source.replace(/\/(poses|male-poses|upper-body-studies)\//, '/$1/thumb/');
        expect(image.props.srcSet).toContain(`${thumbnail} 480w`);
        expect(image.props.srcSet).toContain(`${pose.source} ${pose.sourceWidth}w`);
        expect(image.props.sizes).toBeTruthy();
      } else expect(image.props.srcSet).toBeUndefined();
    }
    const chosen = cards.find((node) => node.findByType('img').props.src === maleLibraryPoses[0]!.source)!;
    await act(() => chosen.props.onClick());
    const preview = app.root.find((node) => node.props['aria-label'] === `Selected pose: ${maleLibraryPoses[0]!.name}`);
    expect(preview.props.style.backgroundImage).toContain(maleLibraryPoses[0]!.source);
  });

  it('does not use a main-study thumbnail for an alternate source', async () => {
    const original = poses[0]!;
    const alternate = { ...original, source: original.source.replace('.webp', '--side.webp') };
    const app = await mount(null, [alternate]);
    await act(() => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__library-button').props.onClick());
    const card = app.root.find((node) => node.type === 'button' && node.props.className === 'pg-library__pose');
    expect(card.findByType('img').props.src).toBe(alternate.source);
    expect(card.findByType('img').props.srcSet).toBeUndefined();
  });

  it('filters the opened library and keeps the chosen pose after closing it', async () => {
    const app = await mount();
    await act(() => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__library-button').props.onClick());
    const search = app.root.find((node) => node.type === 'input' && node.props.type === 'search');
    await act(() => search.props.onChange({ target: { value: 'arms crossed' } }));
    const cards = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-library__pose');
    expect(cards.length).toBeGreaterThan(0);
    const selected = cards.find((node) => node.findByType('strong').children.join('').toLowerCase().includes('arms crossed'))!;
    expect(selected).toBeDefined();
    const name = selected.findByType('strong').children.join('');
    await act(() => selected.props.onClick());
    expect(app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-library__pose')).toHaveLength(0);
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${name}`)).toHaveLength(1);
  });

  it('counts changed image selections without recording inputs or counting repeated and video selections', async () => {
    const initial = poses.find((pose) => pose.id === 'neutral-stance')!;
    const app = await mount(initial);
    const gtag = vi.fn();
    (window as unknown as { gtag: typeof gtag }).gtag = gtag;
    const quick = () => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose');
    expect(gtag).not.toHaveBeenCalled();
    await act(() => quick()[0]!.props.onClick());
    await act(() => quick()[1]!.props.onClick());
    await act(() => quick()[1]!.props.onClick());
    const libraryPose = () => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-library__pose');
    await act(() => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__library-button').props.onClick());
    await act(() => libraryPose()[0]!.props.onClick());
    expect(gtag.mock.calls).toEqual([['event', 'pose_quick_selected'], ['event', 'pose_library_selected']]);
    const video = app.root.find((node) => node.type === 'input' && node.props['aria-label'] === 'Video');
    await act(() => video.props.onChange());
    const videoPose = app.root.find((node) => node.type === 'input' && node.props.value === 'pose');
    await act(() => videoPose.props.onChange());
    await act(() => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__library-button').props.onClick());
    await act(() => libraryPose()[1]!.props.onClick());
    expect(gtag).toHaveBeenCalledTimes(2);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('still selects a pose when analytics throws', async () => {
    const app = await mount();
    (window as unknown as { gtag: () => void }).gtag = () => { throw new Error('analytics unavailable'); };
    const quick = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose')[0]!;
    await act(() => quick.props.onClick());
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${poses.find((pose) => pose.id === 'neutral-stance')!.name}`)).toHaveLength(1);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('accepts an external gallery choice when the form is available', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    vi.stubGlobal('fetch', quietFetch());
    const ref = createRef<ExternalSelection>();
    await act(() => { renderer = create(createElement(Harness, { externalSelectionRef: ref })); });
    const selected = poses.find((pose) => pose.id === 'standing-arms-crossed')!;
    let accepted = false;
    await act(() => { accepted = ref.current!.selectExternalPose(selected); });
    expect(accepted).toBe(true);
    expect(renderer!.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${selected.name}`)).toHaveLength(1);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('rejects an external gallery choice while a previous request is unresolved', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const saved = JSON.stringify({ id: '01234567-89ab-4cde-8fab-0123456789ab', key: 'request-key-1' });
    const storage = { getItem: () => saved, setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal('sessionStorage', storage);
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    vi.stubGlobal('fetch', quietFetch());
    const ref = createRef<ExternalSelection>();
    const initial = poses.find((pose) => pose.id === 'neutral-stance')!;
    await act(() => { renderer = create(createElement(Harness, { initial, externalSelectionRef: ref })); });
    let accepted = true;
    await act(() => { accepted = ref.current!.selectExternalPose(poses.find((pose) => pose.id === 'standing-arms-crossed')!); });
    expect(accepted).toBe(false);
    expect(renderer!.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${initial.name}`)).toHaveLength(1);
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('rejects an external choice while an earlier request is being recovered', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const saved = JSON.stringify({ key: 'request-key-1' });
    const storage = { getItem: () => saved, setItem: vi.fn(), removeItem: vi.fn() };
    vi.stubGlobal('sessionStorage', storage);
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, _init?: RequestInit) => new Promise<Response>(() => {})));
    const ref = createRef<ExternalSelection>();
    const initial = poses.find((pose) => pose.id === 'neutral-stance')!;
    await act(() => { renderer = create(createElement(Harness, { initial, externalSelectionRef: ref })); });
    let accepted = true;
    await act(() => { accepted = ref.current!.selectExternalPose(poses.find((pose) => pose.id === 'standing-arms-crossed')!); });
    expect(accepted).toBe(false);
    expect(renderer!.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${initial.name}`)).toHaveLength(1);
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(poseNetworkCalls()).toHaveLength(1);
    expect(poseNetworkCalls()[0]![0]).toBe('/api/pose/recover');
  });

  it('presents four available pose shortcuts and distinguishes alternate images', async () => {
    const selected = poses.find((pose) => pose.id === 'standing-arms-crossed')!;
    const app = await mount({ ...selected, source: '/poses/standing-arms-crossed--side.webp' });
    const shortcuts = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose');
    expect(shortcuts).toHaveLength(4);
    expect(shortcuts.map((node) => node.props['aria-label'])).toEqual(['Standing', 'Arms crossed', 'Sitting', 'Walking']);
    expect(shortcuts.every((node) => node.props['aria-pressed'] === false)).toBe(true);
    expect(shortcuts.every((node) => node.findByType('img').props.loading === 'lazy')).toBe(true);
    for (const [index, id] of ['neutral-stance', 'standing-arms-crossed', 'chair-upright', 'walking'].entries()) {
      const quick = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose');
      await act(() => quick[index]!.props.onClick());
      const updated = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose');
      expect(updated.filter((node) => node.props['aria-pressed']).map((node) => node.props['aria-label'])).toEqual([updated[index]!.props['aria-label']]);
      expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${poses.find((pose) => pose.id === id)!.name}`)).toHaveLength(1);
    }
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('preserves the chosen photo, requires consent, and replaces a custom pose without generating', async () => {
    const app = await mount();
    const url = vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:chosen-photo').mockReturnValueOnce('blob:custom-pose');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const photoInput = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-photo'));
    await act(() => photoInput.props.onChange({ target: { files: [new File(['image'], 'photo.jpg', { type: 'image/jpeg' })], value: 'photo.jpg' } }));
    const photo = app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo');
    await act(() => photo.props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    const customInput = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-custom-pose'));
    await act(() => customInput.props.onChange({ target: { files: [new File(['pose'], 'pose.webp', { type: 'image/webp' })], value: 'pose.webp' } }));
    const custom = app.root.find((node) => node.type === 'img' && node.props.alt === 'Your selected pose reference');
    await act(() => custom.props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    const shortcut = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose')[0]!;
    await act(() => shortcut.props.onClick());
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:chosen-photo');
    expect(app.root.findAll((node) => node.type === 'img' && node.props.alt === 'Your selected pose reference')).toHaveLength(0);
    const generate = () => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate');
    expect(generate().props.disabled).toBe(true);
    const consent = app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox');
    await act(() => consent.props.onChange({ target: { checked: true } }));
    expect(generate().props.disabled).toBe(false);
    expect(poseNetworkCalls()).toHaveLength(0);
    expect(url).toHaveBeenCalledTimes(2);
  });

  it('keeps validated inputs when replacement files have unsupported types', async () => {
    const selected = poses.find((pose) => pose.id === 'walking')!;
    const app = await mount(selected);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:chosen-photo');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = (suffix: string) => app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith(suffix));
    await act(() => input('-photo').props.onChange({ target: { files: [new File(['photo'], 'photo.jpg', { type: 'image/jpeg' })], value: 'photo.jpg' } }));
    await act(() => app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    await act(() => input('-photo').props.onChange({ target: { files: [new File(['bad'], 'photo.gif', { type: 'image/gif' })], value: 'photo.gif' } }));
    await act(() => input('-custom-pose').props.onChange({ target: { files: [new File(['bad'], 'pose.gif', { type: 'image/gif' })], value: 'pose.gif' } }));
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:chosen-photo');
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${selected.name}`)).toHaveLength(1);
    expect(revoke).not.toHaveBeenCalledWith('blob:chosen-photo');
    expect(app.root.findAll((node) => node.props.role === 'alert').map((node) => node.children.join('')).join(' ')).toContain('previous');
    const generate = () => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate');
    expect(generate().props.disabled).toBe(true);
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    expect(generate().props.disabled).toBe(false);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('keeps a validated custom pose after an oversized replacement and clears its notice when removed', async () => {
    const app = await mount();
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:chosen-pose');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-custom-pose'));
    await act(() => input.props.onChange({ target: { files: [new File(['pose'], 'pose.webp', { type: 'image/webp' })], value: 'pose.webp' } }));
    await act(() => app.root.find((node) => node.type === 'img' && node.props.alt === 'Your selected pose reference').props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });
    await act(() => input.props.onChange({ target: { files: [oversized], value: 'large.png' } }));
    const previews = app.root.findAll((node) => node.type === 'img' && node.props.alt === 'Your selected pose reference');
    expect(previews).toHaveLength(2);
    expect(previews.every((node) => node.props.src === 'blob:chosen-pose')).toBe(true);
    expect(revoke).not.toHaveBeenCalledWith('blob:chosen-pose');
    expect(app.root.findAll((node) => node.props.role === 'alert').map((node) => node.children.join('')).join(' ')).toContain('previous pose');
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Remove pose image')).props.onClick());
    expect(app.root.findAll((node) => node.props.role === 'alert')).toHaveLength(0);
    expect(revoke).toHaveBeenCalledWith('blob:chosen-pose');
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('retains a validated photo until its replacement decodes and restores it after a decode error', async () => {
    const app = await mount(poses.find((pose) => pose.id === 'walking')!);
    vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:old-photo').mockReturnValueOnce('blob:bad-photo');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-photo'));
    const choose = (name: string) => input.props.onChange({ target: { files: [new File(['data'], name, { type: 'image/png' })], value: name } });
    await act(() => choose('old.png'));
    await act(() => app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    await act(() => choose('broken.png'));
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:old-photo');
    expect(revoke).not.toHaveBeenCalledWith('blob:old-photo');
    const candidate = app.root.find((node) => node.type === 'img' && node.props.src === 'blob:bad-photo');
    await act(() => candidate.props.onError());
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:old-photo');
    expect(revoke).toHaveBeenCalledWith('blob:bad-photo');
    expect(app.root.findAll((node) => node.props.role === 'alert').map((node) => node.children.join('')).join(' ')).toContain('previous photo');
  });

  it('retains a gallery pose when a replacement exceeds pixel limits', async () => {
    const selected = poses.find((pose) => pose.id === 'walking')!;
    const app = await mount(selected);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:large-pose');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-custom-pose'));
    await act(() => input.props.onChange({ target: { files: [new File(['data'], 'large.png', { type: 'image/png' })], value: 'large.png' } }));
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${selected.name}`)).toHaveLength(1);
    const candidate = app.root.find((node) => node.type === 'img' && node.props.src === 'blob:large-pose');
    await act(() => candidate.props.onLoad({ currentTarget: { naturalWidth: 9000, naturalHeight: 1000 } }));
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${selected.name}`)).toHaveLength(1);
    expect(revoke).toHaveBeenCalledWith('blob:large-pose');
    expect(app.root.findAll((node) => node.props.role === 'alert').map((node) => node.children.join('')).join(' ')).toContain('previous pose');
  });

  it('ignores stale replacement loads and submits only after the newest photo is checked', async () => {
    const app = await mount(poses.find((pose) => pose.id === 'walking')!);
    vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:old').mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:newest');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-photo'));
    const choose = (name: string) => input.props.onChange({ target: { files: [new File([name], name, { type: 'image/png' })], value: name } });
    await act(() => choose('old.png'));
    await act(() => app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    await act(() => app.root.find((node) => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } }));
    const generate = () => app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate');
    expect(generate().props.disabled).toBe(false);
    await act(() => choose('first.png'));
    const staleLoad = app.root.find((node) => node.type === 'img' && node.props.src === 'blob:first').props.onLoad;
    expect(generate().props.disabled).toBe(true);
    await act(() => choose('newest.png'));
    expect(revoke).toHaveBeenCalledWith('blob:first');
    await act(() => staleLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:old');
    expect(generate().props.disabled).toBe(true);
    await act(() => app.root.find((node) => node.type === 'img' && node.props.src === 'blob:newest').props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    expect(app.root.find((node) => node.type === 'img' && node.props.alt === 'Your photo').props.src).toBe('blob:newest');
    expect(revoke).toHaveBeenCalledWith('blob:old');
    expect(revoke).not.toHaveBeenCalledWith('blob:newest');
    expect(generate().props.disabled).toBe(false);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('cancels pending pose validation without changing the previous gallery selection', async () => {
    const selected = poses.find((pose) => pose.id === 'walking')!;
    const app = await mount(selected);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pending-pose');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-custom-pose'));
    await act(() => input.props.onChange({ target: { files: [new File(['pose'], 'new.png', { type: 'image/png' })], value: 'new.png' } }));
    const staleLoad = app.root.find((node) => node.type === 'img' && node.props.src === 'blob:pending-pose').props.onLoad;
    await act(() => app.root.find((node) => node.type === 'button' && node.children.includes('Cancel pose replacement')).props.onClick());
    await act(() => staleLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${selected.name}`)).toHaveLength(1);
    expect(revoke).toHaveBeenCalledWith('blob:pending-pose');
    expect(app.root.findAll((node) => node.type === 'img' && node.props.src === 'blob:pending-pose')).toHaveLength(0);
  });

  it('promotes a checked custom pose and releases a superseded custom image', async () => {
    const app = await mount();
    vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:old-pose').mockReturnValueOnce('blob:new-pose');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-custom-pose'));
    const choose = (name: string) => input.props.onChange({ target: { files: [new File([name], name, { type: 'image/png' })], value: name } });
    await act(() => choose('old.png'));
    await act(() => app.root.find((node) => node.type === 'img' && node.props.src === 'blob:old-pose').props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    await act(() => choose('new.png'));
    await act(() => app.root.find((node) => node.type === 'img' && node.props.src === 'blob:new-pose').props.onLoad({ currentTarget: { naturalWidth: 700, naturalHeight: 900 } }));
    expect(app.root.findAll((node) => node.type === 'img' && node.props.src === 'blob:new-pose')).toHaveLength(2);
    expect(revoke).toHaveBeenCalledWith('blob:old-pose');
    expect(revoke).not.toHaveBeenCalledWith('blob:new-pose');
    await act(() => renderer!.unmount()); renderer = undefined;
    expect(revoke).toHaveBeenCalledWith('blob:new-pose');
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('replaces a gallery pose only after the custom image passes validation', async () => {
    const selected = poses.find((pose) => pose.id === 'walking')!;
    const app = await mount(selected);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:new-custom');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const input = app.root.find((node) => node.type === 'input' && typeof node.props.id === 'string' && node.props.id.endsWith('-custom-pose'));
    await act(() => input.props.onChange({ target: { files: [new File(['pose'], 'new.png', { type: 'image/png' })], value: 'new.png' } }));
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${selected.name}`)).toHaveLength(1);
    await act(() => app.root.find((node) => node.type === 'img' && node.props.src === 'blob:new-custom').props.onLoad({ currentTarget: { naturalWidth: 800, naturalHeight: 1000 } }));
    expect(app.root.findAll((node) => node.props['aria-label'] === `Selected pose: ${selected.name}`)).toHaveLength(0);
    expect(app.root.findAll((node) => node.type === 'img' && node.props.src === 'blob:new-custom')).toHaveLength(2);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('only offers shortcuts for poses present in the supplied library', async () => {
    const walking = poses.find((pose) => pose.id === 'walking')!;
    const app = await mount(null, [walking]);
    const shortcuts = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose');
    expect(shortcuts).toHaveLength(1);
    expect(shortcuts[0]!.props['aria-label']).toBe('Walking');
  });

  it('keeps shortcuts inside the disabled form while a previous task is unresolved', async () => {
    const saved = JSON.stringify({ id: '01234567-89ab-4cde-8fab-0123456789ab', key: 'request-key-1' });
    const app = await mount(null, poses, saved);
    const form = app.root.find((node) => node.type === 'fieldset' && node.props.className === 'pg-preview__form');
    expect(form.props.disabled).toBe(true);
    expect(app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose')).toHaveLength(4);
    expect(app.root.find((node) => node.type === 'button' && node.props.className === 'pg-preview__generate').props.disabled).toBe(true);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('keeps a completed result when the already selected shortcut is pressed again', async () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    const saved = JSON.stringify({ id, key: 'request-key-1' });
    const pollCallbacks: Array<() => void> = [];
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: () => saved, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal('window', { setTimeout: (fn: () => void, delay?: number) => { if (delay === 2500) pollCallbacks.push(fn); return pollCallbacks.length; }, clearTimeout: () => {} });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id, status: 'succeeded', resultUrl: `/api/pose/jobs/${id}/result` }), { headers: { 'content-type': 'application/json' } })));
    const selected = poses.find((pose) => pose.id === 'neutral-stance')!;
    await act(() => { renderer = create(createElement(Harness, { initial: selected })); });
    expect(pollCallbacks).toHaveLength(1);
    await act(async () => { pollCallbacks[0]!(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const app = renderer!;
    expect(app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__download')).toHaveLength(1);
    const shortcut = app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose')[0]!;
    expect(shortcut.props['aria-pressed']).toBe(true);
    await act(() => shortcut.props.onClick());
    expect(app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__download')).toHaveLength(1);
    expect(poseNetworkCalls()).toHaveLength(1);
  });

  it('keeps the completed result available for download while preparing a different pose', async () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    const saved = JSON.stringify({ id, key: 'request-key-1' });
    const pollCallbacks: Array<() => void> = [];
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: () => saved, setItem: vi.fn(), removeItem: vi.fn() });
    vi.stubGlobal('window', { setTimeout: (fn: () => void, delay?: number) => { if (delay === 2500) pollCallbacks.push(fn); return pollCallbacks.length; }, clearTimeout: () => {} });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id, status: 'succeeded', resultUrl: `/api/pose/jobs/${id}/result` }), { headers: { 'content-type': 'application/json' } })));
    const initial = poses.find((pose) => pose.id === 'neutral-stance')!;
    await act(() => { renderer = create(createElement(Harness, { initial })); });
    await act(async () => { pollCallbacks[0]!(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const app = renderer!;
    await act(() => app.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose')[1]!.props.onClick());
    expect(app.root.findAll((node) => node.props['aria-label'] === 'Selected pose: Arms crossed')).toHaveLength(1);
    const download = app.root.find((node) => node.type === 'button' && node.children.includes('Download previous result ↓'));
    expect(poseNetworkCalls()).toHaveLength(1);
    const click = vi.fn();
    vi.stubGlobal('document', { createElement: () => ({ click }) });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:previous-result');
    vi.mocked(fetch).mockResolvedValueOnce(new Response('image bytes', { headers: { 'content-type': 'image/png' } }));
    await act(async () => { download.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(poseNetworkCalls()[1]![0]).toBe(`/api/pose/jobs/${id}/result?download=1`);
    expect(click).toHaveBeenCalledOnce();
    expect(poseNetworkCalls()).toHaveLength(2);
    vi.mocked(fetch).mockResolvedValueOnce(new Response('unavailable', { status: 404 }));
    await act(async () => { download.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const previousPanel = download.parent!;
    expect(previousPanel.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('Could not download'))).toHaveLength(1);
    expect(poseNetworkCalls()[2]![0]).toBe(`/api/pose/jobs/${id}/result?download=1`);
    expect(click).toHaveBeenCalledOnce();
    vi.mocked(fetch).mockResolvedValueOnce(new Response('image bytes', { headers: { 'content-type': 'image/png' } }));
    await act(async () => { download.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(previousPanel.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('Could not download'))).toHaveLength(0);
    expect(click).toHaveBeenCalledTimes(2);
  });

  it('restores the previous result in the same tab after the workspace is reloaded', async () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    const saved = new Map([['aipose:remote-task', JSON.stringify({ id, key: 'request-key-1' })]]);
    const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); }, removeItem: (key: string) => { saved.delete(key); } };
    const pollCallbacks: Array<() => void> = [];
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', storage);
    vi.stubGlobal('window', { setTimeout: (fn: () => void, delay?: number) => { if (delay === 2500) pollCallbacks.push(fn); return pollCallbacks.length; }, clearTimeout: () => {} });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id, status: 'succeeded', resultUrl: `/api/pose/jobs/${id}/result` }), { headers: { 'content-type': 'application/json' } })));
    await act(() => { renderer = create(createElement(Harness, { initial: poses.find((pose) => pose.id === 'neutral-stance')! })); });
    await act(async () => { pollCallbacks[0]!(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    await act(() => renderer!.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose')[1]!.props.onClick());
    await act(() => renderer!.unmount()); renderer = undefined;
    await act(() => { renderer = create(createElement(Harness)); });
    expect(renderer!.root.findAll((node) => node.type === 'button' && node.children.includes('Download previous result ↓'))).toHaveLength(1);
    expect([...saved.entries()]).toEqual([['aipose:remote-previous-result', id]]);
    expect(poseNetworkCalls()).toHaveLength(1);
  });

  it('ignores malformed saved result identifiers without sending a request', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => key === 'aipose:remote-previous-result' ? 'https://example.com/result' : null, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal('window', { setTimeout: vi.fn(() => 1), clearTimeout: vi.fn() });
    vi.stubGlobal('fetch', quietFetch());
    await act(() => { renderer = create(createElement(Harness)); });
    expect(renderer!.root.findAll((node) => node.type === 'button' && node.children.includes('Download previous result ↓'))).toHaveLength(0);
    expect(poseNetworkCalls()).toHaveLength(0);
  });

  it('keeps the previous link on the current page when tab storage is unavailable', async () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    const pollCallbacks: Array<() => void> = [];
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: (key: string) => key === 'aipose:remote-task' ? JSON.stringify({ id }) : null, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} });
    vi.stubGlobal('window', { setTimeout: (fn: () => void, delay?: number) => { if (delay === 2500) pollCallbacks.push(fn); return pollCallbacks.length; }, clearTimeout: () => {} });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id, status: 'succeeded', resultUrl: `/api/pose/jobs/${id}/result` }), { headers: { 'content-type': 'application/json' } })));
    await act(() => { renderer = create(createElement(Harness, { initial: poses.find((pose) => pose.id === 'neutral-stance')! })); });
    await act(async () => { pollCallbacks[0]!(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    await act(() => renderer!.root.findAll((node) => node.type === 'button' && node.props.className === 'pg-preview__quick-pose')[1]!.props.onClick());
    expect(renderer!.root.findAll((node) => node.type === 'button' && node.children.includes('Download previous result ↓'))).toHaveLength(1);
    expect(poseNetworkCalls()).toHaveLength(1);
  });

  it('lets the visitor retry a failed result preview without creating another generation', async () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    const saved = JSON.stringify({ id, key: 'request-key-1' });
    const pollCallbacks: Array<() => void> = [];
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('sessionStorage', { getItem: () => saved, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal('window', { setTimeout: (fn: () => void, delay?: number) => { if (delay === 2500) pollCallbacks.push(fn); return pollCallbacks.length; }, clearTimeout: () => {} });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id, status: 'succeeded', resultUrl: `/api/pose/jobs/${id}/result` }), { headers: { 'content-type': 'application/json' } })));
    await act(() => { renderer = create(createElement(Harness)); });
    await act(async () => { pollCallbacks[0]!(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    const app = renderer!;
    const result = () => app.root.find((node) => node.type === 'img' && node.props.alt === 'Your generated pose image');
    expect(result().props.src).toBe(`/api/pose/jobs/${id}/result`);
    await act(() => result().props.onError());
    expect(app.root.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('preview could not be loaded'))).toHaveLength(1);
    expect(app.root.findAll((node) => node.type === 'button' && node.children.includes('Download image ↓'))).toHaveLength(1);
    const retry = app.root.find((node) => node.type === 'button' && node.children.includes('Retry preview'));
    await act(() => retry.props.onClick());
    expect(result().props.src).toBe(`/api/pose/jobs/${id}/result`);
    expect(poseNetworkCalls()).toHaveLength(1);
    vi.mocked(fetch).mockResolvedValueOnce(new Response('unavailable', { status: 404 }));
    const download = app.root.find((node) => node.type === 'button' && node.children.includes('Download image ↓'));
    await act(async () => { download.props.onClick(); await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(download.parent!.findAll((node) => node.props.role === 'alert' && node.children.join('').includes('Could not download'))).toHaveLength(1);
  });
});
