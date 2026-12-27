import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { canSubmitPoseInput, createPoseApi, createPoseForm, isPoseJobPending, lockPageScroll, poseResultUrl, PoseGeneratorPreview, parseSavedPoseTask, shouldPollPoseJob, retryPoseInput } from '../src/site/pose-generator-preview';

describe('pose library page scroll lock', () => {
  it('locks the backdrop and restores the exact prior styles and scroll position', () => {
    const makeElement = (initialStyle: string | null) => {
      let styleAttribute = initialStyle;
      const style = { position: '', top: '', left: '', width: '', overflow: '', scrollBehavior: '', cssText: initialStyle ?? '' };
      const parse = (value: string) => {
        for (const key of ['position', 'top', 'left', 'width', 'overflow', 'scrollBehavior'] as const) style[key] = '';
        style.cssText = value;
        for (const declaration of value.split(';')) {
          const [name, raw] = declaration.split(':');
          const field = name?.trim().replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()) as keyof typeof style;
          if (field in style && raw !== undefined) style[field] = raw.trim();
        }
      };
      return {
        style,
        getAttribute: (name: string) => name === 'style' ? styleAttribute : null,
        setAttribute: (name: string, value: string) => { if (name === 'style') { styleAttribute = value; parse(value); } },
        removeAttribute: (name: string) => { if (name === 'style') { styleAttribute = null; parse(''); } },
      };
    };
    const body = makeElement('color: red');
    const documentElement = makeElement('scroll-behavior: smooth');
    const viewport = { scrollX: 12, scrollY: 940, scrollTo: vi.fn() };
    const restore = lockPageScroll(
      { body, documentElement } as unknown as Pick<Document, 'body' | 'documentElement'>,
      viewport as unknown as Pick<Window, 'scrollX' | 'scrollY' | 'scrollTo'>,
    );

    expect(body.style).toMatchObject({ position: 'fixed', top: '-940px', left: '-12px', width: '100%' });
    expect(documentElement.style.overflow).toBe('hidden');
    restore();

    expect(body.getAttribute('style')).toBe('color: red');
    expect(body.style).toMatchObject({ position: '', top: '', left: '', width: '' });
    expect(documentElement.getAttribute('style')).toBe('scroll-behavior: smooth');
    expect(documentElement.style).toMatchObject({ overflow: '', scrollBehavior: 'smooth' });
    expect(documentElement.style.scrollBehavior).toBe('smooth');
    expect(viewport.scrollTo).toHaveBeenCalledWith(12, 940);
  });
});

