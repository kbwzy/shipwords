import { describe, expect, it } from 'vitest';
import * as session from '../src/site/gesture-session';

describe('timed pose session', () => {
  it('counts distinct poses that run to the end of their timer', () => {
    let state = session.startSession(['neutral', 'shift', 'crossed'], 60_000);
    const finish = (id: string, now: number) => {
      state = session.updateSession(state, { type: 'loaded', id, now });
      state = session.updateSession(state, { type: 'tick', now: now + 60_000 });
    };
    finish('neutral', 0);
    finish('shift', 60_000);
    state = session.updateSession(state, { type: 'previous' });
    finish('shift', 120_000);
    state = session.updateSession(state, { type: 'next' });
    expect(state).toMatchObject({ phase: 'complete', autoAdvanceCount: 3, completedPoseIds: ['neutral', 'shift'] });
    state = session.updateSession(state, { type: 'previous' });
    finish('crossed', 180_000);
    expect(state).toMatchObject({ phase: 'complete', completedPoseIds: ['neutral', 'shift', 'crossed'] });
  });
  it('records only automatic timer transitions, not manual navigation', () => {
    let state = session.startSession(['a', 'b'], 30_000);
    expect(state.autoAdvanceCount).toBe(0);
    state = session.updateSession(state, { type: 'next' });
    expect(state.autoAdvanceCount).toBe(0);
    state = session.updateSession(state, { type: 'previous' });
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 1000 });
    state = session.updateSession(state, { type: 'tick', now: 31_000 });
    expect(state).toMatchObject({ index: 1, phase: 'loading', autoAdvanceCount: 1 });
    state = session.updateSession(state, { type: 'loaded', id: 'b', now: 40_000 });
    state = session.updateSession(state, { type: 'tick', now: 70_000 });
    expect(state).toMatchObject({ phase: 'complete', autoAdvanceCount: 2 });
    expect(session.updateSession(state, { type: 'tick', now: 80_000 }).autoAdvanceCount).toBe(2);
  });
  it('keeps an untimed random pose until the visitor moves on', () => {
    expect(() => session.startSession(['a', 'b'], null)).not.toThrow();
    let state = session.startSession(['a', 'b'], null);
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 1000 });
    expect(state).toMatchObject({ phase: 'untimed', deadline: null, index: 0 });
    expect(session.updateSession(state, { type: 'tick', now: 999999 })).toBe(state);
    state = session.updateSession(state, { type: 'next' });
    expect(state).toMatchObject({ phase: 'loading', index: 1 });
    state = session.updateSession(state, { type: 'loaded', id: 'b', now: 1000000, hidden: true });
    expect(state).toMatchObject({ phase: 'untimed', deadline: null });
    state = session.updateSession(state, { type: 'previous' });
    expect(state).toMatchObject({ phase: 'loading', index: 0 });
  });

  it('rejects empty sets and invalid timed durations', () => {
    expect(() => session.startSession([], null)).toThrow();
    for (const duration of [0, -1, NaN, Infinity]) expect(() => session.startSession(['a'], duration)).toThrow();
  });

  it('starts only when the current image loads, advances when time expires, and completes', () => {
    let state = session.startSession(['a', 'b'], 30_000);
    expect(state.phase).toBe('loading');
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 1000 });
    expect(state.phase).toBe('running');
    state = session.updateSession(state, { type: 'tick', now: 30_999 });
    expect(state.index).toBe(0);
    state = session.updateSession(state, { type: 'tick', now: 31_000 });
    expect(state.phase).toBe('loading');
    expect(state.index).toBe(1);
    state = session.updateSession(state, { type: 'loaded', id: 'b', now: 40_000 });
    state = session.updateSession(state, { type: 'tick', now: 70_000 });
    expect(state.phase).toBe('complete');
  });

  it('preserves remaining time when paused, including a long background interval', () => {
    let state = session.startSession(['a'], 30_000);
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 1000 });
    state = session.updateSession(state, { type: 'pause', now: 6000 });
    expect(state.remainingMs).toBe(25_000);
    state = session.updateSession(state, { type: 'tick', now: 100_000 });
    expect(state.phase).toBe('paused');
    state = session.updateSession(state, { type: 'resume', now: 100_000 });
    state = session.updateSession(state, { type: 'tick', now: 124_999 });
    expect(state.phase).toBe('running');
    state = session.updateSession(state, { type: 'tick', now: 125_000 });
    expect(state.phase).toBe('complete');
  });

  it('does not start the clock if the pose loads in a hidden tab', () => {
    let state = session.startSession(['a'], 30_000);
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 1000, hidden: true });
    expect(state.phase).toBe('paused');
    expect(state.remainingMs).toBe(30_000);
    state = session.updateSession(state, { type: 'resume', now: 100_000 });
    state = session.updateSession(state, { type: 'tick', now: 130_000 });
    expect(state.phase).toBe('complete');
  });

  it('ignores stale loads and allows retry or skip after an image fails', () => {
    let state = session.startSession(['a', 'b'], 30_000);
    state = session.updateSession(state, { type: 'failed', id: 'a' });
    expect(state.phase).toBe('error');
    state = session.updateSession(state, { type: 'retry' });
    expect(state.phase).toBe('loading');
    state = session.updateSession(state, { type: 'next' });
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 1 });
    expect(state.phase).toBe('loading');
    expect(state.index).toBe(1);
    state = session.updateSession(state, { type: 'loaded', id: 'b', now: 2 });
    expect(state.phase).toBe('running');
  });

  it('revisits the previous image with a fresh timer and ignores stale loads', () => {
    let state = session.startSession(['a', 'b'], 30_000);
    expect(session.updateSession(state, { type: 'previous' })).toBe(state);
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 1000 });
    state = session.updateSession(state, { type: 'next' });
    state = session.updateSession(state, { type: 'loaded', id: 'b', now: 2000 });
    state = session.updateSession(state, { type: 'pause', now: 3000 });
    state = session.updateSession(state, { type: 'previous' });
    expect(state).toMatchObject({ index: 0, phase: 'loading', remainingMs: 30_000, deadline: null });
    expect(session.updateSession(state, { type: 'loaded', id: 'b', now: 4000 })).toBe(state);
    state = session.updateSession(state, { type: 'loaded', id: 'a', now: 5000 });
    expect(state).toMatchObject({ phase: 'running', deadline: 35_000 });
  });

  it('reopens the last pose after completion, then allows reviewing earlier poses', () => {
    let state = session.startSession(['a', 'b'], 30_000);
    state = session.updateSession(state, { type: 'next' });
    state = session.updateSession(state, { type: 'next' });
    expect(state).toMatchObject({ index: 1, phase: 'complete' });
    state = session.updateSession(state, { type: 'previous' });
    expect(state).toMatchObject({ index: 1, phase: 'loading', remainingMs: 30_000 });
    state = session.updateSession(state, { type: 'previous' });
    expect(state).toMatchObject({ index: 0, phase: 'loading', remainingMs: 30_000 });
  });
});
