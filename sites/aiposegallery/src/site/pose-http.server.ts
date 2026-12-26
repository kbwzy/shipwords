import {
  poseIpPrefixHash,
  poseTrialQuota,
  poseTrialRemaining,
  TRIAL_BUDGET_ROW_FILTER,
} from './pose-admission.server.ts';
import { createPoseJob, recoverPoseJob } from './pose-jobs.server.ts';
import { POSE_TRIAL_LIMITS } from './pose-limits.server.ts';
import { poseSessionOwner, startPoseSession } from './pose-session.server.ts';
import { getPrivateImage } from './private-media.server.ts';

type Workflow = {
  create(options: { id: string; params: { jobId: string } }): Promise<unknown>;
  get(id: string): Promise<{ status(): Promise<{ status: string }> }>;
};
export type PoseHttpEnv = {
  db: D1Database;
  bucket: R2Bucket;
  workflow: Workflow;
  origin: string;
  cookieSecret: string;
  ipHashSecret?: string;
  authUser?: (request: Request) => Promise<{ id: string } | null>;
  ledger?: {
    spend(userId: string, requestKey: string, taskId: string): Promise<'ok' | 'insufficient' | 'unavailable'>;
    refund(requestKey: string, taskId: string): Promise<void>;
  };
};
type Job = {
  id: string;
  owner_id: string;
  status: string;
  output_key: string | null;
  error_code: string | null;
  created_at: number;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });

async function visibleStatus(env: PoseHttpEnv, job: Pick<Job, 'id' | 'status'>): Promise<string> {
  if (job.status === 'unknown') return 'needs_attention';
  if (!['accepted', 'preparing', 'quoted', 'submitting', 'submitted', 'result_pending'].includes(job.status))
    return job.status;
  try {
    if (job.status === 'accepted' && !(await env.bucket.head(`pose-tasks/${job.id}/manifest.json`)))
      return 'needs_attention';
    const workflow = await env.workflow.get(job.id),
      state = await workflow.status();
    if (['errored', 'terminated', 'unknown'].includes(state.status)) return 'needs_attention';
    if (state.status === 'complete') return 'needs_attention';
  } catch {
    return 'needs_attention';
  }
  return job.status;
}

const KNOWN_POSE_ERROR_CODES = new Set([
  'multi_person_prompt_blocked',
  'prompt_blocked',
  'prompt_review_required',
  'prompt_screening_unavailable',
  'quote_unavailable_or_over_budget',
  'quote_expired_or_invalid',
  'workflow_pre_submit_failed',
  'insufficient_credits',
  'workflow_dispatch_failed',
  'abandoned_before_dispatch',
  'upstream_content_rejected',
  'upstream_failed',
  'upstream_cancelled',
  'submit_outcome_unknown',
]);

function safePoseErrorCode(errorCode: Job['error_code']): string | undefined {
  return errorCode && KNOWN_POSE_ERROR_CODES.has(errorCode) ? errorCode : undefined;
}

function poseFailureMessage(errorCode: Job['error_code']): string {
  switch (errorCode) {
    case 'multi_person_prompt_blocked':
      return 'This request was blocked before generation. Use one person per image, then make a new request. It is a new billed request.';
    case 'prompt_blocked':
      return 'This request was blocked before generation. Adjust the prompt or image, then make a new request. It is a new billed request.';
    case 'prompt_review_required':
      return 'This request needs review before generation. Adjust the prompt or image, or contact support. It was not sent to the image model.';
    case 'prompt_screening_unavailable':
      return 'The safety check was unavailable, so this request was not sent to the image model. A paid request should be refunded automatically; contact support with the task ID if the credit does not return.';
    case 'quote_unavailable_or_over_budget':
    case 'quote_expired_or_invalid':
    case 'workflow_pre_submit_failed':
      return 'This request stopped before generation because pricing or preparation failed. A paid request should be refunded automatically; contact support with the task ID if the credit does not return.';
    case 'insufficient_credits':
      return 'Not enough credits for this request. No credit was charged. Buy a pack from Pricing to continue.';
    case 'workflow_dispatch_failed':
      return 'This request could not be dispatched and was not sent to the image model. A paid request is refunded automatically; contact support with the task ID if the credit does not return.';
    case 'abandoned_before_dispatch':
      return 'This request stopped before generation and was not sent to the image model. No credit was charged. Please try again.';
    case 'upstream_content_rejected':
      return 'The image model rejected this request after submission. This attempt may use a credit or one guest trial request. Change the input before starting a new billed generation.';
    case 'upstream_failed':
      return 'The image model failed after this request was submitted. This attempt may use a credit or one guest trial request. Change the input before starting a new billed generation.';
    case 'upstream_cancelled':
      return 'The image model cancelled this request after submission. This attempt may use a credit or one guest trial request. Check the task first; another generation will be billed separately.';
    case 'submit_outcome_unknown':
      return 'The request was submitted, but its outcome is uncertain. Do not start another generation yet. Check the task later; a new generation will be billed separately.';
    default:
      return 'Generation failed after submission or its outcome is uncertain. This attempt may use a credit. Check the task before starting a new billed generation.';
  }
}