describe('pose workspace API', () => {
  it('marks the entire workspace as masked for session replay before user images render', () => {
    const html = renderToStaticMarkup(createElement(PoseGeneratorPreview, { choice: null, library: [], onChoose: () => {}, apiMode: 'remote' }));
    expect(html).toMatch(/<section[^>]*class="pg-preview"[^>]*data-clarity-mask="True"/);
  });
  it('keeps the workspace controls unavailable until browser initialization', () => {
    const html = renderToStaticMarkup(createElement(PoseGeneratorPreview, { choice: null, library: [], onChoose: () => {}, apiMode: 'remote' }));
    expect(html).toMatch(/<fieldset class="pg-preview__form" disabled=""/);
    expect(html).toContain('Preparing the workspace');
  });
  it('explains that a selected upper-body image does not specify the full pose', () => {
    const choice = { id: 'upper-study-chin-on-fist', name: 'Chin resting on a fist', prompt: 'Upper body', category: 'Upper body', series: 'Upper body · Solo', source: '/upper-body-studies/chin-on-fist.webp', sourceWidth: 1199, sourceHeight: 1312, x: 0, y: 0, width: 1199, height: 1312, framing: 'upper-body' };
    const html = renderToStaticMarkup(createElement(PoseGeneratorPreview, { choice, library: [choice], onChoose: () => {}, apiMode: 'remote' }));
    expect(html).toContain('This reference shows only the upper body');
  });
  it('blocks new submissions while an image is being checked or its selection failed', () => {
    const valid = { consent: true, hasPose: true, hasText: false, photoPending: false, posePending: false, photoError: false, poseError: false };
    expect(canSubmitPoseInput(valid)).toBe(true);
    expect(canSubmitPoseInput({ ...valid, photoPending: true })).toBe(false);
    expect(canSubmitPoseInput({ ...valid, photoError: true })).toBe(false);
    expect(canSubmitPoseInput({ ...valid, posePending: true })).toBe(false);
    expect(canSubmitPoseInput({ ...valid, hasPose: false, hasText: true, poseError: true })).toBe(false);
    expect(canSubmitPoseInput({ ...valid, hasPose: false, hasText: false })).toBe(false);
    expect(canSubmitPoseInput({ ...valid, consent: false })).toBe(false);
  });
  it('keeps the person photo and custom pose reference as separate upload roles', async () => {
    const person = new File(['person bytes'], 'private-person.jpg', { type: 'image/jpeg' });
    const pose = new File(['pose bytes'], 'private-pose.webp', { type: 'image/webp' });
    const form = createPoseForm('  turn left  ', person, pose);
    expect(form.get('consent')).toBe('yes');
    expect(form.get('prompt')).toBe('turn left');
    expect(await (form.get('photo') as File).text()).toBe('person bytes');
    expect(await (form.get('pose') as File).text()).toBe('pose bytes');
    expect((form.get('pose') as File).type).toBe('image/webp');
    expect((form.get('pose') as File).name).not.toBe('private-pose.webp');
  });
  it('defaults to the unavailable local preview; the remote test integration requires explicit opt-in', () => {
    const props = { choice: null, library: [], onChoose: () => {} };
    const defaultHtml = renderToStaticMarkup(createElement(PoseGeneratorPreview, props));
    const remoteHtml = renderToStaticMarkup(createElement(PoseGeneratorPreview, { ...props, apiMode: 'remote' }));
    expect(defaultHtml).toContain('Generation is not available here');
    expect(defaultHtml).not.toContain('Test integration');
    expect(remoteHtml).toContain('Guests can request up to 3 free images per session each UTC day, subject to shared daily limits.');
    expect(remoteHtml).toContain('Failed requests may count. Signed-in requests use one credit from a one-time pack, and if no credit is left they may still use the same guest trial.');
    expect(remoteHtml).toContain('/pose-edit-before.webp');
    expect(remoteHtml).toContain('/pose-edit-after.webp');
    expect(remoteHtml).toContain('A seated AI-generated figure changed to a standing pose with this tool.');
  });
  it('retains both task id and key across refresh, including older saved records', () => {
    const id = '01234567-89ab-4cde-8fab-0123456789ab';
    expect(parseSavedPoseTask(JSON.stringify({ id, key: 'request-key-1' }))).toEqual({ id, key: 'request-key-1' });
    expect(parseSavedPoseTask(JSON.stringify({ id }))).toEqual({ id });
    expect(parseSavedPoseTask(JSON.stringify({ key: 'request-key-1' }))).toEqual({ key: 'request-key-1' });
    expect(parseSavedPoseTask('{bad')).toBeNull();
  });

  it('stops polling when input or support is required', () => {
    expect(shouldPollPoseJob('accepted')).toBe(true);
    expect(shouldPollPoseJob('unknown')).toBe(true);
    for (const status of ['input_required', 'needs_attention', 'succeeded', 'failed']) expect(shouldPollPoseJob(status)).toBe(false);
    expect(isPoseJobPending('needs_attention')).toBe(true);
    expect(isPoseJobPending('input_required')).toBe(true);
  });

  it('retries with the original key and retained form, or reconstructed input after refresh', async () => {
    const fetcher = vi.fn(async () => new Response('{}'));
    const api = createPoseApi('remote', fetcher as typeof fetch);
    const original = new FormData(); original.set('prompt', 'original'); original.set('consent', 'yes');
    const reselected = new FormData(); reselected.set('prompt', 'reselected'); reselected.set('consent', 'yes');
    await retryPoseInput(api, 'request-key-1', original, reselected);
    await retryPoseInput(api, 'request-key-1', null, reselected);
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ body: original, headers: { 'Idempotency-Key': 'request-key-1' } });
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({ body: reselected, headers: { 'Idempotency-Key': 'request-key-1' } });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/pose/jobs', '/api/pose/jobs']);
  });
  it('uses the same-origin session, multipart job, recovery key, and status routes', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ id: 'job-1', status: 'accepted' }), { headers: { 'content-type': 'application/json' } }));
    const api = createPoseApi('remote', fetcher as typeof fetch);
    const form = new FormData();
    form.set('prompt', 'stand'); form.set('consent', 'yes');
    await api.startSession();
    await api.create(form, 'request-key-1');
    await api.recover('request-key-1');
    await api.getJob('job-1');
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/pose/session', '/api/pose/jobs', '/api/pose/recover', '/api/pose/jobs/job-1']);
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({ method: 'POST', headers: { 'Idempotency-Key': 'request-key-1' }, body: form, credentials: 'same-origin' });
    expect(fetcher.mock.calls[2]?.[1]).toMatchObject({ headers: { 'Idempotency-Key': 'request-key-1' }, credentials: 'same-origin', cache: 'no-store' });
  });

  it('retains the existing local endpoints', async () => {
    const fetcher = vi.fn(async () => new Response('{}'));
    const api = createPoseApi('local', fetcher as typeof fetch);
    await api.startSession(); await api.create(new FormData(), 'request-key-1'); await api.recover('request-key-1'); await api.getJob('job-1');
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['http://127.0.0.1:6045/generate', 'http://127.0.0.1:6045/jobs/recover', 'http://127.0.0.1:6045/jobs/job-1']);
  });

  it('keeps uncertain and new states pending and restricts result URLs to the expected service', () => {
    for (const status of ['accepted', 'preparing', 'quoted', 'submitting', 'submitted', 'result_pending', 'unknown', 'queued', 'running', 'future_state']) expect(isPoseJobPending(status)).toBe(true);
    expect(isPoseJobPending('succeeded')).toBe(false); expect(isPoseJobPending('failed')).toBe(false);
    expect(poseResultUrl('remote', 'job-1', '/api/pose/jobs/job-1/result')).toBe('/api/pose/jobs/job-1/result');
    expect(poseResultUrl('remote', 'job-1', 'https://evil.example/image')).toBeNull();
    expect(poseResultUrl('remote', 'job-1', '/api/pose/jobs/other/result')).toBeNull();
    expect(poseResultUrl('local', 'job-1', '/result/job-1')).toBe('http://127.0.0.1:6045/result/job-1');
  });
});
