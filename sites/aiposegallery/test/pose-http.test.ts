import { env } from 'cloudflare:test';
import { expect, it } from 'vitest';
import { admitTrialPoseRequest } from '../src/site/pose-admission.server';
import { handlePoseHttp } from '../src/site/pose-http.server';
import { poseSessionOwner } from '../src/site/pose-session.server';
import { putPrivateImage } from '../src/site/private-media.server';

it('only exposes status and private result to the owner of an admitted task', async () => {
  const origin = 'https://aiposegallery.example',
    instances = new Set<string>();
  const workflow = {
    async create({ id }: { id: string; params: { jobId: string } }) {
      instances.add(id);
    },
    async get(id: string) {
      if (!instances.has(id)) throw new Error('not found');
      return {
        async status() {
          return { status: 'queued' };
        },
      };
    },
  };
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    workflow,
    origin,
    cookieSecret: 'x'.repeat(48),
    ipHashSecret: 'i'.repeat(48),
  };
  const session = async () =>
    (
      await handlePoseHttp(
        new Request(`${origin}/api/pose/session`, { method: 'POST', headers: { origin } }),
        deps,
      )
    ).headers
      .get('set-cookie')!
      .split(';')[0]!;
  const cookie = await session(),
    other = await session(),
    key = `request_${crypto.randomUUID()}`;
  const form = new FormData();
  form.set('consent', 'yes');
  form.set('prompt', 'A standing pose');
  const created = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs`, {
      method: 'POST',
      headers: { origin, cookie, 'idempotency-key': key, 'cf-connecting-ip': '203.0.113.1' },
      body: form,
    }),
    deps,
  );
  expect(created.status).toBe(202);
  const { id } = (await created.json()) as { id: string };
  const get = (suffix: string, identity: string) =>
    handlePoseHttp(
      new Request(`${origin}/api/pose/jobs/${id}${suffix}`, { headers: { cookie: identity } }),
      deps,
    );
  expect((await get('', other)).status).toBe(404);
  expect((await get('/result', cookie)).status).toBe(404);
  const png = Uint8Array.from(
    atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
    (c) => c.charCodeAt(0),
  );
  const owner = await poseSessionOwner(new Request(origin, { headers: { cookie } }), deps.cookieSecret);
  const output = await putPrivateImage(deps.bucket, owner!, 'result', png, 'image/png');
  await deps.db
    .prepare("UPDATE pose_requests SET status='succeeded', output_key=? WHERE id=?")
    .bind(output, id)
    .run();
  const status = await get('', cookie);
  expect(await status.json()).toMatchObject({
    id,
    status: 'succeeded',
    createdAt: expect.any(Number),
    resultUrl: `/api/pose/jobs/${id}/result`,
  });
  const image = await get('/result', cookie);
  expect(image.status).toBe(200);
  expect(image.headers.get('cache-control')).toBe('private, no-store');
  expect(Array.from(new Uint8Array(await image.arrayBuffer()))).toEqual(Array.from(png));
  expect((await get('/result', other)).status).toBe(404);
  const recovered = await handlePoseHttp(
    new Request(`${origin}/api/pose/recover`, { headers: { cookie, 'idempotency-key': key } }),
    deps,
  );
  expect(await recovered.json()).toMatchObject({ id, status: 'succeeded' });
});

it('exposes an actionable recovery state when admission or workflow dispatch is interrupted', async () => {
  const origin = 'https://aiposegallery.example',
    cookieSecret = 'y'.repeat(48);
  let state = 'queued',
    exists = false;
  const workflow = {
    async create() {},
    async get() {
      if (!exists) throw new Error('not found');
      return {
        async status() {
          return { status: state };
        },
      };
    },
  };
  const deps = { db: env.DB, bucket: env.TEST_MEDIA as R2Bucket, workflow, origin, cookieSecret };
  const session = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, { method: 'POST', headers: { origin } }),
    deps,
  );
  const cookie = session.headers.get('set-cookie')!.split(';')[0]!;
  const ownerId = await poseSessionOwner(new Request(origin, { headers: { cookie } }), cookieSecret);
  const key = `request_${crypto.randomUUID()}`;
  const admitted = await admitTrialPoseRequest(env.DB, {
    ownerId: ownerId!,
    requestKey: key,
    inputDigest: 'a'.repeat(64),
    nowMs: Date.now(),
    ipHash: '1'.repeat(64),
  });
  if (admitted.kind !== 'accepted') throw new Error('not admitted');
  const get = () =>
    handlePoseHttp(new Request(`${origin}/api/pose/jobs/${admitted.id}`, { headers: { cookie } }), deps).then(
      (r) => r.json() as Promise<{ status: string }>,
    );
  expect((await get()).status).toBe('needs_attention');
  await deps.bucket.put(`pose-tasks/${admitted.id}/manifest.json`, '{}');
  expect((await get()).status).toBe('needs_attention');
  exists = true;
  expect((await get()).status).toBe('accepted');
  state = 'complete';
  expect((await get()).status).toBe('needs_attention');
  await env.DB.prepare("UPDATE pose_requests SET status='unknown' WHERE id=?").bind(admitted.id).run();
  expect((await get()).status).toBe('needs_attention');
});

it('keeps uncertain accepted guest and paid tasks safe across status, recovery and history', async () => {
  const origin = 'https://aiposegallery.example',
    cookieSecret = 's'.repeat(48);
  let workflowState = 'queued';
  const workflow = {
    async create() {},
    async get() {
      if (workflowState === 'get_error') throw new Error('unavailable');
      return {
        async status() {
          if (workflowState === 'status_error') throw new Error('unavailable');
          return { status: workflowState };
        },
      };
    },
  };
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    workflow,
    origin,
    cookieSecret,
    ipHashSecret: 'i'.repeat(48),
    authUser: async (request: Request) => {
      const id = request.headers.get('x-test-user');
      return id ? { id } : null;
    },
    ledger: { spend: async () => 'ok' as const, refund: async () => {} },
  };
  const session = async () =>
    (
      await handlePoseHttp(
        new Request(`${origin}/api/pose/session`, { method: 'POST', headers: { origin } }),
        deps,
      )
    ).headers
      .get('set-cookie')!
      .split(';')[0]!;
  const cookie = await session(),
    otherCookie = await session();
  const create = async (user?: string) => {
    const key = `request_${crypto.randomUUID()}`,
      form = new FormData();
    form.set('consent', 'yes');
    form.set('prompt', 'stand');
    const headers = new Headers({ origin, cookie, 'idempotency-key': key, 'cf-connecting-ip': '192.0.2.43' });
    if (user) headers.set('x-test-user', user);
    const response = await handlePoseHttp(
      new Request(`${origin}/api/pose/jobs`, { method: 'POST', headers, body: form }),
      deps,
    );
    expect(response.status).toBe(202);
    return { ...((await response.json()) as { id: string }), key };
  };
  const guest = await create(),
    paid = await create('paid_owner');
  const request = (
    job: { id: string; key: string },
    kind: 'status' | 'recover',
    identity: string,
    user?: string,
  ) => {
    const headers = new Headers({ cookie: identity });
    if (user) headers.set('x-test-user', user);
    if (kind === 'recover') headers.set('idempotency-key', job.key);
    return handlePoseHttp(
      new Request(`${origin}${kind === 'recover' ? '/api/pose/recover' : `/api/pose/jobs/${job.id}`}`, {
        headers,
      }),
      deps,
    );
  };
  for (const state of ['unknown', 'errored', 'terminated', 'complete', 'get_error', 'status_error']) {
    workflowState = state;
    for (const [job, user] of [
      [guest, undefined],
      [paid, 'paid_owner'],
    ] as const) {
      for (const kind of ['status', 'recover'] as const) {
        const response = await request(job, kind, cookie, user);
        expect(response.status, `${state} ${kind}`).toBe(200);
        expect(await response.json(), `${state} ${kind}`).toMatchObject({
          id: job.id,
          status: 'needs_attention',
        });
      }
    }
    const list = await handlePoseHttp(
      new Request(`${origin}/api/pose/jobs`, { headers: { 'x-test-user': 'paid_owner' } }),
      deps,
    );
    const body = (await list.json()) as { jobs: Array<{ id: string; status: string }> };
    expect(
      body.jobs.find((job) => job.id === paid.id),
      state,
    ).toMatchObject({ id: paid.id, status: 'needs_attention' });
  }
  expect((await request(guest, 'status', otherCookie)).status).toBe(404);
  expect((await request(guest, 'recover', otherCookie)).status).toBe(404);
  for (const kind of ['status', 'recover'] as const)
    expect((await request(paid, kind, cookie, 'other_user')).status).toBe(404);
  workflowState = 'queued';
  await deps.bucket.delete(`pose-tasks/${guest.id}/manifest.json`);
  await deps.bucket.delete(`pose-tasks/${paid.id}/manifest.json`);
  for (const [job, user] of [
    [guest, undefined],
    [paid, 'paid_owner'],
  ] as const) {
    for (const kind of ['status', 'recover'] as const)
      expect(await (await request(job, kind, cookie, user)).json()).toMatchObject({
        id: job.id,
        status: 'needs_attention',
      });
  }
  const list = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs`, { headers: { 'x-test-user': 'paid_owner' } }),
    deps,
  );
  expect(
    ((await list.json()) as { jobs: Array<{ id: string; status: string }> }).jobs.find(
      (job) => job.id === paid.id,
    ),
  ).toMatchObject({ id: paid.id, status: 'needs_attention' });
});

