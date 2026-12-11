/** File names for individual AI studies, shared by downloads and generator deep links. */
export type PoseView = 'hero' | 'side' | 'back';

export function poseViewFile(poseId: string, view: PoseView): string {
  return view === 'hero' ? poseId : `${poseId}--${view}`;
}

export function poseViewImage(poseId: string, view: PoseView): string {
  return `/poses/${poseViewFile(poseId, view)}.webp`;
}
