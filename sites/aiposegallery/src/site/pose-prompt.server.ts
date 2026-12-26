export { isUnsupportedMultiPersonPrompt } from './pose-prompt-hint.ts';

/** References must be uploaded and passed to Yir in the same person-then-pose order. */
export function posePrompt({
  hasPhoto,
  hasPose,
  instructions,
}: {
  hasPhoto: boolean;
  hasPose: boolean;
  instructions: string;
}): string {
  let role: string;
  if (hasPhoto && hasPose)
    role =
      'The first reference is the person photo: preserve that person’s identity, face, and clothing. The second reference is the pose reference: use only its body pose and composition, not its person, identity, face, or clothing.';
  else if (hasPhoto)
    role =
      'The only reference is the person photo: preserve that person’s identity, face, and clothing while following the requested pose.';
  else if (hasPose)
    role =
      'The only reference is a pose reference: use its body pose and composition only. Create a new person; do not copy the reference person’s identity, face, or clothing.';
  else role = 'Create a new person based on the requested pose.';
  return `${role}\nCreate one portrait-oriented image. User instructions: ${instructions.trim() || 'Use the reference pose.'}`;
}
