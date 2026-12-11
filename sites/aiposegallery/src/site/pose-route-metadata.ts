// Generated from the full library; use for route validation and head tags so
// unrelated routes do not need the detail pages' paragraphs and tips.
import catalog from './pose-route-catalog.json';

export const ROUTE_POSES = catalog.poses;
export const ROUTE_CATEGORIES = catalog.categories;
export const ROUTE_POSE_BY_SLUG = new Map(ROUTE_POSES.map((pose) => [pose.slug, pose]));
export const ROUTE_CATEGORY_BY_SLUG = new Map(ROUTE_CATEGORIES.map((category) => [category.slug, category]));
export const ROUTE_POSE_REDIRECTS: Readonly<Record<string, string>> = Object.fromEntries(
  ROUTE_POSES.filter((pose) => pose.slug !== pose.id).map((pose) => [pose.id, pose.slug]),
);
export const ROUTE_FEMALE_POSES = ROUTE_POSES.filter((pose) => pose.isFemale);
