import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackPoseEvent, trackPoseResultOnce } from '../src/lib/pose-analytics';

describe('pose analytics', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends only the event name to GA4, with no input or job details', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackPoseEvent('pose_generation_attempted');
    expect(gtag).toHaveBeenCalledOnce();
    expect(gtag).toHaveBeenCalledWith('event', 'pose_generation_attempted');
  });

  it('does not interrupt the visitor when analytics is absent or fails', () => {
    vi.stubGlobal('window', {});
    expect(() => trackPoseEvent('pose_result_ready')).not.toThrow();
    vi.stubGlobal('window', { gtag: () => { throw new Error('blocked'); } });
    expect(() => trackPoseEvent('pose_result_ready')).not.toThrow();
  });

  it('does not recount the same result after a reload in the same tab', () => {
    const saved = new Map<string, string>();
    const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } };
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag, sessionStorage: storage });
    trackPoseResultOnce('remote', 'first-job');
    trackPoseResultOnce('remote', 'first-job');
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith('event', 'pose_result_ready');
    trackPoseResultOnce('remote', 'second-job');
    trackPoseResultOnce('local', 'second-job');
    expect(gtag).toHaveBeenCalledTimes(3);
    expect(gtag.mock.calls.every((call) => call.length === 2)).toBe(true);
  });

  it('does not break a result if session storage is blocked', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag, get sessionStorage() { throw new Error('blocked'); } });
    expect(() => trackPoseResultOnce('remote', 'first-job')).not.toThrow();
    expect(gtag).toHaveBeenCalledWith('event', 'pose_result_ready');
  });

  it('does not mark a result as reported when analytics is unavailable', () => {
    const saved = new Map<string, string>();
    const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } };
    const browser: { sessionStorage: typeof storage; gtag?: ReturnType<typeof vi.fn> } = { sessionStorage: storage };
    vi.stubGlobal('window', browser);
    trackPoseResultOnce('remote', 'first-job');
    browser.gtag = vi.fn();
    trackPoseResultOnce('remote', 'first-job');
    expect(browser.gtag).toHaveBeenCalledWith('event', 'pose_result_ready');
  });
});
