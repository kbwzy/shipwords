import { useRef, useState, type ReactNode } from 'react';
import { POSES, poseImage2x, poseViewAlt, poseViewImage, type Pose } from './pose-library';
import { PoseFigure, UPPER_DETAIL_SCALE, upperBodyDetailAlt } from './pose-figure';
import { trackPoseEvent } from '../lib/pose-analytics';

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image unavailable'));
    image.src = source;
  });
}

async function downloadDetail(poseId: string): Promise<void> {
  const image = await loadImage(poseImage2x(poseId)).catch(() => loadImage(poseViewImage(poseId, 'hero')));
  const width = Math.round(image.naturalWidth / UPPER_DETAIL_SCALE);
  const height = Math.round(image.naturalHeight / UPPER_DETAIL_SCALE);
  if (!width || !height) throw new Error('Image has no dimensions');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.drawImage(image, Math.round((image.naturalWidth - width) / 2), 0, width, height, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Image export failed');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${poseId}-upper-body-detail.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  trackPoseEvent('pose_upper_detail_download_started');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function PosePrimaryFigure({ pose, children }: { pose: Pose; children?: ReactNode }) {
  const hasDetail = pose.category === 'Upper body';
  const [showDetail, setShowDetail] = useState(hasDetail);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const downloadLock = useRef(false);
  const detail = hasDetail && showDetail;
  async function saveDetail() {
    if (downloadLock.current) return;
    downloadLock.current = true;
    setDownloadError('');
    setDownloading(true);
    try { await downloadDetail(pose.id); }
    catch { setDownloadError('Could not prepare the detail. Try again or download the full image.'); }
    finally { downloadLock.current = false; setDownloading(false); }
  }
  return <figure className="lib-pose-stage">
    <div className="lib-pose-stage-frame"><PoseFigure pose={{ ...pose, source: poseViewImage(pose.id, 'hero') }} eager className={detail ? 'pose-figure--upper-detail' : ''} alt={detail ? upperBodyDetailAlt(pose.name) : undefined} /></div>
    {hasDetail && <div className="lib-view-switch" role="group" aria-label="Reference view">
      <button type="button" aria-pressed={detail} onClick={() => setShowDetail(true)}>Upper-body detail</button>
      <button type="button" aria-pressed={!detail} onClick={() => setShowDetail(false)}>Full image</button>
    </div>}
    <figcaption>
      {detail ? upperBodyDetailAlt(pose.name) : poseViewAlt(pose, 'hero')}
      {hasDetail && <span>The main study download and generator use the full image.</span>}
      <span>{pose.category} · Reference {String(POSES.findIndex((entry) => entry.id === pose.id) + 1).padStart(2, '0')} of {POSES.length}</span>
      {hasDetail && <button className="lib-pose-download lib-pose-download--button" type="button" disabled={downloading} onClick={() => { void saveDetail(); }}>{downloading ? 'Preparing detail…' : 'Download upper-body detail (PNG)'}</button>}
      {downloadError && <p role="alert">{downloadError}</p>}
      {children}
    </figcaption>
  </figure>;
}
