/**
 * Public, low-cardinality pose error and reason codes shared across server API
 * responses, admission/workflow state handling, and client analytics/UI logic.
 * Internal-only server markers (such as retry/poll exhaustion or result expiry)
 * stay server-only and are intentionally omitted here.
 */
export const POSE_ERROR_CODES = {
  SITE_LIMIT: 'site_limit',
  IP_LIMIT: 'ip_limit',
  OWNER_LIMIT: 'owner_limit',
  TRIAL_LIMIT_REACHED: 'trial_limit_reached',
  CREDITS_REQUIRED: 'credits_required',
  DAILY_LIMIT_REACHED: 'daily_limit_reached',
  INPUT_STORAGE_FAILED: 'input_storage_failed',
  WORKFLOW_DISPATCH_FAILED: 'workflow_dispatch_failed',
  ABANDONED_BEFORE_DISPATCH: 'abandoned_before_dispatch',
  MULTI_PERSON_PROMPT_BLOCKED: 'multi_person_prompt_blocked',
  PROMPT_BLOCKED: 'prompt_blocked',
  PROMPT_REVIEW_REQUIRED: 'prompt_review_required',
  PROMPT_SCREENING_UNAVAILABLE: 'prompt_screening_unavailable',
  QUOTE_UNAVAILABLE_OR_OVER_BUDGET: 'quote_unavailable_or_over_budget',
  QUOTE_EXPIRED_OR_INVALID: 'quote_expired_or_invalid',
  WORKFLOW_PRE_SUBMIT_FAILED: 'workflow_pre_submit_failed',
  INSUFFICIENT_CREDITS: 'insufficient_credits',
  UPSTREAM_CONTENT_REJECTED: 'upstream_content_rejected',
  UPSTREAM_FAILED: 'upstream_failed',
  UPSTREAM_CANCELLED: 'upstream_cancelled',
  SUBMIT_OUTCOME_UNKNOWN: 'submit_outcome_unknown',
  TIMEOUT: 'timeout',
  NETWORK_ERROR: 'network_error',
  OTHER: 'other',
} as const;

export type PoseErrorCode = (typeof POSE_ERROR_CODES)[keyof typeof POSE_ERROR_CODES];

/**
 * Confirmed pre-submit system/pricing failures that never called the upstream image
 * generation provider (`upstream_job_id IS NULL`). Excluding only these from the free
 * trial budget prevents infrastructure glitches from burning the 30/day free allowance
 * while keeping post-submit failures, uncertain (`unknown` / `submit_outcome_unknown`)
 * rows, and policy-blocked prompts counted fail-closed.
 */
export const POSE_TRIAL_NON_COST_FAILURE_CODES = [
  POSE_ERROR_CODES.WORKFLOW_DISPATCH_FAILED,
  POSE_ERROR_CODES.ABANDONED_BEFORE_DISPATCH,
  POSE_ERROR_CODES.WORKFLOW_PRE_SUBMIT_FAILED,
  POSE_ERROR_CODES.QUOTE_UNAVAILABLE_OR_OVER_BUDGET,
  POSE_ERROR_CODES.QUOTE_EXPIRED_OR_INVALID,
  POSE_ERROR_CODES.PROMPT_SCREENING_UNAVAILABLE,
] as const;

/** Safe failure codes returned by `GET /api/pose/jobs/:id` when a job fails. */
export const POSE_JOB_ERROR_CODES = [
  POSE_ERROR_CODES.MULTI_PERSON_PROMPT_BLOCKED,
  POSE_ERROR_CODES.PROMPT_BLOCKED,
  POSE_ERROR_CODES.PROMPT_REVIEW_REQUIRED,
  POSE_ERROR_CODES.PROMPT_SCREENING_UNAVAILABLE,
  POSE_ERROR_CODES.QUOTE_UNAVAILABLE_OR_OVER_BUDGET,
  POSE_ERROR_CODES.QUOTE_EXPIRED_OR_INVALID,
  POSE_ERROR_CODES.WORKFLOW_PRE_SUBMIT_FAILED,
  POSE_ERROR_CODES.INSUFFICIENT_CREDITS,
  POSE_ERROR_CODES.WORKFLOW_DISPATCH_FAILED,
  POSE_ERROR_CODES.ABANDONED_BEFORE_DISPATCH,
  POSE_ERROR_CODES.UPSTREAM_CONTENT_REJECTED,
  POSE_ERROR_CODES.UPSTREAM_FAILED,
  POSE_ERROR_CODES.UPSTREAM_CANCELLED,
  POSE_ERROR_CODES.SUBMIT_OUTCOME_UNKNOWN,
] as const;

/** Confirmed pre-submit failure codes eligible for automatic credit refund on paid jobs. */
export const POSE_REFUNDABLE_FAILURE_CODES = [
  POSE_ERROR_CODES.MULTI_PERSON_PROMPT_BLOCKED,
  POSE_ERROR_CODES.PROMPT_SCREENING_UNAVAILABLE,
  POSE_ERROR_CODES.PROMPT_BLOCKED,
  POSE_ERROR_CODES.PROMPT_REVIEW_REQUIRED,
  POSE_ERROR_CODES.QUOTE_UNAVAILABLE_OR_OVER_BUDGET,
  POSE_ERROR_CODES.QUOTE_EXPIRED_OR_INVALID,
  POSE_ERROR_CODES.WORKFLOW_PRE_SUBMIT_FAILED,
  POSE_ERROR_CODES.WORKFLOW_DISPATCH_FAILED,
] as const;
