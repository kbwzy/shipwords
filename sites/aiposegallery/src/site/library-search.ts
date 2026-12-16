import { maleLibraryPoses } from './male-pose-references';
import { POSES } from './pose-library';
import { poseSearchScore } from './pose-search';
import { UPPER_BODY_ORIGINALS } from './upper-body-originals';
import { actionLibraryPoses } from './action-originals';

/** Search the same reference fields as the home gallery; images and links remain distinct by collection. */
export function searchLibraryPoses(query: string) {
  const standard = POSES.map((pose) => ({
    kind: 'standard' as const, id: pose.id, pose,
    score: poseSearchScore(query, [pose.id, pose.name, pose.category, pose.summary, pose.prompt, pose.alt, ...pose.tags]),
  }));
  const male = maleLibraryPoses.map((pose) => ({
    kind: 'male' as const, id: pose.id, pose,
    score: poseSearchScore(query, [pose.id, pose.name, pose.category, pose.movementCategory, ...pose.searchTerms]),
  }));
  const upper = UPPER_BODY_ORIGINALS.map((pose) => ({
    kind: 'upper' as const, id: pose.id, pose,
    score: poseSearchScore(query, [pose.id, pose.name, pose.alt, 'upper body', 'art', 'figure', 'drawing', pose.male ? 'male man men' : 'female woman women']),
  }));
  const action = actionLibraryPoses.map((pose) => ({ kind: 'action' as const, id: pose.id, pose, score: poseSearchScore(query, [pose.id, pose.name, pose.category, ...pose.searchTerms]) }));
  return [...standard, ...male, ...upper, ...action].filter((result) => result.score >= 0).sort((a, b) => b.score - a.score);
}
