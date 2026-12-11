import { describe, expect, it } from 'vitest';
import { POSE_BY_ID, poseViewAlt } from '../src/site/pose-library';

describe('reviewed alternate image descriptions', () => {
  it('describes inspected profile and rear images rather than only their sequence', () => {
    const pose = POSE_BY_ID.get('standing-t-pose')!;
    expect(poseViewAlt(pose, 'side')).toContain('profile');
    expect(poseViewAlt(pose, 'back')).toContain('from behind');
    expect(poseViewAlt(pose, 'side')).not.toBe(poseViewAlt(pose, 'back'));
  });
  it('keeps an honest generic description for images not yet reviewed', () => {
    const pose = POSE_BY_ID.get('bridge-pose')!;
    expect(poseViewAlt(pose, 'side')).toContain('alternate study 1');
    expect(poseViewAlt(pose, 'hero')).toBe(pose.alt);
  });
});