it('enforces paid account identity for status, result and recovery while retaining guest cookie ownership', async () => {
  const origin = 'https://aiposegallery.example',
    cookieSecret = 'a'.repeat(48);
  const workflow = {
    async create() {},
    async get() {
      return {
        async status() {
          return { status: 'queued' };
        },
      };
    },
  };
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    workflow,
    origin,
    cookieSecret,
    ipHashSecret: 'i'.repeat(48),
    authUser: async (request: Request) => {
      const id = request.headers.get('x-test-user');
      return id ? { id } : null;
    },
    ledger: { spend: async () => 'ok' as const, refund: async () => {} },
  };
  const session = async () =>
    (
      await handlePoseHttp(
        new Request(`${origin}/api/pose/session`, { method: 'POST', headers: { origin } }),
        deps,
      )
    ).headers
      .get('set-cookie')!
      .split(';')[0]!;
  const cookie = await session(),
    otherCookie = await session();
  const create = async (user?: string) => {
    const key = `request_${crypto.randomUUID()}`,
      form = new FormData();
    form.set('consent', 'yes');
    form.set('prompt', 'stand');
    const headers = new Headers({ origin, cookie, 'idempotency-key': key, 'cf-connecting-ip': '192.0.2.42' });
    if (user) headers.set('x-test-user', user);
    const response = await handlePoseHttp(
      new Request(`${origin}/api/pose/jobs`, { method: 'POST', headers, body: form }),
      deps,
    );
    expect(response.status).toBe(202);
    return { ...((await response.json()) as { id: string }), key };
  };
  const paid = await create('user_a'),
    guest = await create();
  const owner = await poseSessionOwner(new Request(origin, { headers: { cookie } }), cookieSecret);
  const png = Uint8Array.from(
    atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
    (c) => c.charCodeAt(0),
  );
  const output = await putPrivateImage(deps.bucket, owner!, 'result', png, 'image/png');
  for (const job of [paid, guest])
    await env.DB.prepare("UPDATE pose_requests SET status='succeeded', output_key=? WHERE id=?")
      .bind(output, job.id)
      .run();
  const request = async (
    job: { id: string; key: string },
    kind: 'status' | 'result' | 'recover',
    sessionCookie?: string,
    user?: string,
  ) => {
    const headers = new Headers();
    if (sessionCookie) headers.set('cookie', sessionCookie);
    if (user) headers.set('x-test-user', user);
    if (kind === 'recover') headers.set('idempotency-key', job.key);
    return handlePoseHttp(
      new Request(
        `${origin}${kind === 'recover' ? '/api/pose/recover' : `/api/pose/jobs/${job.id}${kind === 'result' ? '/result' : ''}`}`,
        { headers },
      ),
      deps,
    );
  };
  for (const kind of ['status', 'result', 'recover'] as const) {
    expect.soft((await request(paid, kind, cookie, 'user_a')).status, `paid ${kind} A`).toBe(200);
    expect.soft((await request(paid, kind, cookie, 'user_b')).status, `paid ${kind} B`).toBe(404);
    expect.soft((await request(paid, kind, cookie)).status, `paid ${kind} logged out`).toBe(404);
    expect.soft((await request(guest, kind, cookie)).status, `guest ${kind} logged out`).toBe(200);
    expect.soft((await request(guest, kind, cookie, 'user_b')).status, `guest ${kind} B`).toBe(200);
    expect
      .soft((await request(guest, kind, otherCookie, 'user_a')).status, `guest ${kind} other cookie`)
      .toBe(404);
  }
  for (const kind of ['status', 'result'] as const)
    expect
      .soft((await request(paid, kind, undefined, 'user_a')).status, `paid ${kind} without cookie`)
      .toBe(200);
});

