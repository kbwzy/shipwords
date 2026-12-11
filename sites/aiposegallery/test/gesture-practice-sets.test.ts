import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { POSE_CATEGORIES, posesInCategory } from '../src/site/pose-library';
import { maleLibraryPoses } from '../src/site/male-pose-references';
import { FEMALE_POSE_REFERENCES } from '../src/site/female-pose-references';
import { practicePoses, practiceCategoryFromSlug, posesForPracticeCategory } from '../src/site/gesture-practice-sets';
import { GesturePractice } from '../src/site/gesture-practice';
import { UPPER_BODY_ORIGINALS } from '../src/site/upper-body-originals';
import { ACTION_ORIGINALS } from '../src/site/action-originals';

describe('practice sets', () => {
  it('matches each category page including its male references', () => {
    for (const entry of POSE_CATEGORIES) {
      const expectedIds = [
        ...posesInCategory(entry.slug).map((p) => p.id),
        ...maleLibraryPoses.filter((p) => p.movementCategory === entry.category).map((p) => p.id),
        ...(entry.slug === 'upper-body' ? UPPER_BODY_ORIGINALS.map((p) => p.id) : []),
        ...(entry.slug === 'action' ? ACTION_ORIGINALS.map((p) => p.id) : []),
      ];
      expect(practiceCategoryFromSlug(entry.slug)).toBe(entry.category);
      expect(posesForPracticeCategory(entry.category).map((p) => p.id)).toEqual(expectedIds);
    }
  });

  it('keeps the male-only link and safely handles unknown links', () => {
    expect(posesForPracticeCategory(practiceCategoryFromSlug('male')).map((p) => p.id)).toEqual(maleLibraryPoses.map((p) => p.id));
    expect(practiceCategoryFromSlug(null)).toBe('all');
    expect(practiceCategoryFromSlug('unknown')).toBe('all');
    expect(posesForPracticeCategory('all')).toHaveLength(practicePoses.length);
    expect(new Set(practicePoses.map((p) => p.id)).size).toBe(practicePoses.length);
  });

  it('uses exactly the female collection for the female practice link', () => {
    const category = practiceCategoryFromSlug('female');
    const actual = posesForPracticeCategory(category);
    expect(category).toBe('Female references');
    expect(actual.map((pose) => pose.id)).toEqual(FEMALE_POSE_REFERENCES.map((pose) => pose.id));
    expect(actual.every((pose) => !pose.male)).toBe(true);
    const html = renderToStaticMarkup(createElement(GesturePractice, { initialCategory: category }));
    expect(html).toContain('<option value="Female references" selected="">');
    expect(html).toContain(`${FEMALE_POSE_REFERENCES.length} poses available in this set.`);
  });

  it('limits a chosen set to valid, unique library poses', () => {
    const first = practicePoses[0]!;
    const last = practicePoses[practicePoses.length - 1]!;
    expect(posesForPracticeCategory('selected', [last.id, first.id, last.id, 'missing']).map((pose) => pose.id)).toEqual([first.id, last.id]);
    expect(posesForPracticeCategory('selected', [])).toEqual([]);
  });

  it('renders a preselected category on the server before hydration', () => {
    const html = renderToStaticMarkup(createElement(GesturePractice, { initialCategory: practiceCategoryFromSlug('standing') }));
    expect(html).toContain('<option value="Standing" selected="">');
    expect(html).toContain('16 poses available in this set.');
  });
});
