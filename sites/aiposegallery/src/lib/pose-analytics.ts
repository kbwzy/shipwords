export type PoseEvent =
  | 'home_hero_gallery_clicked'
  | 'home_hero_generator_clicked'
  | 'pose_generator_from_reference'
  | 'pose_generator_from_practice'
  | 'pose_generator_from_example'
  | 'pose_generator_from_female_ref'
  | 'pose_generator_from_male_ref'
  | 'pose_generator_from_library'
  | 'pose_generator_from_category'
  | 'pose_generator_from_detail'
  | 'pose_generator_from_proof_strip'
  | 'pose_setup_started'
  | 'pose_prepare_failed'
  | 'pose_session_setup_failed'
  | 'pose_request_4xx'
  | 'pose_request_5xx'
  | 'pose_request_network_error'
  | 'pose_needs_attention'
  | 'pose_generation_attempted'
  | 'pose_result_ready'
  | 'pose_result_download_started'
  | 'pose_continue_clicked'
  | 'pose_credit_offer_shown'
  | 'pose_credit_offer_clicked'
  | 'pose_failed_terminal'
  | 'pose_paid_generation_accepted'
  | 'pose_quick_selected'
  | 'pose_library_selected'
  | 'pose_upper_detail_download_started'
  | 'gesture_practice_started'
  | 'gesture_practice_completed'
  | 'gesture_selected_set_started'
  | 'gesture_standing_quick_clicked'
  | 'gesture_standing_quick_started'
  | 'gesture_standing_quick_completed'
  | 'gesture_standing_quick_repeated'
  | 'random_pose_started'
  | 'male_pose_pack_download_started'
  | 'female_pose_pack_download_started';

/**
 * Placement events fire on top of `pose_generator_from_reference` (never instead of it), so the
 * historical all-references trend keeps its meaning while the new placements add a breakdown.
 * Placement names stay fixed; the pose ID, URL and any user input never enter analytics.
 */
export function trackPoseGeneratorPlacement(
  placement:
    | 'from_female_ref'
    | 'from_male_ref'
    | 'from_library'
    | 'from_category'
    | 'from_detail'
    | 'from_proof_strip',
): void {
  trackPoseEvent('pose_generator_from_reference');
  trackPoseEvent(`pose_generator_${placement}` as PoseEvent);
}

export type PoseEventErrorCode =
  | 'site_limit'
  | 'ip_limit'
  | 'owner_limit'
  | 'trial_limit_reached'
  | 'credits_required'
  | 'daily_limit_reached'
  | 'input_storage_failed'
  | 'workflow_dispatch_failed'
  | 'abandoned_before_dispatch'
  | 'multi_person_prompt_blocked'
  | 'prompt_blocked'
  | 'prompt_review_required'
  | 'prompt_screening_unavailable'
  | 'quote_unavailable_or_over_budget'
  | 'quote_expired_or_invalid'
  | 'workflow_pre_submit_failed'
  | 'insufficient_credits'
  | 'upstream_content_rejected'
  | 'upstream_failed'
  | 'upstream_cancelled'
  | 'submit_outcome_unknown'
  | 'result_expired'
  | 'workflow_retry_exhausted'
  | 'workflow_poll_exhausted'
  | 'timeout'
  | 'network_error'
  | 'other';

export type PoseEventAuthState = 'guest' | 'signed_in';

export type PoseEventParams = {
  status_code?: number;
  error_code?: PoseEventErrorCode | string;
  auth_state?: PoseEventAuthState;
};

/**
 * Only fixed snake_case enum tokens (or 'timeout'/'other') may pass to GA4.
 * Spaces, digits, uppercase, dots, slashes, hyphens and '@' are rejected so prompts,
 * filenames, UUID job IDs, emails, URLs and raw error text can never leak.
 */
const FIXED_ENUM_CODE = /^(?:timeout|other|[a-z]+(?:_[a-z]+){1,4})$/;

/** Maps any server reason/status/error_code to a fixed, low-cardinality enum; unknown text becomes 'other'. */
export function normalizePoseErrorCode(value: unknown): PoseEventErrorCode {
  return typeof value === 'string' && value.length <= 36 && FIXED_ENUM_CODE.test(value)
    ? (value as PoseEventErrorCode)
    : 'other';
}

function sanitizePoseEventParams(params?: PoseEventParams): Record<string, string | number> | undefined {
  if (!params) return undefined;
  const clean: Record<string, string | number> = {};
  if (typeof params.status_code === 'number' && Number.isInteger(params.status_code) && params.status_code >= 400 && params.status_code <= 599) {
    clean.status_code = params.status_code;
  }
  if (params.error_code !== undefined) {
    clean.error_code = normalizePoseErrorCode(params.error_code);
  }
  if (params.auth_state === 'guest' || params.auth_state === 'signed_in') {
    clean.auth_state = params.auth_state;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/**
 * Send fixed event names and allowlisted low-cardinality enum params only.
 * User prompts, filenames, job IDs, emails, URLs and raw error text never enter analytics.
 */
export function trackPoseEvent(name: PoseEvent, params?: PoseEventParams): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const gtag = (
      window as unknown as {
        gtag?: (command: 'event', event: PoseEvent, eventParams?: Record<string, string | number>) => void;
      }
    ).gtag;
    if (!gtag) return false;
    const clean = sanitizePoseEventParams(params);
    if (clean) gtag('event', name, clean);
    else gtag('event', name);
    return true;
  } catch {
    // Analytics must never interrupt a generation or download.
    return false;
  }
}

/** The ID stays in tab-local storage and is never included in an analytics event. */
export function trackPoseResultOnce(mode: 'local' | 'remote', id: string): void {
  if (typeof window === 'undefined') return;
  const key = `aipose:${mode}-reported-result`;
  try {
    if (window.sessionStorage.getItem(key) === id) return;
  } catch {
    // The caller still deduplicates within its current mount if storage is blocked.
  }
  if (trackPoseEvent('pose_result_ready')) {
    try {
      window.sessionStorage.setItem(key, id);
    } catch {
      /* Storage is optional for analytics. */
    }
  }
}