it('lists paid pose results for the signed-in user and lets them open results without the pose session', async () => {
  const origin = 'https://aiposegallery.example',
    userId = 'user_test123',
    instances = new Set<string>();
  const workflow = {
    async create({ id }: { id: string; params: { jobId: string } }) {
      instances.add(id);
    },
    async get(id: string) {
      if (!instances.has(id)) throw new Error('not found');
      return {
        async status() {
          return { status: 'queued' };
        },
      };
    },
  };
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    workflow,
    origin,
    cookieSecret: 'z'.repeat(48),
    ipHashSecret: 'i'.repeat(48),
    authUser: async (request: Request) =>
      request.headers.get('x-test-user') === userId ? { id: userId } : null,
    ledger: { spend: async () => 'ok' as const, refund: async () => {} },
  };
  const session = async () =>
    (
      await handlePoseHttp(
        new Request(`${origin}/api/pose/session`, { method: 'POST', headers: { origin } }),
        deps,
      )
    ).headers
      .get('set-cookie')!
      .split(';')[0]!;
  const cookie = await session(),
    key = `request_${crypto.randomUUID()}`;
  const form = new FormData();
  form.set('consent', 'yes');
  form.set('prompt', 'A standing pose');
  const created = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs`, {
      method: 'POST',
      headers: {
        origin,
        cookie,
        'idempotency-key': key,
        'cf-connecting-ip': '203.0.113.5',
        'x-test-user': userId,
      },
      body: form,
    }),
    deps,
  );
  expect(created.status).toBe(202);
  const { id } = (await created.json()) as { id: string };

  // Anonymous list stays closed; the signed-in user sees the paid job.
  expect((await handlePoseHttp(new Request(`${origin}/api/pose/jobs`), deps)).status).toBe(404);
  const list = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs`, { headers: { 'x-test-user': userId } }),
    deps,
  );
  expect(list.status).toBe(200);
  const listed = (await list.json()) as { jobs: Array<{ id: string; status: string }> };
  expect(listed.jobs.map((job) => job.id)).toContain(id);
  expect(listed.jobs[0]).toMatchObject({ id, status: 'accepted' });

  // Without the pose session cookie, the user match still grants status and result access.
  const status = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs/${id}`, { headers: { 'x-test-user': userId } }),
    deps,
  );
  expect(status.status).toBe(200);
  const png = Uint8Array.from(
    atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
    (c) => c.charCodeAt(0),
  );
  const owner = await poseSessionOwner(new Request(origin, { headers: { cookie } }), deps.cookieSecret);
  const output = await putPrivateImage(deps.bucket, owner!, 'result', png, 'image/png');
  await deps.db
    .prepare("UPDATE pose_requests SET status='succeeded', output_key=? WHERE id=?")
    .bind(output, id)
    .run();
  const image = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs/${id}/result`, { headers: { 'x-test-user': userId } }),
    deps,
  );
  expect(image.status).toBe(200);
  expect(Array.from(new Uint8Array(await image.arrayBuffer()))).toEqual(Array.from(png));
  const listedAfter = (await (
    await handlePoseHttp(new Request(`${origin}/api/pose/jobs`, { headers: { 'x-test-user': userId } }), deps)
  ).json()) as { jobs: Array<{ id: string; resultUrl?: string }> };
  expect(listedAfter.jobs[0]).toMatchObject({ id, resultUrl: `/api/pose/jobs/${id}/result` });
});

