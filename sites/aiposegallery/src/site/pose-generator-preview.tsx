import { useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type ChangeEvent, type Ref } from 'react';
import { normalizePoseErrorCode, trackPoseEvent, trackPoseResultOnce, type PoseEventAuthState } from '../lib/pose-analytics';
import { POSE_ERROR_CODES, POSE_TRIAL_NON_COST_FAILURE_CODES } from '../lib/pose-error-codes';
import { usePoseAuthState, type PoseAuthState } from '../lib/pose-auth-state';
import { isUnsupportedMultiPersonPrompt } from './pose-prompt-hint';
import { poseCropStyle, poseImageStyle, type PoseCrop } from './pose-sheet';
import { filterGeneratorPoses } from './pose-generator-search';
import { formatPrice, formatUnitPrice, openPricing } from './pricing';
import site from '../../site.config';
import './pose-generator-preview.css';

export type PoseChoice = PoseCrop & { name: string; prompt: string };
export type LibraryPose = PoseChoice & { id: string; category: string; series: string; alt?: string; movementCategory?: string; searchTerms?: readonly string[]; alternateViews?: boolean; framing?: 'upper-body'; thumbnailSource?: string };
export type PoseGeneratorHandle = { selectExternalPose: (pose: LibraryPose | null) => boolean };
export function lockPageScroll(doc: Pick<Document, 'body' | 'documentElement'>, viewport: Pick<Window, 'scrollX' | 'scrollY' | 'scrollTo'>): () => void {
  const { body, documentElement } = doc;
  const scrollX = viewport.scrollX;
  const scrollY = viewport.scrollY;
  const bodyStyle = body.getAttribute('style');
  const rootStyle = documentElement.getAttribute('style');
  body.style.position = 'fixed';
  body.style.top = `${-scrollY}px`;
  body.style.left = `${-scrollX}px`;
  body.style.width = '100%';
  documentElement.style.overflow = 'hidden';

  return () => {
    if (bodyStyle === null) body.removeAttribute('style');
    else body.setAttribute('style', bodyStyle);
    if (rootStyle === null) documentElement.removeAttribute('style');
    else documentElement.setAttribute('style', rootStyle);
    documentElement.style.scrollBehavior = 'auto';
    viewport.scrollTo(scrollX, scrollY);
    if (rootStyle === null) documentElement.removeAttribute('style');
    else documentElement.setAttribute('style', rootStyle);
  };
}
const QUICK_POSES = [
  { id: 'neutral-stance', label: 'Standing', alt: 'Clothed figure standing in a plain front-facing stance, feet slightly apart and arms resting at the sides.' },
  { id: 'standing-arms-crossed', label: 'Arms crossed', alt: 'Adult woman standing front-on with her arms crossed, weight shifted onto one leg with the other knee bent and heel raised.' },
  { id: 'chair-upright', label: 'Sitting', alt: 'Adult woman sitting upright on a chair with her hands resting on her knees and both feet flat on the floor.' },
  { id: 'walking', label: 'Walking', alt: 'Clothed figure stepping forward with one leg crossing ahead, the rear heel raised and arms relaxed at the sides.' },
] as const;
type LocalJob = { id: string; status: string; error?: string; errorCode?: string; resultUrl?: string };
type PoseApiMode = 'local' | 'remote';
const localApi = 'http://127.0.0.1:6045';
const EXAMPLE_TIMEOUT_MS = 20_000;
const STATUS_TIMEOUT_MS = 20_000;
const SUBMIT_TIMEOUT_MS = 90_000;
const DOWNLOAD_TIMEOUT_MS = 60_000;
/** Display fallback only; the server always reports the authoritative remaining count. */
const POSE_TRIAL_LIMIT = 3;
const QUOTA_REQUEST_TIMEOUT_MS = 10_000;
const QUOTA_REFRESH_COOLDOWN_MS = 5_000;
const DOWNLOAD_FALLBACK_NOTICE_MS = 60_000;
const TRIAL_NON_COST_FAILURE_SET: ReadonlySet<string> = new Set(POSE_TRIAL_NON_COST_FAILURE_CODES);
const currentUtcDay = () => new Date().toISOString().slice(0, 10);
export const isPoseJobPending = (status: string) => status !== 'succeeded' && status !== 'failed';
export const shouldPollPoseJob = (status: string) => isPoseJobPending(status) && status !== 'input_required' && status !== 'needs_attention';
export function poseResultUrl(mode: PoseApiMode, id: string, resultUrl?: string): string | null {
  if (!resultUrl) return null;
  const expected = mode === 'remote' ? `/api/pose/jobs/${encodeURIComponent(id)}/result` : `/result/${encodeURIComponent(id)}`;
  return resultUrl === expected ? (mode === 'remote' ? expected : `${localApi}${expected}`) : null;
}
export function createPoseApi(mode: PoseApiMode, fetcher: typeof fetch = fetch) {
  const base = mode === 'remote' ? '/api/pose' : localApi;
  const options = mode === 'remote' ? { credentials: 'same-origin' as const } : {};
  return {
    startSession: (signal?: AbortSignal) => mode === 'remote' ? fetcher(`${base}/session`, { ...options, method: 'POST', cache: 'no-store', ...(signal ? { signal } : {}) }) : Promise.resolve(new Response(null, { status: 204 })),
    quota: (signal?: AbortSignal) => mode === 'remote' ? fetcher(`${base}/quota`, { ...options, cache: 'no-store' as const, ...(signal ? { signal } : {}) }) : Promise.resolve(new Response(null, { status: 204 })),
    create: (body: FormData, key: string, signal?: AbortSignal) => fetcher(`${base}/${mode === 'remote' ? 'jobs' : 'generate'}`, { ...options, method: 'POST', headers: { 'Idempotency-Key': key }, body, ...(signal ? { signal } : {}) }),
    recover: (key: string, signal?: AbortSignal) => fetcher(`${base}/${mode === 'remote' ? 'recover' : 'jobs/recover'}`, { ...options, headers: { 'Idempotency-Key': key }, ...(mode === 'remote' ? { cache: 'no-store' as const } : {}), ...(signal ? { signal } : {}) }),
    getJob: (id: string, signal?: AbortSignal) => fetcher(`${base}/jobs/${encodeURIComponent(id)}`, { ...options, ...(mode === 'remote' ? { cache: 'no-store' as const } : {}), signal }),
  };
}
export function retryPoseInput(api: ReturnType<typeof createPoseApi>, key: string, original: FormData | null, reselected: FormData, signal?: AbortSignal) {
  return api.create(original ?? reselected, key, signal);
}
export function createPoseForm(prompt: string, photo: File | null, pose: Blob | null): FormData {
  const form = new FormData();
  form.set('consent', 'yes');
  form.set('prompt', prompt.trim());
  if (photo) form.set('photo', photo);
  if (pose) form.set('pose', pose, `pose-reference.${pose.type === 'image/jpeg' ? 'jpg' : pose.type === 'image/webp' ? 'webp' : 'png'}`);
  return form;
}
export function canSubmitPoseInput(input: { consent: boolean; hasPose: boolean; hasText: boolean; photoPending: boolean; posePending: boolean; photoError: boolean; poseError: boolean }): boolean {
  return input.consent && (input.hasPose || input.hasText) && !input.photoPending && !input.posePending && !input.photoError && !input.poseError;
}
function validPreviewDimensions(image: HTMLImageElement): boolean {
  return image.naturalWidth > 0 && image.naturalHeight > 0 && image.naturalWidth <= 8192 && image.naturalHeight <= 8192 && image.naturalWidth * image.naturalHeight <= 25_000_000;
}
function taskStorageKey(mode: PoseApiMode) { return mode === 'local' ? 'aipose:local-task' : 'aipose:remote-task'; }
function storeLocalTask(mode: PoseApiMode, value: { id?: string; key?: string } | null): boolean {
  try { if (value) sessionStorage.setItem(taskStorageKey(mode), JSON.stringify(value)); else sessionStorage.removeItem(taskStorageKey(mode)); return true; } catch { return false; }
}
export function parseSavedPoseTask(raw: string | null): { id?: string; key?: string } | null {
  try {
    const value = JSON.parse(raw ?? 'null') as { id?: unknown; key?: unknown } | null;
    const id = value && typeof value.id === 'string' && /^[0-9a-f-]{36}$/.test(value.id) ? value.id : undefined;
    const key = value && typeof value.key === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value.key) ? value.key : undefined;
    if (id || key) return { ...(id ? { id } : {}), ...(key ? { key } : {}) };
  } catch {}
  return null;
}

