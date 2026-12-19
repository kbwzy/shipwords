import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createPoseJob } from '../src/site/pose-jobs.server.ts';
import { startPoseSession } from '../src/site/pose-session.server.ts';

const ORIGIN = 'https://aiposegallery.com';
const COOKIE_SECRET = 'c'.repeat(40);
const IP_SECRET = 'i'.repeat(40);

async function memoryDb() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of [
    '../migrations/20261027054645_init.sql',
    '../migrations/20261029134216_spooky_raza.sql',
    '../migrations/20261029135654_milky_ironclad.sql',
    '../migrations/20261029162210_superb_wilson_fisk.sql',
    '../migrations/20261103100000_pose_user_id.sql',
  ]) {
    const migration = await readFile(new URL(file, import.meta.url), 'utf8');
    sqlite.exec(migration.replaceAll('--> statement-breakpoint', ''));
  }
  return {
    sqlite,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              return sqlite.prepare(sql).get(...values) ?? null;
            },
            async run() {
              return { meta: { changes: sqlite.prepare(sql).run(...values).changes } };
            },
          };
        },
      };
    },
  };
}

function memoryBucket() {
  const objects = new Map();
  return {
    objects,
    failPuts: false,
    async put(key, value) {
      if (this.failPuts) throw new Error('R2 unavailable');
      objects.set(key, value);
    },
    async delete(key) {
      for (const name of Array.isArray(key) ? key : [key]) objects.delete(name);
    },
    async head(key) {
      return objects.has(key) ? { key } : null;
    },
  };
}

async function sessionCookie() {
  const response = await startPoseSession(
    new Request(`${ORIGIN}/api/pose/session`, { method: 'POST', headers: { origin: ORIGIN } }),
    ORIGIN,
    COOKIE_SECRET,
  );
  return response.headers.get('set-cookie').split(';')[0];
}

async function poseRequest(key, cookie) {
  const data = new FormData();
  data.append('consent', 'yes');
  data.append('prompt', 'hello');
  const encoded = new Request(`${ORIGIN}/`, { method: 'POST', body: data });
  return new Request(`${ORIGIN}/api/pose/jobs`, {
    method: 'POST',
    headers: {
      origin: ORIGIN,
      'content-type': encoded.headers.get('content-type'),
      'idempotency-key': key,
      cookie,
      'cf-connecting-ip': '203.0.113.5',
    },
    body: await encoded.arrayBuffer(),
  });
}

async function setup({ paid = true } = {}) {
  const db = await memoryDb();
  const bucket = memoryBucket();
  const workflow = { created: [], failCreate: false, failGet: false, onCreate: null };
  workflow.create = async (options) => {
    if (workflow.onCreate) await workflow.onCreate(options);
    if (workflow.failCreate) throw new Error('dispatch lost');
    workflow.created.push(options.id);
  };
  workflow.get = async (id) => {
    if (workflow.failGet) throw new Error('workflow lookup failed');
    return { status: async () => ({ status: workflow.created.includes(id) ? 'queued' : 'unknown' }) };
  };
  const ledger = { spends: [], refunds: [], outcome: 'ok' };
  const deps = {
    db,
    bucket,
    workflow,
    origin: ORIGIN,
    cookieSecret: COOKIE_SECRET,
    ipHashSecret: IP_SECRET,
    authUser: async () => (paid ? { id: 'user_1234' } : null),
    ledger: {
      async spend(...args) {
        ledger.spends.push(args);
        return ledger.outcome;
      },
      async refund(...args) {
        ledger.refunds.push(args);
      },
    },
  };
  return { db, bucket, workflow, ledger, deps, cookie: await sessionCookie() };
}

