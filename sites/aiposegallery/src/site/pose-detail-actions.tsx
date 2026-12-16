import { poseViewFile, poseViewImage, type PoseView } from './pose-image-paths';

export function selectedLibraryPose<T extends { id: string; name: string; source: string; alternateViews?: boolean }>(library: readonly T[], id: string | undefined, view?: string): T | null {
  const pose = library.find((entry) => entry.id === id);
  if (!pose) return null;
  if (pose.alternateViews === false || (view !== 'side' && view !== 'back')) return pose;
  const label = view === 'side' ? 'alternate study 1' : 'alternate study 2';
  return { ...pose, source: poseViewImage(pose.id, view), name: `${pose.name} · ${label}` };
}

export function PoseDownload({ poseId, view }: { poseId: string; view: PoseView }) {
  const label = view === 'hero' ? 'main study' : view === 'side' ? 'alternate study 1' : 'alternate study 2';
  return <a className="lib-pose-download" href={poseViewImage(poseId, view)} download={`${poseViewFile(poseId, view)}.webp`}>Download {label}</a>;
}