it.each([
  [
    'multi_person_prompt_blocked',
    'This request was blocked before generation. Use one person per image, then make a new request. It is a new billed request.',
  ],
  [
    'prompt_blocked',
    'This request was blocked before generation. Adjust the prompt or image, then make a new request. It is a new billed request.',
  ],
  [
    'prompt_review_required',
    'This request needs review before generation. Adjust the prompt or image, or contact support. It was not sent to the image model.',
  ],
  [
    'prompt_screening_unavailable',
    'The safety check was unavailable, so this request was not sent to the image model. A paid request should be refunded automatically; contact support with the task ID if the credit does not return.',
  ],
  [
    'quote_unavailable_or_over_budget',
    'This request stopped before generation because pricing or preparation failed. A paid request should be refunded automatically; contact support with the task ID if the credit does not return.',
  ],
  [
    'quote_expired_or_invalid',
    'This request stopped before generation because pricing or preparation failed. A paid request should be refunded automatically; contact support with the task ID if the credit does not return.',
  ],
  [
    'workflow_pre_submit_failed',
    'This request stopped before generation because pricing or preparation failed. A paid request should be refunded automatically; contact support with the task ID if the credit does not return.',
  ],
  [
    'upstream_content_rejected',
    'The image model rejected this request after submission. This attempt may use a credit or one guest trial request. Change the input before starting a new billed generation.',
  ],
  [
    'upstream_failed',
    'The image model failed after this request was submitted. This attempt may use a credit or one guest trial request. Change the input before starting a new billed generation.',
  ],
  [
    'upstream_cancelled',
    'The image model cancelled this request after submission. This attempt may use a credit or one guest trial request. Check the task first; another generation will be billed separately.',
  ],
  [
    'submit_outcome_unknown',
    'The request was submitted, but its outcome is uncertain. Do not start another generation yet. Check the task later; a new generation will be billed separately.',
  ],
  [
    null,
    'Generation failed after submission or its outcome is uncertain. This attempt may use a credit. Check the task before starting a new billed generation.',
  ],
])('shows a safe message for %s in job details and history', async (errorCode, error) => {
  const origin = 'https://aiposegallery.example';
  const id = crypto.randomUUID();
  const userId = `user_${id}`;
  const createdAt = Date.now();
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    origin,
    cookieSecret: 'z'.repeat(48),
    workflow: {
      async create() {},
      async get(): Promise<never> {
        throw new Error('unexpected workflow lookup');
      },
    },
    authUser: async () => ({ id: userId }),
  };
  await deps.db
    .prepare(`INSERT INTO pose_requests (id, owner_id, user_id, request_key, input_digest, day, status, created_at, error_code)
    VALUES (?, ?, ?, ?, ?, ?, 'failed', ?, ?)`)
    .bind(id, `guest_${id}`, userId, `request_${id}`, 'digest', '2026-12-09', createdAt, errorCode)
    .run();

  const details = await handlePoseHttp(new Request(`${origin}/api/pose/jobs/${id}`), deps);
  expect(await details.json()).toEqual({
    id,
    status: 'failed',
    createdAt,
    error,
    ...(errorCode ? { errorCode } : {}),
  });
  const history = await handlePoseHttp(new Request(`${origin}/api/pose/jobs`), deps);
  expect(await history.json()).toEqual({ jobs: [{ id, status: 'failed', createdAt, error }] });
});