test('insufficient credits falls back to the guest trial when quota remains', async () => {
  const { db, bucket, workflow, ledger, deps, cookie } = await setup();
  ledger.outcome = 'insufficient';
  const response = await createPoseJob(await poseRequest('request-00000001', cookie), deps);
  assert.equal(response.status, 202);
  const body = await response.json();
  assert.deepEqual(body, { id: body.id, status: 'accepted', billing: 'trial', remaining: 2 });
  // The discarded paid admission must not leave rows behind; the trial row keeps user_id NULL.
  const rows = db.sqlite.prepare('SELECT COUNT(*) AS count FROM pose_requests').get();
  assert.equal(rows.count, 1);
  const row = db.sqlite.prepare('SELECT user_id FROM pose_requests').get();
  assert.equal(row.user_id, null);
  assert.equal(workflow.created.length, 1);
  assert.equal(ledger.spends.length, 1);
  assert.equal(ledger.refunds.length, 0);
  assert.equal(bucket.objects.size, 1);
  db.sqlite.close();
});

test('trial fallback input failure discards the fresh trial so a retry keeps its full quota', async () => {
  const { db, bucket, workflow, ledger, deps, cookie } = await setup();
  ledger.outcome = 'insufficient';
  // Fail only the second store: the paid attempt must store, reach the ledger, fall
  // back to the trial after an insufficient outcome, and then hit the R2 failure.
  const store = bucket.put.bind(bucket);
  let puts = 0;
  bucket.put = async (...args) => {
    puts += 1;
    if (puts === 2) throw new Error('R2 unavailable');
    return store(...args);
  };
  // Paid store fails (discarded), the trial fallback admits, and its store also fails:
  // the fresh trial admission must be discarded too, leaving no rows or objects behind.
  const response = await createPoseJob(await poseRequest('request-00000008', cookie), deps);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).status, 'input_storage_failed');
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS count FROM pose_requests').get().count, 0);
  assert.equal(bucket.objects.size, 0);
  assert.equal(workflow.created.length, 0);
  assert.equal(ledger.spends.length, 1);
  assert.equal(ledger.refunds.length, 0);
  // With storage healed, the same key retries into a trial with the full allowance.
  bucket.put = store;
  const retry = await createPoseJob(await poseRequest('request-00000008', cookie), deps);
  assert.equal(retry.status, 202);
  assert.equal((await retry.json()).remaining, 2);
  db.sqlite.close();
});

test('insufficient credits returns 402 once the guest trial quota is exhausted', async () => {
  const { db, bucket, workflow, ledger, deps, cookie } = await setup();
  ledger.outcome = 'insufficient';
  for (let i = 0; i < 3; i++) {
    const used = await createPoseJob(await poseRequest(`request-00001${i}`, cookie), deps);
    assert.equal(used.status, 202);
  }
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS count FROM pose_requests').get().count, 3);
  const response = await createPoseJob(await poseRequest('request-00000200', cookie), deps);
  assert.equal(response.status, 402);
  assert.deepEqual(await response.json(), {
    error: 'Not enough credits. Buy a pack from Pricing to continue.',
    status: 'credits_required',
  });
  assert.equal(workflow.created.length, 3);
  db.sqlite.close();
});

test('insufficient outcome never deletes an admission a concurrent request already charged', async () => {
  const { db, bucket, workflow, ledger, deps, cookie } = await setup();
  ledger.outcome = 'insufficient';
  const originalSpend = deps.ledger.spend;
  deps.ledger.spend = async (userId, requestKey, taskId) => {
    db.sqlite
      .prepare(
        "INSERT INTO credit_ledger (id, user_id, kind, delta, idem_key, ref) VALUES (?, ?, 'spend', -1, ?, 'pose-image')",
      )
      .run(`cl_${taskId}`, userId, `spend:pose:task:${taskId}`);
    return originalSpend(userId, requestKey, taskId);
  };
  const response = await createPoseJob(await poseRequest('request-00000006', cookie), deps);
  assert.equal(response.status, 402);
  const row = db.sqlite.prepare('SELECT status FROM pose_requests').get();
  assert.equal(row?.status, 'accepted');
  assert.equal(bucket.objects.size, 1);
  assert.equal(workflow.created.length, 0);
  db.sqlite.close();
});

