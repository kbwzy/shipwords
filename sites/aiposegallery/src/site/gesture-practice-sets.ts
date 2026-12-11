import { POSES, POSE_BY_ID, POSE_CATEGORIES, poseViewAlt, poseViewImage, type PoseView } from './pose-library';
import { maleLibraryPoses } from './male-pose-references';
import { FEMALE_POSE_REFERENCES } from './female-pose-references';
import { UPPER_BODY_ORIGINALS } from './upper-body-originals';
import { ACTION_ORIGINALS } from './action-originals';

const femalePoseIds = new Set(FEMALE_POSE_REFERENCES.map((pose) => pose.id));

export const practicePoses = [
  ...POSES.map((p) => ({ id: p.id, name: p.name, category: p.category as string, male: false, source: p.source, sourceWidth: p.sourceWidth, sourceHeight: p.sourceHeight, thumbnailSource: `/poses/thumb/${p.id}.webp`, alt: p.alt, detail: `/poses/${p.slug}`, nativeUpperDetail: false })),
  ...maleLibraryPoses.map((p) => ({ id: p.id, name: p.name, category: p.movementCategory, male: true, source: p.source, sourceWidth: p.sourceWidth, sourceHeight: p.sourceHeight, thumbnailSource: p.thumbnailSource, alt: p.prompt, detail: `/male-pose-reference#${p.id.slice(5)}`, nativeUpperDetail: false })),
  ...UPPER_BODY_ORIGINALS.map((p) => ({ id: p.id, name: p.name, category: 'Upper body', male: p.male, source: p.source, sourceWidth: p.width, sourceHeight: p.height, thumbnailSource: p.thumbnailSource, alt: p.alt, detail: `/poses/category/upper-body#${p.id}`, nativeUpperDetail: true })),
  ...ACTION_ORIGINALS.map((p) => ({ id: p.id, name: p.name, category: 'Action', male: false, source: p.source, sourceWidth: p.width, sourceHeight: p.height, thumbnailSource: p.thumbnailSource, alt: p.alt, detail: `/poses/category/action#${p.id}`, nativeUpperDetail: false })),
];

/** Alternate images are independent studies and appear only when explicitly linked. */
export function alternatePracticePose(id: string | undefined, view: PoseView | undefined) {
  if (!id || (view !== 'side' && view !== 'back')) return undefined;
  const pose = POSE_BY_ID.get(id);
  const primary = practicePoses.find((item) => item.id === id);
  if (!pose || !primary) return undefined;
  return {
    ...primary,
    id: `${id}--${view}`,
    name: `${primary.name} · alternate study ${view === 'side' ? 1 : 2}`,
    source: poseViewImage(id, view),
    alt: poseViewAlt(pose, view),
  };
}

/** Invalid or missing links fall back to all poses. */
export function practiceCategoryFromSlug(slug: string | null): string {
  if (slug === 'selected') return 'selected';
  if (slug === 'male') return 'Male references';
  if (slug === 'female') return 'Female references';
  return POSE_CATEGORIES.find((entry) => entry.slug === slug)?.category ?? 'all';
}

export function posesForPracticeCategory(category: string, selectedIds: readonly string[] = []) {
  const selected = new Set(selectedIds);
  return practicePoses.filter((pose) => category === 'all' || (category === 'selected' ? selected.has(pose.id) : category === 'Male references' ? pose.male && !pose.nativeUpperDetail : category === 'Female references' ? femalePoseIds.has(pose.id) : pose.category === category));
}
