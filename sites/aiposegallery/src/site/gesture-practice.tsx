import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent } from 'react';
import { choosePracticeImages } from './gesture-local-images';
import { trackPoseEvent } from '../lib/pose-analytics';
import { POSE_CATEGORIES, type PoseView } from './pose-library';
import { UPPER_DETAIL_SCALE, upperBodyDetailAlt } from './pose-figure';
import { alternatePracticePose, practicePoses, posesForPracticeCategory } from './gesture-practice-sets';
import { classPracticeIntervals, classPracticePhase, startSession, updateSession, type GestureSession } from './gesture-session';
import { createGestureSound } from './gesture-sound';
import './gesture-practice.css';

const durations = [20, 30, 40, 60, 120, 300];
const counts = [5, 10, 20, 0];
const firstStandingSet = ['neutral-stance', 'weight-shift', 'standing-arms-crossed'];
const standingIntervalMs = 60_000;

/** Shuffle only on user action, never during server rendering. */
function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

function displayTime(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function classModeSummary(count: number) {
  if (!count) return 'Choose a pose set to see its class schedule.';
  const intervals = classPracticeIntervals(count);
  const blocks = [
    { duration: 30_000, label: '30 sec' },
    { duration: 60_000, label: '1 min' },
    { duration: 120_000, label: '2 min' },
  ].map(({ duration, label }) => {
    const poses = intervals.filter((interval) => interval === duration).length;
    return poses ? `${poses} × ${label}` : null;
  }).filter((block): block is string => block !== null);
  const total = intervals.reduce((sum, interval) => sum + interval, 0);
  return `Shorter intervals come first, followed by longer structure and silhouette studies: ${blocks.join(', ')} (${displayTime(total)} total).`;
}

export function GesturePractice({ initialCategory = 'all', initialMode = 'uniform', initialPoseId, initialView, standingQuickSet = false }: { initialCategory?: string; initialMode?: 'uniform' | 'class'; initialPoseId?: string; initialView?: PoseView; standingQuickSet?: boolean }) {
  const alternate = initialCategory === 'selected' ? alternatePracticePose(initialPoseId, initialView) : undefined;
  const catalog = alternate ? [...practicePoses, alternate] : practicePoses;
  const initialPose = initialCategory === 'selected' ? alternate ?? practicePoses.find((pose) => pose.id === initialPoseId) : undefined;
  const [interactive, setInteractive] = useState(false);
  const [category, setCategory] = useState(initialCategory);
  const [mode, setMode] = useState<'uniform' | 'class'>(initialMode);
  const [seconds, setSeconds] = useState(60);
  const [customSeconds, setCustomSeconds] = useState('90');
  const [count, setCount] = useState(initialPose ? 0 : 10);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => initialPose ? [initialPose.id] : []);
  const [pickerOpen, setPickerOpen] = useState(!initialPose);
  const [pickerCategory, setPickerCategory] = useState('all');
  const [session, setSession] = useState<GestureSession | null>(null);
  const [sessionHasUpperView, setSessionHasUpperView] = useState(false);
  const [showUpperDetail, setShowUpperDetail] = useState(false);
  const [mirrored, setMirrored] = useState(false);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenMessage, setFullscreenMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [localPoses, setLocalPoses] = useState<Array<{ id: string; name: string; category: string; male: boolean; source: string; alt: string; detail: null; nativeUpperDetail: false }>>([]);
  const [localMessage, setLocalMessage] = useState('');
  const [soundStatus, setSoundStatus] = useState<'off' | 'enabling' | 'on' | 'unavailable'>('off');
  const sound = useRef<ReturnType<typeof createGestureSound> | null>(null);
  const soundAttempt = useRef(0);
  const soundTimeout = useRef<number | null>(null);
  const lastSoundEvent = useRef(0);
  const localUrls = useRef<string[]>([]);
  const practiceRef = useRef<HTMLElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const completionReported = useRef(false);
  const selectedPoses = catalog.filter((pose) => selectedIds.includes(pose.id));
  const available = category === 'your-images' ? localPoses : category === 'selected' ? selectedPoses : posesForPracticeCategory(category, selectedIds);
  const pickerPoses = posesForPracticeCategory(pickerCategory);
  const visiblePickerPoses = alternate && pickerPoses.some((pose) => pose.id === initialPoseId) ? [...pickerPoses, alternate] : pickerPoses;
  const plannedCount = Math.min(count || available.length, available.length);
  const customDuration = /^\d+$/.test(customSeconds) ? Number(customSeconds) : NaN;
  const timePerPose = seconds === 0 ? customDuration : seconds;
  const validDuration = Number.isInteger(timePerPose) && timePerPose >= 10 && timePerPose <= 1800;
  const practicePhase = session?.intervalsMs ? classPracticePhase(session.index, session.ids.length) : null;
  const pose = session ? [...catalog, ...localPoses].find((p) => p.id === session.ids[session.index]) : undefined;
  const update = (action: Parameters<typeof updateSession>[1]) => setSession((current) => current ? updateSession(current, action) : current);

  useEffect(() => { setInteractive(true); return () => { localUrls.current.forEach((url) => URL.revokeObjectURL(url)); }; }, []);
  useEffect(() => () => {
    soundAttempt.current++;
    if (soundTimeout.current !== null) window.clearTimeout(soundTimeout.current);
    sound.current?.close(); sound.current = null;
  }, []);
  useEffect(() => {
    setFullscreenAvailable(Boolean(document.fullscreenEnabled));
    const syncFullscreen = () => setFullscreen(Boolean(playerRef.current && document.fullscreenElement === playerRef.current));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);
  useEffect(() => {
    if (session?.phase !== 'running') return;
    const timer = window.setInterval(() => setSession((current) => current ? updateSession(current, { type: 'tick', now: Date.now() }) : current), 250);
    return () => window.clearInterval(timer);
  }, [session?.phase]);
  useEffect(() => {
    const pauseWhenHidden = () => { if (document.hidden) setSession((current) => current ? updateSession(current, { type: 'pause', now: Date.now() }) : current); };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden);
  }, []);
  useEffect(() => { if (session) practiceRef.current?.scrollIntoView({ block: 'start' }); }, [!!session]);
  useEffect(() => { if (session && session.phase !== 'complete') playerRef.current?.focus?.({ preventScroll: true }); }, [!!session, session?.phase === 'complete']);
  useEffect(() => {
    if (session?.phase !== 'complete' || session.durationMs === null || completionReported.current) return;
    if (standingQuickSet && session.completedPoseIds.length !== session.ids.length) return;
    completionReported.current = true;
    trackPoseEvent(standingQuickSet ? 'gesture_standing_quick_completed' : 'gesture_practice_completed');
  }, [session, standingQuickSet]);
  useEffect(() => {
    if (!session) { lastSoundEvent.current = 0; return; }
    if (session.autoAdvanceCount < lastSoundEvent.current) lastSoundEvent.current = session.autoAdvanceCount;
    if (session.autoAdvanceCount <= lastSoundEvent.current) return;
    lastSoundEvent.current = session.autoAdvanceCount;
    if (soundStatus !== 'on' || document.hidden) return;
    try { sound.current?.play(); }
    catch { sound.current?.close(); sound.current = null; setSoundStatus('unavailable'); }
  }, [session?.autoAdvanceCount, soundStatus]);

  function changeSound(enabled: boolean) {
    const attempt = ++soundAttempt.current;
    if (soundTimeout.current !== null) window.clearTimeout(soundTimeout.current);
    soundTimeout.current = null;
    sound.current?.close(); sound.current = null;
    if (!enabled) { setSoundStatus('off'); return; }
    try {
      const cue = createGestureSound();
      sound.current = cue; setSoundStatus('enabling');
      soundTimeout.current = window.setTimeout(() => {
        if (soundAttempt.current !== attempt) return;
        soundAttempt.current++; soundTimeout.current = null;
        cue.close(); if (sound.current === cue) sound.current = null;
        setSoundStatus('unavailable');
      }, 5000);
      void cue.enable().then(() => {
        if (soundAttempt.current !== attempt) return;
        if (soundTimeout.current !== null) window.clearTimeout(soundTimeout.current);
        soundTimeout.current = null; setSoundStatus('on');
      }).catch(() => {
        if (soundAttempt.current !== attempt) return;
        if (soundTimeout.current !== null) window.clearTimeout(soundTimeout.current);
        soundTimeout.current = null; cue.close(); if (sound.current === cue) sound.current = null;
        setSoundStatus('unavailable');
      });
    } catch { setSoundStatus('unavailable'); }
  }

  function selectLocalImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!files.length) return;
    const { accepted, rejected } = choosePracticeImages(files);
    if (!accepted.length) {
      setLocalMessage('No usable images selected. Choose up to 30 JPEG, PNG or WebP files, each no larger than 10 MB and 50 MB total.');
      return;
    }
    const next = accepted.map((file, index) => ({ id: `local-practice-${index}`, name: `Your image ${index + 1}`, category: 'Your images', male: false, source: URL.createObjectURL(file), alt: `Your reference image ${index + 1}`, detail: null, nativeUpperDetail: false as const }));
    localUrls.current.forEach((url) => URL.revokeObjectURL(url));
    localUrls.current = next.map((item) => item.source);
    setLocalPoses(next);
    setCategory('your-images');
    setLocalMessage(`${next.length} ${next.length === 1 ? 'image' : 'images'} ready.${rejected ? ` ${rejected} skipped; use JPEG, PNG or WebP, up to 30 files, 10 MB each and 50 MB total.` : ''}`);
  }

  function start() {
    if (!available.length || (mode === 'uniform' && !validDuration)) return;
    const choices = shuffled(available.map((p) => p.id)).slice(0, count || available.length);
    const intervals = mode === 'class' ? classPracticeIntervals(choices.length) : undefined;
    setRetry(0);
    setMirrored(false);
    setFullscreenMessage('');
    const upperView = category === 'Upper body' || (category === 'selected' && available.length === 1 && available[0]?.category === 'Upper body');
    setSessionHasUpperView(upperView);
    setShowUpperDetail(upperView);
    completionReported.current = false;
    trackPoseEvent('gesture_practice_started');
    if (category === 'selected') trackPoseEvent('gesture_selected_set_started');
    setSession(startSession(choices, intervals ? null : timePerPose * 1000, intervals));
  }

  function startStandingSet() {
    const pool = posesForPracticeCategory('Standing');
    const unused = pool.map((item) => item.id).filter((id) => !session?.ids.includes(id));
    const ids = session && unused.length >= firstStandingSet.length
      ? shuffled(unused).slice(0, firstStandingSet.length)
      : firstStandingSet;
    if (ids.some((id) => !pool.some((item) => item.id === id))) return;
    if (session && session.completedPoseIds.length === session.ids.length) trackPoseEvent('gesture_standing_quick_repeated');
    setRetry(0);
    setMirrored(false);
    setFullscreenMessage('');
    completionReported.current = false;
    trackPoseEvent('gesture_standing_quick_started');
    setSession(startSession(ids, standingIntervalMs));
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function startRandom() {
    if (!available.length) return;
    setRetry(0);
    setMirrored(false);
    setFullscreenMessage('');
    const upperView = category === 'Upper body' || (category === 'selected' && available.length === 1 && available[0]?.category === 'Upper body');
    setSessionHasUpperView(upperView);
    setShowUpperDetail(upperView);
    completionReported.current = false;
    trackPoseEvent('random_pose_started');
    setSession(startSession(shuffled(available.map((item) => item.id)), null));
  }

  async function toggleFullscreen() {
    setFullscreenMessage('');
    try {
      if (document.fullscreenElement === playerRef.current) await document.exitFullscreen();
      else if (playerRef.current?.requestFullscreen) await playerRef.current.requestFullscreen();
      else throw new Error('Fullscreen unavailable');
    } catch {
      setFullscreenMessage('Full screen could not be opened or closed. Continue practising in this view.');
    }
  }

  function handlePlayerKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!session || event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
    if (event.key === ' ' && (session.phase === 'running' || session.phase === 'paused')) {
      event.preventDefault();
      update({ type: session.phase === 'running' ? 'pause' : 'resume', now: Date.now() });
    } else if (event.key === 'ArrowRight') {
      event.preventDefault(); update({ type: 'next' });
    } else if (event.key === 'ArrowLeft' && session.index > 0) {
      event.preventDefault(); update({ type: 'previous' });
    }
  }

  const soundControl = <div className="gesture__sound">
    <label><input type="checkbox" checked={soundStatus === 'on'} disabled={!interactive || soundStatus === 'enabling'} onChange={(event) => changeSound(event.target.checked)} /> Sound when a timed pose ends</label>
    {soundStatus === 'enabling' && <p role="status">Enabling sound…</p>}
    {soundStatus === 'unavailable' && <p role="status">Sound is unavailable. Practice continues silently; you can try enabling it again.</p>}
  </div>;

  return <section ref={practiceRef} className="gesture" aria-label="Drawing practice" data-clarity-mask="True">
    {!session && standingQuickSet ? <div className="gesture__setup">
      <div><h2>3-minute standing practice</h2><p>Sketch three standing poses, one minute each. Start with a neutral stance, look at how the weight shifts, then sketch a pose with crossed arms.</p></div>
      <div className="gesture__settings">
        <button type="button" className="gesture__primary" disabled={!interactive} onClick={startStandingSet}>Start 3-minute practice</button>
        <a href="/gesture-drawing?set=standing#practice">Choose your own time and poses</a>
        {soundControl}
      </div>
    </div> : !session ? <div className="gesture__setup">
      <div><p className="gesture__eyebrow">DRAWING PRACTICE</p><h2>Make time to draw.</h2><p>Choose same-time practice, a progressive class-mode session, or random poses without a timer.</p></div>
      <div className="gesture__settings">
        <label>Pose category<select disabled={!interactive} value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">All poses</option><option value="selected">Choose individual poses</option><option value="Female references">Female reference collection</option><option value="Male references">Male reference collection</option><option value="your-images">Your images</option>{POSE_CATEGORIES.map((c) => <option key={c.slug} value={c.category}>{c.category}</option>)}</select></label>
        {category === 'Upper body' && <p>Full-body images start as cropped upper-body details; original upper-body images are shown in full.</p>}
        {category === 'selected' && <div className="gesture__picker">
          <div className="gesture__picker-heading"><p aria-live="polite">{selectedIds.length} selected{selectedPoses.length ? `: ${selectedPoses.slice(0, 3).map((pose) => pose.name).join(', ')}${selectedPoses.length > 3 ? ` and ${selectedPoses.length - 3} more` : ''}` : '.'}</p><button type="button" aria-expanded={pickerOpen} onClick={() => setPickerOpen((open) => !open)}>{pickerOpen ? 'Hide poses' : 'Change poses'}</button></div>
          {category === 'selected' && available.length === 1 && available[0]?.category === 'Upper body' && <p>{available[0].nativeUpperDetail ? 'This original image is already framed as an upper-body study.' : 'Practice starts with an upper-body detail cropped from the full image. You can switch views during the session.'}</p>}
          {pickerOpen && <><label>Show poses<select value={pickerCategory} onChange={(event) => setPickerCategory(event.target.value)}><option value="all">All poses</option><option value="Female references">Female reference collection</option><option value="Male references">Male reference collection</option>{POSE_CATEGORIES.map((c) => <option key={c.slug} value={c.category}>{c.category}</option>)}</select></label>
          <button type="button" onClick={() => setSelectedIds([])} disabled={!selectedIds.length}>Clear selection</button>
          <div className="gesture__picker-grid" role="group" aria-label="Choose poses for practice">
            {visiblePickerPoses.map((item) => <label className="gesture__picker-item" key={item.id}>
              <img src={item.source} srcSet={item.thumbnailSource?.replace('/thumb/', '/') === item.source ? `${item.thumbnailSource} 480w, ${item.source} ${item.sourceWidth}w` : undefined} sizes="(max-width: 600px) 50vw, 200px" width={item.sourceWidth} height={item.sourceHeight} alt="" loading="lazy" decoding="async" />
              <span><input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleSelected(item.id)} /> {item.name}</span>
            </label>)}
          </div></>}
        </div>}
        {category === 'your-images' && <div className="gesture__local">
          <label>Choose your reference images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectLocalImages} /></label>
          <p>Choose up to 30 JPEG, PNG or WebP images, 10 MB each and 50 MB total. Images stay in this browser tab. Refreshing or replacing your selection clears them.</p>
          {localMessage && <p role="status">{localMessage}</p>}
        </div>}
        <button type="button" className="gesture__random" onClick={startRandom} disabled={!interactive || !available.length}>Show a random pose · no timer</button>
        <p>Random mode shuffles all {available.length} {available.length === 1 ? 'image' : 'images'} in the chosen set. No new image is generated.</p>
        <label>Practice mode<select disabled={!interactive} value={mode} onChange={(event) => setMode(event.target.value as 'uniform' | 'class')}><option value="uniform">Same time per pose</option><option value="class">Class mode · shorter to longer</option></select></label>
        {soundControl}
        {mode === 'uniform' ? <><label>Time per pose<select disabled={!interactive} value={seconds} onChange={(event) => setSeconds(Number(event.target.value))}>{durations.map((s) => <option key={s} value={s}>{s < 60 ? `${s} seconds` : `${s / 60} ${s === 60 ? 'minute' : 'minutes'}`}</option>)}<option value={0}>Custom time</option></select></label>{seconds === 0 && <label>Custom time in seconds<input aria-label="Custom time per pose in seconds" aria-invalid={!validDuration} type="number" inputMode="numeric" min={10} max={1800} step={1} value={customSeconds} onChange={(event) => setCustomSeconds(event.target.value)} /><span>Enter a whole number from 10 to 1,800 seconds.</span></label>}</> : <p>{classModeSummary(plannedCount)}</p>}
        <label>Number of poses<select disabled={!interactive} value={count} onChange={(event) => setCount(Number(event.target.value))}>{counts.map((n) => <option key={n} value={n}>{n ? `${n} poses` : 'All available'}</option>)}</select></label>
        <p>{available.length} {available.length === 1 ? 'pose' : 'poses'} available in this set. {available.length === 0 ? category === 'selected' ? 'Choose poses to start.' : 'Choose images to start.' : available.length === 1 ? 'This session will use this pose.' : count > available.length ? `This session will use all ${available.length} in a random order.` : 'Poses appear in a random order.'}</p>
        <button type="button" className="gesture__primary" onClick={start} disabled={!interactive || !available.length || (mode === 'uniform' && !validDuration)}>Start practice</button>
      </div>
    </div> : session.phase === 'complete' && standingQuickSet ? <div className="gesture__complete">
      <h2 role="status">{session.completedPoseIds.length === session.ids.length ? 'Standing practice complete' : 'End of the standing set'}</h2>
      <p>Completed {session.completedPoseIds.length} of {session.ids.length} one-minute sketches.</p>
      <div className="gesture__complete-actions">
        <button type="button" className="gesture__primary" onClick={startStandingSet}>Practise another set</button>
        <a href="/poses/category/standing">View standing references</a>
      </div>
      {session.completedPoseIds.length > 0 && <div className="gesture__complete-actions" aria-label="Try a practised pose in the studio">
        {session.completedPoseIds.map((id) => <a key={id} href={`/pose-generator?pose=${encodeURIComponent(id)}#create`} onClick={() => trackPoseEvent('pose_generator_from_practice')}>{`Use ${catalog.find((item) => item.id === id)?.name ?? 'this pose'} with your photo`}</a>)}
      </div>}
    </div> : session.phase === 'complete' ? <div className="gesture__complete" role="status"><p className="gesture__eyebrow">SET COMPLETE</p><h2>End of the set.</h2><p>You reached the end of your {session.ids.length}-pose set. Skipped or unavailable images count toward the set.</p><div className="gesture__complete-actions"><button type="button" className="gesture__primary" onClick={() => setSession(null)}>Set up another session</button><button type="button" onClick={() => update({ type: 'previous' })}>Review last pose</button>{session.durationMs === null && <button type="button" onClick={startRandom}>Shuffle again</button>}</div>{session.durationMs !== null && <p className="gesture__note">Reviewing restarts the timer for that pose.</p>}</div> : pose && <div ref={playerRef} className="gesture__player" role="region" aria-label="Drawing practice player" aria-describedby="gesture-keyboard-help" tabIndex={0} onKeyDown={handlePlayerKey}>
      <div className="gesture__player-top"><div><p className="gesture__eyebrow">POSE {session.index + 1} OF {session.ids.length}{practicePhase ? ` · ${practicePhase}` : ''}</p><h2>{pose.name}</h2><p>{pose.detail ? <>AI-generated reference · {pose.male ? 'Male references · ' : ''}{pose.category}</> : 'Your reference image'}</p></div>{session.durationMs === null ? <span className="gesture__untimed">No timer</span> : <div className="gesture__clock" aria-label={`${displayTime(session.remainingMs)} remaining`}>{displayTime(session.remainingMs)}</div>}</div>
      <div className="gesture__stage">
        {session.phase !== 'error' && <span className={`gesture__image-frame${sessionHasUpperView && showUpperDetail && !pose.nativeUpperDetail ? ' gesture__image-frame--upper-detail' : ''}${mirrored ? ' gesture__image-frame--mirrored' : ''}`} style={{ '--gesture-detail-scale': UPPER_DETAIL_SCALE } as CSSProperties}><img key={`${pose.id}-${retry}`} src={pose.source} alt={sessionHasUpperView && showUpperDetail && !pose.nativeUpperDetail ? upperBodyDetailAlt(pose.name) : pose.alt} onLoad={() => update({ type: 'loaded', id: pose.id, now: Date.now(), hidden: document.hidden })} onError={() => update({ type: 'failed', id: pose.id })} /></span>}
        {session.phase === 'loading' && <p className="gesture__stage-message" role="status">{session.durationMs === null ? 'Loading pose…' : 'Loading pose… The timer starts when it is ready.'}</p>}
        {session.phase === 'error' && <div className="gesture__stage-message" role="alert"><p>This image could not be loaded.</p><button type="button" onClick={() => { setRetry((n) => n + 1); update({ type: 'retry' }); }}>Try again</button> <button type="button" onClick={() => update({ type: 'next' })}>Skip pose</button></div>}
      </div>
      {sessionHasUpperView && (pose.nativeUpperDetail ? <p className="gesture__note">This original image is already framed as an upper-body study; no full-body version is available.</p> : <div className="gesture__view-switch" role="group" aria-label="Practice image view"><button type="button" aria-pressed={showUpperDetail} onClick={() => setShowUpperDetail(true)}>Upper-body detail</button><button type="button" aria-pressed={!showUpperDetail} onClick={() => setShowUpperDetail(false)}>Full image</button><span>Detail is cropped from the full image.</span></div>)}
      <div className="gesture__view-switch" role="group" aria-label="Reference view tools"><button type="button" aria-pressed={mirrored} onClick={() => setMirrored((value) => !value)}>Mirror image</button>{fullscreenAvailable && <button type="button" onClick={toggleFullscreen}>{fullscreen ? 'Exit full screen' : 'Full screen'}</button>}</div>
      {soundControl}
      {fullscreenMessage && <p className="gesture__note" role="status">{fullscreenMessage}</p>}
      <div className="gesture__controls">
        {session.phase === 'running' && <button type="button" className="gesture__primary" onClick={() => update({ type: 'pause', now: Date.now() })}>Pause</button>}
        {session.phase === 'paused' && <button type="button" className="gesture__primary" onClick={() => update({ type: 'resume', now: Date.now() })}>Resume</button>}
        <button type="button" disabled={session.index === 0} onClick={() => update({ type: 'previous' })}>Previous pose</button>
        <button type="button" onClick={() => update({ type: 'next' })}>Next pose</button>
        <button type="button" onClick={() => setSession(null)}>End session</button>
        {pose.detail && <a href={pose.detail} target="_blank" rel="noreferrer">Open pose reference ↗</a>}
      </div>
      {session.phase === 'paused' && <p className="gesture__note" role="status">Paused. The timer also pauses when you leave this tab.</p>}
      <p className="gesture__note">{session.durationMs === null ? 'The pose stays until you choose Next. Each pose appears once in this set.' : 'Previous pose restarts its timer.'}</p>
      <p id="gesture-keyboard-help" className="gesture__note">With the practice area focused, use left and right arrow keys to change poses{session.durationMs !== null ? ' and Space to pause or resume' : ''}.</p>
    </div>}
  </section>;
}
