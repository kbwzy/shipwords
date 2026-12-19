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

/** Send action names only. User inputs, job IDs and provider data never enter analytics. */
export function trackPoseEvent(name: PoseEvent): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const gtag = (window as unknown as { gtag?: (command: 'event', event: PoseEvent) => void }).gtag;
    if (!gtag) return false;
    gtag('event', name);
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
