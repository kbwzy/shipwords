/** Individually reviewed image descriptions. The remaining studies use a neutral fallback. */
const DESCRIPTIONS: Readonly<Record<string, { side: string; back: string }>> = {
  'upper-1': {
    side: 'AI-generated figure standing in profile, one hand beneath the chin and the other arm across the torso.',
    back: 'AI-generated figure standing with arms at the sides, seen from behind.',
  },
  'mountain-pose': {
    side: 'AI-generated figure standing in profile with arms lowered alongside the body.',
    back: 'AI-generated figure standing with feet close together and arms at the sides, seen from behind.',
  },
  'warrior-two': {
    side: 'AI-generated figure in a wide lunge with both arms extended horizontally, seen from an angle.',
    back: 'AI-generated figure in a wide lunge with both arms extended horizontally, seen from behind.',
  },
  'standing-t-pose': {
    side: 'AI-generated figure standing in profile with arms extended out from the shoulders.',
    back: 'AI-generated figure standing with arms extended horizontally, seen from behind.',
  },
  'look-over-shoulder': {
    side: 'AI-generated figure standing in profile with one hand on the hip and face turned toward the viewer.',
    back: 'AI-generated figure seen from behind, looking over one shoulder with one hand on the hip.',
  },
  'standing-arms-crossed': {
    side: 'AI-generated figure standing in profile with arms folded across the chest.',
    back: 'AI-generated figure seen from behind with elbows bent in front and one foot to the side.',
  },
  'leaning': {
    side: 'AI-generated figure in profile near a wall with arms folded and one heel raised.',
    back: 'AI-generated figure seen from behind with arms bent and legs crossed at the ankles.',
  },
  'neutral-stance': {
    side: 'AI-generated figure standing in profile with arms lowered.',
    back: 'AI-generated figure standing with arms lowered, seen from behind.',
  },
  'triangle-pose': {
    side: 'AI-generated figure in a wide stance, torso tilted with one hand down the leg and the other reaching upward.',
    back: 'AI-generated figure seen from behind in a wide stance, torso tilted and one arm reaching upward.',
  },
  'walking': {
    side: 'AI-generated figure walking in profile, with one foot forward and arms lowered.',
    back: 'AI-generated figure walking away from the viewer, with legs crossing and arms lowered.',
  },
  'overhead-stretch': {
    side: 'AI-generated figure standing in profile with arms raised overhead.',
    back: 'AI-generated figure seen from behind, standing with both arms reaching upward.',
  },
  'wide-hands-on-hips': {
    side: 'AI-generated figure standing in profile with hands on hips and feet apart.',
    back: 'AI-generated figure seen from behind in a wide stance with hands on hips.',
  },
  'weight-shift': {
    side: 'AI-generated figure standing in profile with arms lowered, one knee bent and a heel raised.',
    back: 'AI-generated figure seen from behind with arms lowered, one knee bent and a heel raised.',
  },
  'seated-crossed': {
    side: 'AI-generated figure sitting in profile on a stool with legs crossed and hands resting on the knee.',
    back: 'AI-generated figure seen from behind on a stool, with one foot lifted to the side.',
  },
  'tree-pose': {
    side: 'AI-generated figure balancing in profile on one leg, with palms together and the other knee bent.',
    back: 'AI-generated figure seen from behind, balancing on one leg with the other knee turned outward.',
  },
  'downward-dog': {
    side: 'AI-generated figure in profile with hands and feet on the floor and hips raised.',
    back: 'AI-generated figure seen from a rear angle with hands and feet on the floor and hips raised.',
  },
};

export function reviewedPoseViewDescription(id: string, view: 'side' | 'back'): string | undefined {
  return DESCRIPTIONS[id]?.[view];
}