function PoseThumbnail({ pose, className, alt }: { pose: LibraryPose; className: string; alt: string }) {
  const { frame, image } = poseImageStyle(pose);
  const ratio = pose.width / pose.height;
  // A selected alternate study can reuse the pose id but has a different source.
  // Only use a thumbnail when it points to the exact image being displayed.
  const thumbnail = pose.thumbnailSource?.replace('/thumb/', '/') === pose.source ? pose.thumbnailSource : undefined;
  const sizes = className === 'pg-preview__quick-image' ? '(max-width: 300px) 50vw, (max-width: 720px) 25vw, 120px' : '(max-width: 720px) 50vw, 230px';
  return <span className={className} aria-hidden="true"><span style={{ ...frame, display: 'block', width: `${Math.min(ratio, 1) * 100}%`, height: `${Math.min(1 / ratio, 1) * 100}%`, margin: 'auto' }}>
    <img src={pose.source} srcSet={thumbnail ? `${thumbnail} 480w, ${pose.source} ${pose.sourceWidth}w` : undefined} sizes={thumbnail ? sizes : undefined} alt={alt} width={pose.sourceWidth} height={pose.sourceHeight} loading="lazy" decoding="async" style={image} />
  </span></span>;
}
function readLocalTask(mode: PoseApiMode) {
  try { return parseSavedPoseTask(sessionStorage.getItem(taskStorageKey(mode))); } catch { return null; }
}
function previousResultKey(mode: PoseApiMode) { return `aipose:${mode}-previous-result`; }
const previousResultId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function readPreviousResult(mode: PoseApiMode): { id: string; resultUrl: string } | null {
  try {
    const id = sessionStorage.getItem(previousResultKey(mode));
    if (!id || !previousResultId.test(id)) return null;
    return { id, resultUrl: mode === 'remote' ? `/api/pose/jobs/${id}/result` : `/result/${id}` };
  } catch { return null; }
}

/**
 * Remote API integration is opt-in; the default remains the local test service.
 * `titleLevel` lets a dedicated route (which already has its own h1) keep every workspace heading below it.
 */
