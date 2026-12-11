/** Standalone, single-image studies. These are not alternate views of one model. */
export const MALE_POSE_REFERENCES = [
  { id: 'arms-crossed', name: 'Standing with arms crossed', alt: 'AI-generated full-body reference of a clothed man standing with his arms crossed.' },
  { id: 'profile-standing', name: 'Standing in profile', alt: 'AI-generated full-body reference of a clothed man standing in profile with his arms lowered.' },
  { id: 'front-standing', name: 'Standing, front view', alt: 'AI-generated full-body reference of a clothed man standing facing forward.' },
  { id: 'seated-hands-on-knees', name: 'Seated with hands on knees', alt: 'AI-generated full-body reference of a clothed man sitting upright on a chair with his hands on his knees.' },
  { id: 'walking-jacket', name: 'Walking in a jacket', alt: 'AI-generated full-body reference of a clothed man taking a walking step in profile.' },
  { id: 'one-knee', name: 'Kneeling on one knee', alt: 'AI-generated full-body reference of a clothed man kneeling on one knee with a hand on each thigh.' },
  { id: 'hands-on-hips', name: 'Standing with hands on hips', alt: 'AI-generated full-body reference of a clothed man standing with his hands on his hips.' },
  { id: 'seated-chair', name: 'Sitting upright on a chair', alt: 'AI-generated full-body reference of a clothed man sitting upright on a wooden chair.' },
  { id: 'walking-side', name: 'Walking, side view', alt: 'AI-generated full-body reference of a clothed man walking in profile.' },
  { id: 'floor-sitting', name: 'Sitting on the floor', alt: 'AI-generated full-body reference of a clothed older man seated on the floor with one hand supporting him.' },
  { id: 'side-lunge', name: 'Wide side lunge with arms extended', alt: 'AI-generated full-body reference of a clothed man in a wide side lunge with both arms extended for balance.' },
  { id: 'floor-sitting-support', name: 'Floor sitting with one hand behind', alt: 'AI-generated full-body reference of a clothed man sitting on the floor with both knees bent and one hand supporting him from behind.' },
  { id: 'standing-look-back', name: 'Standing in a rear three-quarter view', alt: 'AI-generated full-body reference of a clothed man standing in a three-quarter rear view and looking back over his shoulder.' },
  { id: 'running-stride', name: 'Running stride', alt: 'AI-generated full-body reference of a clothed man in a running stride, leaning forward with bent arms.' },
  { id: 'seated-leaning-forward', name: 'Seated leaning forward', alt: 'AI-generated full-body reference of a clothed man sitting on a stool, leaning forward with his forearms near his thighs.' },
  { id: 'deep-squat', name: 'Deep squat', alt: 'AI-generated full-body reference of a clothed man squatting with his knees apart and forearms resting on his thighs.' },
  { id: 'reaching-overhead', name: 'Standing with one arm overhead', alt: 'AI-generated full-body reference of a clothed man standing with one arm reaching overhead and his torso tilted to the side.' },
  { id: 'kneeling-hand-support', name: 'Kneeling with one hand on the floor', alt: 'AI-generated reference of a clothed man kneeling on one knee with one hand on the floor and the other arm resting on his raised leg.' },
  { id: 'sprint-start', name: 'Low running start', alt: 'AI-generated reference of a clothed man leaning forward in a low running-start stance, one knee bent and the other leg extended behind.' },
  { id: 'airborne-leap', name: 'Airborne leap with arms extended', alt: 'AI-generated reference of a clothed man airborne with bent legs and both arms extended for balance.' },
] as const;

export function malePoseImage(id: string) { return `/male-poses/${id}.webp`; }

/** Full source dimensions, so the generator exports the complete image rather than a crop. */
const widerStudies = new Set(['walking-jacket', 'one-knee', 'floor-sitting', 'seated-leaning-forward', 'deep-squat']);
const landscapeStudies = new Set(['side-lunge', 'floor-sitting-support']);
const movementCategories: Record<string, string> = {
  'arms-crossed': 'Standing', 'profile-standing': 'Standing', 'front-standing': 'Standing',
  'seated-hands-on-knees': 'Seated', 'walking-jacket': 'Action', 'one-knee': 'Floor poses',
  'hands-on-hips': 'Standing', 'seated-chair': 'Seated', 'walking-side': 'Action', 'floor-sitting': 'Floor poses',
  'side-lunge': 'Action', 'floor-sitting-support': 'Floor poses', 'standing-look-back': 'Standing',
  'running-stride': 'Action', 'seated-leaning-forward': 'Seated', 'deep-squat': 'Floor poses',
  'reaching-overhead': 'Standing', 'kneeling-hand-support': 'Floor poses',
  'sprint-start': 'Action', 'airborne-leap': 'Action',
};
export const maleLibraryPoses = MALE_POSE_REFERENCES.map((pose) => {
  const width = pose.id === 'sprint-start' ? 1235 : pose.id === 'kneeling-hand-support' ? 1239 : pose.id === 'running-stride' || pose.id === 'airborne-leap' ? 1218 : landscapeStudies.has(pose.id) ? 1536 : widerStudies.has(pose.id) ? 1199 : 1024;
  const height = pose.id === 'sprint-start' ? 1274 : pose.id === 'kneeling-hand-support' ? 1270 : pose.id === 'running-stride' || pose.id === 'airborne-leap' ? 1292 : landscapeStudies.has(pose.id) ? 1024 : widerStudies.has(pose.id) ? 1312 : 1536;
  return {
    id: `male-${pose.id}`,
    name: pose.name,
    prompt: pose.alt,
    category: 'Male references',
    movementCategory: movementCategories[pose.id]!,
    series: 'Male · Single image',
    searchTerms: [pose.alt, 'male', 'man', 'men', 'body', 'art', 'figure', 'drawing', 'reference', ...(['running-stride', 'sprint-start', 'airborne-leap'].includes(pose.id) ? ['dynamic'] : [])],
    source: malePoseImage(pose.id),
    thumbnailSource: `/male-poses/thumb/${pose.id}.webp`,
    sourceWidth: width,
    sourceHeight: height,
    x: 0,
    y: 0,
    width,
    height,
    alternateViews: false,
  };
});
