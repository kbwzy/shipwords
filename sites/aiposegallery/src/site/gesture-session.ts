export type GestureSession = {
  ids: readonly string[];
  index: number;
  durationMs: number | null;
  intervalsMs?: readonly number[];
  remainingMs: number;
  /** Counts natural timer expirations only, not manual navigation. */
  autoAdvanceCount: number;
  completedPoseIds: readonly string[];
  deadline: number | null;
  phase: 'loading' | 'running' | 'paused' | 'untimed' | 'error' | 'complete';
};

type Action =
  | { type: 'loaded'; id: string; now: number; hidden?: boolean }
  | { type: 'failed'; id: string }
  | { type: 'tick' | 'pause' | 'resume'; now: number }
  | { type: 'next' | 'previous' | 'retry' };

export function classPracticeIntervals(count: number): number[] {
  if (!Number.isInteger(count) || count < 0) throw new Error('A class practice set needs a non-negative pose count');
  const gestureCount = Math.ceil(count / 2);
  const structureCount = Math.ceil((count - gestureCount) / 2);
  const silhouetteCount = count - gestureCount - structureCount;
  return [
    ...Array.from({ length: gestureCount }, () => 30_000),
    ...Array.from({ length: structureCount }, () => 60_000),
    ...Array.from({ length: silhouetteCount }, () => 120_000),
  ];
}

export function classPracticePhase(index: number, count: number): string {
  const gestureCount = Math.ceil(count / 2);
  const structureCount = Math.ceil((count - gestureCount) / 2);
  if (index < gestureCount) return 'Gesture warm-up';
  if (index < gestureCount + structureCount) return 'Structure study';
  return 'Silhouette study';
}

export function startSession(ids: readonly string[], durationMs: number | null, intervalsMs?: readonly number[]): GestureSession {
  if (!ids.length || (durationMs !== null && (!Number.isFinite(durationMs) || durationMs <= 0))) throw new Error('A session needs poses and a positive duration or no timer');
  if (intervalsMs && (intervalsMs.length !== ids.length || intervalsMs.some((interval) => !Number.isFinite(interval) || interval <= 0))) throw new Error('A timed interval is required for every pose');
  const firstDurationMs = intervalsMs?.[0] ?? durationMs;
  return { ids, index: 0, durationMs: firstDurationMs, ...(intervalsMs ? { intervalsMs: [...intervalsMs] } : {}), remainingMs: firstDurationMs ?? 0, autoAdvanceCount: 0, completedPoseIds: [], deadline: null, phase: 'loading' };
}

function next(state: GestureSession): GestureSession {
  if (state.index + 1 >= state.ids.length) return { ...state, phase: 'complete', remainingMs: 0, deadline: null };
  const index = state.index + 1;
  const durationMs = state.intervalsMs?.[index] ?? state.durationMs;
  return { ...state, index, durationMs, phase: 'loading', remainingMs: durationMs ?? 0, deadline: null };
}

export function updateSession(state: GestureSession, action: Action): GestureSession {
  switch (action.type) {
    case 'loaded':
      if (state.phase !== 'loading' || state.ids[state.index] !== action.id) return state;
      if (state.durationMs === null) return { ...state, phase: 'untimed', deadline: null };
      return action.hidden ? { ...state, phase: 'paused' } : { ...state, phase: 'running', deadline: action.now + state.remainingMs };
    case 'failed':
      return state.phase === 'loading' && state.ids[state.index] === action.id ? { ...state, phase: 'error' } : state;
    case 'tick': {
      if (state.phase !== 'running' || state.deadline === null) return state;
      const remainingMs = Math.max(0, state.deadline - action.now);
      if (remainingMs > 0) return { ...state, remainingMs };
      const poseId = state.ids[state.index]!;
      const completedPoseIds = state.completedPoseIds.includes(poseId) ? state.completedPoseIds : [...state.completedPoseIds, poseId];
      return { ...next(state), autoAdvanceCount: state.autoAdvanceCount + 1, completedPoseIds };
    }
    case 'pause':
      if (state.phase !== 'running' || state.deadline === null) return state;
      return { ...state, phase: 'paused', remainingMs: Math.max(0, state.deadline - action.now), deadline: null };
    case 'resume':
      return state.phase === 'paused' ? { ...state, phase: 'running', deadline: action.now + state.remainingMs } : state;
    case 'next':
      return state.phase === 'complete' ? state : next(state);
    case 'previous': {
      if (state.phase !== 'complete' && state.index === 0) return state;
      const index = state.phase === 'complete' ? state.index : state.index - 1;
      const durationMs = state.intervalsMs?.[index] ?? state.durationMs;
      return { ...state, index, durationMs, phase: 'loading', remainingMs: durationMs ?? 0, deadline: null };
    }
    case 'retry':
      return state.phase === 'error' ? { ...state, phase: 'loading' } : state;
  }
}