test('input storage failure discards the fresh admission so the same key can retry', async () => {
  const { db, bucket, workflow, ledger, deps, cookie } = await setup();
  bucket.failPuts = true;
  const request = await poseRequest('request-00000002', cookie);
  const response = await createPoseJob(request, deps);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).status, 'input_storage_failed');
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS count FROM pose_requests').get().count, 0);
  assert.equal(ledger.spends.length, 0);
  assert.equal(ledger.refunds.length, 0);
  assert.equal(workflow.created.length, 0);
  assert.equal(bucket.objects.size, 0);
  bucket.failPuts = false;
  const retry = await createPoseJob(await poseRequest('request-00000002', cookie), deps);
  assert.equal(retry.status, 202);
  assert.equal((await retry.json()).status, 'accepted');
  assert.equal(ledger.spends.length, 1);
  assert.equal(workflow.created.length, 1);
  db.sqlite.close();
});

test('unconfirmed workflow dispatch fails the row, refunds the charge and clears the input', async () => {
  const { db, bucket, workflow, ledger, deps, cookie } = await setup();
  workflow.failCreate = true;
  workflow.failGet = true;
  const response = await createPoseJob(await poseRequest('request-00000003', cookie), deps);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.status, 'workflow_dispatch_failed');
  const row = db.sqlite.prepare('SELECT id, status, error_code FROM pose_requests').get();
  assert.equal(row.status, 'failed');
  assert.equal(row.error_code, 'workflow_dispatch_failed');
  assert.deepEqual(ledger.refunds, [['request-00000003', row.id]]);
  assert.equal(bucket.objects.size, 0);
  db.sqlite.close();
});

test('a concurrent workflow that already moved past accepted keeps its row, input and charge', async () => {
  const { db, bucket, workflow, ledger, deps, cookie } = await setup();
  workflow.failCreate = true;
  workflow.failGet = true;
  workflow.onCreate = async ({ id }) => {
    db.sqlite.prepare("UPDATE pose_requests SET status = 'preparing' WHERE id = ?").run(id);
  };
  const response = await createPoseJob(await poseRequest('request-00000004', cookie), deps);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.status, undefined);
  const row = db.sqlite.prepare('SELECT status, error_code FROM pose_requests').get();
  assert.deepEqual({ ...row }, { status: 'preparing', error_code: null });
  assert.equal(ledger.refunds.length, 0);
  assert.equal(bucket.objects.size, 1);
  db.sqlite.close();
});

test('guest path still dispatches without touching the ledger and reports remaining quota', async () => {
  const { db, workflow, ledger, deps, cookie } = await setup({ paid: false });
  const response = await createPoseJob(await poseRequest('request-00000005', cookie), deps);
  assert.equal(response.status, 202);
  const body = await response.json();
  assert.deepEqual(body, { id: workflow.created[0], status: 'accepted', billing: 'trial', remaining: 2 });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(ledger.spends.length, 0);
  assert.equal(db.sqlite.prepare('SELECT status, user_id FROM pose_requests').get().status, 'accepted');
  db.sqlite.close();
});

test('the daily trial limit reports which server-side limit closed the session', async () => {
  const { db, workflow, deps, cookie } = await setup({ paid: false });
  for (let i = 0; i < 3; i++) {
    const accepted = await createPoseJob(await poseRequest(`request-00003${i}`, cookie), deps);
    assert.equal(accepted.status, 202);
  }
  const response = await createPoseJob(await poseRequest('request-0000300', cookie), deps);
  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), {
    error: 'The daily trial limit has been reached.',
    status: 'trial_limit_reached',
    reason: 'owner_limit',
    remaining: 0,
  });
  assert.equal(workflow.created.length, 3);
  db.sqlite.close();
});
