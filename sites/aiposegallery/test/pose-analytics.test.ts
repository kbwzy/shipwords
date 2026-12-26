import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALLOWED_POSE_ERROR_CODES, normalizePoseErrorCode, trackPoseEvent, trackPoseResultOnce } from '../src/lib/pose-analytics';
import { POSE_ERROR_CODES } from '../src/lib/pose-error-codes';

describe('pose analytics', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends only the event name to GA4 when no params are provided', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackPoseEvent('pose_generation_attempted');
    expect(gtag).toHaveBeenCalledOnce();
    expect(gtag).toHaveBeenCalledWith('event', 'pose_generation_attempted');
  });

  it('allows fixed low-cardinality enum params and strips or normalizes free text', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackPoseEvent('pose_request_4xx', { status_code: 429, error_code: 'ip_limit', auth_state: 'guest' });
    trackPoseEvent('pose_request_5xx', { status_code: 503, error_code: 'workflow_dispatch_failed', auth_state: 'signed_in' });
    trackPoseEvent('pose_request_network_error', { error_code: 'timeout', auth_state: 'guest' });
    trackPoseEvent('pose_needs_attention');
    trackPoseEvent('pose_failed_terminal', { error_code: 'upstream_failed' });
    // Raw prompts, emails, filenames, URLs, or arbitrary strings must never reach GA4.
    trackPoseEvent('pose_request_4xx', {
      status_code: 999,
      error_code: 'user@example.com secret prompt /tmp/photo.png https://evil.test',
      auth_state: 'admin' as unknown as 'guest',
    });
    expect(gtag.mock.calls).toEqual([
      ['event', 'pose_request_4xx', { status_code: 429, error_code: 'ip_limit', auth_state: 'guest' }],
      ['event', 'pose_request_5xx', { status_code: 503, error_code: 'workflow_dispatch_failed', auth_state: 'signed_in' }],
      ['event', 'pose_request_network_error', { error_code: 'timeout', auth_state: 'guest' }],
      ['event', 'pose_needs_attention'],
      ['event', 'pose_failed_terminal', { error_code: 'upstream_failed' }],
      ['event', 'pose_request_4xx', { error_code: 'other' }],
    ]);
    expect(normalizePoseErrorCode('site_limit')).toBe('site_limit');
    expect(normalizePoseErrorCode('quote_unavailable_or_over_budget')).toBe('quote_unavailable_or_over_budget');
    expect(normalizePoseErrorCode('timeout')).toBe('timeout');
    expect(normalizePoseErrorCode('arbitrary text')).toBe('other');
    expect(normalizePoseErrorCode('standing')).toBe('other');
    expect(normalizePoseErrorCode('01234567-89ab-4cde-8fab-0123456789ab')).toBe('other');
    expect(normalizePoseErrorCode('photo.png')).toBe('other');
    expect(normalizePoseErrorCode('https://aiposegallery.com/poses')).toBe('other');
  });

  it('uses a strict closed allowlist that rejects arbitrary snake_case PII and unlisted codes', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    for (const allowed of Object.values(POSE_ERROR_CODES)) {
      expect(ALLOWED_POSE_ERROR_CODES.has(allowed)).toBe(true);
      expect(normalizePoseErrorCode(allowed)).toBe(allowed);
    }
    const rejected = [
      'jane_doe',
      'private_prompt',
      'my_secret_prompt',
      'user_email_123',
      'john_smith_photo',
      'custom_error_code',
      'workflow_retry_exhausted',
      'workflow_poll_exhausted',
      'result_expired',
      'constructor',
      '__proto__',
      'toString',
      '',
      null,
      undefined,
      42,
      { error: 'site_limit' },
    ];
    for (const value of rejected) {
      expect(normalizePoseErrorCode(value)).toBe('other');
    }
    trackPoseEvent('pose_request_4xx', { status_code: 429, error_code: 'jane_doe', auth_state: 'guest' });
    trackPoseEvent('pose_request_5xx', { status_code: 503, error_code: 'private_prompt', auth_state: 'guest' });
    trackPoseEvent('pose_failed_terminal', { error_code: 'my_secret_prompt' });
    expect(gtag.mock.calls).toEqual([
      ['event', 'pose_request_4xx', { status_code: 429, error_code: 'other', auth_state: 'guest' }],
      ['event', 'pose_request_5xx', { status_code: 503, error_code: 'other', auth_state: 'guest' }],
      ['event', 'pose_failed_terminal', { error_code: 'other' }],
    ]);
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
