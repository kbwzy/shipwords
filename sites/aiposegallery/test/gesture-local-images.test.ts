import { describe, expect, it } from 'vitest';
import * as images from '../src/site/gesture-local-images';

describe('local gesture references', () => {
  it('keeps supported images and rejects empty, unsupported and oversized files', () => {
    const files = [
      { type: 'image/jpeg', size: 2 },
      { type: 'image/png', size: 0 },
      { type: 'image/svg+xml', size: 10 },
      { type: 'image/webp', size: 10 * 1024 * 1024 + 1 },
    ];
    const result = images.choosePracticeImages(files);
    expect(result.accepted).toEqual([files[0]]);
    expect(result.rejected).toBe(3);
  });
  it('limits a session to 30 selected images', () => {
    const files = Array.from({ length: 32 }, () => ({ type: 'image/png', size: 12 }));
    const result = images.choosePracticeImages(files);
    expect(result.accepted).toHaveLength(30);
    expect(result.rejected).toBe(2);
  });
  it('caps the total selected file size at 50 MB', () => {
    const files = Array.from({ length: 6 }, () => ({ type: 'image/jpeg', size: 10 * 1024 * 1024 }));
    const result = images.choosePracticeImages(files);
    expect(result.accepted).toHaveLength(5);
    expect(result.rejected).toBe(1);
  });
});