export function PoseGeneratorPreview({ choice, library, onChoose, externalSelectionRef, apiMode: requestedApiMode = 'local', titleLevel = 2, modelLabel = 'the selected image model', signedIn }: { choice: LibraryPose | null; library: LibraryPose[]; onChoose: (pose: LibraryPose | null) => void; externalSelectionRef?: Ref<PoseGeneratorHandle>; apiMode?: PoseApiMode; titleLevel?: 2 | 3; modelLabel?: string; signedIn?: boolean }) {
  const Title = titleLevel === 2 ? 'h2' : 'h3';
  const id = useId();
  const contextAuthState = usePoseAuthState();
  const authState: PoseAuthState = signedIn === undefined ? contextAuthState : signedIn ? 'signed_in' : 'guest';
  const telemetryAuthState: PoseEventAuthState | undefined = authState === 'loading' ? undefined : authState;
  // A task must never move between services while this workspace is mounted.
  const [apiMode] = useState(requestedApiMode);
  const [mode, setMode] = useState<'image' | 'video'>('image');
  const [videoSource, setVideoSource] = useState<'text' | 'pose' | 'image'>('text');
  const [brief, setBrief] = useState('');
  const [motionBrief, setMotionBrief] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoReady, setPhotoReady] = useState(false);
  const [photoOrigin, setPhotoOrigin] = useState<'upload' | 'example' | null>(null);
  const [exampleLoading, setExampleLoading] = useState(false);
  const [exampleError, setExampleError] = useState('');
  const [error, setError] = useState('');
  const [photoNotice, setPhotoNotice] = useState('');
  const [photoCandidate, setPhotoCandidate] = useState<{ file: File; url: string; origin: 'upload' | 'example' } | null>(null);
  const [customPose, setCustomPose] = useState<{ file: File; url: string; ready: boolean } | null>(null);
  const [poseError, setPoseError] = useState('');
  const [poseNotice, setPoseNotice] = useState('');
  const [poseCandidate, setPoseCandidate] = useState<{ file: File; url: string } | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [librarySeries, setLibrarySeries] = useState('All');
  const [libraryCategory, setLibraryCategory] = useState('All');
  const [localReady, setLocalReady] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [consent, setConsent] = useState(false);
  const [job, setJob] = useState<LocalJob | null>(null);
  const [previousResult, setPreviousResult] = useState<{ id: string; resultUrl: string } | null>(null);
  const [failedResultUrl, setFailedResultUrl] = useState<string | null>(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [jobError, setJobError] = useState('');
  const [creditOffer, setCreditOffer] = useState<'trial_limit_reached' | 'credits_required' | null>(null);
  const [offerReason, setOfferReason] = useState<'owner_limit' | 'ip_limit' | 'site_limit' | null>(null);
  /** Server-computed guest trial allowance; null until the server reports it and after a paid request. */
  const [trialQuota, setTrialQuota] = useState<{ remaining: number; limit: number } | null>(null);
  /** The id of the job whose fresh accepted trial returned remaining = 0. The Starter card
   *  shows beside that job's result once it reaches a terminal status — not while queued,
   *  so it neither vanishes mid-generation nor flashes before the result exists. */
  const [trialExhaustedForJob, setTrialExhaustedForJob] = useState<string | null>(null);
  const [checkingQuota, setCheckingQuota] = useState(false);
  const offerShownReported = useRef(false);
  const quotaRequestId = useRef(0);
  const quotaController = useRef<AbortController | null>(null);
  const quotaTimeout = useRef<number | null>(null);
  const quotaInFlight = useRef(false);
  const lastQuotaFetchAt = useRef(0);
  const quotaFetchedUtcDay = useRef<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadFallback, setDownloadFallback] = useState(false);
  const [pendingRecovery, setPendingRecovery] = useState(false);
  const pendingRequest = useRef<{ key: string; form?: FormData } | null>(null);
  const submitLock = useRef(false);
  const recoveryStarted = useRef(false);
  const reportedResult = useRef<string | null>(null);
  const photoUrlRef = useRef<string | null>(null);
  const photoCandidateRef = useRef<string | null>(null);
  const exampleController = useRef<AbortController | null>(null);
  const exampleTimeout = useRef<number | null>(null);
  const poseUrlRef = useRef<string | null>(null);
  const poseCandidateRef = useRef<string | null>(null);
  const activeRequests = useRef(new Set<AbortController>());
  const mounted = useRef(true);
  const libraryDialog = useRef<HTMLDialogElement>(null);
  const api = useMemo(() => createPoseApi(apiMode), [apiMode]);
  const ready = apiMode === 'remote' || localReady;

  // Bound both the fetch and body read; a late response must not mutate a newer task.
  function withDeadline<T>(work: (signal: AbortSignal) => Promise<T>, ms: number, parent?: AbortSignal): Promise<T> {
    const controller = new AbortController();
    activeRequests.current.add(controller);
    let timedOut = false;
    let timeoutId = 0;
    const onParentAbort = () => controller.abort();
    const interrupted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error(timedOut ? 'Request timed out.' : 'Request interrupted.')), { once: true });
      timeoutId = window.setTimeout(() => { timedOut = true; controller.abort(); }, ms);
    });
    if (parent?.aborted) controller.abort();
    else parent?.addEventListener('abort', onParentAbort, { once: true });
    return Promise.race([Promise.resolve().then(() => {
      if (controller.signal.aborted) throw new Error('Request interrupted.');
      return work(controller.signal);
    }), interrupted]).finally(() => {
      window.clearTimeout(timeoutId);
      parent?.removeEventListener('abort', onParentAbort);
      activeRequests.current.delete(controller);
    });
  }

  useEffect(() => { setInitialized(true); }, []);
  useEffect(() => { setPreviousResult(readPreviousResult(apiMode)); }, [apiMode]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; for (const controller of activeRequests.current) controller.abort(); }; }, []);
  useEffect(() => { if (choice && job && !isPoseJobPending(job.status)) { rememberCompletedResult(job); setJob(null); pendingRequest.current = null; storeLocalTask(apiMode, null); } }, [choice]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);
  useEffect(() => () => { exampleController.current?.abort(); exampleController.current = null; if (exampleTimeout.current !== null) window.clearTimeout(exampleTimeout.current); exampleTimeout.current = null; }, []);
  useEffect(() => () => { if (customPose?.url) URL.revokeObjectURL(customPose.url); }, [customPose?.url]);
  useEffect(() => () => {
    if (photoCandidateRef.current) URL.revokeObjectURL(photoCandidateRef.current);
    if (poseCandidateRef.current) URL.revokeObjectURL(poseCandidateRef.current);
    photoCandidateRef.current = null; poseCandidateRef.current = null;
  }, []);
  useEffect(() => { if (choice) { cancelPoseCandidate(); poseUrlRef.current = null; setCustomPose(null); setPoseError(''); } }, [choice]);
  useEffect(() => {
    if (apiMode !== 'local' || !['localhost', '127.0.0.1'].includes(window.location.hostname)) return;
    const controller = new AbortController();
    void fetch(`${localApi}/health`, { signal: controller.signal }).then(async (response) => response.ok ? await response.json() as { available?: boolean } : null).then((body) => setLocalReady(body?.available === true)).catch(() => {});
    return () => controller.abort();
  }, [apiMode]);
  useEffect(() => {
    if (!ready || recoveryStarted.current) return;
    recoveryStarted.current = true;
    const saved = readLocalTask(apiMode);
    if (saved?.key) pendingRequest.current = { key: saved.key };
    if (saved?.id) setJob({ id: saved.id, status: 'queued' });
    else if (saved?.key) { setPendingRecovery(true); void recoverRequest(saved.key); }
  }, [ready, apiMode]);
  useEffect(() => {
    if (!job || !shouldPollPoseJob(job.status)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void withDeadline(async (signal) => {
        const response = await api.getJob(job.id, signal);
        if (response.status === 404) throw new Error('The task is unavailable or this session no longer has access. The previous request may still be processing.');
        if (!response.ok) throw new Error('Could not check the task; checking the same task again.');
        return response.json() as Promise<LocalJob>;
      }, STATUS_TIMEOUT_MS, controller.signal).then((next) => { if (!next.id || next.id !== job.id || !next.status) throw new Error('Invalid task response.'); setJobError(''); setPendingRecovery(false); setJob(next); }).catch((error: unknown) => { if (!controller.signal.aborted) { setJobError(error instanceof Error && error.message !== 'Request timed out.' ? error.message : 'Connection interrupted or timed out; checking the same task again.'); setJob((current) => current?.id === job.id && shouldPollPoseJob(current.status) ? { ...current } : current); } });
    }, 2500);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [job]);
  useEffect(() => {
    const dialog = libraryDialog.current;
    if (!dialog) return;
    if (!libraryOpen) {
      if (dialog.open) dialog.close();
      return;
    }

    const restorePageScroll = lockPageScroll(document, window);
    if (!dialog.open) dialog.showModal();

    return () => {
      if (dialog.open) dialog.close();
      restorePageScroll();
    };
  }, [libraryOpen]);

  const librarySeriesList = ['All', ...new Set(library.map((pose) => pose.series))];
  const libraryCategories = ['All', ...new Set(library.map((pose) => pose.category))];
  const matches = filterGeneratorPoses(library, { query: libraryQuery, category: libraryCategory, series: librarySeries });
  const quickPoses = QUICK_POSES.flatMap(({ id, label, alt }) => {
    const pose = library.find((item) => item.id === id);
    return pose ? [{ pose, label, alt }] : [];
  });
  const resultUrl = job ? poseResultUrl(apiMode, job.id, job.resultUrl) : null;
  const hasResult = job?.status === 'succeeded' && !!resultUrl;
  const previewFailed = !!resultUrl && failedResultUrl === resultUrl;
  const starter = site.products.find((product) => product.id === 'pack_5' && product.kind === 'credits');
  const terminalFailure = useRef<string | null>(null);
  useEffect(() => {
    if (job?.status !== 'failed' || terminalFailure.current === job.id) return;
    terminalFailure.current = job.id;
    trackPoseEvent('pose_failed_terminal', job.errorCode ? { error_code: normalizePoseErrorCode(job.errorCode) } : undefined);
    if (apiMode === 'remote' && job.errorCode && TRIAL_NON_COST_FAILURE_SET.has(job.errorCode)) {
      void refreshQuotaRef.current({ ignoreCooldown: true, supersede: true });
    }
  }, [apiMode, job]);
  const needsAttentionReported = useRef<string | null>(null);
  useEffect(() => {
    if (job?.status !== 'needs_attention' || needsAttentionReported.current === job.id) return;
    needsAttentionReported.current = job.id;
    trackPoseEvent('pose_needs_attention');
  }, [job]);
  useEffect(() => {
    if (authState === 'signed_in') setCreditOffer((current) => (current === 'trial_limit_reached' ? null : current));
  }, [authState]);
  useEffect(() => {
    if (hasResult && job && reportedResult.current !== job.id) {
      reportedResult.current = job.id;
      trackPoseResultOnce(apiMode, job.id);
    }
  }, [hasResult, job]);
  // The exhausted-trial card is tied to the exact job whose acceptance reported
  // remaining = 0 and only appears once that job reaches a terminal status that did
  // not release the guest trial slot back (pre-submit zero-cost failures release it).
  const jobReleasedTrialSlot = job?.status === 'failed' && !!job.errorCode && TRIAL_NON_COST_FAILURE_SET.has(job.errorCode);
  const trialExhausted = !!job && apiMode === 'remote' && trialExhaustedForJob !== null && trialExhaustedForJob === job.id && !isPoseJobPending(job.status) && !jobReleasedTrialSlot;
  // Report the offer when the card actually becomes visible, not when the third
  // request is accepted; this keeps one exhausted transition to exactly one event.
  useEffect(() => {
    if (trialExhausted && !offerShownReported.current) { offerShownReported.current = true; trackPoseEvent('pose_credit_offer_shown'); }
  }, [trialExhausted]);

  const quotaStateRef = useRef({ isExhausted: false, isActiveJob: false });
  quotaStateRef.current = {
    isExhausted: (trialQuota !== null && trialQuota.remaining <= 0) || creditOffer === 'trial_limit_reached' || trialExhaustedForJob !== null,
    isActiveJob: submitting || recovering || (!!job && shouldPollPoseJob(job.status)),
  };

  function clearActiveQuotaRequest() {
    if (quotaTimeout.current !== null) {
      window.clearTimeout(quotaTimeout.current);
      quotaTimeout.current = null;
    }
    if (quotaController.current) {
      const previous = quotaController.current;
      quotaController.current = null;
      activeRequests.current.delete(previous);
      previous.abort();
    }
  }

  function invalidateQuotaRequest() {
    quotaRequestId.current += 1;
    clearActiveQuotaRequest();
    quotaInFlight.current = false;
    if (mounted.current) setCheckingQuota(false);
  }

  function applyTrialQuota(remaining: number, dailyOwnerLimit?: number, options?: { clearExhausted?: boolean }) {
    const limit = typeof dailyOwnerLimit === 'number' && dailyOwnerLimit >= 1 ? dailyOwnerLimit : POSE_TRIAL_LIMIT;
    quotaFetchedUtcDay.current = currentUtcDay();
    setTrialQuota({ remaining, limit });
    if (options?.clearExhausted && remaining > 0) {
      setCreditOffer((current) => (current === 'trial_limit_reached' ? null : current));
      setOfferReason(null);
      setTrialExhaustedForJob(null);
      offerShownReported.current = false;
    }
  }

  async function refreshQuota(options?: { ignoreCooldown?: boolean; supersede?: boolean; manual?: boolean }): Promise<void> {
    if (apiMode !== 'remote' || !mounted.current) return;
    const ignoreCooldown = options?.ignoreCooldown === true;
    const manual = options?.manual === true;
    const supersede = options?.supersede === true || manual;
    if (!manual && !supersede && quotaStateRef.current.isActiveJob) return;
    if (quotaInFlight.current && !supersede) return;
    const now = Date.now();
    if (!ignoreCooldown && now - lastQuotaFetchAt.current < QUOTA_REFRESH_COOLDOWN_MS) return;

    const requestId = ++quotaRequestId.current;
    clearActiveQuotaRequest();

    const controller = new AbortController();
    quotaController.current = controller;
    quotaInFlight.current = true;
    lastQuotaFetchAt.current = now;
    activeRequests.current.add(controller);
    setCheckingQuota(manual);

    let rejectAbort!: (reason?: unknown) => void;
    const onAbort = () => rejectAbort(new Error('Quota request aborted.'));
    const aborted = new Promise<never>((_, reject) => {
      rejectAbort = reject;
      if (controller.signal.aborted) {
        onAbort();
        return;
      }
      controller.signal.addEventListener('abort', onAbort, { once: true });
    });
    aborted.catch(() => {});

    const timeoutId = window.setTimeout(() => {
      if (quotaTimeout.current === timeoutId) quotaTimeout.current = null;
      controller.abort();
    }, QUOTA_REQUEST_TIMEOUT_MS);
    quotaTimeout.current = timeoutId;

    try {
      const response = await Promise.race([api.quota(controller.signal), aborted]);
      if (!response?.ok || !mounted.current || controller.signal.aborted || requestId !== quotaRequestId.current) return;
      const body = (await Promise.race([
        response.json() as Promise<{ remaining?: number; dailyOwnerLimit?: number }>,
        aborted,
      ])) as { remaining?: number; dailyOwnerLimit?: number } | null;
      if (!mounted.current || controller.signal.aborted || requestId !== quotaRequestId.current || typeof body?.remaining !== 'number') return;
      applyTrialQuota(body.remaining, body.dailyOwnerLimit, { clearExhausted: true });
    } catch {
      /* Quota lookup must never interrupt the workspace. */
    } finally {
      window.clearTimeout(timeoutId);
      if (quotaTimeout.current === timeoutId) quotaTimeout.current = null;
      controller.signal.removeEventListener('abort', onAbort);
      activeRequests.current.delete(controller);
      if (requestId === quotaRequestId.current) {
        if (quotaController.current === controller) quotaController.current = null;
        quotaInFlight.current = false;
        if (mounted.current) setCheckingQuota(false);
      }
    }
  }

  const refreshQuotaRef = useRef(refreshQuota);
  refreshQuotaRef.current = refreshQuota;

  useEffect(() => {
    // Returning visitors should see their remaining trial count before the first
    // submission. A missing session (401), a failed lookup, or an aborted request
    // must stay invisible: quota is an enhancement, never a blocker for the workspace.
    if (apiMode !== 'remote') return;
    void refreshQuotaRef.current({ ignoreCooldown: true, supersede: true });
    return () => {
      quotaRequestId.current += 1;
      if (quotaTimeout.current !== null) {
        window.clearTimeout(quotaTimeout.current);
        quotaTimeout.current = null;
      }
      if (quotaController.current) {
        const previous = quotaController.current;
        quotaController.current = null;
        activeRequests.current.delete(previous);
        previous.abort();
      }
      quotaInFlight.current = false;
    };
  }, [apiMode]);

  useEffect(() => {
    if (apiMode !== 'remote') return;
    const onReturn = () => {
      if (!mounted.current || quotaStateRef.current.isActiveJob) return;
      const utcRolledOver = quotaFetchedUtcDay.current !== null && currentUtcDay() !== quotaFetchedUtcDay.current;
      if (!quotaStateRef.current.isExhausted && !utcRolledOver) return;
      void refreshQuotaRef.current({ ignoreCooldown: utcRolledOver });
    };
    const onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') onReturn();
    };
    const doc = typeof document !== 'undefined' ? document : undefined;
    const win = typeof window !== 'undefined' ? window : undefined;
    doc?.addEventListener?.('visibilitychange', onVisibilityChange);
    win?.addEventListener?.('focus', onReturn);
    return () => {
      doc?.removeEventListener?.('visibilitychange', onVisibilityChange);
      win?.removeEventListener?.('focus', onReturn);
    };
  }, [apiMode]);
  const selectedPose = choice;
  const hasPose = !!selectedPose || !!customPose?.ready;
  const photoPending = exampleLoading || !!photoCandidate || (!!photo && !photoReady);
  const posePending = !!poseCandidate || (!!customPose && !customPose.ready);
  const poseLabel = customPose?.ready ? 'Your pose reference' : selectedPose?.name;
  const inputRequired = job?.status === 'input_required';
  const retryKey = pendingRequest.current?.key ?? readLocalTask(apiMode)?.key;
  const originalForm = inputRequired ? pendingRequest.current?.form : undefined;
  const failedInputLocked = job?.status === 'failed';
  const blockedByJob = !!job && isPoseJobPending(job.status) && !inputRequired;
  const validInput = canSubmitPoseInput({ consent, hasPose, hasText: !!brief.trim(), photoPending, posePending, photoError: !!error, poseError: !!poseError });
  const trialDepletedForGuest = apiMode === 'remote' && authState === 'guest' && trialQuota !== null && trialQuota.remaining <= 0;
  const paywallActive = apiMode === 'remote' && mode === 'image' && ready && !submitting && !recovering && !blockedByJob && !pendingRecovery && !inputRequired && (creditOffer !== null || trialDepletedForGuest);
  const multiPersonHint = mode === 'image' && brief.trim().length > 0 && isUnsupportedMultiPersonPrompt(brief);

  async function recoverRequest(key: string) {
    setRecovering(true);
    try {
      const { response, data } = await withDeadline(async (signal) => {
        const response = await api.recover(key, signal);
        const data = await response.json() as Partial<LocalJob> & { error?: string };
        return { response, data };
      }, STATUS_TIMEOUT_MS);
      if (!response.ok || !data.id || !data.status) {
        setJobError(response.status === 404 ? 'The request was not found. It may still be in transit; check again before starting a new request.' : response.status === 410 ? 'The local service no longer has this task. Inspect the provider for its status and cost before starting another.' : data.error || 'Could not check the previous request. Try again.');
        return;
      }
      storeLocalTask(apiMode, { id: data.id, key }); setPendingRecovery(false); setJobError('');
      setJob({ id: data.id, status: data.status === 'input_required' || data.status === 'needs_attention' ? data.status : 'queued' });
    } catch { setJobError('Could not check the previous request. Reconnect and check it before starting another.'); }
    finally { setRecovering(false); }
  }

  function rememberCompletedResult(current: LocalJob) {
    if (current.status === 'succeeded' && previousResultId.test(current.id) && current.resultUrl && poseResultUrl(apiMode, current.id, current.resultUrl)) {
      setPreviousResult({ id: current.id, resultUrl: current.resultUrl });
      try { sessionStorage.setItem(previousResultKey(apiMode), current.id); } catch { /* The current page still retains the link. */ }
    }
  }

  /** One exhausted transition reports `pose_credit_offer_shown` once, however many renders re-enter it. */
  function showCreditOffer() {
    if (offerShownReported.current) return;
    offerShownReported.current = true;
    trackPoseEvent('pose_credit_offer_shown');
  }

  function clearFinishedJob() {
    if (job && !isPoseJobPending(job.status)) { rememberCompletedResult(job); setJob(null); pendingRequest.current = null; storeLocalTask(apiMode, null); }
    setJobError('');
  }

  function selectLibraryPose(pose: LibraryPose, source: 'quick' | 'library' | 'gallery') {
    cancelPoseCandidate();
    setPoseNotice('');
    if (choice?.id === pose.id && choice.source === pose.source && !customPose) { setLibraryOpen(false); return; }
    if (mode === 'image' && source !== 'gallery') trackPoseEvent(source === 'quick' ? 'pose_quick_selected' : 'pose_library_selected');
    poseUrlRef.current = null; setCustomPose(null); setPoseError(''); onChoose(pose); clearFinishedJob(); setLibraryOpen(false);
  }

  useImperativeHandle(externalSelectionRef, () => ({
    selectExternalPose(pose) {
      if (!initialized || submitLock.current || submitting || recovering || blockedByJob || pendingRecovery || (inputRequired && !!originalForm)) return false;
      if (pose) selectLibraryPose(pose, 'gallery');
      else onChoose(null);
      return true;
    },
  }));

  function dismissRecovery() {
    if (!window.confirm('Only start a new request after checking that the previous request is not still running or chargeable. Continue?')) return;
    pendingRequest.current = null; storeLocalTask(apiMode, null); setPendingRecovery(false); setJobError('');
  }

  function cancelExample() {
    exampleController.current?.abort(); exampleController.current = null;
    if (exampleTimeout.current !== null) window.clearTimeout(exampleTimeout.current);
    exampleTimeout.current = null; setExampleLoading(false); setExampleError('');
  }

  function cancelPhotoCandidate() {
    if (photoCandidateRef.current) URL.revokeObjectURL(photoCandidateRef.current);
    photoCandidateRef.current = null; setPhotoCandidate(null);
  }

  function cancelPoseCandidate() {
    if (poseCandidateRef.current) URL.revokeObjectURL(poseCandidateRef.current);
    poseCandidateRef.current = null; setPoseCandidate(null);
  }

  function setPhotoFromFile(file: File, origin: 'upload' | 'example') {
    cancelPhotoCandidate();
    setPhotoNotice('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) {
      if (photo && photoReady) {
        setPhotoNotice('Choose a JPEG, PNG or WebP image under 10 MB. Your previous photo is still selected.');
        return;
      }
      photoUrlRef.current = null; setPhoto(null); setPhotoFile(null); setPhotoReady(false); setPhotoOrigin(null); clearFinishedJob();
      setError('Choose a JPEG, PNG or WebP image under 10 MB.');
      return;
    }
    if (photo && photoReady) {
      const url = URL.createObjectURL(file); photoCandidateRef.current = url;
      setPhotoCandidate({ file, url, origin });
      return;
    }
    photoUrlRef.current = null; setPhoto(null); setPhotoFile(null); setPhotoReady(false); setPhotoOrigin(null); clearFinishedJob();
    setError('');
    setPhotoFile(file); setPhotoOrigin(origin);
    const url = URL.createObjectURL(file); photoUrlRef.current = url; setPhoto(url);
  }

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    cancelExample(); setPhotoFromFile(file, 'upload');
  }

  async function chooseExamplePhoto() {
    if (!initialized || exampleController.current || submitLock.current || submitting || recovering || blockedByJob || pendingRecovery || (inputRequired && !!originalForm)) return;
    cancelPhotoCandidate();
    const controller = new AbortController(); exampleController.current = controller;
    setExampleLoading(true); setExampleError('');
    exampleTimeout.current = window.setTimeout(() => {
      if (exampleController.current !== controller) return;
      exampleController.current = null; exampleTimeout.current = null; controller.abort();
      setExampleLoading(false); setExampleError('The example photo timed out. Try again or continue without it.');
    }, EXAMPLE_TIMEOUT_MS);
    try {
      const response = await fetch('/pose-edit-before.webp', { signal: controller.signal });
      if (!response.ok) throw new Error('Example unavailable');
      const blob = await response.blob();
      if (blob.type !== 'image/webp' || blob.size === 0 || blob.size > 10 * 1024 * 1024) throw new Error('Invalid example');
      if (controller.signal.aborted || exampleController.current !== controller) return;
      setPhotoFromFile(new File([blob], 'ai-example.webp', { type: 'image/webp' }), 'example');
    } catch {
      if (!controller.signal.aborted && exampleController.current === controller) setExampleError('Could not load the example. Try again or choose your own photo.');
    } finally {
      if (exampleController.current === controller) {
        if (exampleTimeout.current !== null) window.clearTimeout(exampleTimeout.current);
        exampleTimeout.current = null; exampleController.current = null; setExampleLoading(false);
      }
    }
  }

  function removePhoto() {
    cancelExample(); cancelPhotoCandidate(); photoUrlRef.current = null; setPhoto(null); setPhotoFile(null); setPhotoReady(false); setPhotoOrigin(null); setError(''); setPhotoNotice(''); clearFinishedJob();
  }
  function photoLoaded(url: string, image: HTMLImageElement) {
    if (photoUrlRef.current !== url) return;
    if (!validPreviewDimensions(image)) {
      photoUrlRef.current = null; setPhoto(null); setPhotoFile(null); setPhotoReady(false); setPhotoOrigin(null);
      setError('Choose a photo up to 8192 pixels per side and 25 megapixels.'); return;
    }
    setPhotoReady(true);
  }
  function photoFailed(url: string) {
    if (photoUrlRef.current !== url) return;
    photoUrlRef.current = null; setPhoto(null); setPhotoFile(null); setPhotoReady(false); setPhotoOrigin(null);
    setError('This image could not be opened. Choose another file.');
  }

  function chooseCustomPose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    cancelPoseCandidate();
    setPoseNotice('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) {
      if (choice || customPose?.ready) {
        setPoseNotice('Choose a JPEG, PNG or WebP pose image under 10 MB. Your previous pose is still selected.');
        return;
      }
      onChoose(null); poseUrlRef.current = null; setCustomPose(null); clearFinishedJob();
      setPoseError('Choose a JPEG, PNG or WebP pose image under 10 MB.');
      return;
    }
    if (choice || customPose?.ready) {
      const url = URL.createObjectURL(file); poseCandidateRef.current = url;
      setPoseCandidate({ file, url });
      return;
    }
    onChoose(null); poseUrlRef.current = null; setCustomPose(null); setPoseError(''); clearFinishedJob();
    const url = URL.createObjectURL(file); poseUrlRef.current = url; setCustomPose({ file, url, ready: false });
  }


  async function selectedPoseBlob(selected: PoseChoice, signal: AbortSignal): Promise<Blob> {
    const image = new Image();
    image.src = selected.source;
    try { await image.decode(); } catch { throw new Error('Could not load the pose reference. Please choose it again.'); }
    if (signal.aborted) throw new Error('Pose preparation interrupted.');
    const canvas = document.createElement('canvas');
    canvas.width = selected.width; canvas.height = selected.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the pose reference.');
    context.drawImage(image, selected.x, selected.y, selected.width, selected.height, 0, 0, selected.width, selected.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not prepare the pose reference.');
    return blob;
  }

  async function generateLocal() {
    if (paywallActive) {
      trackPoseEvent('pose_credit_offer_clicked');
      openPricing('pose_continuation', { poseId: choice?.id });
      return;
    }
    if (submitLock.current || exampleController.current || submitting || !ready || mode !== 'image') return;
    if (failedInputLocked) return;
    submitLock.current = true;
    try {
      if (pendingRecovery) { const key = pendingRequest.current?.key ?? readLocalTask(apiMode)?.key; if (key) await recoverRequest(key); return; }
      const retrying = job?.status === 'input_required';
      const keyForRetry = retrying ? pendingRequest.current?.key ?? readLocalTask(apiMode)?.key : undefined;
      const savedForm = retrying ? pendingRequest.current?.form : undefined;
      if (retrying && !keyForRetry) { setJobError('The original request key is unavailable. Contact support with the task ID.'); return; }
      if (!savedForm && !validInput) { setJobError('Check your image selections, choose or describe a pose, and confirm consent.'); return; }
      if (!retrying && job?.status === 'succeeded') rememberCompletedResult(job);
      if (!retrying) pendingRequest.current = null;
      if (!retrying) trackPoseEvent('pose_setup_started');
      setJobError(''); setSubmitting(true);
      let stage: 'prepare' | 'session' | 'request' = 'prepare';
      let requestResponded = false;
      try {
        const poseInput = savedForm ? null : customPose?.ready ? customPose.file : choice ? await withDeadline(
          (signal) => selectedPoseBlob(choice, signal), STATUS_TIMEOUT_MS,
        ).catch((error: unknown) => {
          if (error instanceof Error && error.message === 'Request timed out.') throw new Error('Preparing the pose reference timed out. Please try again.');
          throw error;
        }) : null;
        const form = savedForm ?? createPoseForm(brief, photoFile, poseInput);
        let key = keyForRetry;
        stage = 'session';
        if (!retrying) {
          const session = await withDeadline((signal) => api.startSession(signal), STATUS_TIMEOUT_MS);
          if (!session.ok) throw new Error('Could not start a generation session. Please try again later.');
          const sessionBody = await session.json().catch(() => null) as { remaining?: number; dailyOwnerLimit?: number } | null;
          if (sessionBody && typeof sessionBody.remaining === 'number') {
            invalidateQuotaRequest();
            applyTrialQuota(sessionBody.remaining, sessionBody.dailyOwnerLimit);
          }
          key = crypto.randomUUID();
          if (!storeLocalTask(apiMode, { key })) throw new Error('Browser session storage is unavailable; generation cannot be resumed safely.');
        }
        if (!key) throw new Error('The original request key is unavailable.');
        pendingRequest.current = { key, form: savedForm ?? form };
        stage = 'request';
        if (!retrying) trackPoseEvent('pose_generation_attempted');
        const requestKey = key;
        const { response, data } = await withDeadline(async (signal) => {
          const response = retrying ? await retryPoseInput(api, requestKey, savedForm ?? null, form, signal) : await api.create(form, requestKey, signal);
          const rawData = await response.json().catch(() => null);
          const data = (rawData && typeof rawData === 'object' ? rawData : {}) as { id?: string; status?: string; error?: string; billing?: string; remaining?: number; reason?: string };
          requestResponded = true;
          if (!retrying && mounted.current && !signal.aborted) {
            if (response.status >= 400 && response.status < 500) {
              trackPoseEvent('pose_request_4xx', {
                status_code: response.status,
                error_code: normalizePoseErrorCode(data.reason || data.status),
                ...(telemetryAuthState ? { auth_state: telemetryAuthState } : {}),
              });
            } else if (response.status >= 500 && response.status < 600) {
              trackPoseEvent('pose_request_5xx', {
                status_code: response.status,
                error_code: normalizePoseErrorCode(data.reason || data.status),
                ...(telemetryAuthState ? { auth_state: telemetryAuthState } : {}),
              });
            }
          }
          return { response, data };
        }, SUBMIT_TIMEOUT_MS);
        if (!response.ok || !data.id || !data.status || (retrying && data.id !== job.id)) {
          if (retrying && response.status === 409 && !savedForm) pendingRequest.current = { key };
          if (!retrying && !response.ok && [400, 401, 402, 403, 413, 415, 422, 429].includes(response.status)) { pendingRequest.current = null; storeLocalTask(apiMode, null); setPendingRecovery(false); }
          if (apiMode === 'remote' && !retrying && ((response.status === 429 && data.status === 'trial_limit_reached') || (response.status === 402 && data.status === 'credits_required'))) {
            setCreditOffer(response.status === 429 ? 'trial_limit_reached' : 'credits_required');
            setOfferReason(data.reason === 'ip_limit' || data.reason === 'site_limit' ? data.reason : 'owner_limit');
            invalidateQuotaRequest();
            if (typeof data.remaining === 'number') applyTrialQuota(data.remaining);
            else if (response.status === 429) quotaFetchedUtcDay.current = currentUtcDay();
            showCreditOffer();
            return;
          }
          if (apiMode === 'remote' && !retrying && !response.ok && (data.status === POSE_ERROR_CODES.INPUT_STORAGE_FAILED || (typeof data.status === 'string' && TRIAL_NON_COST_FAILURE_SET.has(data.status)))) {
            void refreshQuota({ ignoreCooldown: true, supersede: true });
          }
          if (retrying && !response.ok && response.status >= 400 && response.status < 500) {
            setJobError(response.status === 409 ? 'The input does not match the original request. Reselect the exact same files, pose and instructions, or contact support with the task ID.' : data.error || 'Could not resend the input. Please check it and try again.');
            return;
          }
          throw new Error(data.error || 'Could not start generation.');
        }
        storeLocalTask(apiMode, { id: data.id, key }); setPendingRecovery(false);
        // Re-arm the offer badge only when the workspace accepts a request; the shown
        // event itself fires when the card becomes visible (effect above), so a queued
        // third request cannot report it and a later 429 cannot double-report it.
        offerShownReported.current = false;
        setCreditOffer(null);
        setOfferReason(null);
        invalidateQuotaRequest();
        if (apiMode === 'remote' && !retrying && data.billing === 'credits') { trackPoseEvent('pose_paid_generation_accepted'); setTrialQuota(null); setTrialExhaustedForJob(null); }
        else if (typeof data.remaining === 'number') {
          applyTrialQuota(data.remaining);
          setTrialExhaustedForJob(data.remaining <= 0 ? data.id : null);
        } else setTrialExhaustedForJob(null);
        setJob({ id: data.id, status: data.status === 'input_required' || data.status === 'needs_attention' ? data.status : 'queued' });
      } catch (error) {
        if (!retrying && mounted.current && stage === 'prepare') trackPoseEvent('pose_prepare_failed');
        if (!retrying && mounted.current && stage === 'session') trackPoseEvent('pose_session_setup_failed');
        if (!retrying && mounted.current && stage === 'request' && !requestResponded) {
          const errorCode = error instanceof Error && error.message === 'Request timed out.' ? 'timeout' : 'network_error';
          trackPoseEvent('pose_request_network_error', {
            error_code: errorCode,
            ...(telemetryAuthState ? { auth_state: telemetryAuthState } : {}),
          });
        }
        if (retrying && job) {
          setJob({ id: job.id, status: 'queued' });
          setJobError('The resend status is uncertain. Checking the same task again.');
        } else if (pendingRequest.current) { setPendingRecovery(true); setJobError(`${error instanceof Error ? error.message : 'Connection interrupted.'} The request status is uncertain. Check the previous request before starting another.`); }
        else setJobError(error instanceof Error ? error.message : 'Could not start generation.');
      }
      finally { setSubmitting(false); }
    } finally { submitLock.current = false; }
  }

  function stopTracking() {
    if (!window.confirm('The previous task may still be running or chargeable. Stop tracking it and allow a new request?')) return;
    setJob(null); pendingRequest.current = null; storeLocalTask(apiMode, null); setJobError('');
  }

  async function downloadResult(resultUrl: string, taskId = job?.id) {
    setDownloadError(null);
    setDownloadFallback(false);
    try {
      const resultAddress = taskId && poseResultUrl(apiMode, taskId, resultUrl);
      if (!resultAddress) throw new Error('Invalid result URL.');
      // ?download=1 asks the server for Content-Disposition: attachment, which saves
      // directly on mobile browsers where blob anchors are unreliable; ownership checks
      // and the no-store policy are unchanged.
      const attachment = apiMode === 'remote' ? `${resultAddress}?download=1` : resultAddress;
      const blob = await withDeadline(async (signal) => {
        const response = await fetch(attachment, apiMode === 'remote' ? { cache: 'no-store', credentials: 'same-origin', signal } : { signal });
        if (!response.ok) throw new Error('Download unavailable.');
        return response.blob();
      }, DOWNLOAD_TIMEOUT_MS);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pose-result.${blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png'}`;
      link.click();
      // Mobile browsers can delay reading the blob well past the click; revoking too
      // early yields a zero-byte or failed file, and a revoked URL throws only on access.
      window.setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_FALLBACK_NOTICE_MS);
      trackPoseEvent('pose_result_download_started');
    } catch { if (taskId) { setDownloadError(taskId); setDownloadFallback(true); } }
  }

  return <section className="pg-preview" id="create" aria-labelledby={`${id}-title`} data-clarity-mask="True">
    <div className="pg-preview__intro">
      <p className="pg-preview__eyebrow"><span aria-hidden="true" /> {apiMode === 'remote' ? 'IMAGE GENERATION' : 'CREATIVE WORKSPACE PREVIEW'}</p>
      <Title id={`${id}-title`}>Start with <em>your idea.</em></Title>
      <p>{apiMode === 'remote' ? 'Generate a new pose from your photo and a reference pose, or create a fresh figure from a pose alone. Video is not available yet.' : localReady ? 'Choose a pose and optionally add a photo to try image generation locally. Video is not available yet.' : 'Choose a pose, and optionally add a photo to edit. Image and video generation are not available yet.'}</p>
    </div>
    <div className="pg-preview__workspace">
      <fieldset className="pg-preview__form" disabled={!initialized || submitting || recovering || blockedByJob}>
        {!initialized && <p role="status">Preparing the workspace…</p>}
        <div className="pg-preview__form-heading"><span>YOUR POSE STUDIO</span><span>01 / 02</span></div>
        {inputRequired && <p role="status">{retryKey ? originalForm ? 'The original input is ready to resend with the same request. You can also reselect it below.' : 'Reselect the exact same photo, pose and instructions used for this request, then resend. Changed input will be rejected.' : 'The original request key is unavailable. Contact support with the task ID shown in the result panel.'}</p>}
        {inputRequired && originalForm && retryKey && <button className="pg-preview__remove" type="button" onClick={() => { pendingRequest.current = { key: retryKey }; setJobError(''); setJob((current) => current ? { ...current } : null); }}>Reselect original input</button>}
        <fieldset className="pg-preview__inputs" disabled={pendingRecovery || (inputRequired && !!originalForm)}>
        <fieldset className="pg-preview__modes"><legend>Choose a format</legend><div className="pg-preview__mode-options">
          {(['image', 'video'] as const).map((option) => <label className="pg-preview__mode" key={option}>
            <input type="radio" name={`${id}-mode`} value={option} aria-label={option === 'image' ? 'Image' : 'Video'} checked={mode === option} disabled={pendingRecovery || inputRequired} onChange={() => { cancelExample(); setMode(option); clearFinishedJob(); }} />
            <span>{option === 'image' ? 'Image' : 'Video'}</span>
          </label>)}
        </div></fieldset>
        {mode === 'image' && <div className="pg-preview__image-setup">
          <div className="pg-preview__step-heading"><span>01</span><strong>Your photo <small>optional</small></strong></div>
          <input className="pg-preview__file" id={`${id}-photo`} type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
          <label className="pg-preview__file-label" htmlFor={`${id}-photo`}><strong>{photo ? 'Change your photo' : 'Choose your photo'}</strong><span>{photo ? photoPending ? 'Checking photo…' : photoOrigin === 'example' ? 'AI example selected' : 'Photo selected' : 'Add a photo to edit a specific person; skip it for a new person.'}</span></label>
          <button className="pg-preview__example-button" type="button" disabled={exampleLoading} onClick={() => void chooseExamplePhoto()}>{exampleLoading ? 'Loading example…' : 'Use an AI example photo'}</button>
          {exampleLoading && <button className="pg-preview__remove" type="button" onClick={cancelExample}>Cancel example</button>}
          <p className="pg-preview__example-note">Use a clear photo of one fully clothed adult you have permission to depict. Choose the AI example to try the workflow without uploading your own photo.</p>
          {exampleError && <p className="pg-preview__error" role="alert">{exampleError}</p>}
          {photoNotice && <p className="pg-preview__error" role="alert">{photoNotice}</p>}
          {photoCandidate && <><img hidden alt="" src={photoCandidate.url} onLoad={(event) => {
            const candidate = photoCandidate;
            if (photoCandidateRef.current !== candidate.url) return;
            if (!validPreviewDimensions(event.currentTarget)) {
              cancelPhotoCandidate(); setPhotoNotice('Choose a photo up to 8192 pixels per side and 25 megapixels. Your previous photo is still selected.'); return;
            }
            photoCandidateRef.current = null; setPhotoCandidate(null);
            photoUrlRef.current = candidate.url; setPhoto(candidate.url); setPhotoFile(candidate.file); setPhotoReady(true); setPhotoOrigin(candidate.origin); setError(''); clearFinishedJob();
          }} onError={() => {
            if (photoCandidateRef.current !== photoCandidate.url) return;
            cancelPhotoCandidate(); setPhotoNotice('This image could not be opened. Your previous photo is still selected.');
          }} /><p role="status">Checking the replacement photo…</p><button className="pg-preview__remove" type="button" onClick={cancelPhotoCandidate}>Cancel photo replacement</button></>}
          {photo && <div className="pg-preview__photo-inline"><img src={photo} alt={photoOrigin === 'example' ? 'Selected AI example photo' : 'Your selected photo'} /><span>{photoPending ? 'Checking photo…' : photoOrigin === 'example' ? 'AI-generated example photo' : 'Your selected photo'}</span></div>}
          {photo && <button className="pg-preview__remove" type="button" onClick={removePhoto}>Remove photo</button>}
          {error && <><p className="pg-preview__error" role="alert">{error}</p><button className="pg-preview__remove" type="button" onClick={removePhoto}>Continue without a photo</button></>}
          <div className="pg-preview__step-heading"><span>02</span><strong>Choose a pose</strong></div>
          {quickPoses.length > 0 && <div className="pg-preview__quick-poses" role="group" aria-label="Popular poses">
            {quickPoses.map(({ pose, label, alt }) => <button type="button" className="pg-preview__quick-pose" key={pose.id} aria-label={label} aria-pressed={choice?.id === pose.id && choice.source === pose.source} onClick={() => selectLibraryPose(pose, 'quick')}>
              <PoseThumbnail pose={pose} className="pg-preview__quick-image" alt={alt} /><span>{label}</span>
            </button>)}
          </div>}
          <button className="pg-preview__library-button" type="button" onClick={() => setLibraryOpen(true)}><span><strong>{choice ? choice.name : 'Explore the pose library'}</strong><small>{choice ? 'Change your selected pose' : `${library.length} references to choose from`}</small></span><span aria-hidden="true">↗</span></button>
          {selectedPose?.framing === 'upper-body' && <p className="pg-preview__hint">This reference shows only the upper body. The generated pose and framing may vary.</p>}
          {selectedPose && <button className="pg-preview__remove" type="button" onClick={() => { cancelPoseCandidate(); onChoose(null); setPoseNotice(''); clearFinishedJob(); }}>Remove selected pose</button>}
          <input className="pg-preview__file" id={`${id}-custom-pose`} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseCustomPose} />
          <label className="pg-preview__file-label pg-preview__custom-pose-label" htmlFor={`${id}-custom-pose`}><strong>{customPose ? 'Change your pose reference' : 'Or choose your own pose image'}</strong><span>Use a clothed adult pose and an image you have permission to share.</span></label>
          {poseCandidate && <><img hidden alt="" src={poseCandidate.url} onLoad={(event) => {
            const candidate = poseCandidate;
            if (poseCandidateRef.current !== candidate.url) return;
            if (!validPreviewDimensions(event.currentTarget)) {
              cancelPoseCandidate(); setPoseNotice('Choose a pose image up to 8192 pixels per side and 25 megapixels. Your previous pose is still selected.'); return;
            }
            poseCandidateRef.current = null; setPoseCandidate(null);
            onChoose(null); poseUrlRef.current = candidate.url; setCustomPose({ file: candidate.file, url: candidate.url, ready: true }); setPoseError(''); clearFinishedJob();
          }} onError={() => {
            if (poseCandidateRef.current !== poseCandidate.url) return;
            cancelPoseCandidate(); setPoseNotice('This pose image could not be opened. Your previous pose is still selected.');
          }} /><p role="status">Checking the replacement pose…</p><button className="pg-preview__remove" type="button" onClick={cancelPoseCandidate}>Cancel pose replacement</button></>}
          {customPose && <div className="pg-preview__custom-pose"><img key={customPose.url} src={customPose.url} alt="Your selected pose reference" onLoad={(event) => {
            const image = event.currentTarget, url = customPose.url;
            if (poseUrlRef.current !== url) return;
            if (!validPreviewDimensions(image)) {
              poseUrlRef.current = null; setCustomPose(null); setPoseError('Choose a pose image up to 8192 pixels per side and 25 megapixels.'); return;
            }
            setCustomPose((current) => current?.url === url ? { ...current, ready: true } : current);
          }} onError={() => { if (poseUrlRef.current !== customPose.url) return; poseUrlRef.current = null; setCustomPose(null); setPoseError('This pose image could not be opened. Choose another file.'); }} /><span>{customPose.ready ? 'Your pose reference' : 'Checking pose image…'}</span><button className="pg-preview__remove" type="button" onClick={() => { cancelPoseCandidate(); poseUrlRef.current = null; setCustomPose(null); setPoseError(''); setPoseNotice(''); clearFinishedJob(); }}>Remove pose image</button></div>}
          {poseNotice && <p className="pg-preview__error" role="alert">{poseNotice}</p>}
          {poseError && <><p className="pg-preview__error" role="alert">{poseError}</p><button className="pg-preview__remove" type="button" onClick={() => setPoseError('')}>Continue without a pose image</button></>}
          <p className="pg-preview__privacy">JPG, PNG or WebP · Up to 10 MB · {ready ? 'Files stay in your browser until you generate.' : 'Local preview only.'}</p>
        </div>}
        {mode === 'video' && <fieldset className="pg-preview__sources"><legend>Start your video with</legend>
          {([
            ['text', 'Text', 'Describe a scene and movement'],
            ['pose', 'Pose reference', 'Start from a gallery pose'],
            ['image', 'An image', 'Animate a photo or saved image'],
          ] as const).map(([value, label, hint]) => <label className="pg-preview__source" key={value}><input type="radio" name={`${id}-video-source`} value={value} checked={videoSource === value} onChange={() => setVideoSource(value)} /><span><strong>{label}</strong><small>{hint}</small></span></label>)}
        </fieldset>}
        {mode === 'image' ? <details className="pg-preview__optional"><summary>Describe the pose or add instructions <span>{hasPose ? 'optional' : 'needed if no pose is selected'}</span></summary><label className="sr-only" htmlFor={`${id}-brief`}>Pose instructions</label><textarea id={`${id}-brief`} value={brief} maxLength={2000} onChange={(event) => { setBrief(event.target.value); clearFinishedJob(); }} placeholder={photo ? 'For example: stand with arms crossed; keep the outfit...' : 'Describe the pose, person, clothing and scene...'} rows={3} />{multiPersonHint && <p className="pg-preview__multi-person-hint" role="note">Single-person only: prompts mentioning two people or a couple may be rejected. Rewrite for one person if needed.</p>}</details> : <><label className="pg-preview__label" htmlFor={`${id}-motion`}>Describe the motion <span>YOUR BRIEF</span></label><textarea id={`${id}-motion`} value={motionBrief} maxLength={2000} onChange={(event) => setMotionBrief(event.target.value)} placeholder="Describe the subject, movement and camera..." rows={5} /><p className="pg-preview__hint">{videoSource === 'pose' ? 'Describe how the selected pose should move. Pose guidance depends on the model.' : videoSource === 'image' ? 'Describe how the image should move. It is intended as the starting frame.' : 'Describe the subject, action and camera movement.'}</p></>}
        {mode === 'video' && videoSource === 'pose' && <button className="pg-preview__library-button" type="button" onClick={() => setLibraryOpen(true)}>{choice ? `Change pose: ${choice.name} ↗` : 'Choose a pose from the library ↗'}</button>}
        {mode === 'video' && videoSource === 'image' && <p className="pg-preview__image-hint">Choose an image in the reference panel. You can select a saved generated image from your device. A creations library is not available yet.</p>}
        {mode === 'image' && ready && <label className="pg-preview__consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> <span>I am 18 or older, everyone pictured is an adult, and I have permission to use these images. I agree to send them to the generation provider. See our <a href="/privacy" target="_blank" rel="noreferrer">privacy policy</a>.</span></label>}
        </fieldset>
        <button
          className="pg-preview__generate"
          type="button"
          disabled={paywallActive ? false : (mode !== 'image' || !ready || (inputRequired && !retryKey) || (!pendingRecovery && !originalForm && !validInput) || submitting || recovering || blockedByJob || failedInputLocked)}
          onClick={() => {
            if (paywallActive) {
              trackPoseEvent('pose_credit_offer_clicked');
              openPricing('pose_continuation', { poseId: choice?.id });
              return;
            }
            void generateLocal();
          }}
          aria-describedby={`${id}-unavailable`}
        >{submitting || recovering ? 'Checking…' : pendingRecovery ? 'Check previous request' : inputRequired ? 'Resend original input' : blockedByJob ? 'Generating…' : paywallActive ? 'Get credits to continue' : `Generate ${mode}`} <span aria-hidden="true">↗</span></button>
        <p className="pg-preview__unavailable" id={`${id}-unavailable`}>{mode === 'video' ? 'Video generation is not available yet.' : apiMode === 'remote' ? 'Guests can request up to 3 free images per session each UTC day, subject to shared daily limits. Failed requests may count. Signed-in requests use one credit from a one-time pack, and if no credit is left they may still use the same guest trial.' : localReady ? `Local test: images are sent to Yir using ${modelLabel} when you generate. Maximum provider cost $0.30 per attempt.` : 'Generation is not available here. Your selections are a local preview.'}</p>
        {apiMode === 'remote' && mode === 'image' && ready && trialQuota && <p className="pg-preview__quota" role="status">{`${trialQuota.remaining} / ${trialQuota.limit} free generations left today`}</p>}
        {apiMode === 'remote' && mode === 'image' && ready && !submitting && !recovering && !blockedByJob && !pendingRecovery && (trialDepletedForGuest || creditOffer === 'trial_limit_reached') && <button type="button" className="pg-preview__remove pg-preview__quota-refresh" disabled={checkingQuota} onClick={() => void refreshQuota({ ignoreCooldown: true, manual: true })}>{checkingQuota ? 'Checking daily quota…' : 'Check daily quota again'}</button>}
        {mode === 'image' && ready && !pendingRecovery && !originalForm && !hasPose && !brief.trim() && <p className="pg-preview__hint">Choose a pose or add instructions to continue.</p>}
        {pendingRecovery && <button className="pg-preview__remove pg-preview__recovery-dismiss" type="button" onClick={dismissRecovery}>Start a new request after checking</button>}
        {jobError && <p className="pg-preview__error" role="alert">{jobError}</p>}
        {creditOffer && starter?.kind === 'credits' && <div className="pg-preview__result" role="status">
          <strong>{creditOffer === 'trial_limit_reached' ? offerReason === 'site_limit' ? 'Today’s free allowance is fully used' : 'You’ve used your 3 free generations today' : 'You’re out of credits'}</strong>
          <p>{`Continue now with the Starter pack: ${starter.credits} credits for ${formatPrice(starter)} (${formatUnitPrice(starter)}, never expire, no subscription).${trialQuota || creditOffer === 'trial_limit_reached' ? ' Free generations reset at 00:00 UTC.' : ''}`}</p>
          <button type="button" className="pg-preview__download" onClick={() => {
            trackPoseEvent('pose_credit_offer_clicked');
            openPricing('pose_continuation', { poseId: choice?.id });
          }}>{`Get ${starter.credits} generations for ${formatPrice(starter)}`}</button>
          {creditOffer === 'credits_required' && authState === 'signed_in' && <button type="button" className="pg-preview__remove" onClick={() => setCreditOffer(null)}>Already added credits? Try generating again</button>}
        </div>}
      </fieldset>
      <div className="pg-preview__sample">
        <div className="pg-preview__sample-heading"><span>YOUR PREVIEW</span><span>02 / 02</span></div>
        {job && isPoseJobPending(job.status) && jobError && <button className="pg-preview__remove pg-preview__recovery-dismiss" type="button" onClick={stopTracking}>Stop tracking this request</button>}
        {mode === 'image' ? <div className="pg-preview__visual">
          <div className="pg-preview__visual-copy"><span>{hasResult ? 'YOUR RESULT' : photo ? photoOrigin === 'example' ? 'AI EXAMPLE PHOTO' : 'YOUR PHOTO' : hasPose ? 'POSE REFERENCE' : 'EXAMPLE POSE EDIT'}</span><h3>{hasResult ? 'Your image is ready.' : photo ? photoPending ? 'Checking your photo…' : photoOrigin === 'example' ? 'Example photo is ready.' : 'Your photo is ready.' : hasPose ? 'Your pose is ready.' : 'See a pose change.'}</h3><p>{hasResult ? 'Review your result and download it below. See our privacy policy for processing details.' : photoPending ? 'Checking the photo before generation.' : photo && hasPose ? 'Ready to create with your selected pose.' : photo ? 'Choose a pose or add instructions to continue.' : hasPose ? 'Use this pose to create a new person, or add your photo.' : 'A seated AI-generated figure changed to a standing pose with this tool. Results may vary.'}</p>{!hasResult && !photo && !hasPose && <div className="pg-preview__example-before"><img src="/pose-edit-before.webp" alt="Original AI-generated figure seated on a chair" width="798" height="1100" loading="lazy" /><span>Before · AI-generated</span></div>}{!hasResult && <div className="pg-preview__visual-pose"><span>YOUR POSE</span><strong>{poseLabel ?? 'Choose a pose'}</strong></div>}</div>
          <div className="pg-preview__visual-card"><div className="pg-preview__visual-image">{hasResult ? previewFailed ? <div className="pg-preview__result-error"><p role="alert">The preview could not be loaded. Retry it or download the result below.</p><button className="pg-preview__example-button" type="button" onClick={() => { setFailedResultUrl(null); setPreviewAttempt((value) => value + 1); }}>Retry preview</button></div> : <img key={`${resultUrl}-${previewAttempt}`} src={resultUrl!} crossOrigin="anonymous" alt="Your generated pose image" onError={() => setFailedResultUrl(resultUrl)} /> : photo ? <img key={photo} src={photo} alt={photoOrigin === 'example' ? 'AI-generated example photo' : 'Your photo'} onLoad={(event) => photoLoaded(photo, event.currentTarget)} onError={() => photoFailed(photo)} /> : customPose?.ready ? <img src={customPose.url} alt="Your selected pose reference" /> : selectedPose ? <div role="img" aria-label={`Selected pose: ${selectedPose.name}`} style={poseCropStyle(selectedPose)} /> : <img src="/pose-edit-after.webp" alt="Generated result: the same figure standing" width="800" height="1067" loading="lazy" />}</div><strong>{hasResult ? 'Generated image' : photo ? photoOrigin === 'example' ? 'AI-generated example photo' : 'Your photo' : hasPose ? 'Selected pose reference' : 'After · AI-generated'}</strong><small>{hasResult ? 'Review the pose and details before using it.' : photo ? 'Not a generated result' : hasPose ? 'Reference only · not a generated result' : 'Generated with AI Pose Gallery'}</small></div>
          {photo && !hasResult && hasPose && <div className="pg-preview__pose-thumb" aria-label="Selected pose preview">{customPose?.ready ? <img src={customPose.url} alt="Your selected pose reference" /> : selectedPose && <div role="img" aria-label={`Selected pose: ${selectedPose.name}`} style={poseCropStyle(selectedPose)} />}</div>}
        </div> : <><div className="pg-preview__guide"><div><span>HOW IT WORKS</span><h3>Imagine a little motion.</h3><p>Describe a scene or use an image as your starting point.</p></div></div>
        <div className="pg-preview__references">
          {videoSource === 'pose' && <div><span className="pg-preview__reference-label">POSE REFERENCE</span><div className="pg-preview__reference-frame">
            {choice ? <div className="pg-preview__chosen-pose" role="img" aria-label={`Selected pose: ${choice.name}`} style={poseCropStyle(choice)} /> : <p>Choose a pose from the gallery.</p>}
          </div><strong>{choice?.name ?? 'No pose selected'}</strong></div>}
          {videoSource === 'image' && <div><span className="pg-preview__reference-label">STARTING IMAGE</span><div className="pg-preview__reference-frame">
            {photo ? <img key={photo} src={photo} alt="Your locally selected reference" onLoad={(event) => photoLoaded(photo, event.currentTarget)} onError={() => photoFailed(photo)} /> : <p>Your image preview appears here.</p>}
          </div>{mode === 'video' && <><input id={`${id}-photo`} type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} /><label className="pg-preview__upload" htmlFor={`${id}-photo`}>{photo ? 'Change image' : 'Choose an image'}</label>{photo && <button className="pg-preview__remove" type="button" onClick={removePhoto}>Remove</button>}</>}</div>}
          {mode === 'video' && videoSource === 'text' && <div className="pg-preview__text-start"><span className="pg-preview__reference-label">TEXT TO VIDEO</span><p>Describe your idea on the left. No reference image is needed.</p></div>}
        </div>
        {mode === 'video' && videoSource === 'image' && <p className="pg-preview__privacy">JPEG, PNG or WebP, up to 10 MB. Your file stays in this browser and is not uploaded. Use an image you have permission to use.</p>}
        {mode === 'video' && videoSource === 'image' && error && <p className="pg-preview__error" role="alert">{error}</p>}
        </>}
        <div className="pg-preview__result" aria-live="polite"><strong>{inputRequired ? 'Input needed' : job?.status === 'needs_attention' ? 'Task needs attention' : job?.status === 'unknown' ? 'Checking your request…' : job && isPoseJobPending(job.status) ? 'Generating your image…' : hasResult ? 'Your image is ready' : job?.status === 'succeeded' ? 'Result unavailable' : job?.status === 'failed' ? 'Generation failed' : 'Your result'}</strong><p>{inputRequired ? 'Resend the original input to continue this task.' : job?.status === 'needs_attention' ? 'Check the status again later or contact support with this task ID. Do not start a duplicate request while the outcome is uncertain.' : job?.status === 'unknown' ? 'The task status is uncertain. We will keep checking the same request.' : job?.status === 'failed' ? job.error || 'Please try again later.' : hasResult ? 'Download your image or try another pose.' : job?.status === 'succeeded' ? 'The result could not be displayed. Please check again later.' : ready && mode === 'image' ? 'Your generated image will appear here.' : 'Generated images and videos will appear here once generation is available.'}</p>{job?.status === 'failed' && <><p>Change your prompt, pose, or photo to unlock generation. Starting another generation is a separate request; for signed-in users it uses 1 credit.</p><p>Task ID: {job.id}</p></>}{(inputRequired || job?.status === 'needs_attention') && job && <p>Task ID: {job.id}</p>}{hasResult && job?.resultUrl && <button type="button" className="pg-preview__download" onClick={() => void downloadResult(job.resultUrl!)}>Download image ↓</button>}{job?.status === 'succeeded' && !hasResult && <button type="button" className="pg-preview__download" onClick={() => setJob({ id: job.id, status: 'queued' })}>Check result again</button>}{job?.status === 'needs_attention' && <button type="button" className="pg-preview__download" onClick={() => setJob({ id: job.id, status: 'queued' })}>Check status again</button>}{job && downloadError === job.id && <p className="pg-preview__error" role="alert">Could not download the result. Check your connection or session and try again.</p>}{job && downloadError === job.id && downloadFallback && job.resultUrl && <button type="button" className="pg-preview__download" onClick={() => { const fallbackUrl = job.resultUrl; if (fallbackUrl) window.open(`${fallbackUrl}${fallbackUrl.includes('?') ? '&' : '?'}download=1`, '_blank', 'noopener'); }}>Open the download link in a new tab ↑</button>}{trialExhausted && !creditOffer && starter?.kind === 'credits' && <div className="pg-preview__offer"><strong>You’ve used your 3 free generations today</strong><p>{`The next image needs a credit. Continue now with the Starter pack: ${starter.credits} credits for ${formatPrice(starter)} (${formatUnitPrice(starter)}, never expire, no subscription). Free generations reset at 00:00 UTC.`}</p><button type="button" className="pg-preview__download" onClick={() => { trackPoseEvent('pose_credit_offer_clicked'); openPricing('pose_continuation', { poseId: choice?.id }); }}>{`Get ${starter.credits} generations for ${formatPrice(starter)}`}</button></div>}</div>
        {hasResult && <button type="button" className="pg-preview__library-button" onClick={() => {
          trackPoseEvent('pose_continue_clicked');
          setLibraryOpen(true);
        }}>{photoFile ? 'Keep this photo and try another pose' : 'Try another pose'}</button>}
        {previousResult && previousResult.id !== job?.id && <div className="pg-preview__result"><strong>Previous result</strong><p>Available in this tab while your session and the result remain valid. Download it before they expire.</p><button type="button" className="pg-preview__download" onClick={() => void downloadResult(previousResult.resultUrl, previousResult.id)}>Download previous result ↓</button>{downloadError === previousResult.id && <p className="pg-preview__error" role="alert">Could not download the result. Check your connection or session and try again.</p>}</div>}
      </div>
    </div>
    <dialog className="pg-library" ref={libraryDialog} aria-labelledby={`${id}-library-title`} onClose={() => setLibraryOpen(false)} onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); if (event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) setLibraryOpen(false); }}>
      <div className="pg-library__header"><div><p>THE POSE LIBRARY</p><h2 id={`${id}-library-title`}>Find your next pose.</h2><span>Choose a reference to bring into your studio.</span></div><button type="button" className="pg-library__close" onClick={() => setLibraryOpen(false)} aria-label="Close pose library">×</button></div>
      <label className="pg-library__search"><span className="sr-only">Search pose library</span><input type="search" placeholder="Search poses..." value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)} /></label>
      <div className="pg-library__filters" aria-label="Filter pose series">{librarySeriesList.map((series) => <button type="button" key={series} aria-pressed={librarySeries === series} onClick={() => setLibrarySeries(series)}>{series}</button>)}</div>
      <div className="pg-library__filters" aria-label="Filter pose category">{libraryCategories.map((category) => <button type="button" key={category} aria-pressed={libraryCategory === category} onClick={() => setLibraryCategory(category)}>{category === 'All' ? 'All poses' : category}</button>)}</div>
      <p className="pg-library__count" aria-live="polite">{matches.length} {matches.length === 1 ? 'pose' : 'poses'}</p>
      {libraryOpen && (matches.length ? <div className="pg-library__grid">{matches.map((pose) => <button type="button" key={pose.id} className="pg-library__pose" aria-pressed={choice?.id === pose.id && choice.source === pose.source} onClick={() => selectLibraryPose(pose, 'library')}><PoseThumbnail pose={pose} className="pg-library__image" alt={pose.alt || pose.prompt || pose.name} /><strong>{pose.name}</strong><small>{pose.category}</small></button>)}</div> : <p className="pg-library__empty">No poses found. Try another search or filter.</p>)}
    </dialog>
  </section>;
}
