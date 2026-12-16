import { POSE_CATEGORIES, POSES, type PoseCategory } from './pose-library.ts';

/** The existing pose library contains 58 adult-woman studies suitable for this drawing-reference index. */
export const FEMALE_POSE_REFERENCES = POSES.filter((pose) => /\badult woman\b/i.test(pose.prompt));

const CATEGORY_LABELS: Readonly<Record<PoseCategory, string>> = {
  Standing: 'standing',
  Balancing: 'balancing',
  'Floor poses': 'floor',
  Seated: 'sitting',
  Action: 'action',
  Fashion: 'fashion',
  'Upper body': 'upper body',
};

export const FEMALE_POSE_GROUPS = POSE_CATEGORIES.map((category) => ({
  ...category,
  label: CATEGORY_LABELS[category.category],
  heading: `Female ${CATEGORY_LABELS[category.category]} pose references`,
  poses: FEMALE_POSE_REFERENCES.filter((pose) => pose.category === category.category),
})).filter((group) => group.poses.length > 0);
