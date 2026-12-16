import type { CSSProperties } from 'react';
import { poseImage2x, type Pose } from './pose-library';

export const UPPER_DETAIL_SCALE = 1.4;
/** Conservative slot estimates for the two-column cards and auto-fit grids. */
export const POSE_TWO_COLUMN_SIZES = '(max-width: 1100px) 50vw, 480px';
export const POSE_AUTO_GRID_SIZES = '(max-width: 512px) 100vw, (max-width: 1100px) 50vw, 480px';

export function upperBodyDetailAlt(name: string): string {
  return `AI-generated upper-body detail of ${name}, cropped from the full image.`;
}

/**
 * One generated pose photograph. Rendered as a real <img> so image search can index the study and assistive technology gets
 * the pose's own descriptive alt text. Each pose is its own file now, so no sprite sheet is shared or cropped here; the 2x
 * variant is offered through srcSet for larger rendered slots and dense screens.
 */
export function PoseFigure({ pose, className = '', eager = false, alt, src2x, sizes = '100vw', thumbnail = false }: { pose: Pick<Pose, 'id' | 'alt' | 'source'>; className?: string; eager?: boolean; alt?: string; src2x?: string; sizes?: string; thumbnail?: boolean }) {
  const detailStyle = className.split(/\s+/).includes('pose-figure--upper-detail') ? { '--pose-detail-scale': UPPER_DETAIL_SCALE } as CSSProperties : undefined;
  const thumbnailSource = thumbnail && /^\/poses\/[a-z0-9-]+\.webp$/.test(pose.source) ? pose.source.replace('/poses/', '/poses/thumb/') : undefined;
  return (
    <span className={`pose-figure ${className}`.trim()} style={detailStyle}>
      <img
        src={pose.source}
        srcSet={`${thumbnailSource ? `${thumbnailSource} 480w, ` : ''}${pose.source} 960w, ${src2x ?? poseImage2x(pose.id)} 1440w`}
        sizes={sizes}
        alt={alt ?? pose.alt}
        width={960}
        height={1280}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : undefined}
        decoding="async"
      />
    </span>
  );
}