it('omits errorCode when an unexpected non-enum value is stored in error_code', async () => {
  const origin = 'https://aiposegallery.example';
  const id = crypto.randomUUID();
  const userId = `user_${id}`;
  const createdAt = Date.now();
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    origin,
    cookieSecret: 'z'.repeat(48),
    workflow: {
      async create() {},
      async get(): Promise<never> {
        throw new Error('unexpected workflow lookup');
      },
    },
    authUser: async () => ({ id: userId }),
  };
  await deps.db
    .prepare(`INSERT INTO pose_requests (id, owner_id, user_id, request_key, input_digest, day, status, created_at, error_code)
    VALUES (?, ?, ?, ?, ?, ?, 'failed', ?, ?)`)
    .bind(
      id,
      `guest_${id}`,
      userId,
      `request_${id}`,
      'digest',
      '2026-12-09',
      createdAt,
      'raw stack trace: secret prompt',
    )
    .run();
  const details = await handlePoseHttp(new Request(`${origin}/api/pose/jobs/${id}`), deps);
  const body = (await details.json()) as Record<string, unknown>;
  expect(body).toEqual({
    id,
    status: 'failed',
    createdAt,
    error:
      'Generation failed after submission or its outcome is uncertain. This attempt may use a credit. Check the task before starting a new billed generation.',
  });
  expect(body).not.toHaveProperty('errorCode');
});