/** Only call for enabled pose routes, after binding and canonical origin checks. */
export async function handlePoseHttp(request: Request, env: PoseHttpEnv): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  if (pathname === '/api/pose/session' && request.method === 'POST') return poseSessionResponse(request, env);
  if (pathname === '/api/pose/quota' && request.method === 'GET') return poseQuotaResponse(request, env);
  if (pathname === '/api/pose/jobs' && request.method === 'GET') return listPoseJobs(request, env);
  if (pathname === '/api/pose/jobs' && request.method === 'POST') return createPoseJob(request, env);
  if (pathname === '/api/pose/recover' && request.method === 'GET') {
    const response = await recoverPoseJob(request, env);
    if (!response.ok) return response;
    const job = (await response.json()) as { id: string; status: string };
    return json({ ...job, status: await visibleStatus(env, job) });
  }
  const match = /^\/api\/pose\/jobs\/([^/]+)(\/result)?$/.exec(pathname);
  if (!match || request.method !== 'GET' || !UUID.test(match[1]!)) return json({ error: 'Not found' }, 404);
  const ownerId = await poseSessionOwner(request, env.cookieSecret);
  const auth = env.authUser ? await env.authUser(request) : null;
  let job = ownerId
    ? await env.db
        .prepare(
          'SELECT id, owner_id, status, output_key, error_code, created_at FROM pose_requests WHERE id = ? AND owner_id = ? AND user_id IS NULL',
        )
        .bind(match[1], ownerId)
        .first<Job>()
    : null;
  if (!job && auth) {
    job = await env.db
      .prepare(
        'SELECT id, owner_id, status, output_key, error_code, created_at FROM pose_requests WHERE id = ? AND user_id = ?',
      )
      .bind(match[1], auth.id)
      .first<Job>();
  }
  if (!job) return json({ error: 'Not found' }, 404);
  if (match[2]) {
    if (job.status !== 'succeeded' || !job.output_key) return json({ error: 'Not found' }, 404);
    // A result URL with ?download=1 serves an attachment so mobile browsers save the
    // file instead of opening or blocking an inline image; ownership checks are unchanged.
    const download = new URL(request.url).searchParams.get('download') === '1';
    // The filename extension is derived inside getPrivateImage from the stored object's
    // verified content type; result keys are extensionless pose-media/<uuid> values.
    return getPrivateImage(env.bucket, job.owner_id, job.output_key, download);
  }
  const status = await visibleStatus(env, job);
  const errorCode = job.status === 'failed' ? safePoseErrorCode(job.error_code) : undefined;
  return json({
    id: job.id,
    status,
    createdAt: job.created_at,
    ...(job.status === 'succeeded' && job.output_key ? { resultUrl: `/api/pose/jobs/${job.id}/result` } : {}),
    ...(job.status === 'failed'
      ? { error: poseFailureMessage(job.error_code), ...(errorCode ? { errorCode } : {}) }
      : {}),
  });
}

