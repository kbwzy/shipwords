import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: object) => ({ options }),
  getRouteApi: () => ({ useLoaderData: () => ({}) }),
  Link: () => null,
  notFound: () => new Error('not found'),
  redirect: (options: object) => ({ redirect: options }),
}));

import { Route as PoseRoute } from '../src/routes/poses/$slug';
import { Route as CategoryRoute, CATEGORY_TITLE_LABELS } from '../src/routes/poses/category.$category';
import { Route as IndexRoute } from '../src/routes/poses/index';
import { Route as FemaleRoute } from '../src/routes/female-pose-reference';
import { Route as MaleRoute } from '../src/routes/male-pose-reference';
import { Route as GeneratorRoute } from '../src/routes/pose-generator';
import { Route as GestureRoute } from '../src/routes/gesture-drawing';
import { POSES, POSE_CATEGORIES, POSE_SLUG_REDIRECTS } from '../src/site/pose-library';
import { FEMALE_POSE_REFERENCES } from '../src/site/female-pose-references';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { UPPER_BODY_ORIGINALS } from '../src/site/upper-body-originals';
import { ACTION_ORIGINALS } from '../src/site/action-originals';
import { practicePoses } from '../src/site/gesture-practice-sets';
import { ROUTE_POSES, ROUTE_CATEGORIES, ROUTE_POSE_REDIRECTS, ROUTE_FEMALE_POSES } from '../src/site/pose-route-metadata';
import site from '../site.config';

const head = (route: any, params: object = {}) => route.options.head({ params });
const title = (result: any) => result.meta.find((item: any) => item.title)?.title;
const description = (result: any) => result.meta.find((item: any) => item.name === 'description')?.content;
const data = (result: any, type: string) => result.scripts.map((item: any) => JSON.parse(item.children)).find((item: any) => item['@type'] === type);

// Pose pages with organic clicks in Search Console keep the library summary as their meta description.
const PROTECTED_POSE_SLUGS = new Set([
  'neutral-stance', 'weight-shift', 'side-recline', 'reclined-knees-bent', 'wide-hands-on-hips',
  'standing-t-pose', 'fashion-crossed-ankles', 'clasped-hands-portrait', 'fashion-crossed-legs-pockets',
]);