it('reports the server-computed trial quota on session and quota routes without leaking data', async () => {
  const origin = 'https://aiposegallery.example',
    cookieSecret = 'q'.repeat(48),
    ipHashSecret = 'i'.repeat(48);
  const workflow = {
    async create() {},
    async get() {
      return {
        async status() {
          return { status: 'queued' };
        },
      };
    },
  };
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    workflow,
    origin,
    cookieSecret,
    ipHashSecret,
  };
  const first = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, {
      method: 'POST',
      headers: { origin, 'cf-connecting-ip': '203.0.200.21' },
    }),
    deps,
  );
  expect(first.status).toBe(200);
  expect(first.headers.get('cache-control')).toContain('no-store');
  const body = (await first.json()) as {
    ready: boolean;
    remaining: number;
    dailyOwnerLimit: number;
    dailySiteLimit: number;
  };
  // A brand-new visitor sees a count within the owner allowance, already capped by the shared budgets.
  expect(body).toMatchObject({ ready: true, dailyOwnerLimit: 3, dailySiteLimit: 30 });
  expect(body.remaining).toBeGreaterThan(0);
  expect(body.remaining).toBeLessThanOrEqual(3);
  expect(first.headers.get('set-cookie')).toContain('HttpOnly');
  const cookie = first.headers.get('set-cookie')!.split(';')[0]!;

  // The quota route mirrors the session body for the same session.
  const quota = await handlePoseHttp(
    new Request(`${origin}/api/pose/quota`, { headers: { cookie, 'cf-connecting-ip': '203.0.200.21' } }),
    deps,
  );
  expect(await quota.json()).toMatchObject({ remaining: body.remaining });
  expect(quota.headers.get('cache-control')).toContain('no-store');

  // Each fresh visitor consumes an IP slot; four are allowed, the fifth is denied by the IP cap.
  let before = body.remaining;
  for (let i = 0; i < 5; i++) {
    const visitor = await handlePoseHttp(
      new Request(`${origin}/api/pose/session`, {
        method: 'POST',
        headers: { origin, 'cf-connecting-ip': '203.0.200.21' },
      }),
      deps,
    );
    const visitorCookie = visitor.headers.get('set-cookie')!.split(';')[0]!;
    const key = `request_${crypto.randomUUID()}`;
    const form = new FormData();
    form.set('consent', 'yes');
    form.set('prompt', 'stand');
    const created = await handlePoseHttp(
      new Request(`${origin}/api/pose/jobs`, {
        method: 'POST',
        headers: {
          origin,
          cookie: visitorCookie,
          'idempotency-key': key,
          'cf-connecting-ip': '203.0.200.21',
        },
        body: form,
      }),
      deps,
    );
    if (i < 4) {
      expect(created.status, `request ${i}`).toBe(202);
      const accepted = (await created.json()) as { remaining: number };
      expect(accepted.remaining).toBeLessThanOrEqual(before);
      before = accepted.remaining;
    } else {
      expect(created.status, `request ${i}`).toBe(429);
      const denied = (await created.json()) as { reason: string; remaining: number };
      expect(denied).toMatchObject({ status: 'trial_limit_reached', reason: 'ip_limit', remaining: 0 });
    }
  }
  // A fresh session on the exhausted IP sees the honest reduced count.
  const fresh = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, {
      method: 'POST',
      headers: { origin, 'cf-connecting-ip': '203.0.200.21' },
    }),
    deps,
  );
  expect(await fresh.json()).toMatchObject({ remaining: 0 });

  // A different IP keeps a fresh allowance.
  const other = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, {
      method: 'POST',
      headers: { origin, 'cf-connecting-ip': '203.0.201.21' },
    }),
    deps,
  );
  const otherBody = (await other.json()) as { remaining: number };
  expect(otherBody.remaining).toBeGreaterThan(0);

  // Quota returns 200 with IP-capped remaining for first-time visitors (no 401 noise), and 503 without IP secret.
  const anonQuota = await handlePoseHttp(
    new Request(`${origin}/api/pose/quota`, { headers: { 'cf-connecting-ip': '203.0.200.21' } }),
    deps,
  );
  expect(anonQuota.status).toBe(200);
  expect(await anonQuota.json()).toMatchObject({ hasSession: false, remaining: 0 });
  expect(
    (
      await handlePoseHttp(
        new Request(`${origin}/api/pose/quota`, { headers: { cookie, 'cf-connecting-ip': '203.0.200.21' } }),
        { ...deps, ipHashSecret: undefined },
      )
    ).status,
  ).toBe(503);
});