/** Recent pose results for the signed-in user; anonymous callers see nothing. */
async function listPoseJobs(request: Request, env: PoseHttpEnv): Promise<Response> {
  const auth = env.authUser ? await env.authUser(request) : null;
  if (!auth) return json({ error: 'Not found' }, 404);
  const rows = await env.db
    .prepare(
      'SELECT id, owner_id, status, output_key, error_code, created_at FROM pose_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 30',
    )
    .bind(auth.id)
    .all<Job>();
  const jobs: Array<{ id: string; status: string; createdAt: number; resultUrl?: string; error?: string }> =
    [];
  for (const row of rows.results ?? []) {
    const status = await visibleStatus(env, row);
    jobs.push({
      id: row.id,
      status,
      createdAt: row.created_at,
      ...(status === 'succeeded' && row.output_key ? { resultUrl: `/api/pose/jobs/${row.id}/result` } : {}),
      ...(status === 'failed' ? { error: poseFailureMessage(row.error_code) } : {}),
    });
  }
  return json({ jobs });
}

/**
 * Server-computed trial allowance for this cookie owner and IP, never guessed in the
 * browser. A visitor whose session cookie is not set yet has used none of the owner
 * allowance, so the owner count defaults to the full limit while the site and IP caps
 * still apply. The response reveals only this visitor's own remaining count and the
 * fixed public limits — no other visitor's data, no raw address, no stored IP.
 */
/** null: no verifiable IP hash, so no allowance can be computed and the caller must fail closed. */
async function poseQuota(request: Request, env: PoseHttpEnv): Promise<{ remaining: number } | null> {
  const nowMs = Date.now();
  const ownerId = await poseSessionOwner(request, env.cookieSecret);
  const ipHash = await poseIpPrefixHash(request.headers.get('cf-connecting-ip'), env.ipHashSecret, nowMs);
  if (!ipHash) return null;
  if (!ownerId) return { remaining: await poseIpCappedRemaining(env, ipHash, nowMs) };
  const quota = await poseTrialQuota(env.db, { ownerId, ipHash, nowMs });
  return { remaining: poseTrialRemaining(quota) };
}

/** A visitor without a session cookie yet: the full owner allowance, capped by the shared site and IP trial budgets. */
async function poseIpCappedRemaining(env: PoseHttpEnv, ipHash: string, nowMs: number): Promise<number> {
  const day = new Date(nowMs).toISOString().slice(0, 10);
  const [ip, site] = await Promise.all([
    env.db
      .prepare(
        `SELECT count(*) AS count FROM pose_requests WHERE ip_hash = ? AND day = ? AND ${TRIAL_BUDGET_ROW_FILTER}`,
      )
      .bind(ipHash, day)
      .first<{ count: number }>(),
    env.db
      .prepare(`SELECT count(*) AS count FROM pose_requests WHERE day = ? AND ${TRIAL_BUDGET_ROW_FILTER}`)
      .bind(day)
      .first<{ count: number }>(),
  ]);
  return Math.max(
    0,
    Math.min(
      POSE_TRIAL_LIMITS.dailyOwnerLimit,
      POSE_TRIAL_LIMITS.dailySiteLimit - (site?.count ?? 0),
      POSE_TRIAL_LIMITS.dailyIpLimit - (ip?.count ?? 0),
    ),
  );
}

/** GET /api/pose/quota: remaining trial allowance without throwing 401 for first-time visitors. */
async function poseQuotaResponse(request: Request, env: PoseHttpEnv): Promise<Response> {
  const hasSession = Boolean(await poseSessionOwner(request, env.cookieSecret));
  const quota = await poseQuota(request, env);
  if (!quota) return json({ error: 'Generation is temporarily unavailable.' }, 503);
  return json({
    hasSession,
    remaining: quota.remaining,
    dailyOwnerLimit: POSE_TRIAL_LIMITS.dailyOwnerLimit,
    dailySiteLimit: POSE_TRIAL_LIMITS.dailySiteLimit,
  });
}

/** POST /api/pose/session now also returns the same remaining count with the fresh cookie. */
async function poseSessionResponse(request: Request, env: PoseHttpEnv): Promise<Response> {
  const response = await startPoseSession(request, env.origin, env.cookieSecret);
  if (!response.ok) return response;
  const quota = await poseQuota(request, env);
  if (!quota) return response;
  const body = (await response.json()) as { ready: boolean };
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const cookie of response.headers.getSetCookie()) headers.append('Set-Cookie', cookie);
  return new Response(
    JSON.stringify({
      ...body,
      remaining: quota.remaining,
      dailyOwnerLimit: POSE_TRIAL_LIMITS.dailyOwnerLimit,
      dailySiteLimit: POSE_TRIAL_LIMITS.dailySiteLimit,
    }),
    { headers },
  );
}
