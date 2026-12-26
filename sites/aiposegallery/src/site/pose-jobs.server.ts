import { POSE_ERROR_CODES } from '../lib/pose-error-codes.ts';
import {
  admitPaidPoseRequest,
  admitTrialPoseRequest,
  poseIpPrefixHash,
  poseTrialQuota,
  poseTrialRemaining,
} from './pose-admission.server.ts';
import { transitionPoseRequest } from './pose-lifecycle.server.ts';
import { PoseRequestError, parsePoseRequest } from './pose-request.server.ts';
import { poseSessionOwner } from './pose-session.server.ts';
import { discardPoseTaskInput, poseInputDigest, storePoseTaskInput } from './pose-task-input.server.ts';
import { validImageDimensions } from './private-media.server.ts';

type JobRow = { id: string; status: string };
type PoseWorkflow = {
  create(options: { id: string; params: { jobId: string } }): Promise<unknown>;
  get(id: string): Promise<{ status(): Promise<{ status: string }> }>;
};
type Dependencies = {
  db: D1Database;
  bucket: R2Bucket;
  workflow: PoseWorkflow;
  origin: string;
  cookieSecret: string;
  ipHashSecret?: string;
  /** Signed-in user for billing; absent until auth is configured. */
  authUser?: (request: Request) => Promise<{ id: string } | null>;
  ledger?: {
    spend(userId: string, requestKey: string, taskId: string): Promise<'ok' | 'insufficient' | 'unavailable'>;
    refund(requestKey: string, taskId: string): Promise<void>;
  };
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
const validKey = (value: string | null): value is string => !!value && /^[A-Za-z0-9_-]{8,128}$/.test(value);
/** Remove an uncharged, undispatched admission; never touch a row a concurrent request already charged. */
const discardUnchargedAdmission = (db: D1Database, id: string) =>
  db
    .prepare(
      "DELETE FROM pose_requests WHERE id = ? AND status = 'accepted' AND upstream_job_id IS NULL AND NOT EXISTS (SELECT 1 FROM credit_ledger WHERE idem_key = 'spend:pose:task:' || ?)",
    )
    .bind(id, id)
    .run();

/** This is a server primitive; the public route must remain closed until the workflow and retention controls are ready. */
export async function createPoseJob(request: Request, deps: Dependencies): Promise<Response> {
  if (request.headers.get('origin') !== deps.origin || request.method !== 'POST')
    return json({ error: 'Forbidden' }, 403);
  const guestOwnerId = await poseSessionOwner(request, deps.cookieSecret);
  if (!guestOwnerId) return json({ error: 'Start a session before generating.' }, 401);
  const requestKey = request.headers.get('idempotency-key');
  if (!validKey(requestKey)) return json({ error: 'Invalid request key.' }, 400);
  try {
    const nowMs = Date.now();
    const ipHash = await poseIpPrefixHash(request.headers.get('cf-connecting-ip'), deps.ipHashSecret, nowMs);
    if (!ipHash) return json({ error: 'Generation is temporarily unavailable.' }, 503);
    const parsed = await parsePoseRequest(request, deps.origin);
    const input: {
      prompt: string;
      photo?: { bytes: Uint8Array<ArrayBuffer>; mediaType: string };
      pose?: { bytes: Uint8Array<ArrayBuffer>; mediaType: string };
    } = { prompt: parsed.prompt };
    for (const role of ['photo', 'pose'] as const) {
      const file = parsed.files[role];
      if (!file) continue;
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!validImageDimensions(bytes, file.type))
        return json({ error: 'Invalid image or image dimensions.' }, 400);
      input[role] = { bytes, mediaType: file.type };
    }
    const inputDigest = await poseInputDigest(input);
    const payer = deps.authUser ? await deps.authUser(request) : null;
    if (payer && !deps.ledger) return json({ error: 'Generation is temporarily unavailable.' }, 503);
    const paid = Boolean(payer && deps.ledger);
    let effectivePaid = paid;
    let admitted = paid
      ? await admitPaidPoseRequest(deps.db, {
          ownerId: guestOwnerId,
          requestKey,
          inputDigest,
          nowMs,
          ipHash,
          userId: payer!.id,
        })
      : await admitTrialPoseRequest(deps.db, {
          ownerId: guestOwnerId,
          requestKey,
          inputDigest,
          nowMs,
          ipHash,
        });
    if (admitted.kind === 'limit') {
      if (paid)
        return json(
          {
            error: 'Daily generation limit reached. Please try again tomorrow.',
            status: 'daily_limit_reached',
          },
          429,
        );
      const quota = await poseTrialQuota(deps.db, { ownerId: guestOwnerId, ipHash, nowMs });
      return json(
        {
          error: 'The daily trial limit has been reached.',
          status: 'trial_limit_reached',
          reason:
            quota.siteRemaining === 0 ? 'site_limit' : quota.ipRemaining === 0 ? 'ip_limit' : 'owner_limit',
          remaining: 0,
        },
        429,
      );
    }
    if (admitted.kind === 'conflict') {
      if (paid) {
        const fallback = await deps.db
          .prepare(
            'SELECT id, input_digest, status FROM pose_requests WHERE owner_id = ? AND request_key = ? AND user_id IS NULL',
          )
          .bind(guestOwnerId, requestKey)
          .first<{ id: string; input_digest: string; status: string }>();
        if (fallback && fallback.input_digest === inputDigest) {
          admitted = { kind: 'existing', id: fallback.id, status: fallback.status };
          effectivePaid = false;
        }
      }
      if (admitted.kind === 'conflict')
        return json({ error: 'This request key was already used for different input or identity.' }, 409);
    }
    if (admitted.status !== 'accepted') return json({ id: admitted.id, status: admitted.status }, 202);
    try {
      await storePoseTaskInput(deps.bucket, admitted.id, guestOwnerId, input);
    } catch {
      // Nothing was charged or dispatched yet. A fresh admission is discarded so the
      // same request key can retry; a replay keeps its existing row in case a
      // concurrent workflow already moved it past accepted.
      const removed = await discardUnchargedAdmission(deps.db, admitted.id);
      if (removed.meta.changes) await discardPoseTaskInput(deps.bucket, admitted.id);
      return json(
        { error: 'Could not save the request input. Please try again.', status: 'input_storage_failed' },
        503,
      );
    }
    /** Send one stored admission to the workflow, then answer with the billing mode and remaining trial allowance. */
    const sendToWorkflow = async (id: string, billing: 'credits' | 'trial'): Promise<Response> => {
      try {
        await deps.workflow.create({ id, params: { jobId: id } });
      } catch {
        // A lost response or duplicate must never cause a second Workflow ID or provider key.
        try {
          const instance = await deps.workflow.get(id);
          const state = await instance.status();
          if (
            !['queued', 'running', 'paused', 'waiting', 'waitingForPause', 'complete'].includes(state.status)
          )
            throw new Error('workflow unavailable');
        } catch {
          // Dispatch was not confirmed. Only fail the row if no concurrent workflow step
          // already moved it past accepted; then refund a paid attempt and clear the input.
          const marked = await transitionPoseRequest(deps.db, {
            id,
            from: 'accepted',
            to: 'failed',
            nowMs: Date.now(),
            errorCode: POSE_ERROR_CODES.WORKFLOW_DISPATCH_FAILED,
          }).catch(() => false);
          if (marked) {
            if (billing === 'credits' && deps.ledger) {
              try {
                await deps.ledger.refund(requestKey, id);
              } catch {
                /* The recovery scheduler retries the refund. */
              }
            }
            await discardPoseTaskInput(deps.bucket, id);
          }
          return json(
            {
              error: 'Could not confirm task dispatch. Check the same request before trying again.',
              ...(marked ? { status: POSE_ERROR_CODES.WORKFLOW_DISPATCH_FAILED } : {}),
              id,
            },
            503,
          );
        }
      }
      if (billing === 'credits') return json({ id, status: 'accepted', billing }, 202);
      const quota = await poseTrialQuota(deps.db, { ownerId: guestOwnerId, ipHash, nowMs });
      return json({ id, status: 'accepted', billing, remaining: poseTrialRemaining(quota) }, 202);
    };
    if (effectivePaid && deps.ledger && payer) {
      const outcome = await deps.ledger.spend(payer.id, requestKey, admitted.id);
      if (outcome !== 'ok') {
        if (outcome === 'insufficient') {
          // spendCredits throws before writing anything on a low balance, so no charge
          // exists for this task. Discard the admission and its stored input instead of
          // leaving a permanent accepted row that later shows as needing attention.
          const removed = await discardUnchargedAdmission(deps.db, admitted.id);
          if (removed.meta.changes) {
            await discardPoseTaskInput(deps.bucket, admitted.id);
            // A signed-in visitor with no credits may continue on the guest trial this
            // cookie owner and IP still have left: signing in never grants extra free
            // generations. The retried request stays a trial row (user_id IS NULL) owned
            // by the session cookie, so there is no double charge and no quota
            // amplification through account cycling, and the same (owner, key) cannot
            // hold a paid and a trial admission at once.
            const quota = await poseTrialQuota(deps.db, { ownerId: guestOwnerId, ipHash, nowMs });
            if (poseTrialRemaining(quota) > 0) {
              const trial = await admitTrialPoseRequest(deps.db, {
                ownerId: guestOwnerId,
                requestKey,
                inputDigest,
                nowMs,
                ipHash,
              });
              if (trial.kind === 'accepted' && trial.status === 'accepted') {
                try {
                  await storePoseTaskInput(deps.bucket, trial.id, guestOwnerId, input);
                } catch {
                  // Mirror the main path: a transient R2 failure must not burn a daily
                  // trial slot, so drop the fresh trial admission and any partial input.
                  const removed = await discardUnchargedAdmission(deps.db, trial.id);
                  if (removed.meta.changes) await discardPoseTaskInput(deps.bucket, trial.id);
                  return json(
                    {
                      error: 'Could not save the request input. Please try again.',
                      status: 'input_storage_failed',
                    },
                    503,
                  );
                }
                return sendToWorkflow(trial.id, 'trial');
              }
              if (trial.kind === 'existing') return json({ id: trial.id, status: trial.status }, 202);
            }
          }
          return json(
            { error: 'Not enough credits. Buy a pack from Pricing to continue.', status: 'credits_required' },
            402,
          );
        }
        // A ledger error can be a lost response after a committed charge. Keep the
        // admission and task ID so a retry cannot create a second charge.
        return json({ error: 'Generation is temporarily unavailable. Please try again later.' }, 503);
      }
      return sendToWorkflow(admitted.id, 'credits');
    }
    return sendToWorkflow(admitted.id, 'trial');
  } catch (error) {
    if (error instanceof PoseRequestError) return json({ error: error.message }, error.status);
    return json({ error: 'Could not prepare the task. Check the previous request before retrying.' }, 503);
  }
}

/** Recovery and status queries never create jobs or call the provider. */
export async function recoverPoseJob(
  request: Request,
  deps: Pick<Dependencies, 'db' | 'cookieSecret' | 'authUser'>,
): Promise<Response> {
  const ownerId = await poseSessionOwner(request, deps.cookieSecret),
    key = request.headers.get('idempotency-key');
  if (!ownerId) return json({ error: 'Session not found.' }, 401);
  if (!validKey(key)) return json({ error: 'Invalid request key.' }, 400);
  const auth = deps.authUser ? await deps.authUser(request) : null;
  const row = await deps.db
    .prepare(
      'SELECT id, status FROM pose_requests WHERE owner_id = ? AND request_key = ? AND (user_id IS NULL OR user_id = ?)',
    )
    .bind(ownerId, key, auth?.id ?? null)
    .first<JobRow>();
  return row ? json(row) : json({ error: 'Request not found.' }, 404);
}