describe('compact route metadata', () => {
  it('positions the generator for drawing-reference searches', () => {
    const result = head(GeneratorRoute);
    expect(title(result)).toContain('Free AI Pose Generator');
    expect(description(result)).toContain('drawing references');
    expect(description(result)).toContain('no sign up');
    expect(data(result, 'WebApplication').description).toContain('drawing');
    const faq = data(result, 'FAQPage');
    expect(faq.mainEntity).toEqual(expect.arrayContaining([
      expect.objectContaining({
        name: 'Is this a free AI pose changer?',
        acceptedAnswer: expect.objectContaining({ text: expect.stringContaining('up to 3 free image requests') }),
      }),
    ]));
  });

  it('positions timed practice as a free gesture drawing reference and timer', () => {
    const result = head(GestureRoute);
    expect(title(result)).toContain('Gesture Drawing Reference');
    expect(title(result).length).toBeLessThanOrEqual(60);
    expect(description(result)).toContain('Free gesture drawing practice and timer');
    expect(description(result)).toContain(`${practicePoses.length} clothed figure references`);
    expect(description(result)).toContain('random poses');
    expect(description(result).length).toBeLessThanOrEqual(160);
    expect(data(result, 'WebApplication')).toMatchObject({ isAccessibleForFree: true });
    expect(data(result, 'BreadcrumbList').itemListElement).toHaveLength(3);
  });

  it('provides CollectionPage metadata and concise head copy on the male reference page', () => {
    const result = head(MaleRoute);
    expect(title(result)).toContain('Male Pose Reference');
    expect(title(result).length).toBeLessThanOrEqual(60);
    expect(description(result).length).toBeLessThanOrEqual(160);
    expect(data(result, 'CollectionPage').mainEntity.numberOfItems).toBe(maleLibraryPoses.length);
    expect(data(result, 'BreadcrumbList').itemListElement).toHaveLength(3);
  });

  it('keeps the action category aligned with its observed dynamic-pose query', () => {
    const action = POSE_CATEGORIES.find((category) => category.slug === 'action');
    expect(action?.title).toContain('Dynamic Pose References for Drawing');
    expect(action?.shortDescription).toContain('dynamic pose reference');
  });

  it('positions the standing category for its observed drawing-reference queries', () => {
    const standing = POSE_CATEGORIES.find((category) => category.slug === 'standing');
    expect(standing?.title).toContain('Free Standing Pose References for Drawing');
    expect(standing?.shortDescription).toContain('Free AI-generated standing pose references');
    const result = head(CategoryRoute, { category: 'standing' });
    expect(description(result)).toContain('free standing pose references for drawing');
    expect(description(result)).toContain('timed standing practice');
    expect(description(result).length).toBeLessThanOrEqual(160);
    expect(data(result, 'CollectionPage').description).toBe(description(result));
  });

  it('positions the floor category for its observed floor-reference query', () => {
    const floor = POSE_CATEGORIES.find((category) => category.slug === 'floor');
    expect(floor?.title).toContain('Free Floor Pose References for Drawing');
    expect(floor?.shortDescription).toContain('Free floor pose references for drawing');
  });

  it('positions the pose library as a free reference collection', () => {
    const result = head(IndexRoute);
    expect(title(result)).toContain('Pose Reference Library');
    expect(title(result).length).toBeLessThanOrEqual(60);
    expect(description(result)).toContain('67 AI-generated pose references');
    expect(description(result)).toContain('no sign-up');
  });

  it('matches the source library and every retired URL mapping', () => {
    expect(ROUTE_POSES).toEqual(POSES.map(({ id, slug, name, category, title, summary, alt, tags, source, prompt }) => ({ id, slug, name, category, title, summary, alt, tags, source, isFemale: /\badult woman\b/i.test(prompt) })));
    expect(ROUTE_CATEGORIES).toEqual(POSE_CATEGORIES.map(({ slug, category, title, shortDescription }) => ({ slug, category, title, shortDescription })));
    expect(ROUTE_POSE_REDIRECTS).toEqual(POSE_SLUG_REDIRECTS);
    expect(ROUTE_FEMALE_POSES.map((pose) => pose.id)).toEqual(FEMALE_POSE_REFERENCES.map((pose) => pose.id));
  });

  it('preserves every pose title, description, canonical and image metadata', () => {
    for (const [index, pose] of POSES.entries()) {
      const result = head(PoseRoute, { slug: pose.slug });
      expect(title(result)).toBe(pose.title);
      if (PROTECTED_POSE_SLUGS.has(pose.slug)) {
        expect(description(result)).toBe(pose.summary);
      } else {
        expect(description(result)).not.toBe(pose.summary);
        expect(description(result).length).toBeGreaterThanOrEqual(140);
        expect(description(result).length).toBeLessThanOrEqual(165);
      }
      expect(result.links).toEqual([{ rel: 'canonical', href: `${site.url}/poses/${pose.slug}` }]);
      expect(data(result, 'ImageObject')).toMatchObject({ name: pose.name, description: pose.summary, contentUrl: `${site.url}${pose.source}`, caption: pose.alt, keywords: pose.tags.join(', '), position: index + 1 });
      const category = POSE_CATEGORIES.find((entry) => entry.category === pose.category)!;
      expect(data(result, 'BreadcrumbList').itemListElement[2]).toMatchObject({ name: category.title, item: `${site.url}/poses/category/${category.slug}` });
      expect(() => (PoseRoute.options.loader as any)({ params: { slug: pose.slug } })).not.toThrow();
    }
    for (const [oldSlug, newSlug] of Object.entries(POSE_SLUG_REDIRECTS)) {
      expect(() => (PoseRoute.options.loader as any)({ params: { slug: oldSlug } })).toThrow();
      try { (PoseRoute.options.loader as any)({ params: { slug: oldSlug } }); } catch (error) { expect(error).toMatchObject({ redirect: { params: { slug: newSlug } } }); }
    }
    expect(() => (PoseRoute.options.loader as any)({ params: { slug: 'missing-study' } })).toThrow();
  });

  it('preserves category, index and female collection entries', () => {
    for (const category of POSE_CATEGORIES) {
      const members = POSES.filter((pose) => pose.category === category.category);
      const male = maleLibraryPoses.filter((pose) => pose.movementCategory === category.category);
      const upper = category.slug === 'upper-body' ? UPPER_BODY_ORIGINALS : [];
      const action = category.slug === 'action' ? ACTION_ORIGINALS : [];
      const result = head(CategoryRoute, { category: category.slug });
      const collection = data(result, 'CollectionPage');
      expect(title(result)).toBe(
        `${CATEGORY_TITLE_LABELS[category.slug] ?? `${category.category} Pose Reference`} — ${members.length + male.length + upper.length + action.length} Free Poses | AI Pose Gallery`,
      );
      expect(title(result).length).toBeLessThanOrEqual(60);
      if (category.slug === 'upper-body') {
        expect(description(result)).toBe('Free upper body reference drawings for the head, shoulders, arms and hands. Browse and download pose studies with no sign-up.');
      } else if (category.slug === 'standing') {
        expect(description(result)).toContain('free standing pose references for drawing');
      } else if (category.slug === 'fashion' || category.slug === 'seated') {
        expect(description(result)).not.toBe(category.shortDescription);
        expect(description(result).length).toBeGreaterThanOrEqual(140);
        expect(description(result).length).toBeLessThanOrEqual(165);
      } else {
        expect(description(result)).toBe(category.shortDescription);
      }
      if (category.slug === 'upper-body' || category.slug === 'standing') {
        expect(collection.description).toBe(description(result));
      } else {
        expect(collection.description).toBe(category.shortDescription);
      }
      expect(collection.mainEntity.numberOfItems).toBe(members.length + male.length + upper.length + action.length);
      expect(collection.mainEntity.itemListElement.slice(0, members.length).map((entry: any) => entry.url)).toEqual(members.map((pose) => `${site.url}/poses/${pose.slug}`));
      for (const pose of action) expect(collection.mainEntity.itemListElement.some((entry: any) => entry.url === `${site.url}/poses/category/action#${pose.id}`)).toBe(true);
    }
    const index = data(head(IndexRoute), 'CollectionPage');
    expect(index.mainEntity.itemListElement.map((entry: any) => entry.url)).toEqual(POSES.map((pose) => `${site.url}/poses/${pose.slug}`));
    const female = data(head(FemaleRoute), 'CollectionPage');
    expect(female.mainEntity.itemListElement.map((entry: any) => entry.url)).toEqual(FEMALE_POSE_REFERENCES.map((pose) => `${site.url}/poses/${pose.slug}`));
  });
});