it('does not let paid requests or pre-submit failures reduce guest session or quota remaining', async () => {
  const origin = 'https://aiposegallery.example',
    cookieSecret = 'p'.repeat(48),
    ipHashSecret = 'i'.repeat(48);
  const workflow = {
    async create() {},
    async get() {
      return {
        async status() {
          return { status: 'queued' };
        },
      };
    },
  };
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    workflow,
    origin,
    cookieSecret,
    ipHashSecret,
    authUser: async (request: Request) => {
      const id = request.headers.get('x-test-user');
      return id ? { id } : null;
    },
    ledger: { spend: async () => 'ok' as const, refund: async () => {} },
  };
  const ip = '203.0.205.55';
  const session = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, {
      method: 'POST',
      headers: { origin, 'cf-connecting-ip': ip },
    }),
    deps,
  );
  const initialBody = (await session.json()) as { remaining: number };
  const cookie = session.headers.get('set-cookie')!.split(';')[0]!;

  // Run 5 paid requests on the same IP and session cookie.
  for (let i = 0; i < 5; i++) {
    const form = new FormData();
    form.set('consent', 'yes');
    form.set('prompt', 'standing');
    const paid = await handlePoseHttp(
      new Request(`${origin}/api/pose/jobs`, {
        method: 'POST',
        headers: {
          origin,
          cookie,
          'idempotency-key': `paid_${crypto.randomUUID()}`,
          'cf-connecting-ip': ip,
          'x-test-user': 'paid_user_1',
        },
        body: form,
      }),
      deps,
    );
    expect(paid.status).toBe(202);
  }

  // Fresh anonymous session on the same IP still sees the exact same remaining trial allowance.
  const fresh = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, {
      method: 'POST',
      headers: { origin, 'cf-connecting-ip': ip },
    }),
    deps,
  );
  expect(await fresh.json()).toMatchObject({ remaining: initialBody.remaining });
  const quota = await handlePoseHttp(
    new Request(`${origin}/api/pose/quota`, { headers: { cookie, 'cf-connecting-ip': ip } }),
    deps,
  );
  expect(await quota.json()).toMatchObject({ remaining: initialBody.remaining });
});

it('serves the verified result as an attachment only with the download parameter', async () => {
  const origin = 'https://aiposegallery.example',
    cookieSecret = 'd'.repeat(48),
    ipHashSecret = 'i'.repeat(48);
  const workflow = {
    async create() {},
    async get() {
      return {
        async status() {
          return { status: 'queued' };
        },
      };
    },
  };
  const deps = {
    db: env.DB,
    bucket: env.TEST_MEDIA as R2Bucket,
    workflow,
    origin,
    cookieSecret,
    ipHashSecret,
  };
  const session = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, {
      method: 'POST',
      headers: { origin, 'cf-connecting-ip': '203.0.202.31' },
    }),
    deps,
  );
  const cookie = session.headers.get('set-cookie')!.split(';')[0]!;
  const key = `request_${crypto.randomUUID()}`;
  const form = new FormData();
  form.set('consent', 'yes');
  form.set('prompt', 'stand');
  const created = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs`, {
      method: 'POST',
      headers: { origin, cookie, 'idempotency-key': key, 'cf-connecting-ip': '203.0.202.31' },
      body: form,
    }),
    deps,
  );
  expect(created.status).toBe(202);
  const { id } = (await created.json()) as { id: string };
  const owner = await poseSessionOwner(new Request(origin, { headers: { cookie } }), cookieSecret);
  const png = Uint8Array.from(
    atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
    (c) => c.charCodeAt(0),
  );
  const output = await putPrivateImage(deps.bucket, owner!, 'result', png, 'image/png');
  await deps.db
    .prepare("UPDATE pose_requests SET status='succeeded', output_key=? WHERE id=?")
    .bind(output, id)
    .run();

  const inline = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs/${id}/result`, { headers: { cookie } }),
    deps,
  );
  expect(inline.headers.get('content-disposition')).toBe('inline');
  const attachment = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs/${id}/result?download=1`, { headers: { cookie } }),
    deps,
  );
  expect(attachment.headers.get('content-disposition')).toBe('attachment; filename="pose-result.png"');
  expect(attachment.headers.get('cache-control')).toBe('private, no-store');
  expect(attachment.headers.get('x-content-type-options')).toBe('nosniff');
  expect(Array.from(new Uint8Array(await attachment.arrayBuffer()))).toEqual(Array.from(png));
  // Result keys are extensionless pose-media/<uuid> values: the download filename must
  // follow the stored object's verified content type, not the key.
  const second = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs`, {
      method: 'POST',
      headers: {
        origin,
        cookie,
        'idempotency-key': `request_${crypto.randomUUID()}`,
        'cf-connecting-ip': '203.0.202.31',
      },
      body: form,
    }),
    deps,
  );
  expect(second.status).toBe(202);
  const { id: webpId } = (await second.json()) as { id: string };
  const webp = Uint8Array.from(atob('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='), (c) =>
    c.charCodeAt(0),
  );
  const webpOutput = await putPrivateImage(deps.bucket, owner!, 'result', webp, 'image/webp');
  expect(webpOutput).toMatch(/^pose-media\/[0-9a-f-]{36}$/);
  await deps.db
    .prepare("UPDATE pose_requests SET status='succeeded', output_key=? WHERE id=?")
    .bind(webpOutput, webpId)
    .run();
  const webpInline = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs/${webpId}/result`, { headers: { cookie } }),
    deps,
  );
  expect(webpInline.headers.get('content-disposition')).toBe('inline');
  expect(webpInline.headers.get('content-type')).toBe('image/webp');
  const webpAttachment = await handlePoseHttp(
    new Request(`${origin}/api/pose/jobs/${webpId}/result?download=1`, { headers: { cookie } }),
    deps,
  );
  expect(webpAttachment.headers.get('content-disposition')).toBe('attachment; filename="pose-result.webp"');
  expect(webpAttachment.headers.get('cache-control')).toBe('private, no-store');
  expect(Array.from(new Uint8Array(await webpAttachment.arrayBuffer()))).toEqual(Array.from(webp));
  // Another session's cookie cannot download it either way.
  const other = await handlePoseHttp(
    new Request(`${origin}/api/pose/session`, {
      method: 'POST',
      headers: { origin, 'cf-connecting-ip': '203.0.203.31' },
    }),
    deps,
  );
  const otherCookie = other.headers.get('set-cookie')!.split(';')[0]!;
  expect(
    (
      await handlePoseHttp(
        new Request(`${origin}/api/pose/jobs/${id}/result?download=1`, { headers: { cookie: otherCookie } }),
        deps,
      )
    ).status,
  ).toBe(404);
});
